import { parseRoute } from './routes.js';
export function guideUrl(path = '', configured = '', current = '') {
  try {
    if (parseRoute(path).page === 'invalid') return null;
    const url = new URL(configured?.trim() || current);
    const host = url.hostname.toLowerCase().replace(/\.$/, '');
    if (!['http:','https:'].includes(url.protocol) || url.username || url.password ||
      host === 'localhost' || host.endsWith('.localhost') || host.startsWith('127.') ||
      ['0.0.0.0','[::1]','[::]'].includes(host) || host.startsWith('[::ffff:7f')) return null;
    url.search = ''; url.hash = path ? parseRoute(path).path : '';
    return url.href;
  } catch { return null; }
}

const previewAlias = 'guia-do-aluno-git-feature-v30-ai-lucas-e8b6.vercel.app';
const productionAlias = 'guia-do-aluno-omega.vercel.app';

function localNetwork(host) {
  if (/^(?:localhost|[\w.-]+\.localhost|\[::1\])$/i.test(host)) return true;
  return /^\d{1,3}(?:\.\d{1,3}){3}$/.test(host) &&
    /^(?:127\.|10\.|192\.168\.|172\.(?:1[6-9]|2\d|3[01])\.|169\.254\.|0\.0\.0\.0$)/.test(host);
}

function parseUrl(value) {
  try {return new URL(value);} catch {return null;}
}

export function rcShareDestination(configured,current,preview = false, deployment = {}, basePath = '/') {
  const page = parseUrl(current);
  const base = configured?.trim();
  const explicit = parseUrl(base);
  const isPreview = preview || page?.hostname === previewAlias;
  const deploymentHosts = deployment.previewHosts ?? [];
  const productionHosts = new Set([productionAlias,deployment.productionHost].filter(Boolean));
  const allowed = isPreview ? new Set([previewAlias,...deploymentHosts].filter(host=>!productionHosts.has(host))) :
    new Set([...productionHosts,...(deployment.environment === 'production' ? deploymentHosts : [])]);
  const path = basePath.startsWith('/') && !basePath.startsWith('//') ? new URL(basePath,'https://guia.example').pathname : '/';
  const hosted = candidate=>Boolean(candidate && candidate.protocol === 'https:' && !candidate.username &&
    !candidate.password && !candidate.port && !localNetwork(candidate.hostname) &&
    /^[\w.-]+\.[a-z]{2,}$/i.test(candidate.hostname) && allowed.has(candidate.hostname.toLowerCase()));

  // LAN sharing remains available locally, but a published deployment must share a public HTTPS alias.
  if (!isPreview && !deployment.environment && page && localNetwork(page.hostname)) {
    const local = explicit && localNetwork(explicit.hostname) ? guideUrl('',base) : guideUrl('','',current);
    return {url:local,notice:''};
  }
  const configuredHere = hosted(explicit) && explicit.pathname === path;
  const candidate = configuredHere ? explicit : hosted(page) ? page : null;
  const url = candidate ? candidate.origin+path : null;
  let notice = '';
  if (isPreview) {
    if (!url) notice = 'O endereço deste Preview ainda não pôde ser identificado para compartilhar.';
    else if (base && !configuredHere) notice = 'O QR usa esta versão do Guia. O Vercel pode exigir acesso no celular.';
    else notice = 'Este Preview pode exigir acesso ao Vercel no celular.';
  }
  return {url,notice};
}
