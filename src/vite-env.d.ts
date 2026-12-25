/// <reference types="vite/client" />

// Typed env vars surfaced by Vite. Add new VITE_* keys here when introduced.
interface ImportMetaEnv {
  readonly VITE_SUPABASE_URL?: string;
  readonly VITE_SUPABASE_ANON_KEY?: string;
  readonly VITE_APP_URL?: string;
  /** v10.57.0 — '1' turns off the production Supabase fallback (preview + demo builds). */
  readonly VITE_LOCAL_ONLY?: string;
  /** v10.57.0 (B20) — '1' on the guest demo build (demo.vyact.app). */
  readonly VITE_DEMO?: string;
  /** v10.132.0 (Q4, D9) — Sentry's vyact-web DSN (a public key). Reports only from vyact.app and the Android app. */
  readonly VITE_SENTRY_DSN?: string;
  /** v10.155.1 — Google OAuth web client id (public). Set → Google sign-in on the web uses Google's own button. */
  readonly VITE_GOOGLE_CLIENT_ID?: string;
  /** v10.155.1 — '0' forces the old Google redirect sign-in (kill switch, no code change). */
  readonly VITE_GOOGLE_ID_TOKEN?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}

// Injected at build time from package.json via vite.config.ts `define`.
declare const __APP_VERSION__: string;
