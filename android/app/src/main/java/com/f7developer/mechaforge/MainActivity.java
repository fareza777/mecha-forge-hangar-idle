package com.f7developer.mechaforge;

import android.content.Intent;
import android.graphics.Color;
import android.os.Bundle;
import android.view.Window;
import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsControllerCompat;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(F7NativeBridgePlugin.class);
        super.onCreate(savedInstanceState);
        // Clean dark boot bars during Splash (#07060C) with crisp white icons
        Window window = getWindow();
        window.setStatusBarColor(Color.parseColor("#07060C"));
        window.setNavigationBarColor(Color.parseColor("#07060C"));
        WindowInsetsControllerCompat controller = WindowCompat.getInsetsController(window, window.getDecorView());
        if (controller != null) {
            controller.setAppearanceLightStatusBars(false);
            controller.setAppearanceLightNavigationBars(false);
        }
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        String screen = intent != null ? intent.getStringExtra("screen") : null;
        if (screen != null && getBridge() != null && getBridge().getWebView() != null) {
            final String safe = screen.replaceAll("[^a-zA-Z0-9_-]", "");
            runOnUiThread(() -> getBridge().getWebView().evaluateJavascript(
                "window.__openScreen && window.__openScreen('" + safe + "')", null
            ));
        }
    }
}
