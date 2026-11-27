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

- Effects are on by default without a visible switch. Legacy motion preferences no longer disable them; review storage is unchanged. System reduced-motion preference still provides an automatic static fallback, and focus, active, loading, and disclosure states remain usable.
- Clicking controls or non-editable page space produces a large multicolor burst with two expanding shockwave rings and a brief center flash. Keyboard activation uses the control's center. Text selection and form controls are excluded; effects never capture pointer events or delay actions.
- Purple, pink, cyan, and gold are used for transient particles. Reading text and the notebook's core palette retain their established colors. Fine-pointer hover adds a broad spotlight to journal summaries and vocabulary rows, and a glossy multicolor surface to the practice flashcard. Flashcard tilt reaches nine degrees; touch interaction does not simulate hover.
- Revealing an answer turns the flashcard dramatically into view. New cards deal into position; expanded lesson bodies and entry dialogs use shorter, interruptible transitions. Buttons rise on hover and compress on press; primary buttons catch a passing sheen. Routine interactions do not replay the page entrance.
- Good and Easy review ratings trigger 52- and 72-piece confetti bursts after the actual review action. Effects do not alter saved ratings, review intervals, or learning history.
- CSS lives in `web/motion.css`; the effect controller lives in `web/motion.js`. Decorative work stops when the page is hidden. Particles are temporary, with at most three concurrent burst groups and 160 transient effect elements; there is no permanent animation loop.

## Page drawing entrance

Entering the notebook is an authored drawing sequence: neon routes lead into outlines measured from the actual interface, and content is revealed in sync with the progressing strokes. A broad glow and a crisp purple, cyan, or pink line share each path. The sequence lasts roughly 1.5 seconds and then removes its SVG overlay completely.

- The navigation shell starts drawing immediately at boot. Once learning data arrives, the active view draws its heading, toolbar, and first visible rows. Switching between notebook, vocabulary, and practice replays the content sequence.
- Switching sections starts at the top; direct lesson links immediately position and prioritize the requested record before measuring its outline, including records beyond the first batch.
- Search, filters, pagination, answer reveals, ratings, and background refreshes cancel any current entrance without replaying it. Practice retains its own flip and deal feedback.
- Outlines follow visible element bounds and are clipped to the viewport. The sequence animates a bounded set of elements, not the full history. The SVG is decorative, has no pointer hit area, and does not change layout or block keyboard focus.
- Content is visible by default, including when animation support is unavailable. Cancellation, interaction, reduced motion, hidden pages, scrolling, or resizing restore the static page and remove temporary effects. No preloader hides the notebook while waiting for data.
- The implementation is isolated in `web/entrance.js` and `web/entrance.css` and adds no dependencies or permanent animation loop.

## Delivery

The root `index.html` loads `web/` assets and reads `data/` directly. GitHub Pages publishes `main` from the repository root. No frontend build, external font service, package installation, or custom workflow is required.

Automated browser testing and automated test execution were stopped at the user's request. No rendered visual verification is claimed for this version.
