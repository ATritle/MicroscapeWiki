# Microscape Wiki

MzDunk’s community wiki for the Twitch-powered browser idle RPG Microscape. The site uses static HTML, CSS and JavaScript. GitHub Actions renders the `docs` sources into searchable HTML and deploys the generated `.seo-site` directory to GitHub Pages.

## Item activity requirements

Item pages include a generated **Required for** table for explicit combat gates,
activity ingredients (including exchanges and zero-XP actions), ability supplies,
pet-map prerequisites, location keys and ammunition tags. Regenerate it from a
literal extraction of the current public client:

```sh
node scripts/build-item-uses.mjs GAME_DATA_JSON CLIENT_JS SOURCE_JSON
```

The source JSON must contain the client `url` and ISO `checkedAt`. The generator
records a dated evidence file and changes only its own tables and citations.
Combat gates do not imply a particular consumption rate. Outputs and generic
`relatedItems` are not treated as requirements. After building, run
`node scripts/check-item-uses.mjs` to verify coverage and rendered links.

## Preview locally

From the repository root, install the pinned build dependencies and render the site:

```sh
pnpm install --frozen-lockfile
pnpm build
pnpm check:seo
node scripts/preview-player-lookup.mjs 8065 ../.seo-site
```

To preview Player Lookup locally with real public profiles, run
`node scripts/preview-player-lookup.mjs 8065` and open
`http://127.0.0.1:8065/#/player-lookup`. This localhost-only server uses the public
wiki API for both player suggestions and exact public-profile lookup.
The production `/player.json` Worker endpoint resolves names directly
through Twitch using the existing server-side app credentials. Neither command
publishes changes. Run `node scripts/check-player-lookup.mjs` to check profile
validation, cache isolation, skill math, sprite layers and existing feed behavior.
The original sprite and activity metadata in `docs/player-reference.json` is built
by `scripts/build-player-reference.mjs` from a captured public game build.

Name suggestions at `/player-search.json` use our own directory of public
Microscape leaderboard names, with partial matches and a bounded close-spelling
fallback. The `PLAYER_DIRECTORY` Durable Object reads the official global overall
board, all 16 global skill boards, and community overall boards. Each refresh handles at most 24 boards with
four simultaneous requests; alarms backfill the first pass every minute, then
refresh batches every five minutes (currently about 30 minutes for a full pass).
Failed boards retain their last successful names for up to seven days. Successful
exact public-profile lookups also retain only the verified public ID/name and a
timestamp for 30 days, so unranked players become searchable by partial name.
Individual search responses are not cached; the assembled directory is cached
internally and invalidated on refresh or verified-name discovery, so a previous
empty suggestion response cannot hide a newly found player.
Repeated profile polling updates that timestamp at most once every six hours;
renames update immediately. No profile contents, login tokens, inventory, or live game state are collected. The game's
500-player board limits can omit new or lower-ranked characters; an unmatched
full name still uses the exact public-profile resolver through Twitch and
Microscape. Existing name suggestions need no UI or URL changes. Tests:
`node scripts/check-player-directory.mjs` and `node scripts/check-player-lookup.mjs`.
Deploy with `wrangler deploy --config workers/wrangler.toml --keep-vars` to retain
the existing Twitch credentials and backup-feed variable. The configuration adds
the isolated SQLite Durable Object with its own migration; it does not use the
private overlay's sessions or storage. No extra Cloudflare API scope is needed.

The game's `currentWorldId` is an internal ID,
not its displayed world number. The client resolves it through
`meta.availableWorlds` on the authenticated game socket. No public directory was
found, so world information is omitted from the page until joinable world
numbers can be verified.

The public character endpoint also returns identical location, activity and HP
values for different players. Those fields are not verified live state and are
discarded by the Worker. The page labels them unavailable, including when an old
cached response still contains them. See `audits/2026-11-19-player-lookup-status.md`
for the comparison and evidence.

## OBS Overlay — BETA

The last Resources link opens `/obs-overlay/`. Streamers enter their public game
username, optionally choose a different Twitch community, and create a transparent
OBS Browser Source URL at `/overlays/obs/?player=…`. Character card, Compact card and
Gameplay frame share skill, accent and channel settings. Match the Browser Source
dimensions to the OBS scene (for example, 1920 × 1080). Cards support Standard
(default, 100%), Small (80%) and Large (125%) sizes and all four corners, saved in
the source URL. Compact keeps the animated player/pet, levels and XP display.
The full Character card has Bonuses and Equipped Gear tabs. The latter shows the game's
item icons for equipped slots, including supplies and pets; skin/hair appearance
layers are excluded. Selecting a preview tab updates the copied URL's `tab`
parameter. Profile refreshes retain that selection. Streamers can also use OBS's
Browser Source → Interact window to switch tabs. Base HP/max-hit values remain
visible on both tabs.
The viewer-panel and native Twitch Extension concepts remain unpublished.

