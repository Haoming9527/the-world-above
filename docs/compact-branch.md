# Compact habitat experiment

This branch preserves an unreleased alternative WebGL client for iOS and the Lite URL. It is kept for engineering reference. The published build on main is desktop-only.

Use `npm ci`, `npm run build`, then `npm run preview`. Append `?phone=1` for the smaller client or `?full=1` to force the desktop client. The experimental version reuses the apartment, balcony, clock, audio, elevator and controls. The procedural exterior and transit scenery are streamlined. It does not offer the full set of desktop locations or rides.

The first integrated client was tested with the WebKit engine on Linux. Its peak sampled WebProcess resident set was 1036 MiB. Subsequent ASTC packets, shoreline and shadow changes are experimental. This is not hardware validation on iPhone.
