import { defineConfig } from 'vite';
import { getBuildLabel } from '../../scripts/vite-build-label.mjs';

const buildId = getBuildLabel();

export default defineConfig({
  base: './',
  define: {
    __CC_BUILD_ID__: JSON.stringify(buildId),
  },
  build: { outDir: 'dist', emptyOutDir: true },
  server: { port: 5173 },
});