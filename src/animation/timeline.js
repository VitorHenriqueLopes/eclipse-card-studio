import { studio } from '../core/state.js';
import { $, num, val } from '../ui/dom.js';
import { lastImpact, placeImpact, timelineExtent } from './timing.js';

let currentSlot = 'intro',
  videoURL = null,
  audioURL = null,
  cursor = 0; // posição usada quando não há vídeo carregado
const NO_DAMAGE =
  'Esta cinemática não causa dano, por isso não tem impacto. Escolha o 12 Ki, o 18 Ki ou uma Active Skill de ataque.';
function notice(text = '') {
  $('tlNotice').textContent = text || (hasImpact() ? '' : NO_DAMAGE);
}
const mediaReady = () => $('tlPlayer').readyState >= 1 && !$('tlPlayer').error;
const mediaDuration = () => (mediaReady() ? $('tlPlayer').duration : NaN);
const position = () => (mediaReady() ? $('tlPlayer').currentTime : cursor);
const extent = () => timelineExtent(duration(), mediaDuration());
function setImpact(time) {
  if (!hasImpact()) return;
  const r = placeImpact(time, duration(), mediaDuration());
  $(currentSlot + 'Impact').value = r.impact;
  if (r.note === 'extended') $(currentSlot + 'Seconds').value = r.seconds;
  timelinePosition();
  notice(
    {
      extended: `A duração exportada passou para ${r.seconds} s, a do vídeo, para incluir este impacto.`,
      clamped: `O impacto precisa ocorrer antes do fim. Foi ajustado para ${r.impact} s.`,
    }[r.note],
  );
}
function duration() {
  return Math.max(0.1, num(currentSlot + 'Seconds') || 1);
}
function hasImpact() {
  return ['sa', 'ultra'].includes(currentSlot) || (currentSlot === 'active' && val('activeKind') === 'attack');
}
function timelinePosition() {
  const seconds = duration(),
    d = extent(),
    t = position(),
    i = hasImpact() ? num(currentSlot + 'Impact') : 0;
  $('tlSeek').max = d;
  $('tlSeek').value = Math.min(t, d);
  $('tlCursor').style.left = Math.min(100, (t / d) * 100) + '%';
  $('tlEnd').hidden = d <= seconds;
  $('tlEnd').style.left = (seconds / d) * 100 + '%';
  $('tlMarker').style.display = hasImpact() ? 'block' : 'none';
  $('tlMarker').style.left = Math.min(100, (i / d) * 100) + '%';
  $('tlTime').textContent =
    t.toFixed(2) + ' s / ' + d.toFixed(2) + ' s' + (d > seconds ? ' · exporta até ' + seconds.toFixed(2) + ' s' : '');
  $('tlImpactLabel').textContent = hasImpact() ? 'Impacto: ' + i.toFixed(2) + ' s' : 'Sem dano';
  $('tlMark').disabled = $('tlImpact').disabled = !hasImpact();
  if (document.activeElement !== $('tlImpact')) $('tlImpact').value = hasImpact() ? i : '';
  $('impactFlash').hidden = !hasImpact() || Math.abs(t - i) > 0.22;
}
function renderCues() {
  const cues = studio.cues[currentSlot] || [];
  const root = $('cueList');
  root.replaceChildren();
  cues.forEach((c, i) => {
    const div = document.createElement('div');
    div.className = 'fields three skillrow';
    for (const [key, title, min, max] of [
      ['time', 'Tempo (s)', 0, duration()],
      ['id', 'ID de efeito nativo', 1, 99999999],
    ]) {
      const lab = document.createElement('label');
      lab.textContent = title;
      const inp = document.createElement('input');
      inp.type = 'number';
      inp.min = min;
      inp.max = max;
      inp.step = key === 'time' ? '.01' : '1';
      inp.value = c[key];
      inp.onchange = () => {
        c[key] = +inp.value;
      };
      lab.append(inp);
      div.append(lab);
    }
    const b = document.createElement('button');
    b.textContent = 'Remover';
    b.onclick = () => {
      cues.splice(i, 1);
      renderCues();
    };
    div.append(b);
    root.append(div);
  });
}
export function refreshTimeline() {
  currentSlot = $('tlSlot').value;
  const pl = $('tlPlayer'),
    au = $('tlAudioPlayer');
  cursor = 0;
  pl.pause();
  au.pause();
  if (videoURL) URL.revokeObjectURL(videoURL);
  if (audioURL) URL.revokeObjectURL(audioURL);
  pl.removeAttribute('src');
  au.removeAttribute('src');
  const f = studio.media[currentSlot],
    a = studio.audio[currentSlot];
  if (f) {
    videoURL = URL.createObjectURL(f);
    pl.src = videoURL;
  }
  if (a) {
    audioURL = URL.createObjectURL(a);
    au.src = audioURL;
  }
  pl.load();
  au.load();
  $('tlEmpty').hidden = !!f;
  $('tlVolume').value = studio.volumes[currentSlot] ?? 1;
  au.volume = +$('tlVolume').value;
  $('tlVideo').value = '';
  $('tlAudio').value = '';
  timelinePosition();
  renderCues();
  notice();
}
studio.refreshTimeline = refreshTimeline;
$('tlSlot').onchange = refreshTimeline;
$('tlVideo').onchange = () => {
  const f = $('tlVideo').files[0];
  if (f) {
    studio.media[currentSlot] = f;
    refreshTimeline();
  }
};
$('tlAudio').onchange = () => {
  const f = $('tlAudio').files[0];
  if (f) {
    studio.audio[currentSlot] = f;
    refreshTimeline();
  }
};
$('tlVolume').oninput = () => {
  studio.volumes[currentSlot] = +$('tlVolume').value;
  $('tlAudioPlayer').volume = studio.volumes[currentSlot];
};
$('tlPlay').onclick = () => {
  const p = $('tlPlayer');
  if (!p.src) {
    alert('Importe um vídeo para prévia.');
    return;
  }
  p.paused ? p.play().catch((e) => alert(e.message)) : p.pause();
};
$('tlFull').onclick = () => {
  $('tlPlayer')
    .requestFullscreen?.()
    .catch(() => alert('Tela cheia indisponível neste navegador.'));
};
$('tlUseDuration').onclick = () => {
  const d = mediaDuration();
  if (Number.isFinite(d) && d > 0) {
    $(currentSlot + 'Seconds').value = Math.round(d * 1000) / 1000;
    if (hasImpact() && num(currentSlot + 'Impact') > lastImpact(duration())) setImpact(num(currentSlot + 'Impact'));
    else {
      timelinePosition();
      notice();
    }
  } else alert('Importe um vídeo válido.');
};
$('tlMark').onclick = () => setImpact(position());
$('tlImpact').onchange = () => {
  if ($('tlImpact').value === '') timelinePosition();
  else setImpact(num('tlImpact'));
  $('tlImpact').value = val(currentSlot + 'Impact');
};
$('tlSeek').oninput = () => {
  const p = $('tlPlayer');
  cursor = +val('tlSeek');
  if (Number.isFinite(mediaDuration())) p.currentTime = Math.min(cursor, p.duration);
  timelinePosition();
};
$('tlTrack').onclick = (e) => {
  const r = e.currentTarget.getBoundingClientRect();
  setImpact(((e.clientX - r.left) / r.width) * extent());
};
$('addCue').onclick = () => {
  (studio.cues[currentSlot] ??= []).push({
    time: Math.min(duration() - 0.01, position()),
    id: 0,
  });
  renderCues();
};
const tl = $('tlPlayer'),
  aud = $('tlAudioPlayer');
tl.addEventListener('play', () => {
  if (aud.src) {
    aud.currentTime = Math.min(tl.currentTime, Number.isFinite(aud.duration) ? aud.duration : tl.currentTime);
    aud.play().catch(() => {});
  }
});
for (const ev of ['pause', 'ended']) tl.addEventListener(ev, () => aud.pause());
tl.addEventListener('seeked', () => {
  if (aud.src)
    aud.currentTime = Math.min(tl.currentTime, Number.isFinite(aud.duration) ? aud.duration : tl.currentTime);
  timelinePosition();
});
tl.addEventListener('timeupdate', timelinePosition);
tl.addEventListener('loadedmetadata', timelinePosition);
tl.addEventListener('error', () => {
  if (!tl.getAttribute('src')) return;
  timelinePosition();
  notice('O navegador não conseguiu abrir este vídeo. Use MP4 (H.264) ou WebM. A barra ainda permite marcar o tempo.');
});
document.querySelector('[data-page=timeline]').addEventListener('click', timelinePosition);
document.addEventListener('input', (e) => {
  if ($('timeline').classList.contains('active') && e.target.id !== 'tlSeek') timelinePosition();
});
