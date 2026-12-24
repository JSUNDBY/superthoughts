"""Build only the public listening experience; never publish production or archives."""
from pathlib import Path
import json, os, subprocess, shutil, re
ROOT=Path(__file__).resolve().parents[1]
OUT=ROOT/'_site'
if OUT.exists():shutil.rmtree(OUT)
OUT.mkdir()
files=['threshold.css','threshold-session.css','calm-room.css','calm-room.js','fonts/manrope-latin.woff2','explore.html', 'library.html', 'library-filter.js', 'about.html', 'diffusion-site.css', 'diffusion-session.css', 'diffusion-artwork.js', 'diffusion-nature.js', 'diffusion-catalog.js', 'diffusion-common.js', 'diffusion-session.js']+['newsletter.css','newsletter.js','contact.html','contact.css','contact.js','visual-system.css','practice.css','session-art.css','guided-room.js','let-them-think.html','precious-life.html','images/art/let-them-think-motion.mp4','images/art/precious-life-motion.mp4','homepage.css','soft-place-to-land.html','soft-place-to-land.js','images/art/soft-place-to-land-motion.mp4','index.html','session.html','practice.html','still-enough.html','still-enough.css','still-enough.js','navigation.css','collections.js','privacy.html','terms.html','pilot.html','listen.html','gratitude.html','whole-body.html','wind-down.html',
 'pilot.css','pilot.js','pilot-visuals.js','ambient-light.js','pilot-catalog.js','pilot-progress.mjs','pilot-offline.js','pilot-feedback.js','pilot-analytics.js','pilot-analytics-core.mjs','pilot-sw.js','pilot.webmanifest',
 'CNAME','images/favicon.svg','images/josh-sundby.jpg','images/superthoughts-symbol.svg','appify.js','images/hero-lake.jpg','images/hero-lake-960.jpg','images/app-icon.svg','images/app-icon-180.png','images/app-icon-192.png','images/app-icon-512.png','images/app-icon-maskable-512.png','robots.txt','sitemap.xml']
