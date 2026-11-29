# Surface brief: 404 page (src/pages/NotFound.js)

Mode: Experience, with an Operate floor. A lost visitor must know at a glance that the page doesn't exist and how to get back. Then the page plays.

World: the established olive & butter system (DESIGN.md). No new tokens.

Request (Vincenzo, 2026-11-28): "A slot machine on the 404 page." Agreed shape:
- three reels of elder faces
- a lever to pull
- three of a kind gets "Jackpot. The page still doesn't exist"
- links home

It replaces the console greeting easter egg, which is removed.

## Direction contract

- **THESIS:** Even the dead end is a working toy. The Council's elders run a slot machine where a missing page would be.
- **OWN-WORLD:**
  - The olive band holds the message.
  - A butter cabinet holds the machine.
  - An olive-950 bezel frames three cream reels, each showing an elder's monogram badge and name. These monograms are the elders' faces across the site.
  - Tomato appears only on the actions (Back to home, Pull, the lever knob) and on the win: the payline lights tomato on a jackpot.
  - Geist for all type, with Geist Mono only for data (the missing path, the pull count).
- **STORY:**
  1. You land, read "This page doesn't exist." and the path that failed.
  2. You can go home, or visit the Council, in one click.
  3. Or you pull the lever (the button or the drawn lever). The reels spin and stop left to right.
  4. The middle elder comments in character, or a pair gets "So close", or three of a kind gets the jackpot line, the tomato payline and the site's poker-chip rain.
- **FIRST VIEWPORT:**
  - Desktop: the message and actions sit left, the machine right, all inside the olive band.
  - Phone: heading, lede, actions, then the machine, with its reels and Pull button inside the first screen.
- **FORM:** `seed: none (pinned)`. The world is fixed by DESIGN.md and the experience is pinned by Vincenzo's approved idea: "Any bad URL lands on three reels of elder faces with a lever to pull. Three of a kind gets 'Jackpot. The page still doesn't exist,' with links home." The page uses the home hero's grammar (intro left, butter card right), with the card rebuilt as a cabinet.
  - Signature interaction: the reel spin, which decelerates on `--ease-out` with motion blur that clears as each reel lands, plus the lever swing.
  - The machine announces its own result, so a jackpot rains chips with no toast. Under reduced motion the reels land at once and no chips fall; the jackpot shows in the machine (tomato payline, ringed reels and the result line).
- **FINISH:** "Unreviewed and undocumented is unfinished." This build ends with:
  - the finish review
  - the verdict
  - DESIGN.md updated (the console greeting removed, the slot machine recorded)
  - every shipping raster carrying its provenance
