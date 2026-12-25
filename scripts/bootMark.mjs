// The installed app's launch screen (vite.config.ts injects it into index.html): the mark draws itself while the app
// loads, and goes the moment React puts something in #root. It never holds the app back.
//
// Injected at build rather than written into index.html and main.tsx, because Vyact-Android merges those two files and
// carries its own #vyact-boot. Installed web app only (display-mode: standalone); a browser tab paints as before.
// landingHtml.mjs takes it out of the landing page, where the app waits for a tap.
import { FULL } from '../api/_mark.js';

export function bootMarkSvg(size) {
  const masks = FULL.strokes.map((s, i) => `<mask id="vb${i}" maskUnits="userSpaceOnUse" x="0" y="0" width="100" height="100"><path class="vy-mark-cover" style="--i:${i}" d="${s.line}" pathLength="1" fill="none" stroke="#fff" stroke-width="${s.w}" stroke-linecap="square" stroke-dasharray="1 2"/></mask>`).join('');
  const strokes = FULL.strokes.map((s, i) => `<path d="${s.d}" fill="currentColor" mask="url(#vb${i})"/>`).join('');
  return `<svg width="${size}" height="${size}" viewBox="0 0 100 100"><defs>${masks}</defs>${strokes}<circle class="vy-mark-dot" cx="${FULL.dot[0]}" cy="${FULL.dot[1]}" r="${FULL.dot[2]}" fill="#EC8474"/></svg>`;
}

/** Same timing as `grow` in index.css, repeated here because this paints before the stylesheet. After it, the dot breathes. */
export const BOOT_CSS = '#vyact-boot{display:none}'
  + '@media (display-mode:standalone){#vyact-boot{position:fixed;inset:0;display:flex;align-items:center;justify-content:center;background:#0F181B;color:#F6F1E8;z-index:9999}'
  + 'html[data-theme="warm"] #vyact-boot{background:#E7EDEC;color:#16211F}}'
  + '#vyact-boot .vy-mark-dot{transform-box:fill-box;transform-origin:center}'
  + '@media (prefers-reduced-motion:no-preference){'
  + '#vyact-boot .vy-mark-dot{animation:vb-land .24s cubic-bezier(.22,.61,.36,1) both,vb-breathe 1.4s ease-in-out 1s infinite}'
  + '#vyact-boot .vy-mark-cover{animation:vb-draw .42s cubic-bezier(.22,.61,.36,1) calc(.14s + var(--i)*.08s) both}}'
  + '@keyframes vb-land{from{transform:scale(0)}}@keyframes vb-draw{from{stroke-dashoffset:1.12}to{stroke-dashoffset:0}}'
  + '@keyframes vb-breathe{0%,100%{transform:scale(1)}20%{transform:scale(1.18)}}';

// The saved theme first (as syncSlice.applyTheme sets it), so a Mist user does not see Nocturne flash.
const THEME = "try{var t=(localStorage.getItem('vt_theme')||localStorage.getItem('ff_theme')||'').replace(/\"/g,'');if(t){var d=t==='dark'||(t==='system'&&matchMedia('(prefers-color-scheme: dark)').matches);document.documentElement.dataset.theme=d?'dark':t==='system'?'warm':t}}catch(e){}";
const LEAVE = "(function(){var b=document.getElementById('vyact-boot'),r=document.getElementById('root');if(!b||!r)return;var o=new MutationObserver(function(){if(r.childElementCount)go()});function go(){b.remove();o.disconnect()}o.observe(r,{childList:true});setTimeout(go,8000)})()";

const START = '<!--vyact:boot-->';
const END = '<!--/vyact:boot-->';

/** index.html with the launch screen beside #root. Left alone when the page already has one (the Android fork). */
export function withBootMark(html) {
  if (html.includes('id="vyact-boot"')) return html;
  const root = '<div id="root"></div>';
  if (!html.includes(root)) throw new Error('index.html lost its empty #root; the launch screen sits beside it');
  return html.replace(root, () => `${START}<style>${BOOT_CSS}</style><script>${THEME}</script><div id="vyact-boot" aria-hidden="true">${bootMarkSvg(96)}</div>${END}${root}${START}<script>${LEAVE}</script>${END}`);
}
