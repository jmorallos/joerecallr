import { CARD_TYPES, normalizeAcceptedAnswers, normalizeChoices, normalizeTags } from './models.js'

/**
 * Parse LLM paste into draft cards: { front, back, tags[] }
 * Supports JSON array, JSONL, Q:/A: blocks, and markdown Q&A lines.
 * Tolerates common ChatGPT quirks: code fences, trailing braces, prose around JSON.
 */
export function parseFlashcardResponse(text) {
  const raw = String(text || '').trim()
  if (!raw) return { cards: [], errors: ['Paste is empty.'] }

  const errors = []
  let cards =
    tryParseJson(raw) ||
    tryParseJsonFromFence(raw) ||
    tryParseJsonArraySlice(raw) ||
    tryParseJsonLines(raw)

  if (!cards || cards.length === 0) {
    cards = tryParseQaBlocks(raw)
  }

  if (!cards || cards.length === 0) {
    return {
      cards: [],
      errors: ['Could not parse flashcards. Paste JSON array or Q:/A: pairs.'],
    }
  }

  const normalized = []
  for (const item of cards) {
    const front = String(item.front ?? item.question ?? item.q ?? '').trim()
    const back = String(item.back ?? item.answer ?? item.a ?? '').trim()
    if (!front || !back) {
      errors.push(`Skipped incomplete card: "${front || back || '(empty)'}"`)
      continue
    }
    normalized.push({
      type: CARD_TYPES.FLASHCARD,
      front,
      back,
      tags: normalizeTags(item.tags ?? item.tag ?? []),
    })
  }

  if (normalized.length === 0) {
    return { cards: [], errors: errors.length ? errors : ['No valid cards found.'] }
  }

  return { cards: normalized, errors }
}

/**
 * Parse LLM paste into MCQ drafts:
 * { type, front, choices[], correctIndex, back, tags[] }
 */
export function parseMcqResponse(text) {
  const raw = String(text || '').trim()
  if (!raw) return { cards: [], errors: ['Paste is empty.'] }

  const errors = []
  let cards =
    tryParseJson(raw) ||
    tryParseJsonFromFence(raw) ||
    tryParseJsonArraySlice(raw) ||
    tryParseJsonLines(raw)

  if (!cards || cards.length === 0) {
    return {
      cards: [],
      errors: [
        'Could not parse MCQs. Paste a JSON array with front, choices, and correctIndex.',
      ],
    }
  }

  const normalized = []
  for (const item of cards) {
    const front = String(item.front ?? item.question ?? item.stem ?? item.q ?? '').trim()
    let choices = normalizeChoices(item.choices ?? item.options ?? item.answers ?? [])
    let correctIndex = item.correctIndex ?? item.answerIndex ?? item.correct

    if (typeof correctIndex === 'string' && !/^\d+$/.test(correctIndex.trim())) {
      const matchIdx = choices.findIndex(
        (c) => c.toLowerCase() === correctIndex.trim().toLowerCase(),
      )
      correctIndex = matchIdx
    } else if (typeof correctIndex === 'string' && /^[A-Da-d]$/.test(correctIndex.trim())) {
      correctIndex = correctIndex.trim().toUpperCase().charCodeAt(0) - 65
    } else {
      correctIndex = Number(correctIndex)
    }

    // correctAnswer / answer string fallback
    const answerText = String(
      item.correctAnswer ?? item.answer ?? item.back ?? '',
    ).trim()
    if ((!Number.isFinite(correctIndex) || correctIndex < 0) && answerText) {
      const byText = choices.findIndex(
        (c) => c.toLowerCase() === answerText.toLowerCase(),
      )
      if (byText >= 0) correctIndex = byText
      else if (choices.length) {
        choices = [...choices, answerText].slice(0, 6)
        correctIndex = choices.length - 1
      }
    }

    if (!front || choices.length < 2) {
      errors.push(`Skipped incomplete MCQ: "${front || '(empty)'}"`)
      continue
    }
    if (!Number.isFinite(correctIndex) || correctIndex < 0 || correctIndex >= choices.length) {
      errors.push(`Skipped MCQ with invalid correctIndex: "${front}"`)
      continue
    }

    // Pad to at least 2; prefer 4 when LLM sent fewer but we keep as-is if 2–6
    normalized.push({
      type: CARD_TYPES.MCQ,
      front,
      choices,
      correctIndex,
      back: choices[correctIndex],
      tags: normalizeTags(item.tags ?? item.tag ?? []),
    })
  }

  if (normalized.length === 0) {
    return { cards: [], errors: errors.length ? errors : ['No valid MCQs found.'] }
  }

  return { cards: normalized, errors }
}

