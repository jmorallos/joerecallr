import { useCallback, useState } from 'react'
import { ConfirmDialog } from '../components/ConfirmDialog.jsx'

/**
 * Promise-based confirm using in-app Modal (not window.confirm).
 * @returns {[confirm: (opts) => Promise<boolean>, dialog: JSX.Element | null]}
 */
export function useConfirm() {
  const [state, setState] = useState(null)

  const confirm = useCallback((opts) => {
    return new Promise((resolve) => {
      setState({
        title: opts.title || 'Confirm',
        message: opts.message || '',
        confirmLabel: opts.confirmLabel || 'Confirm',
        cancelLabel: opts.cancelLabel || 'Cancel',
        danger: Boolean(opts.danger),
        resolve,
      })
    })
  }, [])

  const dialog = state ? (
    <ConfirmDialog
      open
      title={state.title}
      message={state.message}
      confirmLabel={state.confirmLabel}
      cancelLabel={state.cancelLabel}
      danger={state.danger}
      onClose={() => {
        state.resolve(false)
        setState(null)
      }}
      onConfirm={() => {
        state.resolve(true)
        setState(null)
      }}
    />
  ) : null

  return [confirm, dialog]
}
