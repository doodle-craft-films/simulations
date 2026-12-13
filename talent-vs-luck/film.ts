// film.ts - the matchups the video quotes, the company each was run in (duel_final.sh: the other challengers on the planet
// catch balls too, so a number belongs to its company) and the number it quotes (numbers.json, 12 house rotations, every future).
export type Company = { id: string; builds: string; any: string; note: string };
export const COMPANIES: Company[] = [
  { id: 'A', builds: 'L@140,O,OM,P,PM,G,S,H,R', any: '3,5,6,7', note: 'final_A_luck.txt: against the Lucky One' },
  { id: 'B', builds: 'R@140,P,G,S,H,R,HS,HG,PH,PHS,PHG', any: '1,2,3,4', note: 'final_B_fused.txt: against the Lucky Rich Kid' },
  { id: 'C', builds: 'R@140,PR,PRH,PRHG,P,PM,PHGM', any: '', note: 'final_C_fused_rich_movers.txt: against the Lucky Rich Kid' },
];
/** build = the challenger's letters in its company ('ANY' = at least one of the company's ANY builds) */
export type FilmNumber = { key: string; company: string; build: string; quoted: number; shown: string };
export const FILM: FilmNumber[] = [
  { key: 'maya_vs_lucky', company: 'A', build: 'P', quoted: 23.92, shown: '1 in 4' },
  { key: 'gambler_vs_lucky', company: 'A', build: 'G', quoted: 10.41, shown: '1 in 10' },
  { key: 'shield_vs_lucky', company: 'A', build: 'S', quoted: 3.0, shown: '1 in 33' },
  { key: 'hardworker_vs_lucky', company: 'A', build: 'H', quoted: 6.85, shown: '1 in 15' },
  { key: 'richkid_vs_lucky', company: 'A', build: 'R', quoted: 55.68, shown: '56%' },
  { key: 'average_vs_lucky', company: 'A', build: 'O', quoted: 4.37, shown: '1 in 23' },
  { key: 'mover_vs_lucky', company: 'A', build: 'OM', quoted: 6.08, shown: '1 in 16' },
  { key: 'maya_mover_vs_lucky', company: 'A', build: 'PM', quoted: 28.59, shown: '1 in 3' },
  { key: 'allfour_vs_lucky', company: 'A', build: 'ANY', quoted: 34.19, shown: '1 in 3' },
  { key: 'maya_vs_lrk', company: 'B', build: 'P', quoted: 1.62, shown: '1.6%' },
  { key: 'gambler_vs_lrk', company: 'B', build: 'G', quoted: 1.06, shown: '1.1%' },
  { key: 'shield_vs_lrk', company: 'B', build: 'S', quoted: 0.01, shown: '0.01%' },
  { key: 'hardworker_vs_lrk', company: 'B', build: 'H', quoted: 0.21, shown: '0.2%' },
  { key: 'richkid_vs_lrk', company: 'B', build: 'R', quoted: 4.29, shown: '4.3%' },
  { key: 'careerist_vs_lrk', company: 'B', build: 'HS', quoted: 0.01, shown: '0.01%' },
  { key: 'founder_vs_lrk', company: 'B', build: 'HG', quoted: 1.89, shown: '1.9%' },
  { key: 'maya_work_vs_lrk', company: 'B', build: 'PH', quoted: 12.76, shown: '1 in 8' },
  { key: 'maya_work_shield_vs_lrk', company: 'B', build: 'PHS', quoted: 1.17, shown: '1.2%' },
  { key: 'maya_work_gamble_vs_lrk', company: 'B', build: 'PHG', quoted: 36.0, shown: '36%' },
  { key: 'allfour_vs_lrk', company: 'B', build: 'ANY', quoted: 2.81, shown: '2.8%' },
  { key: 'rich_maya_vs_lrk', company: 'C', build: 'PR', quoted: 24.48, shown: '24.5%' },
  { key: 'rich_maya_work_vs_lrk', company: 'C', build: 'PRH', quoted: 50.79, shown: '50.8%' },
  { key: 'rich_maya_all_vs_lrk', company: 'C', build: 'PRHG', quoted: 64.07, shown: '64.1%' },
  { key: 'maya_mover_vs_lrk', company: 'C', build: 'PM', quoted: 3.97, shown: '4.0%' },
  { key: 'maya_work_gamble_mover_vs_lrk', company: 'C', build: 'PHGM', quoted: 40.59, shown: '40.6%' },
  { key: 'maya_vs_lrk_C', company: 'C', build: 'P', quoted: 1.62, shown: '1.6%' },
];
