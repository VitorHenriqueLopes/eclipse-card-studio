import { DB } from '../core/database.js';
import { catName, effects, elementRows, targetNames, whenNames } from '../core/effects.js';
import { studio } from '../core/state.js';
import { readZip } from '../importers/zip.js';
import { $, download, escapeHtml, file, num, opts, slug, val } from './dom.js';

$('element').innerHTML = opts(elementRows);
$('element').value = 13;
for (const id of ['leaderCat', 'extra1', 'extra2']) $(id).innerHTML = opts(DB.categories, id !== 'leaderCat');
$('leaderCat').value = 16;
$('extra1').value = 7;
$('extra2').value = 93;
$('links').innerHTML = Array.from(
  { length: 7 },
  (_, i) => `<label>Link ${i + 1}<select id="link${i}">${opts(DB.links)}</select></label>`,
).join('');
[30, 42, 52, 60, 97, 109, 125].forEach((v, i) => ($('link' + i).value = v));
let selected = new Set([16, 7, 93, 71]),
  passives = [
    { effect: 'ki', value: 8, value2: 0, when: 'entry', turns: 7, target: 'self', category: 16, count: 4, allyCat: 16 },
    {
      effect: 'both',
      value: 300,
      value2: 300,
      when: 'basic',
      turns: 1,
      target: 'self',
      category: 16,
      count: 4,
      allyCat: 16,
    },
    {
      effect: 'guard',
      value: 0,
      value2: 0,
      when: 'basic',
      turns: 1,
      target: 'self',
      category: 16,
      count: 4,
      allyCat: 16,
    },
    {
      effect: 'dodge',
      value: 100,
      value2: 0,
      when: 'entry',
      turns: 4,
      target: 'self',
      category: 16,
      count: 4,
      allyCat: 16,
    },
  ];
function categoryRender() {
  const q = $('catSearch').value.toLowerCase();
  $('catList').innerHTML = DB.categories
    .filter((x) => x[1].toLowerCase().includes(q))
    .map(
      ([id, n]) =>
        `<label><input data-category="${id}" type="checkbox" ${selected.has(id) ? 'checked' : ''}>${escapeHtml(n)}</label>`,
    )
    .join('');
  $('catCount').textContent = selected.size + ' categorias selecionadas';
}
$('catSearch').oninput = categoryRender;
$('catList').onchange = (e) => {
  const v = +e.target.dataset.category;
  if (!v) return;
  e.target.checked ? selected.add(v) : selected.delete(v);
  categoryRender();
  preview();
};
const effectNames = Object.entries(effects).map(([id, v]) => [id, v[0]]);
function passiveRender() {
  $('skillList').innerHTML = passives
    .map(
      (s, i) =>
        `<div class="skillrow" data-row="${i}"><div class="fields"><label>Efeito<select data-k="effect">${opts(effectNames)}</select></label><label>Condição<select data-k="when">${opts(whenNames)}</select></label><label>Valor / chance (%)<input data-k="value" type="number" min="0" value="${s.value}"></label><label ${s.effect === 'both' ? '' : 'hidden'}>DEF (%)<input data-k="value2" type="number" min="0" value="${s.value2}"></label><label ${s.when === 'entry' ? '' : 'hidden'}>Turnos<input data-k="turns" type="number" min="1" max="99" value="${s.turns}"></label><label>Alvo<select data-k="target">${opts(targetNames)}</select></label><label ${s.when === 'team' ? '' : 'hidden'}>Categoria da equipe<select data-k="category">${opts(DB.categories)}</select></label><label ${s.when === 'team' ? '' : 'hidden'}>Quantidade<input data-k="count" type="number" min="1" max="7" value="${s.count}"></label><label ${s.target !== 'self' ? '' : 'hidden'}>Categoria afetada<select data-k="allyCat">${opts(DB.categories)}</select></label></div><div class="row"><button class="remove" data-remove="${i}">Remover efeito</button></div></div>`,
    )
    .join('');
  for (const row of $('skillList').querySelectorAll('[data-row]')) {
    const s = passives[+row.dataset.row];
    for (const e of row.querySelectorAll('select')) e.value = s[e.dataset.k];
  }
}
$('skillList').onchange = (e) => {
  const row = e.target.closest('[data-row]');
  if (!row || !e.target.dataset.k) return;
  const k = e.target.dataset.k;
  passives[+row.dataset.row][k] = e.target.type === 'number' ? +e.target.value : e.target.value;
  if (['when', 'effect', 'target'].includes(k)) passiveRender();
};
$('skillList').onclick = (e) => {
  if (e.target.dataset.remove !== undefined) {
    passives.splice(+e.target.dataset.remove, 1);
    passiveRender();
  }
};
$('addSkill').onclick = () => {
  passives.push({
    effect: 'both',
    value: 100,
    value2: 100,
    when: 'basic',
    turns: 1,
    target: 'self',
    category: 16,
    count: 4,
    allyCat: 16,
  });
  passiveRender();
};
for (const [key, lab, sec, impact, turn, atk, def] of [
  ['sa', '12 Ki · Super Attack', 15, 9, 999, 50, 30],
  ['ultra', '18 Ki · Ultra Super Attack', 10, 7.5, 3, 50, 50],
]) {
  $('attackForms').insertAdjacentHTML(
    'beforeend',
    `<div class="panel"><h3>${lab}</h3><div class="fields"><label>Nome<input id="${key}Name" value="${key === 'sa' ? 'Crimson Strike' : 'Crimson Burst'}"></label><label>Multiplicador base<input id="${key}Damage" type="number" min="1" value="${key === 'sa' ? 200 : 250}"></label><label>Aumento ATK (%)<input id="${key}Atk" type="number" min="0" value="${atk}"></label><label>Aumento DEF (%)<input id="${key}Def" type="number" min="0" value="${def}"></label><label>Turnos (999 = acumula)<input id="${key}Turns" type="number" min="1" max="999" value="${turn}"></label><label>Duração do vídeo (s)<input id="${key}Seconds" type="number" min=".1" max="120" step=".1" value="${sec}"></label><label>Impacto (s após início)<input id="${key}Impact" type="number" min="0" max="120" step=".1" value="${impact}"></label><label class="wide">Descrição personalizada (opcional)<textarea id="${key}Description" placeholder="Gerada automaticamente se estiver vazia"></textarea></label></div></div>`,
  );
}
const imageSlots = [
  ['art', 'Arte principal (obrigatório)'],
  ['thumb', 'Retrato da miniatura (opcional; PNG recortado, sem fundo)'],
  ['circle', 'Retrato circular (opcional; sem ele, usa a miniatura)'],
  ['bg', 'Fundo do card (opcional)'],
  ['cutin', 'Arte horizontal da passiva (opcional)'],
  ['effect', 'Camada de efeito do LR (opcional)'],
  ['piece', 'Recorte triangular do rosto (opcional)'],
  ['panel', 'Faixa inclinada do Super Attack (opcional)'],
];
$('imageFiles').innerHTML = imageSlots
  .map(
    ([id, label]) => `<label>${label}<input type="file" id="f_${id}" accept="image/png,image/jpeg,image/webp"></label>`,
  )
  .join('');
