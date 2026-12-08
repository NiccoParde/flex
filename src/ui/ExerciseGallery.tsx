/**
 * Foto e brevi video della propria esecuzione, legati all'esercizio.
 * La fotocamera mostra in trasparenza l'ultima ripresa per ripetere posa e inquadratura.
 */
import { Camera, ImagePlus, Play, Trash2 } from 'lucide-react'
import { useRef, useState } from 'react'
import { useStore, type Clip } from '../store'
import { dayKey, fmtShort, fmtFrom } from '../lib/calc'
import { photoToJpeg } from '../lib/files'
import { saveMedia } from '../lib/media'
import CameraShot from './Camera'
import { Btn, ConfirmSheet } from './kit'
import { Media, MediaViewer } from './Photos'

const MAX_MB = 40

export default function ExerciseGallery({ exId }: { exId: string }) {
  const all = useStore((s) => s.clips)
  const addClip = useStore((s) => s.addClip)
  const removeClip = useStore((s) => s.removeClip)
  const clips = all.filter((c) => c.exId === exId)
  const last = clips[clips.length - 1]
  const file = useRef<HTMLInputElement>(null)
  const [camera, setCamera] = useState(false)
  const [open, setOpen] = useState<Clip | null>(null)
  const [ask, setAsk] = useState<Clip | null>(null)
  const [error, setError] = useState('')

  const add = async (data: Blob, kind: 'photo' | 'video') => {
    try {
      addClip({ exId, date: dayKey(), media: await saveMedia(data), kind })
      setError('')
    } catch {
      setError('Salvataggio non riuscito: controlla lo spazio disponibile.')
    }
  }

  const pick = async (f: File) => {
    if (f.type.startsWith('video/')) {
      if (f.size > MAX_MB * 1024 * 1024) return setError(`Il video supera ${MAX_MB} MB: ritaglialo e riprova.`)
      return add(f, 'video')
    }
    try {
      await add(await (await fetch(await photoToJpeg(f, 1280))).blob(), 'photo')
    } catch {
      setError('File non leggibile.')
    }
  }

  return (
    <div className="mt-4">
      <div className="grid grid-cols-2 gap-2">
        <Btn variant="dark" icon={Camera} className="!h-11" onClick={() => setCamera(true)}>
          Fotocamera
        </Btn>
        <Btn variant="dark" icon={ImagePlus} className="!h-11" onClick={() => file.current?.click()}>
          Galleria
        </Btn>
      </div>
      <input
        ref={file}
        type="file"
        accept="image/*,video/*"
        hidden
        onChange={(e) => {
          const f = e.target.files?.[0]
          e.target.value = ''
          if (f) void pick(f)
        }}
      />
      {error && <div className="mt-2 px-1 text-[12.5px] text-warn">{error}</div>}

      {!clips.length && <div className="px-1 py-6 text-center text-[13px] leading-snug text-mute">Registra la tua esecuzione: dalla ripresa successiva vedrai in trasparenza la precedente, per ripetere la stessa posa e inquadratura.</div>}
      <div className="mt-3 grid grid-cols-3 gap-2">
        {[...clips].reverse().map((c) => (
          <button key={c.id} onClick={() => setOpen(c)} aria-label={`${c.kind === 'video' ? 'Video' : 'Foto'} ${fmtFrom('del', c.date)}`} className="press relative aspect-[3/4] overflow-hidden rounded-2xl">
            <Media id={c.media} kind={c.kind} className="h-full w-full" />
            {c.kind === 'video' && (
              <span className="absolute top-1.5 right-1.5 flex h-6 w-6 items-center justify-center rounded-full bg-[#000]/65 text-[#fff]">
                <Play size={12} fill="currentColor" />
              </span>
            )}
            <span className="num absolute bottom-1 left-1 rounded-md bg-[#000]/65 px-1.5 py-0.5 text-[10.5px] font-semibold text-[#fff]">{fmtShort(c.date)}</span>
          </button>
        ))}
      </div>

      {camera && (
        <CameraShot
          video
          ghost={last ? { media: last.media, kind: last.kind } : undefined}
          onClose={() => setCamera(false)}
          onCapture={(data, kind) => {
            setCamera(false)
            void add(data, kind)
          }}
        />
      )}
      {open && (
        <MediaViewer
          id={open.media}
          kind={open.kind}
          onClose={() => setOpen(null)}
          onDelete={() => {
            setAsk(open)
            setOpen(null)
          }}
        />
      )}
      <ConfirmSheet
        open={!!ask}
        onClose={() => setAsk(null)}
        onConfirm={() => {
          if (ask) removeClip(ask.id)
          setAsk(null)
        }}
        icon={Trash2}
        title={ask?.kind === 'video' ? 'Eliminare il video?' : 'Eliminare la foto?'}
        sub="L’operazione non è reversibile."
        action="Elimina"
      />
    </div>
  )
}
