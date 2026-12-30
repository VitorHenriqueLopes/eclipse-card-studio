// Montador de contêiner CRI USM (Sofdec2). Estrutura baseada no WannaCRI (MIT, github.com/donmai-me/WannaCRI).
// Produz um USM real, mas a reprodução dentro do jogo ainda não foi validada.
import { writeUtf } from '../core/utf-table.js';

const VIDEO = '@SFV',
  AUDIO = '@SFA',
  STREAM = 0,
  HEADER = 1,
  SECTION_END = 2,
  METADATA = 3;
export const CODECS = {
  h264: { id: 5, dcprec: 11, version: 0, extension: 'h264' },
  vp9: { id: 9, dcprec: 0, version: 0x1000200, extension: 'ivf', fourcc: 'VP90' },
  av1: { id: 10, dcprec: 0, version: 0x1000200, extension: 'ivf', fourcc: 'AV01' },
};
// Marcação de tempo observada nos USM do jogo: centésimos de quadro, com passo de 99,9.
const frameTime = (i) => Math.floor((i * 999) / 10);
const ascii = (s) => new TextEncoder().encode(s),
  align = (n) => Math.ceil(n / 32) * 32;

function chunk(tag, type, payload, { time = 0, rate = 30, minimum = 0 } = {}) {
  const size = Math.max(align(32 + payload.length), minimum),
    out = new Uint8Array(size),
    v = new DataView(out.buffer);
  out.set(ascii(tag));
  v.setUint32(4, size - 8);
  out[9] = 24;
  v.setUint16(10, size - 32 - payload.length);
  out[15] = type;
  v.setUint32(16, time);
  v.setUint32(20, rate);
  out.set(payload, 32);
  return out;
}
const sectionEnd = (tag, label) =>
  chunk(tag, SECTION_END, ascii(`#${label} END   `.padEnd(16) + '='.repeat(15) + '\0'));

// VP9 e AV1 trafegam com os cabeçalhos do contêiner IVF.
function ivf(fourcc, frames, width, height, fps) {
  return frames.map(({ data }, i) => {
    const lead = i ? 0 : 32,
      out = new Uint8Array(lead + 12 + data.length),
      v = new DataView(out.buffer);
    if (!i) {
      out.set(ascii('DKIF'));
      v.setUint16(6, 32, true);
      out.set(ascii(fourcc), 8);
      v.setUint16(12, width, true);
      v.setUint16(14, height, true);
      v.setUint32(16, fps, true);
      v.setUint32(20, 1, true);
      v.setUint32(24, frames.length, true);
    }
    v.setUint32(lead, data.length, true);
    v.setUint32(lead + 4, i, true);
    out.set(data, lead + 12);
    return out;
  });
}

const STREAM_COLUMNS = [
  ['fmtver', 'i32'],
  ['filename', 'string'],
  ['filesize', 'i32'],
  ['datasize', 'i32'],
  ['stmid', 'i32'],
  ['chno', 'i16'],
  ['minchk', 'i16'],
  ['minbuf', 'i32'],
  ['avbps', 'i32'],
];
const table = (name, entries) =>
  writeUtf(
    name,
    entries.map(([n, type]) => [n, type]),
    [entries.map((e) => e[2])],
  );

