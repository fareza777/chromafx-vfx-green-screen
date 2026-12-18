import { waterEvents } from './water.js';
import { flameEvents } from './flames.js';
import { cataclysmClock } from '../../effects/collections/cataclysm.js';

export function contacts(s) {
  if (!s) return [];
  if (Array.isArray(s.contacts) && s.contacts.length) return s.contacts;
  if (s.kind === 'cataclysm') {
    const c = cataclysmClock(s);
    return [{ at: c.impact, type: 'blast', power: 1.05, span: 0.36, x: 0, y: 0.4 }];
  }
  const w = waterEvents(s);
  if (w.length) return w;
  const f = flameEvents(s);
  if (f.length) return f;
  return [];
}
