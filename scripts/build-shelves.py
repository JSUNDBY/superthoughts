#!/usr/bin/env python3
"""Build library.html and about.html from library-moments.json.

Edit library-moments.json (publish_session.py adds new sessions there), then run
python3 scripts/build-shelves.py. The homepage is maintained in index.html.
"""
import html, json, pathlib, re

ROOT = pathlib.Path(__file__).resolve().parents[1]
data = json.loads((ROOT / 'library-moments.json').read_text())
moments, series, sessions = data['moments'], data['series'], data['sessions']
need_list = data.get('needs', [])   # 2026-11-17: plain-word needs for the filter chips
e = lambda s: html.escape(s, quote=True)

# 2026-11-24 (Josh, from a listener's note): the sound pieces had no place in the real library, only on the old
# explore page. Read them from pilot-catalog.js (the one source the player uses) and give them their own shelf.
_cat = (ROOT / 'pilot-catalog.js').read_text()
_field = lambda line, k: (re.search(k + r":'((?:[^'\\]|\\.)*)'", line) or re.search(k + r":(\d+)", line)).group(1)
_sound_lines = [l for l in _cat.splitlines() if re.search(r"type:\s*'sound'", l)]
# Members-only sound pieces (Insight Timer premium, Josh 2026-11-24) are not free: free means "not in STAccess.members".
_members = set(re.findall(r"'([a-z0-9-]+)'", (re.search(r" members: \[([^\]]*)\]", _cat) or re.search('()', '')).group(1)))
sound = [{'key': _field(l, 'id'), 'title': _field(l, 'title').replace("\\'", "'"), 'href': f"session.html?session={_field(l, 'id')}", 'free': _field(l, 'id') not in _members,
          'length': f"{int(_field(l, 'duration')) // 60}:{int(_field(l, 'duration')) % 60:02d}",
          'line': _field(l, 'description').replace("\\'", "'"), 'needs': ['sound']}
         for l in _sound_lines if not re.search(r"unlisted\s*:\s*true", l)]
assert len(_sound_lines) == len(re.findall(r"type:\s*'sound'", _cat)), 'a sound entry spans lines; parser missed it'
# 2026-11-24 (Josh): one site for everyone. While the gate is off, the held sessions (members app only) are not listed.
_gate_on = bool(re.search(r"^ gate: true,", _cat, re.M))
_held = set(re.findall(r"'([a-z0-9-]+)'", re.search(r" held: \[([^\]]*)\]", _cat).group(1)))
if not _gate_on:
    sessions = [s for s in sessions if s['key'] not in _held]
    sound = [s for s in sound if s['key'] not in _held]
SOUND_SHELF = {'id': 'listen', 'name': 'Just listen', 'line': 'Music with no words. Nothing to follow.'}
# A series marked "order": "program" lists its sessions first to last (session 1 first), not newest first.
_program = {m['id'] for m in series if m.get('order') == 'program'}
on = lambda mid: sorted([s for s in sessions if s['moment'] == mid], key=lambda s: s['num']) if mid in _program else [s for s in sessions if s['moment'] == mid]
words = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten']
count_text = lambda n: 'Coming soon' if n == 0 else f"{(words[n] if n < len(words) else str(n)).capitalize()} session{'s' if n != 1 else ''}"

THEME = """<script>(function(){try{var t=localStorage.getItem('st-theme');if(t==='light'||t==='dark')document.documentElement.dataset.theme=t;}catch(e){}})();</script>"""
TOGGLE = """<script>(function(){var b=document.querySelector('.th-theme');if(!b)return;var r=document.documentElement;
function label(){var light=r.dataset.theme==='light';b.textContent=light?'Dark':'Light';b.setAttribute('aria-label',light?'Switch to dark':'Switch to light');}
label();b.addEventListener('click',function(){r.dataset.theme=r.dataset.theme==='light'?'dark':'light';try{localStorage.setItem('st-theme',r.dataset.theme);}catch(e){}label();});})();</script>"""

