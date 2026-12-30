import { expect, it } from 'vitest';
import { outputSize, placement, sceneIndexAt } from '../../src/animation/framing.js';
import { encodeAdx, encodeAdxChannels } from '../../src/audio/adx.js';
import { inspectMedia, usmHeaders } from '../../src/audio/inspect.js';
import { readUtf, writeUtf } from '../../src/core/utf-table.js';
import { buildUsm } from '../../src/exporters/usm.js';

const FPS = 30,
  COUNT = 65;
const frames = Array.from({ length: COUNT }, (_, i) => ({
  data: new Uint8Array(100 + i * 7).fill(i),
  key: i % 30 === 0,
}));
const samples = Float32Array.from({ length: (48000 * COUNT) / FPS }, (_, i) => Math.sin(i / 20) / 2);
const adx = encodeAdxChannels([samples, samples.map((x) => -x)], 48000);
const audio = { adx, rate: 48000, channels: 2, samples: samples.length };
const build = (codec, extra = {}) =>
  buildUsm({ name: 'teste', codec, width: 640, height: 360, fps: FPS, frames, audio, ...extra });

function chunks(b) {
  const v = new DataView(b.buffer),
    out = [];
  for (let i = 0; i < b.length; i += 8 + v.getUint32(i + 4)) {
    const end = i + 8 + v.getUint32(i + 4) - v.getUint16(i + 10);
    out.push({
      at: i,
      tag: String.fromCharCode(...b.subarray(i, i + 4)),
      type: b[i + 15],
      time: v.getUint32(i + 16),
      data: b.subarray(i + 32, end),
    });
  }
  return out;
}
const join = (list) => Uint8Array.from(list.flatMap((c) => [...c.data]));

it('@UTF: ida e volta, com colunas constantes e negativas', () => {
  const columns = [
    ['a', 'i64'],
    ['b', 'i16'],
    ['c', 'string'],
    ['d', 'i8'],
  ];
  const rows = [
    [2 ** 40, -1, 'olá', 5],
    [7, -1, 'x', 5],
  ];
  const t = readUtf(writeUtf('TABELA', columns, rows));
  expect(t.name).toBe('TABELA');
  expect(t.rows).toEqual([
    { a: 2 ** 40, b: -1, c: 'olá', d: 5 },
    { a: 7, b: -1, c: 'x', d: 5 },
  ]);
});

it.each(['h264', 'vp9', 'av1'])('USM %s: cabeçalhos, blocos e tabela de busca', (codec) => {
  const b = build(codec),
    all = chunks(b),
    of = (tag, type) => all.filter((c) => c.tag === tag && c.type === type);
  expect(all.every((c) => c.at % 32 === 0)).toBe(true);
  expect(all[1].at).toBe(2048);
  const streams = readUtf(all[0].data).rows;
  expect(streams.map((r) => r.filesize)[0]).toBe(b.length);
  expect(streams.map((r) => r.stmid)).toEqual([0, 0x40534656, 0x40534641]);
  const { video, audio: tracks } = usmHeaders(b);
  expect(video).toMatchObject({
    width: 640,
    height: 360,
    total_frames: COUNT,
    mpeg_codec: { h264: 5, vp9: 9, av1: 10 }[codec],
  });
  expect(tracks).toHaveLength(1);
  const pictures = of('@SFV', 0);
  expect(pictures).toHaveLength(COUNT);
  expect(join(of('@SFA', 0))).toEqual(adx);
  if (codec === 'h264') expect(pictures.map((c) => c.data)).toEqual(frames.map((f) => f.data));
  else
    expect(String.fromCharCode(...pictures[0].data.subarray(0, 12)).replace(/[^A-Z0-9]/g, '')).toBe(
      codec === 'vp9' ? 'DKIFVP90' : 'DKIFAV01',
    );
  const seek = readUtf(of('@SFV', 3)[0].data).rows;
  expect(seek.map((r) => r.ofs_frmid)).toEqual([0, 30, 60]);
  for (const r of seek)
    expect(all.find((c) => c.at === r.ofs_byte)).toMatchObject({
      tag: '@SFV',
      type: 0,
      time: Math.floor(r.ofs_frmid * 99.9 + 1e-6),
    });
  expect(inspectMedia(b)).toContain('640×360 · 30 FPS · 65 quadros');
});

it('USM sem áudio e entradas inválidas', () => {
  expect(inspectMedia(build('h264', { audio: null }))).toContain('Não há faixa de áudio');
  expect(() => build('mpeg')).toThrow('Codec');
  expect(() => build('h264', { frames: [{ data: new Uint8Array(4), key: false }] })).toThrow('quadro-chave');
  expect(() => build('h264', { name: 'x'.repeat(2000) })).toThrow('longo demais');
});

it('ADX estéreo intercala canais independentes', () => {
  const left = encodeAdx(samples, 48000);
  expect(adx[7]).toBe(2);
  for (let i = 0; i < 50; i++)
    expect(adx.slice(40 + i * 36, 58 + i * 36)).toEqual(left.slice(40 + i * 18, 58 + i * 18));
});

it('enquadramento: tamanho do jogo, zoom, posição e cenas', () => {
  const hd = { width: 1920, height: 1080 };
  expect(outputSize('game', 'sa', hd)).toEqual([852, 1136]);
  expect(outputSize('game', 'intro', hd)).toEqual([852, 1536]);
  expect(outputSize('852x1136', 'intro', hd)).toEqual([852, 1136]);
  expect(outputSize('0', 'sa', hd)).toEqual([1920, 1080]);
  expect(outputSize('360', 'sa', hd)).toEqual([640, 360]);
  const screen = [852, 1136],
    round = (p) => Object.values(p).map(Math.round);
  expect(round(placement(hd, screen, { zoom: 0 }))).toEqual([0, 328, 852, 479]);
  expect(round(placement(hd, screen, { zoom: 1, x: 0 })).map((n) => n + 0)).toEqual([0, 0, 2020, 1136]);
  expect(round(placement(hd, screen, { zoom: 1, x: 1 }))[0]).toBe(-1168);
  const half = placement(hd, screen, { zoom: 0.5, x: 1 });
  expect(half.left + half.width).toBeCloseTo(852);
  expect(half.top).toBeCloseTo((1136 - half.height) / 2);
  const scenes = [{ time: 0 }, { time: 2.5 }, { time: 4 }];
  expect([-1, 0, 2.49, 2.5, 3.9, 99].map((t) => sceneIndexAt(scenes, t))).toEqual([0, 0, 0, 1, 1, 2]);
});
