package com.vyact.app;

import android.animation.ValueAnimator;
import android.app.Activity;
import android.content.Context;
import android.graphics.Canvas;
import android.graphics.LinearGradient;
import android.graphics.Paint;
import android.graphics.Path;
import android.graphics.PorterDuff;
import android.graphics.PorterDuffXfermode;
import android.graphics.Shader;
import android.graphics.Typeface;
import android.graphics.drawable.Drawable;
import android.os.Build;
import android.os.SystemClock;
import android.provider.Settings;
import android.view.MotionEvent;
import android.view.View;
import android.view.ViewGroup;
import android.view.animation.PathInterpolator;
import android.webkit.WebView;
import androidx.core.content.ContextCompat;

/**
 * The launch motion. Android's splash (drawable-v31/vyact_splash_icon.xml) draws the mark; this view covers the window with
 * the same mark in the same place, so when the splash lifts nothing moves. Each stroke then grows on from its tip off the
 * top of the screen, the name rises, and once the page has drawn the app a hole opens from the dot onto it.
 *
 * Native, not in the page: the page's thread is busy starting the app at this moment and dropped the frames, the page
 * paints about half a second after the splash lifts, and an older WebView is inset, which moved the mark.
 * With animations turned off on the phone it stands still and goes as soon as the app is there. It never outlives MAX_MS.
 */
final class LaunchMotionView extends View {
  private static final long GROW_MS = 490, STAGGER_MS = 70, GROWN_MS = GROW_MS + 3 * STAGGER_MS, OPEN_MS = 460;
  private static final long MAX_MS = 8000;       // never keep the app covered, whatever the page does
  private static final long MOUNTED_MS = 1500;   // the app has mounted but shows little: open anyway after this
  private static final long HANDOVER_MS = 600;   // no word from the splash by then (a launch without one): move anyway
  private static final long MAX_STEP_MS = 40;    // a slow frame delays the motion instead of skipping part of it
  private static final int[] BEAM = { 0xFFEC8474, 0xFFF2C978, 0xFF4FD9AE, 0xFF63D6EA };
  private static final float[][] TIP = { { 46.6f, -38.8f, 3f }, { 69.5f, -61.2f, 3.4f }, { 92.6f, -83.5f, 3.8f }, { 116.6f, -107f, 4.2f } };
  private static final float[][] TOP = { { -34, 30 }, { 62, 36 }, { 164, 42 }, { 276, 48 } }; // centre, half-width at the top edge
  // 0: the app has not mounted, 1: it has, 2: it shows a screen or its skeleton.
  private static final String STATE_JS =
    "(function(){var r=document.getElementById('root');return !r||!r.childElementCount?0:r.querySelectorAll('*').length>20?2:1})()";

  private final float dp;
  private final WebView page;
  private final boolean still;
  private final Drawable strokes;
  private final Path[] beams = new Path[4];
  private final Paint[] beamPaint = new Paint[4];
  private final Paint dot = new Paint(Paint.ANTI_ALIAS_FLAG), ring = new Paint(Paint.ANTI_ALIAS_FLAG), hole = new Paint(Paint.ANTI_ALIAS_FLAG);
  private final Paint word = new Paint(Paint.ANTI_ALIAS_FLAG), sub = new Paint(Paint.ANTI_ALIAS_FLAG);
  private final PathInterpolator grow = new PathInterpolator(.3f, .1f, .2f, 1f), out = new PathInterpolator(0f, 0f, .2f, 1f);
  private final PathInterpolator inOut = new PathInterpolator(.42f, 0f, .58f, 1f), openCurve = new PathInterpolator(.5f, 0f, .25f, 1f);
  private float beamTop;
  private long attachedAt, mountedAt, lastFrame, clock, openedAt = -1;
  private boolean appReady, moving;

