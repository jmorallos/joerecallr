import { OverflowMenu } from './OverflowMenu.jsx'

export function DeckOverflowMenu({ deckId, onDelete }) {
  return (
    <OverflowMenu
      label="Deck options"
      items={[
        { id: 'edit', label: 'Edit', to: `/decks/${deckId}` },
        { id: 'delete', label: 'Delete', danger: true, onClick: onDelete },
      ]}
    />
  )
}
