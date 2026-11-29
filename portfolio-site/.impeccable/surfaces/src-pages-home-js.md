---
version: 1
slug: "src-pages-home-js"
primary_target: "src/pages/Home.js"
related_targets: ["src/NavBar.js","src/pages/CV.js","src/pages/Projects.js","src/pages/Contact.js","src/pages/Councilofelderswithapi.js"]
---

# Site redesign (all pages)

## Scope and mode
Whole site: NavBar, Home (`/`, intro + CenzGPT), CV (`/cv`), Projects (`/projects`), Contact (`/contact`), Council of Elders (`/thecouncil`).
Mode: Experience for Home and Projects (the work leads); Read for CV; the Council page is an interactive experience whose controls follow Operate rules (clear states, scannable results).

## Audience, job, proof
Mixed visitors arriving from Vincenzo's links, on phones and laptops. Job: see who he is, try CenzGPT, convene the Council, then follow his work (Medium, GitHub, LinkedIn). Proof is the working demos themselves; no testimonials, metrics or logos exist and none are invented.

## Constraints
Keep every route, all copy and facts (CV correction: KraftHeinz Aug. 2023 - Apr. 2025), the API contracts and Council behaviour. The Council page must show the full vote detail: every closing answer, every ballot with its reason, the tally, any runoff, the result line, supporters, and whether a point was awarded.

## Memorable moment
Home: CenzGPT answering in place, right next to his face. Council: ballots landing one by one as tally bars until the winning answer is revealed.

## Easter eggs (requested)
1. The portrait "boops": press it and it squishes and an elder heckles in a speech bubble (cycles through elder quips).
2. The Konami code rains poker chips (StackTrack / Las Vegas nod) for a few seconds.
3. A DevTools console greeting that hints at the Konami code.
All three respect prefers-reduced-motion and never block content.

## Direction contract
THESIS: A personal site that behaves like a well-made product: the familiar portfolio layout at Linear/Vercel/Stripe polish, where the two demos are working tools. It refuses the generic off-white-plus-one-accent portfolio: colour owns whole regions.
OWN-WORLD: Full palette. Olive field (#3e4a1e) owns the opening band of every page; butter owns working surfaces (CenzGPT card #ffde6b, grounds #fbecb3 / #fff6d6); tomato (#c93b22) is reserved for primary actions and the winning vote; ink #1d2010. Geist Variable throughout, Geist Mono only for data (dates, tallies, counts). 14-18px radii, soft offset shadows, hairlines tinted from their ground, drawn SVG icons and medals, never emoji.
STORY: The visitor sees Vincenzo's face, name and role, asks CenzGPT something within seconds, then convenes the Council or follows his work. On the Council page they watch seven elders argue, read every final answer, see who voted for whom and why, and watch the point land on the leaderboard.
FIRST VIEWPORT: Home at 1440: olive field to about 760px. Left: 112px rounded portrait, H1 "Full stack data scientist building applications that answer back." at about 60px, role and education line, tomato "Meet the Council of Elders" plus outline "Read on Medium". Right: butter CenzGPT card with input, tomato Ask button and three suggested questions; the answer appears inside the card. Projects begin on butter at the fold. Mobile: portrait, H1, then the CenzGPT card within the first two screens. Signature interaction: CenzGPT answers in place and the card grows smoothly; Council ballots resolve into growing tally bars. Motion: one orchestrated moment per page, exponential ease-out from a visible default, reduced motion respected.
FORM: the category standard (the standing exit), played straight at full fidelity, chosen by Vincenzo over the dealt field-guide and lab-notebook directions; colour scheme C3 "olive & butter" chosen from four variants. Not on the ordered list. seed:b101a6ad02f0ed53
FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance

## Unresolved
- Exact current job title wording (CV keeps "Associate Director of AI Strategy and Engineering" unless Vincenzo changes it).
