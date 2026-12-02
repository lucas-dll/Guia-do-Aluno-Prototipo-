import {defineConfig} from 'vite';

export default defineConfig({
  define:{'import.meta.env.CEUMA_VERCEL_PREVIEW':JSON.stringify(process.env.VERCEL_ENV === 'preview')},
});
