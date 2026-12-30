import { DB } from '../core/database.js';
import { effects } from '../core/effects.js';
import { $, num, opts, val } from './dom.js';
import { getProject } from './editor.js';

$('simCat').innerHTML = opts(DB.categories);
$('simCat').value = val('leaderCat');
let stacks = [],
  simHistory = [];
function simCalc() {
  const p = getProject(),
    turn = num('simTurn'),
    entry = num('simEntry'),
    ki = num('simKi'),
    count = num('simTeam'),
    cat = num('simCat'),
    leaders = num('simLeader'),
    hit = $('simHit').checked;
  const valid = turn >= entry;
  let a = 0,
    d = 0,
    k = 0,
    dr = 0,
    dodge = 0,
    crit = 0,
    guard = false,
    add = 0,
    effective = false,
    names = [];
  for (const s of p.passives) {
    if (s.target === 'other' || (s.target === 'allies' && !p.categories.includes(+s.allyCat))) continue;
    let on =
      valid &&
      {
        basic: true,
        entry: turn - entry < +s.turns,
        hit,
        hit7: hit && turn - entry < 7,
        ki24: ki === 24,
        team: +s.category === cat && count >= +s.count,
      }[s.when];
    if (!on) continue;
    const v = +s.value;
    switch (s.effect) {
      case 'ki':
        k += v;
        break;
      case 'atk':
        a += v;
        break;
      case 'def':
        d += v;
        break;
      case 'both':
        a += v;
        d += +s.value2;
        break;
      case 'guard':
        guard = true;
        break;
      case 'dr':
        dr += v;
        break;
      case 'dodge':
        dodge += v;
        break;
      case 'crit':
        crit += v;
        break;
      case 'additional':
        add++;
        break;
      case 'effective':
        effective = true;
        break;
    }
    names.push(effects[s.effect][0] + ' · ' + s.when);
  }
  if (p.active.enabled && $('simActive').checked && turn >= p.active.turn) {
    a += p.active.atk;
    d += p.active.def;
    k += p.active.ki;
    names.push(p.active.attack ? 'Active Skill (dano do ataque não estimado)' : 'Active Skill de suporte');
  }
  const activeStacks = stacks.filter((s) => s.end >= turn && s.start <= turn);
  const sa = activeStacks.reduce((n, s) => n + s.atk, 0),
    sd = activeStacks.reduce((n, s) => n + s.def, 0);
  const qualified = p.categories.includes(p.leader.category),
    extra = qualified && p.leader.extras.some((c) => p.categories.includes(c)) ? p.leader.extra : 0;
  const lf = (x) => (qualified ? 1 + (leaders * (x + extra)) / 100 : 1);
  const atk = Math.round(p.atk * lf(p.leader.atk) * (1 + a / 100) * (1 + sa / 100)),
    def = Math.round(p.def * lf(p.leader.def) * (1 + d / 100) * (1 + sd / 100)),
    hp = Math.round(p.hp * lf(p.leader.hp));
  const fmt = (x) => Math.round(x).toLocaleString('pt-BR');
  $('simStats').innerHTML = [
    ['HP estimado', fmt(hp)],
    ['ATK estimado', fmt(atk)],
    ['DEF estimada', fmt(def)],
    ['Redução de dano', Math.min(100, dr) + '%'],
    ['Esquiva', Math.min(100, dodge) + '%'],
    ['Crítico', Math.min(100, crit) + '%'],
  ]
    .map(([s, v]) => '<div><span class="muted">' + s + '</span><strong>' + v + '</strong></div>')
    .join('');
  $('simEffects').replaceChildren();
  for (const s of [
    ...names,
    'Ki passivo +' + k,
    'Stacks ATK +' + sa + '% / DEF +' + sd + '%',
    'Super Attacks adicionais: ' + add,
    guard ? 'Guarda ativa' : 'Sem guarda',
    effective ? 'Efetivo contra todos os tipos' : 'Sem efetividade universal',
  ]) {
    const div = document.createElement('div');
    div.className = 'muted';
    div.textContent = s;
    $('simEffects').append(div);
  }
  $('simLog').textContent = simHistory.slice(-12).join(' · ') || 'Nenhum ataque registrado.';
  return { add, p, turn, entry, ki };
}
$('simAttack').onclick = () => {
  const s = simCalc();
  if (s.turn < s.entry || s.ki < 12) {
    alert('Necessário estar em campo e ter 12 Ki.');
    return;
  }
  const list = [s.ki >= 18 ? s.p.ultra : s.p.sa, ...Array(s.add).fill(s.p.sa)];
  for (const a of list) {
    stacks.push({ start: s.turn, end: a.turns === 999 ? 9999 : s.turn + a.turns - 1, atk: a.atk, def: a.def });
    simHistory.push('T' + s.turn + ': ' + a.name);
  }
  simCalc();
};
$('simNext').onclick = () => {
  $('simTurn').value = num('simTurn') + 1;
  $('simHit').checked = false;
  $('simActive').checked = false;
  simCalc();
};
$('simReset').onclick = () => {
  stacks = [];
  simHistory = [];
  $('simTurn').value = 1;
  simCalc();
};
document.addEventListener('input', () => {
  if ($('sim').classList.contains('active')) simCalc();
});
document.querySelector('[data-page=sim]').addEventListener('click', simCalc);
