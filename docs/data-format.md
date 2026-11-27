# Learning data

The source of truth is two versioned JSON files in `data/`. Root `index.html` loads the frontend assets in `web/`, and the frontend reads these canonical files directly. GitHub Pages publishes the repository's `main` branch from `/ (root)`, with no installation or build required. The optional portable export keeps the same layout under `dist/`.

[data/schema.json](../data/schema.json) describes the record shapes. The import commands also enforce reference, deduplication, and date rules when saving data.

```json
{
  "schemaVersion": 1,
  "entries": []
}
```

```json
{
  "schemaVersion": 1,
  "sessions": []
}
```

## Entries

An entry represents one learning point, identified by its term and kind. Use a stable, readable ID and link related learning points through `relatedIds`.

| Field | Content |
| --- | --- |
| `id` | Unique slug such as `follow-through` |
| `term` | Word, expression, or grammar/usage topic |
| `kind` | `word`, `phrase`, `idiom`, `phrasal-verb`, `grammar`, or `usage` |
| `pronunciation` | Optional English pronunciation guide or IPA |
| `partOfSpeech` | Optional part of speech |
| `definition` | Clear English explanation |
| `examples` | English example strings; include at least one when teaching |
| `notes` | Usage, register, mistakes, distinctions, or other English notes |
| `tags` | Topic strings, such as `work` or `conversation` |
| `origin` | `user` or `assistant`, based on who first introduced the learning point |
| `relatedIds` | IDs of other saved entries |
| `createdAt` | Original ISO timestamp |
| `updatedAt` | ISO timestamp of the latest entry update |

Keep repeat expressions in one entry. Preserve creation time and origin; sessions show subsequent encounters and changes. Use a new note to preserve a distinction or alternate meaning instead of losing useful context.

The importer normalizes terms with Unicode NFKC, trims and collapses whitespace, and compares without case, together with `kind`. If an incoming term already exists, its canonical ID is reused and references in the draft are remapped. Examples, notes, tags, and relationships are merged. The original definition stays in place; a different submitted definition becomes a note. An ID cannot be reused for a different term or kind.

## Sessions

Each learning or practice exchange appends a session. Dated sessions are the primary notebook view: preserve complete learning exchanges so the user can revisit a day and reread the lesson. Sessions also give a term its history without duplicating the catalog entry. The UI groups sessions by `date` in `Asia/Shanghai`.

| Field | Content |
| --- | --- |
| `id` | Unique session slug |
| `date` | Actual learning date in `Asia/Shanghai`, formatted `YYYY-MM-DD` |
| `title` | Short English title |
| `summary` | English description of what was learned or practiced |
| `entryIds` | All entries taught or practiced in the session |
| `exchanges` | Objects with `role` (`user` or `assistant`) and English `text` |
| `notes` | Optional reading groups: objects with `id`, `title`, one to five `entryIds`, and optional user-assigned `displayDate` |
| `reviews` | Optional objects with `entryId`, `result`, and English `note`; browser imports also preserve `eventId` and `reviewedAt` |

Review results are `again`, `hard`, `good`, or `easy`. Store actual learner outcomes, not inferred mastery. A reviewed entry must also appear in the session's `entryIds`. Sessions are append-only; the note importer rejects an existing session ID. Every catalog entry must be referenced by at least one session.

## Short reading notes

A session records one actual learning exchange. Its visible reading notes each contain at most five learning points. For a larger exchange, keep its complete original `exchanges` and full `entryIds` on the source session, and save smaller groups in `notes`:

```json
{
  "notes": [
    {
      "id": "2026-11-27-workplace-note-1",
      "title": "Time and perspective",
      "entryIds": ["as-of-now", "in-terms-of", "right-away"]
    }
  ]
}
```

This is a field example, not a standalone session. Note IDs are stable lowercase slugs, unique across all note and session IDs. Each note has an English title and one to five IDs from its source session. Every session entry must appear in exactly one note, without omissions or repeated entries between groups. A session with five or fewer entries can omit `notes`; it appears as one reading note.

