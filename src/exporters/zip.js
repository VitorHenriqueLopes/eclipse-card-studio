const utf = new TextEncoder();
const ct = Array.from({ length: 256 }, (_, i) => {
  let c = i;
  for (let j = 0; j < 8; j++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});
export function crc32(b) {
  let c = 0xffffffff;
  for (const v of b) c = ct[(c ^ v) & 255] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
export function zipStore(files) {
  const parts = [],
    central = [];
  let off = 0,
    cs = 0;
  const h = (len) => {
    const a = new Uint8Array(len);
    return [a, new DataView(a.buffer)];
  };
  for (const [name, data] of Object.entries(files)) {
    const n = utf.encode(name),
      b = typeof data === 'string' ? utf.encode(data) : data,
      crc = crc32(b),
      [l, v] = h(30);
    v.setUint32(0, 0x04034b50, true);
    v.setUint16(4, 20, true);
    v.setUint16(6, 0x800, true);
    v.setUint32(14, crc, true);
    v.setUint32(18, b.length, true);
    v.setUint32(22, b.length, true);
    v.setUint16(26, n.length, true);
    parts.push(l, n, b);
    const [c, d] = h(46);
    d.setUint32(0, 0x02014b50, true);
    d.setUint16(4, 20, true);
    d.setUint16(6, 20, true);
    d.setUint16(8, 0x800, true);
    d.setUint32(16, crc, true);
    d.setUint32(20, b.length, true);
    d.setUint32(24, b.length, true);
    d.setUint16(28, n.length, true);
    d.setUint32(42, off, true);
    central.push(c, n);
    cs += 46 + n.length;
    off += 30 + n.length + b.length;
  }
  const [e, v] = h(22),
    count = Object.keys(files).length;
  v.setUint32(0, 0x06054b50, true);
  v.setUint16(8, count, true);
  v.setUint16(10, count, true);
  v.setUint32(12, cs, true);
  v.setUint32(16, off, true);
  return new Blob([...parts, ...central, e], { type: 'application/zip' });
}
