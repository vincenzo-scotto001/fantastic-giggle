---
name: Vincenzo Scotto Di Uccio
description: A personal site that behaves like a well-made product; olive opens and closes every page, butter holds the work, tomato marks the action and the winner.
colors:
  olive-950: "#262e12"
  olive-900: "#323c18"
  olive: "#3e4a1e"
  olive-700: "#55642b"
  on-olive: "#fbf3d4"
  on-olive-muted: "#d6dbb6"
  olive-hairline: "rgba(251, 243, 212, 0.2)"
  butter: "#ffde6b"
  butter-300: "#ffe995"
  butter-200: "#fff2bd"
  butter-100: "#fbecb3"
  butter-50: "#fff6d6"
  message-cream: "#fffbea"
  butter-line: "#e2c24f"
  butter-hairline: "#ecd68a"
  tomato: "#c93b22"
  tomato-700: "#a92f19"
  on-tomato: "#ffffff"
  ink: "#1d2010"
  ink-muted: "#4f4720"
  sage: "#c9d2a4"
typography:
  display:
    fontFamily: "Geist Variable, system-ui, -apple-system, Segoe UI, sans-serif"
    fontSize: "clamp(40px, 5.2vw, 62px)"
    fontWeight: 680
    lineHeight: 1.03
    letterSpacing: "-0.035em"
  headline:
    fontFamily: "Geist Variable, system-ui, -apple-system, Segoe UI, sans-serif"
    fontSize: "clamp(24px, 2.4vw, 30px)"
    fontWeight: 650
    lineHeight: 1.15
    letterSpacing: "-0.025em"
  title:
    fontFamily: "Geist Variable, system-ui, -apple-system, Segoe UI, sans-serif"
    fontSize: "24px"
    fontWeight: 650
    lineHeight: 1.2
    letterSpacing: "-0.025em"
  title-sm:
    fontFamily: "Geist Variable, system-ui, -apple-system, Segoe UI, sans-serif"
    fontSize: "17px"
    fontWeight: 650
    lineHeight: 1.3
    letterSpacing: "-0.015em"
  lede:
    fontFamily: "Geist Variable, system-ui, -apple-system, Segoe UI, sans-serif"
    fontSize: "clamp(17px, 1.5vw, 19px)"
    fontWeight: 400
    lineHeight: 1.55
  body:
    fontFamily: "Geist Variable, system-ui, -apple-system, Segoe UI, sans-serif"
    fontSize: "16px"
    fontWeight: 400
    lineHeight: 1.55
  body-sm:
    fontFamily: "Geist Variable, system-ui, -apple-system, Segoe UI, sans-serif"
    fontSize: "15px"
    fontWeight: 400
    lineHeight: 1.5
  label:
    fontFamily: "Geist Variable, system-ui, -apple-system, Segoe UI, sans-serif"
    fontSize: "15px"
    fontWeight: 600
    lineHeight: 1
    letterSpacing: "-0.005em"
  label-caps:
    fontFamily: "Geist Variable, system-ui, -apple-system, Segoe UI, sans-serif"
    fontSize: "12px"
    fontWeight: 600
    lineHeight: 1.3
    letterSpacing: "0.08em"
  data:
    fontFamily: "Geist Mono Variable, ui-monospace, SFMono-Regular, Menlo, monospace"
    fontSize: "14px"
    fontWeight: 600
    letterSpacing: "0"
    fontFeature: "tnum"
rounded:
  sm: "8px"
  button: "10px"
  md: "12px"
  card-nested: "14px"
  card: "16px"
  lg: "18px"
  portrait: "26px"
  pill: "999px"
spacing:
  xs: "4px"
  sm: "8px"
  md: "12px"
  lg: "16px"
  xl: "20px"
  2xl: "28px"
  gutter: "clamp(20px, 5vw, 72px)"
  section: "clamp(56px, 8vw, 96px)"
  container: "1240px"
