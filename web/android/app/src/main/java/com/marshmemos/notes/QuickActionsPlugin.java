package com.marshmemos.notes;

import android.content.Intent;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

/**
 * The app icon's shortcut (res/xml/shortcuts.xml) for the web code: the one the
 * app was opened with waits here until `take()`, and "action" fires when one
 * comes in while the app is open.
 */
@CapacitorPlugin(name = "QuickActions")
public class QuickActionsPlugin extends Plugin {

    static final String VOICE_NOTE = "com.marshmemos.notes.VOICE_NOTE";

    private static String pending;
    private static QuickActionsPlugin loaded;

    @Override
    public void load() {
        synchronized (QuickActionsPlugin.class) {
            loaded = this;
        }
    }

    static void open(Intent intent) {
        if (intent == null || !VOICE_NOTE.equals(intent.getAction())) return;
        QuickActionsPlugin plugin;
        synchronized (QuickActionsPlugin.class) {
            pending = "voice";
            plugin = loaded;
        }
        if (plugin != null) plugin.notifyListeners("action", new JSObject());
    }

    @PluginMethod
    public void take(PluginCall call) {
        JSObject result = new JSObject();
        synchronized (QuickActionsPlugin.class) {
            if (pending != null) result.put("action", pending);
            pending = null;
        }
        call.resolve(result);
    }
}
