export async function imgCanvas(f, w, h, { fit = 'contain', slot = null, blank = false } = {}) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d');
  if (!blank && f) {
    const im = await createImageBitmap(f),
      [x, y, sw, sh] = slot || [0, 0, w, h],
      scale = fit === 'cover' ? Math.max(sw / im.width, sh / im.height) : Math.min(sw / im.width, sh / im.height);
    const dw = im.width * scale,
      dh = im.height * scale;
    ctx.save();
    ctx.beginPath();
    ctx.rect(x, y, sw, sh);
    ctx.clip();
    ctx.drawImage(im, x + (sw - dw) / 2, y + (sh - dh) / 2, dw, dh);
    ctx.restore();
    im.close();
  }
  return new Uint8Array(
    await new Promise((resolve, reject) =>
      c.toBlob((b) => (b ? b.arrayBuffer().then(resolve) : reject(Error('Imagem inválida'))), 'image/png'),
    ),
  );
}