components:
  button-primary:
    backgroundColor: "{colors.tomato}"
    textColor: "{colors.on-tomato}"
    typography: "{typography.label}"
    rounded: "{rounded.button}"
    padding: "0 20px"
    height: "46px"
  button-primary-hover:
    backgroundColor: "{colors.tomato-700}"
    textColor: "{colors.on-tomato}"
  button-primary-busy:
    backgroundColor: "{colors.tomato-700}"
    textColor: "{colors.on-tomato}"
  button-outline:
    backgroundColor: "transparent"
    textColor: "{colors.ink}"
    typography: "{typography.label}"
    rounded: "{rounded.button}"
    padding: "0 20px"
    height: "46px"
  button-outline-on-olive:
    backgroundColor: "transparent"
    textColor: "{colors.on-olive}"
    rounded: "{rounded.button}"
    padding: "0 20px"
    height: "46px"
  button-sm:
    rounded: "{rounded.sm}"
    padding: "0 16px"
    height: "38px"
  input-field:
    backgroundColor: "{colors.butter-200}"
    textColor: "{colors.ink}"
    typography: "{typography.body}"
    rounded: "{rounded.md}"
    padding: "12px 14px"
  chip-suggestion:
    backgroundColor: "{colors.butter-300}"
    textColor: "{colors.ink-muted}"
    rounded: "{rounded.pill}"
    padding: "7px 13px"
  chip-suggestion-hover:
    backgroundColor: "{colors.butter-50}"
    textColor: "{colors.ink}"
  tag-tech:
    backgroundColor: "{colors.butter-50}"
    textColor: "{colors.ink-muted}"
    rounded: "{rounded.pill}"
    padding: "5px 10px"
  tag-winner:
    backgroundColor: "{colors.tomato}"
    textColor: "{colors.on-tomato}"
    rounded: "{rounded.pill}"
    padding: "2px 8px"
  points-awarded:
    backgroundColor: "{colors.tomato}"
    textColor: "{colors.on-tomato}"
    rounded: "{rounded.pill}"
    padding: "7px 14px 7px 8px"
  points-awarded-hover:
    backgroundColor: "{colors.tomato-700}"
    textColor: "{colors.on-tomato}"
  points-awarded-mobile:
    rounded: "{rounded.button}"
    padding: "10px 14px 10px 10px"
    width: "100%"
  poker-chip-point:
    size: "20px"
  standings-row-landed:
    backgroundColor: "rgba(201, 59, 34, 0.09)"
    textColor: "{colors.ink}"
  landed-mark:
    textColor: "{colors.tomato-700}"
    size: "20px"
  card-feature:
    backgroundColor: "{colors.butter}"
    textColor: "{colors.ink}"
    rounded: "{rounded.lg}"
    padding: "clamp(22px, 2.4vw, 30px)"
  card-surface:
    backgroundColor: "{colors.butter-50}"
    textColor: "{colors.ink}"
    rounded: "{rounded.card}"
    padding: "22px"
  card-panel:
    backgroundColor: "{colors.butter-50}"
    textColor: "{colors.ink}"
    rounded: "{rounded.lg}"
    padding: "18px 20px"
  message-bubble:
    backgroundColor: "{colors.message-cream}"
    textColor: "{colors.ink}"
    padding: "12px 16px"
  nav-link:
    backgroundColor: "transparent"
    textColor: "{colors.on-olive-muted}"
    rounded: "{rounded.sm}"
    padding: "8px 14px"
  nav-link-active:
    backgroundColor: "rgba(251, 243, 212, 0.12)"
    textColor: "{colors.on-olive}"
  elder-avatar:
    rounded: "{rounded.md}"
    size: "38px"
  elder-avatar-sm:
    rounded: "9px"
    size: "28px"
  elder-avatar-lg:
    rounded: "16px"
    size: "52px"
  elder-avatar-xl:
    rounded: "{rounded.lg}"
    size: "64px"
  slots-cabinet:
    backgroundColor: "{colors.butter}"
    textColor: "{colors.ink}"
    rounded: "{rounded.lg}"
    padding: "clamp(20px, 2.4vw, 28px)"
  slots-bezel:
    backgroundColor: "{colors.olive-950}"
    rounded: "{rounded.card}"
    padding: "10px"
  slots-reel:
    backgroundColor: "{colors.message-cream}"
    textColor: "{colors.ink}"
    rounded: "{rounded.button}"
    height: "132px"
  destination-link:
    backgroundColor: "transparent"
    textColor: "{colors.ink}"
    padding: "22px 24px 24px"
  destination-link-hover:
    backgroundColor: "rgba(255, 222, 107, 0.35)"
    textColor: "{colors.ink}"
  tally-bar:
    backgroundColor: "{colors.olive-700}"
    rounded: "{rounded.pill}"
    height: "12px"
  tally-bar-winner:
    backgroundColor: "{colors.tomato}"
  toast:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.butter-50}"
    rounded: "{rounded.md}"
    padding: "12px 18px"
