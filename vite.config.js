import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import path from 'path';

export default defineConfig({
    plugins: [react()],
    base: './', // Important for Electron to load assets with relative paths
    root: 'src/renderer', // Set root to renderer directory
    build: {
        outDir: '../../dist',
        emptyOutDir: true,
        rollupOptions: {
            output: {
                manualChunks: {
                    vendor: ['react', 'react-dom'],
                    // Add other heavy dependencies here if needed
                }
            }
        },
        minify: 'esbuild', // Ensure minification is on (default, but explicit is good)
        sourcemap: false // Disable source maps for production to save space
    },
    resolve: {
        alias: {
            '@': path.resolve(__dirname, 'src')
        }
    },
    server: {
        port: 5173,
    }
});
