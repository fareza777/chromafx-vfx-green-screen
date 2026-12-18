import { breakerCatalog } from './current/breakers.js';
import { electric, electricCatalog } from './electric/index.js';
import { kiln, kilnCatalog } from './kiln/index.js';
import { current, currentCatalog } from './current/index.js';
import { bolide, bolideCatalog } from './bolide/index.js';
import { tide, tideCatalog } from './tide/index.js';
import { bastion } from './bastion/renderer.js';
import { bastionCatalog } from './bastion/catalog.js';

export const packs = [
  { kind: 'bastion', label: 'Barriers', catalog: bastionCatalog, render: bastion },
  { kind: 'tide', label: 'Ocean', catalog: tideCatalog, render: tide },
  { kind: 'bolide', label: 'Meteors', catalog: bolideCatalog, render: bolide },
  { kind: 'current', label: 'Water Choreography', catalog: currentCatalog, render: current },
  { kind: 'kiln', label: 'Fire & Plasma', catalog: kilnCatalog, render: kiln },
  { kind: 'electric', label: 'Electricity', catalog: electricCatalog, render: electric },
  { kind: 'breaker', label: 'Water Impacts', catalog: breakerCatalog, render: current },
];

export const packRenderers = Object.fromEntries(packs.map((p) => [p.kind, p.render]));
