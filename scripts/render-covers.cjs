// Layouts for lock-screen art and link cards. Source photographs stay intact.
// Run with puppeteer-core installed, CHROME_PATH set to the local browser, after building tracks.js.
const path = require('node:path');
const fs = require('node:fs');
const { pathToFileURL } = require('node:url');
const browserAPI = require('puppeteer-core');
const root = path.resolve(__dirname, '..');
global.window = {};
require(path.resolve(process.argv[2] || path.join(root, '_site/listening/tracks.js')));
const tracks = window.TRACKS;
const file = name => pathToFileURL(path.join(root, name)).href;
const positions = {
  'drift-into-sleep': '12% 50%',
  'before-you-pick-up-the-phone': '59% 50%',
  'still-enough-to-sleep': '56% 50%',
  'for-someone-you-love-and-miss': '42% 50%',
  'quiet-the-mind': '50% 24%',
  'drift-beyond-thought': '50% 19%',
  'when-the-urge-arrives': '50% 40%'
};
async function render(page, type, width, height) {
  fs.mkdirSync(path.join(root, 'images', type), { recursive: true });
  await page.setViewport({ width, height, deviceScaleFactor: 1 });
  // Use a local document origin so all fonts and photography resolve offline.
  await page.goto(file('robots.txt'));
  await page.setContent(`<!DOCTYPE html><meta charset="utf-8"><style>
    @font-face{font-family:Manrope;src:url("${file('fonts/manrope-latin.woff2')}") format("woff2");font-weight:300 500}
    *{margin:0;box-sizing:border-box}
    body{background:#0b2020;color:#fff9ef;font-family:Manrope,Arial,sans-serif;-webkit-font-smoothing:antialiased}
    img,main{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}
    main{display:${type === 'share' ? 'flex' : 'none'};align-items:center;justify-content:space-between;flex-direction:column;
      background:linear-gradient(180deg,#04171bdd,#06191b45 23%,#06191b06 37%,#06191b21 49%,#051719ae 74%,#04161af4);padding:54px 46px 62px;text-align:center}
    header{font-size:31px;line-height:1.3;letter-spacing:.246em;padding-left:.246em;text-transform:uppercase;font-weight:500}
    h1{font-size:78px;line-height:1.085;letter-spacing:-.049em;word-spacing:.035em;font-weight:355;text-wrap:balance;white-space:pre-line;width:100%}
  </style><img alt=""><main><header>Superthoughts</header><h1></h1></main>`);
  for (const track of tracks) {
    const { id, title } = track;
    if (!/^[a-z0-9-]+$/.test(id)) throw Error('Invalid track id');
    await page.evaluate(async (url, title, position) => {
      const img = document.querySelector('img'), heading = document.querySelector('h1');
      img.src = url;
      img.style.objectPosition = position;
      heading.textContent = title.replace(/^The Empathic Journey: /, 'The Empathic Journey:\n');
      heading.style.fontSize = '78px';
      await img.decode();
      await document.fonts.ready;
      let size = 78;
      while (heading.offsetHeight > size * 2.2 && size > 54) heading.style.fontSize = (--size) + 'px';
      if (heading.offsetHeight > size * 2.2 || heading.scrollWidth > heading.clientWidth) throw Error('Title overflow: ' + title);
    }, file('images/session-covers/' + id + '.jpg'), title, positions[id] || 'center');
    await page.screenshot({ path: path.join(root, 'images', type, id + '.jpg'), type:'jpeg', quality: type === 'share' ? 89 : type === 'tiles' ? 80 : 84 });
  }
}
(async () => {
  const browser = await browserAPI.launch({executablePath:process.env.CHROME_PATH,headless:true,args:['--disable-extensions','--disable-background-networking']});
  try {
    if (!tracks.length || new Set(tracks.map(x => x.id)).size !== tracks.length) throw Error('Invalid catalog');
    const tab = await browser.newPage();
    await render(tab, 'tiles', 192, 192);
    await render(tab, 'art', 768, 768);
    await render(tab, 'share', 1200, 630);
    console.log('Rendered all three layouts for ' + tracks.length + ' recordings.');
  } finally { await browser.close(); }
})().catch(e => {console.error(e);process.exitCode=1;});
