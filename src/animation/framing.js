// Tamanhos medidos nos USM do próprio jogo: 852×1136 na maioria dos Super Attacks, 852×1536 em entradas e Active Skills.
const GAME_SIZE = { sa: [852, 1136], ultra: [852, 1136], intro: [852, 1536], active: [852, 1536], cardbg: [852, 1136] };

const even = (n) => Math.max(2, Math.round(n / 2) * 2);

// choice: 'game', 'LARGURAxALTURA', altura em pixels ou '0' (original).
export function outputSize(choice, slot, source) {
  if (choice === 'game') return GAME_SIZE[slot];
  if (/^\d+x\d+$/.test(choice)) return choice.split('x').map(Number);
  const height = Number(choice) || source.height;
  return [even((source.width * height) / source.height), even(height)];
}

// Posição e tamanho do vídeo na tela de saída. zoom 0 mostra o vídeo inteiro; 1 preenche a tela, cortando as sobras.
// x e y (0 a 1) escolhem a parte visível quando há corte; sem corte, o vídeo fica centralizado.
export function placement(source, [width, height], { x = 0.5, y = 0.5, zoom = 1 } = {}) {
  const fits = [width / source.width, height / source.height],
    whole = Math.min(...fits),
    scale = whole * (Math.max(...fits) / whole) ** zoom,
    w = source.width * scale,
    h = source.height * scale;
  const at = (space, position) => space * (space < 0 ? position : 0.5);
  return { left: at(width - w, x), top: at(height - h, y), width: w, height: h };
}

// Cena em vigor: a última que já começou. As cenas ficam em ordem de tempo, em segundos do vídeo de origem.
export const sceneIndexAt = (scenes, time) =>
  Math.max(
    0,
    scenes.findLastIndex((s) => s.time <= time + 1e-3),
  );

// Desenha um quadro com o enquadramento da cena. A prévia e a conversão usam esta mesma função.
export function drawFrame(context, image, source, scene, background, small) {
  const { width, height } = context.canvas,
    p = placement(source, [width, height], scene);
  context.fillStyle = '#000';
  context.fillRect(0, 0, width, height);
  if (background === 'blur' && (p.width < width - 1 || p.height < height - 1)) {
    // Reduzir e ampliar desfoca a baixo custo.
    const full = placement(source, [small.canvas.width, small.canvas.height]);
    small.imageSmoothingQuality = context.imageSmoothingQuality = 'high';
    small.drawImage(image, full.left, full.top, full.width, full.height);
    context.drawImage(small.canvas, 0, 0, width, height);
    context.fillStyle = 'rgba(0, 0, 0, 0.45)';
    context.fillRect(0, 0, width, height);
  }
  context.drawImage(image, p.left, p.top, p.width, p.height);
}
