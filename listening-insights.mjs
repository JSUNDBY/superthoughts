// Explicitly reviewed recordings. Recovery routes, their linked recordings, and
// the Clear Air series are excluded even when available from another player.
const groups = new Map([
  ['before-you-pick-up-the-phone', 'morning'],
  ['five-minute-morning-clarity', 'morning'],
  ['morning-calm-activation', 'morning'],
  ['morning-clarity-deep-start', 'morning'],
  ['gratitude', 'morning'],
  ['begin-day', 'morning'],
  ['wind-down', 'wind-down'],
  ['evening-settle', 'wind-down'],
  ['evening-release', 'wind-down'],
  ['evening-unwind', 'wind-down'],
  ['letting-go-into-sleep', 'wind-down'],
  ['drift-into-sleep', 'wind-down'],
  ['creativity-reset', 'reset'],
  ['calm-confidence-reset', 'reset'],
  ['five-minute-calm', 'reset'],
  ['a-five-minute-reset', 'reset'],
  ['eight-minutes-of-peace', 'reset'],
  ['warmth', 'music'],
  ['drift', 'music'],
  ['sink-in', 'music'],
  ['hover', 'music'],
  ['deep-tonal-rest', 'music'],
  ['extended-stillness', 'music'],
  ['drift-beyond-thought', 'music'],
  ['breath-of-stillness', 'music'],
  ['spacious-rest', 'music'],
  ['afterglow', 'music'],
  ['first-light', 'music'],
]);
const endpoint = 'https://members.superthoughts.com/api/';
const requestOptions = {
  credentials: 'include',
  mode: 'cors',
  referrerPolicy: 'no-referrer',
  cache: 'no-store',
  redirect: 'error',
};

export function watchListeningStarts(audio, selectedTrack) {
  if (!audio || location.origin !== 'https://superthoughts.com' || /^\/recovery(?:\/|$)/i.test(location.pathname)) return;

  // IDs and sources are only used for the local eligibility and playback checks.
  const checked = new Set();
  let generation = 0;
  const invalidate = () => { generation += 1; };
  audio.addEventListener('emptied', invalidate);
  window.addEventListener('offline', invalidate);
  window.addEventListener('pagehide', invalidate);
  const canReport = () => navigator.onLine && navigator.globalPrivacyControl !== true;

  audio.addEventListener('playing', async event => {
    const track = selectedTrack();
    const group = groups.get(track?.id);
    if (!event.isTrusted || !group || checked.has(track.id) || !canReport()) return;
    try {
      const source = new URL(track.src, document.baseURI).href;
      const started = generation;
      const stillPlaying = () => generation === started && selectedTrack() === track &&
        audio.src === source && audio.currentSrc === source && !audio.paused && !audio.ended;
      if (!stillPlaying()) return;

      checked.add(track.id);
      const response = await fetch(`${endpoint}listening-consent`, requestOptions);
      if (!response.ok) return;
      const consent = await response.json();
      if (consent?.enabled !== true || !canReport() || !stillPlaying()) return;
      await fetch(`${endpoint}listening-start`, {
        ...requestOptions,
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ group }),
      });
    } catch {
      // Membership and reporting failures must leave playback alone.
    }
  });
}
