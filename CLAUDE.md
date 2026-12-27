# CLAUDE.md

Guide for AI agents (and humans) working on this repo. Read this first; it should save you from
re-reading the whole project. Keep it up to date when the structure changes (see the last section).

## What this is

Website of **Kori Labs**, a small Costa Rican tabletop-game studio. Its first game is **PINTO**
(a racing card game; the preorder ended and it is **on sale** since 18 Dec 2026: "Ya disponible", ₡6.000 per unit, ordered through `juegos/pinto/comprar/` + WhatsApp). Live at **https://korilabscr.com** (`CNAME`).

- **Plain static site:** hand-written HTML + CSS, a little vanilla JS. No framework, no npm, no build
  step, no tests, no linter.
- **Hosting:** GitHub Pages, deploys `main` / root automatically (1–2 min). `.nojekyll` disables Jekyll.
  Anything merged to `main` is live, so treat `main` as production.
- **Run locally:** `python3 -m http.server` from the repo root, then open http://localhost:8000.
  Use a server rather than `file://` so root-relative behaviour and redirects match production.

## Language rules (important)

| What | Language |
| --- | --- |
| Commit messages, branch names, PR titles and descriptions | **English** |
| Code comments you add or rewrite, this file | **English** |
| Everything visitors see (page text, `alt`, `aria-label`, `<title>`, meta/OG tags) | **Spanish (Costa Rica)** — `lang="es"`, `og:locale` `es_CR` |
| `README.md` | Spanish (owner-facing how-to). Keep it in Spanish unless asked otherwise |
| URLs / folder names (`juegos/`, `envios/`, `privacidad/`, `regalos/`, `pinto/reglas/`, `juegos/pinto/instrucciones/`) | Spanish — **never rename**, they are public and some are printed |

History before October 2026 is in Spanish; that's expected. Don't rewrite existing Spanish code
comments just to translate them — only translate what you are already touching.

## Git & commit conventions

- Work on a branch and open a PR to `main` (PRs are squash-merged). Branch names: short, English,
  kebab-case, optional prefix: `feat/…`, `fix/…`, `content/…`, `chore/…` (e.g. `fix/diamond-divider`).
- Commit/PR title format: optional scope + colon + imperative summary, in English, no trailing period,
  ~72 chars max. Scopes used in this repo: `Home`, `PINTO`, `Subscribe`, `Privacy`, `Assets`, `Docs`.
  - ✅ `PINTO: add Subscribe and Instagram links to the header`
  - ✅ `Home: tighten spacing above the subscribe section`
  - ❌ `PINTO: añadir Suscríbete e Instagram al header`
- Body (optional): a short bullet list of what changed and why. Quoting Spanish UI text is fine
  (e.g. `- Rename CTA to "Conoce PINTO"`).
- One logical change per commit/PR. Don't mix content edits with refactors.

## Directory map