def head(title, desc, canonical, og_title, *, extra_stylesheet=None):
    style = f'\n  <link rel="stylesheet" href="{extra_stylesheet}">' if extra_stylesheet else ''
    return f"""<!doctype html>
<html lang="en" data-theme="dark">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
  <meta name="theme-color" content="#0b1512">
  <title>{e(title)}</title>
  <meta name="description" content="{e(desc)}">
  {THEME}
  <link rel="preload" href="fonts/manrope-latin.woff2" as="font" type="font/woff2" crossorigin>
  <link rel="stylesheet" href="threshold.css">{style}
  <link rel="canonical" href="{canonical}"><link rel="icon" href="images/favicon.svg"><link rel="manifest" href="pilot.webmanifest"><meta property="og:type" content="website"><meta property="og:url" content="{canonical}"><meta property="og:title" content="{e(og_title)}"><meta property="og:description" content="{e(desc)}"><meta property="og:image" content="https://superthoughts.com/images/og-listening.png"><meta name="twitter:card" content="summary_large_image">
</head>"""

def header(current):
    cur = lambda p: ' aria-current="page"' if p == current else ''
    return f"""  <header class="th-header"><div class="th-wrap">
    <a class="th-brand" href="index.html">Superthoughts</a>
    <nav class="th-nav" aria-label="Main navigation">
      <a href="library.html"{cur('library')}>Library</a>
      <a class="hide-sm" href="about.html"{cur('about')}>About</a>
      <a href="{JOIN}"><span class="hide-sm">Membership</span><span class="sm-only">Join</span></a>
      <button class="th-theme" type="button">Light</button>
    </nav>
  </div></header>"""

JOIN = 'https://members.superthoughts.com/join'
FOOT = """  <div class="th-wrap"><p class="th-disclaimer">Superthoughts recordings are for relaxation and entertainment, made as art. They are not medical or mental health care. <a href="/terms.html">Terms</a></p></div>
  <footer class="th-footer"><div class="th-wrap"><span>© 2026 Superthoughts</span><a href="https://members.superthoughts.com/join">Membership</a><a href="about.html">About</a><a href="guides/">Guides</a><a href="explore.html#practice">Your practice</a><a href="index.html#newsletter">Email notes</a><a href="privacy.html">Privacy</a><a href="terms.html">Terms</a><button type="button" data-analytics-settings>Privacy choices</button><a href="contact.html">Contact</a><a href="https://www.google.com/preferences/source?q=superthoughts.com">Add us on Google</a></div></footer>"""

def minutes(length):
    """'19:30' -> 20, '9 min' -> 9. One format everywhere (Josh 2026-11-17)."""
    if ':' in length:
        m, sec = length.split(':'); return int(m) + (1 if int(sec) >= 30 else 0)
    return int(length.split()[0])

def library_row(s, *, guided=True):
    slug = 'still-enough-to-listen' if s['key'] == 'still-enough' else s['key']
    photo = f'<img class="row-photo" src="/images/tiles/{e(slug)}.jpg" alt="" width="80" height="80" loading="lazy" decoding="async">'
    access = 'Free' if s['free'] else 'Member'
    starts = f'<span class="starts">{e(s["starts"])}</span>' if guided and s.get('starts') else ''
    return f"""<li data-needs="{' '.join(s.get('needs', []))}" data-min="{minutes(s['length'])}"{' data-free' if s['free'] else ''}><a class="th-row th-row-photo" href="{e(s['href'])}">{photo}<strong>{e(s['title'])}</strong><span class="len">{minutes(s['length'])} min · {access}</span><span class="line">{e(s['line'])}</span>{starts}</a></li>"""

