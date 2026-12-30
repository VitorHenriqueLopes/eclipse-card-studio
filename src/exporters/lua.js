function baseMovieLua(key, p, m) {
  const s = p[key],
    end = Math.round(+s.seconds * 60),
    impact = Math.round(+s.impact * 60),
    e = m.effectIds[key];
  // Active de ataque: mesma estrutura do Super Attack já validado no jogo, com a interface escondida.
  if (key === 'active' && s.attack)
    return `if _IS_DODGE_ == 1 then endPhase(20) return end\nif _IS_SKIP_ == 1 then dealDamage(1) endPhase(5) return end\nif type(setVisibleUI) == "function" then setVisibleUI(0,0) end\nsetEnvZoomEnable(0,0)\nsetDisp(0,0,0)\nsetDisp(0,1,0)\nsetupMovie(0,${e},0,1)\ndealDamage(${impact})\nstopMovie(${end})\nsetDisp(${end + 1},0,1)\nif _IS_DEAD_ ~= 1 then setDisp(${end + 1},1,1) end\nsetEnvZoomEnable(${end + 2},1)\nif type(setVisibleUI) == "function" then setVisibleUI(${end + 3},1) end\nendPhase(${end + 5})\n`;
  if (key === 'active')
    return `if _IS_SKIP_ == 1 then endPhase(5) return end\nsetDisp(0,0,0)\nsetDisp(0,1,0)\nsetupMovie(0,${e},0,1)\nstopMovie(${end})\nsetDisp(${end + 1},0,1)\nsetDisp(${end + 1},1,1)\nendPhase(${end + 5})\n`;
  if (key === 'intro')
    return `if _IS_SKIP_ == 1 then endPhase(5) return end\nif type(setVisibleUI) == "function" then setVisibleUI(0,0) end\nsetEnvZoomEnable(0,0)\nsetDisp(0,0,0)\nsetDisp(0,1,0)\nsetupMovie(0,${e},0,1)\nif type(scaleMovie) == "function" then scaleMovie(0,${+s.scale},${+s.scale}) end\nstopMovie(${end})\nsetDisp(${end + 1},0,1)\nsetDisp(${end + 1},1,1)\nsetEnvZoomEnable(${end + 2},1)\nif type(setVisibleUI) == "function" then setVisibleUI(${end + 3},1) end\nendPhase(${end + 5})\n`;
  return `if _IS_DODGE_ == 1 then endPhase(20) return end\nif _IS_SKIP_ == 1 then dealDamage(1) endPhase(5) return end\nsetEnvZoomEnable(0,0)\nsetDisp(0,0,0)\nsetDisp(0,1,0)\nsetupMovie(0,${e},0,1)\ndealDamage(${impact})\nstopMovie(${end})\nsetDisp(${end + 1},0,1)\nif _IS_DEAD_ ~= 1 then setDisp(${end + 1},1,1) end\nsetEnvZoomEnable(${end + 2},1)\nendPhase(${end + 5})\n`;
}

export function movieLua(key, p, m) {
  let script = baseMovieLua(key, p, m);
  const cues = (p.cues?.[key] || []).filter(
    (c) => Number.isInteger(c.id) && c.id > 0 && Number.isFinite(c.time) && c.time >= 0 && c.time < p[key].seconds,
  );
  if (cues.length) {
    const pos = script.lastIndexOf('endPhase(');
    script =
      script.slice(0, pos) +
      cues.map((c) => 'playSe(' + Math.round(c.time * 60) + ',' + c.id + ')').join('\n') +
      '\n' +
      script.slice(pos);
  }
  return script;
}
