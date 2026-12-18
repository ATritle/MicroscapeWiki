# Pet descriptions

Added original in-game descriptions immediately below each pet's name in an
italic paragraph. All 36 current companions are covered. The archived Dwarven
Cannon page uses its description from the saved pre-1.0 client and retains its
existing historical availability notices.

The current public `/play/` page still loads `index-CRQP536T.js`. The newly fetched
bundle's SHA-256 matches the December 17 capture:
`94e3e4135763037a8bcba110be913b4c04e40acb0f37d662f536c816262c20ad`.
Descriptions were extracted statically from item definitions with `slot: pet`;
the client was not executed. Every current description is a literal string.
The archived source SHA-256 is
`0d137962bcd42a8f4c36bfe24ae6329afa8a050559a18b8fd38439eee08aac78`.

The evidence file `docs/assets/game-data/pet-descriptions-2026-12-18.json` records
the exact text, game ID and current/archive provenance for all 37 entries. Each
pet page links to this evidence in Sources. Existing verification dates remain
associated with their original stats checks.

Validation:

- Matched all 37 pet pages by game ID; no missing description or invented text.
- Beatrix's text exactly matches the user's in-game example.
- Verified every generated pet page has the exact description in an `em` element
  immediately after the `h1` heading.
- Compared reference objects with HEAD: other entry data is unchanged.
- Browser verified Beatrix's visible paragraph has computed `font-style: italic`.
- All 987 generated-page SEO, internal-link, image and source-link checks pass.
