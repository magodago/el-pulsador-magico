import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// base './' para que funcione en cualquier carpeta de cualquier hosting estático
export default defineConfig({
    plugins: [react()],
    base: './',
});
