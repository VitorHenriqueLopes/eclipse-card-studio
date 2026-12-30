import { $, file } from '../ui/dom.js';
import { projectErrors } from './project.js';

async function fileErrors(p) {
  const errs = [];
  const bad = (b, m) => {
    if (b) errs.push(m);
  };
  bad(!file('art'), 'Importe a arte principal.');
  for (const k of ['sa', 'ultra', ...(p.intro.enabled ? ['intro'] : []), ...(p.active.enabled ? ['active'] : [])]) {
    const f = file(k);
    bad(!f, 'Importe o USM de ' + k + '.');
    if (f) {
      const sig = new TextDecoder().decode(await f.slice(0, 4).arrayBuffer());
      bad(sig !== 'CRID', 'Arquivo ' + k + ' não possui assinatura USM CRID.');
    }
  }
  if (file('cardbg')) {
    const sig = new TextDecoder().decode(await file('cardbg').slice(0, 4).arrayBuffer());
    bad(sig !== 'CRID', 'A arte animada do card não possui assinatura USM CRID.');
  }
  for (const k of ['idle', 'battle', 'sp01']) {
    const f = file(k + '_lwf'),
      png = [...$('f_' + k + '_png').files];
    bad(!f || !png.length, 'Importe LWF e texturas de ' + k + '.');
    if (f) {
      const sig = new TextDecoder().decode(await f.slice(0, 3).arrayBuffer());
      bad(sig !== 'LWF', 'Assinatura LWF inválida em ' + k + '.');
    }
    bad(
      png.some((f) => !/^lwf_image\d+\.png$/i.test(f.name)),
      'Atlas de ' + k + ' deve manter os nomes lwf_imageN.png.',
    );
    bad(new Set(png.map((f) => f.name)).size !== png.length, 'Texturas duplicadas de ' + k + '.');
  }
  return errs;
}

export async function validate(p, withFiles = true) {
  const errs = projectErrors(p);
  if (withFiles) errs.push(...(await fileErrors(p)));
  if (errs.length) throw Error(errs.join('\n'));
  return true;
}
