import { parseCardSegments, splitInlineCode } from '../core/cardText.js'

/**
 * Lightweight card body renderer: fenced ``` blocks + inline `code`.
 * No syntax highlighter — monospace + themed surfaces only.
 */

function parseInline(text, keyPrefix) {
  return splitInlineCode(text).map((part, i) => {
    if (part.type === 'code') {
      return (
        <code key={`${keyPrefix}-c-${i}`} className="card-inline-code">
          {part.text}
        </code>
      )
    }
    return part.text
  })
}

export function CardText({ children, className = '' }) {
  const raw = children == null ? '' : String(children)
  const segments = parseCardSegments(raw)
  const classes = ['card-text', className].filter(Boolean).join(' ')

  return (
    <div className={classes}>
      {segments.map((seg, i) => {
        if (seg.type === 'code') {
          return (
            <pre
              key={`code-${i}`}
              className="card-code-block"
              data-lang={seg.lang || undefined}
            >
              <code>{seg.text}</code>
            </pre>
          )
        }
        const prose = seg.text
        if (!prose) return null
        const blocks = prose.split(/\n{2,}/)
        return blocks.map((block, bi) => {
          const trimmed = block.replace(/^\n+|\n+$/g, '')
          if (!trimmed) return null
          const lines = trimmed.split('\n')
          return (
            <p key={`prose-${i}-${bi}`} className="card-text-prose">
              {lines.map((line, li) => (
                <span key={`line-${i}-${bi}-${li}`}>
                  {li > 0 ? <br /> : null}
                  {parseInline(line, `${i}-${bi}-${li}`)}
                </span>
              ))}
            </p>
          )
        })
      })}
    </div>
  )
}
