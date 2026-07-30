/**
 * Builds a copy-paste prompt for an external LLM to generate flashcards from notes.
 */
export function buildFlashcardPrompt(notes, options = {}) {
  const topic = options.topic?.trim()
  const count = options.count || 12
  const tagHint = options.suggestedTags?.length
    ? options.suggestedTags.join(', ')
    : topic || 'general'

  const topicLine = topic ? `Topic focus: ${topic}\n` : ''

  return `You are helping me create study flashcards from my notes.

${topicLine}Generate up to ${count} high-quality Q&A flashcards that test understanding (not trivia). Prefer clear, short questions and precise answers.

Return ONLY a JSON array. No markdown fences, no commentary. Each item must be:
{"front":"question","back":"answer","tags":["${tagHint}"]}

Notes:
"""
${String(notes).trim()}
"""`
}

export function buildPromptPreview(notes) {
  const trimmed = String(notes || '').trim()
  if (!trimmed) return ''
  return buildFlashcardPrompt(trimmed)
}
