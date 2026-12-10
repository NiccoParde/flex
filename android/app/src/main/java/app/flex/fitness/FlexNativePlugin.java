package app.flex.fitness;

import android.Manifest;
import android.app.PendingIntent;
import android.app.AlarmManager;
import android.app.AppOpsManager;
import android.app.usage.UsageEvents;
import android.app.usage.UsageStatsManager;
import android.appwidget.AppWidgetManager;
import android.content.ActivityNotFoundException;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.res.Configuration;
import android.content.pm.PackageManager;
import android.hardware.biometrics.BiometricManager;
import android.hardware.biometrics.BiometricPrompt;
import android.media.AudioManager;
import android.media.Ringtone;
import android.media.RingtoneManager;
import android.net.Uri;
import android.os.Build;
import android.os.CancellationSignal;
import android.os.Process;
import android.provider.Settings;
import android.view.WindowManager;

import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.PermissionState;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;
import com.google.android.gms.common.ConnectionResult;
import com.google.android.gms.common.GoogleApiAvailability;
import com.google.android.gms.fitness.FitnessLocal;
import com.google.android.gms.fitness.LocalRecordingClient;
import com.google.android.gms.fitness.data.LocalBucket;
import com.google.android.gms.fitness.data.LocalDataPoint;
import com.google.android.gms.fitness.data.LocalDataSet;
import com.google.android.gms.fitness.data.LocalDataType;
import com.google.android.gms.fitness.data.LocalField;
import com.google.android.gms.fitness.request.LocalDataReadRequest;

import java.time.Instant;
import java.time.ZonedDateTime;
import java.util.concurrent.TimeUnit;

/**
 * Funzioni native di Flex che non esistono nei plugin ufficiali:
 * chiamata in corso (senza permessi), widget della schermata Home, impostazioni di sistema,
 * icona dell'app, blocco con impronta o volto, conteggio passi del telefono (Recording API di Google Play services: nessun account, dati solo locali).
 */
@CapacitorPlugin(
    name = "FlexNative",
    permissions = { @Permission(alias = "activity", strings = { Manifest.permission.ACTIVITY_RECOGNITION }) }
)
public class FlexNativePlugin extends Plugin {

    private JSObject themeData(Configuration config) {
        JSObject o = new JSObject();
        o.put("dark", (config.uiMode & Configuration.UI_MODE_NIGHT_MASK) == Configuration.UI_MODE_NIGHT_YES);
        return o;
    }

    /** tema del telefono: l'app ha un tema Android scuro fisso, quindi la WebView non lo direbbe */
    @PluginMethod
    public void systemTheme(PluginCall call) {
        call.resolve(themeData(getContext().getApplicationContext().getResources().getConfiguration()));
    }

    @Override
    protected void handleOnConfigurationChanged(Configuration newConfig) {
        super.handleOnConfigurationChanged(newConfig);
        notifyListeners("systemTheme", themeData(newConfig));
    }

    private boolean stepsAvailable() {
        try {
            return GoogleApiAvailability.getInstance()
                .isGooglePlayServicesAvailable(getContext(), LocalRecordingClient.LOCAL_RECORDING_CLIENT_MIN_VERSION_CODE) == ConnectionResult.SUCCESS;
        } catch (Exception e) {
            return false;
        }
    }