files += ['consent.js', 'listening-insights.mjs']
files += ['library-covers.css', 'library-return.js']
files += ['recovery/index.html', 'recovery/recovery.css']
files += ['binaural/index.html','binaural/binaural.css']
files += [p.relative_to(ROOT).as_posix() for p in sorted((ROOT/'images/tiles').glob('*.jpg'))]
files += [p.relative_to(ROOT).as_posix() for p in sorted((ROOT/'images/session-covers').glob('*.jpg'))]
files += ['email-check-inbox.html', 'email-confirmed.html', 'email-confirmation.css']
# Listening shell assets. tracks.js is generated from the release catalog below.
files += [
 'listening/home.js', 'listening/binaural.mjs', 'listening/studio.js', 'listening/listening.js', 'listening/site.css',
 'listening/after.js', 'listening/after.css',
 'listening/reading/josh.webp',
 'listening/reading/morning.webp',
]
# Partner doorway: superthoughts.com/watershed for Watershed spa guests (table-card QR). Josh approved 2026-12-07. noindex.
files += ['watershed/index.html']
# Overnight audio streams from the membership service. No recordings ship in the site build.
files += ['overnight/first-snow/index.html','overnight/first-snow/poster.jpg','overnight/first-snow.jpg']
files += ['overnight/index.html','overnight/overnight.css','overnight/overnight.js']
# Room: all-day sound and light for a spa or quiet room, played or left alone. Josh asked to publish it 2026-12-08. noindex.
files += ['room/index.html','room/room.js','room/schedule.js','room/render.js','room/render.html','room/engine/soundbath.js']
if (ROOT/'images/art/still-enough-motion-loop.mp4').is_file():files.append('images/art/still-enough-motion-loop.mp4')
access=json.loads(subprocess.check_output(['node','-e',"global.window={};require('./pilot-catalog.js');console.log(JSON.stringify(window.STAccess))"],cwd=ROOT))
# Gate off: held sessions (members app only) publish no page; their old paths become the library redirect below.
held=set() if access['gate'] else set(access.get('held',[]))
files += [p.relative_to(ROOT).as_posix() for p in (ROOT/'sessions').rglob('*') if p.is_file() and p.suffix in ['.html','.js'] and p.relative_to(ROOT/'sessions').parts[0] not in held]
# Guides: text pages that answer one real question each and point to a free practice.
files += ['guides.css']+[p.relative_to(ROOT).as_posix() for p in (ROOT/'guides').rglob('*.html')]
files += ['fonts/fonts.css']
# Any optional new homepage module must be explicitly approved for publication here.
if (ROOT/'homepage.js').is_file():files.append('homepage.js')
if (ROOT/'images/og-listening.png').is_file():files.append('images/og-listening.png')
# The homepage has its own versioned card. Existing library and about links retain their artwork.
home_card='images/share/superthoughts-forest-v1.jpg'
files.append(home_card)
# Keep the previous URL available for existing shares.
files.append('images/share/superthoughts-shift-v2.jpg')
catalog=json.loads(subprocess.check_output(['node','-e',"global.window={};require('./pilot-catalog.js');console.log(JSON.stringify(window.STCatalog))"],cwd=ROOT))
# Members gate (pilot-catalog.js, STAccess): when it is on, member audio streams only from the members app, so its files leave the public build.
access=json.loads(subprocess.check_output(['node','-e',"global.window={};require('./pilot-catalog.js');console.log(JSON.stringify(window.STAccess))"],cwd=ROOT))
gated=set(access['members']) if access['gate'] else set()
print('members gate:', 'ON, member audio not published' if gated else 'off')
assert len(catalog)>=8
assert len({item["id"] for item in catalog})==len(catalog)
for item in catalog:
 # Free sessions now play from https://audio.superthoughts.com (audio move 3a, 2026-10-23). Keep publishing the
 # repo copy at the old same-origin path until the move is complete, so older cached pages keep working.
 local=lambda p:'audio/'+p.rsplit('/',1)[1] if p.startswith('https://') else p
 # Cloudflare Pages caps a file at 25 MiB, so a legacy copy that size is skipped once the session plays from R2.
 big=lambda p:(ROOT/p).stat().st_size>=25*2**20
 if not item.get('stream') and item['id'] not in gated and (ROOT/local(item['src'])).is_file() and not (item['src'].startswith('https://') and big(local(item['src']))):files.append(local(item['src']))
 # Each track's own lock-screen and tile art (images/art/<id>.jpg).
 art=f"images/art/{item['id']}.jpg"
 if (ROOT/art).is_file():files.append(art)
 else:print(f'WARNING: no track art for {item["id"]}; render it before publishing')
 # The same photograph supplies the listening screen, square tile and wide share card.
 share=f"images/share/{item['id']}.jpg"
 if (ROOT/share).is_file():files.append(share)
 if item['cues']:
  files.append(local(item['cues']));cues=json.loads((ROOT/local(item['cues'])).read_text())
  if not item.get('stream'):assert item['duration']-cues[-1]['end']>=30  # craft rule for new productions; legacy catalog recordings ship as published
for filename in files:
 src=ROOT/filename
 assert src.is_file(),f'Missing public asset: {filename}'
 assert src.resolve().is_relative_to(ROOT)
 target=OUT/filename;target.parent.mkdir(parents=True,exist_ok=True);shutil.copyfile(src,target)
subprocess.run(['node', 'scripts/build-listening.cjs', str(OUT/'listening/tracks.js')], cwd=ROOT, check=True)
# Build the music page variants before checking the release for gated content.
from track_cards import build_track_cards
build_track_cards(OUT)
# Retire former main-site pages without publishing their old funnels or recordings.
old_pages=subprocess.check_output(['git','ls-files','*.html'],cwd=ROOT,text=True).splitlines()
redirect='''<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><meta http-equiv="refresh" content="0;url=/#library"><title>Superthoughts</title><link rel="stylesheet" href="/fonts/fonts.css"><p><a href="/#library">Explore the new listening library</a></p></html>'''
for filename in old_pages:
 if filename in files or filename.startswith('listening/'):continue
 target=OUT/filename;target.parent.mkdir(parents=True,exist_ok=True);target.write_text(redirect)
