"""Per-recording social metadata, including links to the shared music player."""
from hashlib import sha256
from html import escape
import json
import re

SITE = 'https://superthoughts.com'


def _one(text, pattern, value):
    updated, count = re.subn(pattern, lambda m: m[1] + escape(value, quote=True) + m[2], text)
    assert count == 1, f'Expected one {pattern}, got {count}'
    return updated


def build_track_cards(out):
    raw = (out / 'listening/tracks.js').read_text(encoding='utf-8')
    tracks = json.loads(raw.strip().removeprefix('window.TRACKS = ').removesuffix(';'))
    template = (out / 'session.html').read_text(encoding='utf-8')
    (out / 'music-cards').mkdir(exist_ok=True)
    photos = set()
    for track in tracks:
        sid = track['id']
        assert re.fullmatch('[a-z0-9-]{1,90}', sid) and track['art'] == sid
        photo = (out / 'images/session-covers' / f'{sid}.jpg').read_bytes()
        photos.add(sha256(photo).digest())
        assert (out / 'images/art' / f'{sid}.jpg').is_file()
        assert (out / 'images/tiles' / f'{sid}.jpg').is_file()
        share = f'images/share/{sid}.jpg'
        version = sha256((out / share).read_bytes()).hexdigest()[:10]
        image = f'{SITE}/{share}?v={version}'
        if track['music']:
            # The Worker resolves /session.html?session=... to this asset without a redirect.
            page = out / 'music-cards' / f'{sid}.html'
            canonical = SITE + track['url']
            title = track['title'] + ' · Superthoughts'
            html = _one(template, r'(<title>).*?(</title>)', title)
            html = _one(html, r'(<link rel="canonical" href=")[^"]*(">)', canonical)
            for key, value in [('og:url', canonical), ('og:title', title),
                               ('og:type', 'music.song'), ('description', track['note']),
                               ('og:description', track['note'])]:
                html = _one(html, rf'(<meta (?:name|property)="{key}" content=")[^"]*(">)', value)
        else:
            page = out / track['url'].lstrip('/')
            if page.is_dir():
                page /= 'index.html'
            html = page.read_text(encoding='utf-8')
            assert f'class="room-photo" src="/images/session-covers/{sid}.jpg"' in html, sid
        for prop in ['property="og:image"', 'name="twitter:image"']:
            html = _one(html, rf'(<meta {prop} content=")[^"]*(">)', image)
        meta = ('  <meta property="og:image:width" content="1200">\n'
                '  <meta property="og:image:height" content="630">\n'
                '  <meta property="og:image:type" content="image/jpeg">\n')
        page.write_text(html.replace('</head>', meta + '</head>'), encoding='utf-8')
    assert len(photos) == len(tracks), 'Each published recording must have a unique photograph'
    print(f'Photography and sharing verified for {len(tracks)} recordings')
