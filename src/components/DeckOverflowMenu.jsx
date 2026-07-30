import { OverflowMenu } from './OverflowMenu.jsx'

export function DeckOverflowMenu({ deckId, onDelete, onExport }) {
  const items = [
    { id: 'edit', label: 'Edit', to: `/decks/${deckId}` },
    { id: 'stats', label: 'Stats', to: `/decks/${deckId}/stats` },
  ]
  if (onExport) {
    items.push({ id: 'export', label: 'Export JSON', onClick: onExport })
  }
  items.push({ id: 'delete', label: 'Delete', danger: true, onClick: onDelete })

  return <OverflowMenu label="Deck options" items={items} />
}
