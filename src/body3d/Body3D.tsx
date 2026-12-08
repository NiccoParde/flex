import { useEffect, useRef, useState } from 'react'
import * as THREE from 'three'
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'
import type { MeasureKey } from '../lib/types'
import type { MuscleId } from '../lib/muscles'
import { heatColor } from '../lib/heatmap'
import { onColor } from '../lib/theme'
import { ANAT_H, ANAT_MIN_Y, DELT_PARTS, loadAnatomy } from './anatomy'

/** misura -> muscoli evidenziati */
export const MEASURE_MUSCLES: Record<MeasureKey, MuscleId[]> = {
  collo: ['traps'],
  spalle: ['front-delt', 'side-delt', 'rear-delt'],
  petto: ['chest'],
  braccio: ['biceps', 'triceps'],
  avambraccio: ['forearms'],
  vita: ['abs', 'obliques', 'lower-back'],
  fianchi: ['glutes'],
  coscia: ['quadriceps', 'hamstrings'],
  polpaccio: ['calves'],
}

/**
 * Modello anatomico 3D (BodyParts3D). Colori: grigio neutro; con `heat` ogni muscolo prende la tinta
 * della mappa termica (carico recente); `focus` e `selected` lo evidenziano con il colore principale.
 */
export default function Body3D({
  height,
  focus,
  heat,
  selected,
  onPick,
  view,
  spin = true,
}: {
  height: number
  /** vista richiesta (n cambia a ogni tocco, anche sulla stessa vista) */
  view?: { side: 'front' | 'side' | 'back'; n: number }
  /** rotazione automatica */
  spin?: boolean
  focus?: MeasureKey | null
  /** intensità 0-1 per muscolo (carico recente): se presente colora il modello con la mappa termica */
  heat?: Partial<Record<MuscleId, number>>
  selected?: MuscleId | null
  onPick?: (m: MuscleId | null) => void
}) {
  const pick = useRef(onPick)
  pick.current = onPick
  const host = useRef<HTMLDivElement>(null)
  const turning = useRef(spin)
  turning.current = spin
  const orbit = useRef<{ camera: THREE.PerspectiveCamera; controls: OrbitControls } | null>(null)
  const [failed, setFailed] = useState(false)
  const st = useRef<{
    scene: THREE.Scene
    anat?: THREE.Group
    mats?: THREE.Material[]
    renderer: THREE.WebGLRenderer
    /** il prossimo fotogramma va ridisegnato */
    invalidate: () => void
    dispose: () => void
  } | null>(null)

  // setup una volta
  useEffect(() => {
    const el = host.current!
    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true })
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
    renderer.setSize(el.clientWidth, el.clientHeight)
    renderer.toneMapping = THREE.ACESFilmicToneMapping
    renderer.outputColorSpace = THREE.SRGBColorSpace
    el.appendChild(renderer.domElement)

    const scene = new THREE.Scene()
    const camera = new THREE.PerspectiveCamera(30, el.clientWidth / el.clientHeight, 1, 2000)
    camera.position.set(0, 10, 420)
    const ray = new THREE.Raycaster()

    scene.add(new THREE.HemisphereLight(0xffffff, 0x101010, 1.1))
    const key = new THREE.DirectionalLight(0xffffff, 2.2)
    key.position.set(120, 200, 220)
    scene.add(key)
    const rim = new THREE.DirectionalLight(0x9fc3ff, 2.4)
    rim.position.set(-200, 120, -220)
    scene.add(rim)
    const rim2 = new THREE.DirectionalLight(0xffffff, 1.2)
    rim2.position.set(220, 60, -160)
    scene.add(rim2)

    const controls = new OrbitControls(camera, renderer.domElement)
    controls.enablePan = false
    controls.enableZoom = true
    controls.minDistance = 220
    controls.maxDistance = 520
    controls.minPolarAngle = Math.PI * 0.12
    controls.maxPolarAngle = Math.PI * 0.68
    controls.autoRotate = turning.current
    controls.autoRotateSpeed = 1.6
    controls.enableDamping = true
    controls.target.set(0, 2, 0)
    let idle: ReturnType<typeof setTimeout>
    controls.addEventListener('start', () => {
      controls.autoRotate = false
      clearTimeout(idle)
    })
    controls.addEventListener('end', () => {
      idle = setTimeout(() => (controls.autoRotate = turning.current), 4000)
    })
    orbit.current = { camera, controls }

    // tocco su un muscolo (senza trascinamento)
    let down: [number, number] | null = null
    const cv = renderer.domElement
    const onDown = (e: PointerEvent) => (down = [e.clientX, e.clientY])
    const onUp = (e: PointerEvent) => {
      if (!down || Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 6) return
      const r = cv.getBoundingClientRect()
      ray.setFromCamera(new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1), camera)
      const meshes: THREE.Object3D[] = []
      scene.traverse((o) => {
        if (o.userData.muscle || o.userData.part || o.userData.muscles) meshes.push(o)
      })
      const hit = ray.intersectObjects(meshes, false)[0]
      const ud = hit?.object.userData
      const m = ud?.muscle ?? (ud?.muscles ? ud.muscles[hit?.face?.materialIndex ?? 1] : undefined)
      pick.current?.((m as MuscleId | undefined) ?? null)
    }
    cv.addEventListener('pointerdown', onDown)
    cv.addEventListener('pointerup', onUp)

    // si disegna solo quando qualcosa cambia (rotazione, tocco, colori) e il modello è in vista
    let raf = 0
    let dirty = true
    let visible = true
    const invalidate = () => {
      dirty = true
    }
    controls.addEventListener('change', invalidate)
    const io = new IntersectionObserver(([e]) => {
      visible = e.isIntersecting
      if (visible) dirty = true
    })
    io.observe(el)
    const loop = () => {
      raf = requestAnimationFrame(loop)
      // fuori schermo, coperto da una schermata o da un foglio: la scheda grafica resta libera
      if (!visible || document.documentElement.dataset.sheet || el.closest('[data-covered]')) return
      controls.update()
      if (!dirty) return
      dirty = false
      renderer.render(scene, camera)
    }
    loop()

    const ro = new ResizeObserver(() => {
      renderer.setSize(el.clientWidth, el.clientHeight)
      camera.aspect = el.clientWidth / el.clientHeight
      camera.updateProjectionMatrix()
      dirty = true
    })
    ro.observe(el)

    st.current = {
      scene,
      renderer,
      invalidate,
      dispose: () => {
        cancelAnimationFrame(raf)
        io.disconnect()
        clearTimeout(idle)
        cv.removeEventListener('pointerdown', onDown)
        cv.removeEventListener('pointerup', onUp)
        ro.disconnect()
        controls.dispose()
        renderer.dispose()
        el.removeChild(renderer.domElement)
      },
    }
    return () => st.current?.dispose()
  }, [])

  useEffect(() => {
    if (orbit.current) orbit.current.controls.autoRotate = spin
  }, [spin])

  // vista frontale, laterale o posteriore: stessa distanza, nuova direzione
  useEffect(() => {
    const o = orbit.current
    if (!o || !view) return
    const d = Math.hypot(o.camera.position.x, o.camera.position.z) || 420
    const a = view.side === 'front' ? 0 : view.side === 'side' ? Math.PI / 2 : Math.PI
    o.camera.position.set(Math.sin(a) * d, 10, Math.cos(a) * d)
    o.controls.update()
  }, [view])

  // (ri)colora il modello
  useEffect(() => {
    const s = st.current
    if (!s) return
    // il modello anatomico è condiviso (geometrie in cache): si rilasciano solo i materiali
    if (s.anat) s.scene.remove(s.anat)
    s.anat = undefined
    s.invalidate()
    s.mats?.forEach((m) => m.dispose())
    s.mats = []

    const hi = new Set<MuscleId>(focus ? MEASURE_MUSCLES[focus] : [])
    if (selected) hi.add(selected)
    const css = getComputedStyle(document.documentElement).getPropertyValue('--color-accent').trim() || '#ffffff'
    // sui temi chiari il colore principale può essere quasi nero: sul modello non si vedrebbe
    const accent = onColor(css) === '#ffffff' && new THREE.Color(css).getHSL({ h: 0, s: 0, l: 0 }).l < 0.2 ? '#4f8cff' : css
    const cache = new Map<string, THREE.Material>()
    const mm = (id: MuscleId) => {
      let m = cache.get(id)
      if (!m) {
        const on = hi.has(id)
        const t = heat ? (heat[id] ?? 0) : 0
        // mappa termica: grigio se a riposo, poi giallo → arancio → rosso → vinaccia → viola
        const base = on ? new THREE.Color(accent) : t > 0 ? new THREE.Color(heatColor(t)) : new THREE.Color(heat ? 0x76767e : 0x92929a)
        m = new THREE.MeshStandardMaterial({
          color: base,
          roughness: 0.55,
          metalness: 0.15,
          emissive: base,
          emissiveIntensity: on ? 0.45 : t > 0 ? 0.3 : 0.08,
          side: THREE.DoubleSide,
        })
        cache.set(id, m)
        s.mats!.push(m)
      }
      return m
    }

    let dead = false
    loadAnatomy()
      .then(({ root, parts }) => {
        if (dead) return
        setFailed(false)
        const neutral = new THREE.MeshStandardMaterial({ color: 0x4a4a52, roughness: 0.7, metalness: 0.05, emissive: 0x0a0a0c, side: THREE.DoubleSide })
        s.mats!.push(neutral)
        for (const p of parts) {
          const ud = p.mesh.userData
          ud.muscle = undefined
          ud.muscles = undefined
          ud.part = undefined
          if (p.deltoid) {
            p.mesh.material = DELT_PARTS.map(mm)
            ud.muscles = DELT_PARTS
          } else if (p.muscle) {
            p.mesh.material = mm(p.muscle)
            ud.muscle = p.muscle
          } else {
            p.mesh.material = neutral
            ud.part = 'anat'
          }
        }
        const g = new THREE.Group()
        g.add(root)
        const k = height / ANAT_H
        g.scale.setScalar(k)
        g.position.y = -height * 0.5 + 6 - ANAT_MIN_Y * k
        s.anat = g
        s.scene.add(g)
        s.invalidate()
      })
      .catch(() => {
        if (!dead) setFailed(true)
      })

    return () => {
      dead = true
    }
  }, [height, focus, heat, selected])

  return (
    <div ref={host} className="h-full w-full cursor-grab active:cursor-grabbing">
      {failed && <div className="pointer-events-none absolute inset-0 flex items-center justify-center text-[13px] text-dim">Modello non disponibile</div>}
    </div>
  )
}
