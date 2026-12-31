import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd())
  return {
    base: env.VITE_BASE_PATH || '/',
    plugins: [react()],
    server: { port: 5175, host: '0.0.0.0', strictPort: true,
      proxy: { '/api': { target: 'http://127.0.0.1:4100', changeOrigin: true } } },
    worker: { format: 'es' },
    build: {
      rollupOptions: {
        output: {
          manualChunks: {
            'react-vendor': ['react', 'react-dom', 'react-router-dom'],
            'charts': ['recharts'],
          },
        },
      },
    },
  }
})


