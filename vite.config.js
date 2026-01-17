import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// https://vitejs.dev/config/
export default defineConfig({
  plugins: [react()],
  server: {
    proxy: {
      // UPDATED: Adds '/hf-inference' prefix which is required for the router
      '/api/hf': {
        target: 'https://router.huggingface.co',
        changeOrigin: true,
        // This turns "/api/hf/models/..." into "/hf-inference/models/..."
        rewrite: (path) => path.replace(/^\/api\/hf/, '/hf-inference'),
        secure: false,
      },
    },
  },
})