A note may also have a valid calendar `displayDate` in `YYYY-MM-DD` format, but only when the user asks to organize notes under assigned dates. The user can select dates or authorize arbitrary past dates for this organization. This date controls notebook browsing, ordering, grouping, and date filters. It is not evidence of when the material was learned. The interface must identify it as an assigned notebook date and show the actual source learning date separately, even when the two dates happen to match. Without an override, the note uses its source session's actual `date`.

The source session's `date`, its original exchanges, entry timestamps, and all review event dates remain unchanged. Flashcard scheduling and learning history always use actual source and review dates, never `displayDate`. Ordinary note and review imports do not invent or automatically distribute assigned dates; an explicit value can be preserved for a user-requested organization.

The note and browser-review importers automatically generate ordered groups when an incoming session has more than five entries and no explicit `notes`. Explicit groups keep their IDs and titles. Entry aliases are remapped in groups along with session references; if aliases resolve to the same entry, the entry stays in its first group. Empty groups caused by alias merging are removed. Existing session groups can be added for a requested reorganization without changing the original exchange or inventing study activity.

Write lessons as short paragraphs with individual definitions and examples. Avoid wide Markdown vocabulary tables, which are difficult to read on phones. Complete source exchanges remain preserved in the canonical JSON for recall; the reading interface presents grouped vocabulary directly, without an original-conversation disclosure.

## Browser review imports

The frontend exports this structure:

```json
{
  "schemaVersion": 1,
  "source": "en-bot-browser",
  "exportedAt": "2026-11-27T08:00:00.000Z",
  "events": [
    {
      "id": "9edf9c67-296c-437f-95ce-bb77f0b9c7a",
      "entryId": "follow-through",
      "result": "good",
      "reviewedAt": "2026-11-27T07:59:00.000Z"
    }
  ]
}
```

This is a format example, not actual review history. Import a downloaded file with:

```sh
npm run import-reviews -- /path/to/review-export.json
```

The importer matches saved entry IDs, groups events by their review date in `Asia/Shanghai`, and skips matching event IDs already imported. Conflicting values for an existing event ID are rejected. Original review timestamps and IDs are kept in the session reviews. Overlapping exports are safe to import again. Read the resulting session records and references directly afterward. New local review results stay in the browser until exported and imported. Routine learning-note commits and pushes to `main` have standing authorization; the website updates after successful branch publication. If a normal push is blocked, preserve local notes and report them as unpublished.

## Example import

The following draft demonstrates the format. It is not part of the learner's history. Replace its content, IDs, and timestamps with the actual lesson before importing.

```json
{
  "entries": [
    {
      "id": "follow-through",
      "term": "follow through",
      "kind": "phrasal-verb",
      "partOfSpeech": "phrasal verb",
      "definition": "To complete an action or commitment after starting or agreeing to it.",
      "examples": ["She followed through on her promise to call."],
      "notes": ["Use 'follow through on' before a promise or commitment."],
      "tags": ["commitment"],
      "origin": "user",
      "relatedIds": [],
      "createdAt": "2026-11-27T08:00:00.000Z",
      "updatedAt": "2026-11-27T08:00:00.000Z"
    }
  ],
  "session": {
    "id": "2026-11-27-follow-through-example",
    "date": "2026-11-27",
    "title": "Following through on a promise",
    "summary": "Learned the meaning and common pattern of 'follow through'.",
    "entryIds": ["follow-through"],
    "exchanges": [
      {"role": "user", "text": "Help me learn 'follow through'."},
      {"role": "assistant", "text": "To follow through is to complete an action or commitment. Use 'follow through on' with a promise or commitment. Example: She followed through on her promise to call."}
    ]
  }
}
```

Save a real draft outside `data/`, then run:

```sh
npm run note -- /path/to/lesson.json
```

The import command rejects invalid IDs, duplicate entries, malformed dates, and broken entry links. Do not bypass an import error by deleting existing history. Fix the draft or the inaccurate record, then retry the intended import. Read the saved JSON and inspect the content, IDs, dates, and references manually afterward.

Standalone `npm run validate` and `npm run build` commands remain permitted optional tools, not publication prerequisites. The current user preference prohibits automated tests and browser automation unless explicitly requested; imports, data validation, builds, and deployment remain permitted.
