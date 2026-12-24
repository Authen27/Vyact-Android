# A/B testing in the Android app (Firebase A/B Testing)

Owner decision, 16 Dec 2026. Built in from v0.7. No experiment is running until you start one in the Firebase console.

## What is in the app
- **Remote Config** holds each experiment's values; **Firebase A/B Testing** (console) splits people between
  variants and reads the results from **Firebase Analytics**.
- Analytics receives the app's own usage events (`track()` in `src/lib/analytics.ts`, forwarded by
  `src/lib/experiments.ts`). They are bucketed, never amounts, names or notes. Goals you can pick today include
  `txn_saved`, `first_transaction_logged`, `budget_created`, `onboarding_completed`, `insight_actioned`,
  `member_invited`, `ask_new_chat`, `ask_feedback` and `report_period_changed`.
- **No advertising use.** There is no advertising ID: `AD_ID` is stripped and every ad default is off
  (`scripts/setup-firebase-ab.mjs`).
- Each experiment has a **default**. The app shows it when Firebase can't be reached, and everyone outside the
  experiment gets it.

## Run an experiment
1. **Declare it.** Add an entry to `EXPERIMENTS` in `src/lib/experiments.ts`: the key, the default, the allowed
   values and the hypothesis. A value Firebase sends that isn't on the list is ignored.
2. **Read it where the screen changes.**
   - Android-only code calls `experimentValue('key')`.
   - Shared web code (upstream) calls `window.__vyExperiment?.('key', 'control') ?? 'control'`, which gives
     `control` on the web and in older apps.
   - The first read in a session logs `experiment_viewed` with the variant.
3. **Firebase console, project `vyact-20x`:**
   - Remote Config → add a parameter with the same key, and set its default to the app's default.
   - A/B Testing → Create experiment → Remote Config.
     - Target app `com.vyact.app`, app version 0.7 or later.
     - Choose the percentage of users and the variants (values from the list).
     - Set the **goal** (one of the events above) and start it.
4. **Check it on a phone before trusting results.**
   - Install the tester build (`vyact-tester-ab.apk`, App Distribution).
   - Open Settings → About → Experiments → Fetch now.
   - The value shows with where it came from (`remote`, `default` or `forced`). You can force each variant, and
     the log shows the events the phone sent.
   - Tester phones are tagged `build_variant=qa`. Exclude them when you read results.
5. **Read the result** in A/B Testing once it reaches significance (usually 1–2 weeks). Roll out the winner (make
   it the default), then remove the experiment from the code.

## Build a tester APK
Actions → **Android Debug APK** → Run workflow, and tick **ab_qa**. You can also tick **sms_enabled** for the
bank-message sideload build. The run publishes `vyact-tester-ab.apk` as an asset of its `ci-<run>` release. Never
send a tester build to Play: the release workflow cannot make one.
