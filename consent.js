// Advertising is separate from Google Analytics and defaults to off.
// The first-party choice is shared with members.superthoughts.com. No identity is stored.
const KEY = '__Secure-st_meta_v1';
const SITE = 'https://superthoughts.com';
const MEASURE = 'https://measure.superthoughts.com';
const GRANT = '__Secure-st_grant_v1';
const COOKIE = '; Path=/; Domain=superthoughts.com; SameSite=Lax; Secure';
const sessions = new Map([
  ['still-enough-to-sleep', '01'],
  ['three-minute-reset', '02'],
  ['before-you-pick-up-the-phone', '03']
]);

export function adChoice(doc, nav) {
  if (nav?.globalPrivacyControl === true) return 'no';
  try {
    const values = doc.cookie.split(/;\s*/).filter(k => k.startsWith(KEY + '='));
    if (values.length === 1 && values[0] === KEY + '=yes') return 'yes';
    if (values.length) return 'no';
  } catch { return 'no'; }
  return null;
}

export function selectedSession(location) {
  if (location.origin !== SITE) return null;
  const id = /^\/sessions\/([a-z0-9-]+)\/(?:index\.html)?$/.exec(location.pathname)?.[1];
  return sessions.has(id) ? { id, code: sessions.get(id) } : null;
}

// Accept a single Meta click identifier, never another field or the URL.
export function rememberClick(doc, location, nav) {
  if (!selectedSession(location) || adChoice(doc, nav) !== 'yes') return;
  const ids = new URLSearchParams(location.search).getAll('fbclid');
  if (ids.length !== 1 || !/^(?:Iw|PA)[a-zA-Z0-9_-]{18,498}$/.test(ids[0])) return;
  try {
    if (doc.cookie.split(/;\s*/).some(s => s.startsWith('_fbc=') && s.endsWith('.' + ids[0]))) return;
    doc.cookie = '_fbc=fb.1.' + Date.now() + '.' + ids[0] + '; Max-Age=7776000' + COOKIE;
  } catch { /* A blocked cookie must not affect playback. */ }
}

export function advertising({win, doc, audio, catalog}) {
  const choice = () => adChoice(doc, win.navigator);
  const session = selectedSession(win.location);
  const blocked = () => win.navigator?.globalPrivacyControl === true;
  const allowed = () => win.navigator?.onLine !== false && session && selectedSession(win.location)?.id === session.id && choice() === 'yes';
  let frame, ready = false, visited = false, played = false, pendingPlay = false;
  function stop() {
    frame?.remove(); frame = null; ready = false; pendingPlay = false;
  }
  function send(event) {
    if (!allowed()) { stop(); return; }
    frame.contentWindow.postMessage({ event, code: session.code }, MEASURE);
  }
  function flush() {
    if (!ready || !allowed()) return;
    if (!visited) { send('PageView'); visited = true; }
    if (pendingPlay && !played) { send('ViewContent'); played = true; pendingPlay = false; }
  }
  function onMessage(e) {
    if (frame && e.origin === MEASURE && e.source === frame.contentWindow && e.data === 'st:ready') {
      ready = true; flush();
    }
  }
  function started() {
    if (!allowed() || played || audio.paused || audio.ended || !audio.currentSrc) return;
    const item = catalog.find(t => t.id === session.id);
    if (!item?.src || audio.currentSrc !== new URL(item.src, doc.baseURI).href) return;
    pendingPlay = true;
    flush();
  }
  function sync() {
    if (!allowed()) { stop(); return; }
    if (frame || (visited && played)) return;
    rememberClick(doc, win.location, win.navigator);
    frame = doc.createElement('iframe');
    frame.hidden = true;
    frame.title = 'Optional ad measurement';
    frame.referrerPolicy = 'no-referrer';
    frame.src = MEASURE + '/measure/';
    doc.body.append(frame);
  }
  function save(yes) {
    const grant = yes && !blocked();
    try {
      if (grant && (choice() !== 'yes' || !doc.cookie.split(/;\s*/).some(s => /^__Secure-st_grant_v1=[0-9a-f]{32}$/.test(s)))) {
        const id = win.crypto.randomUUID().replaceAll('-', '');
        doc.cookie = GRANT + '=' + id + '; Max-Age=15552000' + COOKIE;
      }
      doc.cookie = KEY + '=' + (grant ? 'yes' : 'no') + '; Max-Age=15552000' + COOKIE;
      if (!grant) {
        stop();
        for (const key of [GRANT, '_fbp', '_fbc']) {
          doc.cookie = key + '=; Max-Age=0' + COOKIE;
          doc.cookie = key + '=; Max-Age=0; Path=/; Secure; SameSite=Lax';
        }
      }
    } catch { stop(); return; }
    sync();
  }
  if (session) {
    win.addEventListener('message', onMessage);
    win.addEventListener('pageshow', sync);
    win.addEventListener('offline', stop);
    win.addEventListener('online', sync);
    win.addEventListener('pagehide', stop);
    win.cookieStore?.addEventListener('change', sync);
    doc.addEventListener('visibilitychange', sync);
    audio?.addEventListener('playing', started);
  }
  if (blocked() && win.location.origin === SITE) save(false);
  else sync();
  return {
    choice, blocked, save, eligible: Boolean(session),
    destroy() {
      stop();
      win.removeEventListener('message', onMessage);
      win.removeEventListener('pageshow', sync);
      win.removeEventListener('offline', stop);
      win.removeEventListener('online', sync);
      win.removeEventListener('pagehide', stop);
      win.cookieStore?.removeEventListener('change', sync);
      doc.removeEventListener?.('visibilitychange', sync);
      audio?.removeEventListener('playing', started);
    }
  };
}
