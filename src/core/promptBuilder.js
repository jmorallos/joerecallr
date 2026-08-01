/**
 * Coverage modes for LLM flashcard generation.
 * Flexible alternative to a fixed card count.
 */
export const COVERAGE_MODES = {
  AUTO: 'auto',
  ESSENTIAL: 'essential',
  BALANCED: 'balanced',
  THOROUGH: 'thorough',
}

/**
 * How answers should be written — explanation, named recall, or predict behavior.
 */
export const ANSWER_STYLES = {
  EXPLAIN: 'explain',
  NAME: 'name',
  PREDICT: 'predict',
}

const COVERAGE_COPY = {
  [COVERAGE_MODES.AUTO]:
    'Decide how many cards the material supports. Cover every distinct idea worth recalling on the job — no padding, no artificial cap.',
  [COVERAGE_MODES.ESSENTIAL]:
    'Generate a small set of high-value cards (roughly 8–15) for the most important APIs, constructs, and failure modes only.',
  [COVERAGE_MODES.BALANCED]:
    'Generate a solid study set (roughly 15–30) covering main ideas, useful details, and common pitfalls.',
  [COVERAGE_MODES.THOROUGH]:
    'Generate a comprehensive set (roughly 30–60+) covering nuances, comparisons, edge cases, and tradeoffs when the notes support them.',
}

const CODE_IN_CARDS = `When a cue or answer needs a multi-line snippet, put it inside a markdown fenced code block in the JSON string value (e.g. \`\`\`js\\n...\\n\`\`\`). Use a language tag when obvious. Prefer short inline \`code\` for single identifiers. Do not wrap the whole JSON response in markdown fences.`

const TAG_HINT_LINE =
  'Prefer tags for language, library, or domain when clear (e.g. react, postgres, networking).'

const ANSWER_STYLE_COPY = {
  [ANSWER_STYLES.EXPLAIN]:
    'Answer style: Explain. Prefer “what / why / how / when” questions that test understanding of APIs, constructs, tradeoffs, and failure modes. Keep answers clear and concise (1–3 sentences), not essays.',
  [ANSWER_STYLES.NAME]:
    'Answer style: Name it. Prefer cues that ask for a specific API, type, flag, command, algorithm, or short identifier. The answer (back) must be that named item only — a word or short phrase, not an explanation. Example front: “React hook that memoizes a value between renders”; back: “useMemo”. Avoid “What is X?” definition cards.',
  [ANSWER_STYLES.PREDICT]:
    'Answer style: Predict. Prefer cues that show a short snippet or describe a call and ask what it returns, prints, throws, or does. The answer should state the outcome clearly (value, error, side effect). Put snippets in fenced code blocks when multi-line.',
}

const MCQ_ANSWER_STYLE_COPY = {
  [ANSWER_STYLES.EXPLAIN]:
    'Answer style: Explain. Prefer questions that test understanding (what / why / how / tradeoffs). Correct choices may be a short phrase or sentence.',
  [ANSWER_STYLES.NAME]:
    'Answer style: Name it. Prefer questions whose correct answer is a specific API, type, flag, command, or short identifier. Keep every choice short (a named item), not a long explanation. Avoid “What is X?” definition stems when a naming cue works better.',
  [ANSWER_STYLES.PREDICT]:
    'Answer style: Predict. Prefer questions that show a short snippet or describe a call and ask what happens. Choices should be plausible outcomes (return values, errors, side effects). Put snippets in the stem when useful.',
}

const FILL_ANSWER_STYLE_COPY = {
  [ANSWER_STYLES.EXPLAIN]:
    'Answer style: Explain. Prefer cues that still have a short typed answer (a phrase or short clause), not a long paragraph. Front may use a blank (_____) or a short prompt about an API or construct.',
  [ANSWER_STYLES.NAME]:
    'Answer style: Name it. Prefer cues for a specific API, type, flag, command, or short identifier. Front should use a blank (_____) or a naming prompt. The answer (back) must be that named item only — a word or short phrase.',
  [ANSWER_STYLES.PREDICT]:
    'Answer style: Predict. Prefer cues that show a short snippet or describe a call; the typed answer is the outcome (return value, error name, or short result). Put snippets in fenced code blocks when multi-line.',
}

const OUTPUT_JSON_RULES = `Return ONLY a raw JSON array I can paste into another app.
Do not build an interactive quiz, artifact, UI, HTML, or React component.
No markdown fences around the array, no commentary before or after the array.
Escape special characters properly (e.g. backslash as \\\\ , quotes as \\" , newlines in strings as \\n).
Every item needs a non-empty "back" (primary answer).
${CODE_IN_CARDS}
${TAG_HINT_LINE}
Only test ideas from the notes — no author bios, publishers, or chapter trivia.`

/**
 * Soft target range from note length (words). Used only for Auto mode hints.
 */
export function suggestCountFromNotes(notes) {
  const words = String(notes || '')
    .trim()
    .split(/\s+/)
    .filter(Boolean).length
  if (words < 80) return { min: 5, max: 12 }
  if (words < 250) return { min: 10, max: 20 }
  if (words < 600) return { min: 15, max: 35 }
  if (words < 1200) return { min: 25, max: 50 }
  return { min: 35, max: 80 }
}

function resolveAnswerStyle(options = {}) {
  if (options.answerStyle === ANSWER_STYLES.NAME) return ANSWER_STYLES.NAME
  if (options.answerStyle === ANSWER_STYLES.PREDICT) return ANSWER_STYLES.PREDICT
  return ANSWER_STYLES.EXPLAIN
}

/**
 * Builds a copy-paste prompt for an external LLM to generate flashcards from notes.
 */
