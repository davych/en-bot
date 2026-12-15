<h1 align="center">en-bot</h1>

<p align="center">
  A personal English notebook that turns conversations into lessons, flashcards, and a midnight train ride.
</p>

<p align="center">
  <a href="https://davych.github.io/en-bot/#notebook"><strong>Open notebook</strong></a> ·
  <a href="https://davych.github.io/en-bot/#vocabulary">Vocabulary</a> ·
  <a href="https://davych.github.io/en-bot/#practice">Flashcards</a> ·
  <a href="https://davych.github.io/en-bot/#game"><strong>Play Night Express</strong></a>
</p>

[![Night Express crossing a viaduct under the aurora in Follow view](docs/screenshots/night-express.png)](https://davych.github.io/en-bot/#game)

## From a conversation to a lesson

Open this repository in an AI coding assistant that follows [AGENTS.md](AGENTS.md). Start with an ordinary question.

> What does “scope creep” mean? Show me how to use it in a project meeting.

The assistant checks your earlier notes, explains the expression in English, and saves the exchange. If the expression comes up again, the new lesson links to the same vocabulary entry. You can revisit both conversations without losing the original context.

| When you want to… | Open | What you’ll find |
| --- | --- | --- |
| Reread a lesson | [My notebook](https://davych.github.io/en-bot/#notebook) | Dated notes with up to five learning points each. Search by text or pick a date. |
| Look up an expression | [Vocabulary](https://davych.github.io/en-bot/#vocabulary) | Definitions, examples, pronunciation when available, and links to related expressions and earlier lessons. |
| Check your recall | [Flashcards](https://davych.github.io/en-bot/#practice) | Reveal the note and rate your recall. **Shuffle** reorders only the cards you still have to rate. |
| Practice spelling and word order | [Night Express](https://davych.github.io/en-bot/#game) | Up to five stops built from your saved words and phrases. |

## Night Express

Read the definition, then tap the letters or words in order. **Each correct tile moves the train.** An example sentence with a gap gives you context when the saved expression appears in it verbatim.

Each new journey draws from words and phrases you haven't seen in this cycle. **Shuffle** skips the current puzzle and deals fresh stops while keeping the stars you've earned. The counter includes skipped puzzles. Once you've seen the whole collection, the next journey starts a new cycle.

Solve a stop without hints or mistakes to earn a star. At each stop, read the complete example or open the full note. At the end, you can replay just the stops where you needed help. Game scores leave your flashcard schedule unchanged.

<p align="center">
  <img src="docs/screenshots/side.png" width="49%" alt="Side view of the locomotive approaching a glowing star">
  <img src="docs/screenshots/aerial.png" width="49%" alt="Aerial view of the carriages following the curve of the bridge">
</p>
<p align="center"><em>Side and Aerial views. All three images are offline captures of the game’s 3D scene with the practice controls hidden.</em></p>

Drag to orbit the train or use the camera button to switch views. The expand button hides navigation. On phones, the puzzle sits below the train in portrait and beside it in landscape. An illustrated scene keeps the game playable when WebGL 2 is unavailable.

## Run locally

With Node.js 22 or newer, start the local server and open the address it prints.

```sh
npm run dev
```

No dependency installation or build is required. To change the port, run `npm run dev -- --port 4174`.

<details>
<summary><strong>Save lessons and import flashcard reviews</strong></summary>

The assistant needs repository access to save a lesson. The static website cannot read unrelated chats or write to GitHub. Lessons use the `Asia/Shanghai` time zone.

Import a draft using the [data format and example](docs/data-format.md). The importer merges repeat entries and checks references. Inspect the saved entries and session afterward.

```sh
npm run note -- /path/to/lesson.json
```

Flashcard ratings stay in the current browser until you export them. Give the export to a repository-enabled assistant or import it directly.

```sh
npm run import-reviews -- /path/to/review-export.json
```

Each review event is imported once, even when exports overlap. Other devices can read the imported history after publication.

</details>

<details>
<summary><strong>Publish with GitHub Pages</strong></summary>

In **Settings → Pages**, keep **Deploy from a branch → main → / (root)**. GitHub Pages serves the root `index.html`, `.nojekyll`, `web/`, and `data/` directly. No custom workflow is required.

After a learning save, the assistant verifies the records and pushes pending learning changes to `main`. If the push fails, the lessons remain local for the next save. The live site reflects the last successful Pages deployment.

**Privacy matters.** Published learning notes can be public. Keep credentials and unrelated private conversations out of the data.

See GitHub’s [branch publishing guide](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site#publishing-from-a-branch).

</details>

<details>
<summary><strong>Explore the source and optional tools</strong></summary>

| Path | Purpose |
| --- | --- |
| [AGENTS.md](AGENTS.md) | How the assistant teaches, records lessons, and preserves history |
| [DESIGN.md](DESIGN.md) | Visual system, interactions, and mobile layouts |
| [data/sessions.json](data/sessions.json) | Complete exchanges, dated notes, and imported review history |
| [data/entries.json](data/entries.json) | Shared vocabulary, examples, and usage notes |
| [data/schema.json](data/schema.json) | Record and import formats |
| [web/](web/) | Notebook, vocabulary, flashcards, and game interface |
| [web/express/](web/express/) | Train models, railway, landscape, camera, and WebGL shaders |
| [scripts/](scripts/) | Local preview, imports, validation, and portable export |

Run `npm run validate` to check the data or `npm run build` to create a portable copy in `dist/`. Both are optional. Automated tests and browser automation require an explicit request under the current project preferences.

</details>
