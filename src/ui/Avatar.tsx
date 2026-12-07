import type { Profile } from '../lib/types'

/** Foto profilo (o iniziale) in un cerchio */
export default function Avatar({ p, size = 56 }: { p: Pick<Profile, 'name' | 'photo'>; size?: number }) {
  return p.photo ? (
    <img src={p.photo} alt="" width={size} height={size} className="shrink-0 rounded-full object-cover" style={{ width: size, height: size }} />
  ) : (
    <div className="flex shrink-0 items-center justify-center rounded-full bg-accent font-bold text-on-accent" style={{ width: size, height: size, fontSize: size * 0.4 }}>
      {(p.name || 'F').slice(0, 1).toUpperCase()}
    </div>
  )
}

/** Ritaglia al centro in un quadrato 256 px e comprime in JPEG (resta nel dispositivo) */
export async function toAvatar(file: File): Promise<string> {
  const bmp = await createImageBitmap(file)
  const s = Math.min(bmp.width, bmp.height)
  const c = document.createElement('canvas')
  c.width = c.height = 256
  c.getContext('2d')!.drawImage(bmp, (bmp.width - s) / 2, (bmp.height - s) / 2, s, s, 0, 0, 256, 256)
  bmp.close()
  return c.toDataURL('image/jpeg', 0.85)
}