The overlay uses the existing neutral public-profile API and the gateway's
`/stream-communities.json` snapshot (all listed channels, cached for 30 seconds).
Cloudflare Pages automatically deploys the gateway from `api-gateway` on main.
Each overlay refreshes every 30 seconds, uses original equipped sprite layers,
and keeps timestamps visible when a refresh fails. Player suggestions use the
same spelling/partial-name endpoint as Player Lookup; searchable community choices
use Leaderboards' complete ranked-community directory, including offline channels.
Channel avatars sit beside the display name at the top left. Live channels use
the existing game's channel feed; the ranked-community directory supplies display
name casing, and the existing Twitch-backed featured feed supplies MzDunk's avatar
even offline. Positive identity lookups cache in the browser for an hour, and the
last loaded avatar is retained if a later feed check fails. No additional Twitch
permissions or backend endpoints are needed. Active events remain in the footer;
generic no-active-drops messages are omitted.
The character automatically plays Player Lookup's idle/weapon/shield motion and
honors reduced motion. Animation loops survive profile refreshes and are disposed
when equipment changes or the source closes. No local server or script is
needed by a streamer. The equipped pet appears beside the character and plays its
original sprite-strip idle/special frames automatically. Gear totals and the
Equipment panel's base My Stats values refresh with the public profile: Max HP is
max(10, combat level), and max hits use the trained Strength/Ranged level plus
their matching gear bonus. Live potions, prayers and current remaining health are
excluded. Current activity, location and loot are also excluded;
Auto follows the largest positive XP change since the previous profile snapshot;
it waits for evidence on first load and labels old observations as last XP gains.
A fixed skill can still be selected. Observed XP gain resets on reload.
No account/session credentials are sent to OBS. Broadcast URLs are `noindex`.

Run `node scripts/check-obs-overlay.mjs` after the SEO build. It checks the relay,
public-data filtering, profiles with wrong names, partial feed failures, channels
outside the top three, XP boundaries, generated routes and setup navigation.

## Edit the wiki

- Edit `docs/guides.js` for guides, patch coverage and playable walkthroughs. Each guide has a permanent ID, sections, related article IDs and sources.
- Add combat tutorials in `docs/tutorials.js`. List the relevant foe, equipment and ability IDs so their reference pages link back to the tutorial.
- Edit `docs/reference.json` for catalog entries. An entry can include a summary, facts and tables. Keep existing IDs stable so saved links keep working. Add the patch date and link to the evidence when revising a beta-era value.
- Location entries use `mapImage` for the official map preview, with the image URL and its original width and height. Keep entrance requirements and dungeon chamber routes with the travel directions.
- Release pet profiles, map prices, eligible tasks, odds and sprites are stored directly in `docs/reference.json`. `docs/pets.js` retains the fallback generator for older beta catalogs.
- Pet directory tiles read `Vendor map option`, `Cost`, `Pet Map` and membership facts from those profiles. They showcase the Mork/Otis trade name and Audience Favor price, then identify the Pet Map received. The vendor map name is a trade option, not a second inventory item. No-map catches and archived beta pets retain distinct acquisition information.
- The Pets directory sorts by companion skill/type alphabetically, then pet name within each type, with archived beta companions last. This order is retained by its existing filters and pagination; general wiki search keeps its relevance ordering.
- Edit `docs/styles.css` for the visual theme. The original pixel-art village banner lives in `docs/assets`.

The November 19 launch comparison and verification are in `audits/2026-11-19-release`.
The release guide is generated by `scripts/enrich-release.mjs`; its public page is
`#/entry/release-changes`. Current factual definitions are preserved in
`docs/assets/game-data/release-2026-11-19.json`, alongside the unchanged beta evidence.
Removed beta records keep their routes and locally archived original artwork.

The release migration can be rehearsed with `node scripts/sync-release.mjs SNAPSHOT`,
followed by `node scripts/enrich-release.mjs SNAPSHOT` and
`node scripts/build-player-reference.mjs SNAPSHOT`. It expects the captured game files,
manifest, normalized beta and Acorn installation in the existing MicroscapeBuilds layout.
The migration starts from the frozen pre-release wiki commit; do not use it to overwrite
later manual changes without reviewing that baseline.

