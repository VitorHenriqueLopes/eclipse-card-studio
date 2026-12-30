// Tabelas CRI @UTF: usadas nos cabeçalhos de USM (e, no futuro, ACB). Números em big-endian.
const TYPES = {
  i8: [0x10, 1, 'Int8'],
  i16: [0x12, 2, 'Int16'],
  u16: [0x13, 2, 'Uint16'],
  i32: [0x14, 4, 'Int32'],
  u32: [0x15, 4, 'Uint32'],
  i64: [0x16, 8, 'BigInt64'],
  string: [0x1a, 4, 'Uint32'],
};
const PER_TABLE = 0x20, // valor único, gravado na definição da coluna
  PER_ROW = 0x40;

// columns: [nome, tipo][]; rows: valores na ordem das colunas.
export function writeUtf(name, columns, rows) {
  const enc = new TextEncoder(),
    strings = [],
    offsets = new Map();
  let stringSize = 0;
  const text = (s) => {
    if (!offsets.has(s)) {
      const b = enc.encode(s + '\0');
      offsets.set(s, stringSize);
      strings.push(b);
      stringSize += b.length;
    }
    return offsets.get(s);
  };
  text('<NULL>');
  const nameOffset = text(name);
  const constant = columns.map((_, c) => rows.length > 1 && rows.every((r) => r[c] === rows[0][c]));
  columns.forEach(([n]) => text(n));
  rows.forEach((r) => r.forEach((x, c) => columns[c][1] === 'string' && text(x)));
  const sizeOf = (c) => TYPES[columns[c][1]][1];
  const schema = columns.reduce((n, _, c) => n + 5 + (constant[c] ? sizeOf(c) : 0), 0),
    rowSize = columns.reduce((n, _, c) => n + (constant[c] ? 0 : sizeOf(c)), 0),
    rowsAt = 32 + schema,
    stringsAt = rowsAt + rowSize * rows.length,
    total = Math.ceil((stringsAt + stringSize) / 8) * 8;
  const out = new Uint8Array(total),
    v = new DataView(out.buffer);
  const put = (at, c, x) => {
    const [, size, method] = TYPES[columns[c][1]];
    v['set' + method](at, columns[c][1] === 'string' ? text(x) : columns[c][1] === 'i64' ? BigInt(x) : x);
    return at + size;
  };
  out.set(enc.encode('@UTF'));
  [total - 8, rowsAt - 8, stringsAt - 8, total - 8, nameOffset].forEach((x, i) => v.setUint32(4 + i * 4, x));
  v.setUint16(24, columns.length);
  v.setUint16(26, rowSize);
  v.setUint32(28, rows.length);
  let at = 32;
  columns.forEach(([n, type], c) => {
    out[at] = TYPES[type][0] | (constant[c] ? PER_TABLE : PER_ROW);
    v.setUint32(at + 1, text(n));
    at += 5;
    if (constant[c]) at = put(at, c, rows[0][c]);
  });
  for (const row of rows) row.forEach((x, c) => !constant[c] && (at = put(at, c, x)));
  at = stringsAt;
  for (const b of strings) {
    out.set(b, at);
    at += b.length;
  }
  return out;
}

const READ = {
  0: ['Int8', 1],
  1: ['Uint8', 1],
  2: ['Int16', 2],
  3: ['Uint16', 2],
  4: ['Int32', 4],
  5: ['Uint32', 4],
  6: ['BigInt64', 8],
  7: ['BigUint64', 8],
  8: ['Float32', 4],
  9: ['Float64', 8],
  10: ['Uint32', 4], // texto
  11: ['BigUint64', 8], // bloco de dados: deslocamento e tamanho, não interpretados
};
export function readUtf(b) {
  const v = new DataView(b.buffer, b.byteOffset, b.byteLength);
  if (new TextDecoder().decode(b.subarray(0, 4)) !== '@UTF') throw Error('Tabela @UTF ausente.');
  const [rowsAt, stringsAt] = [8, 12].map((i) => v.getUint32(i) + 8),
    text = (o) => {
      const from = stringsAt + o,
        end = b.indexOf(0, from);
      if (from >= b.length || end < 0) throw Error('Texto @UTF fora da tabela.');
      return new TextDecoder().decode(b.subarray(from, end));
    };
  const value = (type, at) => {
    const x = v['get' + READ[type][0]](at);
    return type === 10 ? text(x) : typeof x === 'bigint' ? Number(x) : x;
  };
  const columns = [];
  let at = 32;
  for (let i = 0; i < v.getUint16(24); i++) {
    const type = b[at] & 15,
      storage = b[at] & 0xf0;
    if (!READ[type]) throw Error('Tipo de coluna @UTF desconhecido.');
    const column = { name: text(v.getUint32(at + 1)), type, storage };
    at += 5;
    if (storage === PER_TABLE || storage === 0x30) {
      column.value = value(type, at);
      at += READ[type][1];
    }
    columns.push(column);
  }
  const rows = [],
    rowSize = v.getUint16(26);
  for (let r = 0; r < v.getUint32(28); r++) {
    let p = rowsAt + r * rowSize;
    const row = {};
    for (const c of columns)
      if (c.storage === PER_ROW || c.storage === 0x50) {
        row[c.name] = value(c.type, p);
        p += READ[c.type][1];
      } else row[c.name] = c.value ?? 0;
    rows.push(row);
  }
  return { name: text(v.getUint32(20)), rows };
}
