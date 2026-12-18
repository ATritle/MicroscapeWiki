# OBS Equipment-panel values and equipped pets

Checked the public play page on December 18, 2026. It still loads
`index-CRQP536T.js`, matching the saved December 17 client in
`MicroscapeBuilds/patch-review-2026-12-17/client.js`.

Client SHA-256: `94e3e4135763037a8bcba110be913b4c04e40acb0f37d662f536c816262c20ad`.

The `CalculatedStats` component derives its HP display from the larger of 10 or
trained combat level (`kf`, whose skill inputs use trained XP via `Ef`). It does
not read the player's current resource HP. This can be reproduced from public
skill XP and is labeled **Max HP** on the overlay to distinguish it from remaining
health. Public resource/live-activity placeholders remain discarded.

Base melee max hit (`BB`) is one plus the floor of (trained Strength plus gear
Strength) divided by six. Ranged (`VB`) uses trained Ranged and gear Ranged with
the same formula. The overlay preserves these Equipment-panel formulas rather
than adding guessed potion/prayer boosts. The client displays those boosts as
separate additions; their active values are not public.

`EquipmentBonuses` (`JG`) sums item bonuses through `Qf`/`Zf`. Attack cooldown
defaults to four two-second ticks if no equipped item specifies it. Auto-eat
threshold is 35 plus its gear bonus, capped at 90. Nonzero gear bonuses, default
cooldown and the resulting auto-eat threshold are shown in the overlay.

Every current equipable pet in player-reference.json has a corresponding pet
sprite/motion profile (36). The overlay uses the same `spriteMotion`/`petPose`
definitions as the wiki, including pet frame duration, special sequences, flips,
and independent horizontal/vertical idle scale. Pet selection follows the public
equipment.pet value. Replacing or unequipping a pet disposes its animation.

Checks cover starting/high-level HP and max hits, gear penalties, cooldown units,
auto-eat cap, missing item data, actual pet-strip frame changes, finite animation
transforms, reduced motion and animation cleanup. No signed-in game session or
character actions were used.