The November 18 audit and follow-up reports are also saved in `audits`. To repeat the
completeness check against a captured public build, run
`node scripts/audit-wiki.mjs --game-data path/to/snapshot/game-data.json --out audits/DATE --check-links`.
Run `node scripts/check-audit-updates.mjs SNAPSHOT` to verify every current item bonus
and requirement, foe stats and loot, all pet tasks and map prices, preserved routes,
recipe changes, source paths and current artwork. The preserved factual beta
definitions in `docs/assets/game-data/beta-2026-11-18.json` keep source citations
working after the game's generated bundle filenames disappear.

GitHub Pages uses **GitHub Actions** as its source. The `Build and deploy searchable wiki` workflow builds on changes to `docs`, the SEO build/check scripts or dependency files. It validates every generated page before publishing. To check a change, open the site and try an affected deep link, a search, and the relevant filters.

## Search indexing and rollback

Activity Comparison shows **Estimated damage taken/hour** for combat choices.
It estimates basic melee HP loss before healing from enemy hit chance, average
damage roll and attack speed (two-second ticks), weighted by the modeled fraction
of each fight/preparation cycle spent fighting. Between-fight delays are assumed
damage-free. Equipment abilities are now auto-detected and share Gear Comparison's
editable ability, potion and learned-ability controls. Levels initially assume 1
because public profiles omit them; potions start off in Activity Comparison.
The results show both gear-only and selected-effect incoming damage. Stoneskin
reduces a hit by 1 on a proc without changing dodge; Shield Wall needs entered
maximum HP when damage is possible. The effect model also handles supported XP,
damage and attack-timing effects. Exact first-hit timing, spells/dragon breath/
poison from enemies, healing and survival downtime are excluded. Unsupported
encounters show Not modeled. Run `node scripts/check-activity-comparison.mjs`
for mitigation, effect power, custom timing, safe spots and zero-damage cases.

The Gear and Loadout Comparison at `/gear-comparison/` reuses Player Lookup's
username suggestions and read-only profile endpoint. A loaded profile also links
to it through **Compare loadouts**. The baseline remains immutable; only a local
copy is edited. Recent profiles are reused in memory for up to one minute, and
planning pages require manual refresh so background updates cannot discard edits.
Nothing is saved to browser storage or sent back to the game.

`docs/loadout-comparison.js` filters gear by slot, checks base-level requirements,
handles two-handed weapons/shields, renders both appearances with existing game
layers, and uses the shared combat model. Gear and spells above trained levels
receive labeled hypothetical estimates using the actual current levels, with
unmet requirements listed above the result. Requirements do not raise base stats.
Invalid slot/style combinations, missing arrows/spells and boss/special encounters
remain unmodeled. Each side has independent ability levels,
learned abilities, potion assumptions and spell upgrades. `docs/loadout-effects.js`
models supported stat, damage, XP and quick-attack effects, including finite enemy
HP and overkill. Defensive effects change incoming melee damage without inventing
survival downtime. The public profile does not expose ability levels or active
buffs: equipped abilities default to level 1, prayers off, temporary buff uptime
to 0%, and learned abilities to their permanent unlock. Potions assume maintained
boosts; super-potion rounding and same-skill stacking are labeled assumptions with
manual overrides. Focus requires an entered cast interval for hourly estimates.
Unsupported stateful effects are listed beside the result. Supplies, eating,
deaths, banking and group combat are excluded; four combat XP baselines remain
unverified. Evidence and assumptions are in
`docs/assets/game-data/loadout-effects-2026-11-21.json`.
Run `node scripts/check-loadout-comparison.mjs` and
`node scripts/check-loadout-effects.mjs` (baseline equivalence and effect cases).
Rebuild `docs/loadout-reference.json` using
`node scripts/build-loadout-reference.mjs GAME_DATA_JSON` after a game-data update.

Specific pages serve original static Open Graph cards at `/assets/social/`, with
their own title, summary, facts and artwork. `scripts/social-cards.mjs` generates
1200×630 PNGs during the SEO build using Sharp. `docs/share-artwork.json` contains
deduplicated thumbnails prepared from the captured public game artwork; regenerate
it with `node scripts/prepare-share-artwork.mjs CAPTURED_ASSET_DIRECTORY [...]`.
The build needs no network access for artwork. Player lookup and comparison cards
stay generic and never embed a player's profile or username. The home page keeps
its village banner. Legacy hash fragments cannot be read by Discord; open the page
and share its normal path URL. Discord may retain an older preview in its cache.

The SEO build uses the same `docs/app.js` renderer as the browser. It preserves the existing markup, CSS, tools and visible content while generating one HTML document per entry, directory and tool. `docs/seo.js` maps old hash links to stable paths such as `/items/rubber-boots/`, updates page metadata on navigation and retains old bookmarks. A root `<base>` keeps existing asset and citation URLs working on nested pages. Home, article and directory content is available in the initial HTML without executing JavaScript.