  static void attach(Activity activity, WebView page) {
    LaunchMotionView view = new LaunchMotionView(activity, page);
    ViewGroup window = (ViewGroup) activity.getWindow().getDecorView();
    window.setClipToPadding(false); // see layout()
    window.addView(view, new ViewGroup.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));
    // Android 12+ adds its splash to this window for a moment before it lets go, and it blinks as it leaves. This view stays
    // above it, showing the same picture, and moves only once it has gone. Replaces the splash plugin's fading listener.
    view.setElevation(1000 * view.dp);
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
      activity.getSplashScreen().setOnExitAnimationListener((splash) -> {
        splash.remove();
        view.moving = true;
        view.postInvalidateOnAnimation();
      });
    }
  }

  private LaunchMotionView(Context context, WebView page) {
    super(context);
    this.page = page;
    dp = getResources().getDisplayMetrics().density;
    still = !animationsOn(context);
    strokes = ContextCompat.getDrawable(context, R.drawable.vyact_mark_strokes);
    dot.setColor(ContextCompat.getColor(context, R.color.vyact_accent));
    ring.setColor(dot.getColor());
    ring.setStyle(Paint.Style.STROKE);
    hole.setXfermode(new PorterDuffXfermode(PorterDuff.Mode.CLEAR));
    word.setColor(0xFFE9F1F0);
    word.setTypeface(Typeface.create("sans-serif", Typeface.BOLD));
    word.setTextSize(34 * dp);
    word.setLetterSpacing(-.01f);
    sub.setColor(0xFF8FA5A2);
    sub.setTypeface(Typeface.MONOSPACE);
    sub.setTextSize(10 * dp);
    sub.setLetterSpacing(.22f);
    sub.setTextAlign(Paint.Align.CENTER);
    setImportantForAccessibility(IMPORTANT_FOR_ACCESSIBILITY_NO);
  }

  private static boolean animationsOn(Context context) {
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) return ValueAnimator.areAnimatorsEnabled();
    return Settings.Global.getFloat(context.getContentResolver(), Settings.Global.ANIMATOR_DURATION_SCALE, 1f) > 0f;
  }

  @Override
  protected void onAttachedToWindow() {
    super.onAttachedToWindow();
    attachedAt = SystemClock.uptimeMillis();
    postDelayed(this::lift, MAX_MS);
    askPage();
  }

  /** Asks the page every 80 ms whether the app is on screen; its answer waits for the page's own thread. */
  private void askPage() {
    if (!isAttachedToWindow() || appReady) return;
    page.evaluateJavascript(STATE_JS, (state) -> {
      if (!isAttachedToWindow() || appReady) return;
      long now = SystemClock.uptimeMillis();
      if (!"0".equals(state) && mountedAt == 0) mountedAt = now;
      if ("2".equals(state) || (mountedAt > 0 && now - mountedAt > MOUNTED_MS)) {
        // The next frame the WebView draws shows what the page holds now.
        page.postVisualStateCallback(1, new WebView.VisualStateCallback() {
          @Override
          public void onComplete(long requestId) {
            appReady = true;
            postInvalidateOnAnimation();
          }
        });
      }
      postDelayed(this::askPage, 80);
    });
  }

  private void lift() {
    ViewGroup window = (ViewGroup) getParent();
    if (window == null) return;
    window.setClipToPadding(true);
    window.removeView(this);
  }

  /** The whole window, as the splash has it: with an older WebView the window is padded by the system bars. */
  @Override
  public void layout(int l, int t, int r, int b) {
    View window = (View) getParent();
    super.layout(0, 0, window.getWidth(), window.getHeight());
  }

  /** The app takes no taps while it is covered, and all of them once the hole starts to open. */
  @Override
  public boolean onTouchEvent(MotionEvent event) {
    return openedAt < 0;
  }

  @Override
  protected void onSizeChanged(int w, int h, int oldW, int oldH) {
    // In dp from the dot: past the top edge on any screen.
    beamTop = -Math.max(620f, h / 2f / dp + 72.3f);
    for (int i = 0; i < 4; i++) {
      float x = TIP[i][0], y = TIP[i][1], r = TIP[i][2] * 1.44f, centre = TOP[i][0], half = TOP[i][1], mid = (y + beamTop) / 2;
      Path p = new Path();
      p.moveTo(x - r, y);
      p.cubicTo(x - r, mid + 60, centre - half, mid + 40, centre - half, beamTop);
      p.lineTo(centre + half, beamTop);
      p.cubicTo(centre + half, mid + 40, x + r, mid + 60, x + r, y);
      p.close();
      beams[i] = p;
      beamPaint[i] = new Paint(Paint.ANTI_ALIAS_FLAG);
      beamPaint[i].setShader(new LinearGradient(0, y, 0, beamTop,
        new int[] { ContextCompat.getColor(getContext(), R.color.vyact_mark), BEAM[i], (BEAM[i] & 0xFFFFFF) | 0x1F000000 },
        new float[] { 0f, .16f, 1f }, Shader.TileMode.CLAMP));
    }
  }

  @Override
  protected void onDraw(Canvas canvas) {
    long now = SystemClock.uptimeMillis();
    boolean late = appReady && now - attachedAt > MAX_MS / 2;
    if (lastFrame == 0) {
      if (Build.VERSION.SDK_INT < Build.VERSION_CODES.S) moving = true;
      else postDelayed(() -> moving = true, HANDOVER_MS);
    }
    if (moving) clock += late ? now - lastFrame : Math.min(now - lastFrame, MAX_STEP_MS);
    lastFrame = now;
    if (appReady && still) { post(this::lift); return; }
    if (openedAt < 0 && appReady && clock >= GROWN_MS) {
      openedAt = clock;
      setLayerType(LAYER_TYPE_HARDWARE, null); // its own layer, so the hole shows the page and not the window
    }

    float cx = getWidth() / 2f, cy = getHeight() / 2f, dotX = cx - 56.9f * dp, dotY = cy + 52.3f * dp;
    canvas.drawColor(ContextCompat.getColor(getContext(), R.color.vyact_canvas));

    if (!still) {
      canvas.save();
      canvas.translate(dotX, dotY);
      canvas.scale(dp, dp);
      float r = part(0, 700, out);
      ring.setAlpha(Math.round(255 * .9f * (1 - r)));
      ring.setStrokeWidth(1.5f);
      canvas.drawCircle(0, 0, 110 * (.1f + .9f * r), ring);
      for (int i = 0; i < 4; i++) {
        float p = part(i * STAGGER_MS, GROW_MS, grow);
        canvas.save();
        canvas.clipRect(-1000f, 20 - (20 - beamTop) * (.06f + .94f * p), 2000f, 20f);
        canvas.drawPath(beams[i], beamPaint[i]);
        canvas.restore();
      }
      canvas.restore();
    }

    int half = Math.round(144 * dp);
    strokes.setBounds(Math.round(cx) - half, Math.round(cy) - half, Math.round(cx) + half, Math.round(cy) + half);
    strokes.draw(canvas);
    canvas.drawCircle(dotX, dotY, 10.8f * dp * breath(), dot);
    drawName(canvas, cx, cy + 96 * dp);

    if (openedAt >= 0) {
      float p = Math.min(1f, (clock - openedAt) / (float) OPEN_MS);
      double far = Math.hypot(Math.max(dotX, getWidth() - dotX), Math.max(dotY, getHeight() - dotY));
      canvas.drawCircle(dotX, dotY, (float) far * openCurve.getInterpolation(p), hole);
      if (p >= 1f) { post(this::lift); return; }
    }
    if (!still) postInvalidateOnAnimation();
  }

  private void drawName(Canvas canvas, float cx, float top) {
    String name = "Vyact";
    float line = 40.8f * dp, x = cx - word.measureText(name) / 2;
    Paint.FontMetrics m = word.getFontMetrics();
    float baseline = top + (line - (m.descent - m.ascent)) / 2 - m.ascent;
    canvas.save();
    canvas.clipRect(0, top, getWidth(), top + line);
    for (int i = 0; i < name.length(); i++) {
      float rise = still ? 1 : part(140 + i * 40, 340, out);
      canvas.drawText(name, i, i + 1, x + word.measureText(name, 0, i), baseline + (1 - rise) * 1.05f * line, word);
    }
    canvas.restore();
    sub.setAlpha(still ? 255 : Math.round(255 * part(400, 300, out)));
    canvas.drawText("FAMILY BUDGET APP", cx, top + line + 17 * dp, sub);
  }

  private float part(long delay, long duration, PathInterpolator curve) {
    return curve.getInterpolation(Math.max(0f, Math.min(1f, (clock - delay) / (float) duration)));
  }

  /** The dot breathes while the app is still loading: up to 1.18 in a fifth of 1.4 s, back by three fifths. */
  private float breath() {
    if (still || clock < 800) return 1f;
    float t = ((clock - 800) % 1400) / 1400f;
    if (t >= .6f) return 1f;
    return 1 + .18f * inOut.getInterpolation(t < .2f ? t / .2f : (.6f - t) / .4f);
  }
}