// frames: [{ data, key }] em ordem de exibição (sem B-frames). audio: { adx, rate, channels, samples }.
export function buildUsm({ name, codec, width, height, fps, frames, audio = null }) {
  const c = CODECS[codec];
  if (!c) throw Error('Codec de vídeo não suportado.');
  if (!frames.length || !frames[0].key) throw Error('O vídeo precisa começar com um quadro-chave.');
  const rate = Math.round(fps * 100),
    packets = c.fourcc ? ivf(c.fourcc, frames, width, height, fps) : frames.map((f) => f.data);
  // O fluxo ADX é fatiado para acompanhar os quadros: cabeçalho, blocos inteiros e o rodapé.
  const slices = [];
  if (audio) {
    const block = 18 * audio.channels,
      header = new DataView(audio.adx.buffer, audio.adx.byteOffset).getUint16(2) + 4;
    slices.push([0, audio.adx.subarray(0, header)]);
    const perFrame = audio.rate / fps / 32;
    for (let i = 0, from = header; from < audio.adx.length; i++) {
      const end = header + Math.floor((i + 1) * perFrame) * block,
        last = end + block > audio.adx.length || (i === frames.length - 1 && end < audio.adx.length);
      const to = last ? audio.adx.length : end;
      if (to > from) slices.push([i, audio.adx.subarray(from, to)]);
      from = to;
    }
  }
  const body = [],
    keys = [];
  let size = 0,
    largest = 0,
    s = 0;
  const push = (x) => {
    body.push(x);
    size += x.length;
    return x.length;
  };
  packets.forEach((data, i) => {
    if (frames[i].key) keys.push([size, i]);
    largest = Math.max(largest, push(chunk(VIDEO, STREAM, data, { time: frameTime(i), rate })));
    while (s < slices.length && slices[s][0] <= i)
      push(chunk(AUDIO, STREAM, slices[s++][1], { time: frameTime(slices[s - 1][0]), rate }));
  });
  push(sectionEnd(VIDEO, 'CONTENTS'));
  if (audio) push(sectionEnd(AUDIO, 'CONTENTS'));

  const seek = (base) =>
    chunk(
      VIDEO,
      METADATA,
      writeUtf(
        'VIDEO_SEEKINFO',
        [
          ['ofs_byte', 'i64'],
          ['ofs_frmid', 'u32'],
          ['num_skip', 'i16'],
          ['resv', 'i16'],
        ],
        keys.map(([offset, i]) => [base + offset, i, 0, 0]),
      ),
    );
  const videoHeader = chunk(
    VIDEO,
    HEADER,
    table('VIDEO_HDRINFO', [
      ['width', 'i32', width],
      ['height', 'i32', height],
      ['mat_width', 'i32', width],
      ['mat_height', 'i32', height],
      ['disp_width', 'i32', width],
      ['disp_height', 'i32', height],
      ['scrn_width', 'i32', 0],
      ['mpeg_dcprec', 'i8', c.dcprec],
      ['mpeg_codec', 'i8', c.id],
      ...(codec === 'av1'
        ? [
            ['mpeg_profile', 'i8', 0],
            ['mpeg_level', 'i8', 0],
          ]
        : []),
      ['alpha_type', 'i32', 0],
      ['total_frames', 'i32', frames.length],
      ['framerate_n', 'i32', Math.round(fps * 1000)],
      ['framerate_d', 'i32', 1000],
      ['metadata_count', 'i32', 1],
      ['metadata_size', 'i32', seek(0).length],
      ['ixsize', 'i32', largest],
      ['pre_padding', 'i32', 0],
      ['max_picture_size', 'i32', 0],
      ['color_space', 'i32', 0],
      ['picture_type', 'i32', 0],
    ]),
    { minimum: 512 },
  );
  const AUDIO_BUFFER = 27860; // valor observado em USMs com ADX
  const audioHeader =
    audio &&
    chunk(
      AUDIO,
      HEADER,
      table('AUDIO_HDRINFO', [
        ['audio_codec', 'i8', 2],
        ['sampling_rate', 'i32', audio.rate],
        ['total_samples', 'i32', audio.samples],
        ['num_channels', 'i32', audio.channels],
        ['metadata_count', 'i32', 0],
        ['metadata_size', 'i32', 0],
        ['ixsize', 'i32', AUDIO_BUFFER],
        ['ambisonics', 'i8', 0],
      ]),
      { minimum: 256 },
    );
  const lead = (seekChunk) =>
    [
      videoHeader,
      audioHeader,
      sectionEnd(VIDEO, 'HEADER'),
      audio && sectionEnd(AUDIO, 'HEADER'),
      seekChunk,
      sectionEnd(VIDEO, 'METADATA'),
      audio && sectionEnd(AUDIO, 'METADATA'),
    ].filter(Boolean);
  const SECTOR = 2048,
    base = SECTOR + lead(seek(0)).reduce((n, x) => n + x.length, 0),
    total = base + size,
    seconds = frames.length / fps,
    videoSize = packets.reduce((n, p) => n + p.length, 0),
    bps = (bytes) => Math.round((bytes * 8) / seconds),
    file = name.replace(/\.usm$/i, '');
  const streams = [
    [c.version, file + '.usm', total, 0, 0, -1, 1, largest + (audio ? AUDIO_BUFFER : 0), bps(total)],
    [c.version, `${file}.${c.extension}`, videoSize, 0, 0x40534656, 0, 3, largest, bps(videoSize)],
  ];
  if (audio)
    streams.push([
      c.version,
      file + '.adx',
      audio.adx.length,
      0,
      0x40534641,
      0,
      1,
      AUDIO_BUFFER,
      bps(audio.adx.length),
    ]);
  const crid = chunk('CRID', HEADER, writeUtf('CRIUSF_DIR_STREAM', STREAM_COLUMNS, streams), { minimum: SECTOR });
  if (crid.length !== SECTOR) throw Error('Nome longo demais para o cabeçalho do USM.');
  const out = new Uint8Array(total);
  let at = 0;
  for (const x of [crid, ...lead(seek(base)), ...body]) {
    out.set(x, at);
    at += x.length;
  }
  return out;
}
