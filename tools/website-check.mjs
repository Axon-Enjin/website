// Browser integration and layout checks. Start a local Chromium with
// --headless=new --remote-debugging-port=9449 and serve the repo on port 4173.
// No packages are needed. Run: node tools/website-check.mjs
import { mkdir, writeFile } from 'node:fs/promises';

const origin = process.env.AXON_QA_URL || 'http://127.0.0.1:4173/';
const out = new URL(process.env.AXON_QA_OUTPUT || '../docs/design-concepts/living-network/implementation/', import.meta.url);
await mkdir(out, { recursive: true });
let tabs;
for (let i = 0; i < 30; i++) {
  try { tabs = await (await fetch('http://127.0.0.1:9449/json')).json(); break; }
  catch (error) { if (i === 29) throw error; await new Promise(resolve => setTimeout(resolve, 100)); }
}
const tab = tabs.find(t => t.type === 'page');
if (!tab) throw new Error('The isolated QA browser has no page.');
const socket = new WebSocket(tab.webSocketDebuggerUrl);
await new Promise((resolve, reject) => { socket.addEventListener('open', resolve, { once: true }); socket.addEventListener('error', reject, { once: true }); });
let serial = 0;
const pending = new Map();
const runtimeErrors = [];
socket.addEventListener('message', event => {
  const message = JSON.parse(event.data);
  if (message.method === 'Runtime.exceptionThrown') runtimeErrors.push(message.params.exceptionDetails.text + ': ' + (message.params.exceptionDetails.exception?.description || ''));
  if (message.method === 'Log.entryAdded' && message.params.entry.source === 'security') runtimeErrors.push(message.params.entry.text);
  if (!pending.has(message.id)) return;
  const { resolve, reject, timeout } = pending.get(message.id);
  clearTimeout(timeout); pending.delete(message.id);
  if (message.error) reject(new Error(JSON.stringify(message.error))); else resolve(message.result);
});
function call(method, params = {}) {
  return new Promise((resolve, reject) => {
    const id = ++serial;
    const timeout = setTimeout(() => { pending.delete(id); reject(new Error(`CDP timeout: ${method}`)); }, 20000);
    pending.set(id, { resolve, reject, timeout }); socket.send(JSON.stringify({ id, method, params }));
  });
}
async function evaluate(expression) {
  const response = await call('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
  if (response.exceptionDetails) throw new Error(response.exceptionDetails.exception?.description || response.exceptionDetails.text);
  return response.result.value;
}
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
const checks = [];
function check(name, result) { checks.push({ name, pass: Boolean(result) }); console.log(`${result ? 'PASS' : 'FAIL'} ${name}`); }
async function viewport(width, height, mobile = false) { await call('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile }); }
async function load() {
  await call('Page.navigate', { url: origin });
  for (let i = 0; i < 70; i++) {
    if (await evaluate('document.readyState === "complete" && Boolean(document.querySelector(".word"))')) break;
    await sleep(100);
  }
  await evaluate('document.fonts.ready.then(() => true)');
  await sleep(350);
}
async function screenshot(name, selector) {
  if (selector) { await evaluate(`document.querySelector(${JSON.stringify(selector)}).scrollIntoView({behavior:'instant',block:'start'})`); await sleep(200); }
  const capture = await call('Page.captureScreenshot', { format: 'png' });
  await writeFile(new URL(name, out), Buffer.from(capture.data, 'base64'));
}
try {
  await call('Page.enable'); await call('Runtime.enable'); await call('Log.enable');
  await call('Page.addScriptToEvaluateOnNewDocument', { source: `window.__axonQA={frames:0};const originalRAF=window.requestAnimationFrame.bind(window);window.requestAnimationFrame=fn=>originalRAF(t=>{window.__axonQA.frames++;fn(t)});` });
  await viewport(Number(process.env.AXON_QA_WIDTH || 1440), Number(process.env.AXON_QA_HEIGHT || 900));
  await load();
  await evaluate('localStorage.removeItem("axon-motion")');
  await load();
  check('Desktop page, local fonts and selected identity load', await evaluate('document.fonts.status === "loaded" && document.querySelector(".brand img").naturalWidth > 0 && getComputedStyle(document.querySelector(".brand span")).fontWeight === "800"'));
  check('Desktop hero artwork and animation canvas load', await evaluate('(() => {const image=document.querySelector(".hero-art"),c=document.querySelector("#sculpture");return image.complete && image.naturalWidth>0 && c.width>0 && c.height>0})()'));
  const activeFrames = await evaluate('window.__axonQA.frames'); await sleep(450);
  check('Animation scheduler runs when visible', (await evaluate('window.__axonQA.frames')) > activeFrames + 3);
  await evaluate('document.querySelector("#motion-toggle").click()'); await sleep(100);
  const pausedFrames = await evaluate('window.__axonQA.frames'); await sleep(400);
  check('Motion toggle stops the animation scheduler', await evaluate(`document.body.classList.contains('motion-paused') && window.__axonQA.frames <= ${pausedFrames + 1}`));
  await screenshot('desktop-hero.png', '#home');
  check('Smooth scrolling waits for a click and respects Motion off', await evaluate('(()=>{const smooth=()=>getComputedStyle(document.documentElement).scrollBehavior==="smooth";document.body.click();const off=smooth();document.querySelector("#motion-toggle").click();document.body.click();const on=smooth();document.querySelector("#motion-toggle").click();document.body.click();return !off&&on&&!smooth()})()'));
  check('All in-page links point to real targets', await evaluate('[...document.links].filter(a=>a.hash && a.origin===location.origin).every(a=>document.getElementById(a.hash.slice(1)))'));
  await screenshot('desktop-manifesto.png', '#purpose');
  check('Manifesto preserves all five authored lines', await evaluate('document.querySelectorAll(".manifesto-line").length === 5 && document.querySelector(".manifesto-line").textContent === "Technology should bring"'));
  check('All signal scenes use sized canvases', await evaluate('document.querySelectorAll("main canvas").length === 3 && [...document.querySelectorAll("main canvas")].every(c=>c.width>0&&c.height>0)'));
  check('Each story appears once', await evaluate('(()=>{const stories=[...document.querySelectorAll("main a[href^=\'/articles/\'][href$=\'.html\']")].map(a=>a.href);return stories.length===3&&new Set(stories).size===3})()'));
  check('Archive link and old #proof links still work', await evaluate('Boolean(document.querySelector("#articles a[href=\'/articles/\']")) && document.querySelector("#articles").contains(document.getElementById("proof"))'));
  check('Team remains discreet', await evaluate('!/(Jerico|Aidan|Gerald|Rhandie|Deputy Engineer|\\bCEO\\b|\\bCTO\\b)/i.test(document.querySelector("#company").textContent)'));
  await screenshot('desktop-articles.png', '#articles');
  await evaluate('document.querySelector("#motion-toggle").click();document.querySelector("#articles").scrollIntoView({behavior:"instant",block:"start"})');
  await sleep(250);
  const offscreenFrames = await evaluate('window.__axonQA.frames'); await sleep(300);
  check('Canvas scheduler sleeps outside the visual sections', (await evaluate('window.__axonQA.frames')) <= offscreenFrames + 1);
  await evaluate('document.querySelector("#motion-toggle").click()');
  await screenshot('desktop-company.png', '#company');
  check('Command menu opens with Ctrl+K', await evaluate('document.dispatchEvent(new KeyboardEvent("keydown",{key:"k",ctrlKey:true,bubbles:true}));document.querySelector("#command-dialog").open'));
  await call('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Escape', code: 'Escape' });
  await call('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Escape', code: 'Escape' });
  check('Native Escape closes the command menu', await evaluate('!document.querySelector("#command-dialog").open'));
  check('Contact has no form and opens a Gmail draft addressed to Axon Enjin', await evaluate('(()=>{const link=document.querySelector("#contact a.text-link");const url=new URL(link.href);return !document.querySelector("#contact form")&&url.hostname==="mail.google.com"&&url.searchParams.get("to")==="axonenjin@gmail.com"&&url.searchParams.get("view")==="cm"&&url.searchParams.get("body")==="Hi Axon Enjin,\\n\\nI’d like to make a connection.\\n"})()'));
  check('Contact shows a plain email link', await evaluate('Boolean(document.querySelector("#contact a[href=\'mailto:axonenjin@gmail.com\']"))'));
  await screenshot('desktop-contact.png', '#contact');
  const widths = [];
  for (const width of [320, 390, 768, 1366]) {
    await viewport(width, width < 768 ? 844 : 900, width < 768);
    await sleep(180);
    const overflow = await evaluate('document.documentElement.scrollWidth > document.documentElement.clientWidth');
    widths.push({ width, overflow });
    check(`No horizontal overflow at ${width}px`, !overflow);
  }
  await viewport(390, 844, true);
  await call('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] });
  await evaluate('localStorage.removeItem("axon-motion")');
  await load();
  check('Phone header lines up with the content and fits', await evaluate('(()=>{const x=s=>document.querySelector(s).getBoundingClientRect();return Math.abs(x(".site-header .brand").left-x("#hero-title").left)<1&&x(".menu-toggle").right<=document.documentElement.clientWidth})()'));
  check('Phone motion button scrolls away with the hero', await evaluate('getComputedStyle(document.querySelector("#motion-toggle")).position==="absolute"'));
  check('Reduced motion starts with static, readable content', await evaluate('document.body.classList.contains("motion-paused") && [...document.querySelectorAll(".word")].every(w=>w.classList.contains("is-lit"))'));
  check('Mobile navigation opens and closes after selection', await evaluate('document.querySelector(".menu-toggle").click();const opened=!document.querySelector("#mobile-nav").hidden;document.querySelector("#mobile-nav a").click();opened && document.querySelector("#mobile-nav").hidden'));
  await screenshot('mobile-hero.png', '#home');
  await screenshot('mobile-articles.png', '#articles');
  await screenshot('mobile-contact.png', '#contact');
  check('No broken local images', await evaluate('[...document.images].every(img=>!img.complete||img.naturalWidth>0)'));
  check('No uncaught errors or CSP violations', runtimeErrors.length === 0);
  const report = { origin, checks, widths, runtimeErrors, screenshots: ['desktop-hero.png','desktop-manifesto.png','desktop-articles.png','desktop-company.png','desktop-contact.png','mobile-hero.png','mobile-articles.png','mobile-contact.png'] };
  await writeFile(new URL('checks.json', out), JSON.stringify(report, null, 2) + '\n');
  console.log(`${checks.filter(c=>c.pass).length}/${checks.length} checks passed. Screenshots saved to ${out.pathname}`);
  process.exitCode = checks.every(c => c.pass) ? 0 : 1;
} finally {
  await call('Browser.close').catch(() => {});
  socket.close();
}