```
/
├── index.html               Home page (all home text lives here)
├── CNAME                    korilabscr.com (GitHub Pages custom domain) — don't touch
├── .nojekyll                Disables Jekyll on Pages — don't delete
├── robots.txt               Disallows /regalos/
├── favicon.ico              Fallback favicon
├── README.md                Owner how-to (Spanish): content edits, social links, OG image
├── assets/
│   ├── favicon.svg          Cat favicon; switches color with prefers-color-scheme
│   ├── apple-touch-icon.png
│   ├── pattern.svg          Diamond/cat background pattern
│   ├── og-korilabs.jpg      1200×630 share preview for the home page
│   ├── camino-*.svg         Board-path backgrounds (portada: green on cream; portada-clara, juegos, taller: light on green)
│   ├── iconos/              Brand kit icons in cream (imaginar, crear, compartir) for "Creemos en"
│   ├── pinto-caja.webp      PINTO box used on the home game card and the purchase page
│   ├── kori.webp            Photo of Kori (the studio's cat), 800×1000, home "Nosotros" polaroid
│   ├── sentido-figurado-caja.webp  Sentido Figurado box render (560×798, same framing as pinto-caja); currently unused (kept for later)
│   ├── sello-hecho-en-costa-rica.svg  "Hecho en Costa Rica · Kori Labs" seal (PINTO hero, under the fact chips)
│   ├── sello-hecho-en-costa-rica-claro.svg  Light version of the seal (dark text, 350×140), for light pages (Sentido Figurado landing)
│   └── taller/              Logos for the home "Taller" carousel (last-of-the-wilds.webp, pinto-logo.webp) and
│                            pinto/ (01-…08-*.webp: photos of the PINTO process page)
├── css/
│   ├── styles.css           Base: tokens, reset, header/nav, footer, shared bits (loaded on every page)
│   ├── home.css             Home page (h-* classes); also used by /envios/, /privacidad/ and /taller/*
│   ├── pinto.css            PINTO page (p-* classes, box3d__*), its own dark "asphalt" palette
│   ├── pinto-demo.css       PINTO demo board (pd-* classes), loaded after pinto.css
│   ├── pinto-tutorial.css   PINTO rules tutorial (pt-* classes), loaded after pinto.css
│   ├── pinto-temporada.css  PINTO season scorekeeper (ps-* classes), loaded after pinto.css
│   ├── pinto-comprar.css    PINTO purchase page (pc-* classes), loaded after pinto.css
│   ├── sf-demo.css          Sentido Figurado online demo (sf-* classes, incl. lobby). Standalone: does NOT load styles.css
│   ├── sentido-figurado.css Sentido Figurado landing page (sfp-* classes, light "sticker" look, Outfit font, own 3D box styles)
│   └── legal.css            Privacy page layout (legal__*)
├── js/header.js             Kori Labs header: .is-top = transparent at the top of the page, solid when scrolling; hamburger menu up to 48rem (home, envios, privacidad, taller/*)
├── juegos/
│   ├── index.html           Meta-refresh redirect → /#juegos (home section). Replace with a listing when there are more games
│   └── pinto/
│       ├── index.html       PINTO page: hero with 3D box, "Acerca de PINTO", rhythm cards, special cards, CTA
│       ├── comprar/         Purchase page (see "PINTO purchase page" below): index.html, comprar.js (form + WhatsApp message),
│       │                    ubicaciones.js (window.CR_UBICACIONES: provinces > cantons > districts in official code order)
│       ├── menu.js          Hamburger menu for the PINTO header (loaded on all six PINTO pages)
│       ├── box3d.js         Auto-rotating, draggable CSS-3D box with per-face shading (no deps, respects reduced motion)
│       ├── instrucciones/index.html  Welcome page for QR visitors (tutorial, resources) + quick rules guide (leaflet phone version, Nov 2026). Full rules PDF opens in a new tab, no `download` attr. TARGET OF THE PRINTED QR — never move
│       ├── reglamento.pdf   Official rules PDF ("PINTO · Instrucciones", leaflet phone version, 7 pages; replaced again 18 Nov 2026 with reworded attack/defense intros — linked as `reglamento.pdf?v=4`). Rules change vs the 8-page version: no "Elige el sentido" setup step; after the first Ritmo 1, whichever neighbour plays first sets the direction; special cards listed attack first (Vuelta Rápida, Amarilla, Azul, Turbo), then defense (Cuadros, Roja). Card names: Turbo (was Rebufo), Pista libre (was Vía libre); the Turbo card art lives in cartas/rebufo.webp (file name kept); ids/hashes/filenames keep the old names (#reb, #via-libre, rebufo.webp). Linked from instrucciones/ only
│       ├── demo/            Playable web demo (you vs 1–5 bots; 2–6 players picked above the board, remembered as `pd-players`, default 6). Unlisted + noindex.
│       │   ├── index.html   Page shell (board markup, help text); CSS: styles.css + pinto.css + pinto-demo.css
│       │   ├── pinto-engine.js  Pure rules engine (no DOM, also runs in Node for simulations), rules from the printed leaflet (Nov 2026 phone version). Rules changes go here. Open turns + interruptions (`canInterrupt`/`interrupt`), seat sides per player count (`seatSides`: left/tl/top/tr/right). Direction `s.dir` (0 until decided): after the opener's first card both neighbours may answer (`responders`), the first one sets it (`decideDirection`). "Retirar la pila" also triggers when one player puts 4+ cards in the same turn (`turnCards`, e.g. Turbo combos)
│       │   ├── demo.js      Rendering, selection, bot pacing, result panel (uses window.PintoEngine). Your 5 s open turn has "Terminar mi turno"; the next bot may interrupt it (INTERRUPT_CHANCE). The race start is unchanged on purpose (you always open with a Ritmo 1); either neighbouring bot may then answer and set the direction
│       │   └── multijugador/ DISABLED (Nov 2026, old direction rule): index.html is a noindex meta-refresh to the solo demo.
│       │                    multi.js (PeerJS rooms, ?sala=CODE) is kept but not loaded and not updated to the new engine;
│       │                    the full page is in git history (commit 10d0caa) if it comes back
│       ├── tutorial/        Tutorial = rules finder (indexable; linked from instrucciones/). Content follows the printed
│       │                    leaflet ("PINTO · Instrucciones"), without Objetivo/Contenido/Preparación/Quién comienza (owner's
│       │                    choice). Four groups: En tu turno, Fases de la carrera, Combinaciones (Encadenar + Retirar la pila, id #carril;
│       │                    our name, the leaflet has no title for them), Cartas especiales. Lists show each rule by its leaflet
│       │                    name; the visitor question appears only on the rule view (and is still searched), leaflet text, optional note / "Sobre" / "Luego", related rules and a looping,
│       │                    GIF-like animation on a mini table (pause button). Phones: list (sticky search + group chips,
│       │                    special cards as a grid) → one rule per #hash with a fixed bottom bar (Anterior · Reglas ·
│       │                    Siguiente) and a <dialog> bottom sheet with every rule. Desktop (≥60rem): sticky sidebar
│       │                    (search + all questions) + the open rule. Search: stems (no accents/plural/final vowel), prefix +
│       │                    one-typo matching, rare words weigh more (IDF), over question, name, text, notes, examples and per-rule `keys`. Quick reference "¿Qué puedo jugar
│       │                    encima?" (REFERENCE in tutorial-data.js, #que-jugar): gold shortcut at the top of every list +
│       │                    in search (wins ties); a table of what can be played on each top card. Same content as instrucciones/#referencia — keep both in sync.
│       │                    tutorial-data.js (GROUPS → rules), tutorial.js (hash router #<rule id> / #<group id>, old
│       │                    #desarrollo / #reglas still work; rule ids are linked from instrucciones/ — keep them).
│       │                    CSS: styles.css + pinto.css + pinto-tutorial.css
│       └── img/             caja-*.webp (6 box faces), cartas/*.webp (card art, 660×922, cream border baked in,
│                            rendered from the Figma SVG export; special cards WITHOUT their description — see rules),
│                            logo-pinto.webp, og-pinto.jpg (share preview), favicon/ (favicon.ico, favicon.png 48px, apple-touch-icon.png — PINTO pages only)
│       ├── modos/index.html Meta-refresh → ../instrucciones/#modos (modos/ has no page of its own)
│       ├── modos/temporada/ Modo Temporada scorekeeper (see "PINTO season scorekeeper" below). index.html (shell) +
│       │                    temporada.js (whole app). Linked from the Temporada mode card on the PINTO page and instrucciones/
│   └── sentido-figurado/    Second game (memory card game, "Próximamente"). Landing + instructions are live and linked from the home
│       │                    page (still `noindex`); the demo stays INTERNAL (unlisted, never linked)
│       ├── index.html       Landing page draft ("if it were published"), same structure as the PINTO page: nav Inicio / Instrucciones,
│       │                    hero (logo, tagline, facts with shape icons, "Ver instrucciones" + "Cómo se juega", 3D box using
│       │                    ../pinto/box3d.js), Acerca de, Cómo se juega (4 one-line steps + "Ver instrucciones"; owner: don't spell
│       │                    out the rules here), 18 cartas de figuras (fan), 30 preguntas en tres niveles, Veredicto (no scoring
│       │                    table), Qué trae la caja, closing CTA (Instagram + light seal). NEVER link the demo: it is not public.
│       │                    CSS: styles.css + sentido-figurado.css. Live since 30 Nov 2026 (owner expects feedback); still noindex
│       ├── instrucciones/index.html  Simple rules page (Nov 30 2026 leaflet text, tú form): Preparación, Un turno (10 s to answer, no repeated
│       │                    difficulty), Puntos (table; scores never go below 0), Fin de la partida (tie = round between the tied players,
│       │                    hard questions only), Las cartas, Contador (link). TARGET OF THE LEAFLET QR — never move
│       │                    Blue "Ver instrucciones (PDF)" button under the facts → ../reglamento.pdf (new tab)
│       ├── reglamento.pdf   Phone version of the rules (Dec 2026, like PINTO's): 100 × 178 mm pages, cover + full leaflet text, page numbers.
│       │                    Linked as `reglamento.pdf?v=1` from instrucciones/ only. Built by folleto/phone.py
│       ├── contador/        Score counter (linked from nav + instrucciones/#contador; the leaflet points here). index.html shell + contador.js
│       │                    (renders into #sfc-app, sfc-* classes in sentido-figurado.css). Names in seating order (2–6, unique), 3 turns each
│       │                    (one fácil/media/difícil), per turn: difficulty → every other player's Veredicto → Acertó/Falló; floor at 0;
│       │                    tie → round between the tied players, difícil only, they vote among themselves; undo replays the history.
│       │                    Saved in localStorage `sf-contador`
│       ├── img/             cartas/v3/ (Dec 2026 "v3.2" print set: 24 figures with green, 54 questions, separate Correcto/Incorrecto vote
│       │                    cards): the cards shown on the landing page and instrucciones/. Numbers follow the print files and do NOT match
│       │                    the old ones below, which the demo's engine still uses — don't overwrite them. Page texts and rules still
│       │                    describe the old set (18 figures, 30 questions, one Veredicto card); pending the owner's OK.
│       │                    cartas/figura-01…18.webp (old set: the 18 base figure cards, style "E" with corner indices, no white border),
│       │                    cartas/reverso-{figuras,facil,media,dificil}.webp, cabecera-{facil,media,dificil}.webp (question-card
│       │                    header pattern), pregunta-{facil,media,dificil}.webp, veredicto.webp + reverso-veredicto.webp (landing), caja-{frente,reverso,lado-izq,lado-der,arriba,abajo}.webp (box faces cut from the print box art; die 758 × 1058 × 266),
│       │                    fondo.svg (pastel shapes tile), cerebro.svg (brain illustration, home card), og-sentido-figurado.jpg, logo.svg (logo "A" with offset line), mesa.svg (table pattern). Generated by the print
│       │                    card generator (same art as the print files, blue #0E67AF), 480×672 webp. Dec 2026 design: backs and question headers use the
│       │                    box's scattered pastel figures (each question pile in its own tones), Veredicto back exactly symmetric (turned 180°);
│       │                    figure and Veredicto fronts unchanged. Generator: prod/gen/web_images_v2.py
│       └── demo/            ONLINE, people only (no bots), 2–6 players. One person taps "Crear sala" and shares the link
│                            (?sala=CODE, 5 chars); the others type their name and join. The creator's browser is the referee
│                            (runs sf-engine.js, sends each player only what they may see: their own cards while the others' are
│                            face down) via PeerJS 1.5.4 from jsDelivr (peer id `korilabs-sf-<code>`; same approved library as
│                            Modo Temporada). `?transporte=local` = multi-tab test mode (BroadcastChannel). A dropped player can
│                            rejoin their seat with the same name; while away their turns are skipped. Rules (Nov 2026 "Veredicto"
│                            version): every turn the figure cards are dealt (2–3 players: 2 each, 4–6: 1), memorized 5 s per card
│                            (ends early when everyone taps "Ya memoricé") and turned face down; the owner picks a pile — each player
│                            plays one fácil, one media and one difícil over the game — and answers in 10 s (numbers via a one-tap pad); everyone else must vote
│                            Correcto / Incorrecto in secret (20 s); votes and figures are revealed together. Scoring: owner right =
│                            1/2/3; vote Correcto +1 if right / 0 if wrong; vote Incorrecto −1 if right / +1 if wrong; scores never go below 0. The creator
│                            picks who starts (or "Sortear"), then to the right; the game ends when everyone owned 3 turns; ties → rounds
│                            between the tied players with hard questions, they vote among themselves (max 5 rounds, then shared first place).
│                            Seat bubbles (answers/votes) sit in the flow with a reserved slot; on phones all opponents are in one top row
│                            and vote bubbles are short (✓ / ✗ +1).
│                            sf-engine.js = pure rules + the 18 cards + the 30 official questions (DROPPED lists the removed ones) with their solvers (runs in Node);
│                            sf-online.js = lobby, transport, referee, rendering
├── pinto/reglas/index.html  Meta-refresh → /juegos/pinto/instrucciones/ (short alias; keep working)
├── taller/
│   ├── index.html           Meta-refresh → /#taller
│   ├── last-of-the-wilds/   "Este juego está en desarrollo" page (logo, text, back to the workshop); noindex. Linked from the home Taller card
│   └── pinto/index.html     "Diario del taller" for PINTO: PINTO logo, lead text, vertical timeline of 8 photos (title only,
│                            no captions — owner's choice), "Conoce PINTO" / "Volver al taller". CSS: styles.css + home.css (pp-*). Not linked from the home since the Dec 2026 redesign
├── envios/index.html        Shipping policy (same layout as privacidad/; prices must match SHIPPING in comprar.js; linked from footers and the purchase page)
├── privacidad/index.html    Privacy policy (order data sent by WhatsApp; old newsletter list in Sender; contact info@korilabscr.com). Update it when the checkout asks for new data
└── regalos/
    └── pinto-modo-temporada.pdf  Subscriber gift (score sheets). Public by URL, hidden from search engines
```

