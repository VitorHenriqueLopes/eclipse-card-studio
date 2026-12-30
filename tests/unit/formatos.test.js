import { describe, expect, it } from 'vitest';
import { encodeAdx } from '../../src/audio/adx.js';
import { buildAwb } from '../../src/audio/awb.js';
import { inspectMedia } from '../../src/audio/inspect.js';
import { wavPCM } from '../../src/audio/wav.js';
import { zipStore } from '../../src/exporters/zip.js';
import { readZip } from '../../src/importers/zip.js';
import { projectErrors } from '../../src/validation/project.js';
import { fakeUsm, synthetic } from '../helpers/fixtures.js';

const bytes = (b) => new Uint8Array(b);

// Decodificador ADX independente do codificador (mono, blocos de 18 bytes).
function decodeAdx(b) {
  const v = new DataView(b.buffer, b.byteOffset, b.length),
    rate = v.getUint32(8),
    total = v.getUint32(12),
    start = v.getUint16(2) + 4;
  const a = Math.SQRT2 - Math.cos((2 * Math.PI * v.getUint16(16)) / rate),
    k = Math.SQRT2 - 1,
    c = (a - Math.sqrt((a + k) * (a - k))) / k,
    c1 = Math.floor(c * 8192),
    c2 = Math.floor(-c * c * 4096);
  const out = [];
  let h1 = 0,
    h2 = 0;
  for (let o = start; out.length < total; o += 18)
    for (let i = 0; i < 32; i++) {
      let n = (b[o + 2 + (i >> 1)] >> (i % 2 ? 0 : 4)) & 15;
      if (n > 7) n -= 16;
      const x = Math.max(-32768, Math.min(32767, n * v.getUint16(o) + ((c1 * h1 + c2 * h2) >> 12)));
      out.push(x);
      h2 = h1;
      h1 = x;
    }
  return out.slice(0, total);
}

describe('formatos binários', () => {
  it('ADX decodifica para o sinal original', () => {
    const samples = Float32Array.from({ length: 3200 }, (_, i) => Math.sin((2 * Math.PI * 440 * i) / 32000) * 0.5);
    const adx = encodeAdx(samples),
      decoded = decodeAdx(adx);
    expect(Buffer.from(adx.slice(34, 40)).toString()).toBe('(c)CRI');
    const noise = decoded.reduce((s, x, i) => s + (x / 32767 - samples[i]) ** 2, 0),
      signal = samples.reduce((s, x) => s + x * x, 0);
    expect(10 * Math.log10(signal / noise)).toBeGreaterThan(30);
    expect(inspectMedia(adx)).toContain('32000 Hz · 1 canal(is) · 0.10 s');
  });

  it('AWB lista as faixas ADX e recusa banco vazio', () => {
    const adx = encodeAdx(new Float32Array(100));
    expect(inspectMedia(buildAwb([adx, adx, adx]))).toContain('3 entradas · 32 bytes de alinhamento · 3 ADX');
    expect(() => buildAwb([])).toThrow();
  });

  it('USM: conta blocos e detecta truncamento', () => {
    expect(inspectMedia(bytes(fakeUsm()))).toContain('1 blocos de vídeo · 1 blocos de áudio');
    expect(inspectMedia(bytes(fakeUsm(['@SFV'])))).toContain('Não há faixa de áudio');
    expect(() => inspectMedia(bytes(fakeUsm()).slice(0, -5))).toThrow('truncado');
  });

  it('não confunde MP4 renomeado com USM', () => {
    const mp4 = new Uint8Array(32);
    mp4.set(new TextEncoder().encode('ftypisom'), 4);
    expect(inspectMedia(mp4)).toBe('Assinatura não reconhecida.');
  });

  it('WAV PCM tem cabeçalho coerente', () => {
    const v = new DataView(wavPCM(Float32Array.of(0, 1, -1)));
    expect([v.getUint32(24, true), v.getUint32(40, true), v.getInt16(46, true), v.getInt16(48, true)]).toEqual([
      32000, 6, 32767, -32768,
    ]);
  });

  it('ZIP: ida e volta, e caminho com ".." recusado', async () => {
    const f = new File([zipStore({ 'x/project.json': '{"a":"ç"}' })], 'a.zip');
    expect(await (await readZip(f, true))['x/project.json'].text()).toBe('{"a":"ç"}');
    await expect(readZip(new File([zipStore({ '../x.png': 'a' })], 'a.zip'))).rejects.toThrow('Caminho');
    await expect(readZip(new File(['nada'], 'a.zip'))).rejects.toThrow('ZIP inválido');
  });
});

describe('validação do projeto', () => {
  it('aceita a fixture', () => expect(projectErrors(synthetic())).toEqual([]));
  it.each([
    ['ID fora da faixa', (p) => (p.id = 1), 'ID inválido'],
    ['ID reservado', (p) => (p.id = 198762), 'ID inválido'],
    ['UUID vazio', (p) => (p.uuid = ' '), 'UUID'],
    ['links repetidos', (p) => (p.links[1] = p.links[0]), 'sete links'],
    ['líder fora das categorias', (p) => (p.categories = [7]), 'categoria de líder'],
    ['entrada sem passiva', (p) => (p.passives = p.passives.filter((s) => s.when !== 'entry')), 'primeira aparição'],
    ['impacto após o fim', (p) => (p.sa.impact = p.sa.seconds), 'impacto do sa'],
    ['cue além do vídeo', (p) => (p.cues.sa[0].time = 99), 'Evento de som'],
    ['condição sem modelo', (p) => (p.passives[9].category = 98), 'sem modelo'],
  ])('%s', (_, change, message) => {
    const p = synthetic();
    change(p);
    expect(projectErrors(p).join('\n')).toContain(message);
  });
});
