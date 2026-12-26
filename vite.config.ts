import { defineConfig } from 'vite';

export default defineConfig({
  base: './', // works at a domain root or in a subfolder
  build: { target: 'es2022' },
});