def cover_card(session, *, lead=False):
    cover = session['libraryCover']
    image = f'/images/session-covers/{e(cover["cover"])}.jpg'
    loading = 'fetchpriority="high"' if lead else 'loading="lazy"'
    free = ' · Free' if session['free'] else ''
    return f"""          <li{' class="featured-lead"' if lead else ''}><a href="{e(session['href'])}">
            <img src="{image}" alt="" {loading} decoding="async">
            <span class="featured-copy">
              <strong>{e(session['title'])}</strong>
              <span class="featured-opening">{e(cover['opening'])}</span>
              <span class="featured-meta">{minutes(session['length'])} min{free}</span>
            </span>
          </a></li>"""

# Library doors (Josh 2026-11-23, D84 B): one soft light per moment. The same light carries from the door into its
# shelf header and the play circle on each session card, so a door and what is behind it read as one thing.
GLOW = {'morning': '232,178,122', 'before': '201,166,214', 'right-now': '168,205,191', 'after': '210,179,160',
        'heart': '227,154,140', 'believe': '238,164,104', 'open': '230,194,122', 'still': '143,184,201', 'night': '127,143,196', 'clear-air': '184,201,168', 'listen': '176,160,220',
        'mindful-eating': '198,190,112'}
glow = lambda mid: GLOW.get(mid, '168,205,191')
DOOR_NEEDS = {'morning', 'sleep', 'smoking', 'eating'}  # already a door, so not repeated as a feeling

# 2026-11-25 (Josh): the join page had no door from the site. One quiet band on home and library.
# 2026-12-11 (Josh): holiday price through January 31, no member counts; the script swaps in the $99 text after the date.
MEMBER_BAND = f"""    <section class="th-section th-member" aria-labelledby="member-title"><div class="th-wrap">
      <p class="th-label">Membership</p>
      <h2 id="member-title">The whole library, whenever you need it.</h2>
      <p class="intro">Put on headphones and let the day slow. A few quiet words, long pauses, and music made for each session, so your breath can lengthen and your body can settle. New sessions arrive most weeks.</p>
      <p class="intro" data-holiday>Join by January 31 for our holiday price: $69 a year, held for as long as you stay, and you can ask us for a session you need. From February, membership is $99 a year. The free sessions stay free for everyone.</p>
      <p class="intro" data-after-holiday hidden>Membership is $99 a year, or $12.99 a month. The free sessions stay free for everyone.</p>
      <script>/* Holiday price ends January 31, 2027, end of day Central. Remove after February 1 and keep the data-after-holiday text. */if(Date.now()>=Date.parse('2027-02-01T06:00:00Z')){{document.querySelectorAll('[data-holiday]').forEach(function(e){{e.hidden=true}});document.querySelectorAll('[data-after-holiday]').forEach(function(e){{e.hidden=false}})}}</script>
      <div class="th-actions"><a class="th-button" href="{JOIN}">See membership</a><a class="th-link" href="https://members.superthoughts.com/login">Already a member? Sign in</a></div>
    </div></section>"""
door_count = lambda m: (words[len(sound)] if len(sound) < len(words) else str(len(sound))).capitalize() + ' pieces' if m is SOUND_SHELF else count_text(len(on(m['id'])))
shelves = []
def sound_shelf():
    return f"""    <section class="th-shelf" id="{SOUND_SHELF['id']}" style="--g:{glow(SOUND_SHELF['id'])}" aria-labelledby="shelf-{SOUND_SHELF['id']}"><div class="th-wrap th-shelf-head">
      <div class="th-shelf-title lib-lit"><h2 id="shelf-{SOUND_SHELF['id']}">{SOUND_SHELF['name']}</h2><p>{e(SOUND_SHELF['line'])}</p><span class="lib-count">{door_count(SOUND_SHELF)}</span></div>
      <div><ul class="th-rows">{''.join(library_row(s, guided=False) for s in sound)}</ul></div>
    </div></section>"""
