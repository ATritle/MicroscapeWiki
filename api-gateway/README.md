# Community API gateway

Price history is paused as of December 20, 2026. `/bazaar-history.json` returns
an explicit paused response without accessing its cache, service binding or
D1 database. `history-policy.js` defaults to paused unless
`MARKET_HISTORY_PAUSED` is explicitly `"false"`. The collector's cron is removed;
its code and stored history are preserved. `/bazaar.json` live listings and
recent completed trades remain available. The history description below
documents the retained implementation for a future deliberate resume.

`/player-home-community.json?id=PLAYER_ID` is a public read-only fallback for
players missing from community leaderboards. It reads the player's public
allegiance candidates, then requires a positive `user-ranks` overall rank to
confirm a home. Up to 24 unique candidates are checked with three requests at a
time. Only the confirmed community ID, public name/channel and rank are returned;
the profile and candidate list are omitted. Missing and conflicting results remain
unresolved. Responses cache for five minutes; failures are not cached.

Cloudflare Pages advanced-mode Function. Build output: `api-gateway`.
Configure a service binding named `LIVE_DROPS` to the existing
`microscape-live-drops` Worker, then deploy. No credentials are copied here.

`/stream-communities.json` serves the OBS Overlay beta. It reads the game's public
live-community list and returns channel names, approved avatar URLs, live status,
Energy multipliers and active favor/key events for every listed channel. A shared
30-second cache preserves the original snapshot time. It accepts no filters or
mutations and uses the same wiki-origin restrictions. The overlay reads player
profiles separately through the existing `/player.json` route.

Five public read-only API paths are forwarded. `/bazaar.json` reads public
Microscape market summaries; add `?item=ITEM_ID` for both order books and recent
trades. Market responses cache for 30 seconds. It never forwards account cookies,
requests private order history, or exposes trade mutations. The GitHub backup feed
URL is configured privately as the relay Worker's `DROPS_BACKUP_URL` variable.

`/bazaar-history.json` uses the `MARKET_HISTORY` service binding to the private
`microscape-market-history` Worker. Its scheduled collector stores observations
directly from the official game in the dedicated MARKET_DB D1 database. No other
wiki's history is requested. It supports a summary, bounded charts, or up to 30
sparklines. The versioned cache key prevents old third-party cache responses from
surviving the cutover. History caches for five minutes; current official orders
remain on the existing 30-second feed. No account data is collected.
