const STEPS = [
  {
    title: 'Create a deck',
    body: 'On Decks, name a new deck and open it. Export one deck or the full library from Home; import as new or replace by name. Everything saves in this browser (no account).',
  },
  {
    title: 'Add cards (manual or from notes)',
    body: 'On Notes, paste or import a .txt / .md / .docx / .pdf, pick Flashcards, Multiple choice, or Fill-in, Answer style (Explain vs Name it), and coverage. Copy the prompt to your LLM, paste the JSON reply back, parse, and save into a deck.',
  },
  {
    title: 'Tip for AI replies',
    body: 'Ask the model for a JSON array only. If ChatGPT leaves raw quotes inside answers (like "In God We Trust"), JiaRecallr tries to repair them—refresh and parse again if needed. Gemini often returns cleaner JSON.',
  },
  {
    title: 'Study setup',
    body: 'Open Study on a deck. Choose Pressure or Pacing, then Card type (Mixed, Flashcards, MCQ, or Fill-in), optional tag filter, and due-only. Flashcards: flip then rate. MCQs and fill-in: answer, then confirm Again/Hard/Good.',
  },
  {
    title: 'During a session',
    body: 'Read the front, tap to flip, then rate Again / Hard / Good (or Skip). Tap again to flip back to the question if you need it. MCQ and fill-in show Correct/Incorrect first, then you confirm the grade. Again and Hard mark weak cards for review. Ratings feed spaced repetition.',
  },
  {
    title: 'Results & scheduling',
    body: 'During a session, use End session (save progress so far) or Restart (discard). Afterward, check Stats on the deck for history; you can clear history or reset spaced repetition separately.',
  },
]

const TIPS = [
  {
    title: 'Paste focused text, not whole books',
    body: 'Skip dumping an entire PDF. Copy only the chapter, section, or lecture notes you want to learn this week, then paste that into Notes. Smaller, relevant chunks produce better cards and fewer garbage questions about authors or tables of contents.',
  },
  {
    title: 'One topic per generation',
    body: 'Run separate prompts for separate topics (e.g. loops, then DOM). Use the Topic field and tags so you can filter those cards later in Study.',
  },
  {
    title: 'Ask for concepts, not metadata',
    body: 'In the chat with your LLM, add a line like: “Only test ideas from the notes — no chapter numbers, publishers, or author bios.” You’ll get study material instead of trivia.',
  },
  {
    title: 'Match Format to the prompt',
    body: 'If you copied an MCQ prompt, keep Format on Multiple choice (or let Parse auto-detect). Same for Flashcards and Fill-in. Matching Format keeps drafts tidy even though shape detection can reroute.',
  },
  {
    title: 'Explain vs Name it',
    body: 'Use Explain for understanding (what / why / how). Use Name it when you want short recall: terms, dates, formulas. Mix both across runs if the deck needs both.',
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
      <div>
        <h1 className="page-title">How to use JiaRecallr</h1>
        <p className="page-sub">
          Flashcards with AI-assisted creation, pressure or pacing study, and spaced repetition—all local in your browser.
        </p>
      </div>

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
            <strong>Tags</strong> — label cards by topic; filter a session to one tag.
          </li>
          <li>
            <strong>Due only</strong> — studies cards the SM-2 schedule says are ready.
          </li>
        </ul>
      </section>
    </div>
  )
}
