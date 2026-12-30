import { DB } from './database.js';

export const catName = (id) => DB.categories.find((x) => x[0] === Number(id))?.[1] || 'Category ' + id;
export const catTarget = (id, neg = false) => [neg ? 2 : 1, Number(id)];
export const effects = {
  ki: ['Ki', 5, 0],
  atk: ['ATK', 1, 2],
  def: ['DEF', 2, 2],
  both: ['ATK & DEF', 3, 2],
  guard: ['Guards all attacks', 78, 0],
  effective: ['Attacks effective against all Types', 76, 0],
  dodge: ['Chance to evade', 91, 2],
  crit: ['Chance to perform a critical hit', 90, 2],
  dr: ['Damage reduction', 13, 2],
  additional: ['Additional Super Attack', 81, 0],
};

export const whenNames = [
  ['basic', 'Básico'],
  ['entry', 'Primeira aparição'],
  ['hit', 'Ao receber ataque'],
  ['hit7', 'Ao receber ataque, primeiros 7 turnos'],
  ['ki24', 'Atacando com 24 Ki'],
  ['team', 'Quantidade de aliados da categoria'],
];
export const targetNames = [
  ['self', 'Próprio personagem'],
  ['allies', 'Aliados de categoria'],
  ['other', 'Aliados de categoria (exceto si)'],
];

export const elementRows = [
  ...['AGL', 'TEQ', 'INT', 'STR', 'PHY'].map((x, i) => [i + 10, 'Super ' + x]),
  ...['AGL', 'TEQ', 'INT', 'STR', 'PHY'].map((x, i) => [i + 20, 'Extreme ' + x]),
];
