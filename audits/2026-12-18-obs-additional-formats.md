# Additional OBS overlay formats

Added XP ribbon, Sprites only, Vertical sidebar and Level-up popup to the existing OBS Overlay generator. Character card, Compact card and Gameplay frame remain available; Character card and Standard (100%) remain the defaults. All formats use the existing read-only public profile, Twitch branding, equipment layers and automatically animated pet renderer.

Standard dimensions are 420 × 70 for Ribbon, 200 × 144 for Sprites, 220 × 310 for Sidebar and 380 × 132 for Popup. Size and corner selection use the existing OBS scene anchors. Sprites have a transparent background and an optional player/pet nameplate; its selection is retained in the copied URL. Setup help adapts to the selected format. Equipment panels remain available on Character card and Gameplay frame.

The first public profile establishes the popup baseline. Only newer profiles of the same player can trigger alerts; the display watches all 16 skills. A multi-level jump is one alert with its original and new levels, and gains in multiple skills queue in game skill order. Each alert lasts eight seconds. Cached, older, failed, unchanged or lower-XP responses cannot replay a level gain. After the final alert, the source returns to an empty transparent root and disposes both animation loops.

The generator offers an explicitly labelled DEMO event for popup previews. Only an embedded preview marked `preview=1` accepts the same-origin parent message. Copied OBS links exclude this parameter; standalone sources cannot accept demo messages. Demo events do not modify profile XP or the real alert baseline. Popup timing follows the 30-second public-profile polling interval and can lag the game.

Validation:

- Built 987 pages; metadata, canonical URLs, internal links and SEO checks passed.
- OBS tests cover 168 layout/size/corner/nameplate URL combinations, default compatibility, all format renderers and removal of demo mode from copied URLs.
- The real display module was exercised with a controlled clock: no alert on startup, multiple-skill alerts queued and expired, cached/older responses ignored, and timers cleaned up on page exit.
- Browser verified all four new formats with a real public profile; player and pet canvases were running, Ribbon measured 420 × 70 and Sidebar 220 × 310 without clipped content.
- Browser verified Sprites at Large/top-right with a transparent background, no border and no nameplate. Popup was empty initially, showed the DEMO event on request, then removed its card and canvases after eight seconds. Its copied URL omitted `preview` while the setup iframe included it.
- Browser verified the existing 480 px Character card and Equipped Gear tab, 360 px Compact card, and full-width Gameplay frame with disabled size/corner controls.
- All other checks required by the deployment workflow passed, including player lookup, equipment/XP tools, maps, bazaar, leaderboards, achievements, queue/activity planning and sprite animations.

No game commands, character mutations, login requirements, new data endpoints or backend deployment were introduced.
