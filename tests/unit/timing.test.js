import { expect, it } from 'vitest';
import { lastImpact, placeImpact, timelineExtent } from '../../src/animation/timing.js';

it('a barra cobre o vídeo inteiro', () => {
  expect(timelineExtent(5, 8)).toBe(8);
  expect(timelineExtent(9, 8)).toBe(9);
  expect(timelineExtent(5, NaN)).toBe(5);
  expect(timelineExtent(5, Infinity)).toBe(5);
});

it('preserva o tempo marcado e só estende até o fim do vídeo', () => {
  expect(placeImpact(8.65, 10.433, 10.433)).toEqual({ impact: 8.65, seconds: 10.433, note: null });
  expect(placeImpact(7, 5, 8.0004)).toEqual({ impact: 7, seconds: 8, note: 'extended' });
  expect(placeImpact(7, 5, Infinity).note).toBe('clamped');
  expect(placeImpact(NaN, 5, NaN).impact).toBe(0);
  expect(placeImpact(-1, 5, NaN).impact).toBe(0);
});

it('o impacto sempre cai antes do último quadro', () => {
  for (const seconds of [0.1, 1, 5.2, 10.433, 13.767, 39.77])
    for (const media of [NaN, seconds, seconds * 2.3])
      for (let i = 0; i <= 50; i++) {
        const r = placeImpact((i / 50) * seconds * 2.3, seconds, media);
        expect(r.impact).toBeLessThan(r.seconds);
        expect(Math.round(r.impact * 60)).toBeLessThan(Math.round(r.seconds * 60));
      }
  expect(lastImpact(0.01)).toBe(0);
});