## Pages in detail

### Home — `index.html` (`<body class="home">`, CSS: `styles.css` + `home.css`)
Redesigned in Dec 2026 with the owner's "brand transition kit" (new colors and Poppins; the logo is still the old one until the
new one is ready). Kit rules: green and cream do almost everything, terracotta is an accent (never small text), corners and tilted cards
use the new logo's card (11% radius, −17.15°). Section titles must match the menu (owner's rule): Nuestros juegos, Taller, Nosotros,
Contacto, with the short line drawn by `.h-h2::after` and no small label above them.
1. Hidden inline SVG sprite: `icon-instagram`, `icon-mail`, `icon-chat`, `icon-players`, `icon-clock`, `icon-age`.
   The game-stat icons are duplicated in `juegos/pinto/index.html` — keep both in sync.
2. `header.site-header` (+ `--light` on the home: green text on cream) + `nav.site-nav`; links are hard-coded per page: Juegos / Taller /
   Nosotros / Contacto + Instagram. **Always sticky** (owner's request) on every page that loads `home.css`. Height = `--bar`; keep `scroll-padding-top` equal to it.
   Up to 48rem the nav collapses behind a **hamburger** (`.h-menu-btn`, `js/header.js`), same as on the PINTO pages (owner's request); without JS it wraps under the wordmark.
3. `section.h-hero` — the whole hero is Kori's window (owner's pick): cream background with the board path, `h1` "Juegos de mesa pensados para compartir" (owner's text; if it changes, regenerate og-korilabs.jpg),
   Kori in the center with her **original drawing (don't redraw her)**, and the green table across the full width (`::after`).
4. `section#juegos.h-games` — only **PINTO**, the flagship: card `.h-game` linking to `juegos/pinto/`. Owner's rule: the home never links straight to the purchase page.
5. `section#taller.h-lab` — title only, no lead text (owner's choice); one card per upcoming game (`.h-lab__item`), only illustrative, no process content (owner's choice).
   Sentido Figurado ("¡Próximamente!" sticker, → its landing), Last of the Wilds (→ `taller/last-of-the-wilds/`), both "En desarrollo", and a locked "???".
   To add a game copy an item; the grid wraps by itself.
6. `section#nosotros.h-about` — owner's text (tú form) + Kori's photo as a taped polaroid over a terracotta card. No red "Jefa" badge on it.
7. `section#valores.h-values` — "Creemos en": Imaginar / Crear / Compartir as terracotta stops on the board path (path hidden under 52rem).
8. `section#contacto.h-contact` — Correo (mailto:info@korilabscr.com), WhatsApp (wa.me/50670206822, generic chat icon, not the WhatsApp logo), Instagram.
9. `footer.site-footer.h-footer` — links to `/envios/` and `/privacidad/`.

### PINTO — `juegos/pinto/index.html` (`<html class="no-js">` → `js`, CSS: `styles.css` + `pinto.css`)
Fonts: **Poppins** (display/headings) + **Saira** for body text on every PINTO page (`--font` is overridden in `.pinto`); Istok Web only for the small spaced labels (`.p-eyebrow`, `.p-soon`, `--label-font`). Every PINTO page has its **own header, not Kori Labs'**: PINTO logo on the left (`.home-link.p-brand` → `/juegos/pinto/`), nav (`.p-nav`) Inicio (→ `/juegos/pinto/`) / Instrucciones (→ instrucciones/) / Temporada (→ modos/temporada/) — each opens its own page, no same-page anchors (owner's choice) — then `.p-nav__extra` = a "Kori Labs" pill with the cat (`.p-kori`, → home page) + Instagram; `aria-current="page"` on the current one. After the nav, a red "Comprar" pill (`.p-nav-buy`, → `comprar/`) stays visible at every size, next to the hamburger on phones; every PINTO page has it except the purchase page. Under 62rem the nav collapses behind a hamburger (`.p-menu-btn`, dropdown panel; `menu.js` adds `.p-header--js`, toggles `.is-open`, closes on link tap / Esc / outside tap; without JS the button stays hidden and the nav wraps); PINTO favicon set in `img/favicon/` (dark tile with the logo's "P" + red swoosh); Kori Labs appears only as the header pill and in the footer ("© 2026 · PINTO es un juego de Kori Labs", bold cream link to the home page, no underline until hover — the red underline looked like a spell-check mark). Goal: PINTO should feel like its own site. The hero also has a gold "Jugar Modo Temporada" button (`.p-season-cta`, → `modos/temporada/`) between the facts and the seal — HIDDEN (`hidden` attribute) during the preorder because nobody owns the game yet; the owner will bring it back, so keep the markup. Section ids: `#cartas` (Cartas de ritmo), `#modos` (Modos de juego). Sections: `p-hero` (title + `#box-stage`/`#box3d` 3D box),
"Acerca de PINTO", "Cartas de ritmo" (ritmo-1…8), "Cartas especiales" (banderas, rebufo, vuelta rápida),
`p-cta` "Asegura tu lugar en la parrilla" ("Comprar" → `comprar/` + Instagram buttons). Script: `box3d.js` (deferred).
**On sale (18 Dec 2026, the preorder is over):** the preorder bar, the `#preventa` section and the box price sticker were removed. The
red text `.p-presale` "¡Ya disponible!" (not a link) sits above the eyebrow, and under the facts `.p-buy` has one big "Comprar" button
(`.p-button--buy` → `comprar/`). No prices in the hero (owner's choice): they live on the purchase page. Payment details (SINPE) are sent
privately by WhatsApp and never published on the site.
After the hero: one section "Acerca de PINTO" (`.p-how`, Dec 2026: merged the old "Acerca de PINTO" and "Cómo jugar"; owner's choice):
what the game is + what a turn feels like, no setup steps (those live on instrucciones/), a looping Ritmo-card speedometer SVG and a cream
"Ver instrucciones" button. Naming standard: "Acerca de [juego]" = what it is, "Instrucciones" = how to play. Then "Cartas de ritmo", "Cartas especiales" (image + name only,
`.p-specials--compact`), then a "Modos de juego" section
(Modo Carrera Única / Modo Temporada, icons `img/icono-bandera-cuadros.svg` / `img/icono-trofeo.svg`) sits before the CTA.
The Modo Temporada card (here and in instrucciones/) is `.p-mode--featured`: gold border + inline "★ Recomendado" badge
in the header row (wraps under the title, never overlaps) + gold "Ir a modo temporada →" button (`.p-season-cta.p-mode__play`) to `modos/temporada/`.
No subscribe button / score-sheet offer in the mode cards (owner removed it).
Game facts (players, 5–15 min, 10+, card names, rules wording) must stay consistent between the home
card, this page, `instrucciones/` and `reglamento.pdf` v1.3.

### PINTO purchase page — `juegos/pinto/comprar/` (CSS: `styles.css` + `pinto.css` + `pinto-comprar.css`)
No server and no cart: the checkout builds a WhatsApp message and opens `wa.me/50670206822`. Standard store flow (Dec 2026, owner's request;
no numbered steps, no "+ envío" next to the price), two views in one page switched by `comprar.js` (hash, so the back button works):
1. **Product** `#pc-product`: gallery (`.pc-slide` + `[data-slide]` thumbnails: five rendered pictures in `img/producto/` + a video: frente (box at a three-quarter angle, same view as assets/pinto-caja.webp), contenido, mazo (box on a floor covered with face-down cards; decorative, more cards than one deck), partida, informacion (flat label, not a photo: dark square with a white border holding the seal, icons and text exactly as designed on the box back; owner's choice, he rejected photo-like versions and a nutrition-table layout), giro.mp4 (last slide: play button, the box makes one full turn on a thin light turntable with small tick marks that turn with the box (one red; without them the base looked still) — owner: keep it simple, no checkers —, silent, `preload="none"`, poster giro.webp, 60 fps so it looks smooth) — slides sit in a native scroll-snap track (`.pc-track`): swipe on touch, arrows with a mouse, dots + thumbnails everywhere; no draggable 3D box here (owner's choice: dragging must always change the image). Thumbnails show no visible names, only the "Imágenes con fines ilustrativos" note (owner's choice); all on a grey studio background (owner's choice; his own photos will use a wooden table); replace them with real photos under the same names, 1200×1050. Owner: never show every card flat here, people could print them), name, price (`.pc-price`, unit price × quantity, updates with the stepper; owner's choice), quantity stepper (1–20), "Comprar", facts.
2. **Checkout** `#pc-checkout` (`#pedido`): "Tus datos" (name, phone), "Entrega" (radio cards; `SHIPPING` in `comprar.js`, one charge per order): Correos de
Costa Rica (₡2.000, chained province → canton → district selects from `ubicaciones.js`, postal code auto-filled as province(1)+canton(2)+district(2)
and editable, exact address; plus cédula/DIMEX and email, asked only for Correos because the label needs them) or Uber Flash (cost by Uber's rate, province + canton); "Pago" (SINPE Móvil only, details sent by WhatsApp, never published);
sticky "Resumen" + "Hacer pedido por WhatsApp" (validates, then shows the "¡Ya casi!" panel with a fallback WhatsApp link).
"Entregas Kori Labs" and "Puntos de encuentro" were removed on 19 Dec 2026 at the owner's request.
Price lives in `PRICE` (₡6.000) and also in the HTML of `.pc-price`: change both together. One-line inputs and selects share a fixed 3rem height so paired fields line up in Safari too.

### PINTO instructions — `juegos/pinto/instrucciones/index.html` (CSS: `styles.css` + `pinto.css`)
Target of the QR printed in the rules leaflet, so it's the first page a player sees after buying the game: it opens as a
light **welcome page** and the rules summary sits below it. Keep the top short (no rules dump, no sign-ups or pop-ups).
Order: `.p-welcome` (centered "Cómo Jugar" title with the PINTO logo under it, short text, fan of 5 cards), `#recursos` (`.p-paths`: four
numbered cards with a colored top bar and a dotted "track" line under them on desktop: Guía rápida → `#guia`,
Tutoriales → `../tutorial/`, Reglamento → `../reglamento.pdf`, new tab (button label is just "Reglamento"); Modos de juego → `#modos`, marked `.p-path--new` with a "¡Nuevo!" tab on its top border and a
"Con marcador de temporada" line), then `#guia` "Guía rápida" (intro + `.p-gnav` index: one tile per section with a colored icon, name and arrow) followed by the summary of the official rules (Nov 2026 phone leaflet),
not a copy — never add rules that aren't in the official text: `#preparacion` (5 steps incl. "Banderazo de salida" = who starts and how the direction is set, + deck table as a rounded panel `.p-table--panel`),
`#desarrollo`, `#reglas` (rule cards `.p-rcard`: mini card illustration on the tutorial's wooden table + title + short
text + "Ver tutorial" link; the art per rule is hand-picked in the HTML), `#especiales` (leaflet order: attack cards, then defense), `#referencia` ("Qué carta puedo jugar": table with card images; same content as the tutorial's #que-jugar — keep in sync),
`#modos` (stacked, same order and layout as the PINTO page); every rule and special card links to its tutorial subsection ("Ver tutorial").
Minimal closing `.p-finish` ("¡Que comience la carrera!" · "PINTO · Un juego de Kori Labs" · "Conoce más de PINTO").
The score sheet gift is never linked directly (it was only sent to newsletter subscribers; the form is gone). There are no real videos yet
(the "videos" are the tutorial animations); don't invent video links.

### PINTO season scorekeeper — `juegos/pinto/modos/temporada/` (CSS: `styles.css` + `pinto.css` + `pinto-temporada.css`)
Single-page vanilla JS app (`temporada.js`, renders into `#ps-app`). Hero: trophy icon + title (no "PINTO" eyebrow — the header already carries the PINTO logo), "Modo Temporada" (not "Campeonato de Grandes Premios"). Visitor text says **"carrera"**, never "Gran Premio"/"GP" (owner's choice); points per position are shown as tiles (`.ps-pts`) in setup and on each race screen. Each country has a simplified inline SVG flag (`FLAGS` in `temporada.js`, 30×20; no emoji flags, they don't render on Windows) on the race screen, in the race history and in the saved-seasons list. Screens: home (new season, resume by code, list of
seasons saved on this device) → setup (2–6 players, Modo escudería toggle right under the player count, names — required and unique, compared
ignoring case/accents/extra spaces; inline error + aria-invalid —, Temporada Flash 3 / Corta 5 / Regular 8 / Larga 12 / Completa 15 carreras — owner's names, not the rulebook's; no country list on the cards — then "Carreras especiales": Normal / Puntos dobles / Puntos extra) → one screen per Gran
Premio (tap players in finishing order; the last one is filled in automatically; standings + GP history; "Corregir el último
Gran Premio") → final podium. Race pool (Nov 2026, owner's list): Australia, Estados Unidos, Arabia Saudita, Italia, Brasil, España, Mónaco, Singapur,
Canadá, Bélgica, China, Japón, México, Gran Bretaña, Qatar — shown by host city (`CITY`: Melbourne, Las Vegas, Yeda, Monza,
São Paulo, Madrid, Montecarlo, Singapur, Montreal, Spa, Shanghái, Suzuka, Ciudad de México, Silverstone, Lusail), country under
the city on the race screen. Each new season draws its races at random (`drawRaces`) and stores the country keys in `s.gps`.
Seasons saved before Nov 2026 have no `s.gps`: they keep `LEGACY_GPS` (old fixed order with Países Bajos/Inglaterra), the old
10-race `clasica` season (hidden in setup) and special races every 5th race — don't break them. Points (official rules) 2 players 3/1 · 3 → 5/3/1 ·
4 → 5/3/1/0 · 5 → 7/4/3/2/1 · 6 → 7/4/3/2/1/0. End-of-season ties (owner's rule): most 1st places, then most 2nd, 3rd…,
then best result in the last GP; still tied = shared place. Optional house rules picked in setup (owner's
rules, not in the rulebook): **Modo escudería** (only 4 or 6 players; everyone races alone but players 1+2, 3+4, 5+6
form a team that adds up points; teams default to "Escudería Pura Sangre" (red), "Silver Team" (silver) and "Nitro Racing"
(blue) — a wink at real F1 teams without their names or brands, keep it that way. Team names are fixed (with 4 players
only the first two); players just type their names into a team; standings show teams + drivers; team tiebreak uses the members'
positions and the best member result in the last GP) and **Carreras especiales** (`SEASONS[k].special`: Flash 3 · Corta 5 · Regular 4, 8 · Larga 4, 8, 12 · Completa 3, 6, 9, 12, 15),
either **Puntos dobles** (`s.double`, everyone ×2) or **Puntos extra** (`s.extra`, the winner adds `BONUS` = 5); tiebreak
position counts are not affected. **Animations** (skipped entirely with prefers-reduced-motion; every overlay `.ps-fx` can be skipped by tap, Esc or
"Saltar"): season start = five red start lights then "¡Comienza la temporada!" + first race (owner dislikes "¡Arrancan!"); after
each race = winner of that race, then the next race with a big static flag (no waving); after the last race = winner,
then straight to the podium reveal (no "bandera a cuadros" step)
(3rd, 2nd, "Y el campeón de la temporada es…", then 1st with confetti; "Ver resultado" skips; "Ver el podio otra vez"
replays). Reopening a finished season by code shows the podium without the reveal. **No server:** each season is saved in localStorage as
`pinto-temporada:<CODE>` (4 chars, no 0/O/1/I/L) and the URL hash `#CODE` reopens it after a reload. If storage is blocked the page says progress won't survive a reload.
**Live spectators:** while a season is open, the creator's browser broadcasts it through PeerJS 1.5.4 (lazy-loaded from jsDelivr,
same library the disabled `demo/multijugador/` used; peer id `korilabs-pinto-temporada-<code>`). `?ver=CODE` (or typing a code that
isn't saved on this device into "Retomar o seguir una temporada") opens a read-only live view: no result entry, no undo, no
rematch, nothing saved locally; it plays the same race/podium overlays when a result arrives and keeps reconnecting while the
creator's page is closed or asleep ("En pausa"). The creator gets an "Espectadores" pill in the top bar (viewer count) that opens a
panel with the link (Copiar / Compartir). Data received from peers is validated (`cleanSeason`). Host error handling (Nov 2026 fix): only broker/server errors reconnect or restart the host peer; per-spectator errors (`webrtc`, `peer-unavailable`…) are ignored so one failing phone can't drop everyone; viewers wait 20 s for a link to open before retrying. `?transporte=local` = multi-tab
test mode (BroadcastChannel; tabs always watch with `?ver=`). **Evolution charts** (`.ps-evo`, after standings + races on the race,
final and spectator screens, from the first result): "Puntos" (cumulative points line chart from "Inicio") and "Posiciones" (bump chart
of the standings after each race, same tiebreakers), Escuderías/Pilotos switch in Modo escudería, "Carreras como líder" summary,
legend + end-of-line labels, crosshair tooltip (pointer and arrow keys); no table view (owner removed it). Inline SVG drawn at the
container's real width (`drawChart`, redrawn on resize); colors are the player/team colors.

### Privacy — `privacidad/index.html` (CSS: `styles.css` + `home.css` + `legal.css`)

## Design tokens

- `css/styles.css` `:root`: `--forest #1f4f37`, `--cream #f7f3ea`, `--cream-dim`, `--peach #fee4c1`,
  `--line`, `--font` (Istok Web + system stack), `--gutter`.
- `css/home.css` (`.home`): brand kit `--verde #0f3f2e`, `--verde-medio #1f4f37`, `--mesa #399e5a`, `--crema #f7f3ea`, `--terracota #d1603d`, `--roble #4a2f1b`,
  `--verde-suave` / `--crema-suave` (secondary text), plus `--bar`, `--radius`, `--side`. It remaps the `styles.css` tokens; cream sections flip them.
- `css/pinto.css` redefines its own palette (`--asphalt*`, `--cream`, `--red`, `--display: Poppins`) and
  box dimensions `--bw/--bh/--bd` (box ratio 758 × 1057 × 244 — keep it if box images change).
- **Buttons vs labels (owner's pick, Dec 2026, home + PINTO):** anything you can tap is a pill **with fill** (main color, or `--soft` for secondary ones: `.h-btn--soft`, `.p-kori`, header icons, hamburger); labels and data (facts, "En desarrollo", "Recomendado") are pills with **only an outline** (`--edge`), never filled, never links. "¡Ya disponible!" (`.h-soon`, `.p-presale`) is the exception: big red italic text with no capsule. Don't add outline-only buttons.
- Buttons are pills (`h-btn`, `p-button`, `p-button--cream`); don't use red-underlined text links as buttons.
- Class prefixes: `h-` home, `sf-` Sentido Figurado demo, `sfp-` Sentido Figurado landing page, `sfc-` Sentido Figurado score counter, `p-` PINTO, `pd-` PINTO demo, `pt-` PINTO tutorial, `ps-` PINTO season scorekeeper, `legal__` privacy, BEM-ish (`block__elem--mod`).
  Utility: `.visually-hidden`, `.accent`.
- Every CSS file has a `prefers-reduced-motion` block; keep animations behind it.

## Rules & gotchas

- **Cache busting:** CSS/JS/image links carry `?v=N`. When you change a file, bump its `N` **in every
  page that links it** (e.g. `home.css` is linked from `index.html` *and* `privacidad/index.html`).
  Current: `styles.css?v=2`, `home.css?v=28` (index, privacidad, envios, taller/pinto and taller/last-of-the-wilds), `js/header.js?v=1` (same pages), `camino-*.svg?v=1`, `iconos/*.svg?v=1`, `og-korilabs.jpg?v=4`,
  `pinto.css?v=45`, `pinto-comprar.css?v=6`, `comprar.js?v=8`, `img/producto/` renders `contenido.webp?v=5`, `mazo.webp?v=2`, `partida.webp?v=4`, `informacion.webp?v=4`, `frente.webp?v=1`, `giro.webp?v=1`, `giro.mp4?v=1`, `ubicaciones.js?v=1`, `kori.webp?v=1`, card images `?v=7` (also `VER` in `demo.js` and `multi.js`), `pinto-demo.css?v=18`, `pinto-engine.js?v=14`, `demo.js?v=21`, `multi.js?v=5`, `legal.css?v=2`, `pinto-tutorial.css?v=16`, `tutorial-data.js?v=21`, `tutorial.js?v=23`, `pinto-temporada.css?v=14`, `temporada.js?v=13`, `sf-demo.css?v=7`, `sf-engine.js?v=4`, `sf-online.js?v=8`, `contador.js?v=1`, `sentido-figurado.css?v=4`, landing-only images and the light seal `?v=1`, Sentido Figurado images `?v=2` (figures; `VER` in `sf-online.js` is `?v=3`, `logo.svg` in the demo page) — Dec 2026 card redesign: `pregunta-*.webp` and `reverso-veredicto.webp` `?v=2`, `reverso-figuras.webp` `?v=3`, `og-sentido-figurado.jpg?v=3`, `img/cartas/v3/*.webp?v=1`, `caja-reverso.webp?v=2` (SF; question card on the box back updated), PINTO favicons `?v=1`, `menu.js?v=1`, `box3d.js?v=2`, `favicon.svg?v=2`, `sello-hecho-en-costa-rica.svg?v=3`, box faces `?v=3` (caja-reverso `?v=4`, re-cut from the owner's Pinto_caja_ARTE.svg: back panel x 1282, y 430, 757×1057 at 1 unit = 1 px).
- **Relative paths everywhere** (`../../css/…`). Pages live in folders as `index.html` so URLs are clean
  (`/juegos/pinto/`). New pages: create `folder/index.html`, copy the head/header/footer of a sibling page.
- **Sender (newsletter):** removed from the site in Nov 2026 (no script, no form). The account and form `dNk3wL` still exist in Sender; the old markup is in git history.
- **Never break public URLs:** `/juegos/pinto/instrucciones/` (printed QR), `/juegos/sentido-figurado/instrucciones/` (leaflet QR), `/juegos/sentido-figurado/contador/` (printed in the leaflet), `/juegos/pinto/modos/temporada/` (season codes live in its URL hash), `/pinto/reglas/`,
  `/regalos/pinto-modo-temporada.pdf` (sent in emails), `/privacidad/`, `/envios/`. `reglamento.pdf` is only reached
  through the instructions page, so it may move — just update the "Reglamento" card there.
- **Share previews:** `og-korilabs.jpg` / `og-pinto.jpg` are 1200×630; regenerate if headlines change.
  Absolute `og:url` / `og:image` / canonical use `https://korilabscr.com/…`.
- **Accessibility:** keep `aria-labelledby` on sections, `alt` text (Spanish), visible focus styles,
  external links with `target="_blank" rel="noopener noreferrer"` plus a visually-hidden "(se abre en una
  pestaña nueva)".
- **Assets:** prefer `.webp` for images; keep files small (no build step will optimize them).
- **Digital card art never shows the special-card description.** The printed special cards (Turbo, Banderas,
  Vuelta Rápida) carry a description paragraph that is unreadable on screen, so every card image used on the
  site and in the demos must be the version **without** it. The rules text lives elsewhere: the special-card
  tips in the demos (`INFO` in `demo.js` / `multi.js`) and `juegos/pinto/instrucciones/`. When new card art
  arrives from Figma, remove the description layer (in the SVG export it's the large text shape in the band
  y≈708–800 of the 744×1039 card) before converting to WebP, and check the result visually.
  Exception: the purchase page renders (`img/producto/`) show the cards **as printed, with** the description
  (owner's choice, Dec 2026), because there people see the product they will receive.
- No dependencies to install. Don't add a framework, bundler or package.json without being asked.
  Only exception (approved by the owner): PeerJS 1.5.4 from jsDelivr, lazy-loaded by the Modo Temporada live spectators (it was first approved for the now-disabled `demo/multijugador/`) and loaded by the Sentido Figurado online demo.

## Before opening a PR

1. Serve locally and check the pages you touched at mobile (~375 px) and desktop widths, light and dark
   OS theme, and with reduced motion if you touched animation.
2. Bumped `?v=N` for every changed CSS/JS file on every page that links it.
3. No broken relative links (`grep -rn 'href=\|src=' <file>` on new pages).
4. Visitor-facing text in Spanish; commit/PR text in English.

## Keeping this file current

If you add/move/remove pages, CSS files, scripts, tokens or public URLs, update the directory map and
the relevant section here in the same PR, so the next agent doesn't have to rediscover it.
