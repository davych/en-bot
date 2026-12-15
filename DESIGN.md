# Notebook design

The notebook is a quiet place to reread a conversation and return to a useful word. Dated notes and flashcards are both central. The homepage leads directly from a compact title and practice link to search, a date filter, and a single-column journal with a maximum width of 960px. Navigation keeps vocabulary and flashcards readily accessible.

## Visual system

The default theme is slate and graphite: a visibly blue-gray canvas, lighter reading surfaces, and narrow silver highlights. Surface levels separate the page, cards, controls, and popovers without relying on near-black fills. Material comes from a grazing reflection on the raised surfaces. The layout and reading hierarchy remain unchanged.

| Token | Value | Purpose |
| --- | --- | --- |
| `--paper` | `#20252d` | Slate canvas |
| `--surface` | `#282e38` | Navigation and reading surfaces |
| `--surface-raised` | `#333c49` | Elevated graphite surfaces |
| `--surface-hover` | `#3d4858` | Hover surfaces |
| `--control` | `#252c36` | Inset input fields |
| `--ink` | `#edf1f7` | Primary text |
| `--muted` | `#bdc6d3` | Definitions, labels, and metadata |
| `--accent` | `#d9e5f5` | Links and action text |
| `--accent-dark` | `#f7faff` | Strong accent text and hover |
| `--line` | `#465161` | Quiet dividers |
| `--edge` | `#708198` | Control boundaries and upper edges |
| `--focus` | `#d9e5f5` | Keyboard focus |

Cards use a shallow graphite gradient with a narrow upper reflection. Primary buttons have a brighter upper edge and dark lower face; their text stays light in every state. Inputs, custom date and select controls, dialogs, empty states, rating controls, selection, scrollbars, favicon, and browser chrome all follow the slate theme. Amber is reserved for actual warning notices.

Georgia retains the notebook's reading voice in page titles, vocabulary, and flashcards. System sans-serif text keeps controls and longer exchanges clear. The base size is 16px; prose has a maximum measure of 70 characters. Secondary text remains readable on the brightest hover surface rather than fading toward black.

## Reading and practice

- The journal shows reading notes newest first, grouped by month. A note contains at most five learning points. Larger learning exchanges keep their full source session and persist ordered `notes` groups with stable IDs and individual English titles. Grouping does not create extra study encounters or duplicate review events. When the user requests assigned organization dates, optional `displayDate` controls the notebook's order, month headings, date stamps, and date filters. Those notes are labeled Notebook date, with the actual Recorded date shown separately; source learning dates and flashcard review timing remain unchanged.
- Collapsed notes show the day, title, learning-point count, and part number when grouped. Opening a note shows vertically stacked expressions with a term heading, type and pronunciation, definition, examples, and usage paragraphs. Thin dividers and whitespace separate expressions; there are no nested vocabulary cards or wide tables.
- The journal initially renders up to 12 notes. Show earlier notes reveals another batch of 12. Search and date filters cover all reading groups before limiting results. A group matches its own learning content rather than every word in the complete source conversation. Direct links open the requested note; legacy session links open its first group. Vocabulary history links point to the group containing the word.
- Open notes stay open while revealing earlier records or refreshing the data. Both canonical JSON files still load in full; batching and deferred rendering reduce page elements rather than download size. Navigation counters show reading notes, vocabulary entries, and due cards.
- The reading view displays the grouped vocabulary directly, without an original-conversation disclosure. Complete original exchanges remain in canonical data for recall and history. Supported Markdown in learning content is escaped and rendered as semantic paragraphs, emphasis, lists, quotes, headings, and code; table-shaped content becomes stacked labeled fields at every width.
- Welcome panels, dashboard-style margin statistics, publishing explanations, and repeated motivational copy are omitted so the saved learning takes priority. The three navigation counts and the refresh status retain the useful overview without duplicate panels.
- Vocabulary is a searchable alphabetical list, with English definitions and links to the original sessions.
- Flashcards reveal the explanation on request. A learner supplies the rating; simply viewing a card never counts as remembering it.
- The initial notebook stays empty until real learning material is supplied. Example prompts are labeled as prompts, and counts reflect actual records.
- The fixed desktop rail becomes a safe-area-aware four-tab bottom navigation in the compact layout (up to 960px, including phones in landscape). The brand and refresh control share a short, non-sticky top row. Game follows Flashcards on both layouts.

## Night Express

The Game tab opens a journey of up to five stops drawn from saved words, phrases, phrasal verbs, and idioms. Each stop shows a definition and, when the expression occurs verbatim, a sentence with a gap. Choosing letters or words in order moves the train along a curved viaduct. The Hint button places one tile. Each unaided, error-free stop earns a star.

The journey fills the workspace. A full-size WebGL 2 canvas continues behind the controls. Its camera frames the train in the space left by the prompt and the navigation. Drag the scenery or focus it and use the arrow keys to orbit. The camera button cycles through Follow, Side, and Aerial views. The expand button hides the notebook navigation until the learner toggles it again or presses Escape.

Phones keep the tiles within reach at the bottom in portrait. Short landscape screens put the scenery on the left and the puzzle on the right. Long explanations and results scroll inside the answer area. The scene respects display cutouts and the system motion preference.

