/** Messaggi tra UI e worker SQLite */
export type DbName = 'main' | 'ref' | 'pack'
export type Params = (string | number | null)[]

export type Req =
  | { op: 'init' }
  | { op: 'all'; db: DbName; sql: string; params?: Params }
  | { op: 'run'; db: DbName; sql: string; params?: Params }
  | { op: 'tx'; db: DbName; stmts: [string, Params][] }
  | { op: 'searchFoods'; q: string; limit: number }
  | { op: 'barcode'; code: string }
  | { op: 'installPack'; stream: ReadableStream<Uint8Array>; info: { id: string; version: string; sha256: string; size: number } }
  | { op: 'removePack' }
  | { op: 'export' }

export interface InitInfo {
  mode: 'opfs' | 'memory'
  seedVersion?: string
  legacy: Record<string, string>
  pack: { version?: string; products: number } | null
}

/** riga della tabella foods (colonne usate dall'app) */
export interface FoodRow {
  id: string
  barcode: string | null
  name: string
  brand: string | null
  is_custom: number
  source: 'crea' | 'usda' | 'openfoodfacts' | 'user'
  serving_size_g: number | null
  calories_100g: number
  protein_100g: number
  carbs_100g: number
  fat_100g: number
  fiber_100g: number | null
  sugars_100g: number | null
  sat_fat_100g: number | null
  salt_100g: number | null
  aliases: string
  emoji: string | null
  category: string | null
  portions_json: string
  image_url: string | null
  nutriscore: string | null
}

export interface SearchHit {
  row: FoodRow
  score: number
  db: DbName
}
