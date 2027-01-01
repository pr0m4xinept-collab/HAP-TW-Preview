# A.113 RC14 MVR Unified Preview
Public preview only. Login is not enabled. The original Main and A107 are untouched.

This candidate replaces the previous Preview artifacts with the generated RC14 Unified Suite/MVR build. Existing maps, markings, settings, saved profiles, projects and recordings remain client-side and are not migrated or deleted by the release.

FIX22: village hover now renders all available village, player and tribe intelligence rows instead of the former four-line compact summary. The hover card is bounded and scrollable when the viewport requires it, resets its scroll position when the selected village changes, and keeps the existing details drawer for actions and complete history.
FIX21: the map separates navigation, search/filter, advanced-tools and data-status zones with semantic labels and theme-aware contrast. Primary map actions stay in a predictable horizontal strip on narrow/touch layouts; canvas, marker colours, diplomacy semantics, drawings and storage handlers are unchanged.
FIX20: village hover is a compact glance card and a deliberate click opens the existing details drawer on desktop/mobile. Full evidence, provenance, source dates, manual records, marking controls and game links remain in the drawer; unsupported facts are omitted rather than guessed.
FIX19: the map shows signed point growth and points/day only for compatible official snapshots; repeated unchanged readings are labeled as no observed growth, never as offline status. Attack/login times remain unavailable unless a verified report is imported.
FIX18: concise village intelligence, source publication age versus collection time, validated local point changes, actual player military totals only and no speculative login/attack placeholders.
FIX17: independent video overlay and two audio tracks, timed subtitles and SRT, customized title backgrounds and fonts, frozen-frame transitions, EQ and compressor for export, project v3 compatibility, long-recording checkpoint health and optional wake lock.
FIX16: responsive Studio workspace, timeline zoom and clip names, batch colors and volume, copy/paste image adjustments, output frame stepping and opt-in local draft recovery with conflict protection.
FIX15: compact searchable module navigator on PC/mobile, clearer editor sections, accurate quality profile, retained previous export warning, stable draggable timeline and map/report theme sync caching.
FIX14: non-destructive titles, color, framing, fades, sequence scrubbing and drag reorder, lightweight preview, output presets and codec pacing.
FIX13: editor accepts browser-recorded WebM when duration can be established, sequence preview, recorded file reader shortcut, foreground export protection, mobile village selection, drawing pointer isolation.
FIX12: dense-map hit testing, cached stable controls, reduced inactive overlay work, contrast calculation optimisation, unsaved editor project warning, explicit backup confirmation, import failure feedback.
FIX11: mobile navigation, touch village actions, full app mobile layout, MVR capability detection and import/voice fallback, portrait editor and portable projects.
FIX10: responsive mobile map, touch pan and pinch, independent window and minimap preferences.
FIX9: 1440p and 2000p editor output, actual encoded dimensions verified, plus FIX8 player-ID tribe affiliation comparisons; local portable MVR project with integrity validation and original media.
FIX23: clicking a village now pins the selection and opens the existing details drawer; the hover card is cleared so it no longer asks the user to click a disappearing tooltip. Hover remains a read-only preview. The preview also surfaces observed change intervals, risk assessments and recorded military events when those verified inputs exist; unsupported facts remain omitted.
FIX24: map villages now use one consistent local vector asset family with progressive zoom detail. The overview keeps compact, legible markers; closer views reveal a richer medieval village composition (roads, houses, keep, fields, trees and walls) while relation, risk and selection outlines remain data-driven. Artwork is deterministic, cached and has no external image dependency.
FIX25: relation colours are now drawn as transparent exterior rings, preserving the village artwork underneath. The own tribe uses dark blue, allied tribes light blue, enemies soft red and watched/neutral tribes distinct muted colours. The ring is below selection and risk marks and does not replace the real village data.

Physical capture still requires device validation; public Preview is not private. Tampermonkey.txt remains the original FIX6 backup. No game login, command sending, scraping or unverified online/attack inference is enabled.
