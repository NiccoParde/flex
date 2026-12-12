# Flex per iPhone

Il progetto usa l’interfaccia React e il database di Flex con Capacitor 9. Il target App richiede iOS 17 o successivo. FlexLive è l’estensione WidgetKit per l’allenamento.

## Compilazione

Su macOS con Xcode e Node 24, dalla radice del repository esegui

```sh
npm ci
npm run ios:sync
open ios/App/App.xcodeproj
```

Scegli lo schema App. Per un iPhone fisico seleziona il team di firma per App e FlexLive. Gli identificativi iniziali sono `app.forma.fitness` e `app.forma.fitness.live`. Se li cambi, mantieni il prefisso comune e aggiorna anche il controllo della sorgente in src/lib/health.ts per evitare doppie importazioni. Abilita HealthKit per App.

Il workflow Flex iOS compila per simulatore senza firma e controlla che App contenga FlexLive. L’artefatto per simulatore non si installa su un iPhone fisico.

## Verifica su dispositivo

1. Completa la configurazione, registra un pasto e riapri Flex dopo aver chiuso il processo. Verifica che il pasto sia ancora nel diario.
2. In Impostazioni → Blocco privacy imposta il PIN, attiva Face ID o Touch ID e prova sia lo sblocco sia l’annullamento con ritorno al PIN. Controlla l’anteprima nel selettore delle app.
3. Disattiva il blocco privacy e abilita Allenamento in corso. Inizia una sessione e completa una serie. Confronta tempo e serie nella schermata di blocco e sulla Dynamic Island dei modelli compatibili. Prova pausa, ripresa, tocco sull’attività e fine allenamento.
4. Riattiva il blocco durante una sessione. L’attività in tempo reale deve scomparire.
5. Con Siri in italiano prova “Apri allenamento in Flex”, “Aggiungi un pasto in Flex” e “Registra il peso in Flex”, sia ad app chiusa sia già aperta. I comandi aprono la schermata corrispondente. Il salvataggio resta manuale. Ripeti da Comandi Rapidi.
6. In Salute concedi solo i permessi desiderati. Controlla la sincronizzazione e verifica che una seconda importazione non duplichi le voci. Prova la scansione di un codice a barre e il promemoria di fine recupero.

Il blocco PIN protegge l’accesso all’interfaccia. Non cifra il database e non blocca gli screenshot. Widget Home Android, icone alternative e pausa automatica per chiamate non sono inclusi nella versione iOS.
