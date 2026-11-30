# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

A mixed audience, with the site acting mainly as a personal showcase rather than a sales or hiring funnel: recruiters and hiring managers, AI/data peers, potential collaborators, and curious visitors. Most arrive from links Vincenzo shares (LinkedIn, GitHub, Medium) and want to get a quick, honest sense of who he is and what he builds. They visit on desktop and on phones.

## Product Purpose

The personal website of Vincenzo Scotto Di Uccio, a full stack data scientist and AI leader. It exists to show his work and let visitors experience it first-hand.

Success means a visitor **tries the demos** (CenzGPT and the Council of Elders) **and then follows his work** (Medium articles, GitHub projects, LinkedIn).

## Positioning

The site is its own evidence: instead of describing AI work, it lets visitors use two working AI products Vincenzo built himself.

- **CenzGPT**: a chatbot that answers questions about Vincenzo from a small wiki of facts he wrote (`knowledge/*.md`, sent whole with every question; OpenAI).
- **The Council of Elders**: a multi-agent debate. Seven randomly chosen AI "elders" with distinct, irreverent personalities argue over the visitor's question for two rounds, each writes a final answer, and they vote anonymously for the best one; the winning elder earns a point on a public leaderboard.

A static résumé page could not truthfully claim either.

## Operating Context

- Routes: `/` (intro + CenzGPT), `/cv` (experience, education, PDF download), `/projects` (four projects with links), `/contact` (LinkedIn, GitHub, Medium, email), `/thecouncil` (Council of Elders).
- A Council debate is live and takes roughly a minute: elders appear one at a time with a typing indicator (14 turns), then the vote. Visitors watch it unfold.
- The voting response includes, beyond the winner: every elder's closing answer, every ballot with a one-line in-character reason, the first-round tally, runoff details, and a plain-language result line ("Won 4 of 7 votes."). The redesign is to show this vote detail.
- Rate limits produce friendly in-page messages (per-visitor and daily site-wide caps). Debates can be interrupted if a turn fails.
- The leaderboard ("Global Standings") updates live and polls every 30 seconds.

## Capabilities and Constraints

- Stack (existing): React 18 with Create React App and react-router 6, deployed on Vercel; serverless API in `api/`; Supabase (Postgres) for the leaderboard, debate history, chatbot log and rate limits; OpenAI (`gpt-6.1-terra`) for all chat; CenzGPT's facts live in `knowledge/` (no vector database).
- Council: roster of 29 elders (ids 1-29, names and descriptions in `src/data/elders.js`, mirrored server-side in `api/_elders.js`); 7 elders per debate, server-picked; 2 rounds; real anonymized voting with runoff.
- Inputs: questions up to 500 characters (Council) and 1000 characters (CenzGPT).
- Terminology to keep: "CenzGPT", "The Council of Elders", "elders", "Global Standings".
- Confirmed content correction: the KraftHeinz role (Head of Long-term Forecasting) ran **Aug. 2023 - Apr. 2025**. Current role: Associate Director of AI Strategy and Engineering at the Venetian Las Vegas, since April 2026 (exact title wording to confirm; Vincenzo also phrased it "AD of AI Engineering and Strategy").
- Out of scope unless asked: the API, prompts and voting logic (done in earlier steps).

## Brand Commitments

- Name: Vincenzo Scotto Di Uccio; monogram "VSDU" (used in the CV file name and the Supabase project "vsdu website").
- Product names: CenzGPT, The Council of Elders.
- Incumbent voice (evidence, not binding): friendly first person ("Welcome to my corner of the internet!"). The elders are deliberately combative and funny.
- Standing preference (chosen 2026-11-28 over themed concepts): a **familiar, conventional portfolio layout**, executed at full fidelity, with a distinctive colour scheme rather than the generic off-white-plus-one-accent look.
- Craft bar: product-company polish, the level of Linear, Vercel and Stripe.
- Wants one or two discoverable **easter eggs** of the kind a developer like Josh Comeau would appreciate (playful, rewarding curiosity, accessible, never in the way).

## Evidence on Hand

- Portrait photo of Vincenzo: `public/1705517333711.jpg` (800x800, currently the favicon).
- CV PDF: `public/VSDU_CV_07_18_2025.pdf`.
- Experience (5 roles) and education (MIT, Temple University, Albright College) in `src/pages/CV.js`.
- Projects with real links: StackTrack (live app at stacktrack.vercel.app), this portfolio and Oden security system (Medium articles), Weather Station (Medium article).
- Contact links: LinkedIn, GitHub, Medium, email.
- The two live demos themselves.
- Absent, and not to be fabricated: testimonials, client logos, metrics or usage numbers, project screenshots, press.
- `public/cat in space.jpg` is an unused, low-resolution third-party artwork; do not use it.

## Product Principles

1. **Let the demos prove it.** CenzGPT and the Council are the strongest evidence; put them where a visitor can try them within seconds.
2. **Every page leads somewhere.** After a visitor has seen something, give them a clear way to follow the work (Medium, GitHub, LinkedIn).
3. **Personality in the experiments, accuracy in the facts.** The Council can be playful and theatrical; roles, dates and education stay plain and correct.
4. **Show how the AI decided.** The Council shows its reasoning (answers, votes, reasons), not just a verdict.
5. **Light and fast.** A personal site that loads quickly on a phone and keeps the visitor's attention on the work.
