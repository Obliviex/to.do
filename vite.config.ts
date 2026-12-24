import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  build: {
    rollupOptions: {
      // The app, and the website that explains it.
      input: ['index.html', 'about/index.html'],
    },
  },
})