# Gate on: no public URL for a member session may ship (red-team review 2026-11-24). Session pages, the catalog and
# their <noscript> links still name the old Bunny or audio.superthoughts.com/free copies; point them at the members app,
# then fail the build if any public copy of a gated session is still named anywhere in the release.
if gated:
 import re
 by_id={item['id']:item for item in catalog}
 public={}
 for slug in gated:
  src=by_id.get(slug,{}).get('src','')
  if src.startswith('https://'):public[src]=slug
 for name,slug in {'open-to-receive.mp3':'open-to-receive','the-quantum-reset.mp3':'the-quantum-reset'}.items():
  public[f'https://audio.superthoughts.com/free/{name}']=slug
 local_members={i['src']:i['id'] for i in catalog if i['id'] in gated and i['src'].startswith('audio/')}
 member=lambda slug:f"{access['app']}/audio/{slug}"
 for path in OUT.rglob('*'):
  if path.suffix not in ('.html','.js','.json') or not path.is_file():continue
  text=path.read_text(encoding='utf-8');new=text
  for url,slug in public.items():new=new.replace(url,member(slug))
  # The earliest session pages still point to relative MP3s that the member gate excludes.
  if path.suffix=='.html' and 'audio/' in new:
   for src,slug in local_members.items():
    new=new.replace('src="'+src+'"','src="'+member(slug)+'"').replace('href="'+src+'"','href="'+member(slug)+'"')
  if new!=text:path.write_text(new,encoding='utf-8')
 leaks=[(str(p.relative_to(OUT)),u) for p in OUT.rglob('*') if p.suffix in ('.html','.js','.json') and p.is_file() for u in public if u in p.read_text(encoding='utf-8')]
 leaks+=[(str(p.relative_to(OUT)),'mp3') for p in OUT.rglob('*.mp3') if any(p.name.startswith(s+'-') or p.name==s+'.mp3' for s in gated)]
 assert not leaks,f'Gated audio still public in the release: {leaks[:5]}'
 print(f'members gate: {len(public)} public URLs for gated sessions rewritten to {access["app"]}/audio/<slug>, none left')
if held:
 sm=OUT/'sitemap.xml';text=sm.read_text()
 text=re.sub(r'\s*<url>(?:(?!</url>).)*?/sessions/('+'|'.join(map(re.escape,held))+r')/(?:(?!</url>).)*?</url>','',text,flags=re.S)
 sm.write_text(text)
 assert not any(f'/sessions/{h}/' in text for h in held),'held session still in sitemap'
 print(f'gate off: {len(held)} held sessions left out of pages and sitemap')
# SEO and AEO layer (2026-11-29, Josh approved): generated here from the catalog, the guides and git, so every
# future session page and guide gets it without hand edits. Facts only: what the catalog and the pages already say.
import html as _html
SITE='https://superthoughts.com'
ORG={'@type':'Organization','@id':SITE+'/#organization','name':'Superthoughts','url':SITE+'/'}
JOSH={'@type':'Person','@id':SITE+'/about.html#josh-sundby','name':'Josh Sundby','url':SITE+'/about.html'}
subprocess.run(['node','scripts/render-free-transcripts.mjs','--check'],cwd=ROOT,check=True)
guide_meta=[]  # (slug, h1, description) for every guide, in hub order
links={}       # session id -> guides that link to it
# Earlier guide templates used an illustrated logo. Match the wordmark on the listening pages.
old_mark='<img src="images/superthoughts-symbol.svg" width="30" height="30" alt=""><span>superthoughts.</span>'
def guide_identity(match):
 doc=json.loads(match[1])
 for node in doc.get('@graph',[doc]):
  if node.get('@type')!='Article':continue
  if node.get('publisher',{}).get('name')=='Superthoughts':node['publisher']=ORG
  if node.get('author',{}).get('name')=='Josh Sundby':node['author']=JOSH
 return '<script type="application/ld+json">'+json.dumps(doc,ensure_ascii=False).replace('</','<\\/')+'</script>'