---

# Design System: Vincenzo Scotto Di Uccio

## Overview

**Creative North Star: "Olive and Butter, Played Straight"**

The familiar portfolio layout (header, hero, project grid, footer) executed at product-company polish, with colour owning whole regions instead of decorating an off-white page. A deep olive field opens every page and closes it in the footer; between them, butter grounds hold the working surfaces where visitors actually do things (CenzGPT, the Council chamber, project cards, CV rows). Tomato is the one hot colour and it means exactly two things: this is the action, or this one won.

Density is calm and generous: one container (1240px plus fluid gutters), large display type tightly tracked, soft tinted shadows that lift only the cards you are meant to use. Everything is drawn: one stroked SVG icon set, drawn medals, drawn poker chips. Personality lives in the experiments and the easter eggs (a portrait that squishes when poked and an elder who heckles you, Konami-code chip rain, a slot machine of elders on the 404 page), never in the facts or in the way of content.

Motion has one grammar, an exponential ease-out from a visible default, with a spring reserved for the easter eggs. Reduced motion collapses every animation and transition to an instant.

**Key Characteristics:**
- Olive band top and bottom of every page; butter between.
- Tomato only on primary actions and winners.
- Geist Variable everywhere; Geist Mono only for data.
- Warm hairlines tinted from their own ground, never grey.
- Soft, ink-tinted, offset-down shadows on interactive cards only.
- Drawn SVG for every icon and illustration; no emoji.
- Easter eggs are springy, accessible, and never block.

## Colors

Three tinted families and an olive-black ink; no greys anywhere, every neutral is warmed toward olive or butter.

### Primary
- **Tomato** (`tomato`): primary buttons ("Meet the Council of Elders", Ask, Convene), the winner tag, the "+1 point awarded" button, the winning tally bar, the winning answer's border, and the tomato chip and faint tomato wash (9%) on the standings row where a point lands. Also the text caret in every field, the drawn slot lever's knob (an action), and on a jackpot the slot payline markers and reel rings (a win). Hover deepens to **Tomato Paste** (`tomato-700`), which is also the solid fill of a primary button while it is working, the "+1" beside the landed chip, and the hint and error text on butter.

### Secondary
- **Olive Field** (`olive`): the opening band and footer of every page (`.on-olive` regions), active live tags, contact icon tiles. **Olive Moss** (`olive-700`) is the working olive on butter: elder name labels, CV organisations, tally bars, text buttons, the scrollbar thumb, and the moss elder avatar tone (with on-olive cream initials). `olive-900` and `olive-950` are the deep end of the ramp; `olive-950` sets text on sage, and fills the slot machine's bezel and lever housing.
- **On-Olive Cream** (`on-olive`) and **Lichen** (`on-olive-muted`): primary and secondary text on olive. `olive-hairline` divides inside olive regions.

### Tertiary
- **Butter** (`butter`): the hero feature cards (CenzGPT, the Council ask card, the verdict winner), the quip bubble, the skip link, text selection, and the focus ring on olive.
- **Butter ramp**: `butter-100` is the page ground; `butter-50` is the resting card and panel surface; `butter-200` fills inputs, the speaking-elder row and the selected roster row; `butter-300` fills suggestion chips; **Message Cream** (`message-cream`) is the innermost tier for debate bubbles, answer cards and the slot reels.
- **Sage** (`sage`): one of the elder avatar tones only. The avatar tones are olive, butter, moss, ink and sage; tomato is never an avatar tone.

### Neutral
- **Olive Ink** (`ink`): all body text on butter, the focus ring on butter, the toast background.
- **Muted Ink** (`ink-muted`): secondary text, meta lines, placeholders, loader dots.
- **Butter Line** (`butter-line`): strong hairlines: input borders, list rules on Projects and CV, table heads, round-marker rules.
- **Butter Hairline** (`butter-hairline`): soft hairlines: card borders, table rows, chamber dividers.

