import { Link } from 'react-router-dom'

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
    body: 'Open Study on a deck. Choose Pressure or Pacing, then Card type (Mixed, Flashcards, MCQ, or Fill-in), optional tag filter, and due-only. Flashcards: flip then rate. MCQs and fill-in: answer, then confirm Again/Hard/Good/Easy.',
  },
  {
    title: 'During a session',
    body: 'Read the front, tap to flip, then rate Again / Hard / Good / Easy (or Skip). Tap again to flip back to the question if you need it. MCQ and fill-in show Correct/Incorrect first, then you confirm the grade. Ratings feed spaced repetition.',
  },
  {
    title: 'Results & scheduling',
    body: 'During a session, use End session (save progress so far) or Restart (discard). Afterward, check Stats on the deck for history; you can clear history or reset spaced repetition separately.',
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
        <h2 className="guide-heading">Quick links</h2>
        <div className="action-stack">
          <Link className="btn" to="/">
            Decks
          </Link>
          <Link className="btn btn-secondary" to="/notes">
            Notes → cards
          </Link>
        </div>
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