The original XP Calculator is at `/guides/experience/`, linked from Resources and Guides. Its optional username lookup uses the existing public profile endpoint through `docs/xp-player.js`; choosing one of the 16 skills fills its exact XP and its level using the same curve as Player Lookup. Partial-name and spelling suggestions use Player Lookup’s existing public `player-search.json` endpoint. Selecting a matching name loads the profile; arrow keys and Enter select results, and Escape dismisses them. Target level, XP per action and manual entry remain available. Pending requests and suggestion timers are canceled when the name changes or the reader leaves the page. No usernames or player snapshots are saved into the static pages, page URLs or browser storage. Run `node scripts/check-xp-player.mjs` to verify profile and suggestion validation, XP thresholds, zero-XP skills, errors and cancellation signals.

The build publishes canonical URLs, unique titles and descriptions, Open Graph/Twitter metadata, WebSite/WebPage structured data, `sitemap.xml`, `robots.txt`, and a custom noindex 404 page. Search results and player lookup are excluded from the sitemap. Individual player results are marked noindex; live feeds and player data are never captured during the build. The existing attribution and artwork source links remain intact. The public Google verification tag in `docs/index.html` must remain for Search Console ownership verification.

The homepage's existing gold notice shows a labeled Last updated date. Its date,
the homepage WebPage `dateModified`, and the sitemap homepage `lastmod` share
`homepageUpdate` in `docs/seo.js`. Maintain that value when the homepage actually
changes; do not reset it for an unrelated build or substitute the game patch's
release date. Other pages do not inherit the homepage's date. No publication date
is invented. Google chooses the date and snippet it displays after recrawling.

The pre-SEO rollback branch is `seo-rollback-2026-11-20`, commit `82f9956c3f1a016d1432b08e93e7e1e8cd5d3f62`. To fully revert, restore the pre-SEO source through a new commit and change Settings → Pages → Source back to **Deploy from a branch**, **main**, **/docs**. Preserve the custom domain and HTTPS settings. Reverting does not immediately remove search-engine caches.

The public community API is `https://microscape-wiki-api.pages.dev/`, configured once in `docs/api-config.js`. Its Cloudflare Pages Function forwards only the five read-only wiki endpoints through the `LIVE_DROPS` service binding to the `microscape-live-drops` Worker. Build output is `api-gateway`; no build command or copied Twitch credentials are needed. Redeploy after configuring the production binding. The Worker fetches the game’s stream list on demand and caches each response for one minute. The wiki checks on page load, every five minutes while visible, and when readers click **Refresh**. Deploy backend changes separately from the `workers` directory; publishing the wiki does not update a manually deployed Worker.

The same Worker serves `/mzdunk.json` for Twitch status. Set `TWITCH_CLIENT_ID` as a Worker variable and `TWITCH_CLIENT_SECRET` as a Worker secret from the wiki’s dedicated Twitch app. The wiki checks Twitch every minute while visible and immediately on tab visibility, focus, page restoration, or reconnection. Concurrent Twitch checks share one request. The wiki uses Microscape’s stream list as a fallback while Twitch status is unavailable. When the last confirmed live status is too old, the sidebar keeps the channel link visible with a Checking badge until another check confirms whether she is live or offline.

If the live feed is unavailable, the tracker tries `/drops-backup.json` through the same neutral API. Configure the backend Worker's `DROPS_BACKUP_URL` variable to the raw `drops.json` URL from this repository's `live-data` branch. Keep that deployment setting server-side. The **Refresh live Microscape drops** GitHub Actions workflow can publish that fallback automatically or run manually from Actions. If both sources are unavailable or more than 40 minutes old, the tracker directs readers to Streams in Microscape.

Microscape can return a server error for an exact username without a public character profile. Player Lookup explains this and offers full-name suggestions; it does not cache failed profiles or treat every upstream failure as a missing player. Location, activity and world restrictions described above still apply.

Use the neutral repository-local commit identity `Microscape Wiki Community <wiki-community@users.noreply.github.com>` for community updates. Public browser requests and page links should use the community API and community channels rather than personal hosting identifiers.

## Interactive Locations map

The `/locations/` directory starts with the original game world map. Scroll-wheel
zoom stays anchored to the cursor, dragging pans, and pins open existing location
pages. Zoom buttons, arrow keys, +/- and Home provide keyboard controls. The search
indexes activity outputs, shop stock, NPCs, skills and enemy drops rather than
ingredients merely consumed at a location. Pet/Pets selects the Mork/Otis map hub.
Exact enemy names select their combat locations. Food searches omit cooking and
food-preparation recipes; search Cooking for fire/cooking-table locations instead.
Gathering, raw-item drops, shop stock and cooking-pet sources remain searchable.
One matching location is centered, while multiple matches preserve the map view.
Interior chambers highlight their entrance and keep their own result-page links.
The full location directory remains below the map.

