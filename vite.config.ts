import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig(({ mode }) => ({
  plugins: [react()],
  build: {
    outDir: mode === 'desktop' ? 'desktop/app' : 'dist',
    rollupOptions: {
      // The app, and the website that explains it. The Mac app only needs the first.
      input: mode === 'desktop' ? ['index.html'] : ['index.html', 'about/index.html'],
    },
  },
}))
