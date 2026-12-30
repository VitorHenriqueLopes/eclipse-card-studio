import { readFileSync } from 'node:fs';

export const synthetic = () => JSON.parse(readFileSync(new URL('../fixtures/sintetico.json', import.meta.url), 'utf8'));

const ascii = (s) => new TextEncoder().encode(s);

// Bytes mínimos só para exercitar o fluxo do estúdio. NÃO são mídias reproduzíveis pelo jogo.
export function fakeUsm(tags = ['@SFV', '@SFA']) {
  const chunk = (tag) => {
    const b = new Uint8Array(32);
    b.set(ascii(tag));
    new DataView(b.buffer).setUint32(4, 24);
    return b;
  };
  return Buffer.concat(['CRID', ...tags].map(chunk));
}
export const fakeLwf = () => Buffer.from(ascii('LWF\0fixture-sintetica'));
export const png1x1 = () =>
  Buffer.from(
    'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
    'base64',
  );
