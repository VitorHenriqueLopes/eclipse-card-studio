// Tamanhos medidos nos USM do próprio jogo: 852×1136 na maioria dos Super Attacks, 852×1536 em entradas e Active Skills.
const GAME_SIZE = { sa: [852, 1136], ultra: [852, 1136], intro: [852, 1536], active: [852, 1536] };

const even = (n) => Math.max(2, Math.round(n / 2) * 2);

// choice: 'game', 'LARGURAxALTURA', altura em pixels ou '0' (original).
export function outputSize(choice, slot, source) {
  if (choice === 'game') return GAME_SIZE[slot];
  if (/^\d+x\d+$/.test(choice)) return choice.split('x').map(Number);
  const height = Number(choice) || source.height;
  return [even((source.width * height) / source.height), even(height)];
}

// Maior área da origem com a proporção de saída. x e y (0 a 1) escolhem qual parte fica quando há sobra.
export function coverCrop(source, [width, height], x = 0.5, y = 0.5) {
  const scale = Math.min(source.width / width, source.height / height),
    w = Math.min(source.width, Math.round(width * scale)),
    h = Math.min(source.height, Math.round(height * scale));
  return { left: Math.round((source.width - w) * x), top: Math.round((source.height - h) * y), width: w, height: h };
}