Rebuild the search and pin data with
`node scripts/build-world-map-data.mjs GAME_DATA_JSON CLIENT_JS` and run
`node scripts/check-world-map.mjs`. The source hash and original artwork URL are
recorded in `docs/world-map-data.js`; asset credits are in `docs/assets/maps`.

## Sprite hover previews

Full sprites on Foes, Pets and Player Lookup preview the game's idle and combat
motions on hover or keyboard focus. `docs/sprite-animation.js` uses the original
pet frame sequences and the public client's animation timings and transforms;
Player Lookup applies those transforms to the player's existing equipment layers.
Previews stop when focus or the pointer leaves, on navigation and in hidden tabs,
and respect reduced-motion preferences. The archived Dwarven Cannon stays static
because it has no animation definition in the current client.

`docs/sprite-motion-data.js` records the source URL and SHA-256. Rebuild it with
`node scripts/build-sprite-motion-data.mjs CLIENT_JS GAME_DATA_JSON ACORN_MODULE`.
The extractor reads literal definitions without executing the downloaded client.
Run `node scripts/check-sprite-animations.mjs` to check all 36 current pets, the
44 illustrated foe pages and their alternate forms, frame bounds, original motion
settings, cleanup and the repaired Corrupted Druid / Druid Warrior icon links.

## Bazaar

**History paused December 20, 2026.** Live summaries, buy/sell orders, recent
completed trades, search, sortable live-price/quantity columns and local
watchlists remain available. The page hides historical columns, charts and
history-only controls and makes no history requests. Existing collector and
chart implementations below are retained for a future resume.

The collector's cron list is empty and `MARKET_HISTORY_PAUSED="true"` is set in
`workers/market-history.wrangler.toml`. The gateway and collector share a
fail-closed policy in `api-gateway/history-policy.js`: only the explicit string
`"false"` enables history. Paused summary/chart/sparkline requests return a
200 paused response before any cache lookup, service binding or database
operation. Scheduled events already queued also perform no work. The D1
database, samples, rollups, metadata and original retention code are retained;
no retention cleanup runs while paused. New history has a gap during the pause.

To resume deliberately: set the policy variable to `"false"` on **both** the
gateway and collector, restore the original `*/15 * * * *` cron, set
`historyEnabled=true` in `docs/bazaar.js`, and deploy those three components.
Review retention before resuming: the original cleanup will remove samples
older than its configured retention windows on the first collection.

The Compendium's `#/bazaar` page combines the trading guide with a searchable,
read-only public market. `docs/bazaar.js` filters and sorts item summaries, then
loads both order books and recent trades for a selected item. Price sparklines,
deviation from the recorded 30-day average, recorded lows, and an interactive
timestamp-scaled chart supplement current orders. Watchlists store only item IDs
in the reader's browser; no account, notification subscription or trade is created.
Item names and
icons use the wiki catalog; item detail links preserve established wiki routes.
The existing `#/entry/bazaar` guide remains available and links to the market.
Edit its explanation in `docs/guides.js`. Verified client constants and source
hashes are preserved in `docs/assets/game-data/bazaar-2026-11-20.json`.

The neutral gateway's `/bazaar.json` endpoint reads the official public
`bazaar.getAllItemSummaries` procedure. Add `?item=ITEM_ID` to read
`bazaar.getItemMarketSummary` and each side of `bazaar.getItemOrders`.
Only named market fields are returned. No account cookies, private order
history, Twitch tokens or trade mutations are used. The gateway caches each
public response for 30 seconds; the page refreshes every 30 seconds while
visible and cancels its polling and pending requests when readers leave.
Errors retain a clearly labeled last successful snapshot instead of reporting
an empty market. Run `node scripts/check-bazaar.mjs` to verify this API.
The existing local preview command also serves the public Bazaar endpoint.

Public order feeds expose no buyer/seller identity. The game's `(you)` label
matches IDs against the authenticated player's private My Orders list; it is
not a public username lookup. The source trace and anonymous endpoint results
are recorded in `audits/2026-11-22-own-market-history.md`.

Market column headings are buttons: click to sort and click again to reverse.
Sorting applies to all matching items before pagination, with missing values last.
Recent prices sorts by net percentage change across recorded samples and loads
history for all matching items in batches of 30. Prices, averages, lows, and each
quantity can also be sorted; the dropdown stays synchronized. Sorting survives
market refreshes and filters, and keyboard focus remains on the selected heading.