/**
 * Parse LLM paste into fill-in-the-blank drafts:
 * { type, front, back, acceptedAnswers[], tags[] }
 */
export function parseFillResponse(text) {
  const raw = String(text || '').trim()
  if (!raw) return { cards: [], errors: ['Paste is empty.'] }

  const errors = []
  let cards =
    tryParseJson(raw) ||
    tryParseJsonFromFence(raw) ||
    tryParseJsonArraySlice(raw) ||
    tryParseJsonLines(raw)

  if (!cards || cards.length === 0) {
    cards = tryParseQaBlocks(raw)
  }

  if (!cards || cards.length === 0) {
    return {
      cards: [],
      errors: [
        'Could not parse fill-in cards. Paste a JSON array with front and back (answer).',
      ],
    }
  }

  const normalized = []
  for (const item of cards) {
    const front = String(item.front ?? item.question ?? item.prompt ?? item.q ?? '').trim()
    const back = String(
      item.back ?? item.answer ?? item.blank ?? item.correctAnswer ?? item.a ?? '',
    ).trim()
    if (!front || !back) {
      errors.push(`Skipped incomplete fill card: "${front || back || '(empty)'}"`)
      continue
    }
    normalized.push({
      type: CARD_TYPES.FILL,
      front,
      back,
      acceptedAnswers: normalizeAcceptedAnswers(
        item.acceptedAnswers ?? item.aliases ?? item.alternates ?? [],
        back,
      ),
      tags: normalizeTags(item.tags ?? item.tag ?? []),
    })
  }

  if (normalized.length === 0) {
    return { cards: [], errors: errors.length ? errors : ['No valid fill cards found.'] }
  }

  return { cards: normalized, errors }
}

/**
 * Pull a card array from paste (same strategies as the format parsers).
 */
function extractCardArray(text) {
  const raw = String(text || '').trim()
  if (!raw) return null
  return (
    tryParseJson(raw) ||
    tryParseJsonFromFence(raw) ||
    tryParseJsonArraySlice(raw) ||
    tryParseJsonLines(raw)
  )
}

function itemHasChoices(item) {
  const choices = item?.choices ?? item?.options ?? item?.answers
  return Array.isArray(choices) && choices.filter(Boolean).length >= 2
}

function itemFront(item) {
  return String(item?.front ?? item?.question ?? item?.prompt ?? item?.stem ?? item?.q ?? '').trim()
}

function itemBack(item) {
  return String(
    item?.back ?? item?.answer ?? item?.blank ?? item?.correctAnswer ?? item?.a ?? '',
  ).trim()
}

/**
 * Infer card format from JSON shape.
 * Returns 'mcq' | 'fill' | 'flashcard' | null when unclear.
 * @param {string} text
 * @param {'flashcard'|'mcq'|'fill'} [preferred] used when front+back QA is ambiguous
 */
export function detectResponseFormat(text, preferred = 'flashcard') {
  const cards = extractCardArray(text)
  if (!Array.isArray(cards) || cards.length === 0) return null

  let mcq = 0
  let fill = 0
  let flash = 0
  let qa = 0

  for (const item of cards) {
    const typeHint = String(item?.type || '').toLowerCase().replace(/_/g, '-')
    const front = itemFront(item)
    const back = itemBack(item)
    const accepted = item?.acceptedAnswers ?? item?.aliases ?? item?.alternates
    const hasAccepted = Array.isArray(accepted) && accepted.filter(Boolean).length > 0
    const hasBlank = /_{3,}|\[\s*blank\s*\]|\(\s*\.{0,3}\s*\)/i.test(front)

    if (
      typeHint === 'mcq' ||
      typeHint === 'multiple-choice' ||
      typeHint === 'multiplechoice' ||
      itemHasChoices(item)
    ) {
      mcq += 1
      continue
    }
    if (
      typeHint === 'fill' ||
      typeHint === 'fill-in' ||
      typeHint === 'fillintheblank' ||
      hasAccepted ||
      hasBlank
    ) {
      fill += 1
      continue
    }
    if (typeHint === 'flashcard' || typeHint === 'flash' || typeHint === 'qa') {
      flash += 1
      continue
    }
    if (front && back) qa += 1
  }

  const half = Math.ceil(cards.length / 2)
  if (mcq >= half) return 'mcq'
  if (fill >= half) return 'fill'
  if (flash >= half) return 'flashcard'
  if (qa >= half) {
    // Same JSON shape for flash & fill — keep the user's fill/flash choice when possible
    if (preferred === 'fill' || preferred === 'flashcard') return preferred
    return 'flashcard'
  }
  return null
}

