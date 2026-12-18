import { skyfall } from './skyfall.js';
import { airflow } from './airflow.js';
import { current } from '../../packs/current/index.js';
import { hearth } from '../../packs/kiln/hearth.js';

// Curated restoration map: only clean inanimate effects (no runes, no footprints, no creatures).
export function updatedRecipe(r) {
  if (r.kind === 'meteor') return skyfall;
  if (r.kind === 'wind' && [101, 134].includes(r.id)) return airflow;
  if (r.kind === 'vortex' && [168, 607].includes(r.id)) return (g, cfg) => current(g, { ...cfg, variant: 2 });
  if (r.kind === 'flame' && [203, 207, 991].includes(r.id)) return hearth;
  return null;
}
