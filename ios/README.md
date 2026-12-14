# Flex per iPhone · da zero alla prima prova

**Ti servono un Mac con Xcode e Node.js 24, un iPhone con iOS 17 o successivo e un Apple Account.** Per provare l’interfaccia puoi cominciare dal simulatore senza collegare un telefono. Su Windows puoi consultare i risultati in [GitHub Actions](https://github.com/iBaggia/flex_IOS/actions), ma per questi passaggi serve macOS.

## 1. Apri il progetto sul Mac

1. Installa Xcode dal Mac App Store. Aprilo, accetta le condizioni e installa i componenti richiesti. Se manca il simulatore iPhone, scarica un runtime iOS da Xcode → Settings → Components.
2. Installa [Node.js](https://nodejs.org/) 24 con npm. Apri Terminale sul Mac e verifica con `node -v`.
3. Alla prima installazione copia questi comandi in Terminale, uno alla volta.

```sh
git clone --branch feature/ios --single-branch https://github.com/iBaggia/flex_IOS.git
cd flex_IOS
npm ci
npm run ios:sync
open ios/App/App.xcodeproj
```

Se hai già scaricato il ramo sul Mac, apri Terminale nella cartella che contiene package.json e parti da `npm ci`. Attendi la risoluzione dei pacchetti Swift in Xcode.

## 2. Prova il simulatore

Nella barra in alto scegli lo schema **App**, poi un simulatore iPhone recente. Premi **⌘R** oppure il triangolo ▶. Completa la configurazione iniziale con dati di prova. Per chiudere l’esecuzione usa **⌘.**. Se modifichi React, ripeti `npm run ios:sync` prima di premere di nuovo ⌘R.

Per provare Face ID nel simulatore, seleziona Features → Face ID → Enrolled. Attiva il blocco con PIN in Flex e poi la biometria. Alla richiesta usa Matching Face o Non-matching Face. Questo test non sostituisce la verifica sul telefono.

## 3. Firma per il tuo iPhone

Con un [Apple Account gratuito](https://developer.apple.com/help/account/basics/about-your-developer-account) il Personal Team richiede una nuova installazione dopo 7 giorni e ha capacità limitate. Per la prova completa con App Groups e HealthKit usa un team Apple Developer Program abilitato. Se il Personal Team rifiuta una capacità, puoi continuare dal simulatore. Non occorre caricare nulla su App Store Connect per provare con Xcode.

1. In Xcode → Settings → Apple Accounts aggiungi il tuo Apple Account. Per il tuo account usa l’identificativo `app.forma.fitness6589`. Il gruppo condiviso è `group.app.forma.fitness6589`.
2. In Terminale, nella cartella flex_IOS, esegui lo script per applicare questi identificativi a entrambi i target, al gruppo e al filtro delle misure di Salute. I bundle ID aggiornati sono `app.forma.fitness6589` e `app.forma.fitness6589.live`.

```sh
node scripts/ios-signing.mjs app.forma.fitness6589
npm run ios:sync
open ios/App/App.xcodeproj
```

3. Nella colonna sinistra seleziona il progetto blu **App**. Sotto TARGETS, apri **App → Signing & Capabilities**. Attiva **Automatically manage signing** e scegli il tuo **Team**. Se compare Set Up Signing, segui la procedura. Ripeti per **FlexLive** con lo stesso team.
4. Verifica questa tabella usando il numero scelto al punto 2.

| Target | Bundle Identifier | Capacità |
| --- | --- | --- |
| App | app.forma.fitness6589 | HealthKit e App Groups |
| FlexLive | app.forma.fitness6589.live | App Groups |

5. In **App Groups** seleziona **group.app.forma.fitness6589** su entrambi i target. Se manca, usa **+ Capability → App Groups**, poi il pulsante + nella sezione per registrarlo sul primo target e aggiorna la lista sul secondo. Deve essere lo stesso gruppo. [Guida Apple sui gruppi](https://developer.apple.com/documentation/xcode/configuring-app-groups).
6. Collega l’iPhone al Mac con un cavo dati, sbloccalo e conferma l’abbinamento. Se richiesto, attiva **Impostazioni → Privacy e sicurezza → Modalità sviluppatore**, riavvia e conferma sul telefono. La voce può comparire solo dopo l’abbinamento con Xcode. [Guida Apple alla modalità sviluppatore](https://developer.apple.com/documentation/xcode/enabling-developer-mode-on-a-device).
7. Nella barra di Xcode seleziona **App** e il nome del tuo iPhone. Se compare Register Device, conferma. Premi **⌘R**. Xcode prepara il certificato di sviluppo, genera i profili e installa Flex. Se iOS richiede di autorizzare lo sviluppatore, verifica il tuo account in Impostazioni → Generali → VPN e gestione dispositivo. [Istruzioni Apple per la firma automatica](https://developer.apple.com/documentation/xcode/running-your-app-on-simulated-or-physical-devices).

## 4. Aggiungi i widget

Apri Flex almeno una volta. Tieni premuto su uno spazio vuoto della Home, scegli Modifica → Aggiungi widget (su iOS 17 usa +), cerca Flex e scorri tra Giornata, Calorie, Passi, Macronutrienti e Azioni rapide. Seleziona Aggiungi widget. Tocca le tre azioni per provare i collegamenti.

Registra un pasto e verifica i valori. Con il blocco privacy attivo, Flex rimuove i valori condivisi e richiede un aggiornamento. iOS può conservare l’ultima immagine fino al prossimo aggiornamento. Se vuoi evitare questa esposizione, rimuovi i widget numerici prima di attivare il blocco. Dopo mezzanotte riapri Flex per aggiornare i dati.

## Se qualcosa non funziona

- **Bundle identifier unavailable** — Ripeti il punto 3 con un suffisso diverso, prima di registrare dati personali.
- **No profiles found** — Controlla il team, la firma automatica e le capacità su entrambi i target.
- **Apri Flex resta visibile** — Controlla il blocco privacy, il gruppo condiviso e la data. Apri Flex, modifica un dato e attendi l’aggiornamento di iOS.
- **Schermata vuota** — Verifica che il comando ios:sync sia riuscito e che il progetto aperto sia App.xcodeproj.
- **Errore di compilazione** — Premi ⌘5 e leggi il primo errore rosso.

## Verifica su dispositivo

1. Completa la configurazione, registra un pasto e riapri Flex dopo aver chiuso il processo. Verifica che il pasto sia ancora nel diario.
2. In Impostazioni → Blocco privacy imposta il PIN, attiva Face ID o Touch ID e prova sia lo sblocco sia l’annullamento con ritorno al PIN. Controlla l’anteprima nel selettore delle app.
3. In Profilo → Impostazioni → Notifiche abilita Allenamento in corso. Se usi il PIN, scegli Mostra anche con PIN per rendere visibili timer e serie sullo schermo bloccato. Inizia una sessione e completa una serie. Confronta tempo e serie nella schermata di blocco e sulla Dynamic Island dei modelli compatibili. Prova pausa, ripresa, tocco sull’attività e fine allenamento.
4. Con il blocco attivo disabilita Mostra anche con PIN durante la sessione. L’attività in tempo reale deve scomparire.
5. Con Siri in italiano prova “Apri allenamento in Flex”, “Registra un pasto con Flex” e “Registra il peso in Flex”, sia ad app chiusa sia già aperta. I comandi aprono la schermata corrispondente. Il salvataggio resta manuale. Ripeti da Comandi Rapidi.
6. In Salute concedi solo i permessi desiderati. Controlla la sincronizzazione e verifica che una seconda importazione non duplichi le voci. Prova la scansione di un codice a barre e il promemoria di fine recupero.

Il blocco PIN protegge l’accesso all’interfaccia. Non cifra il database e non blocca gli screenshot.

## Come usare Apple Salute

Apri **Garmin Connect → Altro → Impostazioni → App connesse → Apple Salute** e autorizza la condivisione degli allenamenti. Poi apri **Profilo → Impostazioni → Salute** in Flex. Con **Collega** consenti anche la lettura degli allenamenti. Tocca **Importa** dopo una sincronizzazione dell’orologio con Garmin Connect. Flex importa gli allenamenti Garmin presenti in Apple Salute, insieme ai dati sanitari degli ultimi 30 giorni. L’importazione degli allenamenti richiede il permesso dedicato in Salute.

Flex importa gli allenamenti che Apple Salute rende visibili, da Garmin Connect e dalle altre app collegate, fino a 1000 sessioni nello storico. In **Salute → Profilo → App → Flex** abilita **Allenamenti** oltre alle altre categorie. Se il conteggio in Flex dice che non trova allenamenti, controlla prima questo permesso e che Garmin Connect abbia sincronizzato gli allenamenti in Salute. La ricezione immediata con Flex chiusa non è attualmente disponibile.

La scrittura richiede un consenso separato. Tocca **Scrivi su Salute**, seleziona il giorno e i valori e conferma con **Invia a Salute**. Al primo invio scegli anche le autorizzazioni nel pannello di iOS. Per il sonno inserisci anche l’ora di risveglio. Verifica in Salute che il reinvio aggiorni la stessa voce. Controlla che la rimozione dei permessi impedisca altri invii. I passi restano in sola lettura.

Peso, massa grassa, acqua, calorie alimentari, proteine, carboidrati e grassi sono valori per giorno. Per le misure senza orario Flex usa le 12 locali o l’ora corrente se è prima di mezzogiorno. Gli allenamenti conclusi conservano inizio e fine. Non esportare due volte la stessa attività da app diverse. Le cancellazioni in Flex non cancellano i campioni in Salute.

Per provare l’integrazione scegli una sola voce con un valore reale, per esempio l’acqua registrata oggi. Cercala in Salute → Sfoglia → Alimentazione → Acqua → Mostra tutti i dati e controlla che la fonte sia Flex. Ripeti l’invio e verifica che la voce di Flex sia una sola. Per modificare i permessi apri Salute → Profilo → App → Flex.

I test della preparazione dei dati si eseguono dalla radice con `node --test scripts/test-health-export.mjs`. Non scrivono in Salute.
