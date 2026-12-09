/** Apre l'importazione quando un file CSV viene condiviso con Flex da un'altra app. */
import { useEffect, useState } from 'react'
import DataSheet from '../screens/DataTransfer'
import { onIncoming, takeIncoming, type IncomingFile } from '../lib/incoming'
import { useStore } from '../store'

export function IncomingCsvHost() {
  const ready = useStore((s) => s.hydrated && s.onboarded)
  const [file, setFile] = useState<IncomingFile | null>(null)

  useEffect(() => {
    if (!ready) return
    let alive = true
    void takeIncoming().then((f) => alive && f && setFile(f))
    const off = onIncoming(setFile)
    return () => {
      alive = false
      off()
    }
  }, [ready])

  if (!file) return null
  return <DataSheet open onClose={() => setFile(null)} incoming={file} />
}
