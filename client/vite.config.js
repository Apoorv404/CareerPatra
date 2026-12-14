import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'
import { siteMetadata } from './seo.js'

// Keep cookies on the page origin while Express runs independently.
const proxy = { '/api': 'http://127.0.0.1:' + (process.env.PORT || 3000) }

export default defineConfig(({ mode, command }) => {
  const env = loadEnv(mode, import.meta.dirname, ['VITE_SITE_URL', 'RENDER_EXTERNAL_URL'])
  const local = command === 'serve' ? 'http://localhost:5173' : 'http://127.0.0.1:' + (process.env.PORT || 3000)
  return {
    plugins: [react(), siteMetadata(env.VITE_SITE_URL || env.RENDER_EXTERNAL_URL || local)],
    build: { rollupOptions: { input: ['index.html', 'pdf.html', 'privacy.html', 'terms.html'] } },
    server: {
      proxy,
      fs: {
        allow: ['.', '../shared', '../node_modules'],
        deny: ['.env', '.env.*', '*.{crt,pem}', '**/.git/**', '**/.data/**', '**/*.sqlite*'],
      },
    },
    preview: { proxy },
  }
})