$('movieFiles').innerHTML = [
  ['intro', 'Entrada'],
  ['sa', 'Super Attack 12 Ki'],
  ['ultra', 'Ultra Super Attack 18 Ki'],
  ['cardbg', 'Arte animada do card (opcional)'],
]
  .map(([k, l]) => `<label>${l} (.usm)<input id="f_${k}" type="file" accept=".usm"></label>`)
  .join('');
$('spriteFiles').innerHTML = ['idle', 'battle', 'sp01']
  .map(
    (k) =>
      `<label>${k} · LWF<input id="f_${k}_lwf" type="file" accept=".lwf"></label><label>${k} · atlas PNGs<input id="f_${k}_png" type="file" accept=".png" multiple></label>`,
  )
  .join('');
function assignFiles(id, fs) {
  if (!fs.length) return;
  const dt = new DataTransfer();
  fs.forEach((f) => dt.items.add(f));
  $('f_' + id).files = dt.files;
  $('f_' + id).dispatchEvent(new Event('change'));
}
$('baseZip').onchange = async () => {
  const f = $('baseZip').files[0];
  if (!f) return;
  $('baseZipStatus').textContent = 'Lendo arquivos…';
  try {
    const files = await readZip(f),
      keys = Object.keys(files);
    const pick = (re) => {
      const k = keys.find((x) => re.test(x));
      return k ? [files[k]] : [];
    };
    assignFiles('art', pick(/character\/card\/[^/]+\/card_\d+_character\.png$/i));
    assignFiles('bg', pick(/character\/card\/[^/]+\/card_\d+_bg\.png$/i));
    assignFiles('effect', pick(/character\/card\/[^/]+\/card_\d+_effect\.png$/i));
    assignFiles('piece', pick(/character\/card\/[^/]+\/card_\d+_piece\.png$/i));
    assignFiles('cardbg', pick(/character\/card_bg\/[^/]+\/card_\d+\.usm$/i));
    assignFiles('intro', pick(/movie\/en\/ingame\/battle\/effect\/[^/]+\.usm$/i));
    const attacks = keys.filter((k) => /movie\/en\/ingame\/battle\/sp_effect\/[^/]+\.usm$/i.test(k)).sort();
    assignFiles('sa', attacks[0] ? [files[attacks[0]]] : []);
    assignFiles('ultra', attacks[1] ? [files[attacks[1]]] : []);
    for (const k of ['idle', 'battle', 'sp01']) {
      const folder = keys.find((x) => new RegExp('/' + k + '/[^/]+\\.lwf$', 'i').test(x));
      if (folder) {
        const prefix = folder.slice(0, folder.lastIndexOf('/') + 1);
        assignFiles(k + '_lwf', [files[folder]]);
        assignFiles(
          k + '_png',
          keys.filter((x) => x.startsWith(prefix) && /lwf_image\d+\.png$/i.test(x)).map((x) => files[x]),
        );
      }
    }
    $('baseZipStatus').textContent =
      'Recursos importados. Revise a ordem dos USMs 12/18 Ki e substitua as artes que desejar.';
  } catch (e) {
    $('baseZipStatus').textContent = 'Não foi possível importar: ' + e.message;
  }
};
let previewUrl = null;
$('f_art').onchange = () => {
  if (previewUrl) URL.revokeObjectURL(previewUrl);
  const f = $('f_art').files[0];
  if (f) {
    previewUrl = URL.createObjectURL(f);
    $('portrait').innerHTML = '<img alt="Arte importada" src="' + previewUrl + '">';
  }
};
export function getProject() {
  const p = {
    name: val('name').trim(),
    title: val('title'),
    id: num('cid'),
    element: num('element'),
    cost: num('cost'),
    hp: num('hp'),
    atk: num('atk'),
    def: num('def'),
    version: val('version'),
    author: val('author'),
    uuid: val('uuid'),
    categories: [...selected],
    links: Array.from({ length: 7 }, (_, i) => num('link' + i)),
    leaderName: val('leaderName'),
    passiveName: val('passiveName'),
    leader: {
      category: num('leaderCat'),
      ki: num('leaderKi'),
      hp: num('leaderHP'),
      atk: num('leaderATK'),
      def: num('leaderDEF'),
      extras: [num('extra1'), num('extra2')].filter(Boolean),
      extra: num('extraValue'),
    },
    passives: passives.map((s) => ({ ...s })),
    intro: { enabled: $('introEnabled').checked, seconds: num('introSeconds'), scale: num('introScale') },
  };
  for (const k of ['sa', 'ultra'])
    p[k] = {
      name: val(k + 'Name'),
      description: val(k + 'Description'),
      damage: num(k + 'Damage'),
      atk: num(k + 'Atk'),
      def: num(k + 'Def'),
      turns: num(k + 'Turns'),
      seconds: num(k + 'Seconds'),
      impact: num(k + 'Impact'),
    };
  p.active = {
    enabled: $('activeEnabled').checked,
    name: val('activeName'),
    turn: num('activeTurn'),
    atk: num('activeAtk'),
    def: num('activeDef'),
    ki: num('activeKi'),
    target: num('activeTarget'),
    duration: num('activeDuration'),
    seconds: num('activeSeconds'),
    impact: 0,
  };
  // Só grava os campos de ataque quando usados: projetos de suporte continuam iguais aos da v2.0.
  if (val('activeKind') === 'attack')
    Object.assign(p.active, { attack: true, boost: num('activeBoost'), impact: num('activeImpact') });
  p.notes = val('advancedNotes');
  p.cues = studio.cues || {};
  if (file('cardbg')) p.animatedArt = true;
  if (num('videoRevision')) p.videoRevision = num('videoRevision');
  return p;
}
export function preview() {
  const p = getProject();
  $('prevName').textContent = p.name || 'Novo personagem';
  $('prevTitle').textContent = p.title;
  $('prevElement').textContent = elementRows.find((x) => x[0] === p.element)?.[1];
  for (const [k, v] of [
    ['pHP', p.hp],
    ['pATK', p.atk],
    ['pDEF', p.def],
  ])
    $(k).textContent = v.toLocaleString('pt-BR');
  $('prevCats').innerHTML =
    p.categories
      .slice(0, 5)
      .map((id) => '<span class="pill">' + escapeHtml(catName(id)) + '</span>')
      .join('') + (p.categories.length > 5 ? '<span class="pill">+' + (p.categories.length - 5) + '</span>' : '');
  $('summary').textContent =
    p.name +
    ' · ID ' +
    p.id +
    ' · ' +
    p.categories.length +
    ' categorias · ' +
    p.passives.length +
    ' efeitos passivos · ' +
    p.version +
    '. UUID: ' +
    p.uuid;
}
const pages = [...document.querySelectorAll('nav button')];
export function openPage(k) {
  pages.forEach((b) => b.classList.toggle('active', b.dataset.page === k));
  document.querySelectorAll('section.section').forEach((s) => s.classList.toggle('active', s.id === k));
  preview();
  window.scrollTo(0, 0);
}
pages.forEach((b) => (b.onclick = () => openPage(b.dataset.page)));
document.addEventListener('input', (e) => {
  if (e.target.dataset.k && e.target.type === 'number') {
    let row = e.target.closest('[data-row]');
    if (row) passives[+row.dataset.row][e.target.dataset.k] = +e.target.value;
  }
  preview();
});
$('save').onclick = () =>
  download(
    JSON.stringify({ format: 'eclipse-card-studio-v2', ...getProject() }, null, 2),
    slug(getProject().name) + '.json',
    'application/json',
  );
