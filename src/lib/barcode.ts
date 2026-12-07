/**
 * Scansione EAN/UPC deterministica: BarcodeDetector nativo se presente (Chrome/Android),
 * altrimenti ZXing (decodifica in JavaScript dei fotogrammi della fotocamera). Nessun servizio esterno.
 */
import type { IScannerControls } from '@zxing/browser'

/** cifra di controllo GTIN (EAN-8, UPC-A 12, EAN-13, GTIN-14) — algoritmo modulo 10 */
export function isValidGtin(code: string): boolean {
  if (!/^\d{8}$|^\d{12,14}$/.test(code)) return false
  const d = code.split('').map(Number)
  const check = d.pop()!
  let sum = 0
  for (let i = d.length - 1, w = 3; i >= 0; i--, w = w === 3 ? 1 : 3) sum += d[i] * w
  return (10 - (sum % 10)) % 10 === check
}

/** UPC-A (12 cifre) → EAN-13 con zero iniziale, come lo indicizza Open Food Facts */
export const normalizeGtin = (code: string) => (code.length === 12 ? '0' + code : code)

const FORMATS = ['ean_13', 'ean_8', 'upc_a', 'upc_e']

type Detector = { detect: (s: CanvasImageSource) => Promise<{ rawValue: string }[]> }
declare global {
  interface Window {
    BarcodeDetector?: new (o?: { formats: string[] }) => Detector
  }
}

/**
 * Avvia la fotocamera posteriore e chiama onCode alla prima lettura valida (checksum ok,
 * confermata su due letture consecutive per evitare falsi positivi). Ritorna la funzione di stop.
 */
export async function startScanner(video: HTMLVideoElement, onCode: (code: string) => void): Promise<() => void> {
  let last = ''
  let stopped = false
  const accept = (raw: string) => {
    const code = raw.replace(/\D/g, '')
    if (!isValidGtin(code)) return
    if (code === last) {
      stopped = true
      onCode(normalizeGtin(code))
    }
    last = code
  }

  if (window.BarcodeDetector) {
    const stream = await navigator.mediaDevices.getUserMedia({
      video: { facingMode: 'environment', width: { ideal: 1280 }, height: { ideal: 720 } },
      audio: false,
    })
    video.srcObject = stream
    await video.play()
    const det = new window.BarcodeDetector({ formats: FORMATS })
    const stop = () => {
      stopped = true
      stream.getTracks().forEach((t) => t.stop())
      video.srcObject = null
    }
    const loop = async () => {
      if (stopped) return stop()
      const r = await det.detect(video).catch(() => [])
      for (const x of r) accept(x.rawValue)
      if (stopped) return stop()
      setTimeout(loop, 90)
    }
    void loop()
    return stop
  }

  const [{ BrowserMultiFormatReader }, { BarcodeFormat, DecodeHintType }] = await Promise.all([
    import('@zxing/browser'),
    import('@zxing/library'),
  ])
  const hints = new Map()
  hints.set(DecodeHintType.POSSIBLE_FORMATS, [BarcodeFormat.EAN_13, BarcodeFormat.EAN_8, BarcodeFormat.UPC_A, BarcodeFormat.UPC_E])
  hints.set(DecodeHintType.TRY_HARDER, true)
  const reader = new BrowserMultiFormatReader(hints, { delayBetweenScanAttempts: 80 })
  let controls: IScannerControls | null = null
  controls = await reader.decodeFromConstraints(
    { video: { facingMode: 'environment', width: { ideal: 1280 }, height: { ideal: 720 } }, audio: false },
    video,
    (res) => {
      if (stopped || !res) return
      accept(res.getText())
      if (stopped) controls?.stop()
    },
  )
  return () => {
    stopped = true
    controls?.stop()
  }
}
