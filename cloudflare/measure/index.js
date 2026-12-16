// Deliberately separate from listening and account storage. No bindings or logs.
import script from './pixel.browser.js';

const doc = '<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="robots" content="noindex,nofollow"><title>Optional measurement</title><script defer src="/pixel.js"></script></head><body></body></html>';
export default {
  fetch(req) {
    const url = new URL(req.url);
    const cookies = (req.headers.get('cookie') || '').split(/;\s*/);
    const choices = cookies.filter(c => c.startsWith('__Secure-st_meta_v1='));
    const grants = cookies.filter(c => c.startsWith('__Secure-st_grant_v1='));
    const js = url.pathname === '/pixel.js';
    const headers = {
      'Cache-Control': 'private, no-store',
      'Referrer-Policy': 'no-referrer',
      'X-Content-Type-Options': 'nosniff',
      'Cross-Origin-Resource-Policy': 'same-site',
      'Content-Security-Policy': "default-src 'none'; frame-ancestors https://superthoughts.com https://members.superthoughts.com; script-src 'self' https://connect.facebook.net; connect-src https://www.facebook.com/tr/ https://www.facebook.com/tr https://connect.facebook.net; img-src https://www.facebook.com/tr/ https://www.facebook.com/tr; base-uri 'none'; form-action 'none'",
      'Content-Type': js ? 'application/javascript; charset=utf-8' : 'text/html; charset=utf-8',
    };
    if (req.method !== 'GET' || url.origin !== 'https://measure.superthoughts.com' || url.search ||
        (!js && url.pathname !== '/measure/') || req.headers.has('Referer') ||
        req.headers.get('Sec-GPC') === '1' || choices.length !== 1 || choices[0] !== '__Secure-st_meta_v1=yes' ||
        grants.length !== 1 || !/^__Secure-st_grant_v1=[0-9a-f]{32}$/.test(grants[0])) {
      return new Response(null, {status: 404, headers});
    }
    return new Response(js ? script : doc, {headers});
  }
};
