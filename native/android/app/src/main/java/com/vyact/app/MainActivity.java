package com.vyact.app;

import android.os.Bundle;
import com.getcapacitor.BridgeActivity;
import com.getcapacitor.Plugin;

// Replaces Capacitor's generated MainActivity so we can register the local
// WidgetBridge plugin. Injected over the generated project at build time.
public class MainActivity extends BridgeActivity {
  @Override
  public void onCreate(Bundle savedInstanceState) {
    registerPlugin(WidgetBridgePlugin.class);
    registerOptionalPlugin("com.vyact.app.CrashReportingBridgePlugin");
    registerOptionalPlugin("com.vyact.app.SmsBridgePlugin");
    super.onCreate(savedInstanceState);
  }

  // Optional plugins are looked up by name, so a build without them carries no reference to them:
  //  - the crash-report switch exists only in builds with Firebase's config (scripts/setup-crashlytics.mjs copies
  //    its source in, because it imports the Crashlytics SDK);
  //  - the bank-message plugin exists only in the SMS build (scripts/patch-android-sms.mjs copies its sources in),
  //    so the Play bundle never references it.
  private void registerOptionalPlugin(String className) {
    try {
      registerPlugin(Class.forName(className).asSubclass(Plugin.class));
    } catch (ClassNotFoundException absent) {
      // not in this build — expected
    }
  }
}
