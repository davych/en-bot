# Notebook design

The notebook is a quiet place to reread a conversation and return to a useful word. Dated notes and flashcards are both central. The interface uses a familiar reading order: navigation, page title, journal, and a small margin for context.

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
| `--wash` | `#ece8f6` | Selected navigation and introduction |
| `--line` | `#e4dfed` | Dividers |

Georgia provides the notebook's reading voice in page titles, vocabulary, and flashcards. System sans-serif text keeps controls and longer exchanges clear. The base size is 16px; prose has a maximum measure of 70 characters. Small labels are reserved for secondary metadata.

## Reading and practice

- Journal sessions appear newest first, grouped by month. Each session shows its day, title, summary, linked learning points, full exchanges, and actual practice feedback.
- Vocabulary is a searchable alphabetical list, with English definitions and links to the original sessions.
- Flashcards reveal the explanation on request. A learner supplies the rating; simply viewing a card never counts as remembering it.
- The initial notebook stays empty until real learning material is supplied. Example prompts are labeled as prompts, and counts reflect actual records.
- The fixed navigation rail becomes a compact horizontal navigation bar on mobile. Reading surfaces remain single-column at narrow widths.

## Interaction details

Use visible focus outlines, semantic links and buttons, labeled search/date controls, reduced-motion support, and native disclosure elements for dated sessions. Entry dialogs support Escape and have a named close control. Feedback states distinguish unavailable data, empty notebooks, no search matches, and browser-only review storage.

## Delivery

The root `index.html` loads `web/` assets and reads `data/` directly. GitHub Pages publishes `main` from the repository root. No frontend build, external font service, package installation, or custom workflow is required.

Automated browser testing and automated test execution were stopped at the user's request. No rendered visual verification is claimed for this version.
