package app.forma.fitness;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.graphics.Bitmap;
import android.graphics.Canvas;
import android.graphics.Color;
import android.graphics.Paint;
import android.graphics.RectF;
import android.net.Uri;
import android.widget.RemoteViews;

import java.text.SimpleDateFormat;
import java.util.Date;
import java.util.Locale;

/**
 * Widget della schermata Home. I dati arrivano dall'app (FlexNative.setWidgetData) e restano sul telefono.
 * Con il blocco privacy attivo non mostrano numeri.
 */
public class FlexWidgets {
    static final String PREFS = "flex_widget";
    private static final int TRACK = 0xFF262626;

    /** base comune: ogni widget sa solo come disegnarsi */
    public abstract static class Base extends AppWidgetProvider {
        @Override
        public void onUpdate(Context context, AppWidgetManager manager, int[] ids) {
            for (int id : ids) manager.updateAppWidget(id, build(context, new Data(context)));
        }

        abstract RemoteViews build(Context c, Data d);
    }

    static final class Data {
        final SharedPreferences sp;
        /** i dati sono di oggi */
        final boolean fresh;
        final boolean locked;

        Data(Context c) {
            sp = c.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
            String today = new SimpleDateFormat("yyyy-MM-dd", Locale.US).format(new Date());
            fresh = today.equals(sp.getString("date", ""));
            locked = sp.getBoolean("locked", false);
        }

        boolean show() {
            return fresh && !locked;
        }

        /** al posto dei numeri quando non si possono mostrare */
        String hint() {
            return locked ? "Protetto" : "apri Flex";
        }

        int num(String key) {
            return sp.getInt(key, 0);
        }

        float part(String value, String goal) {
            int g = num(goal);
            return g > 0 ? Math.max(0f, Math.min(1f, num(value) / (float) g)) : 0f;
        }

        int color(String key, String fallback) {
            try {
                return Color.parseColor(sp.getString(key, fallback));
            } catch (Exception e) {
                return Color.parseColor(fallback);
            }
        }
    }

    static String it(int v) {
        return String.format(Locale.ITALY, "%,d", v);
    }

    static Bitmap ring(Context c, float sizeDp, float strokeDp, float part, int color) {
        float d = Math.min(3f, c.getResources().getDisplayMetrics().density);
        int px = Math.round(sizeDp * d);
        Bitmap b = Bitmap.createBitmap(px, px, Bitmap.Config.ARGB_8888);
        Canvas canvas = new Canvas(b);
        Paint p = new Paint(Paint.ANTI_ALIAS_FLAG);
        p.setStyle(Paint.Style.STROKE);
        p.setStrokeCap(Paint.Cap.ROUND);
        p.setStrokeWidth(strokeDp * d);
        float half = strokeDp * d / 2f;
        RectF r = new RectF(half, half, px - half, px - half);
        p.setColor(TRACK);
        canvas.drawArc(r, 0, 360, false, p);
        if (part > 0) {
            p.setColor(color);
            canvas.drawArc(r, -90, 360 * part, false, p);
        }
        return b;
    }

    static Bitmap bar(Context c, float part, int color) {
        float d = Math.min(3f, c.getResources().getDisplayMetrics().density);
        int w = Math.round(300 * d);
        int h = Math.round(6 * d);
        Bitmap b = Bitmap.createBitmap(w, h, Bitmap.Config.ARGB_8888);
        Canvas canvas = new Canvas(b);
        Paint p = new Paint(Paint.ANTI_ALIAS_FLAG);
        p.setColor(TRACK);
        canvas.drawRoundRect(new RectF(0, 0, w, h), h / 2f, h / 2f, p);
        if (part > 0) {
            p.setColor(color);
            canvas.drawRoundRect(new RectF(0, 0, Math.max(h, w * part), h), h / 2f, h / 2f, p);
        }
        return b;
    }

    /** apre l'app; con `action` va direttamente a quella schermata (stessi indirizzi delle scorciatoie) */
    static PendingIntent open(Context c, String action, int code) {
        Intent i = new Intent(c, MainActivity.class);
        if (action != null) {
            i.setAction(Intent.ACTION_VIEW);
            i.setData(Uri.parse("app.forma.fitness://open/" + action));
        }
        i.setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP);
        return PendingIntent.getActivity(c, code, i, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }

    private static final Class<?>[] ALL = { FlexWidgetProvider.class, Kcal.class, Macro.class, Steps.class, Actions.class };

