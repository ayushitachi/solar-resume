import { defineConfig } from 'vite';
import { visitorStars } from './server/vite-plugin.ts';

export default defineConfig({
  base: './', // works at a domain root or in a subfolder
  plugins: [visitorStars()],
  build: { target: 'es2022', rolldownOptions: { input: ['index.html', 'approve.html'] } },
});
