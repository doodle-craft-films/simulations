// match.ts - the two people of a duel (A and B): their traits, names and colours, and the planet (or two) they live on.
// When the pair is one the video counted, they live on the video's own planet (the other challengers there catch balls too),
// so the page shows the video's lives and numbers exactly.
import { COMPANIES, FILM } from './film.ts';

export type Trait = { k: string; name: string; rule: string; color: string; ink: string };
export const TRAITS: Trait[] = [
  { k: 'P', name: 'Talent', rule: 'The longest net on the planet: about twice the average reach.', color: '#7B4FD6', ink: '#fff' },
  { k: 'R', name: 'Rich', rule: 'Starts with $100,000 instead of $10,000.', color: '#1E9E62', ink: '#fff' },
  { k: 'H', name: 'Hard work', rule: 'Reaches 1.5x further for gold, but storms find them more, and it costs 1% a year.', color: '#F08A1C', ink: '#2a1500' },
  { k: 'G', name: 'Gamble', rule: 'A golden ball pays x3, but a storm takes three quarters.', color: '#D93B30', ink: '#fff' },
  { k: 'S', name: 'Shield', rule: 'A storm takes only a quarter, but a golden ball pays x1.6.', color: '#2F86E0', ink: '#fff' },
  { k: 'M', name: 'Moves house', rule: 'After two years with nothing caught, moves to a house nearby.', color: '#6F8796', ink: '#fff' },
];
export const LUCKY = '#F2B42C', LUCKY_INK = '#2a1d00', PLAIN = '#9AA6B8', ALT = '#16B3A3';
export const LUCKY_HOUSE = 140;
export const LUCKY_RULE = 'Lives in house 140, on a street luckier than 99% of the planet.';
const ORDER = 'PRHGSM';

/** a person: their traits (letters in ORDER) and whether they live on the lucky street */
export type Person = { t: string; lucky: boolean };
export const canon = (letters: string) => [...new Set(letters.toUpperCase().replace(/[^PGSHRM]/g, ''))].sort((a, b) => ORDER.indexOf(a) - ORDER.indexOf(b)).join('');
export const trait = (k: string) => TRAITS.find((t) => t.k === k)!;
export const same = (a: Person, b: Person) => a.t === b.t && a.lucky === b.lucky;

/** the people of the video */
export const CAST: { name: string; p: Person }[] = [
  { name: 'The Lucky One', p: { t: '', lucky: true } },
  { name: 'The Lucky Rich Kid', p: { t: 'R', lucky: true } },
  { name: 'Maya', p: { t: 'P', lucky: false } },
  { name: 'The Gambler', p: { t: 'G', lucky: false } },
  { name: 'The Shield', p: { t: 'S', lucky: false } },
  { name: 'The Hard Worker', p: { t: 'H', lucky: false } },
  { name: 'The Rich Kid', p: { t: 'R', lucky: false } },
  { name: 'The Mover', p: { t: 'M', lucky: false } },
  { name: 'The Careerist', p: { t: 'HS', lucky: false } },
  { name: 'The Founder', p: { t: 'HG', lucky: false } },
  { name: 'An Average Person', p: { t: '', lucky: false } },
];
export const castName = (p: Person) => CAST.find((c) => same(c.p, p))?.name ?? null;
export const nameOf = (p: Person) => castName(p) ?? [...[...p.t].map((k) => trait(k).name), ...(p.lucky ? ['Lucky street'] : [])].join(' + ');
export function colorOf(p: Person): [string, string] {
  if (p.lucky) return [LUCKY, LUCKY_INK];
  if (!p.t) return [PLAIN, '#05060c'];
  const t = trait(p.t.includes('P') ? 'P' : p.t[0]);
  return [t.color, t.ink];
}
/** both sides' colours: B takes another one when A already wears its colour */
export const colors = (A: Person, B: Person): [[string, string], [string, string]] => {
  const a = colorOf(A), b = colorOf(B);
  return [a, a[0] === b[0] ? [ALT, '#04221f'] : b];
};
/** a person as duel.c writes a build: letters ('O' = none), '@140' on the lucky street ('L@140' = no traits) */
export const token = (p: Person) => (p.lucky ? `${p.t || 'L'}@${LUCKY_HOUSE}` : p.t || 'O');
/** the link's way of writing a person: letters or O, then L for the lucky street ("RL" = the Lucky Rich Kid) */
export const toLink = (p: Person) => `${p.t || 'O'}${p.lucky ? 'L' : ''}`;
export const fromLink = (s: string | null, d: Person): Person => (s && /^[OPRHGSM]*L?$/i.test(s) ? { t: canon(s.replace(/L$/i, '')), lucky: /L$/i.test(s) } : d);

