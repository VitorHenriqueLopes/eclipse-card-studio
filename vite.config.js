import { readFileSync } from 'node:fs';
import { defineConfig } from 'vitest/config';

// O preview usa os mesmos cabeçalhos da Vercel, para que os testes e2e validem a CSP de produção.
const vercel = JSON.parse(readFileSync(new URL('./vercel.json', import.meta.url), 'utf8'));
const headers = Object.fromEntries(vercel.headers[0].headers.map(({ key, value }) => [key, value]));

export default defineConfig({
  build: { target: 'es2022' },
  preview: { headers },
  test: { include: ['tests/unit/**/*.test.js'], environment: 'node' },
});
