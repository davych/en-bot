# Notebook design

The notebook is a quiet place to reread a conversation and return to a useful word. Dated notes and flashcards are both central. The homepage leads directly from a compact title and practice link to search, a date filter, and a single-column journal with a maximum width of 960px. Navigation keeps vocabulary and flashcards readily accessible.

## Visual system

The default theme is glossy black: a near-black canvas, graphite reading surfaces, and narrow silver highlights. Material comes from the difference between a dark surface and a grazing reflection, not broad colored glow. The layout and reading hierarchy remain unchanged.

| Token | Value | Purpose |
| --- | --- | --- |
| `--paper` | `#090a0c` | Near-black canvas |
| `--surface` | `#121417` | Navigation and reading surfaces |
| `--surface-raised` | `#1c1f24` | Elevated graphite surfaces |
| `--surface-hover` | `#24282f` | Hover and selected surfaces |
| `--control` | `#0c0e11` | Inset input fields |
| `--ink` | `#eceef2` | Primary text |
| `--muted` | `#a1a7b1` | Definitions, labels, and metadata |
| `--accent` | `#d5d9e1` | Links and action text |
| `--accent-dark` | `#f6f7f9` | Strong accent text and hover |
| `--line` | `#30343c` | Quiet dividers |
| `--edge` | `#515964` | Control boundaries and upper edges |
| `--focus` | `#c8cfd9` | Keyboard focus |

Cards use a shallow graphite gradient with a narrow upper reflection. Primary buttons have a brighter upper edge and dark lower face; their text stays light in every state. Inputs, native date pickers, dialogs, empty states, rating controls, selection, scrollbars, favicon, and browser chrome all follow the dark theme. Amber is reserved for actual warning notices.

Georgia retains the notebook's reading voice in page titles, vocabulary, and flashcards. System sans-serif text keeps controls and longer exchanges clear. The base size is 16px; prose has a maximum measure of 70 characters. Secondary text remains readable on the brightest hover surface rather than fading toward black.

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
- Clicking controls or non-editable page space produces a large silver-and-steel burst with two expanding shockwave rings and a brief center flash. Keyboard activation uses the control's center. Text selection and form controls are excluded; effects never capture pointer events or delay actions.
- Silver, steel, pearl, and graphite are used for transient particles. Fine-pointer hover adds a low-intensity white reflection to journal summaries and vocabulary rows, and a grazing specular sheen to the practice flashcard. Flashcard tilt reaches nine degrees; touch interaction does not simulate hover.
- Revealing an answer turns the flashcard dramatically into view. New cards deal into position; expanded lesson bodies and entry dialogs use shorter, interruptible transitions. Buttons rise on hover and compress on press; primary buttons catch a passing sheen. Routine interactions do not replay the page entrance.
- Good and Easy review ratings trigger 52- and 72-piece confetti bursts after the actual review action. Effects do not alter saved ratings, review intervals, or learning history.
- CSS lives in `web/motion.css`; the effect controller lives in `web/motion.js`. Decorative work stops when the page is hidden. Particles are temporary, with at most three concurrent burst groups and 160 transient effect elements; there is no permanent animation loop.

## Page drawing entrance

Entering the notebook is a precision drawing sequence measured from the actual interface. Silver seams trace the navigation divider, topbar edge, heading baseline, toolbar, and vocabulary separators; only real card surfaces receive rounded outlines. Thin 0.7px strokes and a small moving pearl highlight suggest reflected light on black lacquer. The broad neon glow and zigzag connecting routes are removed. Content is revealed in sync over roughly 1.5 seconds, then the SVG overlay is removed completely.

- The navigation shell starts drawing immediately at boot. Once learning data arrives, the active view draws its heading, toolbar, and first visible rows. Switching between notebook, vocabulary, and practice replays the content sequence.
- Switching sections starts at the top; direct lesson links immediately position and prioritize the requested record before measuring its outline, including records beyond the first batch.
- Search, filters, pagination, answer reveals, ratings, and background refreshes cancel any current entrance without replaying it. Practice retains its own flip and deal feedback.
- Outlines follow visible element bounds and are clipped to the viewport. The sequence animates a bounded set of elements, not the full history. The SVG is decorative, has no pointer hit area, and does not change layout or block keyboard focus.
- Content is visible by default, including when animation support is unavailable. Cancellation, interaction, reduced motion, hidden pages, scrolling, or resizing restore the static page and remove temporary effects. No preloader hides the notebook while waiting for data.
- The implementation is isolated in `web/entrance.js` and `web/entrance.css` and adds no dependencies or permanent animation loop.

## Delivery

The root `index.html` loads `web/` assets and reads `data/` directly. GitHub Pages publishes `main` from the repository root. No frontend build, external font service, package installation, or custom workflow is required.

Automated browser testing and automated test execution were stopped at the user's request. No rendered visual verification is claimed for this version.