The game loads the original models and shaders in `web/express/` on demand. It releases the graphics context on exit, stops rendering when idle or hidden, and retains the illustrated train if WebGL 2 is unavailable or the context is lost. The game needs no external assets or build step.

Shuffle replaces the current puzzle and the remaining stops while preserving completed stops. Each puzzle counts as seen when it appears. The game draws from unseen entries until the cycle ends. Browser storage keeps the seen list across reloads when available. Switching tabs within the notebook preserves the journey until a page reload.

After solving a stop, the learner can read the complete example or open the existing vocabulary dialog. At the end, the learner can replay just the stops that needed help. Replays leave the seen list unchanged. Game results leave flashcard ratings and scheduling unchanged.

## Phone reading

The phone is the primary reading device. Compact layouts prioritize explanations and examples rather than dashboard chrome, while preserving the desktop layout above 960px.

- Lesson prose and practice feedback use 18px text with 1.8 line height and explicit paragraph spacing; desktop lesson prose uses 16px. Term headings retain Georgia, while explanations use system sans-serif and a maximum measure of 70ch. Source Markdown is rendered for reading rather than displayed as literal formatting symbols. Vocabulary definitions use 17px text, summaries 16px, and recurring metadata at least 14px.
- Journal cards extend across the phone viewport with one safe-area-aware reading inset. This removes the previous nested gutters: at a 320px viewport, normal portrait prose has about 288px of usable width rather than 254px. Long terms and URLs can wrap without forcing horizontal scrolling.
- While a journal session is open, its original summary row sticks to the top of the compact viewport below the display safe area. The opaque row stays tappable to collapse the lesson and is bounded by its own session, so later rows are not permanently covered. Closing a pinned row immediately returns that collapsed record to view instead of leaving the reader far down the list. Desktop disclosure behavior is unchanged.
- Entry dialogs become full-screen reading surfaces with a persistent header and 44px close control, safe-area padding, dynamic viewport height, readable examples, and 70ch maximum measure. The header stays outside the independently scrolling content pane. Phone dialogs enter with a short translation rather than rotating a full-screen surface.
- Search and custom-control triggers have at least 48px height; chips and dialog actions have 44px targets. Practice ratings form an even two-column grid. Long export labels wrap rather than overflowing.
- In the compact layout, search, date, type, and practice-range controls are tucked into a 44px filter button beside the page title. An active-count badge keeps filtering visible without a persistent toolbar. Desktop controls remain inline.
- The filter button opens a compact bottom sheet with staged conditions, Reset, and Apply filters. Closing or cancelling discards edits; Apply updates the owning view after closing the sheet. Applying an unchanged practice range preserves the current card and deck. Background updates do not replace an open sheet or its draft.
- Custom calendars and menus use larger phone text and targets. Their positions account for the visual viewport, software-keyboard space, display cutouts, and the 72px bottom navigation. Short viewports retain internally scrollable dates and available calendar actions.
- Page content reserves bottom space for navigation and the home indicator. Re-tapping the current tab returns to the top. Background note updates announce availability without replacing an open lesson or entry dialog; explicit refresh can still update the view.
- Ordinary taps on phone lesson text do not create particle bursts, preserving reading and text selection. Controls retain visual feedback; the existing reduced-motion path remains available through the system preference.

These changes were checked through source review, static sizing and contrast calculations, syntax checks, and the portable build. Automated tests and browser automation remain disabled by the user's preference; physical-device rendering and touch behavior have not been verified in this session.

## Interaction details

Use visible focus outlines, semantic links and buttons, labeled search/date controls, reduced-motion support, and native disclosure elements for dated sessions. Entry dialogs support Escape and have a named close control. Feedback states distinguish unavailable data, empty notebooks, no search matches, and browser-only review storage.

## Custom selection and calendar controls

Vocabulary type, practice range, and journal date filters use custom controls from `web/controls.js` and `web/controls.css`. Styled button triggers open a single elevated slate popover; the browser's native select menu and date-picker interface are not displayed.

- Select menus show the selected option, support arrow keys, Home/End, typeahead, Enter/Space, and Escape, and close on outside interaction. Keyboard focus returns to the surviving trigger after selection, including when practice mode rebuilds its view.
- The date popover has an English month header, previous/next month navigation, a day grid, selected and current-day markers, and Today and Clear date actions. Dates are represented as calendar strings; Today follows Asia/Shanghai rather than the computer's local timezone.
- Calendar arrows move by day or week, Home/End move within the week, Page Up/Down change months, and Enter/Space selects a day. Month transitions clamp the focused day to valid calendar dates.
- Popovers clamp to the viewport and can open above the trigger when needed. They close before their owning view is replaced, and on outside clicks, Escape, or navigation. Ordinary inline controls dismiss on viewport movement; nested controls reposition with their filter sheet during keyboard and viewport changes. Internal calendar/menu scrolling remains available.
- A nested date or select popup mounts inside its owning filter dialog so it remains interactive while the background is inert. The first Escape closes the child; the next closes the sheet. Tab handoff stays inside the modal. Applying restores focus to the newly rendered filter button when needed.
- Custom controls and popup content are excluded from decorative click bursts. Focus outlines and selected states remain visible without motion.
- Mobile filter-sheet behavior and appearance live in `web/filters.js` and `web/filters.css`; the existing custom controls are reused rather than introducing native menus or a second set of filtering rules.

