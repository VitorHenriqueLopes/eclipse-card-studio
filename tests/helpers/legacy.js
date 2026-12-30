// Carrega os scripts originais da v2.0 num contexto isolado: é a referência das regressões.
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const context = vm.createContext({ TextEncoder, TextDecoder, Blob });
for (const name of ['meta', 'core', 'audio-codec'])
  vm.runInContext(readFileSync(new URL(`../../recovered/v2.0/${name}.js`, import.meta.url), 'utf8'), context);

export const legacy = vm.runInContext(
  '({ DB, effects, makeSQL, movieLua: (...a) => movieLua(...a), zipStore, crc32, encodeAdx, buildAwb })',
  context,
);