/** one side of a duel: a planet (its builds) and which build is the player */
export type Side = { builds: string[]; c: number };
/** a and b on one planet, or on two copies of it over the same winds (both in house 140); video = B's share of wins in the video */
export type Setup = { a: Side; b: Side; video: { pct: number; key: string } | null; company: string | null };
export const twoPlanets = (s: { a: Side; b: Side }) => s.a.builds.join() !== s.b.builds.join();

/** the video's planets for an opponent on the lucky street: the Lucky One's (A), the Lucky Rich Kid's (B, then C) */
const companiesOf = (p: Person) => (!p.lucky ? [] : p.t === '' ? [COMPANIES[0]] : p.t === 'R' ? [COMPANIES[1], COMPANIES[2]] : []);
function inVideo(opp: Person, ch: Person) {
  if (ch.lucky) return null;
  for (const co of companiesOf(opp)) {
    const b = co.builds.split(','), c = b.findIndex((x, i) => i > 0 && canon(x) === ch.t);
    if (c > 0) return { id: co.id, b, c, film: FILM.find((f) => f.company === co.id && f.build === b[c]) ?? null };
  }
  return null;
}

/** the life the page opens on: Maya's duel from the video (the film's lives ran on this planet) */
export const F_COMPANY = 'L@140,P,G,S,H';
export const OPENING = { A: CAST[0].p, B: CAST[2].p, future: 695038, rot: 0, company: 'F' };

/**
 * where A and B live. life = 'F' to replay a life from the video on the film's planet (when both are on it).
 * Otherwise: the video's planet when the video counted this pair, two planets when both live in house 140, else a planet with
 * just the two of them (A in ordinary house HL[rot], B in the next one).
 */
export function setup(A: Person, B: Person, life?: string): Setup {
  const x = inVideo(A, B), y = x ? null : inVideo(B, A);
  const video = x?.film ? { pct: x.film.quoted, key: x.film.key } : y?.film ? { pct: 100 - y.film.quoted, key: y.film.key } : null;
  if (life === 'F') {
    const b = F_COMPANY.split(','), ia = b.findIndex((t, i) => (i === 0 ? token(A) === t : !A.lucky && canon(t) === A.t)), ib = b.findIndex((t, i) => i !== ia && (i === 0 ? token(B) === t : !B.lucky && canon(t) === B.t));
    if (ia >= 0 && ib >= 0) return { a: { builds: b, c: ia }, b: { builds: b, c: ib }, video, company: 'F' };
  }
  if (x) return { a: { builds: x.b, c: 0 }, b: { builds: x.b, c: x.c }, video, company: x.id };
  if (y) return { a: { builds: y.b, c: y.c }, b: { builds: y.b, c: 0 }, video, company: y.id };
  if (A.lucky && B.lucky) return { a: { builds: [token(A)], c: 0 }, b: { builds: [token(B)], c: 0 }, video: null, company: null };
  const b = [token(A), token(B)];
  return { a: { builds: b, c: 0 }, b: { builds: b, c: 1 }, video: null, company: null };
}