### Named Rules
**The Tomato Rule.** In interface chrome tomato means "act here" or "this won", nothing else. A screen with no primary action and no winner shows no tomato. Drawn illustrations (medals, poker chips) may use the full palette; the poker chip doubles as the point token, so a chip in chrome always means a point won.

**The Region Rule.** Olive owns the opening band and the footer; butter owns everything between. Do not float olive cards on butter grounds except as small tiles (contact icons, avatars, the active live tag).

**The Tinted Hairline Rule.** A hairline takes its colour from the ground it sits on: `butter-line` / `butter-hairline` on butter, `olive-hairline` on olive. Never neutral grey.

## Typography

**Display Font:** Geist Variable (with system-ui, -apple-system, Segoe UI, sans-serif)
**Body Font:** Geist Variable
**Label/Mono Font:** Geist Mono Variable (with ui-monospace, SFMono-Regular, Menlo), data only

**Character:** One confident grotesque at product weights (550, 600, 650, 680), tracked tighter as it gets bigger. Mono appears only where a number or handle should line up.

### Hierarchy
- **Display** (680, clamp 40-62px, 1.03, -0.035em): the hero H1 and every page-head H1. Balanced wrapping, max about 13ch in the hero.
- **Headline** (650, clamp 24-30px, 1.15): section titles ("Projects", CV sections); the footer title runs slightly larger (clamp 26-34px).
- **Title** (650, 24px): feature-card titles ("Ask CenzGPT"); project rows and the verdict title scale up to 28px.
- **Title Small** (650, 17px, -0.015em): panel heads (Debate chamber, Global Standings, roster summary, tally heads).
- **Lede** (400, clamp 17-19px, 1.55, max 46ch): the line under a page H1; Lichen on olive.
- **Body** (400, 16px, 1.55): running text, max 62-68ch in long answers. Body Small (15px) carries card descriptions and meta.
- **Label** (600, 15px): buttons and field labels. **Label Caps** (600, 12px, 0.04-0.08em, uppercase): round markers inside the debate log and table column heads only.
- **Data** (Geist Mono, tabular numerals): dates on the CV, tallies, vote counts, ranks, points, elapsed time, character counts, contact handles.
- **Formatted model output** (`RichText`): CenzGPT replies and the Council's messages, answers and ballot reasons render the Markdown that models write as real elements, never as HTML. **Bold** is 650 in the surrounding colour, *italic* is the face's italic, lists sit 1.3em in with olive-700 markers, a `#` heading shows as a bold line, and inline `code` is mono on a faint ink tint (the one place mono stands for code rather than data). Links are kept only for http(s) and mailto, underlined in the surrounding colour. Block spacing is 0.65em, and size, colour and line height come from wherever the text sits.

### Named Rules
**The Mono Is Data Rule.** Geist Mono is applied through the data style and only to values a visitor might compare or count. Never set prose, headings or buttons in mono.

**The Tighter-As-Larger Rule.** Headings use negative tracking that grows with size (-0.015em at 17px to -0.035em at display). Body text is untracked.

## Layout

A single centred container of 1240px plus a fluid gutter (clamp 20-72px) on each side. Sections breathe with clamp(56px, 8vw, 96px) vertical padding; page heads use clamp(40-72px) top and clamp(48-88px) bottom. Internal rhythm steps through 4, 8, 12, 16, 20 and 28px; card grids gap at 18px, council columns at 28px.

- **Home hero:** two columns (1.05fr / 1fr). The CenzGPT card offsets 140px down to align with the headline, not the portrait. Under 900px it becomes one column in story order: portrait, H1, lede, CenzGPT, then actions.
- **Project cards:** four columns, two under 1080px, one under 560px.
- **Council:** a fluid main column plus a 360px side rail (now-sitting, standings, roster). Under 1080px the rail becomes a two-up grid beneath, one-up under 680px.
- **404 page:** the home hero's grammar. Inside the olive band, two equal columns (gap clamp 40-88px, vertically centred): the message on the left (display H1 at max 12ch, a lede at max 42ch, then the actions 32px below) and the Elder Slots cabinet on the right. Under 900px it is one column, message then machine (36px gap); at 560px and below the two actions go full width. A butter "Where to next" section follows: a section headline over a four-column destination list ruled with butter-line on top and butter-hairline dividers between columns, two columns under 900px (a hairline between rows) and one column at 560px and below (hairlines between rows only).
- **Lists as ledgers:** Projects and CV are ruled rows (butter-line between), not cards.
- **Header:** 84px tall (68px under 760px), where the nav collapses behind a 44px menu toggle.
- Touch targets hold at 44px minimum (menu toggle, footer links); buttons are 46px.

