package app.flex.fitness;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.content.Context;
import android.media.AudioAttributes;
import android.net.Uri;
import android.os.Build;

/**
 * Categorie di notifica di Flex. Vengono create all'avvio dell'app, così compaiono subito in
 * Impostazioni > App > Flex > Notifiche (suono, vibrazione e importanza di ognuna), anche prima
 * che l'utente abbia concesso il permesso. L'elenco deve restare uguale a CHANNELS in src/lib/notify.ts.
 *
 * Il volume delle notifiche: Android non permette di cambiare il suono di una categoria già creata,
 * perciò l'identificativo contiene il livello scelto (0 muto, 1 basso, 2 medio, 3 alto) e a ogni
 * cambio si creano le categorie del livello nuovo e si tolgono le altre.
 */
final class FlexChannels {
    private FlexChannels() {}

    private static final String PREFS = "flex_app";
    private static final String LEVEL = "notif_level";

    // id, nome, descrizione, importanza (2 = bassa, 3 = media, 4 = alta)
    private static final Object[][] CHANNELS = {
        {"workout", "Allenamento in corso", "Notifica fissa con tempo e serie", NotificationManager.IMPORTANCE_LOW},
        {"rest", "Fine recupero", "Avviso quando il recupero è finito", NotificationManager.IMPORTANCE_HIGH},
        {"meals", "Pasti", "Promemoria per registrare i pasti", NotificationManager.IMPORTANCE_DEFAULT},
        {"water", "Acqua", "Promemoria per bere", NotificationManager.IMPORTANCE_DEFAULT},
        {"weigh", "Pesata", "Promemoria settimanale del peso", NotificationManager.IMPORTANCE_DEFAULT},
        {"train", "Giorni di allenamento", "Promemoria dei giorni scelti", NotificationManager.IMPORTANCE_DEFAULT},
        {"medals", "Obiettivi e record", "Quando raggiungi un obiettivo", NotificationManager.IMPORTANCE_DEFAULT},
        {"summary", "Riepiloghi", "Settimana, mese e anno", NotificationManager.IMPORTANCE_DEFAULT},
    };

    /** il suono di una categoria a un certo livello; null = muto */
    static Uri sound(Context c, String id, int level) {
        if (level <= 0) return null;
        String file = "flex_" + ("rest".equals(id) ? "rest" : "note") + "_" + Math.min(level, 3);
        return Uri.parse("android.resource://" + c.getPackageName() + "/raw/" + file);
    }

    static AudioAttributes attributes() {
        return new AudioAttributes.Builder()
            .setUsage(AudioAttributes.USAGE_NOTIFICATION)
            .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION)
            .build();
    }

    static void setLevel(Context c, int level) {
        c.getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit().putInt(LEVEL, Math.max(0, Math.min(level, 3))).apply();
        create(c);
    }

    static void create(Context c) {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return;
        NotificationManager nm = c.getSystemService(NotificationManager.class);
        if (nm == null) return;
        int level = c.getSharedPreferences(PREFS, Context.MODE_PRIVATE).getInt(LEVEL, 3);
        for (Object[] d : CHANNELS) {
            String base = (String) d[0];
            // la notifica fissa dell'allenamento non suona: resta una sola
            boolean silent = "workout".equals(base);
            NotificationChannel ch = new NotificationChannel(silent ? base : base + "_" + level, (String) d[1], (Integer) d[3]);
            ch.setDescription((String) d[2]);
            ch.enableVibration(!silent);
            ch.setLockscreenVisibility(Notification.VISIBILITY_PUBLIC);
            if (!silent) {
                ch.setSound(sound(c, base, level), attributes());
                // le categorie delle versioni precedenti e quelle degli altri livelli
                nm.deleteNotificationChannel(base);
                for (int i = 0; i <= 3; i++) if (i != level) nm.deleteNotificationChannel(base + "_" + i);
            }
            nm.createNotificationChannel(ch);
        }
    }
}
