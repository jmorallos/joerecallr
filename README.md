# JiaRecallr

Local-first spaced recall for developers. Decks, cards, and schedules stay in your browser (IndexedDB). There is no account and no in-app LLM — you copy a prompt out and paste JSON back.

## Features

- **Decks & cards** — flashcards, 4-choice MCQs, and fill-in (typed answers + optional aliases), tags, rename/edit/delete; code fences and inline `code` render in monospace
- **Notes → cards** — paste or import `.txt` / `.md` / `.docx` / `.pdf` (docs, READMEs, RFCs, snippets), pick coverage and answer style (**Explain** / **Name it** / **Predict**), copy the prompt to your LLM, parse the reply, edit drafts, save
- **Study** — Pressure (countdown) or Pacing; filter Mixed / Flashcards / MCQ / Fill-in; Again/Hard/Good (+ Skip); keyboard shortcuts (1–3 / Space to flip)
- **SRS** — SM-2 from Again / Hard / Good (Again & Hard mark weak cards)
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

## Android APK (Capacitor)

Requires **JDK 21** and an Android SDK (`ANDROID_HOME`).

```bash
# Build web + sync into android/, then assemble a debug APK
npm run android:apk
```

Output:

- `android/app/build/outputs/apk/debug/app-debug.apk`
- `releases/JiaRecallr-debug.apk` (copied after a successful `android:apk`)

Open in Android Studio:

```bash
npm run cap:sync
npm run android:open
```

Sideload the debug APK on a device/emulator (enable Install unknown apps). For Play Store you’ll need a signed release build.

App id: `com.jiarecallr.app`

Domain logic stays in `src/core` and storage in `src/storage` so a fuller native UI can reuse them later.
