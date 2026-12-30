// Executa o mesmo roteiro na v2.0 recuperada e no build de produção e compara as saídas.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { extname } from 'node:path';
import { after, before, describe, it } from 'node:test';
import { chromium } from 'playwright-core';
import { preview } from 'vite';
import { wavPCM } from '../../src/audio/wav.js';
import { readZip } from '../../src/importers/zip.js';
import { fakeLwf, fakeUsm, png1x1, synthetic } from '../helpers/fixtures.js';

const outputs = {};
let browser, vite, legacyServer;
const urls = {};

before(async () => {
  const root = new URL('../../recovered/v2.0/', import.meta.url);
  legacyServer = createServer(async (req, res) => {
    const name = req.url === '/' ? 'index.html' : req.url.slice(1);
    if (!/^[\w-]+\.(html|js)$/.test(name)) return res.writeHead(404).end();
    res.setHeader('Content-Type', extname(name) === '.js' ? 'text/javascript' : 'text/html');
    res.end(await readFile(new URL(name, root)));
  });
  await new Promise((r) => legacyServer.listen(0, '127.0.0.1', r));
  urls.recuperada = `http://127.0.0.1:${legacyServer.address().port}/`;
  vite = await preview({ preview: { port: 0, host: '127.0.0.1' }, logLevel: 'silent' });
  urls.build = `http://127.0.0.1:${vite.httpServer.address().port}/`;
  browser = await chromium.launch({ channel: process.env.E2E_CHANNEL || 'chrome' });
});
after(async () => {
  await browser?.close();
  legacyServer?.close();
  await vite?.close();
});

const f = (name, buffer) => ({ name, mimeType: 'application/octet-stream', buffer });
const silence = (seconds) => Buffer.from(wavPCM(new Float32Array(seconds * 32000)));
const json = (p) => f('p.json', Buffer.from(JSON.stringify(p)));

async function open(target) {
  const context = await browser.newContext({ acceptDownloads: true, locale: 'pt-BR' });
  const page = await context.newPage();
  const problems = [];
  page.on('pageerror', (e) => problems.push(e.message));
  page.on('console', (m) => m.type() === 'error' && !/favicon/.test(m.location().url) && problems.push(m.text()));
  page.on('request', (r) => {
    if (!/^(blob|data):/.test(r.url()) && !r.url().startsWith(urls[target])) problems.push('rede externa: ' + r.url());
  });
  page.on('dialog', (d) => d.accept());
  await page.goto(urls[target]);
  const go = (name) => page.click(`nav [data-page=${name}]`);
  const save = async (selector) => {
    const [d] = await Promise.all([page.waitForEvent('download', { timeout: 15000 }), page.click(selector)]);
    return { name: d.suggestedFilename(), data: await readFile(await d.path()) };
  };
  const importJson = async (p) => {
    const dialog = page.waitForEvent('dialog');
    await page.setInputFiles('#projectFile', json(p));
    assert.match((await dialog).message(), /Projeto aberto/);
  };
  return { context, page, problems, go, save, importJson };
}
async function fillAssets(page) {
  await page.setInputFiles('#f_art', { name: 'arte.png', mimeType: 'image/png', buffer: png1x1() });
  for (const k of ['intro', 'sa', 'ultra', 'active']) await page.setInputFiles('#f_' + k, f(k + '.usm', fakeUsm()));
  for (const k of ['idle', 'battle', 'sp01']) {
    await page.setInputFiles(`#f_${k}_lwf`, f(k + '.lwf', fakeLwf()));
    await page.setInputFiles(`#f_${k}_png`, [f('lwf_image0.png', png1x1()), f('lwf_image1.png', png1x1())]);
  }
}

