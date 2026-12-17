// ui.ts - the small parts every page uses. Nothing here runs before a page calls it, so Node can import it too.
type Props = Record<string, unknown>;
export function h<K extends keyof HTMLElementTagNameMap>(tag: K, props: Props = {}, ...kids: (Node | string | null | false)[]): HTMLElementTagNameMap[K] {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (v === undefined || v === false || v === null) continue;
    if (k.startsWith('on')) el.addEventListener(k.slice(2), v as EventListener);
    else if (k === 'style') el.style.cssText = v as string;
    else el.setAttribute(k === 'cls' ? 'class' : k, v === true ? '' : String(v));
  }
  for (const c of kids) if (c) el.append(c);
  return el;
}
/** the button to a simulation's video; `short` is what a narrow screen shows */
export const watch = (url: string, short = 'Video') => h('a', { cls: 'btn cut watch', href: url, target: '_blank', rel: 'noopener', title: 'Watch the video on YouTube', 'aria-label': 'Watch the video on YouTube' }, icon(I.video), h('span', { cls: 'wide' }, 'Watch the video'), h('span', { cls: 'slim' }, short));
export const icon = (d: string) => { const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('aria-hidden', 'true'); const p = document.createElementNS('http://www.w3.org/2000/svg', 'path'); p.setAttribute('d', d); s.append(p); return s; };
export const I = {
  play: 'M6 3l15 9-15 9z', pause: 'M5 3h5v18H5zM14 3h5v18h-5z', prev: 'M4 3h4v18H4zM21 3v18L9 12z', next: 'M16 3h4v18h-4zM3 3l12 9-12 9z',
  look: 'M10 2a8 8 0 1 0 4.9 14.3l5 5 2.3-2.3-5-5A8 8 0 0 0 10 2zm0 3.2a4.8 4.8 0 1 1 0 9.6 4.8 4.8 0 0 1 0-9.6z', bolt: 'M14 1L4 14h6l-2 9L19 9h-7z',
  video: 'M4.5 4h15A3.5 3.5 0 0 1 23 7.5v9a3.5 3.5 0 0 1-3.5 3.5h-15A3.5 3.5 0 0 1 1 16.5v-9A3.5 3.5 0 0 1 4.5 4zM9.5 8v8l7-4z',
};
export const num = (n: number) => Math.round(n).toLocaleString('en-US');
export const clamp = (x: number, a: number, b: number) => Math.max(a, Math.min(b, x));
/** the viewer asked for less movement */
export const calm = { get matches() { return matchMedia('(prefers-reduced-motion: reduce)').matches; } };

/** a short message at the bottom, with one thing to click if needed */
export function say(text: string, act?: [string, () => void]) {
  document.querySelector('.toast')?.remove();
  const el = h('div', { cls: 'toast cut', role: 'status' }, text, act ? h('button', { onclick: () => { el.remove(); act[1](); } }, act[0]) : null);
  document.body.append(el); setTimeout(() => el.remove(), act ? 7000 : 2600);
}
/** a canvas that always has as many pixels as the screen shows */
export function fit(cv: HTMLCanvasElement) {
  const r = cv.getBoundingClientRect(), d = Math.min(2, devicePixelRatio || 1), w = Math.max(1, Math.round(r.width * d)), hh = Math.max(1, Math.round(r.height * d));
  if (cv.width !== w || cv.height !== hh) { cv.width = w; cv.height = hh; return true; }
  return false;
}
