// Regras de tempo da timeline, sem DOM. Os scripts Lua trabalham em quadros a 60 FPS.
export const FPS = 60;
const round = (t) => Math.round(t * 1000) / 1000;
const known = (media) => Number.isFinite(media) && media > 0;

// A barra cobre a duração exportada e o vídeo inteiro, o que for maior.
export const timelineExtent = (seconds, media) => (known(media) ? Math.max(seconds, media) : seconds);

// Último tempo aceito: um quadro antes do fim, para o dano não cair junto com stopMovie.
export const lastImpact = (seconds) => Math.max(0, Math.floor((seconds - 1 / FPS) * 1000) / 1000);

// Devolve o impacto sempre válido e, se preciso, a nova duração exportada (nunca além do vídeo).
export function placeImpact(time, seconds, media) {
  const wanted = Number.isFinite(time) ? Math.max(0, time) : 0;
  let end = seconds,
    note = null;
  if (wanted > lastImpact(seconds) && known(media) && media > seconds) {
    end = round(media);
    note = 'extended';
  }
  const impact = Math.min(round(wanted), lastImpact(end));
  if (impact < round(wanted) && !note) note = 'clamped';
  return { impact, seconds: end, note };
}
