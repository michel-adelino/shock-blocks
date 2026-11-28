import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  // Relative asset paths so the built `dist/` works from any static host or sub-folder.
  base: './',
  // Expose the dev server on the LAN so the demo can be opened on a real phone.
  server: { host: true },
  preview: { host: true },
})
