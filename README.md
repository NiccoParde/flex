# Flex

Allenamento, alimentazione e corpo in un'unica app Android, offline-first, senza AI né account:
ogni calcolo è deterministico e i dati restano sul telefono (SQLite). Internet serve per le ricette (Giallo Zafferano,
Fatto in casa da Benedetta, Tavolartegusto, Il Cucchiaio d'Argento, Buonissimo) e per cercare i prodotti confezionati non ancora salvati.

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
| Ricerca degli alimenti e porzioni | `src/lib/foodSearch.ts` (telefono, poi rete), `src/lib/nlp.ts` (frasi con quantità), `src/lib/portion.ts` (peso di un pezzo), `src/lib/baseFoods.ts` |
| Open Food Facts (EAN + ricerca) | `src/lib/off.ts`, `src/lib/off-map.ts` — cache in `cached_foods` |
| Scanner codici a barre | `src/lib/barcode.ts` (BarcodeDetector o ZXing, checksum GTIN) |
| Pacchetto offline | `src/lib/pack.ts`, `scripts/build-pack.mjs`, `public/packs/manifest.json` |
| 1RM, volume, record | `src/lib/training.ts` — salvataggio in `src/store.ts` → `repo.saveWorkout` |
| Heatmap muscolare | `src/lib/heatmap.ts` (JSON) + `src/ui/heatmap/` (SVG fronte/retro) |
| Voto dei pasti A–F | `src/lib/grade.ts`, `src/ui/Grade.tsx` |
| Ricette | `src/lib/recipes.ts` (lettura delle pagine), `src/lib/recipeSites.ts` (siti), `src/lib/recipeIndex.ts` (elenchi di Benedetta, Tavolartegusto, Cucchiaio d'Argento e Buonissimo), `src/lib/ingredients.ts` + `ingredients-it.txt`, `src/screens/Recipes.tsx`, `Shopping.tsx` |
| Gusti e preset | `src/lib/tastes.ts`, `src/ui/Tastes.tsx`, `src/lib/presets.ts`, `src/ui/PresetsCard.tsx` |
| Sonno | `src/ui/SleepSection.tsx` (registrazione e grafico in Corpo), `src/lib/sleepAuto.ts` (stima dall'inattività del telefono) |
| Esercizi e categorie | `src/lib/exercises.ts`, `src/ui/exercise-icons.tsx`, `src/screens/ExercisePicker.tsx`, `ExerciseDetail.tsx` |
| Trascinamento, riepilogo in allenamento | `src/ui/Sortable.tsx`, `src/ui/WorkoutStats.tsx` |
| Immagini degli esercizi | `src/lib/exercise-images.ts` (abbinamenti con yuhonas/free-exercise-db) |
| Cardio, tempo e distanza | `src/lib/measure.ts` (tipo di ogni esercizio e consumi medi), `src/ui/TimeInput.tsx`, cronometro in `src/screens/ActiveWorkout.tsx` |
| Health Connect | `src/lib/health.ts` (lettura), `src/lib/healthWrite.ts` + `FlexHealthPlugin.kt` (scrittura) |
| Conferme di eliminazione | `src/ui/confirm.tsx` |
| Layout delle schede | `src/ui/layout.tsx` |
| Importazione ed esportazione CSV | `src/lib/csv.ts`, `src/screens/DataTransfer.tsx`, `src/ui/PeriodPicker.tsx` (periodo), `src/screens/Summaries.tsx` (CSV dei riepiloghi) |
| File CSV condivisi con l'app | `FlexIncomingPlugin.java` (intenti SEND e VIEW in `AndroidManifest.xml`), `src/lib/incoming.ts`, `src/ui/IncomingCsv.tsx` |
| Novità nell'app | `src/screens/Changelog.tsx` (legge `CHANGELOG.md`) |
| Primo avvio | `src/screens/Onboarding.tsx`, `src/ui/profile-options.ts` |
| Riepiloghi (PDF, PNG, testo, CSV) | `src/lib/report.ts`, `src/lib/pdf.ts`, `src/lib/reportImage.ts`, `src/screens/Summaries.tsx` |
| Tendenze del peso e dispendio | `src/lib/trends.ts` |
| Recupero, timer, galleria | `src/lib/recovery.ts`, `src/ui/IntervalTimer.tsx`, `src/ui/ExerciseGallery.tsx` |
| Recupero tra le serie | `src/lib/restTimer.ts` |
| Correzioni e aggiunte alla libreria degli esercizi | `src/lib/exercise-fixes.ts` |
| Foto dell'allenamento (fotocamera, ritaglio, risultati) | `src/ui/PhotoStudio.tsx`, `src/lib/photoOverlay.ts` |
| Suoni e volume delle notifiche | `FlexChannels.java`, `scripts/build-sounds.py` |
| Backup e passaggio a un altro telefono | `src/lib/backup.ts` |
| Blocco privacy | `src/lib/lock.ts`, `src/ui/LockScreen.tsx` |
| Widget, icone, scorciatoie | `android/app/src/main/java/app/flex/fitness/`: `FlexWidgets.java`, `FlexWidgetProvider.java`, `scripts/build-android-icons.py` |
| Tutorial interattivo | `src/ui/Tour.tsx` |
| Passi | `FlexNativePlugin.java` (Recording API), `src/lib/steps.ts`, `src/lib/health.ts` (Health Connect), `src/screens/Steps.tsx` |
| Cardio e sport | `src/lib/sports.ts` (discipline e calorie stimate), `src/screens/Activity.tsx` (sessioni e routine), `src/ui/KcalSheet.tsx` (calorie corrette a mano) |
| Colori e temi | `src/lib/theme.ts`, `src/lib/systemTheme.ts`, `src/screens/Colors.tsx` |
| Guida nell'app | `src/screens/Guide.tsx`, immagini in `public/guide/` |

### Regole di calcolo

- **1RM stimato**: 1 rep = peso; 2–10 rep = media di Epley `w·(1+r/30)` e Brzycki `w·36/(37−r)`; 11–20 rep = Epley; oltre 20 non stimato.
- **Volume** di sessione: Σ peso × ripetizioni delle serie completate (riscaldamento incluso).
- **Record** (peso massimo, 1RM stimato, miglior serie, più ripetizioni): confronto con lo storico al salvataggio, riscaldamento escluso; la prima volta che si esegue un esercizio fissa la base.
- **Heatmap**: +1 per serie al muscolo primario, +0,5 a ciascun secondario; intensità = min(1, serie a settimana ÷ 20) → 10 serie/sett. = 0,5. Periodi 7/30/90 giorni.
- **Voto del pasto**: si parte da 62 punti e si aggiunge o toglie per proteine (rispetto alla quota del piano), frutta e verdura, fibre, zuccheri non da frutta e latte, grassi saturi, sale, dolci/snack/alcol/salumi e calorie attese per quel pasto. A ≥ 82, B ≥ 69, C ≥ 56, D ≥ 43, E ≥ 30, altrimenti F.
- **Ricette**: porzioni, tempo e valori sono quelli pubblicati dal sito; se mancano si stimano dalle quantità convertite in grammi × valori USDA (una resa scritta a peso vale una porzione ogni 100 g). Il peso di una porzione è sempre stimato.
- **Ricerca sui cinque siti**: Giallo Zafferano con la sua pagina di ricerca; gli altri vietano ai programmi le pagine di ricerca (o non ne hanno di leggibili), quindi l'app scarica gli elenchi pubblici delle ricette (sitemap, anche compresse .gz, qualche MB, ogni 14 giorni) e cerca per parole sul telefono. I risultati si alternano. Sono ammessi solo siti con ricette di redazione o di un autore noto, con ingredienti e porzioni nei dati strutturati (schema.org Recipe), e il cui robots.txt non vieta la lettura.
- **Calorie degli allenamenti**: cardio e sport = MET della disciplina × peso × ore (corsa e camminata dalla velocità, se c'è la distanza); pesi = 5 MET × peso × ore. Un valore scritto a mano sostituisce la stima.
- **Calorie disponibili**: obiettivo del giorno + calorie delle sessioni di quel giorno. I macronutrienti restano quelli dell'obiettivo.
- **File esportati**: una sola copia temporanea in `cache/export/`, sostituita a ogni esportazione e cancellata all'avvio dopo un'ora.
- **Sonno stimato**: la pausa più lunga nell'uso del telefono tra le 20 e le 16, che copra almeno 90 minuti tra mezzanotte e le 5, di 3–13 ore. Brevi controlli notturni non la interrompono. Non si leggono i nomi delle app usate.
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

# alimenti di base aggiunti a mano (scripts/data/base-it.txt), senza doppioni
node scripts/add-base-foods.mjs [--dry]

# icone alternative, scorciatoie e alias nel manifest (dopo aver cambiato src/lib/appIcon.ts)
node scripts/build-icon-paths.mjs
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
L'APK di debug compilato è anche in `Flex-1.0-debug.apk` (versione in `src/lib/version.ts`, `android/app/build.gradle` e `package.json`: aggiornarle insieme a ogni modifica).

Il nome del pacchetto per Android resta `app.forma.fitness` (il primo nome dell'app): cambiarlo installerebbe una seconda app
senza i dati. Il codice nativo è in `app.flex.fitness`.

Configurato: tema nero, icone adattive a scelta (un `activity-alias` per combinazione), barre di sistema edge-to-edge,
fotocamera, notifiche locali, Health Connect, passi (permesso Attività fisica), sonno stimato (accesso ai dati di utilizzo), biometria, widget, scorciatoie,
schema `https://localhost` (necessario per OPFS).

## Animazioni degli esercizi (GIF)

Di default l'app mostra due fotogrammi dimostrativi (free-exercise-db, pubblico dominio) in dissolvenza.
Le GIF di Hevy e di Gym visual sono proprietarie e **non** sono incluse né scaricate. Se hai una licenza per un
pacchetto di GIF, copialo in `public/anim/` come `<id esercizio>.gif` e aggiungi `public/anim/manifest.json`
con l'elenco degli id (es. `["0001","0002"]`): l'app le usa al posto dei fotogrammi, esercizio per esercizio.

## Importazione ed esportazione CSV

Profilo → Importa / esporta CSV. Esporta diario, allenamenti e misure corporee per il periodo scelto (7–365 giorni, tutto o date a scelta).
Importa Hevy, Strong, Samsung Health, diari alimentari (SnapCalorie e altre app) e misure; il formato è riconosciuto dalle intestazioni e, se non lo è, le colonne si associano a mano.
Un CSV si può anche condividere con Flex da un'altra app o aprire dai file del telefono. Il formato di SnapCalorie non è documentato: il riconoscimento si basa sui nomi di colonna più comuni e non è stato provato su un file vero.

## Fonti e licenze

| Dati | Licenza |
| --- | --- |
| USDA FoodData Central, SR Legacy (nomi tradotti, porzioni italiane, valori degli ingredienti per le stime delle ricette) | CC0 / pubblico dominio |
| Giallo Zafferano (ricette e foto, lette quando si cercano, non incluse nell'app) | contenuti dell'editore, uso privato e non commerciale: **per distribuire l'app serve il consenso dell'editore** |
| Fatto in casa da Benedetta (idem) | contenuti dell'editore (Mondadori), uso personale e non commerciale; le condizioni d'uso vietano l'estrazione automatica e la conservazione dei contenuti senza autorizzazione: **per distribuire l'app serve il consenso dell'editore** |
| Tavolartegusto (idem) | contenuti del titolare del sito: **per distribuire l'app serve il consenso** |
| Il Cucchiaio d'Argento (idem) | contenuti dell'editore (Editoriale Domus): **per distribuire l'app serve il consenso** |
| Buonissimo (idem) | contenuti dell'editore: **per distribuire l'app serve il consenso** |
| Icone alternative e scorciatoie: tracciati Lucide | ISC |
| Valori nutrizionali degli alimenti curati: riferimento CREA "Tabelle di composizione degli alimenti" | compilati a mano |
| Open Food Facts (prodotti, codici a barre, pacchetto offline) | ODbL 1.0 — © contributori Open Food Facts |
| hasaneyldrm/exercises-dataset (testi, muscoli, istruzioni in italiano) | MIT — le GIF di Gym visual **non** sono incluse |
| yuhonas/free-exercise-db (immagini degli esercizi) | Unlicense |
| Modello 3D dei muscoli: BodyParts3D, © The Database Center for Life Science (versione glTF di organui/muscles-3d, `public/models/muscles.glb`) | **CC BY-SA 2.1 Japan** — attribuzione e stessa licenza per il file del modello |
| Poligoni della mappa muscolare, da react-body-highlighter | MIT © 2020 GV79 |
| Inter (font) | SIL OFL 1.1 |
