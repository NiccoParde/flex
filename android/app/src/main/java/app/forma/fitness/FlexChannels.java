package app.forma.fitness;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.content.Context;
import android.os.Build;

/**
 * Categorie di notifica di Flex. Vengono create all'avvio dell'app, così compaiono subito in
 * Impostazioni > App > Flex > Notifiche (suono, vibrazione e importanza di ognuna), anche prima
 * che l'utente abbia concesso il permesso. L'elenco deve restare uguale a CHANNELS in src/lib/notify.ts.
 */
final class FlexChannels {
    private FlexChannels() {}

    // id, nome, descrizione, importanza (2 = bassa, 3 = media, 4 = alta)
    private static final Object[][] CHANNELS = {
        {"workout", "Allenamento in corso", "Notifica fissa con tempo e serie", NotificationManager.IMPORTANCE_LOW},
        {"rest", "Fine recupero", "Avviso quando il recupero è finito", NotificationManager.IMPORTANCE_HIGH},
        {"meals", "Pasti", "Promemoria per registrare i pasti", NotificationManager.IMPORTANCE_DEFAULT},
        {"water", "Acqua", "Promemoria per bere", NotificationManager.IMPORTANCE_DEFAULT},
        {"weigh", "Pesata", "Promemoria settimanale del peso", NotificationManager.IMPORTANCE_DEFAULT},
        {"train", "Giorni di allenamento", "Promemoria dei giorni scelti", NotificationManager.IMPORTANCE_DEFAULT},
        {"medals", "Obiettivi e record", "Quando raggiungi un obiettivo", NotificationManager.IMPORTANCE_DEFAULT},
        {"summary", "Riepilogo settimanale", "La domenica sera", NotificationManager.IMPORTANCE_DEFAULT},
    };

    static void create(Context c) {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return;
        NotificationManager nm = c.getSystemService(NotificationManager.class);
        if (nm == null) return;
        for (Object[] d : CHANNELS) {
            String id = (String) d[0];
            NotificationChannel ch = new NotificationChannel(id, (String) d[1], (Integer) d[3]);
            ch.setDescription((String) d[2]);
            ch.enableVibration(!"workout".equals(id));
            ch.setLockscreenVisibility(Notification.VISIBILITY_PUBLIC);
            nm.createNotificationChannel(ch);
        }
    }
}
