import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';

export default defineConfig({
    plugins: [react()],
    server: { open: true },
    build: {
        outDir: 'build',
        // Keeps the game working on older phones; Vite's default is recent browsers only.
        target: 'es2015',
        license: { fileName: 'licenses.md' },
        chunkSizeWarningLimit: 1000, // kB; the vocabulary is most of the download
        rolldownOptions: {
            output: {
                // The words get their own file, so a code change doesn't make players download them again.
                codeSplitting: { groups: [{ name: 'words', test: /src[\\/]data/ }] },
            },
        },
    },
    test: {
        environment: 'jsdom',
        globals: true,
        setupFiles: './src/setupTests.js',
    },
});
