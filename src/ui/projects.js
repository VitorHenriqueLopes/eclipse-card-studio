import { refreshTimeline } from '../animation/timeline.js';
import { DB } from '../core/database.js';
import { studio } from '../core/state.js';
import { zipStore } from '../exporters/zip.js';
import { readZip } from '../importers/zip.js';
import { $, asBytes, download, slug } from './dom.js';
import { applyProject, getProject } from './editor.js';

const formatProject = () => ({ format: 'eclipse-card-studio-v2', ...getProject(), volumes: studio.volumes });
const getFiles = () =>
  Object.fromEntries(
    [...document.querySelectorAll('input[type=file][id^="f_"]')]
      .filter((e) => e.files.length)
      .map((e) => [e.id, [...e.files]]),
  );
const allMedia = () => ({ files: getFiles(), videos: studio.media, audios: studio.audio });
const localStatus = (s) => {
  $('localStatus').textContent = s;
};
const setFile = (key, files) => {
  const el = $(key);
  if (!el) return;
  const dt = new DataTransfer();
  files.forEach((f) => dt.items.add(f));
  el.files = dt.files;
  el.dispatchEvent(new Event('change'));
};
const clearProjectAssets = (studio.clearProjectAssets = () => {
  for (const e of document.querySelectorAll('input[type=file][id^="f_"]')) e.value = '';
  $('portrait').innerHTML = '<span>Importe sua arte para visualizar</span>';
  studio.media = {};
  studio.audio = {};
  studio.volumes = {};
  refreshTimeline();
});
function restoreMedia(m) {
  for (const [id, fs] of Object.entries(m.files || {})) setFile(id, fs);
  studio.media = m.videos || {};
  studio.audio = m.audios || {};
  refreshTimeline();
}
const database = new Promise((resolve, reject) => {
  const r = indexedDB.open('EclipseCardStudio2', 1);
  r.onupgradeneeded = () => r.result.createObjectStore('projects', { keyPath: 'id' });
  r.onsuccess = () => resolve(r.result);
  r.onerror = () => reject(r.error);
});
async function dbCall(mode, fn) {
  const db = await database;
  return new Promise((resolve, reject) => {
    const tx = db.transaction('projects', mode),
      q = fn(tx.objectStore('projects'));
    tx.oncomplete = () => resolve(q.result);
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error || Error('Operação cancelada'));
  });
}
export async function projectList() {
  try {
    const rows = await dbCall('readonly', (s) => s.getAll());
    $('projectRows').replaceChildren();
    if (!rows.length) {
      $('projectRows').textContent = 'Nenhum projeto salvo. Use Salvar projeto para começar.';
      return;
    }
    for (const r of rows.sort((a, b) => b.updated - a.updated)) {
      const el = document.createElement('div');
      el.className = 'project-row';
      const info = document.createElement('div'),
        name = document.createElement('strong'),
        meta = document.createElement('div');
      name.textContent = r.project.name;
      meta.className = 'muted';
      meta.textContent = 'ID ' + r.id + ' · ' + new Date(r.updated).toLocaleString('pt-BR');
      info.append(name, meta);
      const open = document.createElement('button');
      open.textContent = 'Abrir';
      open.onclick = () => {
        if (!confirm('Abrir projeto e substituir o rascunho atual?')) return;
        try {
          clearProjectAssets();
          applyProject(r.project);
          studio.volumes = r.project.volumes || {};
          restoreMedia(r.media);
          localStatus('Projeto aberto: ' + r.project.name);
        } catch (e) {
          localStatus(e.message);
        }
      };
      const del = document.createElement('button');
      del.textContent = 'Excluir';
      del.onclick = async () => {
        if (confirm('Excluir este projeto salvo neste dispositivo?')) {
          await dbCall('readwrite', (s) => s.delete(r.id));
          projectList();
        }
      };
      el.append(info, open, del);
      $('projectRows').append(el);
    }
  } catch (e) {
    localStatus('Armazenamento indisponível: ' + e.message);
  }
}
$('saveLocal').onclick = async () => {
  try {
    const p = formatProject();
    if (!Number.isInteger(p.id) || p.id < 190000 || p.id > 199999) throw Error('Escolha um ID válido.');
    const old = await dbCall('readonly', (s) => s.get(p.id));
    if (old && old.project.uuid !== p.uuid && !confirm('Substituir o projeto que já usa esse ID?')) return;
    await dbCall('readwrite', (s) => s.put({ id: p.id, project: p, media: allMedia(), updated: Date.now() }));
    localStatus('Projeto e mídias salvos neste navegador.');
    projectList();
    const b = $('saveLocal');
    b.textContent = 'Salvo';
    setTimeout(() => (b.textContent = 'Salvar projeto'), 1500);
  } catch (e) {
    localStatus('Falha ao salvar: ' + e.message);
    alert(e.message);
  }
};
const initial = structuredClone(formatProject());
$('newProject').onclick = async () => {
  if (!confirm('Criar novo projeto? Salve o rascunho atual primeiro.')) return;
  clearProjectAssets();
  const p = structuredClone(initial);
  let used = [];
  try {
    used = (await dbCall('readonly', (s) => s.getAll())).map((r) => r.id);
  } catch {}
  let id = 198800;
  while (DB.reserved.includes(id) || used.includes(id)) id++;
  p.id = id;
  p.uuid = crypto.randomUUID();
  p.name = 'Novo personagem';
  p.title = '';
  p.cues = {};
  p.notes = '';
  p.active.enabled = false;
  delete p.videoRevision;
  applyProject(p);
  localStatus('Novo projeto iniciado.');
};
$('backupProject').onclick = async () => {
  try {
    const p = formatProject(),
      m = allMedia(),
      out = {},
      manifest = { files: {}, videos: {}, audios: {} };
    for (const [id, fs] of Object.entries(m.files)) {
      manifest.files[id] = [];
      for (const f of fs) {
        const path = 'assets/' + id + '/' + f.name.replace(/[\\/]/g, '_');
        manifest.files[id].push(path);
        out[path] = await asBytes(f);
      }
    }
    for (const [kind, dict] of [
      ['videos', m.videos],
      ['audios', m.audios],
    ])
      for (const [slot, f] of Object.entries(dict)) {
        const path = kind + '/' + slot + '/' + f.name.replace(/[\\/]/g, '_');
        manifest[kind][slot] = path;
        out[path] = await asBytes(f);
      }
    out['project.json'] = JSON.stringify(p);
    out['manifest.json'] = JSON.stringify(manifest);
    download(zipStore(out), slug(p.name) + '-projeto.zip');
    localStatus('Backup completo exportado.');
  } catch (e) {
    localStatus(e.message);
  }
};
$('restoreProject').onclick = () => $('backupFile').click();
$('backupFile').onchange = async () => {
  try {
    const f = $('backupFile').files[0];
    if (!f) return;
    const z = await readZip(f, true),
      p = JSON.parse(await z['project.json'].text()),
      m = JSON.parse(await z['manifest.json'].text());
    if (!confirm('Substituir o rascunho atual pelo backup?')) return;
    const files = {},
      videos = {},
      audios = {};
    const pick = (path) => {
      if (!z[path]) throw Error('Arquivo ausente: ' + path);
      return z[path];
    };
    for (const [id, paths] of Object.entries(m.files || {})) files[id] = paths.map(pick);
    for (const [slot, path] of Object.entries(m.videos || {})) videos[slot] = pick(path);
    for (const [slot, path] of Object.entries(m.audios || {})) audios[slot] = pick(path);
    clearProjectAssets();
    applyProject(p);
    studio.volumes = p.volumes || {};
    restoreMedia({ files, videos, audios });
    localStatus('Backup restaurado.');
  } catch (e) {
    localStatus('Falha na importação: ' + e.message);
  }
};
$('nav').querySelector('[data-page=projects]').addEventListener('click', projectList);