for g in sorted((OUT/'guides').rglob('index.html')):
 text=g.read_text(encoding='utf-8')
 text=text.replace(old_mark,'<span>Superthoughts</span>',1)
 text=re.sub(r'<script type="application/ld\+json">(.*?)</script>',guide_identity,text,flags=re.S)
 g.write_text(text,encoding='utf-8')
 if g.parent==OUT/'guides':continue
 slug=g.parent.name
 h1=_html.unescape(re.search(r'<h1>(.*?)</h1>',text).group(1))
 desc=_html.unescape(re.search(r'<meta name="description" content="([^"]*)"',text).group(1))
 guide_meta.append((slug,h1,desc))
 cards=re.findall(r'class="guide-practice" href="sessions/([a-z0-9-]+)/"',text)
 for sid in dict.fromkeys(re.findall(r'href="sessions/([a-z0-9-]+)/"',text)):links.setdefault(sid,[]).append((sid not in cards,slug,h1))
links={sid:[(s,h) for _,s,h in sorted(v)[:2]] for sid,v in links.items()}  # card guides first, at most two
by_id={item['id']:item for item in catalog}
iso=lambda s:'PT'+(f'{s//60}M' if s>=60 else '')+(f'{s%60}S' if s%60 else '')
pages=0
still_id='still-enough-to-listen'
still_page=OUT/'still-enough.html'
for page in [still_page,*sorted((OUT/'sessions').glob('*/index.html'))]:
 sid=still_id if page==still_page else page.parent.name
 item=by_id.get(sid);text=page.read_text(encoding='utf-8')
 if not item or 'noindex' in text:continue
 free=sid not in gated
 audio={'@context':'https://schema.org','@type':'AudioObject','name':item['title'],'description':item['description'],
  'url':f'{SITE}/sessions/{sid}/','duration':iso(int(item['duration'])),'encodingFormat':'audio/mpeg','inLanguage':'en',
  'genre':'Guided meditation' if item['type']=='guided' else 'Ambient music','isAccessibleForFree':free,'publisher':ORG}
 if page==still_page:
  assert free and not item.get('unlisted') and item['src'] in text and 'data-prerendered' in text
  audio.update(url=SITE+'/still-enough.html',name='Still Enough to Listen',description=_html.unescape(re.search(r'<meta name="description" content="([^"]+)"', text)[1]))
 if free:audio['creator']=JOSH
 if free:audio['contentUrl']=item['src'] if item['src'].startswith('https://') else f"{SITE}/{item['src']}"
 if (OUT/f'images/share/{sid}.jpg').is_file():audio['thumbnailUrl']=f'{SITE}/images/share/{sid}.jpg'
 elif (OUT/f'images/art/{sid}.jpg').is_file():audio['thumbnailUrl']=f'{SITE}/images/art/{sid}.jpg'
 ld='<script type="application/ld+json">'+json.dumps(audio,ensure_ascii=False).replace('</','<\\/')+'</script>\n'
 assert text.count('</head>')==1,sid
 text=text.replace('</head>',ld+'</head>')
 if sid in links:
  note=''.join(f'<p class="tail-note"><a href="guides/{s}/">Read the guide: {_html.escape(h)}</a></p>' for s,h in links[sid])
  assert text.count('<section class="after-room">')==1,sid
  text=re.sub(r'(<section class="after-room">.*?)(</section>)',lambda m:m.group(1)+note+m.group(2),text,count=1,flags=re.S)
 page.write_text(text,encoding='utf-8');pages+=1
print(f'seo: AudioObject on {pages} session pages, guide links on {sum(1 for s in links if s in by_id)} of them')
# Sitemap lastmod = the date git last changed each page's source file (honest: never the build date).
def source(loc):
 path=loc.removeprefix(SITE+'/')
 return path+'index.html' if path=='' or path.endswith('/') else path