    /** granted, prompt o denied. Prima di Android 10 il permesso non va chiesto. */
    private String activityPermission() {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.Q) return "granted";
        PermissionState p = getPermissionState("activity");
        if (p == PermissionState.GRANTED) return "granted";
        return p == PermissionState.DENIED ? "denied" : "prompt";
    }

    private void resolveStepsStatus(PluginCall call) {
        JSObject o = new JSObject();
        o.put("available", stepsAvailable());
        o.put("permission", activityPermission());
        call.resolve(o);
    }

    @PluginMethod
    public void stepsStatus(PluginCall call) {
        resolveStepsStatus(call);
    }

    /** Chiede il permesso "Attività fisica" e, se concesso, avvia la registrazione dei passi. */
    @PluginMethod
    public void requestSteps(PluginCall call) {
        if ("granted".equals(activityPermission())) {
            subscribeSteps(call);
        } else {
            requestPermissionForAlias("activity", call, "activityCallback");
        }
    }

    @PermissionCallback
    private void activityCallback(PluginCall call) {
        if ("granted".equals(activityPermission())) subscribeSteps(call);
        else resolveStepsStatus(call);
    }

    private void subscribeSteps(PluginCall call) {
        if (!stepsAvailable()) {
            resolveStepsStatus(call);
            return;
        }
        try {
            FitnessLocal.getLocalRecordingClient(getContext())
                .subscribe(LocalDataType.TYPE_STEP_COUNT_DELTA)
                .addOnSuccessListener(v -> resolveStepsStatus(call))
                .addOnFailureListener(e -> call.reject("Conteggio passi non avviato: " + e.getMessage()));
        } catch (Exception e) {
            call.reject("Conteggio passi non avviato: " + e.getMessage());
        }
    }

    /** Passi per giorno degli ultimi N giorni (il telefono ne conserva al massimo 10). */
    @PluginMethod
    public void readSteps(PluginCall call) {
        if (!stepsAvailable() || !"granted".equals(activityPermission())) {
            call.reject("Conteggio passi non attivo");
            return;
        }
        int days = Math.max(1, Math.min(10, call.getInt("days", 10)));
        try {
            LocalRecordingClient client = FitnessLocal.getLocalRecordingClient(getContext());
            // iscriversi di nuovo non ha effetto: così la registrazione riparte se Android l'ha tolta
            client.subscribe(LocalDataType.TYPE_STEP_COUNT_DELTA)
                .addOnSuccessListener(v -> {
                    ZonedDateTime end = ZonedDateTime.now();
                    ZonedDateTime start = end.toLocalDate().minusDays(days - 1).atStartOfDay(end.getZone());
                    LocalDataReadRequest request = new LocalDataReadRequest.Builder()
                        .aggregate(LocalDataType.TYPE_STEP_COUNT_DELTA)
                        .bucketByTime(1, TimeUnit.DAYS)
                        .setTimeRange(start.toEpochSecond(), end.toEpochSecond(), TimeUnit.SECONDS)
                        .build();
                    client.readData(request)
                        .addOnSuccessListener(response -> {
                            JSArray out = new JSArray();
                            for (LocalBucket bucket : response.getBuckets()) {
                                long steps = 0;
                                for (LocalDataSet set : bucket.getDataSets()) {
                                    for (LocalDataPoint point : set.getDataPoints()) {
                                        for (LocalField field : point.getDataType().getFields()) {
                                            steps += point.getValue(field).asInt();
                                        }
                                    }
                                }
                                // mezzogiorno del blocco: il giorno resta giusto anche col cambio d'ora
                                long mid = bucket.getStartTime(TimeUnit.SECONDS) + 12 * 3600;
                                JSObject d = new JSObject();
                                d.put("date", Instant.ofEpochSecond(mid).atZone(end.getZone()).toLocalDate().toString());
                                d.put("steps", steps);
                                out.put(d);
                            }
                            JSObject o = new JSObject();
                            o.put("days", out);
                            call.resolve(o);
                        })
                        .addOnFailureListener(e -> call.reject("Lettura dei passi non riuscita: " + e.getMessage()));
                })
                .addOnFailureListener(e -> call.reject("Conteggio passi non avviato: " + e.getMessage()));
        } catch (Exception e) {
            call.reject("Lettura dei passi non riuscita: " + e.getMessage());
        }
    }

    /** "Accesso ai dati di utilizzo": serve per stimare il sonno da quando il telefono resta inattivo */
    private boolean usageAllowed() {
        Context c = getContext();
        AppOpsManager ops = (AppOpsManager) c.getSystemService(Context.APP_OPS_SERVICE);
        if (ops == null) return false;
        int mode = Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q
            ? ops.unsafeCheckOpNoThrow(AppOpsManager.OPSTR_GET_USAGE_STATS, Process.myUid(), c.getPackageName())
            : ops.checkOpNoThrow(AppOpsManager.OPSTR_GET_USAGE_STATS, Process.myUid(), c.getPackageName());
        return mode == AppOpsManager.MODE_ALLOWED;
    }

    @PluginMethod
    public void usageStatus(PluginCall call) {
        call.resolve(new JSObject().put("granted", usageAllowed()));
    }

    @PluginMethod
    public void openUsageAccess(PluginCall call) {
        Context c = getContext();
        Intent i = new Intent(Settings.ACTION_USAGE_ACCESS_SETTINGS);
        i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        try {
            // dove è possibile si apre direttamente la voce di Flex, altrimenti l'elenco delle app
            c.startActivity(new Intent(i).setData(Uri.parse("package:" + c.getPackageName())));
            call.resolve();
        } catch (Exception first) {
            try {
                c.startActivity(i);
                call.resolve();
            } catch (Exception e) {
                call.reject("Impossibile aprire le impostazioni");
            }
        }
    }

    /**
     * Periodi in cui il telefono è stato usato negli ultimi giorni, come coppie [inizio, fine].
     * Un periodo comincia con uno sblocco o un'app in primo piano a schermo acceso e finisce quando lo schermo
     * si spegne: le notifiche che accendono lo schermo da sole non contano. Si leggono solo questi istanti,
     * non quali app sono state usate.
     */
    @PluginMethod
    public void phoneUsage(PluginCall call) {
        if (!usageAllowed()) {
            call.reject("Accesso ai dati di utilizzo non concesso");
            return;
        }
        long now = System.currentTimeMillis();
        long since = now - Math.max(1, Math.min(14, call.getInt("days", 8))) * 86_400_000L;
        UsageStatsManager usage = (UsageStatsManager) getContext().getSystemService(Context.USAGE_STATS_SERVICE);
        UsageEvents events = usage.queryEvents(since, now);
        UsageEvents.Event e = new UsageEvents.Event();
        JSArray out = new JSArray();
        boolean screenOn = true;
        long start = 0;
        long paused = 0; // solo prima di Android 9, che non registra lo spegnimento dello schermo
        boolean hasScreen = Build.VERSION.SDK_INT >= Build.VERSION_CODES.P;
        while (events != null && events.hasNextEvent()) {
            events.getNextEvent(e);
            int type = e.getEventType();
            long t = e.getTimeStamp();
            // 1 app in primo piano, 2 in secondo piano, 15/16 schermo acceso/spento, 18 sblocco, 26 spegnimento
            if (!hasScreen && start > 0 && paused > 0 && t - paused > 30_000) {
                out.put(pair(start, paused));
                start = 0;
                paused = 0;
            }
            if (type == 15) screenOn = true;
            else if (type == 16 || type == 26) {
                screenOn = false;
                if (start > 0) {
                    out.put(pair(start, t));
                    start = 0;
                }
            } else if (type == 1 || type == 18) {
                paused = 0;
                if (start == 0 && screenOn) start = t;
            } else if (type == 2 && !hasScreen) {
                paused = t;
            }
        }
        // il periodo ancora aperto è quello in corso (si sta usando Flex)
        if (start > 0) out.put(pair(start, paused > 0 ? paused : now));
        call.resolve(new JSObject().put("sessions", out));
    }

    private static JSArray pair(long a, long b) {
        JSArray p = new JSArray();
        p.put(a);
        p.put(b);
        return p;
    }

    /** true se c'è una telefonata (o una chiamata VoIP) in corso o che sta squillando. */
    @PluginMethod
    public void isInCall(PluginCall call) {
        boolean inCall = false;
        try {
            AudioManager am = (AudioManager) getContext().getSystemService(Context.AUDIO_SERVICE);
            if (am != null) {
                int m = am.getMode();
                inCall = m == AudioManager.MODE_IN_CALL || m == AudioManager.MODE_IN_COMMUNICATION || m == AudioManager.MODE_RINGTONE;
            }
        } catch (Exception ignored) {
        }
        JSObject o = new JSObject();
        o.put("inCall", inCall);
        call.resolve(o);
    }

    /** Aggiorna i dati mostrati dai widget e li ridisegna. */
    @PluginMethod
    public void setWidgetData(PluginCall call) {
        Context c = getContext();
        SharedPreferences.Editor e = c.getSharedPreferences(FlexWidgets.PREFS, Context.MODE_PRIVATE).edit();
        e.putString("date", call.getString("date", ""));
        e.putBoolean("locked", Boolean.TRUE.equals(call.getBoolean("locked", false)));
        for (String k : new String[] { "kcalLeft", "kcalPct", "workouts", "workoutGoal", "waterMl", "protein", "proteinGoal", "carbs", "carbsGoal", "fat", "fatGoal", "steps", "stepGoal" }) {
            e.putInt(k, call.getInt(k, 0));
        }
        for (String k : new String[] { "colorP", "colorC", "colorF" }) e.putString(k, call.getString(k, ""));
        e.apply();
        FlexWidgets.updateAll(c);
        call.resolve();
    }

    /** Chiede al launcher di aggiungere un widget (Android 8+). false = va aggiunto a mano. */
    @PluginMethod
    public void pinWidget(PluginCall call) {
        boolean ok = false;
        try {
            Context c = getContext();
            AppWidgetManager m = AppWidgetManager.getInstance(c);
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O && m.isRequestPinAppWidgetSupported()) {
                ok = m.requestPinAppWidget(new ComponentName(c, FlexWidgets.byName(call.getString("name", "day"))), null, null);
            }
        } catch (Exception ignored) {
        }
        JSObject o = new JSObject();
        o.put("ok", ok);
        call.resolve(o);
    }

    /** Sceglie l'icona (es. "braccio_nero"): viene applicata quando si esce dall'app, per non chiuderla. */
    @PluginMethod
    public void setIcon(PluginCall call) {
        MainActivity.setPendingIcon(getContext(), call.getString("name", ""));
        call.resolve();
    }

    /** true se si può sbloccare con impronta o volto (Android 9+ con una biometria registrata). */
    @PluginMethod
    public void biometricAvailable(PluginCall call) {
        boolean ok = false;
        try {
            Context c = getContext();
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                BiometricManager bm = c.getSystemService(BiometricManager.class);
                ok = bm != null && bm.canAuthenticate() == BiometricManager.BIOMETRIC_SUCCESS;
            } else if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
                ok = c.getPackageManager().hasSystemFeature(PackageManager.FEATURE_FINGERPRINT);
            }
        } catch (Exception ignored) {
        }
        JSObject o = new JSObject();
        o.put("ok", ok);
        call.resolve(o);
    }

    /** Mostra la richiesta biometrica di Android. ok = false se annullata o non disponibile (resta il PIN). */
    @PluginMethod
    public void biometricAuth(PluginCall call) {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.P) {
            resolveOk(call, false);
            return;
        }
        getActivity().runOnUiThread(() -> {
            try {
                final boolean[] done = { false };
                BiometricPrompt prompt = new BiometricPrompt.Builder(getContext())
                    .setTitle("Sblocca Flex")
                    .setNegativeButton("Usa il PIN", getContext().getMainExecutor(), (dialog, which) -> {
                        if (!done[0]) { done[0] = true; resolveOk(call, false); }
                    })
                    .build();
                prompt.authenticate(new CancellationSignal(), getContext().getMainExecutor(), new BiometricPrompt.AuthenticationCallback() {
                    @Override
                    public void onAuthenticationSucceeded(BiometricPrompt.AuthenticationResult result) {
                        if (!done[0]) { done[0] = true; resolveOk(call, true); }
                    }

                    @Override
                    public void onAuthenticationError(int errorCode, CharSequence errString) {
                        if (!done[0]) { done[0] = true; resolveOk(call, false); }
                    }
                });
            } catch (Exception e) {
                resolveOk(call, false);
            }
        });
    }

    private void resolveOk(PluginCall call, boolean ok) {
        JSObject o = new JSObject();
        o.put("ok", ok);
        call.resolve(o);
    }

    /** Con il blocco attivo: niente anteprima nelle app recenti e niente schermate. */
    @PluginMethod
    public void setSecure(PluginCall call) {
        boolean on = Boolean.TRUE.equals(call.getBoolean("on", false));
        getActivity().runOnUiThread(() -> {
            if (on) getActivity().getWindow().addFlags(WindowManager.LayoutParams.FLAG_SECURE);
            else getActivity().getWindow().clearFlags(WindowManager.LayoutParams.FLAG_SECURE);
        });
        call.resolve();
    }

    private Ringtone preview;

    /** volume delle notifiche (0 muto, 1 basso, 2 medio, 3 alto): ricrea le categorie con il suono giusto */
    @PluginMethod
    public void setNotifLevel(PluginCall call) {
        try {
            FlexChannels.setLevel(getContext(), call.getInt("level", 3));
            call.resolve();
        } catch (Exception e) {
            call.reject("Impossibile impostare il volume delle notifiche");
        }
    }

    /** fa sentire il suono di fine recupero come arriverà con la notifica */
    @PluginMethod
    public void previewNotifSound(PluginCall call) {
        try {
            if (preview != null) preview.stop();
            Uri sound = FlexChannels.sound(getContext(), "rest", call.getInt("level", 3));
            preview = sound == null ? null : RingtoneManager.getRingtone(getContext(), sound);
            if (preview != null) {
                preview.setAudioAttributes(FlexChannels.attributes());
                preview.play();
            }
            call.resolve();
        } catch (Exception e) {
            call.reject("Impossibile riprodurre il suono");
        }
    }

    /** Impostazioni notifiche di Flex (categorie/canali) nelle impostazioni di Android. */
    @PluginMethod
    public void openNotificationSettings(PluginCall call) {
        try {
            Intent i = new Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS);
            i.putExtra(Settings.EXTRA_APP_PACKAGE, getContext().getPackageName());
            i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            getContext().startActivity(i);
            call.resolve();
        } catch (Exception e) {
            call.reject("Impossibile aprire le impostazioni notifiche");
        }
    }

    /** true se Android consente gli allarmi precisi (Android 12+ può negarli): servono per i promemoria puntuali. */
    @PluginMethod
    public void canExactAlarms(PluginCall call) {
        boolean ok = true;
        try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
                AlarmManager am = (AlarmManager) getContext().getSystemService(Context.ALARM_SERVICE);
                ok = am != null && am.canScheduleExactAlarms();
            }
        } catch (Exception ignored) {
        }
        JSObject o = new JSObject();
        o.put("ok", ok);
        call.resolve(o);
    }

    /** Apre la schermata di Android dove consentire gli allarmi precisi a Flex. */
    @PluginMethod
    public void openExactAlarmSettings(PluginCall call) {
        try {
            Context c = getContext();
            Intent i;
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
                i = new Intent(Settings.ACTION_REQUEST_SCHEDULE_EXACT_ALARM, Uri.parse("package:" + c.getPackageName()));
            } else {
                i = new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.parse("package:" + c.getPackageName()));
            }
            i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            c.startActivity(i);
            call.resolve();
        } catch (Exception e) {
            call.reject("Impossibile aprire le impostazioni");
        }
    }

    /** Scheda di Flex nelle impostazioni di Android: lì si concede un permesso negato. */
    @PluginMethod
    public void openAppSettings(PluginCall call) {
        try {
            Context c = getContext();
            Intent i = new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.parse("package:" + c.getPackageName()));
            i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            c.startActivity(i);
            call.resolve();
        } catch (Exception e) {
            call.reject("Impossibile aprire le impostazioni");
        }
    }

    /** Apre la scheda di un'app sul Play Store (es. Health Connect). */
    @PluginMethod
    public void openStore(PluginCall call) {
        String pkg = call.getString("pkg", "");
        Context c = getContext();
        try {
            Intent i = new Intent(Intent.ACTION_VIEW, Uri.parse("market://details?id=" + pkg));
            i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            c.startActivity(i);
            call.resolve();
        } catch (ActivityNotFoundException e) {
            try {
                Intent i = new Intent(Intent.ACTION_VIEW, Uri.parse("https://play.google.com/store/apps/details?id=" + pkg));
                i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                c.startActivity(i);
                call.resolve();
            } catch (Exception e2) {
                call.reject("Play Store non disponibile");
            }
        }
    }
}