`/bazaar-history.json` uses our private `microscape-market-history` Worker through
the Pages `MARKET_HISTORY` service binding. The collector in
`workers/market-history.mjs` polls only the official public
`bazaar.getAllItemSummaries` endpoint on `*/15 * * * *` (UTC). The dedicated D1
`MARKET_DB` stores per-item asking/bidding prices and total quantities, with no
player, account or cookie data. The SQLite schema initializes automatically.
No other wiki supplies or backfills our history. A first read can bootstrap the
empty database once; after that only cron advances collection. `lastScheduledAt`
and `lastPoll` report real scheduled activity and successful collection separately.
Duplicate events in one 15-minute bucket do not double-count samples or averages.

Raw samples retain 14 days. Daily rollups retain 400 days; lifetime lows and the
collection start date persist beyond that. Averages are weighted by observed
sample counts, not traded volume; 7/30-day summaries use UTC calendar days. The
24-hour low uses the precise trailing time window. Failed upstream reads leave
stored history intact, and a delay beyond three sampling intervals is flagged.
Cleanup runs daily. The schema uses primary-key-only WITHOUT ROWID tables to
limit indexed writes. Summaries are materialized once per collection, so visitors
read a small stored result instead of rescanning 24-hour/30-day windows. Lows and
averages are as of the last successful sample. Late events cannot regress metadata.
Check D1 usage as market coverage/traffic grows; no paid plan
is enabled by this setup. Future CLI deploys must use
`wrangler deploy --config workers/market-history.wrangler.toml` so the cron, private
endpoint setting and D1 binding are preserved.

The history API provides summaries, `?item=ITEM_ID&range=7d` charts, and
`?ids=A,B` sparklines for at most 30 IDs. 24h/7d charts show sampled asking prices;
1m/3m/6m/12m/all show daily averages. It caches for five minutes under a new cache
namespace, never reusing old third-party history. Missing data is not zero and
historical prices never become current orders. Run
`node scripts/check-own-market-history.mjs` for actual SQLite collection,
idempotency, failure, exact window and retention tests, and
`node scripts/check-market-trends.mjs` for service binding/cache/UI math checks.
Cloudflare Pages automatically deploys `api-gateway` from main; the separate
collector Worker is deployed with its own configuration. LIVE_DROPS is unchanged.

The shared visual walkthrough in `docs/bazaar-walkthrough.js` appears on both the
market page and the existing guide. Its seven original in-game screenshots are
in `docs/assets/bazaar`, with capture notes there. Keep captions and example
arithmetic consistent with those static images; market prices and times change.

Run `./scripts/register-drops-backup.ps1` in PowerShell 7 to register the optional **Microscape Wiki Live Drops Backup** task. Pass `-Replace` to update the existing task. It runs every 15 minutes while its user is signed in and the PC is awake, and publishes to `live-data` using the existing GitHub sign-in when the snapshot is at least 10 minutes old. Check `last-run.log` in the task’s state directory for the latest result. To stop the backup, disable the named task in Task Scheduler.

## Leaderboards and player ranks

`/leaderboards/` appears under Explore. `docs/leaderboards.js` provides a
searchable selector for the game's ranked Twitch community directory, global or
community scope, total-level ranking, and all 16 skills in game order. Each
player links to Player Lookup. The profile adds an independent Overall rank
request; ranking errors do not hide the profile, equipment or skills. Its rank
link opens the leaderboard with that player selected and highlighted.
The selected row is centered and focused once after it loads. Every cell in the
row is highlighted; routine ranking refreshes do not repeat the scroll.

The neutral API gateway reads the official public `communities-with-highscores`, `leaderboard`
and `user-ranks` procedures through `api-gateway/leaderboards.js`. Public routes
are `/communities.json`, `/leaderboard.json?community=all&skill=all`, and
`/player-ranks.json?id=TWITCH_ID`. An optional `player=TWITCH_ID` on the board
asks the game to include that player's row. The game requires a user context;
the anonymous board uses the verified neutral value `0`, never an owner's ID.
The game normally returns the leading 200 rows, adding the selected player
when available; rank gaps and missing player ranks are preserved. Overall is
the game's total-skill-level ranking, not a locally calculated XP ordering.

