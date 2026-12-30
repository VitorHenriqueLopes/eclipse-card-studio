import { convertToUsm } from '../animation/convert.js';
import { drawFrame, outputSize, sceneIndexAt } from '../animation/framing.js';
import { lastImpact, placeImpact } from '../animation/timing.js';
import { inspectMedia } from '../audio/inspect.js';
import { studio } from '../core/state.js';
import { makeSQL } from '../exporters/sql.js';
import { $, download, num, val } from './dom.js';
import { getProject } from './editor.js';

let controller = null,
  result = null;
const report = (text, ok = true) => {
  $('usmStatus').textContent = text;
  $('usmStatus').className = 'status ' + (ok ? 'ok' : 'err');
};
const source = () => $('usmFile').files[0] || studio.media[val('usmSlot')];
let previewed = null,
  previewUrl = null,
  scenes = [{ time: 0, x: 0.5, y: 0.5, zoom: 1 }],
  drawing = 0;
const video = $('usmPreview'),
  screen = $('usmFrame').getContext('2d'),
  small = document.createElement('canvas').getContext('2d');
const current = () => scenes[sceneIndexAt(scenes, video.currentTime || 0)];
function draw() {
  drawing = 0;
  if (video.readyState < 2) return;
  const size = { width: video.videoWidth, height: video.videoHeight },
    [w, h] = outputSize(val('usmSize'), val('usmSlot'), size),
    canvas = screen.canvas;
  if (canvas.width !== w || canvas.height !== h) {
    canvas.width = w;
    canvas.height = h;
    small.canvas.width = 32;
    small.canvas.height = Math.round((32 * h) / w);
  }
  drawFrame(screen, video, size, current(), val('usmBackground'), small);
  showScene();
  if (!video.paused && !video.ended) drawing = requestAnimationFrame(draw);
}
const redraw = () => {
  if (!drawing) drawing = requestAnimationFrame(draw);
};
// Os controles sempre editam a cena em que o vídeo está parado.
function showScene() {
  const scene = current(),
    index = scenes.indexOf(scene);
  for (const [id, key] of [
    ['usmZoom', 'zoom'],
    ['usmX', 'x'],
    ['usmY', 'y'],
  ])
    $(id).value = Math.round(scene[key] * 100);
  $('usmRemoveScene').disabled = !index;
  [...$('usmScenes').children].forEach((b, i) => b.setAttribute('aria-pressed', i === index));
}
function listScenes() {
  $('usmScenes').replaceChildren(
    ...scenes.map((s, i) => {
      const b = document.createElement('button');
      b.textContent = `Cena ${i + 1} · ${s.time.toFixed(2)} s`;
      b.onclick = () => {
        video.pause();
        video.currentTime = s.time;
      };
      return b;
    }),
  );
  showScene();
}
function preview() {
  const f = source();
  if (f !== previewed) {
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    previewed = f;
    previewUrl = f ? URL.createObjectURL(f) : null;
    scenes = [{ time: 0, x: 0.5, y: 0.5, zoom: 1 }];
    if (f) video.src = previewUrl;
    else video.removeAttribute('src');
  }
  $('usmFraming').hidden = !f;
  listScenes();
  redraw();
}
function refresh() {
  preview();
  const f = source();
  $('usmSource').textContent = f
    ? 'Vídeo de origem: ' + f.name
    : 'Nenhum vídeo nesta cinemática. Escolha um arquivo aqui ou importe no Animation Studio.';
  $('usmConvert').disabled = !f || !!controller;
}
function packName(slot) {
  try {
    const project = getProject();
    if (slot === 'cardbg') return 'card_' + project.id + '0';
    const packs = makeSQL({ ...project, active: { ...project.active, enabled: true } }).packs;
    return packs[slot];
  } catch {
    return slot; // projeto ainda incompleto: o nome interno não impede a conversão
  }
}
// Coloca o USM no campo do card e ajusta a duração exportada à do arquivo.
function useInCard(slot, file, seconds) {
  const transfer = new DataTransfer();
  transfer.items.add(file);
  $('f_' + slot).files = transfer.files;
  if (slot === 'cardbg') return '';
  $(slot + 'Seconds').value = Math.round(seconds * 1000) / 1000;
  const damages = ['sa', 'ultra'].includes(slot) || (slot === 'active' && val('activeKind') === 'attack');
  if (damages && num(slot + 'Impact') > lastImpact(seconds)) {
    $(slot + 'Impact').value = placeImpact(num(slot + 'Impact'), seconds, NaN).impact;
    return '\nO impacto passava do fim e foi ajustado: confira no Animation Studio.';
  }
  return '';
}
$('usmConvert').onclick = async () => {
  const slot = val('usmSlot'),
    file = source(),
    start = num('usmStart'),
    name = packName(slot);
  controller = new AbortController();
  result = null;
  $('usmDownload').hidden = true;
  $('usmCancel').hidden = $('usmProgress').hidden = false;
  $('usmProgress').value = 0;
  refresh();
  report('Convertendo… mantenha esta aba aberta.');
  try {
    const bitrate = val('usmBitrate') === '' ? 0 : num('usmBitrate') * 1e6; // 0 = automática
    if (bitrate && !(bitrate >= 5e5 && bitrate <= 4e7)) throw Error('Use uma taxa de bits entre 0,5 e 40 Mbps.');
    const out = await convertToUsm(
      file,
      {
        name,
        codec: val('usmCodec'),
        slot,
        size: val('usmSize'),
        scenes,
        background: val('usmBackground'),
        fps: num('usmFps'),
        bitrate,
        start,
        end: num('usmEnd'),
        audio: $('usmAudio').checked,
        normalize: $('usmNormalize').checked,
      },
      { signal: controller.signal, onProgress: (p) => ($('usmProgress').value = p) },
    );
    const details = inspectMedia(out.bytes);
    result = new File([out.bytes], name + '.usm', { type: 'application/octet-stream' });
    const note = useInCard(slot, result, out.seconds);
    report(
      `USM pronto e colocado no card · ${(out.bytes.length / 1048576).toFixed(1)} MB\n${details}` +
        (out.audioMissing ? '\nO vídeo não tem áudio legível; o USM ficou sem som.' : '') +
        (start > 0 ? '\nVocê cortou o início: confira o tempo do impacto e dos eventos de som.' : '') +
        note,
    );
    $('usmDownload').hidden = false;
  } catch (e) {
    if (controller.signal.aborted) report('Conversão cancelada. O card não foi alterado.', false);
    else report('Falha: ' + e.message, false);
  } finally {
    controller = null;
    $('usmCancel').hidden = $('usmProgress').hidden = true;
    refresh();
  }
};
$('usmCancel').onclick = () => controller?.abort();
$('usmDownload').onclick = () => result && download(result, result.name);
$('usmSlot').onchange = $('usmFile').onchange = refresh;
$('usmSize').onchange = $('usmBackground').onchange = redraw;
video.onloadeddata = video.onseeked = video.onplay = redraw;
$('usmX').oninput =
  $('usmY').oninput =
  $('usmZoom').oninput =
    () => {
      Object.assign(current(), { x: num('usmX') / 100, y: num('usmY') / 100, zoom: num('usmZoom') / 100 });
      redraw();
    };
$('usmAddScene').onclick = () => {
  const time = Math.round(video.currentTime * 1000) / 1000;
  if (scenes.some((s) => Math.abs(s.time - time) < 0.02)) return;
  scenes = [...scenes, { ...current(), time }].sort((a, b) => a.time - b.time);
  listScenes();
};
$('usmRemoveScene').onclick = () => {
  scenes = scenes.filter((s, i) => !i || s !== current());
  listScenes();
  redraw();
};
document.querySelector('[data-page=usm]').addEventListener('click', refresh);
refresh();
