// grid.ts - draws a world of plots as a little painted island: ground, trees on free land, houses that grow with wealth.
import type { Frame, Painter, View } from './types.ts';

type Opts = { W: number; H: number; land: Uint8Array; colors: Record<number, string>; ground?: Record<number, string> };
const hex = (c: string) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));
const mix = (a: string, b: string, t: number) => `rgb(${hex(a).map((x, i) => Math.round(x + (hex(b)[i] - x) * t)).join(',')})`;
const GRASS = '#9CC46B', WILD = '#7FB05A', SAND = '#E9D6A0', INK = '#05060C', SEA = '#86C5CB', SHALLOW = '#A5D8D6';

export function gridPainter({ W, H, land, colors, ground = {} }: Opts): Painter {
  const cells: number[] = [], index = new Int32Array(W * H).fill(-1);
  for (let c = 0; c < W * H; c++) if (land[c]) { index[c] = cells.length; cells.push(c); }
  const isLand = (x: number, y: number) => x >= 0 && y >= 0 && x < W && y < H && land[y * W + x] === 1;
  const noise = (c: number) => { const n = Math.sin(c * 127.1 + 3.7) * 43758.5; return n - Math.floor(n); };

  // the sea around the island and its beach, painted once
  let base: HTMLCanvasElement | null = null;
  const B = 12, PAD = 10;
  const makeBase = () => {
    const cv = document.createElement('canvas'); cv.width = (W + 2 * PAD) * B; cv.height = (H + 2 * PAD) * B;
    const g = cv.getContext('2d')!;
    const blob = (grow: number, color: string, dy = 0) => {
      g.fillStyle = color;
      for (const c of cells) {
        const x = c % W, y = Math.floor(c / W);
        if (isLand(x - 1, y) && isLand(x + 1, y) && isLand(x, y - 1) && isLand(x, y + 1) && grow > 0.1) continue;
        g.beginPath(); g.roundRect((x + PAD - grow) * B, (y + PAD - grow + dy) * B, (1 + 2 * grow) * B, (1 + 2 * grow) * B, (0.35 + grow * 0.8) * B); g.fill();
      }
    };
    blob(3.2, '#8FCBCE'); blob(2.1, '#9AD2D1'); blob(1.1, SHALLOW);
    blob(0.45, '#C9AE74', 0.55);
    blob(0.45, SAND);
    return cv;
  };

  // sprites for one plot size: [kind][tier] and three trees
  let sprites: { s: number; house: Record<number, HTMLCanvasElement[]>; tree: HTMLCanvasElement[] } | null = null;
  const sprite = (s: number, draw: (g: CanvasRenderingContext2D) => void) => {
    const cv = document.createElement('canvas'); cv.width = Math.ceil(s * 1.3); cv.height = Math.ceil(s * 2);
    const g = cv.getContext('2d')!; g.scale(s, s); draw(g); return cv; // 1 unit = 1 plot; the plot's floor is y 1..2
  };
  const makeSprites = (s: number) => {
    const house: Record<number, HTMLCanvasElement[]> = {}, detail = s >= 14;
    for (const [k, col] of Object.entries(colors)) {
      const wall = mix('#FFF6E0', col, detail ? 0.22 : 0.62), roof = col, lit = mix(col, '#FFFFFF', 0.22), dark = mix(col, INK, 0.35);
      // width, wall height, roof depth per tier: hut, house, town house, tower
      house[+k] = [[0.46, 0.14, 0.3], [0.62, 0.28, 0.38], [0.74, 0.5, 0.42], [0.8, 0.86, 0.42]].map(([w, h, r], tier) => sprite(s, (g) => {
        const x = (1 - w) / 2, floor = 1.86, top = floor - h;
        g.fillStyle = 'rgba(5,6,12,.22)'; g.beginPath(); g.moveTo(x + w, floor); g.lineTo(x + w + 0.2, floor - 0.1); g.lineTo(x + w + 0.2, top + 0.06); g.lineTo(x + w, top); g.fill();
        g.fillStyle = wall; g.fillRect(x, top, w, h);
        g.fillStyle = roof; g.fillRect(x - 0.03, top - r, w + 0.06, r);
        g.fillStyle = lit; g.fillRect(x - 0.03, top - r, w + 0.06, r * 0.42);
        if (!detail) return;
        g.fillStyle = dark; g.fillRect(x - 0.03, top - 0.05, w + 0.06, 0.05);
        g.fillStyle = '#5A4632';
        if (tier < 3) g.fillRect(0.45, floor - Math.min(0.2, h), 0.1, Math.min(0.2, h));
        g.fillStyle = '#4A6B88';
        for (let fl = 0; fl < tier; fl++) for (const wx of [0.24, 0.66]) g.fillRect(wx, top + 0.1 + fl * 0.24, 0.11, 0.12);
      }));
    }
    const tree = [0, 1, 2].map((i) => sprite(s, (g) => {
      const cx = 0.42 + i * 0.1, r = 0.27 + i * 0.05, cy = 1.5 - i * 0.04;
      g.fillStyle = 'rgba(5,6,12,.16)'; g.beginPath(); g.ellipse(cx + 0.1, 1.82, r, r * 0.4, 0, 0, 7); g.fill();
      g.fillStyle = '#6B4A2C'; g.fillRect(cx - 0.04, cy, 0.08, 0.34);
      g.fillStyle = ['#3F8A49', '#357D44', '#4B9650'][i]; g.beginPath(); g.arc(cx, cy, r, 0, 7); g.fill();
      g.fillStyle = 'rgba(255,255,210,.2)'; g.beginPath(); g.arc(cx - r * 0.3, cy - r * 0.35, r * 0.5, 0, 7); g.fill();
    }));
    return { s, house, tree };
  };

  const floorOf = Object.fromEntries(Object.entries(colors).map(([k, c]) => [k, ground[+k] ?? mix(GRASS, c, 0.3)]));
  const farFloor = Object.fromEntries(Object.entries(colors).map(([k, c]) => [k, ground[+k] ?? mix(GRASS, c, 0.62)])); // from far away the colour matters more than the grass
  return {
    size: [W, H],
    box: [Math.min(...cells.map((c) => c % W)), Math.min(...cells.map((c) => Math.floor(c / W))), Math.max(...cells.map((c) => c % W)) + 1, Math.max(...cells.map((c) => Math.floor(c / W))) + 1],
    cellAt: (x, y) => { const cx = Math.floor(x), cy = Math.floor(y); return isLand(cx, cy) ? cy * W + cx : -1; },
    near(cell, n) {
      const x0 = cell % W, y0 = Math.floor(cell / W), d = (c: number) => ((c % W) - x0) ** 2 + (Math.floor(c / W) - y0) ** 2;
      return [...cells].sort((a, b) => d(a) - d(b) || a - b).slice(0, n);
    },
    paint(ctx, f: Frame, v: View, mark) {
      const { ox, oy, s } = v;
      ctx.fillStyle = SEA; ctx.fillRect(0, 0, v.w, v.h);
      base ??= makeBase();
      ctx.imageSmoothingEnabled = true;
      ctx.drawImage(base, ox - PAD * s, oy - PAD * s, (W + 2 * PAD) * s, (H + 2 * PAD) * s);
      const size = Math.max(2, Math.round(s));
      if (s >= 5 && sprites?.s !== size) sprites = makeSprites(size);
      const x0 = Math.floor(-ox / s) - 1, x1 = Math.ceil((v.w - ox) / s), y0 = Math.floor(-oy / s) - 1, y1 = Math.ceil((v.h - oy) / s) + 1;
      const px = (x: number) => Math.round(ox + x * s), py = (y: number) => Math.round(oy + y * s);
      // the ground, one colour at a time
      const by: Record<string, number[]> = {};
      for (let i = 0; i < cells.length; i++) {
        const c = cells[i], x = c % W, y = (c / W) | 0;
        if (x < x0 || x > x1 || y < y0 || y > y1) continue;
        const k = f.cells[i] & 15;
        (by[k ? (s < 5 ? colors[k] : s < 14 ? farFloor[k] : floorOf[k]) : WILD] ??= []).push(c);
      }
      for (const [color, cs] of Object.entries(by)) {
        ctx.fillStyle = color;
        for (const c of cs) { const x = c % W, y = (c / W) | 0, X = px(x), Y = py(y); ctx.fillRect(X, Y, px(x + 1) - X, py(y + 1) - Y); }
      }
      if (mark.length) {
        ctx.fillStyle = 'rgba(255,255,255,.55)';
        for (const c of mark) { const x = c % W, y = (c / W) | 0; ctx.fillRect(px(x), py(y), px(x + 1) - px(x), py(y + 1) - py(y)); }
      }
      if (s < 5 || !sprites) return;
      // houses and trees, back row first
      for (let i = 0; i < cells.length; i++) {
        const c = cells[i], x = c % W, y = (c / W) | 0;
        if (x < x0 || x > x1 || y < y0 || y > y1) continue;
        const b = f.cells[i], n = noise(c);
        if (b) ctx.drawImage(sprites.house[b & 15][b >> 4], px(x), py(y) - size);
        else if (n < 0.62) ctx.drawImage(sprites.tree[Math.floor(n * 40) % 3], px(x), py(y) - size);
      }
    },
  };
}