def changed(rel):
 d=subprocess.check_output(['git','log','-1','--format=%cs','--',rel],cwd=ROOT,text=True).strip()
 return d or None
sm=OUT/'sitemap.xml';text=sm.read_text()
def stamp(m):
 if '<lastmod>' in m.group(0):return m.group(0)
 rel=source(m.group(1));d=changed(rel)
 sid=rel.split('/')[1] if rel.startswith('sessions/') else None
 if d and sid in links:d=max([d]+[changed(f'guides/{s}/index.html') or d for s,_ in links[sid]])  # it shows those guides' titles
 return m.group(0) if not d else m.group(0).replace('</loc>',f'</loc><lastmod>{d}</lastmod>',1)
text=re.sub(r'<url>\s*<loc>([^<]+)</loc>.*?</url>',stamp,text,flags=re.S);sm.write_text(text)
locs=re.findall(r'<loc>([^<]+)</loc>',text)
print(f"seo: sitemap {len(locs)} URLs, {text.count('<lastmod>')} with lastmod")
# llms.txt (llmstxt.org): what the site is and where its answers live, regenerated every build.
indexable=lambda rel:(OUT/rel).is_file() and 'noindex' not in (OUT/rel).read_text(encoding='utf-8')
free_sessions=[i for i in catalog if i['id'] not in gated and not i.get('unlisted') and indexable(f"sessions/{i['id']}/index.html")]
today=__import__('datetime').date.today().isoformat()
lines=['# Superthoughts','',
 f'> Superthoughts is an online library of guided mindfulness meditations and original music by Josh Sundby in Minneapolis, Minnesota. '
 f'Listen online for free without an account, including nine minutes of guided mindfulness or up to ten hours of sleep music. '
 'More sessions are available with membership at members.superthoughts.com. '
 'The recordings are for relaxation and attention, made as art. They are not medical or mental health care. '
 f'This file was generated {today}.','',
 '## Guides (one question, one practice)']
lines+=[f'- [{h}]({SITE}/guides/{s}/): {d}' for s,h,d in guide_meta]
lines+=['','## Key pages',f'- [Home]({SITE}/): what Superthoughts is and where to start',f'- [Listening library]({SITE}/library.html): every public session',
 f'- [Binaural beats]({SITE}/binaural/) offers six pieces for stereo headphones. Still Water (3 Hz) is free for 5, 10, 20 or 30 minutes.',
 f'- [Overnight sleep music]({SITE}/overnight/) offers five pieces without voices. Late August (10 hours) and First Snow (8 hours) are free, with 30-minute, 1-, 2- and 4-hour timers.',
 f'- [First Snow]({SITE}/overnight/first-snow/) is a free eight-hour winter sleep film with a dim screen and no talking.',
 f'- [Recovery]({SITE}/recovery/): listening for sobriety, burnout and emotional recovery',
 f'- [Guides]({SITE}/guides/): short written guides that each answer one question',f'- [About]({SITE}/about.html): who makes Superthoughts',
 '','## Free sessions',
 f'- [Still Enough to Listen]({SITE}/still-enough.html) is a nine-minute guided mindfulness meditation with a full transcript.']
