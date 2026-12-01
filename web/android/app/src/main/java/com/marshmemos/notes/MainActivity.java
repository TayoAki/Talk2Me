package com.marshmemos.notes;

import android.content.Intent;
import android.os.Bundle;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {

    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(QuickActionsPlugin.class);
        super.onCreate(savedInstanceState);
        QuickActionsPlugin.open(getIntent());
    }

    // The app is already open (it runs as a single task): the shortcut arrives here.
    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        QuickActionsPlugin.open(intent);
    }
}
