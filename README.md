# ElemixLab ⚛️

**Live App:** https://elemixlab.isaiahmadigan.workers.dev

An interactive chemistry web app featuring a **118-element Periodic Table**, **Drag-to-Chain Molecule Lab**, **Animated Reaction Bench**, and **Solo & Multiplayer Group Chemistry Quiz** — hosted on **Cloudflare Workers** (Static Assets, SQLite Durable Objects, and Workers AI) and also runnable locally with zero external dependencies.

## Features

### 1. Molecule Lab (`Build Molecules` & `Reaction Bench`)
- **Full 118-Element Periodic Table**: Accurate 18-column layout with category filters, live search, and hover subatomic stats (`p⁺`, `n⁰`, `e⁻`, valence, electronegativity).
- **Drag-to-Chain Synthesis Chamber**:
  - Drag elements close to each other to magnetically chain them together, drag an atom over to another element to switch its link, or click any bond line to rewire, unlink, or cycle single/double/triple bond orders.
  - Drag a new element directly onto an existing atom to swap and transform compounds in place.
- **100-Compound Mystery Discovery Catalog**: Compounds span **Common**, **Uncommon**, **Rare**, and **Exotic** tiers with formulas hidden until discovered, plus search and rarity/bond filters.
- **Animated Reaction Bench**:
  - Mix reagents from a 26-item starter kit plus any compounds discovered in the Molecule Builder.
  - **25 Real Chemical Reactions** with live 60fps canvas effects (fizz, flames, sparks, precipitates, foam, smoke, color shifts), room-temperature auto-reactions, interactive **🔥 Heat** and **⚡ Spark** triggers, procedural Web Audio sound effects, and a Mystery Reaction Log.

### 2. Solo & Group Chemistry Quiz (Endless AI Question Engine)
- **Endless Non-Repeating Question Bank**: Powered out of the box on Cloudflare by **Workers AI (`@cf/meta/llama-3.3-70b-instruct-fp8-fast`)**, with optional **Gemini AI (`gemini-4-hydrogen`)** support and a built-in **1,759+ question procedural synthesizer** across all 118 elements, 100 compounds, and 25 reactions, backed by persistent anti-repeat memory (`localStorage`, up to 300 recently asked questions avoided).
- **7 Selectable Categories**: Periodic Table Symbols, Create Compounds (hands-on periodic table builder), What Does It Create?, Atomic Mass & Neutrons, Protons & Atomic Number, Electrons & Shells, and Chemical Bonds.
- **4 Difficulty Levels**: Easy, Medium, Hard, and Mixed.
- **Solo Mode**: 10-question quizzes with score breakdown, topic mastery chart, and a dedicated **Work on What You Got Wrong** practice mode with concept hints.
- **Live Group Mode**: Host a room with a **6-character join code**, choose **Play in the Game** or **Leaderboard Only**, pick **Same Question** or **Different Questions**, compete with a **5-second reading timer + 30-second answer timer**, and earn up to **100 pts per question (−3 pts/sec, 0 pts if wrong)**. Includes built-in AI bot players for solo testing/simulations.

## Quick Start

Requires only **Python 3** (no `npm install` or build step required):

```bash
python3 server.py 8844
```

*(Optional)* Enable live Gemini AI question generation on the server by setting `GEMINI_API_KEY` (or paste your key inside the in-app **⚙ AI Question Engine** settings panel):

```bash
GEMINI_API_KEY="your-key-here" python3 server.py 8844
```

Then open **http://localhost:8844/** in your browser.

*(Note: The Molecule Lab, Reaction Bench, and Solo Quiz also work offline by opening `index.html` directly; running `server.py` enables live multiplayer Group Quiz rooms across tabs and devices on your network.)*

## Cloudflare Workers Deployment

ElemixLab is configured for **Cloudflare Workers** in [`cloudflare.config.ts`](cloudflare.config.ts) and [`src/worker.js`](src/worker.js):

- **Workers Static Assets** serves `index.html`, `css/`, `data/`, and `js/` globally from the edge.
- **SQLite Durable Objects (`QuizRoom`)** coordinate one isolated instance per 6-character multiplayer room code with automatic 6-hour alarm cleanup.
- **Workers AI (`AI`)** powers live endless AI question generation out of the box, with optional `GEMINI_API_KEY` secret support for `gemini-4-hydrogen`.

## Project Structure

```text
elemixlab/
├── index.html          # Main app entry point
├── cloudflare.config.ts# Cloudflare Workers configuration (cf CLI)
├── src/
│   └── worker.js       # Cloudflare Worker + SQLite QuizRoom Durable Object + AI handler
├── server.py           # Zero-dependency local Python HTTP & Group Quiz room server
├── css/
│   └── styles.css      # Responsive laboratory UI styling
├── data/
│   ├── elements.js     # All 118 elements with shells, mass, electronegativity
│   ├── compounds.js    # 100 compounds with bond graphs & rarity tiers
│   ├── reactions.js    # 25 chemical reactions & visual/audio effect definitions
│   └── quiz.js         # Categorized, difficulty-tiered question bank & generator
└── js/
    ├── app.js          # Top-level view navigation
    ├── builder.js      # SVG Synthesis Chamber & magnetic drag-to-chain engine
    ├── periodicTable.js# Interactive 118-element Periodic Table component
    ├── labView.js      # Molecule Lab & Mystery Discovery Catalog controller
    ├── reactionBench.js# Canvas reaction vessel, Web Audio SFX & Reaction Log
    ├── quizView.js     # Solo Quiz, setup studio & targeted review controller
    └── groupQuiz.js    # Live multiplayer Group Quiz host/join/leaderboard client
```
