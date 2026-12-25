import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  // Reverse-DNS app id. This becomes the Android package name and is PERMANENT
  // once published to Play. Change to your real domain before a store release.
  appId: 'com.vyact.app',
  appName: 'Vyact',

  // Vite outputs the production web bundle here. If your build emits to a
  // different folder, change this to match (e.g. 'build').
  webDir: 'dist',

  server: {
    // Serve the bundled assets over the https scheme inside the WebView so
    // Supabase auth, secure cookies and service workers behave like production.
    androidScheme: 'https',
  },

  android: {
    // Finance app: never silently load insecure (http) sub-resources.
    allowMixedContent: false,
    // The WebView before the page paints; its own default is near-black.
    backgroundColor: '#0F181B',
  },

  plugins: {
    // Light status-bar icons over the dark launch screen; lib/native.ts follows the app's theme from then on.
    SystemBars: { style: 'DARK' },
    // Branded launch splash (the Vyact mark on the Nocturne canvas; it draws itself on Android 12+). The generated splash
    // images come from @capacitor/assets; this controls how it's shown.
    // LaunchMotionView.java takes over from it and opens onto the app.
    SplashScreen: {
      launchShowDuration: 900,
      launchAutoHide: true,
      backgroundColor: '#0F181B', // Aurora Nocturne — the app's default theme (matches index.html's boot loader)
      androidScaleType: 'CENTER_CROP',
      showSpinner: false,
      splashFullScreen: true,
      splashImmersive: true,
    },
  },
};

export default config;