Community lists cache for five minutes in a namespace separate from the former
unfiltered directory; boards and ranks cache for one minute. Communities without
ranking entries are excluded using the game's own high-score directory, except
owner-requested entries in `api-gateway/requested-communities.js`. These verified
identities remain selectable and appear in community comparisons even when the
game returns no public board. Their missing player counts, levels and comparison
ranks remain unavailable; empty boards do not establish zero membership. The
current requested entries are Placid4U and LordGloom. Entries are merged by ID to
avoid duplicates if the official directory later includes them. Old links to
other excluded communities fall back to the global board. Manual Refresh
also reloads the ranked-community choices.
Filters and player context use separate cache keys. Queries are allowlisted,
public fields are normalized, and failures are not cached as empty data. No
cookies, credentials, sockets or character actions are used. The page polls
every minute while visible and cancels pending work when navigating away.
`node scripts/check-leaderboards.mjs` verifies these rules. The local preview
serves these same endpoints using only public game reads.

The leaderboard also has a **Community rankings** view. Rank uses average
total level per ranked player: combined total levels divided by included players.
Selecting a skill uses average skill level instead. Higher unrounded averages
rank first and equal averages share a rank, even with different community sizes.
The table shows the average to two decimal places, included player count,
combined levels and 100-player cap. Failed community checks are
excluded and make the comparison explicitly provisional. Search filters the
display without renumbering ranks; each community links to its player board.

Community table headings sort average level, combined levels, player count,
community name or rank; a second click reverses direction. Average descending is
the default. Sorting survives searches, refreshes, skill changes and shared
`sort`/`order` URL parameters. The Rank column keeps its average-based ranking.

The player table's **Community** column matches players against those same
official lists, which represent home communities under the October 6 game
rules. Missing matches use targeted rank checks as described below; a public
allegiance alone is never treated as proof of a home.
`docs/community-rankings.js` reads at most four lists concurrently and retains
successful lists for five minutes in memory (at most 260 lists). No user data
is persisted and no authenticated game connections are queried.
Page navigation and skill changes cancel remaining requests. The existing
leaderboard check includes aggregation, cache, failure and UI regressions.

<!-- home-achievements-20261216 -->

## Tome achievements and missing home communities

The Compendium's `/achievements/` category lists all 196 Tome of Knowledge
definitions: 184 regular achievements and 12 feats. Readers can search, filter by
Tome group or feat type, and open an individual page for requirements, item
rewards and related links. Feats do not count toward the game's regular completion
percentage. Only four definitions list individual item rewards. No player
completion data is inferred. The literal client definitions and source hash are
preserved in `docs/assets/game-data/achievements-2026-12-16.json`; regenerate the
catalog with `node scripts/build-achievements.mjs` and verify it with
`node scripts/check-achievements.mjs`.

The Achievements directory now uses the original Tome book artwork and game fonts.
Categories expand on the right page; selecting an achievement fills the left page
with its requirements, rewards, how-to details, sources and linked entries. Search
filters across all 196 entries, including feats. The `category`, `achievement` and
`q` query parameters retain book selections in shareable links. The complete wiki
articles remain available at their existing URLs. Assets and original client/CSS
source hashes are documented in `docs/assets/tome/README.md`. Run
`node scripts/check-achievements-book.mjs` to verify the book interactions.

Missing global leaderboard homes use `/player-home-community.json?id=PLAYER_ID`
after the ranked-community lists finish. `api-gateway/player-home.js` checks up to
24 public allegiance candidates, accepting a home only when the game's targeted
`user-ranks` returns a positive overall rank. An allegiance alone is not proof.
Small homes link to Twitch because their public boards can be empty; they are not
added to the ranked-community selector or community comparisons unless explicitly
included in the requested-community list described above. Unconfirmed homes
say “Not returned.” The browser requests at most two players at once, reuses
five-minute results and cancels pending work on navigation. Only confirmed home
fields are returned, never the raw profile or candidate list. The leaderboard
check includes these fallback regressions.

<!-- end-home-achievements-20261216 -->

<!-- patch-20261217 -->

## December 17 patch refresh

The homepage and Release notes guide summarize the December 17 update. The
Activity Queue guide covers skipping an unusable first step and the inactive
indicator. Bazaar guides distinguish the game's last 200 personal trades from
the wiki's own public price history. Audience Favor entries explain the
retroactive streamer festival correction. Leaderboard help now states the
verified 500-player global limit, 100-player community limit and nonzero-XP rule;
level-1 players are retained because they may have earned XP.

Seven renamed game images are preserved in `docs/assets/patch-2026-12-17` and
referenced by compendium pages, Tome icons, item icons and the activity, queue and
player catalogs. The image source URLs and hashes, client hashes and unchanged
definition counts are recorded in `docs/assets/game-data/patch-2026-12-17.json`.
Historical game snapshots remain intact. Run `node scripts/check-december-patch.mjs`
to validate the repaired assets and guide coverage.

<!-- end-patch-20261217 -->

