# Flex

Allenamento, alimentazione e corpo in un'unica app Android, offline-first, senza AI né account:
ogni calcolo è deterministico e i dati restano sul telefono (SQLite). Internet serve solo per le foto delle ricette,
le ricette di TheMealDB e i prodotti confezionati non ancora salvati.

## Avvio

```bash
npm install
npm run dev            # http://localhost:5180  ·  anteprima in cornice telefono: /preview.html
npm run build          # type-check + build di produzione in dist/
npm run preview        # serve dist/
```

## Dove sta cosa

| Area | File |
| --- | --- |
| Schema SQLite (dispositivo) | `src/db/schema.ts` → generato in `db/schema.sqlite.sql` |
| Schema PostgreSQL (server/sync) | `db/schema.postgres.sql` — pg_trgm, `search_foods()`, `e1rm()`, `detect_prs()`, `muscle_heatmap()` |
| Database nel browser | `src/db/worker.ts` (sqlite-wasm su OPFS, fallback IndexedDB), `src/db/client.ts`, `src/db/repo.ts` |
| Ricerca alimenti con refusi | FTS5 + trigrammi in `src/db/worker.ts`, ranking in `src/lib/rank.ts` |
| Open Food Facts (EAN + ricerca) | `src/lib/off.ts`, `src/lib/off-map.ts` — cache in `cached_foods` |
| Scanner codici a barre | `src/lib/barcode.ts` (BarcodeDetector o ZXing, checksum GTIN) |
| Pacchetto offline | `src/lib/pack.ts`, `scripts/build-pack.mjs`, `public/packs/manifest.json` |
| 1RM, volume, record | `src/lib/training.ts` — salvataggio in `src/store.ts` → `repo.saveWorkout` |
| Heatmap muscolare | `src/lib/heatmap.ts` (JSON) + `src/ui/heatmap/` (SVG fronte/retro) |
| Voto dei pasti A–F | `src/lib/grade.ts`, `src/ui/Grade.tsx` |
| Ricette | `src/lib/recipes.ts` (ricettario offline + TheMealDB), `src/lib/ingredients.ts`, `public/recipes/book.json` (generato), `src/screens/Recipes.tsx`, `Shopping.tsx` |
| Riepiloghi (PDF, testo, CSV) | `src/lib/report.ts`, `src/lib/pdf.ts`, `src/screens/Summaries.tsx` |
| Tendenze del peso e dispendio | `src/lib/trends.ts` |
| Recupero, timer, galleria | `src/lib/recovery.ts`, `src/ui/IntervalTimer.tsx`, `src/ui/ExerciseGallery.tsx` |
| Blocco privacy | `src/lib/lock.ts`, `src/ui/LockScreen.tsx` |
| Widget, icone, scorciatoie | `FlexWidgets.java`, `FlexWidgetProvider.java`, `scripts/build-android-icons.py` |
| Tutorial interattivo | `src/ui/Tour.tsx` |
| Passi | `FlexNativePlugin.java` (Recording API), `src/lib/steps.ts`, `src/screens/Steps.tsx` |
| Colori e temi | `src/lib/theme.ts`, `src/screens/Colors.tsx` |
| Guida nell'app | `src/screens/Guide.tsx`, immagini in `public/guide/` |

### Regole di calcolo

- **1RM stimato**: 1 rep = peso; 2–10 rep = media di Epley `w·(1+r/30)` e Brzycki `w·36/(37−r)`; 11–20 rep = Epley; oltre 20 non stimato.
- **Volume** di sessione: Σ peso × ripetizioni delle serie completate (riscaldamento incluso).
- **Record** (peso massimo, 1RM stimato, miglior serie, più ripetizioni): confronto con lo storico al salvataggio, riscaldamento escluso; la prima volta che si esegue un esercizio fissa la base.
- **Heatmap**: +1 per serie al muscolo primario, +0,5 a ciascun secondario; intensità = min(1, serie a settimana ÷ 20) → 10 serie/sett. = 0,5. Periodi 7/30/90 giorni.
- **Voto del pasto**: si parte da 62 punti e si aggiunge o toglie per proteine (rispetto alla quota del piano), frutta e verdura, fibre, zuccheri non da frutta e latte, grassi saturi, sale, dolci/snack/alcol/salumi e calorie attese per quel pasto. A ≥ 82, B ≥ 69, C ≥ 56, D ≥ 43, E ≥ 30, altrimenti F.
- **Ricette**: le fonti non danno valori affidabili. Il tempo si ricava dai minuti scritti nel procedimento, la resa in porzioni dal peso degli ingredienti, i macro dalle quantità convertite in grammi × valori USDA. Sono stime, proporzionali alle porzioni scelte.
- **Dispendio reale**: calorie medie degli ultimi 28 giorni − andamento del peso × 7.700 kcal/kg; servono almeno 14 giorni di diario e 4 pesate su due settimane.
- **Recupero muscolare**: ogni seduta lascia una fatica proporzionale alle serie (primario 1, secondari 0,5) che si esaurisce in 24–96 ore. Indicativo.

## Dati