export function applyProject(p) {
  if (!['eclipse-card-studio-v1', 'eclipse-card-studio-v2'].includes(p.format))
    throw Error('Formato de projeto inválido.');
  const map = {
    name: p.name,
    title: p.title,
    cid: p.id,
    element: p.element,
    cost: p.cost,
    hp: p.hp,
    atk: p.atk,
    def: p.def,
    version: p.version,
    author: p.author,
    uuid: p.uuid,
    leaderName: p.leaderName,
    passiveName: p.passiveName,
    leaderCat: p.leader.category,
    leaderKi: p.leader.ki,
    leaderHP: p.leader.hp,
    leaderATK: p.leader.atk,
    leaderDEF: p.leader.def,
    extra1: p.leader.extras[0] || 0,
    extra2: p.leader.extras[1] || 0,
    extraValue: p.leader.extra,
    introSeconds: p.intro.seconds,
    introScale: p.intro.scale,
  };
  for (const [k, v] of Object.entries(map)) $(k).value = v;
  for (const k of ['sa', 'ultra'])
    for (const v of ['name', 'description', 'damage', 'atk', 'def', 'turns', 'seconds', 'impact'])
      $(k + v[0].toUpperCase() + v.slice(1)).value = p[k][v];
  $('introEnabled').checked = p.intro.enabled;
  p.links.forEach((v, i) => ($('link' + i).value = v));
  selected = new Set(p.categories.map(Number));
  passives = p.passives.map((s) => ({
    effect: effects[s.effect] ? s.effect : 'both',
    when: whenNames.some((x) => x[0] === s.when) ? s.when : 'basic',
    target: targetNames.some((x) => x[0] === s.target) ? s.target : 'self',
    value: Number(s.value) || 0,
    value2: Number(s.value2) || 0,
    turns: Number(s.turns) || 1,
    category: Number(s.category) || 16,
    count: Number(s.count) || 1,
    allyCat: Number(s.allyCat) || 16,
  }));
  categoryRender();
  passiveRender();
  preview();
  openPage('identity');
  if (p.active) {
    for (const k of ['Name', 'Turn', 'Atk', 'Def', 'Ki', 'Target', 'Duration', 'Seconds'])
      $('active' + k).value = p.active[k[0].toLowerCase() + k.slice(1)];
    $('activeEnabled').checked = p.active.enabled;
    $('activeKind').value = p.active.attack ? 'attack' : 'support';
    if (p.active.attack) {
      $('activeBoost').value = p.active.boost ?? 100;
      $('activeImpact').value = p.active.impact;
    }
    syncActiveKind();
  } else $('activeEnabled').checked = false;
  $('advancedNotes').value = p.notes || '';
  $('videoRevision').value = p.videoRevision || 0;
  studio.cues = p.cues || {};
  studio.refreshTimeline?.();
}
function syncActiveKind() {
  const attack = val('activeKind') === 'attack';
  document.querySelectorAll('[data-active-attack]').forEach((el) => (el.hidden = !attack));
  studio.refreshTimeline?.();
}
$('activeKind').onchange = () => {
  // Sem impacto definido, sugere o fim da animação; o ponto exato se marca no Animation Studio.
  if (val('activeKind') === 'attack' && !num('activeImpact'))
    $('activeImpact').value = Math.round(num('activeSeconds') * 900) / 1000;
  syncActiveKind();
};
syncActiveKind();
$('load').onclick = () => $('projectFile').click();
$('projectFile').onchange = async () => {
  try {
    applyProject(JSON.parse(await $('projectFile').files[0].text()));
    studio.clearProjectAssets?.();
    alert('Projeto aberto. Importe as mídias ou use um backup completo.');
  } catch (e) {
    alert(e.message);
  }
};
$('cid').onchange = () => {
  if (val('uuid').startsWith('stunhely-card-')) $('uuid').value = 'stunhely-card-' + val('cid');
};
categoryRender();
passiveRender();
preview();
