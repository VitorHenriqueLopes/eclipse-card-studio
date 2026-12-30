// Conversão local de vídeo para USM: decodifica, redimensiona e reencoda no navegador (WebCodecs).
import { encodeAdxChannels } from '../audio/adx.js';
import { buildUsm } from '../exporters/usm.js';
import { drawFrame, outputSize, sceneIndexAt } from './framing.js';

const AUDIO_RATE = 48000;

// Menor nível H.264 que comporta o vídeo, no perfil Main (sem B-frames na configuração em tempo real).
function h264Config(width, height, fps, bitrate) {
  const mbs = Math.ceil(width / 16) * Math.ceil(height / 16);
  const [level] = [
    [30, 1620, 40500, 10e6],
    [31, 3600, 108000, 14e6],
    [40, 8192, 245760, 20e6],
    [42, 8704, 522240, 50e6],
    [51, 36864, 983040, 240e6],
  ].find(([, frame, second, rate]) => mbs <= frame && mbs * fps <= second && bitrate <= rate) || [52];
  return ['4d40', '42e0'].map((profile) => 'avc1.' + profile + level.toString(16).padStart(2, '0'));
}
async function pickEncoder(codec, width, height, fps, bitrate) {
  if (typeof VideoEncoder === 'undefined')
    throw Error('Este navegador não codifica vídeo. Use Chrome ou Edge atualizado.');
  const names = {
    vp9: ['vp09.00.41.08', 'vp09.00.10.08'],
    av1: ['av01.0.08M.08', 'av01.0.12M.08'],
    h264: h264Config(width, height, fps, bitrate),
  }[codec];
  for (const name of names)
    for (const hardwareAcceleration of ['prefer-software', 'no-preference']) {
      const config = {
        codec: name,
        width,
        height,
        bitrate,
        framerate: fps,
        latencyMode: 'realtime', // realtime: sem reordenação de quadros
        hardwareAcceleration,
        ...(codec === 'h264' ? { avc: { format: 'annexb' } } : {}),
      };
      if ((await VideoEncoder.isConfigSupported(config).catch(() => ({}))).supported) return config;
    }
  throw Error('O navegador não codifica ' + codec.toUpperCase() + ' neste tamanho. Reduza a resolução.');
}

export async function probeVideo(file) {
  const { ALL_FORMATS, BlobSource, CanvasSink, Input } = await import('mediabunny');
  const input = new Input({ source: new BlobSource(file), formats: ALL_FORMATS });
  const track = await input.getPrimaryVideoTrack();
  if (!track || !(await track.canDecode())) throw Error('O navegador não consegue ler o vídeo deste arquivo.');
  const first = await track.getFirstTimestamp(),
    end = await track.computeDuration(),
    { averagePacketRate } = await track.computePacketStats(120),
    sample = await new CanvasSink(track).getCanvas(first);
  return {
    track,
    CanvasSink,
    first,
    duration: end - first,
    fps: averagePacketRate,
    width: sample.canvas.width,
    height: sample.canvas.height,
    dispose: () => input.dispose?.(),
  };
}

// No jogo, cada quadro AV1 começa com um delimitador temporal, que o navegador pode omitir.
function withDelimiter(data) {
  if (data[0] === 0x12 && data[1] === 0) return data;
  const out = new Uint8Array(data.length + 2);
  out[0] = 0x12;
  out.set(data, 2);
  return out;
}

async function extractAudio(file, start, seconds, normalize) {
  const context = new OfflineAudioContext(2, Math.max(1, Math.round(seconds * AUDIO_RATE)), AUDIO_RATE);
  let decoded;
  try {
    decoded = await context.decodeAudioData(await file.arrayBuffer());
  } catch {
    return null; // sem faixa de áudio legível
  }
  const source = context.createBufferSource();
  source.buffer = decoded;
  source.connect(context.destination);
  source.start(0, start);
  const out = await context.startRendering(),
    channels = [out.getChannelData(0), out.getChannelData(1)];
  if (normalize) {
    let peak = 0;
    for (const c of channels) for (const v of c) peak = Math.max(peak, Math.abs(v));
    // Até 20×, para não transformar um trecho quase mudo em chiado.
    const gain = peak ? Math.min(20, 0.89 / peak) : 1;
    for (const c of channels) for (let i = 0; i < c.length; i++) c[i] *= gain;
  }
  return {
    adx: encodeAdxChannels(channels, AUDIO_RATE),
    rate: AUDIO_RATE,
    channels: 2,
    samples: out.length,
  };
}

