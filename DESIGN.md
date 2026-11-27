# Notebook design

The notebook is a quiet place to reread a conversation and return to a useful word. Dated notes and flashcards are both central. The homepage leads directly from a compact title and practice link to search, a date filter, and a single-column journal with a maximum width of 960px. Navigation keeps vocabulary and flashcards readily accessible.

## Visual system

The palette and spacing are defined in `web/styles.css`:

| Token | Value | Purpose |
| --- | --- | --- |
| `--paper` | `#f8f7fc` | Page background |
| `--white` | `#ffffff` | Reading surfaces |
| `--ink` | `#29243b` | Body and heading text |
| `--muted` | `#70697f` | Secondary text |
| `--accent` | `#6250a1` | Navigation, focus, primary actions |
| `--accent-dark` | `#4d3a85` | Accent text and hover state |
| `--wash` | `#ece8f6` | Selected navigation and interaction states |
| `--line` | `#e4dfed` | Dividers |

Georgia provides the notebook's reading voice in page titles, vocabulary, and flashcards. System sans-serif text keeps controls and longer exchanges clear. The base size is 16px; prose has a maximum measure of 70 characters. Small labels are reserved for secondary metadata.

## Reading and practice

- Journal sessions appear newest first, grouped by month. Collapsed sessions show the day, title, and learning-point and review counts. Opening a session generates its summary, linked learning points, full exchanges, and actual practice feedback on demand.
- The journal initially renders up to 12 sessions. Show earlier sessions reveals another batch of 12. Search and date filters cover the complete history before limiting the visible results; direct links reveal and open the requested session even when it is older than the first batch.
- Open sessions stay open while revealing earlier records or refreshing the data. Both canonical JSON files still load in full; batching and deferred rendering reduce page elements rather than download size.
- Welcome panels, dashboard-style margin statistics, publishing explanations, and repeated motivational copy are omitted so the saved learning takes priority. The three navigation counts and the refresh status retain the useful overview without duplicate panels.
- Vocabulary is a searchable alphabetical list, with English definitions and links to the original sessions.
- Flashcards reveal the explanation on request. A learner supplies the rating; simply viewing a card never counts as remembering it.
- The initial notebook stays empty until real learning material is supplied. Example prompts are labeled as prompts, and counts reflect actual records.
- The fixed navigation rail becomes a compact horizontal navigation bar on mobile. Reading surfaces remain single-column at narrow widths.

## Interaction details

Use visible focus outlines, semantic links and buttons, labeled search/date controls, reduced-motion support, and native disclosure elements for dated sessions. Entry dialogs support Escape and have a named close control. Feedback states distinguish unavailable data, empty notebooks, no search matches, and browser-only review storage.

## Playful feedback

The motion direction draws from React Bits' Click Spark, Spotlight Card, and Tilted Card. The implementation is original, dependency-free JavaScript and CSS; the site remains a static notebook without a React runtime or external animation service.

- Enabled controls produce short, bounded click sparks. Keyboard activation uses the control's center; the effect never captures pointer events or delays the action.
- Fine-pointer hover adds a local lavender spotlight to journal summaries, vocabulary rows, and flashcards. Only the practice flashcard tilts, with a small angle so reading remains comfortable. Touch interaction does not simulate hover.
- Revealing an answer gives the flashcard a brief paper-turn transition. New cards, expanded lesson bodies, and entry dialogs use short, interruptible transitions. The previous full-page entrance on every render is removed.
- Good and Easy review ratings receive a small celebratory burst after the actual review action. Effects do not alter saved ratings, review intervals, or learning history.
- The topbar's Effects toggle remembers the visual preference separately from review data. System reduced-motion preference overrides playful motion, and static focus, active, loading, and disclosure states remain usable. Decorative work stops when the page is hidden.
- CSS lives in `web/motion.css`; the effect controller lives in `web/motion.js`. Particles are temporary, concurrent effects are bounded, and there is no permanent animation loop.

## Delivery

The root `index.html` loads `web/` assets and reads `data/` directly. GitHub Pages publishes `main` from the repository root. No frontend build, external font service, package installation, or custom workflow is required.

Automated browser testing and automated test execution were stopped at the user's request. No rendered visual verification is claimed for this version.
