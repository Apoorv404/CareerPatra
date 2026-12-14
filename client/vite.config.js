import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// Keep cookies on the page origin while Express runs independently.
const proxy = { '/api': 'http://127.0.0.1:' + (process.env.PORT || 3000) }

export default defineConfig({
  plugins: [react()],
  build: { rollupOptions: { input: ['index.html', 'pdf.html', 'privacy.html', 'terms.html'] } },
  server: {
    proxy,
    fs: {
      allow: ['.', '../shared', '../node_modules'],
      deny: ['.env', '.env.*', '*.{crt,pem}', '**/.git/**', '**/.data/**', '**/*.sqlite*'],
    },
  },
  preview: { proxy },
})
