import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { CURATED_PRESETS, PRESET_CATEGORIES, filterPresets } from '../src/catalog/curatedPresets.js';
import { buildEffectConfig } from '../src/catalog/upstreamAdapter.js';
import { createVFX } from '../src/engine/eteru/engine/engine.js';

const ROOT = path.resolve('.');

const BANNED_CONTENT_RE =
  /\b(koi|fish|bird|falcon|eagle|moth|butterfly|spider|serpent|snake|dragon|phoenix|wolf|cat|dog|wing|wings|feather|claw|fang|eye|iris|pupil|face|skull|bone|skeleton|hand|angel|demon|devil|ghost|spirit|wraith|phantom|soul|zombie|golem|god|goddess|divine|heaven|hell|holy|sacred|saint|cathedral|church|chapel|cross|crucifix|chalice|altar|shrine|temple|sanctuary|blessing|curse|spell|magic|magical|arcane|mana|rune|runic|sigil|glyph|ritual|incantation|grimoire|sorcer|witch|wizard|necro|alchemy|occult|tarot|zodiac|omen|oath|blood|gore|poison|venom|priest|prayer|exorcism|faerie|fairy|harp|music|piano|guitar|drum|violin)\b/i;

test('Curated catalog has 96 unique presets across all 7 categories', () => {
  assert.equal(CURATED_PRESETS.length, 96);
  const ids = new Set(CURATED_PRESETS.map((p) => p.id));
  assert.equal(ids.size, 96);

  const expectedCats = ['fire', 'explosions', 'lightning', 'water', 'smoke', 'scifi', 'particles'];
  for (const cat of expectedCats) {
    const matches = filterPresets({ category: cat });
    assert.ok(matches.length >= 10, `Category ${cat} should have at least 10 presets, got ${matches.length}`);
  }
  assert.equal(PRESET_CATEGORIES.length, 8); // All + 7 categories
});

test('Zero banned creature, magic, occult, or music terms in curated catalog', () => {
  for (const p of CURATED_PRESETS) {
    const blob = `${p.title} ${p.description} ${p.tags.join(' ')} ${p.category} ${p.element}`;
    assert.ok(!BANNED_CONTENT_RE.test(blob), `Banned term in preset #${p.id}: ${blob}`);
  }
});

test('Zero excluded Eteru modules or audio files exist in shipped project', () => {
  const forbiddenPaths = [
    'src/engine/eteru/packs/current/gliders.js',
    'src/engine/eteru/effects/classic/wings.js',
    'src/engine/eteru/effects/classic/sigils.js',
    'src/engine/eteru/effects/classic/magic.js',
    'src/engine/eteru/packs/celestia',
    'src/engine/eteru/packs/grimoire',
    'src/engine/eteru/packs/curse',
    'src/engine/eteru/packs/ritual',
    'src/engine/eteru/packs/mythos',
    'src/engine/eteru/packs/umbra',
    'src/engine/eteru/packs/spirit',
    'src/engine/eteru/packs/vault',
  ];
  for (const rel of forbiddenPaths) {
    assert.ok(!fs.existsSync(path.join(ROOT, rel)), `Forbidden path still present: ${rel}`);
  }

  // Ensure zero audio/music assets in public/
  const walk = (dir) => {
    const out = [];
    for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, ent.name);
      if (ent.isDirectory()) out.push(...walk(full));
      else out.push(full);
    }
    return out;
  };
  const publicFiles = walk(path.join(ROOT, 'public'));
  for (const f of publicFiles) {
    const name = path.basename(f).toLowerCase();
    assert.ok(!/\.(mp3|wav|ogg|m4a|flac)$/.test(name), `Audio file must not be bundled: ${name}`);
    assert.ok(!name.includes('_audio.'), `Audio splash variant must not be bundled: ${name}`);
  }
});

test('Mandatory Apache-2.0 LICENSE, NOTICE, and THIRD_PARTY attribution exist', () => {
  assert.ok(fs.existsSync(path.join(ROOT, 'LICENSE')));
  assert.ok(fs.existsSync(path.join(ROOT, 'NOTICE')));
  assert.ok(fs.existsSync(path.join(ROOT, 'THIRD_PARTY.md')));
  const notice = fs.readFileSync(path.join(ROOT, 'NOTICE'), 'utf8');
  assert.match(notice, /Eteru-ThreeJS-VFX/);
  assert.match(notice, /SunneV/);
  assert.match(notice, /Apache License/);
});

test('All 96 curated presets instantiate cleanly in Three.js createVFX without errors', () => {
  for (const preset of CURATED_PRESETS) {
    const cfg = buildEffectConfig(preset, { speed: 1.1, scale: 1, intensity: 1, tintHex: '#00E5FF', tintStrength: 0.5 }, 'medium');
    const fx = createVFX(cfg);
    assert.ok(fx && fx.group, `createVFX failed for preset #${preset.id} (${preset.title})`);
    fx.update(0.5);
    fx.dispose();
  }
});
