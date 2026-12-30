import { studio } from '../core/state.js';
import { $, num, val } from '../ui/dom.js';

let currentSlot = 'intro',
  videoURL = null,
  audioURL = null;
function duration() {
  return Math.max(0.1, num(currentSlot + 'Seconds') || 1);
}
function hasImpact() {
  return ['sa', 'ultra'].includes(currentSlot);
}
function timelinePosition() {
  const pl = $('tlPlayer'),
    d = duration(),
    t = pl.currentTime || 0,
    i = hasImpact() ? num(currentSlot + 'Impact') : 0;
  $('tlSeek').max = d;
  $('tlSeek').value = Math.min(t, d);
  $('tlCursor').style.left = Math.min(100, (t / d) * 100) + '%';
  $('tlMarker').style.display = hasImpact() ? 'block' : 'none';
  $('tlMarker').style.left = Math.min(100, (i / d) * 100) + '%';
  $('tlTime').textContent = t.toFixed(2) + ' s / ' + d.toFixed(2) + ' s';
  $('tlImpactLabel').textContent = hasImpact() ? 'Impacto: ' + i.toFixed(2) + ' s' : 'Sem dano';
  $('tlMark').disabled = !hasImpact();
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
  const d = $('tlPlayer').duration;
  if (Number.isFinite(d) && d > 0) {
    $(currentSlot + 'Seconds').value = d.toFixed(2);
    timelinePosition();
  } else alert('Importe um vídeo válido.');
};
$('tlMark').onclick = () => {
  if (hasImpact()) {
    $(currentSlot + 'Impact').value = $('tlPlayer').currentTime.toFixed(2);
    timelinePosition();
  }
};
$('tlSeek').oninput = () => {
  const p = $('tlPlayer');
  if (Number.isFinite(p.duration)) p.currentTime = Math.min(+val('tlSeek'), p.duration);
  timelinePosition();
};
$('tlTrack').onclick = (e) => {
  const r = e.currentTarget.getBoundingClientRect();
  if (hasImpact()) {
    $(currentSlot + 'Impact').value = Math.min(
      duration() - 0.01,
      ((e.clientX - r.left) / r.width) * duration(),
    ).toFixed(2);
    timelinePosition();
  }
};
$('addCue').onclick = () => {
  (studio.cues[currentSlot] ??= []).push({
    time: Math.min(duration() - 0.01, $('tlPlayer').currentTime || 0),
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
document.querySelector('[data-page=timeline]').addEventListener('click', timelinePosition);
document.addEventListener('input', (e) => {
  if ($('timeline').classList.contains('active') && e.target.id !== 'tlSeek') timelinePosition();
});
