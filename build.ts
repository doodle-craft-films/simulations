// build.ts - makes the web page in _site/.
//   node build.ts                 build
//   node build.ts --serve [port]  build, then open http://localhost:4173 (rebuilds on every reload)
// Every folder here with a web.ts is a simulation and gets on the page by itself. No dependencies: Node strips the types.
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { stripTypeScriptTypes } from 'node:module';
import { pathToFileURL } from 'node:url';
import type { Page, Sim } from './site/types.ts';

const ROOT = import.meta.dirname, OUT = path.join(ROOT, '_site');
const bad = (why: string): never => { throw new Error(why); };

function check(id: string, s: Sim | Page) {
  if (!s?.title || !s.tagline) bad(`${id}/web.ts: the default export needs a title and a tagline`);
  if ('page' in s) return;
  if (!s.worlds?.length) bad(`${id}/web.ts: no worlds`);
  for (const k of s.kinds) if (k.pic && !fs.existsSync(path.join(ROOT, id, k.pic))) bad(`${id}/web.ts: ${k.name} needs ${id}/${k.pic}`);
  for (const w of s.worlds) for (const m of w.moments) if (m.year > w.until) bad(`${id}/web.ts: "${m.title}" is after the end of "${w.name}"`);
}

export async function build() {
  const ids = fs.readdirSync(ROOT, { withFileTypes: true }).filter((d) => d.isDirectory() && fs.existsSync(path.join(ROOT, d.name, 'web.ts'))).map((d) => d.name).sort();
  const sims = [];
  for (const id of ids) {
    const file = path.join(ROOT, id, 'web.ts');
    const { default: s } = (await import(`${pathToFileURL(file)}?t=${fs.statSync(file).mtimeMs}`)) as { default: Sim | Page };
    check(id, s);
    sims.push({ id, title: s.title, tagline: s.tagline, video: s.video });
  }
  fs.rmSync(OUT, { recursive: true, force: true });
  const write = (rel: string, data: string | Buffer) => { const f = path.join(OUT, rel); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, data); };
  // follow the imports, strip the types, .ts -> .js
  const done = new Set<string>();
  const module = (rel: string) => {
    if (done.has(rel)) return;
    done.add(rel);
    const js = stripTypeScriptTypes(fs.readFileSync(path.join(ROOT, rel), 'utf8'), { mode: 'strip' }).replace(/(from\s*['"])([^'"]+)(['"])/g, (_, a, spec, b) => {
      if (!spec.startsWith('.')) bad(`${rel} imports ${spec}, which a browser does not have`);
      module(path.join(path.dirname(rel), spec));
      return a + spec.replace(/\.ts$/, '.js') + b;
    });
    write(rel.replace(/\.ts$/, '.js'), js);
  };
  module('site/app.ts');
  for (const id of ids) {
    module(`${id}/web.ts`);
    if (fs.existsSync(path.join(ROOT, id, 'web'))) fs.cpSync(path.join(ROOT, id, 'web'), path.join(OUT, id, 'web'), { recursive: true });
  }
  for (const f of ['index.html', 'style.css', 'play-banner.png', 'icon.png']) write(f, fs.readFileSync(path.join(ROOT, 'site', f)));
  write('sims.json', JSON.stringify(sims, null, 1));
  write('.nojekyll', '');
  return sims.map((s) => s.title);
}

if (process.argv[1] === import.meta.filename) {
  console.log(`_site: ${(await build()).join(', ')}`);
  const i = process.argv.indexOf('--serve');
  if (i > 0) {
    const port = Number(process.argv[i + 1] ?? 4173), types: Record<string, string> = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.webp': 'image/webp', '.png': 'image/png' };
    http.createServer(async (q, r) => {
      try {
        const p = path.normalize(decodeURIComponent(new URL(q.url!, 'http://x').pathname));
        if (p === '/') await build();
        const f = path.join(OUT, p === '/' ? 'index.html' : p);
        if (!f.startsWith(OUT + path.sep) || !fs.existsSync(f) || !fs.statSync(f).isFile()) { r.writeHead(404).end('not found'); return; }
        r.writeHead(200, { 'content-type': types[path.extname(f)] ?? 'application/octet-stream', 'cache-control': 'no-store' }).end(fs.readFileSync(f));
      } catch (e) { console.error(e); r.writeHead(500).end(String(e)); }
    }).listen(port, '127.0.0.1', () => console.log(`http://localhost:${port}`));
  }
}
