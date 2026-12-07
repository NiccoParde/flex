package app.forma.fitness;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.widget.RemoteViews;

import java.text.SimpleDateFormat;
import java.util.Date;
import java.util.Locale;

/** Widget della schermata Home: calorie rimanenti, allenamenti della settimana, acqua e proteine. */
public class FlexWidgetProvider extends AppWidgetProvider {
    public static final String PREFS = "flex_widget";

    @Override
    public void onUpdate(Context context, AppWidgetManager manager, int[] ids) {
        for (int id : ids) update(context, manager, id);
    }

    public static void updateAll(Context context) {
        AppWidgetManager m = AppWidgetManager.getInstance(context);
        int[] ids = m.getAppWidgetIds(new ComponentName(context, FlexWidgetProvider.class));
        for (int id : ids) update(context, m, id);
    }

    private static String it(int v) {
        return String.format(Locale.ITALY, "%,d", v);
    }

    static void update(Context c, AppWidgetManager m, int id) {
        SharedPreferences sp = c.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
        String today = new SimpleDateFormat("yyyy-MM-dd", Locale.US).format(new Date());
        boolean fresh = today.equals(sp.getString("date", ""));

        RemoteViews v = new RemoteViews(c.getPackageName(), R.layout.widget_flex);
        if (fresh) {
            int left = sp.getInt("kcalLeft", 0);
            v.setTextViewText(R.id.w_kcal, it(Math.abs(left)));
            v.setTextViewText(R.id.w_kcal_unit, left >= 0 ? "kcal rimanenti" : "kcal oltre l\u2019obiettivo");
            v.setProgressBar(R.id.w_bar, 100, Math.max(0, Math.min(100, sp.getInt("kcalPct", 0))), false);
            int goal = sp.getInt("workoutGoal", 0);
            v.setTextViewText(R.id.w_train, sp.getInt("workouts", 0) + (goal > 0 ? "/" + goal : "") + " allenamenti");
            v.setTextViewText(R.id.w_water, String.format(Locale.ITALY, "%.1f L acqua", sp.getInt("waterMl", 0) / 1000.0));
            v.setTextViewText(R.id.w_prot, sp.getInt("protein", 0) + " g proteine");
        } else {
            v.setTextViewText(R.id.w_kcal, "\u2014");
            v.setTextViewText(R.id.w_kcal_unit, "apri Flex per aggiornare");
            v.setProgressBar(R.id.w_bar, 100, 0, false);
            v.setTextViewText(R.id.w_train, "");
            v.setTextViewText(R.id.w_water, "");
            v.setTextViewText(R.id.w_prot, "");
        }
        Intent open = new Intent(c, MainActivity.class);
        open.setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP);
        PendingIntent pi = PendingIntent.getActivity(c, 0, open, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        v.setOnClickPendingIntent(R.id.widget_root, pi);
        m.updateAppWidget(id, v);
    }
}
