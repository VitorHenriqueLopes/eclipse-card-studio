import { convertToUsm } from '../animation/convert.js';
import { outputSize } from '../animation/framing.js';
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
  previewUrl = null;
const position = (id) => num(id) / 100;
// A prévia usa o mesmo enquadramento da conversão: object-position equivale à posição do corte.
function preview() {
  const video = $('usmPreview'),
    f = source();
  if (f !== previewed) {
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    previewed = f;
    previewUrl = f ? URL.createObjectURL(f) : null;
    if (f) video.src = previewUrl;
    else video.removeAttribute('src');
  }
  video.hidden = !f;
  const contain = val('usmFit') === 'contain';
  $('usmX').disabled = $('usmY').disabled = contain;
  if (!video.videoWidth) return;
  const [w, h] = outputSize(val('usmSize'), val('usmSlot'), { width: video.videoWidth, height: video.videoHeight });
  video.style.aspectRatio = w + ' / ' + h;
  video.style.objectFit = contain ? 'contain' : 'cover';
  video.style.objectPosition = contain ? 'center' : `${num('usmX')}% ${num('usmY')}%`;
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
    if (slot === 'active') return 'battle_' + project.id + '5';
    return makeSQL(project).packs[slot];
  } catch {
    return slot; // projeto ainda incompleto: o nome interno não impede a conversão
  }
}
// Coloca o USM no campo do card e ajusta a duração exportada à do arquivo.
function useInCard(slot, file, seconds) {
  const transfer = new DataTransfer();
  transfer.items.add(file);
  $('f_' + slot).files = transfer.files;
  $(slot + 'Seconds').value = Math.round(seconds * 1000) / 1000;
  if (['sa', 'ultra'].includes(slot) && num(slot + 'Impact') > lastImpact(seconds)) {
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
        fit: val('usmFit'),
        x: position('usmX'),
        y: position('usmY'),
        fps: num('usmFps'),
        bitrate,
        start,
        end: num('usmEnd'),
        audio: $('usmAudio').checked,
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
$('usmPreview').onloadedmetadata = $('usmSize').onchange = $('usmFit').onchange = preview;
$('usmX').oninput = $('usmY').oninput = preview;
document.querySelector('[data-page=usm]').addEventListener('click', refresh);
refresh();
