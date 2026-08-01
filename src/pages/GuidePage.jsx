const STEPS = [
  {
    title: 'Create a deck',
    body: 'On Decks, name a new deck (e.g. React hooks, Redis, system design) and open it. Export one deck or the full library from Home; import as new or replace by name. Everything saves in this browser (no account).',
  },
  {
    title: 'Add cards (manual or from notes)',
    body: 'On Notes, paste or import a .txt / .md / .docx / .pdf (docs, README chunks, RFCs, snippets), pick Flashcards, Multiple choice, or Fill-in, Answer style (Explain, Name it, or Predict), and coverage. Copy the prompt to your LLM, paste the JSON reply back, parse, and save into a deck.',
  },
  {
    title: 'Tip for AI replies',
    body: 'Ask the model for a JSON array only — not an interactive quiz or Artifact. If Claude builds a UI, reply: “Output the same cards as a raw JSON array only.” Snippets inside cards can use markdown fences; the outer reply must stay raw JSON. If ChatGPT leaves raw quotes inside answers, JiaRecallr tries to repair them. Gemini often returns cleaner JSON.',
  },
  {
    title: 'Study setup',
    body: 'Open Study on a deck. Choose Pressure or Pacing, then Card type (Mixed, Flashcards, MCQ, or Fill-in), optional tag filter (language/library), and due-only. Flashcards: flip then rate. MCQs and fill-in: answer, then confirm Again/Hard/Good.',
  },
  {
    title: 'During a session',
    body: 'Read the front, tap to flip, then rate Again / Hard / Good (or Skip). Tap again to flip back to the question if you need it. MCQ and fill-in show Correct/Incorrect first, then you confirm the grade. Again and Hard mark weak cards for review. Ratings feed spaced repetition.',
  },
  {
    title: 'Results & scheduling',
    body: 'During a session: End session saves ratings so far and opens results. Navigating away offers Save & leave (same) or Leave without saving. Restart discards the session and starts over.',
  },
]

const TIPS = [
  {
    title: 'Paste focused material, not whole books',
    body: 'Skip dumping an entire PDF. Copy one API section, README chunk, RFC excerpt, or snippet set into Notes. Smaller chunks produce better cards and fewer trivia questions about authors or tables of contents.',
  },
  {
    title: 'One topic or library per generation',
    body: 'Run separate prompts for separate areas (e.g. useEffect, then Postgres indexes). Use the Topic field and tags (react, postgres, networking) so you can filter those cards later in Study.',
  },
  {
    title: 'Ask for concepts, not metadata',
    body: 'Prompts already steer away from publishers and author bios. Still add a line like: “Only test ideas from the notes — no chapter numbers or author bios” if the model drifts.',
  },
  {
    title: 'Match Format to the prompt',
    body: 'If you copied an MCQ prompt, keep Format on Multiple choice (or let Parse auto-detect). Same for Flashcards and Fill-in. Matching Format keeps drafts tidy even though shape detection can reroute.',
  },
  {
    title: 'Explain, Name it, Predict',
    body: 'Use Explain for understanding (what / why / how / tradeoffs). Use Name it for short recall: APIs, types, flags, commands. Use Predict when the cue is a snippet or call and the answer is what it returns, throws, or does.',
  },
  {
    title: 'Edit before you save',
    body: 'After Parse, delete weak drafts, fix wrong answers, and tighten tags. Saving is cheap — reviewing drafts once beats studying bad cards for weeks.',
  },
  {
    title: 'Study with the schedule',
    body: 'Prefer Due only for daily review. Use tags or Card type when you want a focused drill. Rate honestly (Again / Hard / Good) so SM-2 can space the hard ones.',
  },
  {
    title: 'Back up your library',
    body: 'Export from Home now and then (especially before clearing browser data). Import can create new decks or replace by name.',
  },
]

export function GuidePage() {
  return (
    <div className="stack">
      <ol className="guide-list">
        {STEPS.map((step, i) => (
          <li key={step.title} className="guide-step panel">
            <span className="guide-num" aria-hidden="true">
              {i + 1}
            </span>
            <div>
              <h2>{step.title}</h2>
              <p>{step.body}</p>
            </div>
          </li>
        ))}
      </ol>

      <section className="panel stack">
        <h2 className="guide-heading">Recommendations</h2>
        <p className="muted" style={{ margin: 0 }}>
          Habits that keep cards useful and sessions short.
        </p>
        <ul className="tips-list">
          {TIPS.map((tip) => (
            <li key={tip.title}>
              <strong>{tip.title}</strong>
              <span>{tip.body}</span>
            </li>
          ))}
        </ul>
      </section>

      <section className="panel stack">
        <h2 className="guide-heading">Modes at a glance</h2>
        <ul className="guide-defs">
          <li>
            <strong>Pressure</strong> — countdown per card; forces a pace.
          </li>
          <li>
            <strong>Pacing</strong> — no visible timer; still records how long you took.
          </li>
          <li>
            <strong>Tags</strong> — label cards by language or topic; filter a session to one tag.
          </li>
          <li>
            <strong>Due only</strong> — studies cards the SM-2 schedule says are ready.
          </li>
        </ul>
      </section>
    </div>
  )
}
