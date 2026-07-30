# JiaRecallr

Local-first flashcard and multiple-choice study app. Decks, cards, and spaced-repetition schedules stay in your browser (IndexedDB). There is no account and no in-app LLM — you copy a prompt out and paste JSON back.

## Features

- **Decks & cards** — flashcards, 4-choice MCQs, and fill-in-the-blank (typed answers + optional aliases), tags, rename/edit/delete
- **Notes → cards** — paste or import `.txt` / `.md` / `.docx` / `.pdf`, pick coverage and answer style (**Explain** vs **Name it**), copy the prompt to your LLM, parse the reply, edit drafts, save
- **Study** — Pressure (countdown) or Pacing; filter Mixed / Flashcards / MCQ / Fill-in; flip flashcards (flip back after reveal); MCQ and fill-in auto-rate Got it / Struggled
- **SRS** — SM-2 scheduling from Got it / Struggled / Skip
- **Stats** — session history per deck; clear history or reset SRS separately
- **Backup** — export/import deck JSON (cards + SRS) from Home
- **Installable** — PWA app shell so you can reopen and study offline after the first load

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