## Dialog motion and scroll stability

Word details and the filter sheet share `web/dialogs.js` and `web/dialogs.css`. Entry dialogs animate in over 320ms and out over 220ms; filter sheets rise and fade in over 300ms and leave over 200ms, with a matching backdrop transition. Closing stays visible until its exit finishes rather than disappearing immediately.

- Opening acquires a shared fixed-body scroll lock before native autofocus can move the page. The lock preserves the document's original position, inline styles, scrollbar space, and nested-modal ownership. Closing the last modal restores that position without smooth-scrolling the background.
- The locked body uses overflow clipping rather than creating another scrolling ancestor, so expanded notebook headings retain their sticky behavior behind a modal. The main notebook keeps its existing document scroll root.
- The page clips horizontal effect overflow and suppresses scroll chaining and edge overscroll. Word details scroll within their own content pane; filter fields, calendars, and menus remain independently scrollable. No global touchmove cancellation disables native momentum, text selection, or pinch zoom.
- Opening motion finishes immediately on interaction before nested controls calculate positions. Filter dialog geometry never receives a transform; its inner form provides the slide while the frame fades. Exit geometry is held stable while the software keyboard dismisses.
- Repeated close requests share one completion, reopening cancels stale completion, and route changes can close synchronously. Applying filters waits for exit before updating results. Native Escape/back handling, externally closed dialogs, reduced motion, and hidden pages release animations and locks safely.
- Related-word navigation resets the detail content to its start rather than inheriting the previous word's scroll position.

## Playful feedback

The motion direction draws from React Bits' Click Spark, Spotlight Card, and Tilted Card. The implementation is original, dependency-free JavaScript and CSS; the site remains a static notebook without a React runtime or external animation service.

- Effects are on by default without a visible switch. Legacy motion preferences no longer disable them; review storage is unchanged. System reduced-motion preference still provides an automatic static fallback, and focus, active, loading, and disclosure states remain usable.
- Clicking controls or non-editable page space produces a large silver-and-steel burst with two expanding shockwave rings and a brief center flash. Keyboard activation uses the control's center. Text selection and form controls are excluded; effects never capture pointer events or delay actions.
- Silver, steel, pearl, and graphite are used for transient particles. Fine-pointer hover adds a low-intensity white reflection to journal summaries and vocabulary rows, and a grazing specular sheen to the practice flashcard. Flashcard tilt reaches nine degrees; touch interaction does not simulate hover.
- Revealing an answer turns the flashcard dramatically into view. New cards deal into position; expanded lesson bodies and entry dialogs use shorter, interruptible transitions. Buttons rise on hover and compress on press; primary buttons catch a passing sheen. Routine interactions do not replay the page entrance.
- Good and Easy review ratings trigger 52- and 72-piece confetti bursts after the actual review action. Effects do not alter saved ratings, review intervals, or learning history.
- CSS lives in `web/motion.css`; the effect controller lives in `web/motion.js`. Decorative work stops when the page is hidden. Particles are temporary, with at most three concurrent burst groups and 160 transient effect elements; there is no permanent animation loop.

## Page drawing entrance

Entering the notebook is a precision drawing sequence measured from the actual interface. Silver seams trace the navigation divider, topbar edge, heading baseline, toolbar, and vocabulary separators; only real card surfaces receive rounded outlines. Thin 0.7px strokes and a small moving pearl highlight suggest reflected light on polished graphite. The broad neon glow and zigzag connecting routes are removed. Content is revealed in sync over roughly 1.5 seconds, then the SVG overlay is removed completely.

- The navigation shell starts drawing immediately at boot. Once learning data arrives, the active view draws its heading, toolbar, and first visible rows. Switching between notebook, vocabulary, and practice replays the content sequence.
- Switching sections starts at the top; direct lesson links immediately position and prioritize the requested record before measuring its outline, including records beyond the first batch.
- Search, filters, pagination, answer reveals, ratings, and background refreshes cancel any current entrance without replaying it. Practice retains its own flip and deal feedback.
- Outlines follow visible element bounds and are clipped to the viewport. The sequence animates a bounded set of elements, not the full history. The SVG is decorative, has no pointer hit area, and does not change layout or block keyboard focus.
- Content is visible by default, including when animation support is unavailable. Cancellation, interaction, reduced motion, hidden pages, scrolling, or resizing restore the static page and remove temporary effects. No preloader hides the notebook while waiting for data.
- The implementation is isolated in `web/entrance.js` and `web/entrance.css` and adds no dependencies or permanent animation loop.

## Delivery

The root `index.html` loads `web/` assets and reads `data/` directly. GitHub Pages publishes `main` from the repository root. No frontend build, external font service, package installation, or custom workflow is required.

Automated browser testing and automated test execution were stopped at the user's request. No rendered visual verification is claimed for this version.
