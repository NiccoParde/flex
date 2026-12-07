import { CloudDownload, HardDrive, Loader2, Trash2 } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { fetchManifest, installPack, packStatus, removePack, type PackManifestItem } from '../lib/pack'
import { fmtN } from '../lib/calc'
import { success } from '../lib/native'
import { Card, Tile } from './kit'

const mb = (b: number) => `${fmtN(b / 1048576, b > 10 * 1048576 ? 0 : 1)} MB`

/** riga "Pacchetto offline" nel Profilo: scarica / stato / rimuovi */
export default function OfflinePack() {
  const [pack, setPack] = useState<PackManifestItem | null>(null)
  const [installed, setInstalled] = useState<{ version: string; products: number; bytes: number } | null>(null)
  const [progress, setProgress] = useState<number | null>(null)
  const [err, setErr] = useState('')
  const ac = useRef<AbortController | null>(null)

  const refresh = () => packStatus().then((r) => setInstalled(r[0] ?? null))
  useEffect(() => {
    void refresh()
    fetchManifest()
      .then((p) => setPack(p[0] ?? null))
      .catch(() => setPack(null))
    return () => ac.current?.abort()
  }, [])

  const download = async () => {
    if (!pack) return
    setErr('')
    setProgress(0)
    ac.current = new AbortController()
    try {
      await installPack(pack, setProgress, ac.current.signal)
      success()
      await refresh()
    } catch (e) {
      if ((e as Error).name !== 'AbortError') setErr((e as Error).message)
    } finally {
      setProgress(null)
    }
  }

  const update = pack && installed && pack.version !== installed.version

  return (
    <Card>
      <div className="flex items-center gap-3">
        <Tile icon={HardDrive} color="#22c3a6" size={30} />
        <div className="min-w-0 flex-1">
          <div className="text-[15px] font-medium">Prodotti italiani offline</div>
          <div className="truncate text-[12.5px] text-mute">
            {installed
              ? `${fmtN(installed.products)} prodotti · ${mb(installed.bytes)}`
              : pack
                ? `${fmtN(pack.products)} prodotti · ${mb(pack.bytes)}`
                : 'Pacchetto non disponibile'}
          </div>
        </div>
        {progress != null ? (
          <button onClick={() => ac.current?.abort()} className="press flex items-center gap-1.5 rounded-full bg-s3 px-3 py-1.5 text-[12.5px] font-semibold">
            <Loader2 size={14} className="animate-spin" /> {Math.round(progress * 100)}%
          </button>
        ) : installed && !update ? (
          <button
            onClick={async () => {
              await removePack()
              await refresh()
            }}
            className="press rounded-full bg-s3 p-2 text-mute"
            aria-label="Rimuovi pacchetto"
          >
            <Trash2 size={16} />
          </button>
        ) : (
          pack && (
            <button onClick={download} className="press flex items-center gap-1.5 rounded-full bg-accent px-3 py-1.5 text-[12.5px] font-semibold text-on-accent">
              <CloudDownload size={15} /> {update ? 'Aggiorna' : 'Scarica'}
            </button>
          )
        )}
      </div>
      {progress != null && (
        <div className="mt-3 h-1 overflow-hidden rounded-full bg-s3">
          <div className="h-full rounded-full bg-accent transition-[width]" style={{ width: `${progress * 100}%` }} />
        </div>
      )}
      {err && <div className="mt-2 text-[12px] text-down">{err}</div>}
      <div className="mt-2 text-[11.5px] leading-snug text-dim">
        Ricerca e codici a barre senza connessione. Dati {pack?.license ?? 'Open Food Facts (ODbL)'}.
      </div>
    </Card>
  )
}
