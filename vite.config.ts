import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// Relative base keeps the built app portable (GitHub Pages, CodeSandbox, any folder).
export default defineConfig({
  base: './',
  plugins: [react()],
})