export function buildFlashcardPrompt(notes, options = {}) {
  const topic = options.topic?.trim()
  const mode = options.coverage || COVERAGE_MODES.AUTO
  const answerStyle = resolveAnswerStyle(options)
  const tagHint = options.suggestedTags?.length
    ? options.suggestedTags.join(', ')
    : topic || 'general'

  const topicLine = topic ? `Topic focus: ${topic}\n` : ''
  let coverageLine = COVERAGE_COPY[mode] || COVERAGE_COPY[COVERAGE_MODES.AUTO]
  const styleLine = ANSWER_STYLE_COPY[answerStyle]

  if (mode === COVERAGE_MODES.AUTO) {
    const { min, max } = suggestCountFromNotes(notes)
    coverageLine = `${coverageLine} As a soft guide for this material, aim around ${min}–${max} cards if it supports it.`
  }

  // Optional exact override if caller still passes count
  if (options.count != null && options.count !== '') {
    const count = Math.min(100, Math.max(1, Number(options.count) || 20))
    coverageLine = `Generate about ${count} high-quality Q&A flashcards (adjust down if notes are thin).`
  }

  return `You are helping me create programming study flashcards from my notes (docs, READMEs, RFCs, snippets, or PR notes).

${topicLine}${coverageLine}

${styleLine}

Return ONLY a JSON array. No markdown fences around the array, no commentary. Each item must be:
{"front":"question","back":"answer","tags":["${tagHint}"]}

${OUTPUT_JSON_RULES}

Notes:
"""
${String(notes).trim()}
"""`
}

/**
 * Builds a copy-paste prompt for multiple-choice questions from notes.
 */
export function buildMcqPrompt(notes, options = {}) {
  const topic = options.topic?.trim()
  const mode = options.coverage || COVERAGE_MODES.AUTO
  const answerStyle = resolveAnswerStyle(options)
  const tagHint = options.suggestedTags?.length
    ? options.suggestedTags.join(', ')
    : topic || 'general'

  const topicLine = topic ? `Topic focus: ${topic}\n` : ''
  let coverageLine = COVERAGE_COPY[mode] || COVERAGE_COPY[COVERAGE_MODES.AUTO]
  const styleLine = MCQ_ANSWER_STYLE_COPY[answerStyle]

  if (mode === COVERAGE_MODES.AUTO) {
    const { min, max } = suggestCountFromNotes(notes)
    coverageLine = `${coverageLine} As a soft guide for this material, aim around ${min}–${max} questions if it supports it.`
  }

  if (options.count != null && options.count !== '') {
    const count = Math.min(100, Math.max(1, Number(options.count) || 20))
    coverageLine = `Generate about ${count} multiple-choice questions (adjust down if notes are thin).`
  }

  return `You are helping me create programming multiple-choice study questions from my notes (docs, READMEs, RFCs, snippets, or PR notes).

${topicLine}${coverageLine}

${styleLine}

Each question must have exactly 4 choices: 1 correct answer and 3 plausible distractors. Do not mark the correct answer with letters in the choice text. Set correctIndex to the 0-based index of the correct choice.

Return ONLY a JSON array. No markdown fences around the array, no commentary. Each item must be:
{"front":"question","choices":["choice A","choice B","choice C","choice D"],"correctIndex":0,"tags":["${tagHint}"]}

${OUTPUT_JSON_RULES}

Notes:
"""
${String(notes).trim()}
"""`
}

/**
 * Builds a copy-paste prompt for fill-in-the-blank / short typed answers.
 */
export function buildFillPrompt(notes, options = {}) {
  const topic = options.topic?.trim()
  const mode = options.coverage || COVERAGE_MODES.AUTO
  const answerStyle = resolveAnswerStyle(options)
  const tagHint = options.suggestedTags?.length
    ? options.suggestedTags.join(', ')
    : topic || 'general'

  const topicLine = topic ? `Topic focus: ${topic}\n` : ''
  let coverageLine = COVERAGE_COPY[mode] || COVERAGE_COPY[COVERAGE_MODES.AUTO]
  const styleLine = FILL_ANSWER_STYLE_COPY[answerStyle]

  if (mode === COVERAGE_MODES.AUTO) {
    const { min, max } = suggestCountFromNotes(notes)
    coverageLine = `${coverageLine} As a soft guide for this material, aim around ${min}–${max} items if it supports it.`
  }

  if (options.count != null && options.count !== '') {
    const count = Math.min(100, Math.max(1, Number(options.count) || 20))
    coverageLine = `Generate about ${count} fill-in-the-blank items (adjust down if notes are thin).`
  }

  return `You are helping me create programming fill-in-the-blank study cards from my notes (docs, READMEs, RFCs, snippets, or PR notes).

${topicLine}${coverageLine}

${styleLine}

Each card is answered by typing a short response. Put the expected answer in "back". Optionally include "acceptedAnswers" for clear aliases or common spellings (not wrong answers).

Return ONLY a JSON array. No markdown fences around the array, no commentary. Each item must be:
{"front":"cue with _____ or short prompt","back":"expected answer","acceptedAnswers":["alias"],"tags":["${tagHint}"]}

${OUTPUT_JSON_RULES}

Notes:
"""
${String(notes).trim()}
"""`
}

export function buildPromptPreview(notes, options = {}) {
  const trimmed = String(notes || '').trim()
  if (!trimmed) return ''
  if (options.format === 'mcq') return buildMcqPrompt(trimmed, options)
  if (options.format === 'fill') return buildFillPrompt(trimmed, options)
  return buildFlashcardPrompt(trimmed, options)
}
