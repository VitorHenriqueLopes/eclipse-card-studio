// Read ordinary ZIP central directory, without network or external dependencies.
export async function readZip(f, full = false) {
  const a = new Uint8Array(await f.arrayBuffer()),
    v = new DataView(a.buffer);
  let e = -1;
  for (let i = a.length - 22; i >= Math.max(0, a.length - 65557); i--)
    if (v.getUint32(i, true) === 0x06054b50) {
      e = i;
      break;
    }
  if (e < 0) throw Error('ZIP inválido.');
  let o = v.getUint32(e + 16, true),
    count = v.getUint16(e + 10, true);
  const files = Object.create(null);
  for (let j = 0; j < count; j++) {
    if (v.getUint32(o, true) !== 0x02014b50) throw Error('Diretório ZIP inválido.');
    const method = v.getUint16(o + 10, true),
      size = v.getUint32(o + 20, true),
      nl = v.getUint16(o + 28, true),
      xl = v.getUint16(o + 30, true),
      cl = v.getUint16(o + 32, true),
      offset = v.getUint32(o + 42, true),
      name = new TextDecoder().decode(a.slice(o + 46, o + 46 + nl));
    o += 46 + nl + xl + cl;
    if (name.endsWith('/')) continue;
    if (!full && !/\.(png|lwf|usm)$/i.test(name)) continue;
    if (name.includes('..') || name.startsWith('/')) throw Error('Caminho ZIP inválido.');
    const start = offset + 30 + v.getUint16(offset + 26, true) + v.getUint16(offset + 28, true),
      b = a.slice(start, start + size);
    if (start + size > a.length) throw Error('ZIP truncado.');
    let data;
    if (method === 0) data = b;
    else if (method === 8)
      data = new Uint8Array(
        await new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer(),
      );
    else throw Error('Método de compressão não suportado.');
    const ext = name.split('.').pop().toLowerCase(),
      mime =
        {
          mp4: 'video/mp4',
          webm: 'video/webm',
          wav: 'audio/wav',
          mp3: 'audio/mpeg',
          ogg: 'audio/ogg',
          m4a: 'audio/mp4',
          png: 'image/png',
          jpg: 'image/jpeg',
          jpeg: 'image/jpeg',
          webp: 'image/webp',
          json: 'application/json',
        }[ext] || 'application/octet-stream';
    files[name] = new File([data], name.split('/').pop(), { type: mime });
  }
  return files;
}
