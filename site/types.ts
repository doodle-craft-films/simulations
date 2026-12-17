// types.ts - the format every simulation on the page follows.
// To add one: make a folder with a web.ts whose default export is a Sim. The build finds it by itself.

/** something the viewer did. y = the year it happened in (applied at the end of that year) */
export type Edit =
  | { y: number; t: 'drop'; kind: number; cell: number; n: number }   // n of a kind placed around a cell (kind 0 = remove)
  | { y: number; t: 'rule'; key: string; v: number };                 // a rule changed

export type Kind = { id: number; name: string; plural: string; color: string; ink: string; says: string; pic?: string };
export type Rule = { key: string; label: string; help: string; min: number; max: number; step: number; show: (v: number) => string };
/** a scripted event of a world; the viewer can switch it off */
export type Act = { year: number; label: string };
/** a place in the history worth jumping to. video = seconds into the video; at = [x, y, zoom] to look at */
export type Moment = { year: number; title: string; text: string; video?: number; at?: [number, number, number] };
export type World = { id: string; name: string; note: string; seed: number; until: number; from?: number; acts: Act[]; moments: Moment[] };

/** what the page keeps of every year */
export type Frame = { cells: Uint8Array; count: number[]; total: number; line: number; facts: [string, number][]; rules: Record<string, number> };

/** one running history. S is the simulation's own state */
export type Model<S> = {
  start: () => S;                       // before year 0
  act: (s: S, i: number) => void;       // scripted event i, before its year is simulated
  step: (s: S) => void;                 // one year
  edit: (s: S, e: Edit) => void;        // something the viewer did
  record: (s: S) => Frame;
  save: (s: S) => unknown;
  load: (saved: unknown) => S;
  inspect: (s: S, cell: number) => Info | null;
};
export type Info = { kind: number; title: string; rows: [string, string][]; around: number[] };

export type Painter = {
  size: [number, number];                                                        // the map in plots
  box: [number, number, number, number];                                         // the part worth showing: x0, y0, x1, y1
  cellAt: (x: number, y: number) => number;                                      // map position -> plot id, -1 = not land
  near: (cell: number, n: number) => number[];                                   // the plots a drop of n covers
  paint: (ctx: CanvasRenderingContext2D, f: Frame, v: View, mark: number[]) => void;
};
/** device pixels: plot (x, y) is drawn at (ox + x * s, oy + y * s) */
export type View = { ox: number; oy: number; s: number; w: number; h: number };

export type Sim<S = any> = {
  title: string; tagline: string; about: string[];
  video?: string;                       // the YouTube link: a button on the card and on the page; moments then link to their second
  unit: string;                         // "Year"
  lineLabel: string;                    // what the white line on the timeline shows
  kinds: Kind[]; rules: Rule[]; worlds: World[];
  full: number;                         // how many can live on the map
  open: (world: World, seed: number) => Model<S>;
  painter: () => Painter;
};

/** a simulation that is not a map of plots brings its own page (talent-vs-luck/web.ts) */
export type Page = {
  title: string; tagline: string;
  video?: string;                       // the YouTube link: a button on the card and on the page
  poster: (ctx: CanvasRenderingContext2D, w: number, h: number, seconds: number) => void;   // the moving picture in the list
  page: (root: HTMLElement, at: { channel: string; id: string; query: URLSearchParams }) => () => void; // returns how to stop it
};
