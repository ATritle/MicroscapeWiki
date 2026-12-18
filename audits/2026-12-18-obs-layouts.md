# OBS card layout, size and position

Added a Compact card layout and URL-backed card size/corner controls to OBS Overlay setup. Character card remains the default layout; Standard (100%) is the default size. Existing links without presentation parameters retain Standard, bottom-left placement. Small uses 80%, Large 125%. All four corners anchor the scaled card within the Browser Source.

Compact shows the animated player and equipped pet, combat/total levels, selected or automatically observed skill XP, and community status. Equipment panels remain on Character card and Gameplay frame. In the browser, the Standard compact card measured 360 × 135.6 px versus 480 × 293.4 px for the full Bonuses card. Both sprite animation loops were running. No game state or public-data collection changed.

Setup previews a full 1920 × 1080 scene at the available panel width. The setup instructions explain matching Browser Source dimensions to the OBS scene so corner placement corresponds to the preview. Gameplay frame disables card-specific controls because it uses the full source width.

Validation:

- Generated all 987 pages; SEO/link checks passed.
- OBS checks passed, including presentation defaults, invalid-value fallbacks, and round-trip URLs for all 36 layout/size/corner combinations with the selected gear tab retained.
- Browser verified Standard default, Compact layout, ready/copy link state, and copied URL parameters.
- Browser verified Compact/Large/top-right at 450 px wide with 20/22 px corner margins; full-card/Small/bottom-left at 384 px wide.
- Browser verified Gameplay frame disables size/corner fields and switching back restores the controls.
- Private Twitch preview uses the same local overlay source to compare Compact and full card with Standard selected initially.
