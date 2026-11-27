# en-bot

A personal English notebook that grows with your AI conversations. Bring a word, a phrase, or a question; keep the explanation, connected expressions, examples, and practice history together, organized by the date you learned them.

All learning content is in English. The notebook starts empty: setup does not count as a lesson.

## Learn in an AI session

Open this repository in your AI coding assistant. [AGENTS.md](AGENTS.md) tells the assistant to retrieve earlier learning, teach in English, and save both your learning input and its response before finishing the turn. No special command is needed.

For example, you can say:

> Help me learn “follow through.”
>
> Show me my learning notes from this week, grouped by day.
>
> Quiz me on my saved vocabulary. Wait for my answers before explaining.

New learning points introduced by the assistant are saved too. Repeated expressions share an entry, while each new lesson or practice exchange adds to the history. The capture loop checks everything explicitly taught without recursively adding every word used in an explanation.

The assistant needs repository access for this to work. The website cannot capture conversations from other chats or save them to GitHub on its own.

## Browse and review

Revisit a date in the learning journal to reread your input, the assistant's explanations, examples, and practice feedback together. Dates use `Asia/Shanghai`. Use the vocabulary view to find related learning points, or open flashcard practice to test your recall. Dated notes and word cards are both part of the review experience. The frontend reads the same JSON records that the AI maintains.

Browser flashcard progress is local to that browser. Export your review history and give the file to a repository-enabled AI session, or import it directly:

```sh
npm run import-reviews -- /path/to/review-export.json
```

Each review is imported once, even if exports overlap. Local reviews are not automatically synchronized across devices; the imported results reach Pages with the next publication.

## Run locally

The published site needs no installation or build. For an optional local preview, use Node.js 22 or newer:

```sh
npm run dev
```

Open the address printed by the development server. To use another port:

```sh
npm run dev -- --port 4174
```

The server serves the repository root directly. Root `index.html` loads the files in `web/` and reads learning records from `data/`, using the same layout as GitHub Pages.

`npm run build` remains available as an optional portable `dist/` export containing root `index.html`, `web/`, and `data/`. `npm run validate` is an optional data check. Both are permitted engineering tools; neither is needed for branch publication. The current user preference prohibits automated tests and browser automation unless explicitly requested.

## Add a session

An AI can prepare a JSON draft and import it with:

```sh
npm run note -- /path/to/lesson.json
```

See [the data format and example draft](docs/data-format.md) for the exact structure. The import merges repeat terms and checks references before changing the notebook. Read the saved JSON afterward to confirm the content and links. You can also edit the JSON files directly and inspect the changes manually.

## Publish from the main branch

Keep the existing GitHub Pages configuration: **Deploy from a branch → main → / (root)**. Publication uses the root `index.html`, static assets in `web/`, canonical learning data in `data/`, and the root `.nojekyll` file. No custom Actions workflow, dependency installation, or build step is required.

1. In **Settings → Pages**, keep **Source: Deploy from a branch**, **Branch: main**, and **Folder: / (root)**.
2. The initial publication and routine learning-note commits and pushes to `main` are authorized. The AI publishes saved learning changes when GitHub access is available, keeping unrelated work out of the commit and push.
3. GitHub Pages' built-in branch publishing updates the site after the push completes successfully.

The project URL is [davych.github.io/en-bot/](https://davych.github.io/en-bot/). The latest content appears after branch publication succeeds. Learning sessions save to repository files during the conversation, then routine learning-note updates are committed and pushed without asking again for each lesson. If authentication, network access, or remote conflicts prevent a normal push, the notes remain local and the AI reports that publication has not completed. Unrelated work and repository visibility changes are outside this standing authorization.

Published learning notes may be publicly readable; keep private material out of the published data.

GitHub documents [publishing from a branch](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site#publishing-from-a-branch).

## Repository map

| Path | Purpose |
| --- | --- |
| `AGENTS.md` | Persistent instructions for future AI learning sessions |
| `index.html` | GitHub Pages entry point, served from the repository root |
| `.nojekyll` | Static branch-publication marker |
| `data/entries.json` | Canonical vocabulary, phrases, grammar, and usage notes |
| `data/sessions.json` | Learning exchanges and practice history |
| `data/schema.json` | Reference schema for learning data and imports |
| `web/` | Static learning and review interface |
| `scripts/` | Import tools, optional data checks, portable export, and local preview |
| `docs/data-format.md` | Record structure and import example |
