package app.forma.fitness;

import android.content.Context;
import android.widget.RemoteViews;

import java.util.Locale;

/**
 * Widget "Giornata" (4×2): anello delle calorie e proteine, acqua, passi, allenamenti.
 * Il nome della classe è quello del primo widget di Flex: così quelli già sulla Home restano.
 */
public class FlexWidgetProvider extends FlexWidgets.Base {
    @Override
    RemoteViews build(Context c, FlexWidgets.Data d) {
        RemoteViews v = new RemoteViews(c.getPackageName(), R.layout.widget_flex);
        int left = d.num("kcalLeft");
        v.setImageViewBitmap(R.id.w_ring, FlexWidgets.ring(c, 104, 9, d.show() ? Math.min(1f, d.num("kcalPct") / 100f) : 0, left >= 0 ? 0xFFFFFFFF : 0xFFFF5A5F));
        v.setTextViewText(R.id.w_kcal, d.show() ? FlexWidgets.it(Math.abs(left)) : "—");
        v.setTextViewText(R.id.w_kcal_unit, !d.show() ? d.hint() : left >= 0 ? "kcal rimaste" : "kcal in più");
        int goal = d.num("workoutGoal");
        v.setTextViewText(R.id.w_prot, d.show() ? d.num("protein") + " g" : "—");
        v.setTextViewText(R.id.w_water, d.show() ? String.format(Locale.ITALY, "%.1f L", d.num("waterMl") / 1000.0) : "—");
        v.setTextViewText(R.id.w_steps, d.show() ? FlexWidgets.it(d.num("steps")) : "—");
        v.setTextViewText(R.id.w_train, d.show() ? d.num("workouts") + (goal > 0 ? "/" + goal : "") : "—");
        v.setOnClickPendingIntent(R.id.widget_root, FlexWidgets.open(c, null, 0));
        return v;
    }
}
