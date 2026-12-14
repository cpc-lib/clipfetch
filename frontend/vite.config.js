import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import { compression } from 'vite-plugin-compression2'
import { fileURLToPath, URL } from 'node:url'

export default defineConfig({
  plugins: [
    vue(),
    compression({
      threshold: 1024,
      deleteOriginalAssets: false
    })
  ],
  resolve: {
    alias: [
      // dashjs 只用于 .mpd 播放，改用官方 mediaplayer 精简包：
      // 去掉 protection(DRM)/mss/offline/reporting 模块，比 dash.all 小约 70KB
      {
        find: /^dashjs$/,
        replacement: fileURLToPath(new URL('./node_modules/dashjs/dist/modern/esm/dash.mediaplayer.min.js', import.meta.url))
      }
    ]
  },
  server: {
    port: 5173,
    proxy: {
      '/api': {
        target: 'http://localhost:8082',
        changeOrigin: true
      },
      '/ws': {
        target: 'http://localhost:8082',
        ws: true
      }
    }
  },
  build: {
    target: 'es2020',
    cssCodeSplit: true,
    // dash.js 官方最小包（mediaplayer）压缩后仍有约 780KB，且只在播 .mpd 时才按需加载，
    // 阈值放宽到 800KB 避免每次构建都被这条已知分块刷警告
    chunkSizeWarningLimit: 800,
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('node_modules')) {
            if (id.includes('hls.js')) {
              return 'vendor-hls'
            }
            if (id.includes('vue') || id.includes('vue-router')) {
              return 'vendor-vue'
            }
            if (id.includes('axios')) {
              return 'vendor-axios'
            }
          }
        }
      }
    }
  }
})
