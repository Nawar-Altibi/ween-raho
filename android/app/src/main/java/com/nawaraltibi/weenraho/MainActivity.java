package com.nawaraltibi.weenraho;

import android.os.Bundle;
import android.webkit.WebView;
import androidx.activity.OnBackPressedCallback;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {

    @Override
    public void onCreate(Bundle state) {
        registerPlugin(FilesPlugin.class);
        super.onCreate(state);
        getOnBackPressedDispatcher().addCallback(this, new OnBackPressedCallback(true) {
            @Override
            public void handleOnBackPressed() {
                WebView web = getBridge().getWebView();
                // An open sheet closes first, then the last page, then the app steps aside.
                web.evaluateJavascript("(() => { const d = [...document.querySelectorAll('dialog[open]')].at(-1); if (d) d.close(); return !!d; })()", (closed) -> {
                    if ("true".equals(closed)) return;
                    if (web.canGoBack()) web.goBack();
                    else moveTaskToBack(true);
                });
            }
        });
    }
}
