# OBS channel header branding

Moved the channel avatar into the top-left identity row beside the account's
display name, preserving capitalization. The change covers Character card,
Compact card and the Gameplay frame heading. Missing/broken images use a small
generic mark. Active favor/key events remain in the footer; generic no-event
messages are omitted. Profile update age stays visible.

Uses existing public community data for display names and live channel avatars.
The existing Twitch-backed featured feed supplies MzDunk's avatar even while
offline. No backend endpoint, credentials, access permissions or game session
changes are required. Positive identity lookups cache for one hour; a previously
loaded avatar survives a later failed refresh. A branding lookup failure does not
hide the public player card.

Validation: OBS checks cover offline featured branding, display-name casing,
rejection of mismatched identities and unsafe image URLs, broken-image fallback,
and independence of branding/profile failures. Browser verified the original
MzDunk avatar loaded beside the exact display name while offline, and confirmed
no generic no-drops message appears in Compact. Existing animation, gear, URL,
size and corner tests and all 987 rendered-page checks pass.
