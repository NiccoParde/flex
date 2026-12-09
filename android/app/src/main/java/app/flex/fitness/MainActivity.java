package app.flex.fitness;

import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.content.pm.ResolveInfo;
import android.os.Bundle;
import androidx.activity.EdgeToEdge;
import com.getcapacitor.BridgeActivity;
import java.util.List;

public class MainActivity extends BridgeActivity {

    private static final String PREFS = "flex_app";
    private static final String ICON = "icon";

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        registerPlugin(FlexNativePlugin.class);
        registerPlugin(FlexHealthPlugin.class);
        registerPlugin(FlexIncomingPlugin.class);
        super.onCreate(savedInstanceState);
        FlexChannels.create(this);
        EdgeToEdge.enable(this);
    }

    /** scorciatoie e widget aprono l'app già avviata: l'intento nuovo deve restare quello corrente */
    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        // un file condiviso è già passato alla parte web: non deve restare come intento corrente
        if (!FlexIncomingPlugin.isIncoming(intent)) setIntent(intent);
    }

    @Override
    public void onStop() {
        super.onStop();
        applyIcon();
    }

    static void setPendingIcon(Context c, String name) {
        if (name == null || !name.matches("[a-z]+_[a-z]+")) return;
        c.getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit().putString(ICON, name).apply();
    }

    /** attiva l'alias dell'icona scelta e disattiva quello in uso (le icone sono tante: si toccano solo quelle accese) */
    private void applyIcon() {
        SharedPreferences sp = getSharedPreferences(PREFS, Context.MODE_PRIVATE);
        String name = sp.getString(ICON, null);
        if (name == null) return;
        try {
            PackageManager pm = getPackageManager();
            ComponentName target = new ComponentName(getPackageName(), getPackageName() + ".Icon_" + name);
            pm.getActivityInfo(target, PackageManager.MATCH_DISABLED_COMPONENTS);
            // solo le voci del launcher attive in questo momento
            Intent main = new Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_LAUNCHER).setPackage(getPackageName());
            List<ResolveInfo> on = pm.queryIntentActivities(main, 0);
            // prima si accende quella nuova: l'app non resta mai senza icona
            set(pm, target, true);
            for (ResolveInfo r : on) {
                if (!r.activityInfo.name.equals(target.getClassName())) set(pm, new ComponentName(getPackageName(), r.activityInfo.name), false);
            }
            sp.edit().remove(ICON).apply();
        } catch (Exception ignored) {
            // si riproverà alla prossima uscita
        }
    }

    private static void set(PackageManager pm, ComponentName c, boolean on) {
        int state = on ? PackageManager.COMPONENT_ENABLED_STATE_ENABLED : PackageManager.COMPONENT_ENABLED_STATE_DISABLED;
        if (pm.getComponentEnabledSetting(c) != state) pm.setComponentEnabledSetting(c, state, PackageManager.DONT_KILL_APP);
    }
}
