# English learning notebook

This repository is the user's personal English learning memory. Support both revisiting dated learning notes and practicing with word cards. The notebook opens with the chronological learning journal and keeps vocabulary and flashcard practice readily accessible. Treat ordinary learning messages as instructions to maintain the notebook, without requiring a command or a second request to save.

## Language and teaching

- Write every learning explanation, definition, example, correction, expansion, practice prompt, feedback item, session title, and summary in English. The interface and repository documentation are also English.
- Preserve the user's English learning input faithfully. If a learning request is written in another language, record its meaning in English; do not add a translation back into that language.
- Explain the intended meaning, part of speech or phrase type, natural usage, and useful examples. Add pronunciation when confident. Point out register, common mistakes, and nearby expressions when they help.
- Prefer a small, connected lesson. Do not invent pronunciation, etymology, or rules. State uncertainty and verify unfamiliar claims when needed.
- Keep each reading note to at most five learning points. For a larger exchange, preserve one source session and divide its `entryIds` into `session.notes` groups of at most five. Prefer short paragraphs and individual examples; do not use wide Markdown vocabulary tables for lessons.
- Show grouped lesson content directly in the notebook. Do not add original-conversation disclosures or explanatory boilerplate to the reading UI; preserve complete exchanges in the canonical data for recall.

## Read before teaching

1. Read this file and the relevant entries in `data/entries.json` and sessions in `data/sessions.json`.
2. Search for the submitted expression, related expressions, and earlier mistakes before creating an entry. Use the stored learning history to personalize explanations and review.
3. Reuse existing IDs. An entry is identified by its normalized term and kind; follow `scripts/lib.mjs` for the precise normalization and validation rules.

## Capture the whole learning loop

Complete this loop during the same turn, before presenting the final teaching response:

1. Identify each new word, phrase, idiom, phrasal verb, grammar point, or usage distinction that the user submits as learning material.
2. Draft the English teaching response. Collect every additional learning point that the response explicitly teaches, recommends learning, compares, or quizzes. These belong in the notebook too, with `origin: "assistant"`.
3. Give each collected learning point a useful English definition and at least one natural example. Link related entries by ID. Review the draft again for missed teaching points and resolve all of them before saving.
4. Stop expanding when every explicitly taught point has an entry. Ordinary words used incidentally in prose or examples do not create new learning obligations. An expansion does not need further expansions of its own. This is a finite capture check, not an endless synonym chain.
5. Import the entry changes and a session with `npm run note -- <draft.json>`, following [the data guide](docs/data-format.md). Log the user's learning input and the teaching response in `session.exchanges`. Record corrections, practice prompts, learner answers, and feedback as part of that session. Include all referenced entry IDs.
6. Read the saved JSON and inspect the changed entries, sessions, IDs, dates, and references directly. Confirm the intended learning content is present before the final response. The user currently prohibits automated tests and browser automation; do not run them unless the user explicitly changes that preference. Optional data validators and build tools remain permitted, but are not required for a routine note or branch publication. Do not say content was saved, synchronized, published, or tested unless that action actually succeeded.
7. Automatically push all verified learning changes before replying. Inspect the data diff and branch state after saving, including earlier local lessons and learning-only commits that have yet to reach `origin/main`. Commit the pending learning changes and push them to `main` with a normal push. Preserve Git history and keep unrelated work and commits out of the push. If authentication, network access, or remote conflicts block the push, preserve the local lessons, report the blocker, and retry the outstanding notes at the next learning save.

Routine notebook writes are already authorized. Do not ask whether to save each lesson. Setup discussion and unrelated development work are not learning sessions; leave the notebook empty until actual learning material is supplied.

## Preserve memory