```bash
# seed (alimenti generici + esercizi) → public/db/seed.sqlite
node scripts/build-seed.mjs --usda <cartella SR Legacy CSV> --ex <exercises-dataset.json> --free <free-exercise-db.json>

# pacchetto offline dei prodotti venduti in Italia (dump completo, ~150 MB compressi)
curl -LO https://static.openfoodfacts.org/data/openfoodfacts-products.jsonl.gz
node scripts/build-pack.mjs --jsonl openfoodfacts-products.jsonl.gz --out dist-packs --base-url https://<cdn>/packs/
# → dist-packs/it-off-<data>.pack (SQLite compresso gzip) + manifest.json
# pubblicare dist-packs/ e compilare l'app con VITE_PACK_MANIFEST=https://<cdn>/packs/manifest.json

# valori degli ingredienti delle ricette → src/lib/recipe-data.ts (tabella in scripts/data/recipe-ingredients.txt)
node scripts/build-recipe-ingredients.mjs --usda <cartella SR Legacy CSV> [--check <elenco ingredienti TheMealDB.json>]

# pacchetto di prova (poche centinaia di prodotti via API): è quello incluso nell'app
node scripts/build-pack.mjs --sample 300 --out public/packs

# ricettario offline → public/recipes/book.json (3.206 ricette)
node scripts/fetch-wikibooks.mjs <cartella temporanea>
node scripts/build-recipes.mjs <cartella temporanea> [--report]

# icone alternative, scorciatoie e alias nel manifest (dopo aver cambiato src/lib/appIcon.ts)
python scripts/build-android-icons.py
```

L'app installa da sola il pacchetto incluso al primo avvio: lo decomprime, lo importa su OPFS e lo verifica
con dimensione attesa, `PRAGMA quick_check` e versione prima di usarlo.

## Android

Requisiti: JDK 21 e Android SDK (Android Studio). Il progetto nativo è in `android/`.

```bash
npm run build && npx cap sync android
npx cap open android                 # Android Studio → Run sul telefono o sull'emulatore
# oppure da riga di comando:
cd android && ./gradlew assembleDebug   # → app/build/outputs/apk/debug/app-debug.apk
```

Il percorso dell'SDK è in `android/local.properties`; `android.overridePathCheck=true` in
`android/gradle.properties` serve perché il percorso del progetto contiene caratteri non ASCII.
L'APK di debug compilato è anche in `Flex-Alpha-1.5-debug.apk` (versione in `src/lib/version.ts`, `android/app/build.gradle` e `package.json`: aggiornarle insieme a ogni modifica).

Configurato: tema nero, icone adattive a scelta (un `activity-alias` per combinazione), barre di sistema edge-to-edge,
fotocamera, notifiche locali, Health Connect, passi (permesso Attività fisica), biometria, widget, scorciatoie,
schema `https://localhost` (necessario per OPFS).

## Animazioni degli esercizi (GIF)

Di default l'app mostra due fotogrammi dimostrativi (free-exercise-db, pubblico dominio) in dissolvenza.
Le GIF di Hevy e di Gym visual sono proprietarie e **non** sono incluse né scaricate. Se hai una licenza per un
pacchetto di GIF, copialo in `public/anim/` come `<id esercizio>.gif` e aggiungi `public/anim/manifest.json`
con l'elenco degli id (es. `["0001","0002"]`): l'app le usa al posto dei fotogrammi, esercizio per esercizio.

## Importazione ed esportazione CSV

Profilo → Importa / esporta CSV. Esporta diario, allenamenti e misure corporee.
Importa Hevy, Strong, Samsung Health, diari alimentari generici e misure; il formato è riconosciuto dalle intestazioni.

## Fonti e licenze

| Dati | Licenza |
| --- | --- |
| USDA FoodData Central, SR Legacy (nomi tradotti, porzioni italiane, valori degli ingredienti delle ricette) | CC0 / pubblico dominio |
| Wikibooks, libri di cucina italiano e inglese (testi del ricettario incluso, adattati) | **CC BY-SA 4.0** — © autori di Wikibooks: attribuzione e stessa licenza per `book.json` |
| Foto delle ricette di Wikibooks (Wikimedia, caricate online, non incluse) | licenza propria di ogni file |
| Icone alternative e scorciatoie: tracciati Lucide | ISC |
| TheMealDB (ricette e foto, scaricate quando si cerca, non incluse nell'app) | chiave di prova "1": solo sviluppo e studio; **per pubblicare sull'app store serve la chiave da sostenitore** |
| Valori nutrizionali degli alimenti curati: riferimento CREA "Tabelle di composizione degli alimenti" | compilati a mano |
| Open Food Facts (prodotti, codici a barre, pacchetto offline) | ODbL 1.0 — © contributori Open Food Facts |
| hasaneyldrm/exercises-dataset (testi, muscoli, istruzioni in italiano) | MIT — le GIF di Gym visual **non** sono incluse |
| yuhonas/free-exercise-db (immagini degli esercizi) | Unlicense |
| Modello 3D dei muscoli: BodyParts3D, © The Database Center for Life Science (versione glTF di organui/muscles-3d, `public/models/muscles.glb`) | **CC BY-SA 2.1 Japan** — attribuzione e stessa licenza per il file del modello |
| Poligoni della mappa muscolare, da react-body-highlighter | MIT © 2020 GV79 |
| Inter (font) | SIL OFL 1.1 |