## Elevation & Depth

A hybrid: tonal layering does most of the work (olive to butter-100 ground to butter-50 surface to message-cream inner tier), and two soft, ink-tinted, downward-offset shadows lift only what you can use. Resting list cards are flat with a hairline and gain the card shadow on hover.

### Shadow Vocabulary
- **Card** (`box-shadow: 0 1px 2px rgba(29,32,16,0.06), 0 10px 26px -8px rgba(29,32,16,0.18)`): hover state of project cards and contact rows; the debate chamber at rest; the quip bubble.
- **Raised** (`box-shadow: 0 2px 4px rgba(29,32,16,0.08), 0 22px 44px -14px rgba(29,32,16,0.34)`): butter feature cards on olive (CenzGPT, ask card, the Elder Slots cabinet) and the verdict winner; the chip toast.
- **Bezel** (`box-shadow: inset 0 2px 6px rgba(29,32,16,0.6), 0 1px 0 rgba(255,255,255,0.35)`): the slot machine's olive-950 window only; a recessed well with a 1px light lip, the one inset depth in the system.
- **Primary button** (`box-shadow: 0 1px 0 rgba(255,255,255,0.18) inset, 0 6px 14px -6px rgba(169,47,25,0.6)`): a tomato-tinted glow under primary buttons only.
- **Portrait** (`box-shadow: 0 0 0 1px rgba(251,243,212,0.18), 0 14px 28px -12px rgba(0,0,0,0.55)`): the hero portrait on olive.

### Named Rules
**The Lift Means Use Rule.** Raised is reserved for the one card per screen a visitor should act in. Everything else is flat or takes Card on hover.

## Shapes

Gently rounded, soft-cornered rectangles throughout: 8px for small controls and nav links, 10px for buttons, 12px for inputs and avatars, 14-16px for list cards and nested answers, 18px for feature cards and panels, 26px for the portrait (22px on mobile). Pills (999px) for chips, tags, the points pill, tally tracks and the system message. Debate bubbles use a speech corner: 4px top-left, 16px elsewhere, pointing at the speaker's avatar. Circles appear only for the header avatar, loader dots, the live dot and the drawn slot lever's knob. The slot bezel's payline markers are small clip-path triangles (7 by 12px) pointing in from each side at the paying row, the system's only pointed shape. Dividers are 1px; the ballot list uses a dashed butter-line rule to read as a receipt.

## Components

### Buttons
Confident and warm; a slight press-down on click.
- **Shape:** softly rounded (10px), 46px tall, 20px side padding, 8px icon gap.
- **Primary:** tomato with white text and the primary-button glow; hover deepens to tomato-700.
- **Outline:** transparent with an ink border at 28% opacity; hover firms the border to full ink and adds a 4% ink wash. On olive the border and text switch to on-olive cream (45% border, 8% cream wash on hover).
- **Small:** 38px tall, 8px radius, 14px text.
- **States:** active translates 1px down; all transitions 0.18s ease-out. Hover fills (primary, outline, outline on olive) apply only on hover-capable devices (`@media (hover: hover)`), so a tapped button on a phone never keeps a hover fill that reads as busy.
- **Busy:** a primary button is busy only while it is working ("Thinking…", "Debate in progress…", "Spinning…"). Busy is either `:disabled` or `aria-disabled="true"`; the second is used where the button must keep keyboard focus through the work (the slot Pull button) and its handler ignores presses. Both look the same: solid tomato-700 fill, no glow, a progress cursor, no hover change. It never fades.
- **Empty submit:** an empty field does not disable its primary button. Pressing it focuses the field and shows a tomato-700 hint under it instead.
- **Arrow link / text button:** semibold text with an arrow that nudges 2px up-right on hover; the Council text button is olive-700 and underlined.

### Chips
- **Suggestion chips:** butter-300 pills with a butter-line border and muted ink text (13px, 500); hover lightens to butter-50 with ink text and a muted-ink border.
- **Tech tags:** butter-50 pills with a butter-hairline border, 13px muted ink.
- **Winner tag:** a tomato pill with white text; the only tomato chip. The points control is a button, documented under the verdict.