describe('estúdio', { concurrency: true }, () => {
  it('build: Active Skill de ataque marca impacto, exporta e reabre', async () => {
    const s = await open('build');
    await s.importJson(synthetic());
    await fillAssets(s.page);
    await s.page.evaluate(() => {
      const kind = document.getElementById('activeKind');
      kind.value = 'attack';
      kind.dispatchEvent(new Event('change', { bubbles: true }));
    });
    assert.ok(+(await s.page.inputValue('#activeImpact')) > 0);
    const zip = await s.save('#export'),
      files = await readZip(new File([zip.data], 'a.zip'), true);
    assert.match(await files['files/lua/ab_script/ultimate_special/ut199001.lua'].text(), /dealDamage\(\d+\)/);
    assert.equal(files['files/lua/ab_script/active_skill/bs199001.lua'], undefined);
    const json = JSON.parse((await s.save('#save')).data);
    assert.equal(json.active.attack, true);
    await s.importJson(synthetic());
    assert.equal(await s.page.inputValue('#activeKind'), 'support');
    await s.importJson(json);
    assert.equal(await s.page.inputValue('#activeKind'), 'attack');
    assert.deepEqual(s.problems, []);
    await s.context.close();
  });

  it('build: arte animada e camadas de LR entram no ZIP', async () => {
    const s = await open('build');
    await s.importJson(synthetic());
    await fillAssets(s.page);
    for (const k of ['effect', 'piece', 'panel', 'circle'])
      await s.page.setInputFiles('#f_' + k, { name: k + '.png', mimeType: 'image/png', buffer: png1x1() });
    await s.page.setInputFiles('#f_cardbg', f('arte.usm', fakeUsm(['@SFV'])));
    const zip = await s.save('#export'),
      files = await readZip(new File([zip.data], 'a.zip'), true);
    const text = await files['files/card_studio.sql'].text();
    assert.match(text, /"bg_effect_id"/);
    for (const name of ['card_bg/1990010/card_1990010.usm', 'card/1990010/card_1990010_effect.png'])
      assert.ok(files['files/character/' + name], name);
    assert.ok(files['files/character/card/1990011/card_1990011_piece.png']);
    assert.deepEqual(s.problems, []);
    await s.context.close();
  });

  for (const target of ['recuperada', 'build']) {
    it(`${target}: JSON, SQL e ZIP`, async () => {
      const s = await open(target);
      await s.importJson(synthetic());
      const exported = await s.save('#save');
      assert.deepEqual(JSON.parse(exported.data), synthetic(), 'JSON perde dados na ida e volta');
      await s.go('finish');
      const sql = await s.save('#downloadSql');
      await s.page.click('#export');
      await s.page.waitForFunction(() =>
        /Importe a arte principal/.test(document.getElementById('status').textContent),
      );
      await fillAssets(s.page);
      await s.page.click('#check');
      await s.page.waitForFunction(() => /assinaturas válidos/.test(document.getElementById('status').textContent));
      const zip = await s.save('#export');
      await s.page.setInputFiles('#f_sa', f('falso.usm', Buffer.from('....ftypisom')));
      await s.page.click('#check');
      await s.page.waitForFunction(() =>
        /não possui assinatura USM/.test(document.getElementById('status').textContent),
      );
      outputs[target] = { json: exported, sql, zip };
      assert.deepEqual(s.problems, []);
      await s.context.close();
    });

    it(`${target}: salvar, reabrir, backup e importar ZIP de card`, async () => {
      const s = await open(target);
      await s.importJson(synthetic());
      await fillAssets(s.page);
      await s.page.click('#saveLocal');
      await s.page.waitForFunction(() => document.getElementById('saveLocal').textContent === 'Salvo');
      const card = await s.save('#export');
      await s.page.reload();
      await s.go('projects');
      await s.page.click('.project-row button:text-is("Abrir")');
      assert.equal(await s.page.inputValue('#name'), synthetic().name);
      assert.equal(await s.page.evaluate(() => document.getElementById('f_idle_png').files.length), 2);
      await s.go('projects');
      const backup = await s.save('#backupProject');
      await s.page.click('#newProject');
      // Assíncrono: consulta os IDs em uso no IndexedDB antes de trocar os campos.
      await s.page.waitForFunction(() => document.getElementById('name').value === 'Novo personagem');
      await s.page.setInputFiles('#backupFile', f('b.zip', backup.data));
      await s.page.waitForFunction(() => /Backup restaurado/.test(document.getElementById('localStatus').textContent));
      assert.equal(await s.page.inputValue('#cid'), '199001');
      await s.page.reload();
      await s.page.setInputFiles('#baseZip', f('card.zip', card.data));
      await s.page.waitForFunction(() =>
        /Recursos importados/.test(document.getElementById('baseZipStatus').textContent),
      );
      const counts = await s.page.evaluate(() =>
        ['art', 'intro', 'sa', 'ultra', 'idle_lwf', 'sp01_png'].map(
          (k) => document.getElementById('f_' + k).files.length,
        ),
      );
      assert.deepEqual(counts, [1, 1, 1, 1, 1, 2]);
      assert.deepEqual(s.problems, []);
      await s.context.close();
    });

    it(`${target}: timeline, eventos, simulador e áudio`, async () => {
      const s = await open(target);
      await s.importJson(synthetic());
      await s.go('timeline');
      await s.page.selectOption('#tlSlot', 'intro');
      assert.ok(await s.page.isDisabled('#tlMark'), 'Entrada não tem dano');
      await s.page.selectOption('#tlSlot', 'sa');
      assert.ok(await s.page.isEnabled('#tlMark'));
      const box = await s.page.locator('#tlTrack').boundingBox();
      await s.page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
      assert.ok(Math.abs(+(await s.page.inputValue('#saImpact')) - 10.433 / 2) < 0.05);
      await s.page.click('#addCue');
      assert.equal(await s.page.locator('#cueList .skillrow').count(), 2);
      await s.go('sim');
      const atk = () => s.page.locator('#simStats strong').nth(1).textContent();
      const first = await atk();
      await s.page.click('#simAttack');
      assert.notEqual(await atk(), first);
      assert.match(await s.page.textContent('#simLog'), /Ataque 18 · T1: Ataque 12/);
      await s.go('audio');
      await s.page.setInputFiles('#audioConvert', { name: 'voz.wav', mimeType: 'audio/wav', buffer: silence(0.05) });
      assert.equal((await s.save('#convertWav')).data.toString('latin1', 0, 4), 'RIFF');
      const adx = await s.save('#convertAdx');
      assert.deepEqual([...adx.data.subarray(0, 2)], [0x80, 0]);
      await s.page.click('#queueAdx');
      await s.page.waitForSelector('#awbQueue .project-row');
      const awb = await s.save('#exportAwb');
      await s.page.setInputFiles('#audioInspect', [f('a.adx', adx.data), f('b.awb', awb.data)]);
      await s.page.waitForFunction(() =>
        /1 entradas .* 1 ADX/.test(document.getElementById('audioReport').textContent),
      );
      assert.deepEqual(s.problems, []);
      await s.context.close();
    });
  }
});

