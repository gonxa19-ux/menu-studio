package pt.cartadigital.app;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;

import org.json.JSONObject;

/** Opens the menu when the tablet starts, if kiosk mode with "open at start-up" is on. */
public class BootReceiver extends BroadcastReceiver {
    @Override
    public void onReceive(Context context, Intent intent) {
        if (!Intent.ACTION_BOOT_COMPLETED.equals(intent.getAction())) return;
        try {
            String cfg = context.getSharedPreferences(MainActivity.PREFS, Context.MODE_PRIVATE).getString(MainActivity.KEY_CFG, null);
            if (cfg == null) return;
            JSONObject o = new JSONObject(cfg);
            JSONObject opts = o.optJSONObject("opts");
            boolean autostart = o.optBoolean("on", false) && (opts == null || opts.optBoolean("autostart", true));
            if (!autostart) return;
            Intent open = new Intent(context, MainActivity.class);
            open.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            context.startActivity(open);
        } catch (Exception ignored) {
        }
    }
}
