import { DatabaseSync } from 'node:sqlite';
import { describe, expect, it } from 'vitest';
import { movieLua } from '../../src/exporters/lua.js';
import { makeSQL } from '../../src/exporters/sql.js';
import { synthetic } from '../helpers/fixtures.js';

// Cria tabelas a partir das colunas usadas nos INSERTs (o esquema real do jogo não está no repositório).
function load(sql) {
  const db = new DatabaseSync(':memory:');
  const tables = new Map();
  for (const [, table, cols] of sql.matchAll(/INSERT INTO "(\w+)" \(([^)]+)\)/g))
    tables.set(table, new Set([...(tables.get(table) || []), ...cols.split(',')]));
  tables.get('passive_skills').add('"passive_skill_effect_id"');
  for (const [table, cols] of tables)
    db.exec(`CREATE TABLE "${table}" (${[...cols].map((c) => (c === '"id"' ? '"id" INTEGER PRIMARY KEY' : c))})`);
  db.exec(sql);
  return db;
}
const orphans = (db, table, col, target) =>
  db
    .prepare(
      `SELECT "${col}" v FROM "${table}" WHERE "${col}" NOT IN (0) AND "${col}" NOT IN (SELECT id FROM "${target}")`,
    )
    .all();

describe('SQL exportado', () => {
  it('liga a arte animada só quando ela existe', () => {
    const p = synthetic();
    expect(makeSQL(p).sql).not.toContain('bg_effect_id');
    const m = makeSQL({ ...p, animatedArt: true });
    expect(load(m.sql).prepare('SELECT bg_effect_id v FROM cards').get().v).toBe(m.base);
  });
  it('revisão dos vídeos muda o nome do arquivo e a referência no SQL', () => {
    const p = { ...synthetic(), videoRevision: 1 },
      m = makeSQL(p);
    expect(m.packs.sa).toBe('sp_effect_a1_' + p.id + '101');
    const names = load(m.sql)
      .prepare('SELECT pack_name n FROM effect_packs')
      .all()
      .map((x) => x.n);
    expect(names.sort()).toEqual(Object.values(m.packs).sort());
    expect(makeSQL(synthetic()).packs.sa).toBe('sp_effect_a1_' + p.id + '1');
  });
  it('Active Skill de ataque causa dano e mantém os efeitos de suporte', () => {
    const p = synthetic();
    p.active = { ...p.active, enabled: true, attack: true, boost: 100, seconds: 6, impact: 4.5 };
    const m = makeSQL(p),
      db = load(m.sql);
    expect({ ...db.prepare('SELECT increase_rate r, aim_target a FROM ultimate_specials').get() }).toEqual({
      r: 650,
      a: 0,
    });
    expect(orphans(db, 'active_skill_sets', 'ultimate_special_id', 'ultimate_specials')).toEqual([]);
    expect(db.prepare('SELECT script_name s FROM special_views WHERE id=?').get(m.base + 31).s).toBe('ut' + p.id);
    const lua = movieLua('active', p, m);
    expect(lua).toContain('\ndealDamage(270)\n');
    expect(lua).toContain('_IS_SKIP_ == 1 then dealDamage(1)');
    const none = { ...p, active: { ...p.active, atk: 0, def: 0, ki: 0, boost: 0 } };
    const only = load(makeSQL(none).sql);
    expect(only.prepare('SELECT increase_rate r FROM ultimate_specials').get().r).toBe(550);
    expect(only.prepare('SELECT effect_description d FROM active_skill_sets').get().d).toBe(
      'Causes ultimate damage to enemy',
    );
  });
  it('executa no SQLite sem IDs duplicados e sem referências órfãs', () => {
    const db = load(makeSQL(synthetic()).sql);
    for (const [table, col, target] of [
      ['cards', 'character_id', 'characters'],
      ['cards', 'card_unique_info_id', 'card_unique_infos'],
      ['cards', 'passive_skill_set_id', 'passive_skill_sets'],
      ['cards', 'leader_skill_set_id', 'leader_skill_sets'],
      ['card_specials', 'card_id', 'cards'],
      ['card_specials', 'special_set_id', 'special_sets'],
      ['card_specials', 'view_id', 'special_views'],
      ['specials', 'special_set_id', 'special_sets'],
      ['leader_skills', 'leader_skill_set_id', 'leader_skill_sets'],
      ['leader_skills', 'sub_target_type_set_id', 'sub_target_type_sets'],
      ['passive_skills', 'sub_target_type_set_id', 'sub_target_type_sets'],
      ['passive_skills', 'passive_skill_effect_id', 'passive_skill_effects'],
      ['passive_skill_set_relations', 'passive_skill_id', 'passive_skills'],
      ['passive_skill_set_relations', 'passive_skill_set_id', 'passive_skill_sets'],
      ['card_active_skills', 'active_skill_set_id', 'active_skill_sets'],
      ['active_skills', 'active_skill_set_id', 'active_skill_sets'],
      ['active_skill_sets', 'special_view_id', 'special_views'],
      ['card_category_id_aggregations', 'card_id', 'cards'],
    ])
      expect(orphans(db, table, col, target), `${table}.${col}`).toEqual([]);
  });

  it('preserva valores configurados', () => {
    const p = synthetic(),
      db = load(makeSQL(p).sql),
      card = { ...db.prepare('SELECT * FROM cards').get() };
    expect(card).toMatchObject({
      id: 1990011,
      name: p.name,
      hp_max: 28500,
      atk_max: 27500,
      def_max: 24500,
      element: 22,
    });
    expect([1, 2, 3, 4, 5, 6, 7].map((i) => card[`link_skill${i}_id`])).toEqual(p.links);
    expect(db.prepare('SELECT count(*) n FROM passive_skills').get().n).toBe(13);
    const values = db.prepare(
      'SELECT eff_value1 a, eff_value2 b, eff_value3 c FROM passive_skills WHERE efficacy_type=?',
    );
    expect({ ...values.get(13) }).toEqual({ a: 35, b: 0, c: 0 }); // 65% de redução = 35% do dano recebido
    expect({ ...values.get(81) }).toEqual({ a: 0, b: 0, c: 100 });
    expect(JSON.parse(db.prepare('SELECT card_category_ids c FROM card_category_id_aggregations').get().c)).toEqual(
      p.categories,
    );
  });

  it('escapa texto livre', () => {
    const name = `x'); DROP TABLE cards;--`;
    expect(
      load(makeSQL({ ...synthetic(), name }).sql)
        .prepare('SELECT name FROM cards')
        .get().name,
    ).toBe(name);
  });

  // Defeito herdado da v2.0, mantido de propósito: mudar IDs exige decisão de compatibilidade (docs/LIMITACOES.md).
  it('CONHECIDO: Active Skill do ID N colide com a view de 12 Ki do ID N+2', () => {
    const views = (id) =>
      [...makeSQL({ ...synthetic(), id }).sql.matchAll(/INTO "special_views" \([^)]*\) VALUES \((\d+)/g)].map(
        (m) => m[1],
      );
    expect(views(199001).filter((v) => views(199003).includes(v))).toHaveLength(1);
  });
});