lines+=[f"- [{i['title']}]({SITE}/sessions/{i['id']}/): {i['description']}" for i in free_sessions]
lines+=['','## Attribution','When citing, please attribute "Superthoughts (superthoughts.com)".','']
(OUT/'llms.txt').write_text('\n'.join(lines),encoding='utf-8')
print(f'seo: llms.txt with {len(guide_meta)} guides and {len(free_sessions)+1} free sessions')
# Release check: titles carry no em dash; home, collections, guides and listed sessions carry JSON-LD; llms.txt only names live pages.
for page in OUT.rglob('*.html'):
 text=page.read_text(encoding='utf-8')
 if 'noindex' in text:continue
 title=re.search(r'<title>([^<]*)</title>',text)
 assert not title or '—' not in title.group(1),f'em dash in title: {page.relative_to(OUT)}'
 rel=page.relative_to(OUT).as_posix()
 if rel=='index.html':
  headline=' '.join(re.sub(r'<[^>]+>', ' ', re.search(r'<h1\b[^>]*>(.*?)</h1>',text,re.S)[1]).split())
  for attr,tag in [('property','og:image'),('name','twitter:image')]:
   assert re.findall(fr'<meta {attr}="{tag}" content="([^"]+)"',text)==[f'{SITE}/{home_card}'],f'wrong homepage {tag}'
   alt=re.findall(fr'<meta {attr}="{tag}:alt" content="([^"]+)"',text)
   assert len(alt)==1 and headline and headline in alt[0],f'homepage {tag}:alt must match the headline'
 if rel.startswith('guides/'):
  assert 'superthoughts-symbol.svg' not in text and 'deep-sleep.superthoughts.com' not in text, f'Legacy branding or program link in {rel}'
 if rel in ('index.html','still-enough.html','library.html','binaural/index.html','overnight/index.html','overnight/first-snow/index.html','about.html') or rel.startswith('guides/') or (rel.startswith('sessions/') and rel.count('/')==2 and page.parent.name in by_id):
  blocks=re.findall(r'<script type="application/ld\+json">(.*?)</script>',text,re.S)
  assert blocks,f'no JSON-LD: {rel}'
  for b in blocks:
   data=json.loads(b)
   if data.get('@type')=='AudioObject' and page.parent.name in gated:assert 'contentUrl' not in data,f'member audio exposed: {rel}'
 desc=re.search(r'<meta name="description" content="([^"]*)"',text)
 assert not desc or '\u2014' not in desc.group(1),f'em dash in description: {page.relative_to(OUT)}'
for url in re.findall(r'\]\((https://superthoughts\.com/[^)]*)\)',(OUT/'llms.txt').read_text()):
 assert indexable(source(url)),f'llms.txt names a page that is missing or noindex: {url}'
# Media sizes for HTTP Range (cloudflare/range.js): the assets binding streams files without a Content-Length,
# so the Worker reads sizes from here. Written from the published files on every build so it cannot drift.
media_sizes={'/'+p.relative_to(OUT).as_posix():p.stat().st_size for p in sorted(OUT.rglob('*')) if p.is_file() and p.suffix.lower() in ('.mp3','.m4a','.mp4') and p.relative_to(OUT).parts[0] in ('audio','images')}
(OUT/'media-sizes.json').write_text(json.dumps(media_sizes,separators=(',',':')))
print(f'media-sizes.json: {len(media_sizes)} files')
(OUT/'.nojekyll').touch()
(OUT/'404.html').write_text('<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Come back to Superthoughts</title><link rel="stylesheet" href="/fonts/fonts.css"><body style="background:#131716;color:#f6f0e6;font-size:20px;padding:12vw"><h1 style="font-weight:340;line-height:1.12">A new place to listen.</h1><p>This page has moved. Your next moment is in the library.</p><a style="color:inherit" href="/">Come back to Superthoughts →</a></body></html>')
# Match font declarations and cached font files, never the words in a recording or guide.
old_type = re.compile(r'(?:font(?:-family)?\s*:[^;}]*?(?:(?<![-\w])serif\b|\bGeorgia\b|Times New Roman)|garamond\.woff2)', re.I)
for asset in OUT.rglob('*'):
 if asset.suffix in ('.css','.html','.js','.mjs','.svg'):
  assert not old_type.search(asset.read_text()),f'Unexpected serif in {asset.relative_to(OUT)}'
# Check the exact release worker and catalog after membership URL rewriting.
subprocess.run(
 ['node','--test','--test-name-pattern=^built release','tests/pilot-offline.test.mjs'],
 cwd=ROOT, env={**os.environ,'ST_TEST_PUBLIC_ROOT':str(OUT)}, check=True
)
print(f'Public release: {sum(p.is_file() for p in OUT.rglob("*"))} files, {sum(p.stat().st_size for p in OUT.rglob("*") if p.is_file())/1e6:.1f} MB')