// O <video> recebe um WAV sintético: duração exata e sem depender de codec de vídeo no CI.
describe('mídia de prévia', { concurrency: true }, () => {
  for (const target of ['recuperada'])
    it(`${target}: carrega, posiciona e marca o impacto`, async () => {
      const s = await open(target);
      await s.go('timeline');
      await s.page.selectOption('#tlSlot', 'sa');
      await s.page.setInputFiles('#tlVideo', { name: 'v.wav', mimeType: 'audio/wav', buffer: silence(3) });
      await s.page.waitForFunction(() => document.getElementById('tlPlayer').readyState >= 2, null, { timeout: 8000 });
      const seek = (time) =>
        s.page.evaluate(async (t) => {
          const p = document.getElementById('tlPlayer');
          await new Promise((r) => ((p.onseeked = r), (p.currentTime = t)));
        }, time);
      await seek(1);
      await s.page.click('#tlMark');
      assert.equal(await s.page.inputValue('#saImpact'), '1.00');
      await s.page.click('#tlUseDuration');
      assert.equal(await s.page.inputValue('#saSeconds'), '3.00');
      // CONHECIDO (v2.0): vídeo mais longo que a duração configurada grava um impacto que a validação recusa.
      await s.page.evaluate(() => (document.getElementById('saSeconds').value = 0.5));
      await s.page.click('#tlMark');
      assert.equal(await s.page.inputValue('#saImpact'), '1.00');
      assert.equal(await s.page.getAttribute('#tlSeek', 'max'), '0.5');
      await s.go('finish');
      await s.page.click('#check');
      await s.page.waitForFunction(() => /impacto do sa/.test(document.getElementById('status').textContent));
      assert.deepEqual(s.problems, []);
      await s.context.close();
    });

  it('build: impacto válido em qualquer ponto do vídeo', async () => {
    const s = await open('build');
    const { page } = s;
    const value = async (id) => +(await page.inputValue('#' + id));
    const valid = async () => assert.ok((await value('saImpact')) < (await value('saSeconds')));
    await s.go('timeline');
    assert.equal(await page.inputValue('#tlSlot'), 'sa');
    // Sem vídeo: a barra posiciona e o botão marca.
    await page.locator('#tlSeek').fill('4.5');
    await page.click('#tlMark');
    assert.equal(await value('saImpact'), 4.5);
    // Vídeo de 3 s com duração configurada de 1 s.
    await page.evaluate(() => (document.getElementById('saSeconds').value = 1));
    await page.setInputFiles('#tlVideo', { name: 'v.wav', mimeType: 'audio/wav', buffer: silence(3) });
    await page.waitForFunction(() => document.getElementById('tlSeek').max === '3');
    assert.match(await page.textContent('#tlTime'), /exporta até 1\.00 s/);
    await page.locator('#tlSeek').fill('2.5');
    await page.click('#tlMark');
    assert.deepEqual([await value('saImpact'), await value('saSeconds')], [2.5, 3]);
    assert.match(await page.textContent('#tlNotice'), /passou para 3 s/);
    // Último ponto da barra e digitação além do fim.
    const box = await page.locator('#tlTrack').boundingBox();
    await page.mouse.click(box.x + box.width - 1, box.y + 5);
    await valid();
    await page.fill('#tlImpact', '99');
    await page.press('#tlImpact', 'Tab');
    await valid();
    assert.match(await page.textContent('#tlNotice'), /antes do fim/);
    // Duração configurada maior que o vídeo: usar a do vídeo traz o impacto para dentro.
    await page.evaluate(() => {
      document.getElementById('saSeconds').value = 10;
      document.getElementById('saImpact').value = 9;
    });
    await page.click('#tlUseDuration');
    assert.equal(await value('saSeconds'), 3);
    await valid();
    await page.selectOption('#tlSlot', 'intro');
    assert.match(await page.textContent('#tlNotice'), /não causa dano/);
    // Arquivo que o navegador não abre: avisa e não trava a marcação.
    await page.selectOption('#tlSlot', 'ultra');
    await page.setInputFiles('#tlVideo', { name: 'x.mp4', mimeType: 'video/mp4', buffer: Buffer.from('invalido') });
    await page.waitForFunction(() => /não conseguiu abrir/.test(document.getElementById('tlNotice').textContent));
    await page.locator('#tlSeek').fill('2');
    await page.click('#tlMark');
    assert.equal(await value('ultraImpact'), 2);
    assert.deepEqual(s.problems, []);
    await s.context.close();
  });
});

