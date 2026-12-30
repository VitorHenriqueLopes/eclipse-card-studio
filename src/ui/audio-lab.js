import { encodeAdx } from '../audio/adx.js';
import { buildAwb } from '../audio/awb.js';
import { inspectMedia } from '../audio/inspect.js';
import { wavPCM } from '../audio/wav.js';
import { $, asBytes, download } from './dom.js';

$('audioInspect').onchange = async () => {
  const out = [];
  for (const f of $('audioInspect').files) {
    try {
      out.push(f.name + '\n  ' + inspectMedia(await asBytes(f)));
    } catch (e) {
      out.push(f.name + '\n  Erro: ' + e.message);
    }
  }
  $('audioReport').textContent = out.join('\n\n');
};
$('convertWav').onclick = async () => {
  let context;
  try {
    const f = $('audioConvert').files[0];
    if (!f) throw Error('Selecione um áudio.');
    $('convertStatus').textContent = 'Convertendo localmente…';
    context = new AudioContext();
    const p = await context.decodeAudioData(await f.arrayBuffer());
    if (p.duration > 180) throw Error('Limite por arquivo: 3 minutos.');
    const offline = new OfflineAudioContext(1, Math.ceil(p.duration * 32000), 32000),
      source = offline.createBufferSource();
    source.buffer = p;
    source.connect(offline.destination);
    source.start();
    const result = await offline.startRendering();
    download(wavPCM(result.getChannelData(0)), f.name.replace(/\.[^.]+$/, '') + '-32k-mono.wav', 'audio/wav');
    $('convertStatus').textContent =
      'WAV PCM convertido · 32.000 Hz · mono · 16 bits · ' + p.duration.toFixed(2) + ' s.';
  } catch (e) {
    $('convertStatus').textContent = 'Falha: ' + e.message;
  } finally {
    context?.close().catch(() => {});
  }
};
let awbList = [];
async function audioSamples() {
  let ctx;
  try {
    const f = $('audioConvert').files[0];
    if (!f) throw Error('Selecione um áudio.');
    ctx = new AudioContext();
    const p = await ctx.decodeAudioData(await f.arrayBuffer());
    if (p.duration > 180) throw Error('Limite por arquivo: 3 minutos.');
    const offline = new OfflineAudioContext(1, Math.ceil(p.duration * 32000), 32000),
      source = offline.createBufferSource();
    source.buffer = p;
    source.connect(offline.destination);
    source.start();
    const result = await offline.startRendering();
    return { samples: result.getChannelData(0), name: f.name.replace(/\.[^.]+$/, '') };
  } finally {
    ctx?.close().catch(() => {});
  }
}
$('convertAdx').onclick = async () => {
  try {
    $('convertStatus').textContent = 'Convertendo ADX…';
    const a = await audioSamples();
    download(encodeAdx(a.samples), a.name + '.adx');
    $('convertStatus').textContent = 'ADX exportado · 32 kHz mono. Teste de compatibilidade no Eclipse pendente.';
  } catch (e) {
    $('convertStatus').textContent = e.message;
  }
};
function renderAwb() {
  const root = $('awbQueue');
  root.replaceChildren();
  if (!awbList.length) {
    root.textContent = 'Nenhuma faixa';
    return;
  }
  awbList.forEach((a, i) => {
    const l = document.createElement('div');
    l.className = 'project-row';
    const t = document.createElement('span');
    t.textContent = 'ID ' + i + ' · ' + a.name + '.adx';
    const del = document.createElement('button');
    del.textContent = 'Remover';
    del.onclick = () => {
      awbList.splice(i, 1);
      renderAwb();
    };
    l.append(t, del);
    root.append(l);
  });
}
$('queueAdx').onclick = async () => {
  try {
    const a = await audioSamples();
    awbList.push({ name: a.name, bytes: encodeAdx(a.samples) });
    renderAwb();
    $('convertStatus').textContent = 'Faixa adicionada à lista de banco AWB.';
  } catch (e) {
    $('convertStatus').textContent = e.message;
  }
};
$('exportAwb').onclick = () => {
  try {
    download(buildAwb(awbList.map((a) => a.bytes)), 'custom-voices.awb');
    $('convertStatus').textContent = 'AWB gerado. Requer ACB compatível; não é inserido automaticamente no patch.';
  } catch (e) {
    $('convertStatus').textContent = e.message;
  }
};
$('clearAwb').onclick = () => {
  awbList = [];
  renderAwb();
};