### Cards / Containers
- **Feature card** (CenzGPT, ask card, verdict winner): butter, 18px radius, Raised shadow, sets the focus ring to ink.
- **Surface card** (project card, contact row): butter-50, 16px radius, butter-hairline border, flat at rest; hover lifts 2-3px, firms the border to butter-line and adds the Card shadow (0.25s ease-out).
- **Contact row:** olive icon tile (48px, 14px radius, butter glyph), a name at 18px/650 over a one-line description in muted ink, the handle or address in mono, then an arrow. Under 760px the row becomes a grid of areas: icon on the left, description then handle stacked in the middle (handle in ink, 13px, wrapping anywhere), arrow on the right. The handle never hides.
- **Panel** (chamber, side cards, votes, answers): butter-50, 18px radius, butter-hairline border.
- **Inner tier** (debate bubbles, answer cards): message-cream with a butter-hairline border. The winning answer takes a doubled tomato border.
- **Answer card header:** above 680px a flex row: avatar, the elder's name at 650, the vote count pushed right (muted ink, 13px, mono), and on the winning card the Winner tag. At 680px and below it becomes a two-row grid (columns auto / minmax(0, 1fr) / auto, 12px column gap, 1px row gap): the avatar spans both rows on the left, the name sits at the bottom of the top row, the vote count sits under it with no left margin, and the Winner tag spans both rows on the right, centred. In both layouts the vote count never wraps and the tag never shrinks, so a long name wraps instead.

### Inputs / Fields
- **Style:** butter-200 fill, 1px butter-line border, 12px radius, 16px text, tomato caret.
- **Focus:** border goes to ink plus a 3px ring of ink at 12%. The CenzGPT field is a composite: the whole bar takes focus-within and the Ask button sits inside it.
- **Disabled:** 70% opacity, not-allowed cursor (a field is disabled only while its form is working).
- **Hints and errors:** tomato-700 text at 550-600 weight (14px) in a polite live region under the field; errors carry a drawn alert icon. The empty-submit hint appears with 10px of top margin and the field takes focus.

### Navigation
- Sits on the olive band. Brand: 34px circular portrait plus the name at 650.
- Links: 15px/500 Lichen text in 8px-radius plates; hover brightens to cream with an 8% cream wash; the current page is cream, 600, on a 12% wash. A link is current only on an exact path match, so an unknown URL (the 404 page) marks no link current.
- Under 760px a 44px menu toggle reveals a stacked list (17px links, olive hairline above) that slides in over 0.28s.
- The footer mirrors the olive region: a headline, a short line, and outlined icon links (44px, 10px radius) that fill with butter on hover. On the Contact page, which lists the same links in full, the footer keeps its headline and base line and leaves the link row out.

### Elder Avatars
The elders' faces across the site (the Council and the 404 slot machine): initials badges at 700 weight in one of five tones picked by elder id: olive (butter initials), butter (ink initials, butter-line inner ring), moss (olive-700 with cream initials), ink (butter-50 initials) and sage (olive-950 initials). No avatar is tomato. Four sizes, the radius and type growing with the badge:
- **sm:** 28px, 9px radius, 11px type.
- **md** (default): 38px, 12px radius, 13px type.
- **lg:** 52px, 16px radius, 17px type.
- **xl:** 64px, 18px radius, 21px type, untracked; the slot reels (dropping to the lg dimensions at 560px and below).

### Council: Debate Chamber
Each message slides up 8px into place (0.45s ease-out). Elders are identified by their avatars (sm, md and lg). Round markers are label-caps text between butter-line rules; system messages are centred butter-200 pills. Typing shows the shared three-dot loader in a bubble. The live tag becomes an olive pill with a pulsing butter dot while in session. The status pill never wraps its own text; the chamber head is a wrapping row, so at narrow widths the pill drops under the chamber title rather than breaking.

