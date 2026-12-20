# Overlay accents and requested community — December 19, 2026

The public OBS generator now offers 14 accent presets and a custom color picker.
The three existing accent IDs and their colors remain supported. Custom colors
are restricted to six-digit hex values and are included in the copied URL.
Decoration uses the selected color; small accent text is lightened when needed
for contrast against the dark card. Card dimensions and layout choices remain
unchanged. Recopy the link into OBS after choosing a different accent.

Microscape's public `communities` directory identifies Placid4U as Twitch ID
134594618, channel placid4u, with the published Twitch avatar. On this date it
was absent from `communities-with-highscores` and returned an empty overall
`leaderboard` for that community. The explicitly requested community is added
to the shared leaderboard/OBS directory. Its comparison row says Unranked,
has no average or numeric rank, and includes zero ranked players until the
official game returns a ranking. Other empty communities stay hidden.

Validation covers preset/custom URL round trips, invalid-color fallback,
readable dark custom accents, unchanged legacy links, requested-community
inclusion, null averages/ranks, existing rank preservation and generated pages.
Browser checks confirmed applied custom blue and custom pink borders/progress,
readable accent text, saved selection and copied URL values.