## Site analytics

`docs/analytics.js` connects the separate Microscape Wiki GA4 property using the
public Measurement ID `G-90EN0H2GM4`. It loads Google's tag once on the production
domains and records one page view per canonical route after rendering. Automatic
history page views are disabled in the web stream to prevent double counting;
site-search and form-interaction measurement are also disabled. Scroll, outbound
click, video and file-download enhanced measurements remain enabled.

Page-view locations exclude query strings/fragments; initial referrers retain
only their origin and subsequent referrers use the preceding canonical route.
No player/profile payloads or user IDs are passed to Analytics. Google signals
and advertising personalization are off. Prerendering, localhost previews, DNT
and GPC produce no tag or events. `node scripts/check-analytics.mjs` verifies
route counting, navigation, redaction and these guards. The About page discloses
analytics. Removing the import/call in `docs/app.js` disables this integration.

## Activity Planner

The Activity Planner guide (`/guides/activity-planner/`) contains the original
browser-only material and XP/time planner for up to 20 steps.
It selects activities by skill and item, supports action/kill, level, inventory
and indefinite targets, and carries guaranteed materials and XP forward in order.
Base skilling estimates exclude Double Ups, active abilities, potions, travel and
resource waits. Combat reuses the existing comparison model and its XP-rate
limitations. Unmodeled or indefinite steps produce partial totals rather than a
false full-plan estimate.

Good Magic includes Low/High Alchemy with a selected conversion item. The planner
consumes that item plus runes and calculates the client's gross coin proceeds
(base value plus the larger of 10% floored/1 coin for Low, or 50% floored/2 coins
for High). Saves, share links and item-count goals retain the chosen item. It also
includes Enchant Amulet 5 with a manual restart note, and Dark Ritual with its
Death's Bargain requirement, Evil Magic XP and no guaranteed random shard output.
Planning is wiki-only; no actions are sent to the game.

The November 27 all-skill audit added 93 more definitions: five advanced XP
recipes and 88 zero-XP actions. The planner now includes all 546 active activities
in the checked client, across 16 skills. The catalog builder reads each skill's
full definitions and records independent expected counts for coverage checks.
Zero-XP tasks and secondary skill XP are explicit on activity tiles and editors.
Random rewards are shown with their chances but excluded from guaranteed products
and item-count goals. Single-action recipes and exchanges default to one action,
with restart and unlock/ownership-limit notes. Boat travel uses one trip per step;
return journeys are separate and general movement between steps is not modeled.

Activity Planner defaults to **Training activities**, meaning XP in the selected
skill (or combat). **Other activities** contains utility tasks, trades, travel and
cross-skill XP actions; **All activities** shows the full catalog. Piety training
therefore shows its three bone-burying activities, with the 63 non-training
entries still available separately. Editing a saved non-training step selects
the matching view without changing the saved plan.

Working drafts and up to 30 named plans stay in local storage. Shared plans use
validated, versioned data in a URL fragment, including starting XP, base gear and
inventory counts; the lookup username is not copied. Players enter all steps
manually in-game. The planner never connects to the game's signed-in socket or
sends character-control commands. Its existing storage keys remain unchanged.

`node scripts/check-queue-planner.mjs` checks material chains, sequential targets,
combat, invalid imports, sharing and the step limit. Refresh the committed data
with `node scripts/build-queue-catalog.mjs PATH_TO_EXTRACTED_GAME_DATA_JSON` after
updating the main activity catalog.

The BETA-Activity Queue was retired December 18, 2026. Its old URL redirects to
Activity Planner; the separate custom-loadout queue builder is no longer shipped.

## Future additions

- **Optional Twitch sign-in — deferred at the community owner's request (November 22, 2026).** Revisit alongside saved player usernames, saved gear/ability/potion loadouts, and Bazaar watchlists that sync between devices. Keep wiki browsing and the existing public lookup/comparison tools available without signing in. No login implementation or new access permissions are authorized by this backlog entry.
- **Verified current player activity — awaiting a reliable game data source.** The lookup can format combat, skilling and travel activities, but the public character profile still returns identical example state across different players. Revisit when an official public live-status endpoint or documented, player-authorized integration is available. Twitch sign-in alone does not supply Microscape's live game state.

## Credits

Microscape is created by [K3nt0456](https://microscape.cc/credits/). Game systems in the guides are sourced from the [official patch notes](https://microscape.cc/patch-notes/) and the [Miraheze Microscape Wiki](https://microscape.miraheze.org/wiki/Main_Page). The reference catalog adapts Miraheze tables, indexes and article facts with source revisions and contributor history linked on each reference page. That adapted material is available under [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/).
