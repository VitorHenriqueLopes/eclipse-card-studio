import { movieLua } from '../exporters/lua.js';
import { makeSQL } from '../exporters/sql.js';
import { zipStore } from '../exporters/zip.js';
import { validate } from '../validation/files.js';
import { imgCanvas } from './canvas.js';
import { $, asBytes, download, file, slug, status } from './dom.js';
import { getProject, openPage } from './editor.js';

async function exportZip() {
  const p = getProject();
  openPage('finish');
  $('export').disabled = true;
  status('Validando arquivos…', true);
  try {
    await validate(p);
    const m = makeSQL(p),
      files = {};
    files['files/card_studio.sql'] = m.sql;
    const art = file('art'),
      portrait = file('thumb') || art;
    const artP = await imgCanvas(art, 426, 568),
      thumb = await imgCanvas(portrait, 250, 250, { fit: 'cover', slot: [45, 14, 159, 201] }),
      circle = await imgCanvas(file('circle') || portrait, 196, 196, { fit: 'cover' }),
      cutin = await imgCanvas(file('cutin') || art, 852, 266, { fit: 'cover', slot: [180, 0, 596, 266] }),
      panel = await imgCanvas(file('panel'), 1024, 512, { blank: !file('panel') }),
      effect = file('effect') ? await imgCanvas(file('effect'), 426, 568, { fit: 'cover' }) : null,
      piece = file('piece') ? await imgCanvas(file('piece'), 74, 88) : null,
      bg = file('bg') ? await imgCanvas(file('bg'), 426, 568, { fit: 'cover' }) : null;
    for (const id of [m.base, m.card]) {
      const card = 'files/character/card/' + id + '/card_' + id;
      files[card + '_character.png'] = artP;
      files[card + '_circle.png'] = circle;
      files[card + '_thumb.png'] = thumb;
      files[card + '_cutin.png'] = cutin;
      files[card + 'sp_cutin_1.png'] = panel;
      if (bg) files[card + '_bg.png'] = bg;
      if (effect) files[card + '_effect.png'] = effect;
      if (piece) files[card + '_piece.png'] = piece;
      files['files/character/thumb/card_' + id + '_thumb/card_' + id + '_thumb.png'] = thumb;
      files['files/character/thumb/card_' + id + '_thumb.png'] = thumb;
    }
    for (const k of ['idle', 'battle', 'sp01']) {
      const prefix = 'files/ingame/battle/character/' + m.C + '/' + k + '/',
        name = k === 'sp01' ? 'sp_character_' + m.C + '_01.lwf' : k + '_character_' + m.C + '.lwf';
      files[prefix + name] = await asBytes(file(k + '_lwf'));
      for (const f of $('f_' + k + '_png').files) files[prefix + f.name] = await asBytes(f);
    }
    for (const k of ['sa', 'ultra', ...(p.intro.enabled ? ['intro'] : []), ...(p.active.enabled ? ['active'] : [])]) {
      files[
        'files/movie/en/ingame/battle/' +
          (['intro', 'active'].includes(k) ? 'effect/' : 'sp_effect/') +
          m.packs[k] +
          '.usm'
      ] = await asBytes(file(k));
      files[
        'files/lua/ab_script/' +
          (k === 'intro'
            ? 'passive_skill_effect/'
            : k === 'active'
              ? p.active.attack
                ? 'ultimate_special/'
                : 'active_skill/'
              : 'attack_sp/') +
          m.names[k] +
          '.lua'
      ] = movieLua(k, p, m);
    }
    // Arte animada dos LR: vídeo na pasta indicada por cards.bg_effect_id.
    if (file('cardbg'))
      files['files/character/card_bg/' + m.base + '/card_' + m.base + '.usm'] = await asBytes(file('cardbg'));
    status('Montando ZIP…', true);
    const blob = zipStore(files);
    download(blob, slug(p.name) + '-v' + p.version + '.zip');
    status(
      'ZIP gerado com ' +
        Object.keys(files).length +
        ' arquivos. ' +
        (blob.size / 1024 / 1024).toFixed(1) +
        ' MB.\nUUID: ' +
        p.uuid +
        '\nAutor: ' +
        p.author +
        '\nVersão: ' +
        p.version +
        '\nGame version: 3.0.0\n\nImporte o ZIP no ECLP Builder e teste no Eclipse.',
      true,
    );
  } catch (e) {
    status(e.message, false);
  } finally {
    $('export').disabled = false;
  }
}
$('export').onclick = exportZip;
$('check').onclick = async () => {
  try {
    await validate(getProject());
    makeSQL(getProject());
    status('Campos e assinaturas válidos. Pronto para exportar. Compatibilidade do jogo ainda exige teste.', true);
  } catch (e) {
    status(e.message, false);
  }
};
$('downloadSql').onclick = async () => {
  try {
    const p = getProject();
    await validate(p, false);
    download(makeSQL(p).sql, slug(p.name) + '.sql', 'text/plain');
    status('SQL gerado. O pacote completo ainda precisa de arquivos.', true);
  } catch (e) {
    status(e.message, false);
  }
};
