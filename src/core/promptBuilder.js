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

/**
 * Builds a copy-paste prompt for an external LLM to generate flashcards from notes.
 */
export function buildFlashcardPrompt(notes, options = {}) {
  const topic = options.topic?.trim()
  const mode = options.coverage || COVERAGE_MODES.AUTO
  const tagHint = options.suggestedTags?.length
    ? options.suggestedTags.join(', ')
    : topic || 'general'

  const topicLine = topic ? `Topic focus: ${topic}\n` : ''
  let coverageLine = COVERAGE_COPY[mode] || COVERAGE_COPY[COVERAGE_MODES.AUTO]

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

Prefer clear, short questions and precise answers that test understanding (not trivia).

Return ONLY a JSON array. No markdown fences, no commentary. Each item must be:
{"front":"question","back":"answer","tags":["${tagHint}"]}

Notes:
"""
${String(notes).trim()}
"""`
}

export function buildPromptPreview(notes, options = {}) {
  const trimmed = String(notes || '').trim()
  if (!trimmed) return ''
  return buildFlashcardPrompt(trimmed, options)
}
