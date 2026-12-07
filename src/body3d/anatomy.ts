import * as THREE from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import type { MuscleId } from '../lib/muscles'

/**
 * Modello anatomico: BodyParts3D (© The Database Center for Life Science, licenza CC BY-SA 2.1 Japan),
 * nella versione glTF di organui/muscles-3d. 177 muscoli, uno per mesh, nome = struttura anatomica.
 * Qui ogni struttura viene assegnata a uno dei 17 gruppi muscolari dell'app.
 * Le strutture non elencate (viso, muscoli profondi del collo, pavimento pelvico, mani, piedi…) restano neutre.
 */
const GROUPS: Record<Exclude<MuscleId, 'front-delt' | 'side-delt' | 'rear-delt'>, string[]> = {
  chest: ['pectoralis-major', 'pectoralis-minor', 'subclavius', 'serratus-anterior'],
  biceps: ['biceps-brachii', 'brachialis', 'coracobrachialis'],
  triceps: ['triceps-brachii', 'anconeus'],
  forearms: [
    'brachioradialis',
    'pronator-teres',
    'flexor-carpi-radialis',
    'palmaris-longus',
    'flexor-carpi-ulnaris',
    'flexor-digitorum-superficialis',
    'flexor-digitorum-profundus',
    'flexor-pollicis-longus',
    'pronator-quadratus',
    'supinator',
    'extensor-carpi-radialis-longus',
    'extensor-carpi-radialis-brevis',
    'extensor-digitorum',
    'extensor-digiti-minimi',
    'extensor-carpi-ulnaris',
    'abductor-pollicis-longus',
    'extensor-pollicis-brevis',
    'extensor-pollicis-longus',
    'extensor-indicis',
  ],
  abs: ['rectus-abdominis', 'pyramidalis', 'linea-alba', 'transversus-abdominis'],
  obliques: ['external-oblique', 'internal-oblique'],
  traps: ['trapezius', 'sternocleidomastoid', 'splenius-capitis', 'splenius-cervicis', 'semispinalis'],
  lats: ['latissimus-dorsi', 'teres-major'],
  'upper-back': [
    'rhomboid-major',
    'rhomboid-minor',
    'infraspinatus',
    'supraspinatus',
    'teres-minor',
    'subscapularis',
    'levator-scapulae',
    'serratus-posterior-superior',
  ],
  'lower-back': ['iliocostalis', 'longissimus', 'spinalis', 'multifidus', 'quadratus-lumborum', 'serratus-posterior-inferior', 'rotatores'],
  glutes: [
    'gluteus-maximus',
    'gluteus-medius',
    'gluteus-minimus',
    'tensor-fasciae-latae',
    'piriformis',
    'gemellus-superior',
    'gemellus-inferior',
    'obturator-internus',
    'obturator-externus',
    'quadratus-femoris',
  ],
  quadriceps: [
    'rectus-femoris',
    'vastus-lateralis',
    'vastus-medialis',
    'vastus-intermedius',
    'sartorius',
    'adductor-longus',
    'adductor-brevis',
    'adductor-minimus',
    'gracilis',
    'pectineus',
    'iliacus',
    'psoas-major',
  ],
  hamstrings: ['biceps-femoris', 'semitendinosus', 'semimembranosus', 'adductor-magnus'],
  calves: [
    'gastrocnemius',
    'soleus',
    'plantaris',
    'calcaneal-tendon',
    'popliteus',
    'tibialis-posterior',
    'tibialis-anterior',
    'fibularis-longus',
    'fibularis-brevis',
    'fibularis-tertius',
    'extensor-digitorum-longus',
    'extensor-hallucis-longus',
    'flexor-digitorum-longus',
    'flexor-hallucis-longus',
  ],
}

const BY_NAME = new Map<string, MuscleId>()
for (const [id, names] of Object.entries(GROUPS)) for (const n of names) BY_NAME.set(n, id as MuscleId)

