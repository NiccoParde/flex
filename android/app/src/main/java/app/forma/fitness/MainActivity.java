package app.forma.fitness;

import android.os.Bundle;
import androidx.activity.EdgeToEdge;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        registerPlugin(FlexNativePlugin.class);
        super.onCreate(savedInstanceState);
        FlexChannels.create(this);
        EdgeToEdge.enable(this);
    }
}
