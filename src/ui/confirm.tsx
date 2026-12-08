/** Conferma prima di eliminare o rimuovere qualcosa: un solo foglio per tutta l'app. */
import { Trash2 } from 'lucide-react'
import { create } from 'zustand'
import { ConfirmSheet } from './kit'

interface Ask {
  title: string
  sub?: string
  /** testo del pulsante, "Elimina" se non indicato */
  action?: string
  onOk: () => void
}

const useAsk = create<{ ask: Ask | null }>(() => ({ ask: null }))

export const confirmDelete = (ask: Ask) => useAsk.setState({ ask })

const close = () => useAsk.setState({ ask: null })

export function ConfirmHost() {
  const ask = useAsk((s) => s.ask)
  return <ConfirmSheet open={!!ask} onClose={close} onConfirm={() => ask?.onOk()} icon={Trash2} title={ask?.title ?? ''} sub={ask?.sub} action={ask?.action ?? 'Elimina'} />
}