export const ANAT_URL = import.meta.env.BASE_URL + 'models/muscles.glb'
/** altezza del modello nelle sue unità */
export const ANAT_H = 6.586
/** y del punto più basso del modello */
export const ANAT_MIN_Y = -3.293

export interface Anatomy {
  root: THREE.Group
  /** mesh con le loro assegnazioni (un solo muscolo, oppure i tre fasci del deltoide) */
  parts: { mesh: THREE.Mesh; muscle: MuscleId | null; deltoid?: boolean }[]
}

let cache: Promise<Anatomy> | null = null

/** il deltoide è un'unica mesh per entrambe le spalle: i triangoli vengono divisi in fascio anteriore, laterale, posteriore */
function splitDeltoid(mesh: THREE.Mesh) {
  const g = mesh.geometry as THREE.BufferGeometry
  const pos = g.getAttribute('position')
  const idx = g.getIndex()
  if (!idx) return false
  // intervallo z per ciascuna spalla (x<0 / x>0)
  const zr = { '-1': [Infinity, -Infinity], '1': [Infinity, -Infinity] } as Record<string, [number, number]>
  for (let i = 0; i < pos.count; i++) {
    const k = pos.getX(i) < 0 ? '-1' : '1'
    zr[k][0] = Math.min(zr[k][0], pos.getZ(i))
    zr[k][1] = Math.max(zr[k][1], pos.getZ(i))
  }
  const buckets: number[][] = [[], [], []] // 0 anteriore, 1 laterale, 2 posteriore
  for (let t = 0; t < idx.count; t += 3) {
    const a = idx.getX(t)
    const b = idx.getX(t + 1)
    const c = idx.getX(t + 2)
    const cx = (pos.getX(a) + pos.getX(b) + pos.getX(c)) / 3
    const cz = (pos.getZ(a) + pos.getZ(b) + pos.getZ(c)) / 3
    const [lo, hi] = zr[cx < 0 ? '-1' : '1']
    const u = (cz - lo) / (hi - lo || 1)
    buckets[u > 0.62 ? 0 : u < 0.38 ? 2 : 1].push(a, b, c)
  }
  const out = new Uint32Array(idx.count)
  g.clearGroups()
  let o = 0
  buckets.forEach((bk, mi) => {
    out.set(bk, o)
    g.addGroup(o, bk.length, mi)
    o += bk.length
  })
  g.setIndex(new THREE.BufferAttribute(out, 1))
  return true
}

export function loadAnatomy(): Promise<Anatomy> {
  if (!cache) {
    cache = new GLTFLoader().loadAsync(ANAT_URL).then((gltf) => {
      const root = new THREE.Group()
      const parts: Anatomy['parts'] = []
      gltf.scene.updateMatrixWorld(true)
      const meshes: THREE.Mesh[] = []
      gltf.scene.traverse((o) => {
        if ((o as THREE.Mesh).isMesh) meshes.push(o as THREE.Mesh)
      })
      for (const m of meshes) {
        const name = m.name || m.parent?.name || ''
        const mesh = new THREE.Mesh(m.geometry)
        mesh.name = name
        mesh.matrixAutoUpdate = false
        mesh.matrix.copy(m.matrixWorld)
        if (name === 'deltoid') {
          const ok = splitDeltoid(mesh)
          parts.push({ mesh, muscle: null, deltoid: ok })
        } else parts.push({ mesh, muscle: BY_NAME.get(name) ?? null })
        root.add(mesh)
      }
      return { root, parts }
    })
    cache.catch(() => (cache = null))
  }
  return cache
}

/** nome del fascio del deltoide dato l'indice di materiale */
export const DELT_PARTS: MuscleId[] = ['front-delt', 'side-delt', 'rear-delt']

export const ANAT_CREDIT =
  'Modello anatomico: BodyParts3D, © The Database Center for Life Science, licenza CC Attribution-Share Alike 2.1 Japan (versione glTF: organui/muscles-3d).'
