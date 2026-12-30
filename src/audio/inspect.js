import { readUtf } from '../core/utf-table.js';

const VIDEO_CODECS = { 1: 'MPEG-1 (Sofdec.Prime)', 5: 'H.264', 9: 'VP9', 10: 'AV1' },
  AUDIO_CODECS = { 2: 'ADX', 4: 'HCA' };
// Lê os cabeçalhos @UTF de um USM: é assim que se descobre o que o jogo realmente usa.
export function usmHeaders(a) {
  const v = new DataView(a.buffer, a.byteOffset, a.byteLength),
    found = {};
  for (let i = 0; i + 32 <= a.length; i += v.getUint32(i + 4) + 8) {
    const end = i + 8 + v.getUint32(i + 4);
    if (a[i + 15] !== 1 || end > a.length) continue;
    try {
      const { name, rows } = readUtf(a.subarray(i + 8 + a[i + 9], end - v.getUint16(i + 10)));
      if (name === 'VIDEO_HDRINFO') found.video ??= rows[0];
      if (name === 'AUDIO_HDRINFO') (found.audio ??= []).push(rows[0]);
    } catch {
      // cabeçalho ausente ou cifrado: a contagem de blocos ainda é útil
    }
  }
  return found;
}
function describeUsm(a) {
  const { video: w, audio = [] } = usmHeaders(a);
  let out = '';
  if (w) {
    const fps = w.framerate_n / w.framerate_d;
    out += `\n  Vídeo: ${VIDEO_CODECS[w.mpeg_codec] || 'codec ' + w.mpeg_codec} · ${w.disp_width}×${w.disp_height} · ${+fps.toFixed(3)} FPS · ${w.total_frames} quadros · ${(w.total_frames / fps).toFixed(2)} s`;
  }
  for (const s of audio)
    out += `\n  Áudio: ${AUDIO_CODECS[s.audio_codec] || 'codec ' + s.audio_codec} · ${s.sampling_rate} Hz · ${s.num_channels} canal(is)`;
  return out;
}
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
      describeUsm(a) +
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
