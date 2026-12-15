// Only the isolated, neutral document may run this script. No reads from the parent.
// Private build: use an in-memory stand-in for fbq. No third-party requests.
(() => {
  const PIXEL = '1078134286598727';
  const LIVE_DELIVERY = false;
  const SITE = 'https://superthoughts.com';
  const MEMBERS = 'https://members.superthoughts.com';
  const isSession = location.origin === MEMBERS;
  const sender = isSession ? SITE : MEMBERS;
  if (parent === window || parent !== top || document.referrer ||
      ![SITE, MEMBERS].includes(location.origin) || location.href !== location.origin + '/measure/') return;
  const allowed = () => {
    try {
      const consent = document.cookie.split(/;\s*/).filter(s => s.startsWith('__Secure-st_meta_v1='));
      return navigator.onLine !== false && !navigator.globalPrivacyControl && consent.length === 1 && consent[0] === '__Secure-st_meta_v1=yes';
    } catch { return false; }
  };
  if (!allowed()) return;
  const sent = new Set();
  function init() {
    if (!LIVE_DELIVERY) {
      window.fbq = (...args) => window.dispatchEvent(new CustomEvent('st:preview', { detail: args }));
    } else {
      const fbq = window.fbq = window._fbq = function(...args) {
        if (fbq.callMethod) fbq.callMethod(...args);
        else fbq.queue.push(args);
      };
      fbq.push = fbq; fbq.loaded = true; fbq.version = '2.0'; fbq.queue = [];
      const tag = document.createElement('script');
      tag.async = true; tag.referrerPolicy = 'no-referrer';
      tag.src = 'https://connect.facebook.net/en_US/fbevents.js';
      document.head.append(tag);
    }
    window.fbq('set', 'autoConfig', false, PIXEL);
    window.fbq('init', PIXEL);
  }
  window.addEventListener('message', e => {
    if (e.source !== parent || e.origin !== sender || !allowed()) return;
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
    if (!sent.size) init();
    sent.add(event);
    window.fbq(...args);
    parent.postMessage('st:queued', sender);
  });
  parent.postMessage('st:ready', sender);
})();
