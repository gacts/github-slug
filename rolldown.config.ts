import { defineConfig } from 'rolldown'

export default defineConfig({
  input: 'src/main.ts',
  output: {
    esModule: true,
    file: 'dist/index.mjs',
    format: 'es',
    sourcemap: false,
    minify: true,
  },
  platform: 'node',
})