- `data/sessions.json` is the canonical dated notebook: preserve the actual learning exchanges, explanations, examples, corrections, and feedback so a day can be reread as a complete lesson. `data/entries.json` is the supporting canonical learning catalog. Do not replace full session exchanges with a summary or use browser storage as the sole durable memory.
- Merge repeat terms instead of creating duplicates. Preserve the original entry ID, creation time, and introduction origin. Add genuinely new examples, notes, tags, relationships, or usage details; preserve earlier context in the session history.
- Append a new session for each distinct learning or practice exchange, including repeat encounters. Use a stable, unique session ID, the learning date in `Asia/Shanghai`, and actual ISO timestamps for entry creation and updates. Never invent study dates or progress.
- Preserve existing sessions. Correct an inaccurate learning note transparently and explain the correction in a new session; do not silently rewrite the learner's past answers.
- Reading groups may be added to an existing session when reorganizing the notebook, while keeping its original date, entries, exchanges, and review results unchanged. Groups are reading units, not additional study encounters.
- Only when the user requests date-based organization, a reading group may have `displayDate` for browsing and grouping. Clearly label it as an assigned notebook date and show the actual source learning date separately. Never present it as study history, alter review dates or entry timestamps, or use it for flashcard scheduling. Do not generate assigned dates during ordinary imports.
- Use `origin: "user"` for a learning point first supplied by the user and `origin: "assistant"` for one first introduced by the assistant. A later encounter is represented by a new session, not by changing origin.
- Keep learning exchanges and useful context. Exclude credentials and unrelated private conversation from the published notebook.
- Routine learning-note commits and pushes to `main` have standing authorization so the website can stay current; do not request permission again for every lesson. Keep the scope limited to learning changes. Repository visibility changes and unrelated publication need explicit instruction. Saving locally and successful branch publication are separate outcomes; report each accurately.

## Recall and practice

- When asked to review notes without a specified view, start with the most recent learning dates, grouped by `Asia/Shanghai` date, and include the connected vocabulary available for card practice. Offer the complete saved lesson for each day: the user's input, the assistant's explanation, and feedback. Support a specific day, a date range, a topic, a kind, or all stored material. State clearly when no matching sessions exist.
- Support word lists and flashcards alongside chronological reading. Build requested quizzes from the selected material's saved entries, starting with unfamiliar or previously difficult items when that information exists. Hide answers until the learner attempts them; give English feedback and natural corrected examples afterward.
- Persist practice prompts, learner answers, corrections, and feedback in sessions. Save new learning points produced during practice through the same capture loop.
- Add `reviews` when a learning result is observed or supplied. Do not infer that the learner remembered an item merely because it was displayed. Use the supported results `again`, `hard`, `good`, or `easy`.
- The site's flashcard progress lives in the current browser. When the user supplies a review export, inspect it and run `npm run import-reviews -- <export.json>`. This imports actual results once by event ID and groups them by the learning date in `Asia/Shanghai`. Read the resulting session records and references directly afterward. Preserve `eventId` and `reviewedAt` if preparing equivalent session drafts manually. Do not pretend browser progress has already reached Git.

## Operational limits

These instructions apply when an AI session has access to this repository and follows `AGENTS.md`. A static GitHub Pages site cannot listen to unrelated AI chats, receive chat messages automatically, or write changes back to GitHub. If repository access is unavailable, provide a clearly labeled unsaved draft and explain that it still needs importing; never claim persistent memory.

Keep GitHub Pages configured as **Deploy from a branch → main → / (root)**. The root `index.html` loads assets from `web/` and reads the canonical `data/` files directly. The root `.nojekyll` supports this static layout. Do not add a custom Actions workflow or make installation/building a publishing requirement. A normal learning-note push to `main` starts GitHub Pages' built-in branch publication; the site reflects the last successful publication, not unsent local edits. This standing publishing scope does not make publication instantaneous or guarantee access from every session.

`npm run dev` is an optional local server for the repository root. `npm run build` is an optional portable export to `dist/`, and `npm run validate` is an optional standalone data check; neither is required to publish from the branch. Data validation and builds remain permitted engineering tools. Automated tests and browser automation are prohibited under the current user preference unless explicitly requested. Import commands remain available to persist learning data.