/** @deprecated Prefer detectResponseFormat */
export function looksLikeMcqPaste(text) {
  return detectResponseFormat(text) === 'mcq'
}

const FORMAT_LABELS = {
  mcq: 'Multiple choice',
  fill: 'Fill-in',
  flashcard: 'Flashcards',
}

export function parseStudyResponse(text, format = 'flashcard') {
  const detected = detectResponseFormat(text, format)
  let effective = format
  const notes = []

  // Reroute when JSON shape clearly disagrees with Format.
  // Ambiguous front+back keeps fill/flash preference via detectResponseFormat.
  if (detected && detected !== format) {
    effective = detected
    notes.push(
      `Paste looks like ${FORMAT_LABELS[detected]} — parsed that way. Format was updated to match.`,
    )
  }

  const result =
    effective === 'mcq'
      ? parseMcqResponse(text)
      : effective === 'fill'
        ? parseFillResponse(text)
        : parseFlashcardResponse(text)

  return {
    ...result,
    format: effective,
    warnings: notes,
    errors: result.errors || [],
  }
}

function sanitizeJsonText(raw) {
  return String(raw)
    .replace(/^\uFEFF/, '')
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/[\u2018\u2019]/g, "'")
    .trim()
}

/**
 * Escape bare " inside JSON string values (common ChatGPT mistake).
 * A quote closes a string only when followed by , } ] or : (after whitespace).
 */
export function repairUnescapedQuotes(text) {
  let out = ''
  let inString = false
  let escape = false

  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i]

    if (!inString) {
      out += ch
      if (ch === '"') inString = true
      continue
    }

    if (escape) {
      out += ch
      escape = false
      continue
    }

    if (ch === '\\') {
      out += ch
      escape = true
      continue
    }

    if (ch === '"') {
      let j = i + 1
      while (j < text.length && /\s/.test(text[j])) j += 1
      const next = text[j]
      const isCloser = next === undefined || next === ',' || next === '}' || next === ']' || next === ':'
      if (isCloser) {
        out += '"'
        inString = false
      } else {
        out += '\\"'
      }
      continue
    }

    out += ch
  }

  return out
}

function tryParseJson(raw) {
  const cleaned = sanitizeJsonText(raw)
  const sliced = stripTrailingJunk(cleaned)
  const candidates = [
    cleaned,
    sliced,
    repairUnescapedQuotes(cleaned),
    repairUnescapedQuotes(sliced),
  ]

  for (const candidate of candidates) {
    try {
      const data = JSON.parse(candidate)
      if (Array.isArray(data)) return data
      if (data && Array.isArray(data.cards)) return data.cards
    } catch {
      /* try next */
    }
  }
  return null
}

/** Drop trailing characters after a complete JSON value (e.g. extra `}`). */
function stripTrailingJunk(text) {
  const start = text.search(/[\[{]/)
  if (start < 0) return text
  const slice = text.slice(start)
  const end = findMatchingEnd(slice)
  if (end < 0) return text
  return slice.slice(0, end + 1)
}

function findMatchingEnd(text) {
  const open = text[0]
  if (open !== '[' && open !== '{') return -1
  const close = open === '[' ? ']' : '}'
  let depth = 0
  let inString = false
  let escape = false

  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i]
    if (inString) {
      if (escape) {
        escape = false
      } else if (ch === '\\') {
        escape = true
      } else if (ch === '"') {
        inString = false
      }
      continue
    }
    if (ch === '"') {
      inString = true
      continue
    }
    if (ch === open || (open === '[' && ch === '{') || (open === '{' && ch === '[')) {
      // track bracket depth for both array/object nesting
      if (ch === '[' || ch === '{') depth += 1
    }
    if (ch === ']' || ch === '}') {
      depth -= 1
      if (depth === 0 && ch === close) return i
    }
  }
  return -1
}