// options: { name, slot, codec, size (ver outputSize), scenes ([{ time, x, y, zoom }]), background ('blur' ou
//   'black'), fps, bitrate (0 = automática), start, end (0 = fim), audio, normalize }
export async function convertToUsm(file, options, { signal, onProgress = () => {} } = {}) {
  const video = await probeVideo(file);
  let encoder;
  try {
    const { codec, fps, scenes = [{ time: 0 }] } = options,
      [width, height] = outputSize(options.size, options.slot, video),
      // Automática: um pouco acima da origem, para compensar a segunda compressão, e proporcional ao novo tamanho.
      share = Math.min(1, (width * height) / (video.width * video.height)),
      bitrate =
        options.bitrate || Math.round(Math.min(12e6, Math.max(5e6, ((file.size * 8) / video.duration) * 1.25 * share))),
      start = Math.max(0, options.start || 0),
      end = Math.min(options.end || video.duration, video.duration),
      total = Math.round((end - start) * fps);
    if (!(end > start) || total < 1) throw Error('O corte precisa terminar depois do início.');
    const config = await pickEncoder(codec, width, height, fps, bitrate);
    const frames = [];
    let failure = null,
      previous = -1;
    encoder = new VideoEncoder({
      output: (packet) => {
        if (packet.timestamp <= previous) failure ??= Error('O codificador reordenou quadros; use outro codec.');
        previous = packet.timestamp;
        const data = new Uint8Array(packet.byteLength);
        packet.copyTo(data);
        frames.push({ data: codec === 'av1' ? withDelimiter(data) : data, key: packet.type === 'key' });
      },
      error: (e) => (failure ??= e),
    });
    encoder.configure(config);
    const times = Array.from({ length: total }, (_, i) => video.first + start + (i + 0.5) / fps);
    const sink = new video.CanvasSink(video.track, { poolSize: 2 });
    const screen = new OffscreenCanvas(width, height).getContext('2d'),
      small = new OffscreenCanvas(32, Math.round((32 * height) / width)).getContext('2d');
    let i = 0;
    for await (const item of sink.canvasesAtTimestamps(times)) {
      signal?.throwIfAborted();
      if (failure) throw failure;
      if (!item) throw Error('Quadro ausente no vídeo.');
      const scene = scenes[sceneIndexAt(scenes, start + i / fps)];
      drawFrame(screen, item.canvas, video, scene, options.background, small);
      const frame = new VideoFrame(screen.canvas, {
        timestamp: Math.round((i * 1e6) / fps),
        duration: Math.round(1e6 / fps),
      });
      encoder.encode(frame, { keyFrame: i % Math.round(fps * 2) === 0 });
      frame.close();
      i++;
      while (encoder.encodeQueueSize > 4) await new Promise((r) => setTimeout(r, 2));
      onProgress(i / total);
    }
    await encoder.flush();
    if (failure) throw failure;
    if (frames.length !== total) throw Error(`O codificador devolveu ${frames.length} de ${total} quadros.`);
    signal?.throwIfAborted();
    const seconds = total / fps;
    const audio = options.audio ? await extractAudio(file, start, seconds, options.normalize) : null;
    signal?.throwIfAborted();
    return {
      bytes: buildUsm({ name: options.name, codec, width, height, fps, frames, audio }),
      seconds,
      audioMissing: options.audio && !audio,
    };
  } finally {
    if (encoder && encoder.state !== 'closed') encoder.close();
    video.dispose();
  }
}