describe('conversor USM', { concurrency: true }, () => {
  for (const codec of ['h264', 'vp9', 'av1'])
    it(`converte o vídeo sintético em ${codec} e coloca no card`, async () => {
      const s = await open('build');
      const { page } = s;
      const status = (re) =>
        page.waitForFunction((r) => new RegExp(r).test(document.getElementById('usmStatus').textContent), re, {
          timeout: 20000,
        });
      await s.importJson(synthetic());
      await s.go('usm');
      assert.ok(await page.isDisabled('#usmConvert'));
      const mp4 = await readFile(new URL('../fixtures/sintetico.mp4', import.meta.url));
      await page.setInputFiles('#usmFile', { name: 'v.mp4', mimeType: 'video/mp4', buffer: mp4 });
      assert.equal(await page.inputValue('#usmCodec'), 'vp9');
      await page.selectOption('#usmCodec', codec);
      await page.check('#usmAudio');
      // Cancelar não altera o card.
      await page.evaluate(() => {
        document.getElementById('usmConvert').click();
        document.getElementById('usmCancel').click();
      });
      await status('cancelada');
      assert.equal(await page.evaluate(() => document.getElementById('f_sa').files.length), 0);
      // Duas cenas com enquadramentos próprios; a prévia muda com o zoom.
      const frames = () =>
        page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
      const pixel = () =>
        page.evaluate(() => [...document.getElementById('usmFrame').getContext('2d').getImageData(426, 60, 1, 1).data]);
      const seek = async (t) => {
        await page.evaluate(
          (t) =>
            new Promise((done) => {
              const v = document.getElementById('usmPreview');
              v.addEventListener('seeked', done, { once: true });
              v.currentTime = t;
            }),
          t,
        );
        await frames();
      };
      await seek(0.25);
      await page.click('#usmAddScene');
      assert.equal(await page.locator('#usmScenes button').count(), 2);
      assert.notDeepEqual(await pixel(), [0, 0, 0, 255]);
      await page.selectOption('#usmBackground', 'black');
      await page.fill('#usmZoom', '0');
      await frames();
      assert.deepEqual(await pixel(), [0, 0, 0, 255]);
      await seek(0.1);
      assert.equal(await page.inputValue('#usmZoom'), '100');
      await page.fill('#usmEnd', '0.5');
      await page.click('#usmConvert');
      await status('pronto|Falha');
      const text = await page.textContent('#usmStatus');
      assert.match(text, new RegExp({ h264: 'H\\.264', vp9: 'VP9', av1: 'AV1' }[codec] + ' · 852×1136'));
      assert.match(text, /30 FPS · 15 quadros · 0\.50 s/);
      assert.match(text, /ADX · 48000 Hz · 2 canal/);
      assert.equal(await page.inputValue('#saSeconds'), '0.5');
      assert.ok(+(await page.inputValue('#saImpact')) < 0.5);
      const usm = await s.save('#usmDownload');
      assert.equal(usm.name, 'sp_effect_a1_1990011.usm');
      const inCard = await page.evaluate(async () => {
        const bytes = new Uint8Array(await document.getElementById('f_sa').files[0].arrayBuffer());
        return [bytes.length, String.fromCharCode(...bytes.slice(0, 4))];
      });
      assert.deepEqual(inCard, [usm.data.length, 'CRID']);
      await page.setInputFiles('#usmFile', { name: 'x.mp4', mimeType: 'video/mp4', buffer: Buffer.from('invalido') });
      await page.click('#usmConvert');
      await status('Falha');
      assert.deepEqual(s.problems, []);
      await s.context.close();
    });
});

