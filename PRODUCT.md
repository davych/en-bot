# en-bot

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

A personal English learner who introduces words and phrases in AI conversations and returns to revisit what they learned.

## Product Purpose

Turn the learner's inputs, AI explanations, useful expansions, and practice feedback into a lasting, browsable English notebook. New learning points should be captured in the repository during the same conversation.

## Operating Context

AI sessions with repository access maintain structured entries and dated sessions. GitHub Pages uses the existing **Deploy from a branch → main → / (root)** configuration. Root `index.html` loads assets in `web/` and reads canonical learning files in `data/` directly; `.nojekyll` keeps the static root layout. GitHub Pages' built-in branch publication follows pushes to `main`. The initial publication and routine learning-note commits and pushes have standing authorization; unrelated work and repository visibility changes do not. Git history provides an audit trail.

## Capabilities and Constraints

- All learning explanations, examples, and interface copy are English.
- Preserve the learner's inputs and the assistant's teaching with explicit provenance.
- Search and filter saved entries, inspect explanations and related ideas, revisit chronological sessions, and practice recall.
- Read vocabulary in notes of at most five learning points, with structured definitions and examples. Larger actual exchanges retain their complete source conversation and use smaller reading groups without inventing additional study sessions.
- No background connection to unrelated AI conversations. No browser-to-GitHub writes or embedded credentials.
- Publication requires no dependency installation, build step, or custom Actions workflow. It follows a normal push and successful built-in branch publication; it is not instantaneous chat streaming. If access or remote conflicts prevent a push, retain local notes and report them as unpublished.
- Browser review progress is local until exported and explicitly imported into the repository.
- The user currently prohibits automated tests and browser automation unless explicitly requested. Optional data validation, builds, imports, and deployment remain permitted.

## Evidence on Hand

The repository initially contains no vocabulary or learning sessions. Never fabricate learning history or inflate counters with demonstration content.

## Implementation Assumptions

The implementation uses dependency-free HTML, CSS, and JavaScript for a small personal notebook. Both dated notes and flashcards belong in the experience. `npm run dev` optionally serves the root locally; `npm run build` optionally produces a portable `dist/` export, which is not needed for branch publication. Routine learning updates save locally and are committed and pushed within the standing learning-note scope when access is available; no force-push or unrelated work is included. Stack and visual implementation are reversible engineering choices.

## Product Principles

- Capture new learning before finishing a teaching turn.
- Enrich existing entries while preserving the history of each encounter.
- Put readable explanations and active recall within easy reach.
- Show honest empty, error, and unsynchronized states.