### Council: Verdict and Tally
The winner card enters in butter with Raised shadow: the title, then one byline beside the 52px avatar ("Presented by" in muted ink at 17px, the elder's name in ink at 19px/650), then the answer at 18-21px. There is no label above the name.

The point is a real button: a tomato pill (14px/600) carrying a 20px butter-faced, olive-edged poker chip, the "+1 point awarded to <name>" label and a right arrow that nudges 2px on hover; hover deepens to tomato-700. At 680px and below it becomes full width with a 10px radius, like the other primary controls, and long names wrap inside it. Pressing it scrolls to the landed standings row (centred, instant under reduced motion) and focuses it. When the chair had to pick, a muted line says no point was awarded. Tally rows are name / track / mono count; names truncate on desktop but wrap at 680px and below (anywhere, 1.25 line height) in a 136px-max name column beside a track of at least 48px, so full elder names always read. Bars grow from the left over 0.9s ease-out, olive-700 for every elder and tomato for the winner. Ballots read as a receipt under a dashed rule, each with a curly-quoted reason.

When several elders give the same answer, the vote is shown by position. "The vote" has one bar per position, named by its short label (for example "Spain"), and the runoff is between positions. Runoff ballots read "<elder> backed <position>". "Every final answer" is grouped: each position gets a Title-weight label (19px/650) with a muted mono count line on the right ("4 votes · 4 elders", 13px/500). Its answer cards sit beneath, with the point-winner first. A butter hairline with 24px of space separates positions. If every position has one elder, nothing is grouped and the layout is the per-answer one above.

### Council: Global Standings
A compact table: label-caps heads over a butter-line rule, butter-hairline row rules, mono ranks and points. Ranks one to three carry drawn SVG medals (butter, pale sage, copper faces); rank one's row takes a 45% butter wash.

The row where the point landed is set apart by three things only: its own wash (a 9% tomato tint, distinct from rank one's butter), the flat chip with "+1", and a 650 name. After the name (10px gap) sits the flat poker chip in tomato and white (20px) and "+1" in tomato-700 at 13px/700; the points cell carries a visually hidden "+1 from this debate". The chip drops in from 12px above at 0.6 scale (0.6s ease-out, 0.2s delay) while the wash settles from 22% to 9% tomato (1.2s ease-out).

The poker chip has two drawings: the full chip (fine dashed edge, inner face ring, soft outer rim) for the chip rain and the 20px verdict button, and a flat variant for small sizes with four bold edge marks and a single ring and no fine dashes. The row is programmatically focusable and shows a 2px ink outline inset by 2px.

### Easter Eggs
- **Portrait boop:** the hero portrait is a real button. Hover tilts it (-3deg, 1.03 scale) on the spring; a press plays a 0.5s squash-and-stretch and a butter speech bubble (Card shadow, diamond tail) announces an elder's heckle through a polite live region, cycling through eight quips and fading after 2.8s.
- **Konami chip rain:** the Konami code drops 34 of the shared drawn poker chips in the four palette pairings (tomato/white, olive/butter, butter/olive, ink/cream) with a soft drop shadow, behind pointer-events: none, plus an ink toast ("Jackpot.") that springs in and eases out. With reduced motion, only the toast appears. Other features make it rain through the shared `rainChips()` call: with a toast of their own, or with none (`rainChips(null)`) when they announce the win themselves; with reduced motion and no toast, nothing appears.
- **Elder Slots:** the 404 page's slot machine, described below.

### Elder Slots
A butter cabinet (Raised shadow, 18px radius, ink focus ring) titled "Elder Slots" at the title style, with a muted "Pulls" count in mono on the right.
- **Window:** an olive-950 bezel (16px radius, Bezel shadow) with a butter payline marker pointing in from each side. Inside, three message-cream reels (10px radius, 132px tall, 8px apart) shaded like drums: muted ink at 16% fading out over the top and bottom 13%. Each cell centres an xl elder badge on the payline, whatever the name's length, with the elder's short name (13px, 600) below. At 560px and below the reels are 128px tall, the badges 52px and the names 12px.
- **Spin:** the reels stop left to right at 1.1s, 1.5s and 1.9s. Each strip travels on ease-out, with a separate linear motion blur (up to 1.6px) that clears by 80% of the spin, so every reel lands sharp. The status line reads "The elders hold their breath." while spinning.
- **Lever:** a drawn lever beside the window (olive-950 housing, olive-700 rod, tomato knob with a light shine, tomato-700 on hover). A pull foreshortens the rod toward its pivot while the knob travels 70px down on its own, so the knob stays round: down on ease-out, back on the spring, over 0.8s. The drawn lever is decorative and out of the tab order; the full-width primary "Pull the lever" button under the result is the accessible control.
- **Results** (in a polite live region, 15px muted ink, reserving two lines): a miss gives the middle elder's quip in character (the name in ink at 650, the quip in curly quotes); a pair says "So close" in ink; a jackpot turns the payline markers tomato, rings each reel with a 3px inset tomato line, sets the result line in tomato-700 at 650, and rains chips with no toast. About one pull in eight is a jackpot.
- **Busy:** while the reels turn the Pull button reads "Spinning…" and is busy through `aria-disabled`, keeping keyboard focus.
- **Reduced motion:** the reels land at once and no chips fall; the jackpot shows in the machine alone (payline, rings, result line).

### 404 Page
The olive band carries the message: a display H1 ("This page doesn't exist."), a lede naming the missing path in mono on a faint cream plate (10% on-olive, 8px radius, wrapping anywhere), then Back to home as the primary and Meet the Council of Elders as the outline on olive. The Elder Slots cabinet sits beside it (see Layout). The butter "Where to next" section lists the site's pages as destinations: each a name at 19px/650 with an 18px arrow that nudges 3px right on hover, over a one-line description in muted ink (15px); hover lays a 35% butter wash over the cell (0.18s ease-out).

### Motion
- **Ease Out** (`cubic-bezier(0.16, 1, 0.3, 1)`): every functional transition and entrance; 0.18s for controls, 0.25s for cards, 0.45-0.6s for entrances (including the landed chip), 0.9s for tally bars, 1.2s for the landed row's tint settling. The CenzGPT answer grows the card by animating grid rows from 0fr to 1fr, and the reply fades up from a 3px blur. The slot reels decelerate on ease-out (1.1-1.9s) and the lever travels down on it.
- **Spring** (`cubic-bezier(0.34, 1.56, 0.64, 1)`): the easter eggs only (portrait tilt, quip pop, chip toast, the slot lever's return).
- **Reduced motion:** a global rule collapses all animation and transition durations to 0.001ms with one iteration and disables smooth scrolling; chip rain skips the chips entirely, and the slot reels land at once.

**The Spring Is Play Rule.** The overshooting spring belongs to the easter eggs. Functional UI (buttons, cards, the debate, the verdict) always uses ease-out.

## Do's and Don'ts

### Do:
- **Do** open every page with the olive band (`.on-olive`) and close it with the olive footer; keep working surfaces on butter.
- **Do** spend tomato only on the primary action and on the winner (tag, points button, winning bar, winning answer border, the landed row's chip and wash).
- **Do** keep a working primary button solid tomato-700 with a progress cursor, and leave an empty submit enabled so it can focus the field and show a tomato-700 hint.
- **Do** use the shared drawn poker chip as the point token wherever a point is won or shown landing.
- **Do** set dates, counts, ranks, points and timers in Geist Mono with tabular numerals, and nothing else.
- **Do** tint every hairline from its ground (butter-line or butter-hairline on butter, olive-hairline on olive).
- **Do** use the shared 24px, 1.75-stroke SVG icon set and drawn SVG for medals and illustrations.
- **Do** lift only the card a visitor should act in with the Raised shadow; give list cards Card on hover.
- **Do** animate with ease-out from a visible default, and confirm every motion collapses under prefers-reduced-motion.
- **Do** keep easter eggs accessible (real buttons, live regions), non-blocking (pointer-events: none overlays) and springy.

### Don't:
- **Don't** use emoji for icons, medals or status.
- **Don't** use tomato for decoration, emphasis, links or a second accent in interface chrome.
- **Don't** introduce neutral greys; every neutral is ink, muted ink, or a butter or olive tint.
- **Don't** use the spring curve on functional UI.
- **Don't** set prose, headings or buttons in Geist Mono.
- **Don't** place uppercase label-caps text above a heading as a kicker; it is for in-log round markers and table heads only.
- **Don't** use hard, unblurred offset shadows; depth is soft and ink-tinted. (A 1px light highlight, like the primary button's inset or the slot bezel's lip, is a highlight, not a shadow.)
- **Don't** fade a primary button to low opacity to show it is busy or unavailable.
- **Don't** mark a row's or card's state with a one-sided stripe (an inset or border on one edge); use a wash, a mark and weight.