it('build e versão recuperada exportam arquivos idênticos', async () => {
  for (const kind of ['json', 'sql', 'zip']) {
    assert.equal(outputs.build[kind].name, outputs.recuperada[kind].name);
    assert.ok(outputs.build[kind].data.equals(outputs.recuperada[kind].data), kind + ' difere');
  }
  const files = await readZip(new File([outputs.build.zip.data], 'a.zip'), true);
  const names = Object.keys(files);
  for (const expected of [
    'files/card_studio.sql',
    'files/character/card/1990010/card_1990010_character.png',
    'files/character/card/1990011/card_1990011_thumb.png',
    'files/character/thumb/card_1990011_thumb.png',
    'files/ingame/battle/character/199001/idle/idle_character_199001.lwf',
    'files/ingame/battle/character/199001/sp01/sp_character_199001_01.lwf',
    'files/ingame/battle/character/199001/battle/lwf_image1.png',
    'files/movie/en/ingame/battle/sp_effect/sp_effect_a1_1990011.usm',
    'files/movie/en/ingame/battle/effect/battle_1990014.usm',
    'files/movie/en/ingame/battle/effect/battle_1990015.usm',
    'files/lua/ab_script/attack_sp/sp1990011.lua',
    'files/lua/ab_script/passive_skill_effect/pse199001.lua',
    'files/lua/ab_script/active_skill/bs199001.lua',
  ])
    assert.ok(names.includes(expected), expected);
  assert.equal(await files['files/card_studio.sql'].text(), outputs.build.sql.data.toString('utf8'));
  assert.match(await files['files/lua/ab_script/attack_sp/sp1990011.lua'].text(), /playSe\(75,42\)\nendPhase/);
});
