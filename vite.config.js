import {defineConfig} from 'vite';

const deployment = {
  environment:process.env.VERCEL_ENV ?? null,
  previewHosts:[process.env.VERCEL_URL,process.env.VERCEL_BRANCH_URL].filter(Boolean),
  productionHost:process.env.VERCEL_PROJECT_PRODUCTION_URL ?? null,
};

export default defineConfig({
  define:{'import.meta.env.CEUMA_DEPLOYMENT':JSON.stringify(deployment)},
});
