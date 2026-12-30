export function inspectMedia(a) {
  const v = new DataView(a.buffer, a.byteOffset, a.byteLength),
    str = (i, n) => new TextDecoder().decode(a.subarray(i, i + n)),
    s = str(0, 4);
  if (s === 'CRID') {
    let i = 0,
      n = 0,
      audio = 0,
      video = 0;
    while (i + 8 <= a.length) {
      const tag = str(i, 4),
        len = v.getUint32(i + 4);
      if (len < 24 || i + len + 8 > a.length) throw Error('Chunk USM truncado no byte ' + i);
      if (tag === '@SFA') audio++;
      if (tag === '@SFV') video++;
      n++;
      i += len + 8;
    }
    if (i !== a.length) throw Error('Dados residuais no USM.');
    return (
      'USM CRID válido na estrutura · ' +
      video +
      ' blocos de vídeo · ' +
      audio +
      ' blocos de áudio · ' +
      n +
      ' blocos totais' +
      (!audio
        ? '\n  Não há faixa de áudio interna detectada.'
        : '\n  Faixa interna detectada; codec/reprodução não validado.')
    );
  }
  if (s === 'AFS2') {
    const count = v.getUint32(8, true),
      align = v.getUint16(12, true),
      os = a[5],
      is = a[6];
    if (!align || !os || !is || count > 100000 || 16 + count * is + (count + 1) * os > a.length)
      throw Error('Cabeçalho AWB inválido.');
    const o = 16 + count * is;
    let adx = 0,
      hca = 0;
    for (let i = 0; i < count; i++) {
      let off = 0;
      for (let j = os - 1; j >= 0; j--) off = off * 256 + a[o + i * os + j];
      off = Math.ceil(off / align) * align;
      if (off + 4 > a.length) throw Error('Offset AWB inválido.');
      if (a[off] === 128 && a[off + 1] === 0) adx++;
      if ((a[off] & 127) === 72 && (a[off + 1] & 127) === 67 && (a[off + 2] & 127) === 65) hca++;
    }
    return (
      'Banco AWB AFS2 · ' + count + ' entradas · ' + align + ' bytes de alinhamento · ' + adx + ' ADX · ' + hca + ' HCA'
    );
  }
  if (s === '@UTF') return 'Tabela CRI @UTF (possível ACB) · ' + a.length + ' bytes; referências ainda não validadas.';
  if (a[0] === 128 && a[1] === 0 && a.length >= 20)
    return (
      'ADX · ' +
      v.getUint32(8) +
      ' Hz · ' +
      a[7] +
      ' canal(is) · ' +
      (v.getUint32(12) / v.getUint32(8)).toFixed(2) +
      ' s'
    );
  return 'Assinatura não reconhecida.';
}
