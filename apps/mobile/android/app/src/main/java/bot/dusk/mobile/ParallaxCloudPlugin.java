package bot.dusk.mobile;

import android.content.Context;
import android.content.Intent;
import android.net.Uri;
import android.os.Build;
import android.provider.Settings;
import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

/**
 * The switch's own methods: start this phone as the cloud, stop it, say what it is doing, and ask Android not to pause it.
 *
 * The service does the work (ParallaxCloudService); this only starts and stops it and reports what it says. The key is
 * handed to the screen once, in the answer to start, and is not kept here afterwards.
 */
@CapacitorPlugin(name = "ParallaxCloud")
public class ParallaxCloudPlugin extends Plugin {

    @PluginMethod
    public void state(PluginCall call) {
        JSObject out = new JSObject();
        out.put("running", ParallaxCloudService.State.running);
        if (ParallaxCloudService.State.running) {
            out.put("address", ParallaxCloudService.State.address);
            out.put("name", ParallaxCloudService.State.name);
        }
        out.put("batteryExempt", ParallaxCloudService.batteryExempt(getContext()));
        call.resolve(out);
    }

    @PluginMethod
    public void start(PluginCall call) {
        if (ParallaxCloudService.State.running) {
            // starting twice would make a second service with a second key; the one already running is the answer
            JSObject out = new JSObject();
            out.put("address", ParallaxCloudService.State.address);
            out.put("name", ParallaxCloudService.State.name);
            out.put("key", ParallaxCloudService.key);
            out.put("batteryExempt", ParallaxCloudService.batteryExempt(getContext()));
            call.resolve(out);
            return;
        }
        String name = call.getString("name", "");
        JSArray bots = call.getArray("bots", new JSArray());
        Context context = getContext();
        Intent intent = new Intent(context, ParallaxCloudService.class);
        intent.setAction(ParallaxCloudService.ACTION_START);
        intent.putExtra(ParallaxCloudService.EXTRA_NAME, name == null ? "" : name);
        intent.putExtra(ParallaxCloudService.EXTRA_BOTS, bots == null ? "[]" : bots.toString());
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) context.startForegroundService(intent);
        else context.startService(intent);
        // the service sets its state on the same thread that starts it, so this reads the address it just made
        JSObject out = new JSObject();
        out.put("address", ParallaxCloudService.State.address);
        out.put("name", ParallaxCloudService.State.name);
        out.put("key", ParallaxCloudService.key);
        out.put("batteryExempt", ParallaxCloudService.batteryExempt(context));
        if (ParallaxCloudService.State.address.isEmpty() || ParallaxCloudService.key.isEmpty()) {
            call.reject("the phone could not start the service");
            return;
        }
        call.resolve(out);
    }

    @PluginMethod
    public void stop(PluginCall call) {
        Context context = getContext();
        Intent intent = new Intent(context, ParallaxCloudService.class);
        intent.setAction(ParallaxCloudService.ACTION_STOP);
        context.startService(intent);
        call.resolve();
    }

    /** Asks Android to leave this app running; the person sees the system's own dialog, and the answer is what it says. */
    @PluginMethod
    public void askBatteryExemption(PluginCall call) {
        Context context = getContext();
        JSObject out = new JSObject();
        if (ParallaxCloudService.batteryExempt(context)) {
            out.put("granted", true);
            call.resolve(out);
            return;
        }
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
            try {
                Intent ask = new Intent(Settings.ACTION_REQUEST_IGNORE_BATTERY_OPTIMIZATIONS, Uri.parse("package:" + context.getPackageName()));
                ask.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                context.startActivity(ask);
            } catch (Exception missing) {
                openSettings(context);
            }
        }
        // the dialog is answered outside this call, so the honest answer now is what the system says this moment
        out.put("granted", ParallaxCloudService.batteryExempt(context));
        call.resolve(out);
    }

    @PluginMethod
    public void openBatterySettings(PluginCall call) {
        openSettings(getContext());
        call.resolve();
    }

    private void openSettings(Context context) {
        try {
            Intent settings = new Intent(Settings.ACTION_IGNORE_BATTERY_OPTIMIZATION_SETTINGS);
            settings.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            context.startActivity(settings);
        } catch (Exception ignored) {
            // a phone with no such page simply has nothing to open
        }
    }
}
