import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { encodeAdx } from '../../src/audio/adx.js';
import { buildAwb } from '../../src/audio/awb.js';
import { DB } from '../../src/core/database.js';
import { effects, whenNames } from '../../src/core/effects.js';
import { movieLua } from '../../src/exporters/lua.js';
import { makeSQL } from '../../src/exporters/sql.js';
import { crc32, zipStore } from '../../src/exporters/zip.js';
import { synthetic } from '../helpers/fixtures.js';
import { legacy } from '../helpers/legacy.js';

const same = (p) => {
  const now = makeSQL(p),
    before = legacy.makeSQL(p);
  expect(now.sql).toBe(before.sql);
  for (const k of ['intro', 'sa', 'ultra', ...(p.active.enabled ? ['active'] : [])])
    expect(movieLua(k, p, now)).toBe(legacy.movieLua(k, p, before));
};

describe('paridade com os scripts recuperados da v2.0', () => {
  it('banco de referência é idêntico', () => expect(DB).toEqual(JSON.parse(JSON.stringify(legacy.DB))));

  it('fixture sintética', () => same(synthetic()));

  it('todas as combinações de efeito, condição e alvo', () => {
    for (const effect of Object.keys(effects))
      for (const [when] of whenNames)
        for (const target of ['self', 'allies', 'other']) {
          const p = synthetic();
          p.intro.enabled = false;
          p.passives = [{ effect, when, target, value: 30, value2: 45, turns: 5, category: 61, count: 4, allyCat: 93 }];
          same(p);
        }
  });

  it('todos os elementos, turnos de Active Skill e entrada desligada', () => {
    for (const element of [10, 11, 12, 13, 14, 20, 21, 22, 23, 24]) same({ ...synthetic(), element });
    for (const turn of [3, 4, 5, 6]) same({ ...synthetic(), active: { ...synthetic().active, turn, target: 2 } });
    same({ ...synthetic(), intro: { enabled: false, seconds: 5, scale: 1 } });
    same({ ...synthetic(), active: { ...synthetic().active, enabled: false } });
  });

  it('ADX, AWB, CRC e ZIP', async () => {
    const samples = Float32Array.from({ length: 1000 }, (_, i) => Math.sin(i / 9) * 0.7);
    const adx = encodeAdx(samples);
    expect(adx).toEqual(Uint8Array.from(legacy.encodeAdx(samples)));
    expect(buildAwb([adx, adx])).toEqual(Uint8Array.from(legacy.buildAwb([adx, adx])));
    expect(crc32(adx)).toBe(legacy.crc32(adx));
    const files = { 'a/ç.txt': 'olá', 'b.bin': adx };
    const bytes = async (b) => Buffer.from(await b.arrayBuffer());
    expect((await bytes(zipStore(files))).equals(await bytes(legacy.zipStore(files)))).toBe(true);
  });
});

const local = new URL('../fixtures/local/', import.meta.url);
const pairs = readdirSync(local).filter(
  (f) => f.endsWith('.json') && existsSync(new URL(f.replace(/json$/, 'sql'), local)),
);
describe.skipIf(!pairs.length)('projetos reais locais (não versionados)', () => {
  it.each(pairs)('%s gera o SQL de referência byte a byte', (f) => {
    const p = JSON.parse(readFileSync(new URL(f, local), 'utf8'));
    expect(makeSQL(p).sql).toBe(readFileSync(new URL(f.replace(/json$/, 'sql'), local), 'utf8'));
  });
});