for m in moments + series:
    if sound and m is (series[0] if series else None): shelves.append(sound_shelf())
    items = on(m['id'])
    if not items and m in series: continue
    rows = f"""<ul class="th-rows">{''.join(library_row(s) for s in items)}</ul>""" if items else '<p class="th-empty">New sessions for this moment are on their way.</p>'
    shelves.append(f"""    <section class="th-shelf" id="{m['id']}" style="--g:{glow(m['id'])}" aria-labelledby="shelf-{m['id']}"><div class="th-wrap th-shelf-head">
      <div class="th-shelf-title lib-lit"><h2 id="shelf-{m['id']}">{e(m['name'])}</h2><p>{e(m['line'])}</p><span class="lib-count">{count_text(len(items))}</span></div>
      <div>{rows}</div>
    </div></section>""")
if sound and not series: shelves.append(sound_shelf())
chips = ''.join(f'<button type="button" data-need="{n["id"]}" aria-pressed="false">{e(n["name"])}</button>' for n in need_list if n['id'] not in DOOR_NEEDS and any(n['id'] in s.get('needs', []) for s in sessions))
need_labels = e(json.dumps({n['id']: n['name'] for n in need_list}))
doors = ''.join(f'<a class="lib-door lib-lit{" lib-wide" if m in series else ""}" href="#{m["id"]}" data-door="{m["id"]}" style="--g:{glow(m["id"])}"><span class="lib-count">{door_count(m)}</span><strong>{e(m["name"])}</strong><small>{e(m["line"])}</small></a>' for m in moments + ([SOUND_SHELF] if sound else []) + series if on(m['id']) or m is SOUND_SHELF)
cover_order = ['still-enough-to-listen', 'after-a-tense-conversation', 'still-enough-to-sleep',
               'before-you-pick-up-the-phone', 'before-you-say-yes']
cover_sessions = {s['libraryCover']['cover']: s for s in sessions if 'libraryCover' in s}
featured_cards = '\n'.join(cover_card(cover_sessions[slug], lead=index == 0)
                           for index, slug in enumerate(cover_order) if slug in cover_sessions)

library = f"""{head('Library · Superthoughts', 'Guided meditations for sleep, anxiety, stress, overthinking, tension in the body, morning, love, confidence, abundance and quantum sessions. Filter by need and length. Some are free.', 'https://superthoughts.com/library.html', 'The Superthoughts library', extra_stylesheet='library-covers.css')}
<body class="threshold library-page">
  <a class="th-skip" href="#main">Skip to content</a>
{header('library')}
  <main id="main">
    <div class="th-library-top"><div class="th-light th-soft" aria-hidden="true"><span class="teal"></span><span class="glow"></span><span class="seam"></span><span class="shade"></span><span class="grain"></span></div>
    <div class="th-wrap th-library-intro">
      <h1>Library</h1>
      <p class="intro">{len(sessions)} guided sessions{f' · {len(sound)} sound pieces' if sound else ''} · 6 binaural sessions</p>
      <section class="featured-listening" aria-label="Free sessions to begin with" data-featured>
        <nav class="featured-nav" aria-label="Browse the full library">
          <a href="#browse-moments">Browse by moment</a>
          <a href="/#binaural">Binaural</a>
          <a href="/recovery/">Recovery</a>
          <a href="#library-filters" data-filter-link hidden>Filters</a>
        </nav>
        <ul class="featured-covers">
{featured_cards}
        </ul>
      </section>
      <nav class="lib-doors" id="browse-moments" aria-label="Sessions by moment">{doors}</nav>
      <p class="lib-back" data-back hidden><button type="button" class="th-clear">All moments</button></p>
      <div class="th-filter" id="library-filters" data-filter data-need-labels="{need_labels}" hidden>
        <details class="lib-filter-options" open>
          <summary>Filters</summary>
          <p class="th-label" data-feel-label>By feeling</p>
          <div class="th-chips" role="group" aria-label="Filter by feeling" data-feel>{chips}</div>
          <p class="th-label">How long?</p>
          <div class="th-chips" role="group" aria-label="Filter by length and access"><button type="button" data-len="short" aria-pressed="false">Under 10 min</button><button type="button" data-len="mid" aria-pressed="false">10 to 20 min</button><button type="button" data-len="long" aria-pressed="false">Over 20 min</button><button type="button" data-free-only aria-pressed="false">Free only</button></div>
        </details>
        <div class="th-filter-status" data-filter-status><p role="status" data-status></p><button type="button" class="th-clear" data-clear hidden>Clear filters</button></div>
      </div>
    </div></div>
{chr(10).join(shelves)}
{MEMBER_BAND}
    <div class="th-wrap" style="padding:56px 0 24px;display:flex;flex-wrap:wrap;gap:12px 32px"><a class="th-link" href="guides/">Guides: one question, one practice</a><a class="th-link" href="about.html">About Superthoughts</a><a class="th-link" href="explore.html#practice">Your listening history</a></div>
  </main>
{FOOT}
  {TOGGLE}
  <script src="library-filter.js" defer></script><script type="module" src="library-return.js"></script><script src="pilot-catalog.js"></script><script type="module" src="pilot-analytics.js"></script>
</body>
</html>
"""

