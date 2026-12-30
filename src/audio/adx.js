// Original audio preparation: ADX type 3 and AFS2 bank, not a cue-table generator.
export const encodeAdx = (samples, rate = 32000) => encodeAdxChannels([samples], rate);

// Canais intercalados em blocos de 18 bytes; cada canal tem seu próprio histórico.
export function encodeAdxChannels(channels, rate) {
  const length = channels[0].length,
    blockCount = Math.ceil(length / 32),
    frame = 18 * channels.length,
    header = 40,
    b = new Uint8Array(header + blockCount * frame + 18),
    v = new DataView(b.buffer);
  v.setUint16(0, 0x8000);
  v.setUint16(2, header - 4);
  b[4] = 3;
  b[5] = 18;
  b[6] = 4;
  b[7] = channels.length;
  v.setUint32(8, rate);
  v.setUint32(12, length);
  v.setUint16(16, 500);
  b[18] = 3;
  b.set(new TextEncoder().encode('(c)CRI'), header - 6);
  const aa = Math.SQRT2 - Math.cos((2 * Math.PI * 500) / rate),
    bb = Math.SQRT2 - 1,
    cc = (aa - Math.sqrt((aa + bb) * (aa - bb))) / bb;
  const c1 = Math.floor(cc * 8192),
    c2 = Math.floor(-cc * cc * 4096),
    clamp = (x) => Math.max(-32768, Math.min(32767, x));
  channels.forEach((samples, channel) => {
    let h1 = 0,
      h2 = 0;
    for (let i = 0; i < blockCount; i++) {
      let p1 = h1,
        p2 = h2,
        max = 0,
        block = [];
      for (let j = 0; j < 32; j++) {
        const x = clamp(Math.round((samples[i * 32 + j] || 0) * 32767)),
          pred = (c1 * p1 + c2 * p2) >> 12;
        block.push(x);
        max = Math.max(max, Math.abs(x - pred));
        p2 = p1;
        p1 = x;
      }
      let scale = Math.max(1, Math.ceil(max / 7));
      const off = header + i * frame + channel * 18;
      v.setUint16(off, scale);
      for (let j = 0; j < 32; j++) {
        const pred = (c1 * h1 + c2 * h2) >> 12,
          q = Math.max(-8, Math.min(7, Math.round((block[j] - pred) / scale)));
        h2 = h1;
        h1 = clamp(pred + q * scale);
        b[off + 2 + (j >> 1)] |= (q & 15) << (j % 2 ? 0 : 4);
      }
    }
  });
  v.setUint16(header + blockCount * frame, 0x8001);
  v.setUint16(header + blockCount * frame + 2, 14);
  return b;
}
