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
 * How answers should be written — explanation vs short named recall.
 */
export const ANSWER_STYLES = {
  EXPLAIN: 'explain',
  NAME: 'name',
}

const COVERAGE_COPY = {
  [COVERAGE_MODES.AUTO]:
    'Decide how many cards the notes support. Cover every distinct idea worth recalling — no padding, no artificial cap.',
  [COVERAGE_MODES.ESSENTIAL]:
    'Generate a small set of high-value cards (roughly 8–15) for the most important concepts only.',
  [COVERAGE_MODES.BALANCED]:
    'Generate a solid study set (roughly 15–30) covering main ideas and useful details.',
  [COVERAGE_MODES.THOROUGH]:
    'Generate a comprehensive set (roughly 30–60+) covering nuances, comparisons, and edge cases when the notes support them.',
}

const ANSWER_STYLE_COPY = {
  [ANSWER_STYLES.EXPLAIN]:
    'Answer style: Explain. Prefer “what / why / how” questions that test understanding. Keep answers clear and concise (1–3 sentences), not essays.',
  [ANSWER_STYLES.NAME]:
    'Answer style: Name it. Prefer cues that ask for a specific term, name, date, symbol, or short phrase. The answer (back) must be that named item only — a word or short phrase, not an explanation. Example front: “Process that converts glucose to pyruvate in the cytoplasm”; back: “Glycolysis”. Avoid “What is X?” definition cards.',
}

const MCQ_ANSWER_STYLE_COPY = {
  [ANSWER_STYLES.EXPLAIN]:
    'Answer style: Explain. Prefer questions that test understanding (what / why / how). Correct choices may be a short phrase or sentence.',
  [ANSWER_STYLES.NAME]:
    'Answer style: Name it. Prefer questions whose correct answer is a specific term, name, date, symbol, or short phrase. Keep every choice short (a named item), not a long explanation. Avoid “What is X?” definition stems when a naming cue works better.',
}

const FILL_ANSWER_STYLE_COPY = {
  [ANSWER_STYLES.EXPLAIN]:
    'Answer style: Explain. Prefer cues that still have a short typed answer (a phrase or short clause), not a long paragraph. Front may be a sentence with a blank (_____) or a short prompt.',
  [ANSWER_STYLES.NAME]:
    'Answer style: Name it. Prefer cues for a specific term, name, date, symbol, or short phrase. Front should use a blank (_____) or a naming prompt. The answer (back) must be that named item only — a word or short phrase.',
}

const OUTPUT_JSON_RULES = `Return ONLY a raw JSON array I can paste into another app.
Do not build an interactive quiz, artifact, UI, HTML, or React component.
No markdown fences, no commentary before or after the array.
Escape special characters properly (e.g. backslash as \\\\ , quotes as \\").
Every item needs a non-empty "back" (primary answer).`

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
  return options.answerStyle === ANSWER_STYLES.NAME
    ? ANSWER_STYLES.NAME
    : ANSWER_STYLES.EXPLAIN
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
    coverageLine = `${coverageLine} As a soft guide for these notes, aim around ${min}–${max} cards if the material supports it.`
  }

  // Optional exact override if caller still passes count
  if (options.count != null && options.count !== '') {
    const count = Math.min(100, Math.max(1, Number(options.count) || 20))
    coverageLine = `Generate about ${count} high-quality Q&A flashcards (adjust down if notes are thin).`
  }

  return `You are helping me create study flashcards from my notes.

${topicLine}${coverageLine}

${styleLine}

Return ONLY a JSON array. No markdown fences, no commentary. Each item must be:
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
    coverageLine = `${coverageLine} As a soft guide for these notes, aim around ${min}–${max} questions if the material supports it.`
  }

  if (options.count != null && options.count !== '') {
    const count = Math.min(100, Math.max(1, Number(options.count) || 20))
    coverageLine = `Generate about ${count} multiple-choice questions (adjust down if notes are thin).`
  }

  return `You are helping me create multiple-choice study questions from my notes.

${topicLine}${coverageLine}

${styleLine}

Each question must have exactly 4 choices: 1 correct answer and 3 plausible distractors. Do not mark the correct answer with letters in the choice text. Set correctIndex to the 0-based index of the correct choice.

Return ONLY a JSON array. No markdown fences, no commentary. Each item must be:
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
    coverageLine = `${coverageLine} As a soft guide for these notes, aim around ${min}–${max} items if the material supports it.`
  }

  if (options.count != null && options.count !== '') {
    const count = Math.min(100, Math.max(1, Number(options.count) || 20))
    coverageLine = `Generate about ${count} fill-in-the-blank items (adjust down if notes are thin).`
  }

  return `You are helping me create fill-in-the-blank study cards from my notes.

${topicLine}${coverageLine}

${styleLine}

Each card is answered by typing a short response. Put the expected answer in "back". Optionally include "acceptedAnswers" for clear aliases or common spellings (not wrong answers).

Return ONLY a JSON array. No markdown fences, no commentary. Each item must be:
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
