# ChromaFX — VFX Green Screen: 3D Overlay

A clean, mobile-first 3D VFX studio for Android by **F7 Developer**, allowing mobile video editors to customize and export real-time WebGL 2 3D visual effects over pure **Green Screen (`#00FF00`)**, **Blue Screen (`#0000FF`)**, **Pure Black (`#000000`)**, or **Transparent Alpha PNG / 4×4 Sprite Sheets** directly to their device gallery.

## Google Play Store Metadata
- **App Brand / Splash 1:** `ChromaFX`
- **Google Play Title (28/30 chars):** `VFX Green Screen: 3D Overlay`
- **Short Description (77/80 chars):** `Create & export 3D Green Screen VFX overlays for your video edits in seconds!`
- **Package ID:** `com.f7developer.chromafx`

## Key Features
- **96 Hand-Curated Clean 3D VFX Presets** across **Fire, Explosions, Lightning, Water, Smoke, Sci-Fi, and Particles** (100% inanimate natural, industrial, & sci-fi effects — zero creatures, zero magic/occult themes, zero musical instruments).
- **Pixel-Pure Chroma Key Compositing:** Post-bloom alpha compositing guarantees exact `#00FF00` Green Screen, `#0000FF` Blue Screen, and `#000000` Pure Black with zero vignette or green halo artifacts.
- **Mobile-First 1-Screen Studio:** `9:16`, `16:9`, and `1:1` aspect ratio framing, smooth 1-finger orbit & pinch-zoom, Color Tint, Speed, Scale, Intensity, and Camera Angle sliders, plus `Low / Medium / High` mobile GPU quality presets.
- **Direct Export & Share:** Save MP4/WebM video clips, transparent/chroma PNG frames, or 4×4 sprite sheets to device storage with 1-tap native Android sharing.
- **Standar F7 Developer:** Dual sequential splash screens (ChromaFX → F7 Developer silent brand ident), Light Mode default + Dark Mode toggle, 3-step onboarding, Achievements, Daily Rewards, Offline Studio Credits, policy-compliant AdMob (SafeArea Banner, fair-cooldown post-export Interstitial, opt-in Rewarded Ads), and Remove Ads IAP (`remove_ads_499`, USD 4.99) with Restore Purchases.

## Development & Android Build
```bash
npm install
npm test
npm run dev          # Local web preview
npm run build        # Production web bundle (dist/)
npm run cap:sync     # Sync web assets into Capacitor Android
npm run android:apk  # Build Android release APK
npm run android:aab  # Build Google Play release AAB
```

## License & Upstream Attribution
Licensed under the **Apache License, Version 2.0**. See [LICENSE](./LICENSE), [NOTICE](./NOTICE), and [THIRD_PARTY.md](./THIRD_PARTY.md).

Derived from curated procedural WebGL 2 renderers in [SunneV/Eteru-ThreeJS-VFX](https://github.com/SunneV/Eteru-ThreeJS-VFX) (Apache-2.0) and Three.js (MIT).