    static void updateAll(Context c) {
        AppWidgetManager m = AppWidgetManager.getInstance(c);
        Data d = new Data(c);
        for (Class<?> k : ALL) {
            int[] ids = m.getAppWidgetIds(new ComponentName(c, k));
            if (ids.length == 0) continue;
            try {
                Base w = (Base) k.getDeclaredConstructor().newInstance();
                for (int id : ids) m.updateAppWidget(id, w.build(c, d));
            } catch (Exception ignored) {
            }
        }
    }

    /** classe del widget richiesto dall'app */
    static Class<?> byName(String name) {
        if ("kcal".equals(name)) return Kcal.class;
        if ("macro".equals(name)) return Macro.class;
        if ("steps".equals(name)) return Steps.class;
        if ("actions".equals(name)) return Actions.class;
        return FlexWidgetProvider.class;
    }

    /** calorie rimanenti dentro l'anello (2×2) */
    public static class Kcal extends Base {
        @Override
        RemoteViews build(Context c, Data d) {
            RemoteViews v = new RemoteViews(c.getPackageName(), R.layout.widget_kcal);
            int left = d.num("kcalLeft");
            v.setImageViewBitmap(R.id.w_ring, ring(c, 140, 11, d.show() ? Math.min(1f, d.num("kcalPct") / 100f) : 0, left >= 0 ? Color.WHITE : 0xFFFF5A5F));
            v.setTextViewText(R.id.w_kcal, d.show() ? it(Math.abs(left)) : "—");
            v.setTextViewText(R.id.w_unit, !d.show() ? d.hint() : left >= 0 ? "kcal rimaste" : "kcal in più");
            v.setOnClickPendingIntent(R.id.widget_root, open(c, "meal", 11));
            return v;
        }
    }

    /** proteine, carboidrati e grassi rispetto agli obiettivi (4×2) */
    public static class Macro extends Base {
        @Override
        RemoteViews build(Context c, Data d) {
            RemoteViews v = new RemoteViews(c.getPackageName(), R.layout.widget_macro);
            int left = d.num("kcalLeft");
            v.setTextViewText(R.id.w_kcal, !d.show() ? d.hint() : it(Math.abs(left)) + (left >= 0 ? " kcal rimaste" : " kcal in più"));
            set(c, v, d, R.id.w_p, R.id.w_bar_p, "protein", "proteinGoal", d.color("colorP", "#E5484D"));
            set(c, v, d, R.id.w_c, R.id.w_bar_c, "carbs", "carbsGoal", d.color("colorC", "#D28E05"));
            set(c, v, d, R.id.w_f, R.id.w_bar_f, "fat", "fatGoal", d.color("colorF", "#9A9AA4"));
            v.setOnClickPendingIntent(R.id.widget_root, open(c, null, 12));
            return v;
        }

        private void set(Context c, RemoteViews v, Data d, int text, int image, String key, String goal, int color) {
            v.setTextViewText(text, d.show() ? d.num(key) + " / " + d.num(goal) + " g" : "—");
            v.setImageViewBitmap(image, bar(c, d.show() ? d.part(key, goal) : 0, color));
        }
    }

    /** passi di oggi (2×2) */
    public static class Steps extends Base {
        @Override
        RemoteViews build(Context c, Data d) {
            RemoteViews v = new RemoteViews(c.getPackageName(), R.layout.widget_steps);
            v.setImageViewBitmap(R.id.w_ring, ring(c, 140, 11, d.show() ? d.part("steps", "stepGoal") : 0, 0xFF2FD27A));
            v.setTextViewText(R.id.w_steps, d.show() ? it(d.num("steps")) : "—");
            v.setTextViewText(R.id.w_unit, d.show() ? "passi" : d.hint());
            v.setOnClickPendingIntent(R.id.widget_root, open(c, null, 13));
            return v;
        }
    }

    /** tre pulsanti: pasto, allenamento, peso (4×1) */
    public static class Actions extends Base {
        @Override
        RemoteViews build(Context c, Data d) {
            RemoteViews v = new RemoteViews(c.getPackageName(), R.layout.widget_actions);
            v.setOnClickPendingIntent(R.id.w_meal, open(c, "meal", 21));
            v.setOnClickPendingIntent(R.id.w_workout, open(c, "workout", 22));
            v.setOnClickPendingIntent(R.id.w_weight, open(c, "weight", 23));
            return v;
        }
    }
}
