import { DB } from '../core/database.js';
import { effects, whenNames } from '../core/effects.js';

// Regras que dependem só do projeto (sem DOM). Devolve a lista de mensagens.
export function projectErrors(p) {
  const errs = [];
  const bad = (b, m) => {
    if (b) errs.push(m);
  };
  bad(!p.name || !p.passiveName || !p.leaderName, 'Preencha identidade e nomes das habilidades.');
  bad(
    !Number.isInteger(p.id) || p.id < 190000 || p.id > 199999 || DB.reserved.includes(p.id),
    'ID inválido ou já reservado no banco de referência.',
  );
  const rev = p.videoRevision ?? 0;
  bad(!Number.isInteger(rev) || rev < 0 || rev > 99, 'A revisão dos vídeos deve ser um número de 0 a 99.');
  bad(!p.uuid.trim() || !p.author.trim() || !p.version.trim(), 'Preencha autor, versão e UUID.');
  bad(new Set(p.links).size !== 7, 'Escolha sete links diferentes.');
  bad(!p.categories.length, 'Selecione pelo menos uma categoria.');
  bad(!p.categories.includes(p.leader.category), 'A categoria de líder não está incluída no próprio card.');
  bad(
    new Set(p.leader.extras).size !== p.leader.extras.length || p.leader.extras.includes(p.leader.category),
    'As categorias adicionais precisam ser distintas da principal.',
  );
  bad(
    [p.hp, p.atk, p.def, p.cost].some((v) => !Number.isInteger(v) || v <= 0),
    'Atributos e custo precisam ser inteiros positivos.',
  );
  bad(!p.passives.length || p.passives.length > 90, 'Use de 1 a 90 efeitos passivos.');
  for (const [i, s] of p.passives.entries()) {
    bad(!effects[s.effect] || !whenNames.some(([k]) => k === s.when), 'Efeito ' + (i + 1) + ' inválido.');
    bad(
      !Number.isFinite(+s.value) || +s.value < 0 || (['dodge', 'crit', 'dr'].includes(s.effect) && +s.value > 100),
      'Valor inválido no efeito ' + (i + 1),
    );
    bad(s.effect === 'both' && (!Number.isFinite(+s.value2) || +s.value2 < 0), 'DEF inválida no efeito ' + (i + 1));
    bad(s.when === 'entry' && (!Number.isInteger(+s.turns) || +s.turns < 1), 'Duração inválida no efeito ' + (i + 1));
    bad(
      s.when === 'team' && !DB.teamConditions.some((x) => x[1] === +s.category && x[2] === +s.count),
      'Condição de equipe sem modelo no banco no efeito ' + (i + 1),
    );
  }
  bad(
    p.intro.enabled && !p.passives.some((s) => s.when === 'entry'),
    'Adicione pelo menos uma passiva de primeira aparição para a entrada.',
  );
  bad(
    p.intro.enabled &&
      (!Number.isFinite(p.intro.seconds) || p.intro.seconds <= 0 || p.intro.scale < 0.1 || p.intro.scale > 3),
    'Duração ou escala da entrada inválida.',
  );
  for (const k of ['sa', 'ultra']) {
    const s = p[k];
    bad(
      !s.name ||
        s.seconds <= 0 ||
        s.impact < 0 ||
        s.impact >= s.seconds ||
        s.turns < 1 ||
        s.turns > 999 ||
        s.atk < 0 ||
        s.def < 0 ||
        s.damage <= 0,
      'Verifique valores e impacto do ' + k + '.',
    );
  }
  if (p.active.enabled)
    bad(
      !p.active.name ||
        [p.active.atk, p.active.def, p.active.ki].some((v) => !Number.isInteger(v) || v < 0) ||
        (!p.active.attack && p.active.atk + p.active.def + p.active.ki <= 0) ||
        (p.active.attack &&
          (!Number.isInteger(p.active.boost) ||
            p.active.boost < 0 ||
            p.active.boost > 1700 ||
            !(p.active.impact > 0 && p.active.impact < p.active.seconds))) ||
        p.active.duration < 1 ||
        p.active.duration > 7 ||
        p.active.seconds <= 0 ||
        p.active.seconds > 120,
      'Active Skill inválida.',
    );
  for (const [key, cues] of Object.entries(p.cues || {})) {
    if (!p[key] || !Array.isArray(cues)) {
      bad(true, 'Eventos de som inválidos.');
      continue;
    }
    for (const c of cues)
      bad(
        !Number.isInteger(c.id) || c.id <= 0 || !Number.isFinite(c.time) || c.time < 0 || c.time >= p[key].seconds,
        'Evento de som inválido em ' + key + ': informe ID positivo e tempo dentro do vídeo.',
      );
  }
  return errs;
}
