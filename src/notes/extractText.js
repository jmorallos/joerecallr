/**
 * Client-side text extraction for study notes.
 * Accepts browser File via extractTextFromFile, or a plain
 * { name, type?, data } payload for reuse outside the DOM (e.g. Android).
 */

import mammoth from 'mammoth'
import * as pdfjs from 'pdfjs-dist/build/pdf.mjs'
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.mjs?url'

pdfjs.GlobalWorkerOptions.workerSrc = pdfWorkerUrl

const MIN_USEFUL_CHARS = 40

const TEXT_EXTS = new Set(['.txt', '.md', '.markdown', '.text'])
const DOCX_EXTS = new Set(['.docx'])
const PDF_EXTS = new Set(['.pdf'])

export const ACCEPTED_NOTE_EXTENSIONS = '.txt,.md,.markdown,.docx,.pdf'
export const ACCEPTED_NOTE_TYPES = [
  'text/plain',
  'text/markdown',
  'application/pdf',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
].join(',')

function extensionOf(name = '') {
  const i = name.lastIndexOf('.')
  return i >= 0 ? name.slice(i).toLowerCase() : ''
}

function kindFor({ name = '', type = '' }) {
  const ext = extensionOf(name)
  const mime = (type || '').toLowerCase()

  if (TEXT_EXTS.has(ext) || mime === 'text/plain' || mime === 'text/markdown') {
    return 'text'
  }
  if (
    DOCX_EXTS.has(ext) ||
    mime ===
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
  ) {
    return 'docx'
  }
  if (PDF_EXTS.has(ext) || mime === 'application/pdf') {
    return 'pdf'
  }
  if (ext === '.doc' || mime === 'application/msword') {
    return 'doc-legacy'
  }
  return 'unknown'
}

function ensureUseful(text, label) {
  const cleaned = (text || '').replace(/\u0000/g, '').trim()
  if (cleaned.length < MIN_USEFUL_CHARS) {
    throw new Error(
      `Could not extract enough text from this ${label}. If it is scanned or image-based, paste the text instead.`,
    )
  }
  return cleaned
}

async function extractPlainText(data) {
  if (typeof data === 'string') return data
  return new TextDecoder('utf-8', { fatal: false }).decode(data)
}

async function extractDocx(data) {
  const arrayBuffer =
    data instanceof ArrayBuffer ? data : await new Response(data).arrayBuffer()
  const result = await mammoth.extractRawText({ arrayBuffer })
  return result.value || ''
}

async function extractPdf(data) {
  const dataBytes =
    data instanceof ArrayBuffer ? new Uint8Array(data) : new Uint8Array(await new Response(data).arrayBuffer())

  const loadingTask = pdfjs.getDocument({ data: dataBytes })
  const pdf = await loadingTask.promise
  const parts = []

  for (let pageNum = 1; pageNum <= pdf.numPages; pageNum += 1) {
    const page = await pdf.getPage(pageNum)
    const content = await page.getTextContent()
    const line = content.items
      .map((item) => ('str' in item ? item.str : ''))
      .join(' ')
      .replace(/\s+/g, ' ')
      .trim()
    if (line) parts.push(line)
  }

  return parts.join('\n\n')
}

/**
 * @param {{ name: string, type?: string, data: ArrayBuffer | string }} input
 * @returns {Promise<{ text: string, source: string, kind: string }>}
 */
export async function extractText(input) {
  const kind = kindFor(input)

  if (kind === 'doc-legacy') {
    throw new Error(
      'Old .doc Word files are not supported. Save as .docx or paste the text.',
    )
  }
  if (kind === 'unknown') {
    throw new Error(
      'Unsupported file type. Use .txt, .md, .docx, or .pdf — or paste notes.',
    )
  }
  if (input.data == null) {
    throw new Error('No file data to extract.')
  }

  let raw = ''
  if (kind === 'text') raw = await extractPlainText(input.data)
  else if (kind === 'docx') raw = await extractDocx(input.data)
  else if (kind === 'pdf') raw = await extractPdf(input.data)

  const label =
    kind === 'pdf' ? 'PDF' : kind === 'docx' ? 'Word document' : 'file'
  const text = ensureUseful(raw, label)

  return { text, source: input.name || label, kind }
}

/**
 * @param {File} file
 */
export async function extractTextFromFile(file) {
  const kind = kindFor(file)
  const data =
    kind === 'text' ? await file.text() : await file.arrayBuffer()
  return extractText({ name: file.name, type: file.type, data })
}
