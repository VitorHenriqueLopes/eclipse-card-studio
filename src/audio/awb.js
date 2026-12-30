export function buildAwb(entries) {
  const n = entries.length;
  if (n < 1 || n > 65535) throw Error('Quantidade de faixas inválida.');
  const align = 32,
    round = (x) => Math.ceil(x / align) * align,
    head = 16 + n * 2 + (n + 1) * 4;
  let pos = round(head);
  const starts = [],
    ends = [];
  for (const a of entries) {
    starts.push(pos);
    ends.push(pos + a.length);
    pos = round(pos + a.length);
  }
  const b = new Uint8Array(ends.at(-1)),
    v = new DataView(b.buffer);
  b.set(new TextEncoder().encode('AFS2'));
  b[4] = 2;
  b[5] = 4;
  b[6] = 2;
  v.setUint32(8, n, true);
  v.setUint16(12, align, true);
  const o = 16 + n * 2;
  for (let i = 0; i < n; i++) {
    v.setUint16(16 + i * 2, i, true);
    v.setUint32(o + i * 4, i === 0 ? starts[0] : ends[i - 1], true);
    b.set(entries[i], starts[i]);
  }
  v.setUint32(o + n * 4, ends.at(-1), true);
  return b;
}