function tryParseJsonFromFence(raw) {
  const match = raw.match(/```(?:json)?\s*([\s\S]*?)```/i)
  if (!match) return null
  return tryParseJson(match[1]) || tryParseJsonArraySlice(match[1])
}

/** Find the first [...] array in the text, ignoring trailing junk. */
function tryParseJsonArraySlice(raw) {
  const cleaned = sanitizeJsonText(raw)
  const repaired = repairUnescapedQuotes(cleaned)
  for (const text of [repaired, cleaned]) {
    const start = text.indexOf('[')
    if (start < 0) continue
    const slice = text.slice(start)
    const end = findMatchingEnd(slice)
    if (end < 0) continue
    const parsed = tryParseJson(slice.slice(0, end + 1))
    if (parsed) return parsed
  }
  return tryExtractLooseCardObjects(cleaned)
}

/**
 * Last-resort scan for {"front":"...","back":"..."} objects even when JSON is broken.
 */
function tryExtractLooseCardObjects(raw) {
  const items = []
  const re =
    /\{\s*"front"\s*:\s*"((?:[^"\\]|\\.)*)"\s*,\s*"back"\s*:\s*"((?:[^"\\]|\\.)*)"\s*,\s*"tags"\s*:\s*(\[[^\]]*\])/gi

  // After quote repair, standard regex works; also try repaired text.
  const repaired = repairUnescapedQuotes(raw)
  for (const text of [repaired, raw]) {
    re.lastIndex = 0
    let match = re.exec(text)
    while (match) {
      let tags = []
      try {
        tags = JSON.parse(match[3])
      } catch {
        tags = []
      }
      items.push({
        front: unescapeJsonString(match[1]),
        back: unescapeJsonString(match[2]),
        tags,
      })
      match = re.exec(text)
    }
    if (items.length) return items
  }
  return null
}

function unescapeJsonString(s) {
  try {
    return JSON.parse(`"${s}"`)
  } catch {
    return s.replace(/\\"/g, '"').replace(/\\n/g, '\n')
  }
}

function tryParseJsonLines(raw) {
  const lines = raw.split(/\r?\n/).map((l) => l.trim()).filter(Boolean)
  const items = []
  for (const line of lines) {
    try {
      const obj = JSON.parse(sanitizeJsonText(line))
      if (obj && typeof obj === 'object' && !Array.isArray(obj)) items.push(obj)
    } catch {
      /* skip non-json lines */
    }
  }
  return items.length ? items : null
}

function tryParseQaBlocks(raw) {
  const blocks = raw.split(/\n\s*\n/)
  const items = []

  for (const block of blocks) {
    const qMatch = block.match(/^(?:Q(?:uestion)?|Front)\s*[:.\-–—]\s*(.+)$/im)
    const aMatch = block.match(/^(?:A(?:nswer)?|Back)\s*[:.\-–—]\s*(.+)$/im)
    if (qMatch && aMatch) {
      items.push({ front: qMatch[1].trim(), back: aMatch[1].trim(), tags: [] })
      continue
    }

    const lines = block.split(/\r?\n/).map((l) => l.trim()).filter(Boolean)
    if (lines.length >= 2 && /^[-*•]/.test(lines[0]) === false) {
      const maybeQ = lines[0].replace(/^\d+[\).]\s*/, '')
      if (maybeQ.endsWith('?') || /^(what|why|how|when|where|who|define|explain)\b/i.test(maybeQ)) {
        items.push({
          front: maybeQ,
          back: lines.slice(1).join(' '),
          tags: [],
        })
      }
    }
  }

  if (items.length === 0) {
    const lineList = raw.split(/\r?\n/)
    for (let i = 0; i < lineList.length - 1; i += 1) {
      const q = lineList[i].match(/^(?:Q(?:uestion)?|Front)\s*[:.\-–—]\s*(.+)$/i)
      const a = lineList[i + 1].match(/^(?:A(?:nswer)?|Back)\s*[:.\-–—]\s*(.+)$/i)
      if (q && a) {
        items.push({ front: q[1].trim(), back: a[1].trim(), tags: [] })
        i += 1
      }
    }
  }

  return items.length ? items : null
}
