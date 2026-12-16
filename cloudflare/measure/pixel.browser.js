// Only the isolated, neutral document may run this script. No reads from the parent.
(() => {
  const PIXEL = '1078134286598727';
  const SITE = 'https://superthoughts.com';
  const MEMBERS = 'https://members.superthoughts.com';
  if (parent === window || parent !== top || document.referrer ||
      location.href !== 'https://measure.superthoughts.com/measure/') return;
  const allowed = () => {
    try {
      const cookies = document.cookie.split(/;\s*/);
      const consent = cookies.filter(s => s.startsWith('__Secure-st_meta_v1='));
      const grants = cookies.filter(s => s.startsWith('__Secure-st_grant_v1='));
      return navigator.onLine !== false && !navigator.globalPrivacyControl &&
        consent.length === 1 && consent[0] === '__Secure-st_meta_v1=yes' &&
        grants.length === 1 && /^__Secure-st_grant_v1=[0-9a-f]{32}$/.test(grants[0]);
    } catch { return false; }
  };
  if (!allowed()) return;
  const sent = new Set();
  function load() {
    return new Promise((resolve, reject) => {
      const fbq = window.fbq = window._fbq = function(...args) {
        if (fbq.callMethod) fbq.callMethod(...args);
        else fbq.queue.push(args);
      };
      fbq.push = fbq; fbq.loaded = true; fbq.version = '2.0'; fbq.queue = [];
      const tag = document.createElement('script');
      tag.async = true; tag.referrerPolicy = 'no-referrer';
      tag.src = 'https://connect.facebook.net/en_US/fbevents.js';
      tag.onerror = reject;
      tag.onload = () => {
        if (!allowed() || typeof fbq.callMethod !== 'function') return reject();
        fbq('set', 'autoConfig', false, PIXEL);
        fbq('init', PIXEL);
        resolve();
      };
      document.head.append(tag);
    });
  }
  let loaded;
  window.addEventListener('message', async e => {
    if (e.source !== parent || ![SITE, MEMBERS].includes(e.origin) || !allowed()) return;
    const isSession = e.origin === SITE;
    const {event, code, value, currency, eventID} = e.data || {};
    if (sent.has(event)) return;
    // Reconstruct every argument from an allowlist. Never forward an arbitrary object.
    let args;
    if (isSession && typeof code === 'string' && ['01','02','03'].includes(code)) {
      if (event === 'PageView') args = ['track', event];
      if (event === 'ViewContent') args = ['track', event, {content_name:'Free session', content_ids:['free-' + code], content_type:'product'}];
    } else if (!isSession) {
      if (event === 'InitiateCheckout') args = ['track', event, {content_name:'Membership'}];
      if (event === 'Purchase' && currency === 'USD' && Number.isFinite(value) && value > 0 &&
          typeof eventID === 'string' && /^[a-f0-9]{64}$/.test(eventID)) {
        args = ['track', event, {value, currency}, {eventID}];
      }
    }
    if (!args) return;
    sent.add(event);
    try {
      await (loaded ||= load());
      if (!allowed()) throw new Error();
      // Let the browser finish sending before the member page leaves.
      if (!isSession) {
        let done = false;
        const ack = () => {
          if (done) return;
          done = true;
          parent.postMessage('st:queued', MEMBERS);
        };
        if (window.PerformanceObserver) {
          const observer = new PerformanceObserver(list => {
            if (list.getEntries().some(r => /^https:\/\/www\.facebook\.com\/tr\/?\?/.test(r.name))) {
              observer.disconnect();
              ack();
            }
          });
          observer.observe({entryTypes:['resource']});
        }
        setTimeout(ack, 950);
      }
      window.fbq(...args);
    } catch {
      parent.postMessage('st:failed', e.origin);
    }
  });
  // This signal contains no data. The two permitted parents have different origins.
  parent.postMessage('st:ready', '*');
})();
