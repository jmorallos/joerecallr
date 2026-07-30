# JiaRecallr

Local-first flashcard and multiple-choice study app. Decks, cards, and spaced-repetition schedules stay in your browser (IndexedDB). There is no account and no in-app LLM — you copy a prompt out and paste JSON back.

## Features

- **Decks & cards** — flashcards, 4-choice MCQs, and fill-in-the-blank (typed answers + optional aliases), tags, rename/edit/delete
- **Notes → cards** — paste or import `.txt` / `.md` / `.docx` / `.pdf`, pick coverage and answer style (**Explain** vs **Name it**), copy the prompt to your LLM, parse the reply, edit drafts, save
- **Study** — Pressure (countdown) or Pacing; filter Mixed / Flashcards / MCQ / Fill-in; Again/Hard/Good/Easy (+ Skip); keyboard shortcuts (1–4 / Space to flip)
- **SRS** — SM-2 from Again / Hard / Good / Easy
- **Stats** — session history per deck; clear history or reset SRS separately
- **Backup** — per-deck or full-library JSON export/import (create new or replace by name)
- **Installable** — PWA with PNG icons; update toast when a new build is ready

## Develop

```bash
npm install
npm run dev
```

```bash
npm test        # core unit tests
npm run build   # production build + service worker
npm run preview
```

## Data

Everything is stored locally in IndexedDB (`jiarecallr`). Export decks if you clear site data or switch browsers. Deleting a deck removes its cards, SRS rows, and session history.

## Android later

Domain logic lives in `src/core` and storage adapters in `src/storage` so a native UI can reuse them without Capacitor-wrapping the web shell first.
