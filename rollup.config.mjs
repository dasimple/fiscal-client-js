import { defineConfig } from 'rollup';
import typescript from '@rollup/plugin-typescript';
import { dts } from 'rollup-plugin-dts';

export default defineConfig([
  {
    input: 'src/index.ts',
    external: ['bignumber.js'],
    output: [
      {
        file: 'dist/fiscal-client.mjs',
        format: 'es',
        sourcemap: true,
      },
      {
        file: 'dist/fiscal-client.cjs',
        format: 'cjs',
        sourcemap: true,
      },
      {
        file: 'dist/fiscal-client.browser.js',
        format: 'iife',
        name: 'DixatrixFiscal',
        globals: { 'bignumber.js': 'BigNumber' },
        sourcemap: true,
      },
    ],
    plugins: [
      typescript(),
    ],
  },
  {
    input: 'src/index.ts',
    external: ['bignumber.js'],
    output: [
      { file: 'dist/fiscal-client.d.mts' },
      { file: 'dist/fiscal-client.d.cts' },
    ],
    plugins: [
      dts(),
    ],
  },
]);