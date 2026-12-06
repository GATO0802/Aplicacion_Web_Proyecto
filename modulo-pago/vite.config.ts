import { defineConfig } from 'vite';

export default defineConfig({
  base: './',
  build: {
    rollupOptions: {
      input: {
        index: 'index.html',
        'modulo-pago': 'src/modulo-pago.ts'
      },
      output: {
        entryFileNames: chunk => chunk.name === 'modulo-pago'
          ? 'modulo-pago.js'
          : 'assets/[name]-[hash].js'
      }
    }
  },
  server: {
    cors: true,
    port: 5177,
    strictPort: true
  }
});
