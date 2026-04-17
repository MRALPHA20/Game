import { defineConfig } from 'vite';

export default defineConfig({
  base: './',
  build: {
    outDir: 'dist',
    assetsDir: 'assets',
    minify: 'esbuild',
    target: 'es2015',
    chunkSizeWarningLimit: 700,
    rollupOptions: {
      external: ['@capgo/native-purchases'],
      output: {
        manualChunks(id) {
          if (id.includes('node_modules/pixi') || id.includes('node_modules/pixi-filters')) return 'pixi';
          if (id.includes('node_modules/peerjs')) return 'net';
          if (id.includes('node_modules/@capacitor') || id.includes('node_modules/cordova-plugin-purchase')) return 'native';
          if (id.includes('/src/data/')) return 'content';
        },
      },
    },
  },
  server: {
    host: '0.0.0.0',
    port: 3000,
  },
  optimizeDeps: {
    exclude: ['@capgo/native-purchases'],
  },
});
