// The launch motion (native/…/LaunchMotionView.java): it starts where Android's splash ends, and never holds the app back.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = (path) => readFileSync(new URL(`../native/android/app/src/main/${path}`, import.meta.url), 'utf8');
const java = read('java/com/vyact/app/LaunchMotionView.java');
const strokes = (xml) => [...xml.matchAll(/android:pathData="(M15\.5 86\.4[^"]+)"/g)].map((m) => m[1]);
const number = (name) => Number(java.match(new RegExp(`${name} = (\\d+)`))[1]);

test('its strokes are the splash icon\'s, on both splash versions, at the same size', () => {
  const mark = read('res/drawable/vyact_mark_strokes.xml');
  assert.equal(strokes(mark).length, 4);
  assert.deepEqual(strokes(mark), strokes(read('res/drawable/vyact_splash_icon.xml')));
  assert.deepEqual(strokes(mark), strokes(read('res/drawable-v31/vyact_splash_icon.xml')));
  assert.match(mark, /android:width="288dp"/);
  assert.match(java, /half = Math\.round\(144 \* dp\)/);
});

test('MainActivity starts it, after Capacitor has made the WebView', () => {
  const main = read('java/com/vyact/app/MainActivity.java');
  assert.ok(main.indexOf('LaunchMotionView.attach(') > main.indexOf('super.onCreate(savedInstanceState)'));
});

test('a ready app waits 0.7 s at most, then sees the 0.46 s opening; 8 s is the limit whatever the page does', () => {
  assert.equal(number('GROW_MS') + 3 * number('STAGGER_MS'), 700);
  assert.equal(number('OPEN_MS'), 460);
  assert.equal(number('MAX_MS'), 8000);
  assert.match(java, /postDelayed\(this::lift, MAX_MS\)/);
});

test('with animations off on the phone it stands still and goes at once', () => {
  assert.match(java, /if \(appReady && still\) \{ post\(this::lift\); return; \}/);
  assert.match(java, /if \(!still\) postInvalidateOnAnimation\(\)/);
});