about = f"""{head('About · Superthoughts', 'Superthoughts is guided sessions and original music by Josh Sundby, made slowly to be listened to slowly.', 'https://superthoughts.com/about.html', 'About Superthoughts')}
<body class="threshold about-page">
  <a class="th-skip" href="#main">Skip to content</a>
{header('about')}
  <main id="main">
    <div class="th-wrap th-library-intro th-ethos">
      <p class="th-label">About</p>
      <h1 style="margin:0 0 36px">Made slowly, to be listened to slowly.</h1>
      <img class="th-portrait" src="images/josh-sundby.jpg" width="880" height="1100" alt="Josh Sundby, the mindfulness guide and music producer who makes Superthoughts">
      <p>Superthoughts is made by Josh Sundby, a mindfulness guide in Minneapolis. He has practiced and taught mindfulness for more than twenty-five years, and he trained as a hypnotherapist, which is where the slow, spoken pacing of these sessions comes from.</p>
      <p>Every session starts with his own words, spoken in his own voice. He produces the music too, composed for each session: slow, low and warm, made to be felt in the body as much as heard.</p>
      <p>Away from the microphone he hosts live sound baths and works as a visual technologist, building projection and light installations for rooms full of people. Sound, light and quiet are the same craft to him: making a space where it is easy to slow down.</p>
      <p>These sessions are spacious. A few words, then long, open pauses. That space is where the real work happens: room to arrive, to notice what is here, and to let something settle or open on its own. You are not missing anything in the quiet. The music is there to hold you in it.</p>
      <p>Go at your own pace. There is nothing to learn and nothing to perform. Listen once or a hundred times, for a few minutes or all the way through, eyes closed or open.</p>
      <p>Each session is made for a real moment in a day: the morning before you pick up the phone, the breath before you say yes, the night when your mind will not stop.</p>
      <p>The name is the idea. When the noise quiets down, you can hear the patterns you have been running, and choose a new frequency. Many sessions are a place to let go of old habits that no longer serve you in a positive way, and to practice a new way of being, one quiet session at a time.</p>
      <div class="th-actions">
        <a class="th-button" href="still-enough.html"><i class="th-play" aria-hidden="true"></i>Begin with Still Enough to Listen <span>9 min</span></a>
        <a class="th-link" href="library.html">The whole library <span aria-hidden="true">→</span></a>
      </div>
    </div>
  </main>
{FOOT}
  {TOGGLE}
  <script src="pilot-catalog.js"></script><script type="module" src="pilot-analytics.js"></script>
</body>
</html>
"""

(ROOT / 'about.html').write_text(about)
(ROOT / 'library.html').write_text(library)
print(f'built library.html and about.html: {len(sessions)} sessions on {len(moments)} shelves')
