package com.vyact.app;

import android.content.Intent;
import android.net.Uri;

/**
 * "Share → Vyact" from another app (16 Dec 2026). The manifest gives MainActivity an ACTION_SEND text/plain
 * filter (scripts/patch-android-manifest.mjs); this turns such a share into the app's own deep link,
 * vyact://open/chat?title=…&text=…, the same place the web app's share target opens (Chat.tsx puts the words in
 * Pip's box). Capacitor's App plugin then delivers it as an ordinary appUrlOpen, on a cold start as well as to a
 * running app, so native.ts routes it like every other vyact:// link.
 *
 * Shared text is untrusted: it only fills Pip's box (nothing is sent or saved until the person does it), and it is
 * capped so a huge share cannot become a huge URL. Anything that is not a text share is returned unchanged.
 */
final class ShareIntents {
  static final int MAX_CHARS = 1000; // Chat.tsx keeps the first 1,000 characters too

  private ShareIntents() {}

  static Intent asDeepLink(Intent in) {
    if (in == null || !Intent.ACTION_SEND.equals(in.getAction())) return in;
    String type = in.getType();
    if (type == null || !type.startsWith("text/")) return in;
    String text = clip(in.getStringExtra(Intent.EXTRA_TEXT));
    String title = clip(in.getStringExtra(Intent.EXTRA_SUBJECT));
    if (text == null && title == null) return in;

    Uri.Builder b = new Uri.Builder().scheme("vyact").authority("open").appendPath("chat");
    if (title != null) b.appendQueryParameter("title", title);
    if (text != null) b.appendQueryParameter("text", text);
    Intent out = new Intent(Intent.ACTION_VIEW, b.build());
    if (in.getComponent() != null) out.setComponent(in.getComponent());
    out.setFlags(in.getFlags() & ~(Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_GRANT_WRITE_URI_PERMISSION));
    return out;
  }

  private static String clip(String s) {
    if (s == null) return null;
    String t = s.trim();
    if (t.isEmpty()) return null;
    return t.length() > MAX_CHARS ? t.substring(0, MAX_CHARS) : t;
  }
}
