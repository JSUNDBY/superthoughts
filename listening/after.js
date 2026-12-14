'use strict';

(() => {
  const access = window.STAccess;
  const audio = document.getElementById('pilot-audio');
  const room = document.getElementById('room');
  const player = room ? document.getElementById('player') : document.getElementById('resume-message');
  if (!access?.on || !audio || !player || document.body.classList.contains('listening-home') ||
      audio.dataset.afterSessionBound) return;
  audio.dataset.afterSessionBound = 'yes';

  const KIT = 'https://app.kit.com/forms/10275318/subscriptions';
  const el = (tag, props = {}, ...children) => {
    const node = Object.assign(document.createElement(tag), props);
    node.append(...children);
    return node;
  };

  function emailForm() {
    try { if (localStorage.getItem('st-email-joined') === 'yes') return null; } catch {}
    const honeypot = el('label', {className: 'after-honeypot'}, 'Leave this field empty',
      el('input', {type: 'text', name: 'website', tabIndex: -1, autocomplete: 'off'}));
    honeypot.setAttribute('aria-hidden', 'true');
    const form = el('form', {action: KIT, method: 'post', className: 'after-email'},
      el('p', {className: 'after-label', textContent: 'Hear when a new session is ready.'}),
      el('div', {className: 'after-fields'},
        el('label', {className: 'sr-only', htmlFor: 'after-email', textContent: 'Email address'}),
        el('input', {
          id: 'after-email', type: 'email', name: 'email_address', placeholder: 'Email address',
          autocomplete: 'email', required: true, maxLength: 254,
        }),
        el('button', {type: 'submit', textContent: 'Join the email list'})),
      el('label', {className: 'after-choice'},
        el('input', {type: 'checkbox', name: 'newsletter_consent', value: 'yes', required: true}),
        ' I want to receive occasional Superthoughts emails.'),
      honeypot,
      el('p', {className: 'after-small'}, 'Kit will send a confirmation email. You can unsubscribe whenever you like. ',
        el('a', {href: '/privacy.html', textContent: 'How we use your email'}), '.'));
    form.addEventListener('submit', event => {
      if (form.elements.website.value) event.preventDefault();
    });
    return form;
  }

  function loadData(path, ready) {
    if (ready) return Promise.resolve();
    return new Promise(resolve => {
      const script = el('script', {src: path});
      script.addEventListener('load', resolve, {once: true});
      script.addEventListener('error', () => { script.remove(); resolve(); }, {once: true});
      document.head.append(script);
    });
  }

  let loading;
  function getEndings() {
    if (!loading) {
      loading = Promise.all([
        loadData('/listening/listening.js', window.LISTENING),
        loadData('/listening/tracks.js', window.TRACKS),
      ]).finally(() => { loading = null; });
    }
    return loading;
  }

  const source = () => audio.currentSrc || audio.src;
  const catalog = new Map(window.STCatalog.map(item => [item.id, item]));
  const freeTrack = track => track?.free && !access.members.includes(track.id);

  function nextFree(current, tracks) {
    const choices = [...tracks.values()].filter(track => track.id !== current.id && freeTrack(track));
    return choices.find(track => catalog.get(track.id)?.category === current.category) ||
      choices.find(track => track.music === (current.type === 'sound')) ||
      choices[0];
  }

  function trackLink(track) {
    const kind = track.music ? 'Music' : 'Guided';
    const availability = freeTrack(track) ? 'Free' : 'Members';
    const duration = Math.max(1, Math.round(track.seconds / 60));
    const link = el('a', {href: track.url, className: 'after-track'},
      el('img', {src: `/images/tiles/${track.id}.jpg`, alt: '', width: 48, height: 48, loading: 'lazy', decoding: 'async'}),
      el('span', {className: 'after-track-copy'},
        el('span', {textContent: track.title}),
        el('small', {textContent: `${duration} min · ${kind} · ${availability}`})));
    return el('li', {}, link);
  }

  function createEnding(current, member) {
    const tracks = new Map((window.TRACKS || []).map(track => [track.id, track]));
    const ending = window.LISTENING?.endings?.[current.id];
    if (!ending && member) return null;
    const next = tracks.get(ending?.next);
    const free = freeTrack(next) ? next : nextFree(current, tracks);
    const picks = (ending?.picks || []).map(id => tracks.get(id)).filter(Boolean);
    const recommendations = ending?.gentle ? [free, ...picks] : [...picks, free];
    const heading = el('h2', {id: 'after-session-title', textContent: ending?.title || 'Another time to listen.'});
    const panel = el('section', {id: 'after-session', className: 'after-session'}, heading);
    panel.setAttribute('aria-labelledby', heading.id);
    if (ending?.note) panel.append(el('p', {className: 'after-note', textContent: ending.note}));
    const rows = recommendations.filter(Boolean).map(trackLink);
    if (rows.length) panel.append(el('ul', {className: 'after-tracks'}, ...rows));

    const links = el('div', {className: 'after-links'});
    if (ending?.mornings) links.append(el('a', {href: '/#three-mornings', textContent: 'Explore Three Mornings'}));
    if (!member) links.append(el('a', {href: '/#membership', textContent: 'Explore membership'}));
    if (links.childElementCount) panel.append(links);
    if (!member && !ending?.mornings && !ending?.gentle) {
      const form = emailForm();
      if (form) panel.append(form);
    }
    return panel;
  }

  let playback = 0;
  let handled = false;
  let panel;
  function dismiss() {
    playback += 1;
    handled = false;
    panel?.remove();
    panel = null;
  }

  async function showEnding() {
    if (handled || !audio.ended) return;
    const src = source();
    const current = window.STCatalog.find(item => new URL(item.src, document.baseURI).href === src);
    if (!current || current.access === 'member' || (!room && current.type !== 'sound')) return;

    handled = true;
    const finished = playback;
    const [member] = await Promise.all([access.isMember(), getEndings()]);
    if (finished !== playback || !audio.ended || source() !== src) return;

    panel = createEnding(current, member);
    if (!panel) return;
    player.after(panel);
    const heading = panel.firstElementChild;
    const bottom = room ? innerHeight : player.parentElement.getBoundingClientRect().bottom;
    if (heading.getBoundingClientRect().bottom > bottom) {
      heading.scrollIntoView({
        block: 'nearest',
        behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth',
      });
    }
  }

  audio.addEventListener('play', dismiss);
  audio.addEventListener('loadstart', dismiss);
  audio.addEventListener('seeking', () => {
    // Guided-room Restart can rewind a paused recording without pressing Play.
    if (!audio.ended) dismiss();
  });
  audio.addEventListener('ended', showEnding);
  if (audio.ended) showEnding();
})();
