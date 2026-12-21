import { defineConfig } from 'vite';
import vue from '@vitejs/plugin-vue';

export default defineConfig({
  plugins: [vue()],
  // Only used by `npm run dev` outside Docker. Inside Docker, Nginx does this job.
  server: {
    proxy: {
      '/api': 'http://localhost:3000',
    },
  },
});
