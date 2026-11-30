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
