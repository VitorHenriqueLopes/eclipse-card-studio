export function wavPCM(samples, rate = 32000) {
  const b = new ArrayBuffer(44 + samples.length * 2),
    v = new DataView(b),
    tag = (i, s) => {
      for (let k = 0; k < s.length; k++) v.setUint8(i + k, s.charCodeAt(k));
    };
  tag(0, 'RIFF');
  v.setUint32(4, b.byteLength - 8, true);
  tag(8, 'WAVE');
  tag(12, 'fmt ');
  v.setUint32(16, 16, true);
  v.setUint16(20, 1, true);
  v.setUint16(22, 1, true);
  v.setUint32(24, rate, true);
  v.setUint32(28, rate * 2, true);
  v.setUint16(32, 2, true);
  v.setUint16(34, 16, true);
  tag(36, 'data');
  v.setUint32(40, samples.length * 2, true);
  for (let i = 0; i < samples.length; i++)
    v.setInt16(44 + i * 2, Math.round(Math.max(-1, Math.min(1, samples[i])) * (samples[i] < 0 ? 32768 : 32767)), true);
  return b;
}
