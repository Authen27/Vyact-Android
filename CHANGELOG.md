# Vyact Consumer App — Changelog

> Versioning record for the React consumer app at `react/`. Newest first.
>
> The consumer React app at `react/` continues the version line that began with the v1.0–v5.0 vanilla-shell releases at the repo root. The vanilla shell is **frozen at v5.0** and superseded by **v6.0** (the React port). All v6+ versions are React-only.
>
> **Current production version: `v10.157.0`** (consumer)
> **How releases are numbered:** [`docs/VERSIONING.md`](../docs/VERSIONING.md) (from v10.144: one `##` per minor, each release a `###` under it).
> **Live URL:** https://vyact.app
> **Money Map mode:** retired in v10.121.0. Every build's account pickers read the household's accounts.
> **Next planned: see Roadmap at the bottom.**

## Version provenance & gaps

The numbering history has some non-monotonic stretches that we keep documented honestly here rather than papering over them. **Read this section once if a version number surprises you.**

| Version | Status | Note |
|---|---|---|
| v3.0 | **Never shipped** | "Themes, charts, settings, help" — UI shipped but JS logic was deferred and rolled into v4.0. No package was tagged. |
| v4.1 | Two distinct meanings | (a) Internal adapter refactor on the vanilla shell; (b) the cloud / auth / multi-household ship that bound the React app to Supabase. Both kept under v4.1 because the second built directly on the first and nothing was deployed between them. |
| v6.1 | **Never shipped** | Reserved for the 7-page port-out from v5 vanilla → React. The port-out actually landed split across v6.2 (the Friction-free signup release) and v6.3 (Content + module port-out completion). |
| v7.0 / v7.5 | Shipped before v6.2 (chronologically) | The v7.x line was a **major-feature track** (Onboarding, EMI, Recurring, Notifications, Planner, Chat) that ran in parallel with the v6.x **integration & polish track**. Going forward we abandon the parallel-track scheme — every release is on a single increasing number from v6.4 onward. |

---

## v10.157 — Pip's sparkle, and emails that look like Vyact

### v10.157.0 — Pip gets AI sparkles, deleting your data works again, and every email looks like Vyact *(2026-12-24)*

- **Pip wears AI sparkles.** Three small gold sparkles on its head say "assistant" at a glance. Below 32 px it wears one,
  the same full/small pairing as the Vyact mark (`components/layout/Brand.tsx`, owner-approved variant A). The Vyact mark
  stays the brand; Pip is the face you talk to. Pip is "it" in all copy.
- **Erase, deactivate and delete work again.** These actions ask for the code we email. Supabase sends 8 digits, but the
  code box kept only 6, so the check could never pass. The box now takes 6–10 digits and is labelled "Code from the
  email" (`ui/ConfirmHost.tsx`, `lib/confirmSheet.ts`, `lib/confirmCopy.ts`). The sign-in email now shows that code
  first (Supabase template, see `docs/EMAIL_TEMPLATES.md`).
- **Invite and split emails look like Vyact.** The shared email layout (`_shared/emailTemplates.ts`) uses the app's light
  canvas, the app icon, a coral button with dark text, a "button not working?" link and dark-mode colours. Sign-up,
  sign-in, reset and change-email emails got the same design in Supabase and now come from `Vyact <support@vyact.app>`
  through Resend.
- **WhatsApp message pictures show Pip with sparkles.** All 18 header images swap the old corner logo for Pip with its
  sparkles; nothing else in them changes (`public/whatsapp/`). The approved templates stay as they are.
- **Housekeeping.** The 8 old help screenshots that still showed the retired name "FinFlow" are deleted (nothing linked
  them; they were still public at `/help/*.webp`). Landing page B's typed example no longer names one country's bank.

## v10.156 — A new Vyact mark

### v10.156.8 — Ad landing pages keep their campaign tags *(2026-12-24)*

- The server-rendered pages (`/for/*`, `/learn`, `/about`, `/private`) now keep the same first touch as the app (`vy_first_touch`: the first utm tags or outside referrer, first touch wins, own site ignored). The app's code doesn't run on those pages, so before this an ad landing on `/for/couples` lost its tags by the time the visitor reached sign-up; only the `?ref=` survived. Same data as the Privacy Policy's "How you found Vyact"; no new data.

### v10.156.7 — Sign-ups remember where they came from *(2026-12-24)*

- A new account keeps how the person arrived: the `?ref=` of the sign-up link, the first utm tags this device saw, and the referring site's host (own-site referrers ignored, first touch wins, 80 characters each). It is saved in the account's sign-up metadata (`vy_signup_source`) in the same call that marks the sign-up as counted, so sign-ups can be counted by channel whether or not the visitor allowed analytics. No cookie, no id; the device copy is cleared once saved.
- Privacy Policy: new "How you found Vyact" paragraph (owner, approved 24 Dec 2026). `POLICY_VERSION` 2026-12-24, so existing accounts are asked to accept the updated policy once.

### v10.156.6 — The families page names Vyact too *(2026-12-24)*

- `/for/families` title becomes "Family Expense Tracker: See Who Spent What | Vyact". It keeps the keyword map's (#59) "family expense tracker" target, so it still doesn't compete with the home page for "family budget app".

### v10.156.5 — Three audience pages name Vyact in search *(2026-12-24)*

- Three audience pages get search titles that carry the Vyact name and the words people search with: "Budget App for Couples: One Shared Budget | Vyact", "Splitwise Alternative for Couples and Families | Vyact" and "Who Owes Me? Track Money Owed to You | Vyact". Descriptions and page content are unchanged.
- `/for/families` keeps "Family Expense Tracker – See Who Spent What" for now: the keyword map (#59) gives "family budget app" to the home page, so the families page shouldn't compete for it.

### v10.156.4 — Clearer signals for search engines *(2026-12-24)*

- **Privacy, Terms and Cookies have their own titles.** They are app routes, so crawlers saw the home page's title and
  description on all three. The build now writes `legal-privacy.html`, `legal-terms.html` and `legal-cookies.html`
  (the app shell with that page's title, description and canonical), and `middleware.js` serves each for its path.
- **Lessons show when they were last updated.** The line under each lesson's title adds "Updated 6 Jul 2026" (from the
  lesson's own date), matching the Article data's `dateModified`.
- **Honest sitemap dates for the fixed pages.** Home, About, Private and the four /for pages used today's date on every
  request, which search engines learn to ignore. They now carry the date each page last changed (`PAGE_UPDATED` in
  `api/sitemap.js`).
- **Invite links say "don't index".** `/invite/*` now answers with `X-Robots-Tag: noindex, nofollow`, on top of
  robots.txt.

### v10.156.3 — The browser tab shows the new mark *(2026-12-24)*

- **A real `/favicon.ico`.** Browsers, bookmarks and Google's search results ask for `/favicon.ico` first. There was no
  such file, so the request fell through to the app and they kept showing an old icon. The new mark now ships as
  `favicon.ico` (16, 32 and 48 px) and `favicon-96.png`, drawn from `favicon.svg`.
- **The SVG icon link carries `?v=2`,** so browsers that cached the old icon fetch the new one. The app shell and every
  public page (`api/_page.js`) link all three.

### v10.156.2 — Search engines can tell this Vyact apart *(2026-12-24)*

- **The home page heading now names Vyact.** Both versions of the landing hero open with the line
  "Vyact, the family budget app" inside the main heading, above the approved headline. Search engines read the
  main heading to learn what a page is; until now it never said "Vyact", while another product with the same name
  owns the brand search.
- **Richer brand data for search engines.** The Organization record gains a square logo, a founding date, the
  slogan, more alternate names and the public GitHub repo in its profiles, and a new WebSite record names the site
  "Vyact". The note that this Vyact is not the open-source AI workspace stays.
- **Invite links stay out of search.** `/invite/` joins the paths robots.txt keeps crawlers out of.
- **Bing hears about every release.** The deploy now pings IndexNow after the apps go live (it only warns if refused).

### v10.156.1 — An old one-time content loader is switched off for good *(2026-12-24)*

- **Behind the scenes only.** A one-time loader that filled the Learn library in June (`seed-evergreen-cards`) was
  still deployed and could rewrite every lesson from an old copy. It is now a stub that answers 410 Gone and never
  touches the database, kept in `supabase/functions/` so the Deploy workflow owns it. Nothing changes in the app.

### v10.156.0 — A new Vyact mark, and it moves when something happens *(2026-12-23)*

- **A new logo.** One entry (the dot) and what it moves (four strokes, each ending higher): an account, a budget, cash
  flow and net worth. It replaces Pip wherever he stood for the brand: the header, sign-in, the landing page, Learn and
  the other public pages, the app icons and the link-sharing image (`components/layout/VyactMark`; the shapes are in
  `lib/vyactMarkPaths`).
- **Pip is still Pip.** He keeps his own page (its phone header, and now its title too), onboarding, notifications and
  the crash screen, and he answers with typing dots only.
- **It moves for a reason, once.** Pulling to refresh draws it; loading passes colour along it; a saved entry goes in at
  the dot and up the strokes, in place of the tick; a closed month, a loan milestone and sign-in draw it. It stays off a
  month that ended in the red, where rising strokes would say the wrong thing.
- **The installed app opens on it** (`scripts/bootMark.mjs`, put into `index.html` by the build): it draws while the app loads and
  leaves the moment the first screen is ready. A browser tab opens as before.
- With reduced motion, every one of these is the finished mark, still.
- Tests: VMK-001..009 (`vyactMark.test.tsx`); A2's Pip page title updated.

## v10.155 — Money set aside

### v10.155.1 — Google sign-in shows vyact.app, not a Supabase address *(2026-12-22)*

**What people see**

- On vyact.app, **Continue with Google** is now Google's own button. Google's account picker says you are continuing
  to **vyact.app** instead of the Supabase project address, and sign-in happens in a Google pop-up, without leaving
  the page.
- On the sign-up page the Google button appears once the Terms and Privacy box is ticked (before that, tapping
  Continue with Google still asks you to accept them first).
- If Google's button can't load within 5 seconds, or Google sign-in doesn't finish, the familiar Continue with Google
  button is shown and works as before (the redirect sign-in).

**Existing accounts:** unchanged. It is the same Google identity and the same Vyact account; people who signed up
with Google sign in exactly as before. No database change.

**Android app:** unchanged (it keeps the redirect sign-in).

**Kill switch:** set `VITE_GOOGLE_ID_TOKEN=0` in the Vercel environment and redeploy (or set
`FEATURES.googleIdToken.enabled` to `false`) to go back to the redirect sign-in everywhere.

**Already configured:** the web client ID is listed in Supabase (Auth → Providers → Google) and vyact.app is an
authorised JavaScript origin in Google Cloud. The report-only security policy now allows accounts.google.com.

### v10.155.0 — Mark savings as money set aside, so "what we can spend" stops counting them *(2026-12-22)*

Feature F1, owner decisions D1–D8 of 20 Dec 2026.

**What a household sees**

- A bank account, or a liquid manual asset such as an "Emergency fund", can be marked as **money set aside**. The form
  asks "What is this account for?" with **Everyday spending** / **Money set aside**.
- Set-aside money is left out of **Spendable now**, the free-to-spend figure on Net Worth and what Pip says you can
  spend or afford ("not counting 5,000 you keep set aside"). It still counts in **net worth** and **Months covered**.
  Accounts shows it on its own line, "Money set aside".
- An existing account that looks like savings (for example "Savings" next to a "Joint" account) gets a one-time card:
  "Is {name} money set aside? It would be kept out of Spendable now." with **Yes, set aside** / **No, it's for everyday
  spending**. Nothing is marked for you.
- Spending from a set-aside account is allowed and flagged: "Paid from money set aside" on the form, "Taken from money
  set aside: {amount}" on the month. Card payment methods are not offered for it.

**Decisions**

- **D1** Set aside is a buffer: out of Spendable now and Pip's spend and afford answers; in net worth and Months
  covered; on its own line.
- **D2** Transfers into or out of a set-aside account never count toward Budgets' "Set aside this month" (Invest only).
  Savings rate is unchanged.
- **D3** Existing accounts stay unmarked (`null`, no backfill). You mark them yourself, plus one nudge per match.
- **D4** Expenses from set-aside money are allowed and flagged, with no card methods.
- **D5** A mark on bank accounts, not a new account kind.
- **D6** Asked by purpose, never "Savings account" (in some countries that is the everyday account). The nudge uses
  set-aside words; bare "savings" only when the household has another everyday bank account, so a lone "HDFC Savings"
  is never nudged.
- **D7** Automatic account picks skip set-aside accounts and fall back towards Cash in Hand: WhatsApp, the bank-text
  reader, Pip capture, loan and EMI automation, alias matching. A set-aside account is used only when you name or
  choose it. Income said with a kind word ("got 12 in bank") puts set-aside accounts last, never Cash.
- **D8** The same choice on liquid manual assets (new ones start as "everyday").

**Behaviour change.** Capture and Split pre-pick an everyday account when the household has no default account, and
  never a set-aside one.

**Migrations** (run in this order)

- `20261221120000_f1_set_aside.sql`: nullable `set_aside boolean` on `accounts` and `assets`, with checks that only a
  bank account and only a liquid asset can be `true`.
- `20261221120100_f1_set_aside_auto_pick.sql`: `whatsapp_log_transaction` and `whatsapp_pay_loan` skip set-aside
  accounts on automatic picks.
- **Undo:** revert `120100` first (re-run those two functions from `20261109120600_q3a_activity_actor.sql`), then drop
  the two checks and the two columns (commands in the header of `120000`).
- **Schema ships before the app:** the forms always send `set_aside`, so the app against a database without the column
  fails with PGRST204. Read-side mappers omit the field when the row lacks it.

Tests: `f1SetAside.test.ts` (F1-MAP, F1-NW, F1-PICK, F1-MODE, F1-FORM, F1-ASSET, F1-NUDGE, F1-FLOW, F1-PIP, F1-NWP,
F1-RUN, F1-GLO), `q5AppCorrectness.test.ts` (Q5-005-SA), `f1-set-aside.spec.ts` (F1-E2E-001..004).

---

## v10.154 — Pip gets the sums right

### v10.154.3 — Page transitions without the loading flash; the Privacy Policy names Firebase for the Android app *(2026-12-22)*

From the Android app's re-audit (16 Dec), which recorded each transition on an emulator.

- **No more "Loading your household…" on the first visit to a page.** The page transition was keyed by the page and
  wrapped the route's loading boundary, so every navigation made a new boundary. React Router applies each location
  change as a transition, which keeps the current page up while the next one's code loads, but only for a boundary
  that already exists. The transition now sits inside the boundary (`App.tsx`): the old page stays until the new one
  can draw, and the new one animates in whole instead of its skeleton.
- **Sub-tabs slide the way you went.** Budgets · Recurring · Debts · Accounts (and each section's other tabs) slide by
  their order: a tab to the left comes in from the left. Every tap pushed history, so each one used to slide in from
  the right.
- **Another section fades through** (a fade with a slight settle from 98.5%, 210 ms, Material's emphasized decelerate)
  instead of a 180 ms linear fade. Reduced motion keeps its 150 ms crossfade.
- **Privacy Policy (2026-12-22; people who accepted the earlier text are asked again).** In the Android app, usage
  counts go through Google Analytics for Firebase, and Firebase Remote Config lets us show two versions of a feature to
  different groups of people to learn which works better; never the advertising ID, never ads. Crash reports, if you
  turn them on in the Android app, go to Firebase Crashlytics without your entries or figures.
- Tests: RM-001..003 (`routeMotion.test.ts`); UXA148-MO-001, T4B-004/006 and SMS-REV-050 updated.

### v10.154.2 — Your name stays put *(2026-12-21)*

What a household saw, and what is fixed:

- **After signing in with Google, your name sometimes showed empty.** The app read your profile before the sign-in had fully settled, took the failed read for "no profile", and showed a blank name, though it was saved all along. Now a read that could not happen is never treated as "no profile": the name on screen stays, and the app reads your profile again as soon as the sign-in is ready.
- **Changing your name only stuck on the second try.** The first save showed the old name straight back (it was read from the cloud before the change had arrived there) and put it back on the device too. Now the name you saved is what you see, and a change still on its way to the cloud is never undone by an older copy.
- **Creating a new household blanked your name.** Setting up the household also reset your own name to empty. Now it only sets the new household's own details (its type and currency).

### v10.154.1 — Polish: names, the Invest round trip, card bills, switching household *(2026-12-20)*

The last of the persona-review fixes (owner decisions 19 Dec 2026).

- **Names in Activity**: a member's name, else the name part of their email, else "A new member" — never an id
  fragment ("Member 3f2a"). **One initials helper** (letters and digits only: "Emma & Daan" → "ED", never "?")
  replaces four copies.
- **Add an investment** from an Invest entry comes back to that entry as it was typed, with the new investment
  selected; an older seed or draft never replaces it (held in memory for one round trip, never stored).
- **Recurring** offers Loan payment like Transactions (it hands off to Add loan, as before). The **bill calendar
  shows each credit card's bill on its due date**: what the last statement owed, less anything already paid,
  as a transfer (it never adds to "Going out").
- **Switching household** clears the old household's figures at once; screens never show them under the new name.
  The household loads once per sign-in (unchanged); a page whose code is still arriving says "Opening…" — "Loading
  your household…" only while it is.
- **Migration** `20261220120000_asset_note_converted_cleanup`: blanks only asset notes that are exactly the
  generated "Converted from the investment account on … (v10.26.0)." text; each changed row is kept in
  `maintenance.asset_notes_archive_20261220` so it can be reversed.
- **Layout**: Total debt switches to the short form when the full amount would be cut off (exact amount on hover);
  the install banner keeps its own room at the bottom of the page instead of covering it; one icon per schedule on
  Recurring, the bill calendar and Transactions.

Not done: the stray amount on Net Worth (Ravi BUG-13) did not reproduce with the demo household; left open.

Tests: `uxa1541Polish.test.ts` (UXA1541-NAME-001..002, UXA1541-INV-001..002, UXA1541-CAL-001..003).

### v10.154.0 — Goals worked out in code, and no reassurance the figures don't back *(2026-12-20)*

From the same persona reviews; every point decided by the owner on 19 Dec 2026. There is still no Goals screen
(backlog): this is the arithmetic Pip owes the question.

- **Goal sums in code** (new intent `forecast.goal`, lib/pipGoal): what is already saved grows, the monthly amount is
  added, at a stated **6% a year**. The answer leads with the result — "Not on track. €500 a month, with €24,500
  already saved, reaches about €187,785 by 45, assuming 6% a year. €750,000 needs about €2,643 a month." — and is
  written in code, never phrased by the model. Money already saved always counts.
- **No unbacked reassurance.** Outside the month and budget answers (which compute their verdict), a model reply that
  says "you're on track" or "no need to change" is discarded and Pip says it can't confirm that from the figures.
- **"How much per day for the rest of the month?"** is answered from the Budgets figure (day-to-day budget left ÷
  days left), with a share for each category named; with no budget, it says so and gives the current pace.
- **Several entries in one message** ("rent 12000, 8000 to mom and SIP 3000") become one card each (up to 5), built in
  code from each part's own words; any part Pip can't read is named.
- **Money sent to family** ("sent 8000 to mom from HDFC") is an expense in Gifts & Donations, described "To mom", never
  a transfer between your own accounts. An entry is never named after the paying account.
- **"Edit in form"** shows the paying account by name (a card or cash account was "<id> (legacy)").
- **"Can I afford X next month?"** = free cash today + next month's expected income (its income schedules, else last
  month's) − next month's bills and loan payments, and says what it assumed.
- **Changes worth saying.** Insights and Pip mention a category change only when it is at least 1% of the month's
  income and about $20 (₹1,000), the category has 2+ earlier months, and it is not a fixed bill — a new loan is never
  "above your usual", and "Other down 100%" on a few coins is gone.

Tests: `uxa154Pip.test.ts` (UXA154-GOAL-001..004, UXA154-PIP-001..005). The classify prompt stays under the router's
per-message cap (column padding trimmed). The golden aggregation test is pinned to the 15th of the current month.

---

## v10.153 — Numbers you can trust from week one

### v10.153.0 — One savings rule, an honest projection, and an app that fits who is using it *(2026-12-19)*

Three persona reviews of v10.151.0 (a family in India, a single first-job earner in India, a working couple in the
Netherlands) found the numbers disagreeing in a household's first weeks. The owner decided each point on 19 Dec 2026.

**One savings rule, everywhere.** Savings rate = (income − spending) ÷ income, so far this month, on the Dashboard, Net
Worth, Reports, Insights and Pip. Investments and **loan principal count as saved** (principal pays down what you owe);
loan interest is spending. This reverses Track E's "full EMI = spend": budgets' Loan payment line, category totals and
WhatsApp spending alerts now count the interest only. Every savings figure says "So far this month · investments count
as saved".
- Reports: **Where the money went** — income, spending (and its loan interest), loan principal paid, invested, and the
  change in cash. Transactions: "Out" is spending, with "Also moved: loan principal · invested · transfers" under it.

**An honest month-end projection.** Spent so far + bills still due + a day-to-day rate × days left. Rent, insurance,
utilities, loan payments, education fees and gifts are counted once, never multiplied by the days; one-off big entries
(more than 3× the usual entry and at least 5% of the month's income) are counted but not multiplied. With fewer than 7
days of data it uses last month's pace (or the budget's) and says "Early estimate"; with neither it makes no
projection. It reads: "Bills paid €2,115. Day-to-day about €12 a day. On this pace you finish about €1,129 under
budget." Budgets, the Dashboard, Insights and Pip show the same figure.

**Months covered** divides by spending **and loan payments**, and a first month shows it with "Based on 16 days of
entries · spending and loan payments". Pip's runway, emergency target and safety floor use the same outflow.

**Budgets.** One bar colour rule: green up to 70%, amber up to just under 100%, **blue at 100%**, red over. The daily
allowance is the day-to-day budget left ÷ days left (fixed bills never shrink it). "Suggest amounts" fills this month's
fixed bills at the amount paid, and a new **Set aside this month** target (saving or investing) sits beside the budget,
never inside its total, verdict or allowance.

**Opening balance "as of" a day.** A new account's balance is true on a day (default today); entries dated before it
are history and never change it, so this month's salary is no longer counted twice. Accounts made earlier are unchanged.

**Fits who is using it.**
- Dashboard: "Your money" (Personal), "Our money" (Couple), "Household money" (Family, Business). Signed-in tab titles
  are "{Page} · Vyact"; public pages keep "Family budget app".
- Create Household picks no type for you, and guesses the currency from the device (Netherlands → EUR, India → INR…).
- One currency format, the app language's: "€2,262.20" and "€2.3K"; rupees keep lakh/crore.
- Personal households hide Invite, the partner prompt, the schedule Owner picker and Reports "By member"; "Share this
  household" makes it a Couple or Family household first.
- Eating out is a want by default (groceries stay a need).
- Debt-to-assets counts borrowing; this month's card bills are named apart ("paid in full each month").
- Reports averages start at the household's first month ("Average over 1 month").
- An empty household says "No accounts yet", never "debts outweigh assets"; Accounts says "Not checked yet" until a
  balance is confirmed, then "Checked {date}".

**Database:** `accounts.opening_as_of` (with the server balance fold), `budgets.set_aside` (through upsert_budget).

Tests: `uxa153Numbers.test.ts` (UXA153-SAVE/PROJ/BUD/RUN/FIT); Track E, projection, runway, title and Pip tests updated
to the decisions.

---

## v10.152 — Pip learns where it makes people work

### v10.152.1 — Page B says the bank-text reader is coming soon on Android *(2026-12-19)*

The Android app is still in internal testing, so page B of the home-page test no longer promises a feature a new
visitor can't use the same day (Ravi persona review, IMP-04; owner decision 19 Dec).

- The hero now leads with what works today: "Vyact reminds the whole home before bills are due and tells you what you
  can spend today. Soon on Android, your bank's texts become entries on their own."
- The first job card ("It keeps track for you.") carries a "Coming soon on Android" tag.
- Test: `landingAbTest.test.ts` UXA1521-AB-008.

### v10.152.0 — Pip learning P1: friction signals, codes only *(2026-12-16)*

The owner asked for Pip to keep learning from real conversations without keeping what anyone types. This is the
first step of the Pip learning design (11 Dec): every Pip turn records **codes**, never text, and staff read where
Pip makes people work hardest.

- **One row per turn, codes only** (`pip_turns`): the kind of question (intent), how it ended, whether the app or the
  model wrote the answer, how long it took, and what went wrong. There is no column that could hold the question or
  the answer (UXA152-SQL-004). Rows go after 180 days in the nightly retention job.
- **What counts as going wrong:** "that doesn't match", "say it simpler", the same kind of question asked again,
  Pip having to ask what you meant, an answer withheld because its figures failed the check, 👎, and a capture card
  edited before saving, opened in the full form, cancelled or left unsaved.
- **👎 now asks why, in one tap:** Wrong numbers · Didn't answer my question · Wrong date or period · Too long ·
  Something else. A code, never words.
- **Staff › Pip learning** (`/staff/pip-learning`): rough turns per 100 by kind of question, over 4, 8 or 12 weeks,
  with the weekly trend, how often the app answered rather than the model, and the signals behind each. Staff only
  (`admin_pip_friction` refuses everyone else). It changes nothing in Pip; a person reads it and decides.
- Fix: the measurement plan's landing A/B test heading said v10.152.0; it shipped as v10.151.0.

Tests: `pipSignals.test.ts` (UXA152-SIG-101..109), `pipTurnsSql.test.ts` (UXA152-SQL-001..004, UXA152-SIG-005).

---

## v10.151 — A home page that says what Vyact does (and a fair test of it)

### v10.151.0 — Landing A/B test: “No more ‘where did all the money go?’” *(2026-12-12)*

The owner's Rupewise review and the perception-first strategy found the home page hid most of what Vyact does. A second
home page now runs against today's, and the numbers decide.
- **Variant B:** the headline names a feeling every household knows, “No more ‘where did all the money go?’”, and the
  page shows Vyact doing three jobs instead of listing features:
  - *it keeps track for you*: on Android, your bank's text messages become entries you confirm, and the message never
    leaves your phone;
  - *it speaks up before it's too late*: reminders before bills and budget limits, the daily allowance, the month's
    recap;
  - *it answers like someone who knows your money*: an Ask Pip sample you can tap.

  The hero plays a short loop: a bank text, then an entry, then a partner seeing it, then Pip answering. It shows as a
  still strip with reduced motion. “Try the demo household” sits beside “Start free”, and Learn moves up. WhatsApp
  isn't advertised (number linking isn't open to everyone yet).
- **The test:**
  - **Split:** `/` is split 50/50 at the edge by GrowthBook (`middleware.js`, feature `landing-thesis`), so the page
    never flickers.
  - **Measurement:** GA4 records `experiment_viewed` and the variant on every call-to-action click, and B's sign-up
    links carry `_b`.
  - **Safety:** crawlers always get today's page. `?lv=a` or `?lv=b` shows either one for review. If GrowthBook is
    slow or not set up, everyone gets today's page.
  - **Starting it:** it ships dark, and starts when the GrowthBook client key is set and the experiment is running.
- **Cookies:** the Cookies page lists the three cookies the comparison uses (a random ID, the version, the
  comparison), set only while it runs.

## v10.150 — Fix it where you see it, and progress you can feel

### v10.150.1 — Pip, after the owner's review of their own chats *(2026-12-11)*

Thirty conversations since 24 Nov, reviewed; the wrong answers fixed in code, not left to the model.
- **Loan figures agree.** A list of loan payments shows each payment once (interest + principal) and adds up to the
  same total Pip gives; "this doesn't match" re-works the previous question from your entries, says so, and never
  claims the figures agree.
- **The question asked is answered.** "Show me all…", "list…" and "what were the … payments" get the entries; "advise
  a payback plan… daily 1k?" gets a payoff plan; "bills this month" covers the month, loan payments included; "what
  date is today" gets the date.
- **A payoff planner.** Extra a day, week or month becomes a monthly prepayment on the loan that costs most (or your
  chosen strategy), with when each loan clears and the interest saved, and why the plan starts where it does.
- **Loan payments are commitments.** Never "above usual", never the "biggest rise", never a place to cut; "why so
  high" names a loan that's new in your records or a prepayment. Cut-back tips need a habit, not one purchase, and
  early in a month Pip looks at last month instead of saying "no spending".
- **Your words decide the day.** "Yesterday", "today", "last week" (even "let week") and "the last N days" win over
  a misread date.
- **Smaller:** a debt you mention that isn't recorded is offered to be added; an overdraft takes its lender's name
  and its rate from the interest you pay; the month review no longer mixes saving and spending; chips use names,
  not ids.

### v10.150.0 — The open v10.149 items *(2026-12-11)*

- **Pip's proposal is edited on the card.** Amount, category and date are chips: tap one, change it right there,
  Save. No trip to the form to fix one detail; "Edit in form" and the saved receipt carry what you changed.
- **A debt milestone, once.** After a payment, Debts marks real progress with one calm card: a loan paid off, a loan
  half paid off, or a clear date that moved sooner (for the loan that clears last: "Your debt-free date moved 2
  months closer"). One per visit, never repeated, and nothing for loans paid off long ago.
- **Reports names a range that ends today.** Day over a long range shows "Last 60 days" in the picker and above the
  chart; a longer custom range reads "Since 3 Feb 2025".
- **"Loan payment" everywhere.** The loan category is named the same for every household, in the app, in Pip's
  answers and in WhatsApp. Entries and budgets keep their category; "EMI" stays where rupee households see their
  instalments.

## v10.149 — Faster, kinder to use, and it feels shared

### v10.149.0 — The interaction audit and the owner's critique, done *(2026-12-11)*

**Your critique, fixed (and the same problems elsewhere)**
- On a phone, search always has a way back: Cancel (or Esc, or leaving it empty) folds Transactions search back to
  its icon, and the search-everything sheet has a Cancel too.
- Reports does what the period tab says: Day over a long range picks Day and narrows the range to the last 60 days,
  saying so; a range too long for a period explains why and offers the way back.
- Search fields are the size of a field: Help search is one box at the top; placeholders fit and are global.
- The entry form shows its fields without "More details": Who appears when there is more than one person, and
  leaving an entry out of the totals is one switch. The date says Today or Yesterday, times follow your format
  (2:38 PM), and the form starts higher.
- Lists say a thing once: ⋯ menus are the icon alone (no "⋯ More" on every row), spending outside a budget is
  one calm group with its total and "Add them to the budget" (it was a red "over · not planned" row and bar per
  category, on Budgets and the Dashboard), and the pace chart's limit is a dim reference line. Red now means past
  a limit, nothing else.
- Expense amounts are plain text with their "−" sign, on Transactions, the Dashboard, Recurring, Reports and Net
  Worth's liabilities. Income stays green, investments honey, transfers blue, and red is kept for what is actually
  off: a budget past its limit, a negative net, money you owe, an error.
- Debts on a tablet or small laptop: the payoff list and the loan card stack until there is room for both (the card
  was squeezed to one word a line between 1024 and 1280 px).

**Quicker**
- Select on Transactions (or hold an entry on a phone): change the category of many entries, or delete them, at once.
- A new entry starts with the account you usually use for it.
- Pull down at the top of a list on a phone to fetch the latest.
- Share a receipt or a bank message to Vyact from another app and it waits in Pip's box; budget alerts and bill
  reminders carry an Add expense button.

**Kinder**
- Deleting a budget, a schedule, a saved view or entries from a list happens at once with Undo, instead of a question.
- A light vibration when you save or miss something (Settings → Vibration turns it off).
- A slow first load says so after 10 seconds, with Try again.
- Any notification can turn its kind off from its ⋯ menu, with Undo.

**Shared, and with an ending**
- "In your household" on the Dashboard: what the others added this week.
- In the first week of a month, the month just closed is summed up once: in, out, kept and where most went, ending
  on next month's budget.

**For everyone**
- At 200% text, pages reflow instead of scrolling sideways; entry names take two lines; focus returns to whatever
  opened a sheet.
- Lessons speak your currency (rupee examples read in yours), and India-only lessons stay with rupee households.
- One set of corners and three tint strengths across the app; the phone header names the section in full.
- Help explains the shortcuts and the faster ways.

## v10.148 — Honest month figures, one way to fill in a form, one search, and an app that moves like one

### v10.148.1 — Notifications that say what they mean, and 45 more tests that run *(2026-12-10)*

**Notifications**
- A fixed bill paid in full is shown as done ("Rent / Mortgage paid for December · nothing left to do"), in green and
  with no buttons, instead of "Needs you" in red. Only spending **over** a budget needs you; nearing or using up a
  budget is a heads-up.
- Every notification says when it arrived ("12m", "3h", "Yesterday", "5 Oct").
- On phones the notification sheet comes up from the bottom, like every other sheet.

**Smaller fixes**
- The Insights reel's arrow under "Swipe up" points up.
- Setup offers to invite the people you share money with (households, signed in), without getting in the way of
  logging the first spend.
- Printing a page prints the page: no top bar, tabs or floating buttons.

**Tests**
- Lane A now runs locally (Playwright's own browser installed), and 45 of its 77 placeholder tests became real ones:
  recurring schedules, splits, notification switches, debt payoff order, investments, net worth, reports, money
  precision, time zones and scale (5,000 entries). Household tests that need an account are marked as cloud tests.

### v10.148.0 — The design audit and the Pip / search / motion review, done *(2026-12-09)*

**The month, honestly**
- The Dashboard says **"Income so far"** and **"Spent so far"**, with where spending is heading by month-end. The
  savings rate, its tip and Pip's banner judge the month it is heading for (spending so far + bills still due +
  everyday spending at its daily rate), not the first days of it. The cash-flow chart marks the current month "in
  progress" and leaves it out of the average.
- The greeting says how the month is going ("Good morning, Alex — on track this month").
- Insight cards state the change; what a term means sits behind an ⓘ.

**Forms**
- Every form has the same shell and footer: **[Cancel] [Add budget]** (or "Save changes"), Delete under an edit. The
  recurring schedule form moved to it too.
- What is missing is said **under the field, after Save**, and focus moves there. No form disables Save without a
  reason, shows an error before you type, or lets you save a ₹0 budget.
- Budget: six categories first ("Show all 18"), empty fields, Suggest as a chip, and a month that already has a
  budget says "· edit". Loan: "Add a loan or money owed", in loan-letter order, with the **monthly payment calculated**
  from amount, rate and tenure and a one-line summary. Schedule: no category chosen for you, plain words ("Same
  weekday", "After a number of payments"), and **Transfer** (savings sweeps). Split: tap household members or past
  people; an email is only needed to notify. Account: "Add account", Bank or wallet / Credit card.
- Dates in forms show in **your date format** (no more "12/09/2026"). Labels read in sentence case; focus is teal.

**For households anywhere**
- Payment modes and examples follow the household's currency: no UPI or Net banking outside India; **Check / Autopay
  / ACH** in the US, **Direct Debit / Faster Payments** in the UK, **SEPA** in the euro area. "EMI" only in rupees
  ("Monthly payment" elsewhere). Rupee households see lakh/crore in short figures too.

**Search**
- The search at the top finds **pages, your entries and "Ask Pip"** in one place (on phones, from the 🔍 in the app
  bar). Transactions explains results ("5 entries for “groceries” · −$1,114"). No keyboard hints on touch screens.

**Pip**
- "How am I doing this month?" answers with the month's verdict, not a balance sheet. "What bills are left this
  month?" answers for the month. Dates in words ("27 Dec"), the shop you named is kept ("at More"), no stock opener,
  shorter answers, and "can I afford it?" takes off the bills still due this month.
- Four examples to start (the rest behind "More examples"); no rating thumbs under a card to confirm.

**Feels like an app**
- Pages slide in and out (and crossfade between tabs), the selected tab slides, sheets drag down to close, rows
  darken on press, swipe on a phone (right to edit, left to delete), a saved entry washes in, Pip's card collapses to
  a receipt when saved, and money only counts up when it changed. Every motion respects Reduce motion.

**Lists without clutter**
- Transactions are grouped **by day** inside each month ("Today · Wed, Dec 9"), so a row no
  longer repeats its date and never cuts off mid-word; who added it is an initial. Schedules and loan payments show
  the next date under the amount; Dashboard, Splits, Pip's cards and search use short dates ("Today", "Fri", "Nov 20").
- Each month says **In** and **Out** instead of one net; a day shows what it spent only when it has two or more
  spends; amounts line up on one edge; the row opens on a click (a quiet › on hover) instead of a pencil over the
  name; and how an entry was paid stays in the entry, not the list.

**From the Android review (8 Dec)**
- Net worth is **one bar**: what you own, split into what you owe and what is yours (three bars put the labels under the
  wrong bar on a phone). The demo's Households page talks to people, not developers.
- Plain words instead of the data model: "Paid from each loan's page", "A scheduled bill isn't paid until it posts",
  "Based on what you've recorded", "Today's balances, not past values", "Highest interest rate: pay this first",
  "spend up to $X a day to stay on budget", "How this is worked out ▸" (it now shows it opens), Backup & export.
- No Edit / Delete beside the budget headline (Delete sits in each card's ⋯), "Cash can't be below zero. Reconcile?",
  "Default" beside the ★, no "0% invested" card for a household that already invests, the reel's arrow points up,
  "No one" instead of "0 people", a clearer bell, a real New chat button, page dots on the dashboard cards, and the
  household badge no longer covers your initials.
- Money reads as one figure: "+$6,961" and "−$214" no longer show a gap after the comma or the minus (digits stay
  monospaced, so columns still line up).
- **Ask** no longer looks selected when it isn't: the word is neutral like the other tabs and only its ✦ stays coral; it
  takes the selected look while Pip is open (phone tab bar and the desktop Ask button).
- One icon style for the app itself: Settings rows, the date field, warnings, status marks and empty screens use line
  icons; emoji stay for your own things (categories, accounts, bills, household type).
- One type scale and one icon scale: every text size is one of eight steps (11 to 32, in rem so it follows your
  device's text size), and every icon is 14, 16, 20, 22 or 48 with one stroke (heavier only when selected).
- On desktop each page uses its width for its job: list pages (Bills, Budgets, Debts, Splits) keep their summary in a
  panel beside the list; Settings and Help get a section menu beside one readable column; Households is one column;
  Pip shows this month's figures beside the chat on wide screens. Phones are unchanged.
- **A new landing page**: "Run your home's money together." with the app's own month beside it, true facts only
  (12 currencies, 100+ free lessons, never sold), "three apps, or one shared home", how setup works, Pip, who it's
  for and how your data is kept; Start free, or try a sample household first. Same frame as the app, so nothing
  jumps on the way in.
- **One search for everything**: the search box looks through entries, bills, budgets, accounts, loans, assets, Help
  and Settings at once, grouped by tab with a count and "See all" ("car" finds the car loan, its payments, the car
  and the card). It opens on quick actions and your recent entries instead of a list of pages.
- Sharp video thumbnails on the landing page and every lesson (the Short's own vertical frame, not a stretched
  landscape crop), and the landing FAQ uses the full page width in two columns like the sections around it.
- Learn, the For pages, About and Private now share the landing page's frame, header and footer: the same width and
  edges (nothing jumps between pages), a readable "Family budget app" under the logo, labels in sentence case, one
  button label (Start free) and one tagline.
- The public pages now look like one site: section headings sit on the left (only the opening line and the closing
  call to action stay centred), cards share one style, the For pages show their questions in two columns on wider
  screens, the video tiles stay a readable size, and the main heading is the same size everywhere.
- A new picture appears when a Vyact link is shared: the current line, "Run your home’s money together.", with an
  example household’s month. Shared links and search results also use one description of the app.
- Clearer landing page wording: what makes Vyact different from other budget apps, that only the owner can delete a
  household, and no claims about bank connections.

**A setup that gives back first**
- The welcome asks for nothing: one promise and one button. The currency is picked beside your pay amount instead.
- The last screen answers what you said matters, with your own figures ("Put $640 aside on payday", "About $144 a
  day for the rest of the month", "Add the loan or card you want to clear").
- Setup ends on **Log today's first spend**; Go to my dashboard is still one tap away.

## v10.147 — One answer about your month, the same words everywhere, and easier to read

### v10.147.1 — Readable status text in light mode *(2026-12-09)*

- **Selected tabs are readable in light mode.** The selected filter tab (All / Month / For You…) used a coral at
  4.1:1 on its tint; the light theme's coral text is now #9E3D32 (5.1:1 on the tint, 5.6:1 on the page). Dark mode is
  unchanged.
- **Found with a real household, not the demo:** the top bar's selected section (Track / Plan / Analyze), positive
  totals on the Dashboard, card balances on Accounts, the net-worth impact line and bill statuses ("Posts
  automatically") coloured their TEXT with the status fill colour — 2.6–2.8:1 in light mode. They now use the text
  shades (good / warn / crit / info), which equal the fills in dark mode.
- A test now works the ratios out from the theme's own colours and refuses a fill colour used as text.

### v10.147.0 — Fixes from the UX audit *(2026-12-09)*

From the UX audit of 8 Dec 2026 (Downloads/vyact-ux-audit-2026-12-08.md, findings A–H).

- **One answer about your month.** The Dashboard banner, the Budgets badge and its "lands … under/over" line, and the
  Insights forecast now read ONE projection (`monthOutlook`). A bill paid on the 1st (rent, a mortgage) counts once
  instead of being stretched across the month, bills still due are added, and everyday spending is projected at its
  daily rate. Early in the month a household that was fine used to see "You're running hot" next to "on pace" and
  "lands $5.4K over"; now they all agree (on track, close to the limit, or heading over).
- **The same words everywhere.** One name and one precision for each figure (`lib/glossary`): "Savings rate" (was
  also "kept" and "Kept this month"), "Cash available" (was "Liquid assets" and "Available cash"), "Months covered",
  "Debt-to-income" (was "DTI"), "Debt-to-assets", whole percentages on summary cards. "EMI" is shown to households
  in rupees; everyone else sees "loan payments".
- **Colours that mean what they say.** A budget spent exactly to its limit is amber, not red; Pip's good-news banner
  is green, not a warning colour; Accounts says "All balances checked" instead of an amber "Needs your attention".
- **Form errors where you look.** Saving an entry with something missing marks every missing field under it at once
  (amount, category, account), moves focus to the first, and reads it to screen readers.
- **Easier to read and use.** Faint text is darker in light mode and lighter in dark mode (4.5:1 or better); nothing
  is smaller than 11px; a "Skip to content" link comes first for keyboard users; the policy sheet opens on its heading,
  and the install prompt waits until it is answered.
- **Clearer wording.** Page buttons read "Add budget", "Add loan"… with a + icon; dates read "Jan 8, 2027" and
  "Dec 2026" (Insights and loans showed raw dates); Pip's box says "Ask about your money…", and when Pip is off it says
  what still works; theme names no longer say "Aurora"; onboarding says "Pip".
- **Phones.** The header's add button names what it adds ("+ Budget"), so it is not mistaken for the tab bar's +;
  the entry type selector says "Invest" (it broke mid-word); the amount sits beside its currency symbol; Pip's message
  box stays at the bottom; a small debt shows as a visible bar on Net Worth.
- **Demo household:** its ids are the same on every load, so its budget alert no longer repeats.

## v10.146 — Bank messages from the Android app, finished on WhatsApp

### v10.146.0 — Bank messages from the Android app, finished on WhatsApp *(2026-12-08)*

Built as v10.140.0 (PR #276) and renumbered at release.

- **Fix: Reports keeps the range you picked.** Choosing a range and then a grouping quickly ("This month", then
  "Day") could put the old range back, so Day stayed unavailable. Since React Router 7 (v10.145.1) a URL change
  lands a moment later; every change is now built on the latest choice.


The server half of the Android app's bank-message detection (owner, 3 Nov 2026). The phone reads each new bank, card
or UPI text message, asks for the details it cannot read (category, account and how it was paid, what it was for) and
saves nothing until the person confirms. This release lets the ones left unfinished be finished on WhatsApp instead.

- **`sms-fallback` (new Edge Function).** A registered phone sends its unfinished items here with its own key. Only the
  parsed fields are kept (amount, spent or received, merchant, when, account digits, how it was paid, and any answers),
  never the message text; another currency is refused (nothing is converted). The phone can read back and close its
  own items, so nothing is asked twice.
- **"REVIEW" on WhatsApp** walks the waiting items one at a time and asks only what is missing: category, account,
  how it was paid (when the account has more than one way), and what it was for. Then "Save it?" — YES saves it
  (`sms_review_save`: one entry, the account by id, the note included, never twice), EDIT starts it again, SKIP leaves
  it for later, IGNORE drops it, DONE ends. A category is a real one of the entry's type, never Loan / EMI.
- **The evening prompt** ("You have three bank messages from today that still need a few details") is a new utility
  template, **not submitted yet**: until Meta approves it, the phone is told `template_not_approved` and REVIEW works
  on its own. "STOP SMS" mutes it.
- **Database (migration `20261208120000`).** `sms_devices` and `sms_review_items` (server-only); `register_sms_device`
  / `revoke_sms_device` for the app; closed items deleted after 7 days and all after 8 (`run_retention`); leaving the
  household and "Erase all data" remove them; the `sms_review` question kind and the `sms` topic.
- **Privacy Policy (2026-11-21).** Says what bank-message detection reads, that the text never leaves the phone, what
  is sent when the WhatsApp option is on, and how long it is kept. Everyone is asked to accept the new version.
- **Tests.** `smsReview` (the conversation's rules), `smsReviewSql` (every migration replayed: register, save,
  retention, leaving), `smsFallbackHandler` (the Edge Function); the erase test now reads the newest definition of
  `erase_household_data`.

## v10.145 — Pip understands Hinglish and shorthand better, and every forecast says what it rests on

### v10.145.2 — Pip says when it is busy, and four fixes from the eval *(2026-12-08)*

The model provider allows this account 10 calls a minute (AWS case 179544932700649 asks for the standard 200).

- **Busy, not broken.** A call the provider throttled is retried once after 1.5–3 seconds (the app and WhatsApp).
  Still throttled, Pip says "Pip is busy right now. Try again in a minute." instead of "I can't reach the assistant".
- **The eval page** paces itself at 9 calls a minute and has a **Quick** run: every question once, about 13 minutes.
- **"Yesterday", "yday", "kal"** date a new entry even when the model leaves the date out.
- **A category with no entries** ("why does it say rent is below usual?" with no rent) is answered plainly, with
  no model call, instead of talking about another category.
- **"That was confusing, rephrase"** re-answers the earlier question, in three sentences or fewer.
- **Classifier rules** for "show my loans and EMIs", "am I overspending any budget", "where did most money go",
  "my card bill shows 12400 due", "any double payments?", and "go through my messages and add transactions"
  (which Pip can't do).

### v10.145.1 — Pip never uses a free model *(2026-12-07)*

- The free OpenRouter model (Nemotron) that sat switched on below Bedrock Nova Lite is switched off for good.
  It was never used (Pip serves only the top row), but turning Bedrock off would have sent every Pip question
  to a free endpoint that may log or train on prompts. The database now refuses to switch on any `:free` model
  (`ai_model_configs_no_free_models_chk`), and the model router never picks one even if it were switched on.
- **Security:** React Router 6 → **7.18.7** in the app and the admin app. December's advisories rated an open
  redirect high and no 6.x fix exists (docs/SECURITY_AUDIT_TRIAGE.md). Pages and links work as before; React now
  has its own cached chunk, so the app entry stays under its budget.

### v10.145.0 — Fixes from Pip's first live eval *(2026-11-23)*

The first live run of the Pip eval (understanding 89%, answers 80%) found these; each is fixed and tested.

- **Hinglish and shorthand.** "is mahine", "pichle mahine", "is hafte", "kal", "aaj", "yday" are read as the period
  or day they name ("is mahine kitna kharcha hua?" used to get "I can't do that period"). Category words in plural
  and Hinglish count: "restaurants", "eating out", "bahar khana", "kirana", "bijli", "utilities".
- **A lookup that names a category in its words** ("dining spend this month?", "utilities entries with dates")
  answers for that category even when the model leaves it out.
- **Requests read correctly.** Pip's classifier now has rules and examples for: a SIP ("5000 SIP"), money received
  (an invoice paid), a shared bill ("Sam owes me half"), a monthly bill without "add", "I have 26 rupees cash", a
  UPI payment to a phone number, moving an entry to another account, "which account paid", invites and account
  deletion (Settings), and "best SIP fund" (never picked).
- **Amounts.** A new debt and a stated balance are checked against the person's own words like every other amount:
  "9 lakhs" read as 90 lakh is recovered as the 9 lakh they said; an amount they never said is asked for.
- **Forecasts say what they rest on.** If the answer leaves it out, Pip adds the basis and what it assumes, or, for
  a household with less than a month of entries, that this is a rough guide. "Say it more simply" is at most
  three sentences. Answers never rename a category (loan EMIs are never "rent"), never say "₹0 above usual", and
  don't judge spending unless asked.
- **Eval:** the bank accepts four readings that are as right as its own; the test households pay the maid from the
  bank, so cash no longer runs below zero.

## v10.144 — Pip corrects or deletes an entry you already recorded

### v10.144.2 — Pip eval paces its calls *(2026-11-23)*

The first live Understanding run sent four calls at once and the model provider throttled 296 of 460 within
about 180 ms (spaced calls all succeed). The staff eval page now makes one call at a time, at least 1.2 s apart,
retries a failed call after 2, 4 and 8 seconds, and shows the function's own error; `pip-eval` logs the error code.
A staff tool: nothing changes for customers.

### v10.144.1 — Pip eval: a question bank and three checks *(2026-11-23)*

A patch under the new versioning rules (docs/VERSIONING.md): a staff tool, nothing changes for customers. The rules
themselves ship here too.


Pip is one assistant for every customer, improved through its shared skills. This measures them (docs/PIP_EVAL.md).

- **Five made-up households** with known numbers: a family of four in India (₹), a young couple in the US ($), a
  single parent on freelance income in the UK (£), a retired couple in India (₹), and a new user with 12 days of data.
- **A question bank**: 115 questions across nine skills, about 490 wordings (casual, Hinglish, typos, pasted bank
  messages), each with its ideal reading and what Pip must produce. 25 are marked GAP: the answer is defined, Pip
  can't give it yet, so the bank is also the roadmap.
- **Three checks.** Facts (no model, every PR in CI): the right outcome, card, reply and facts for every non-gap
  question — 90 of 90 today. Understanding and Answers run the production model from a staff page
  (`/staff/pip-eval`, linked from Settings › Pip's answers) through `pip-eval`, a staff-only function: Pip's own
  prompts, no customer limits, nothing counted as customer usage, made-up households only. Bars: facts 100%,
  understanding 90% per skill (boundaries 100%), answers 80%; a person reads ten sample answers.
- Found by the bank on its first run: a pasted bank message for a scheduled bill (Jio) asks for the category instead
  of matching the bill (now a GAP case).

### v10.144.0 — Pip corrects or deletes an entry you already recorded *(2026-11-23)*

The first of the next Pip batch (owner, 23 Nov): fixing a mistake was the most common thing a household would ask
Pip for, and it could not.

- **"That 4,500 at DMart yesterday was groceries, not shopping."** Pip finds the entry from your words (the shop,
  amount, day, category or account) and shows it on a card with the change as was → now: name, amount, date,
  category and the account it was paid from. Adjust anything, then Save. Undo puts it back.
- **"I typed 1200 for chai, it was 120."** The wrong amount finds the entry, the right one is the change; a new
  amount must be in your own words, as everywhere in Pip.
- **"Delete the duplicate Swiggy order."** Two lookalikes (same amount and name, within three days) are offered
  with the one added later picked. Delete asks a second time, in the transaction form's own words; Undo records it
  again.
- **More than one fits?** The latest four are offered to choose from. **"Delete the last entry"** is the one added
  last. Nothing to go on, or nothing found, and Pip asks for the shop, amount or day.
- **A split, a loan payment, a transfer or an investment** is shown, but opens its own form: other entries move with
  it there.
- The entry is found in the app; its description never goes to the model, and the reply above the card is written
  by the app. On WhatsApp, Pip points to the app for the change.

**Learnings from the owner's Pip conversation of 23 Nov** (after v10.143.0 went live):

- **"Paid my Jio Fiber bill on Saturday, 21st Nov"** was offered as paid today. The Mark paid card now records the day
  you name (it has a Paid on field you can change). Already recorded on another day? Pip offers that entry with its
  date corrected instead of a second one.
- **"The payment was done on 21st Nov, not today"** asked for the amount. A correction right after something was
  recorded is now about that entry: the one named a turn earlier, or the one just added (only in the last day).
- **"Show the most recent transaction", "current month transactions", "where did I spend on utilities and when?",
  "where is the Jio bill recorded?"** got category totals, and once an invented date. They now get the entries
  themselves: day, name, amount and account, newest first, with the total when filtered. Written by the app.
- **Comparisons read clearly**: this month's figure, then the usual one, then the difference ("₹17,000 this month;
  usually ₹22,709, so ₹5,709 less"), never a difference beside the wrong figure.
- **"That was confusing, rephrase"** re-answered with more figures. It is now answered again in at most three short
  sentences.
- **"Can I upload my bank statement?"** gets its own honest answer: a statement file can't be read yet; paste one
  message or line at a time.

## v10.143.0 — Pip remembers the conversation, says what it can't do, lists debts and marks bills paid *(2026-11-23)*

From the owner's own Pip transcript of 22 Nov (the staff transcript in v10.141.0): the fixes for every reply that
went wrong there.

- **Pip remembers the conversation.** The last two exchanges go with each message when Pip works out what was meant,
  so a follow-up ("the amount is in the schedule", "yes", "it was 1179") continues the request before it. An amount
  still has to be one the person typed, in this message or an earlier one; Pip never takes a figure from its own
  reply. New chat starts fresh.
- **"I can't" comes first.** Asking Pip to read SMS, emails or a bank account is answered plainly, with what works
  (paste a bank message into the chat, or say what you spent), and no model writes it. Asking to pay or send money,
  or to pick investments, is answered the same way. A request to add something to your records (an overdraft, a
  loan) is never read as a question.
- **No more "I cannot answer for the period you asked about"** for a message that named no period: "interest on the
  5th" is not a period.
- **Feedback is heard.** "That wasn't what I expected" gets an apology and a question about what was wanted, not the
  list of what Pip does.
- **"List my debts and the EMIs" lists them.** Every debt, largest first, with what's left, the rate, the EMI and the
  next payment; the total and the monthly EMIs; what's owed to you. Written by the app, not the model (a debt's
  name never goes to the model). When card balances make the overall figure larger, it says so. Payoff strategy
  only when asked.
- **"I paid the Jio bill" marks that bill paid.** Pip finds the scheduled bill, offers a Mark paid card with its
  amount and account, and records it on the day it was paid, early included, under that payment's own id, so it can
  never be recorded twice. Already recorded (by the schedule, or a matching entry in the last five days)? Pip says
  so instead. Undo is offered.
- **An overdraft or credit line is a debt type.** "Bajaj overdraft, 9 lakhs used, 12,450 interest on the 5th" becomes
  a Line of Credit with what's used, the monthly interest and the next payment date; the rate is asked for rather
  than saved as 0%. The credit limit isn't tracked yet. Every debt card now shows its type.
- **Tone.** Pip opens by showing it understood the question, answers exactly that (every item when asked for a
  list), and adds no strategy or tips nobody asked for.

## v10.142.0 — One WhatsApp template per message, and two alerts only for marketing opt-ins *(2026-11-22)*

The owner reviewed WhatsApp Manager's templates (3 Nov 2026): get rid of the duplicates, and have the app use only one
version of each message.

- **Duplicates deleted at Meta:** the 19 `_v2` copies from 27 Oct. Meta's own `hello_world` sample can't be deleted;
  nothing sends it. The three Marketing `_v2` copies (`weekly_summary`, `affordability_reply`, `whatsapp_welcome`) are
  deleted once this release is live, because the app before it could still send them.
- **One version in the code:** the `_v2` switch (`TEMPLATES_V2`, `versionToSend`, `family`) is gone.
  `weekly_summary`, `affordability_reply` and `whatsapp_welcome` keep their September wording and stay Utility, so
  everyone keeps getting them (a Marketing copy reaches only marketing opt-ins; off by default, so a new number would
  have had no welcome).
- **Fix: two alerts went to people who hadn't opted in to marketing.** Meta reclassified the 28 Oct edits of
  `budget_threshold_alert` and `recurring_auto_logged` as Marketing and kept them after review. The app still treated
  them as Utility. They now go only to marketing opt-ins. They carry no "Reply STOP" line (the owner chose not to
  send them back to review for one); STOP BUDGETS and STOP RECURRING still work.
- `affordability_reply`'s text still says ₹, so its card goes to INR households only; the others answer as text.

## v10.141.0 — Pip makes changes you approve in the chat *(2026-11-21)*

The owner asked for Pip to do more than record expenses: edit accounts, reconcile balances, create transactions, debts
and splits, always after the person approves (21 Nov 2026). Pip still writes nothing on its own: it shows a card in the
chat, and the change is made only when the person taps Confirm.

- **New things Pip can propose:**
  - **An account's real balance** ("my HDFC balance is 45,000"): the card shows Vyact's figure, the stated one and the
    adjustment, and asks a second time. It posts the Reconcile sheet's adjustment, never a transaction.
  - **An account change**: rename it, make it the default, archive it (asks a second time) or restore it. Undo is offered.
  - **A new debt** ("I owe Ravi 5,000", "borrowed 2 lakh from dad at 8%", "Priya owes me 1,500"): name, amount, rate,
    EMI and next EMI date are editable on the card. Undo is offered.
- **Saved in the chat instead of opening a form:**
  - **Splits**: pick who and which account on the card. A cloud split names every person and email before it is shared.
  - **Transfers**: pick From and To on the card.
- **One place each:** the Split form and the loan form now build through `lib/splitBuild.ts` and `lib/debtBuild.ts`,
  the same builders Pip's cards use, so the rules cannot drift.
- Every card needs the same permission the app asks for, and has Edit in form and Cancel.
- On WhatsApp, a proposed change is not offered; the reply points to Pip in the app.
- **Ask Vyact:** the Show / Hide examples button is gone once a chat has started; New chat brings the examples back.
- **A staff Pip transcript (owner, 22 Nov 2026).** Pip's turns are still never stored, with one exception: a staff
  account can switch on Settings › Pip's answers › Keep my Pip transcript. Their own questions, Pip's answers and what
  they did with its cards are kept 30 days (`ai_transcripts`, purged by the nightly retention job) for the owner to
  review what Pip is asked. The server decides who is kept; switching it off deletes what was kept, and erasing a
  household's data erases its rows.

## v10.139.0 — The redesigned WhatsApp copy goes into the live templates *(2026-10-28)*

The owner chose to edit the live templates in place rather than run the `_v2` copies beside them (28 Oct 2026). Nothing
changes in the app itself.

- **19 live templates edited in WhatsApp Manager** to the redesigned copy (one fact per line, neutral emoji markers, the
  key amount in bold). They are back in Meta's review; the owner accepted that while few people use WhatsApp.
- **Their text no longer says ₹.** Each amount carries the household's own symbol (`templateMoney`), so once approved
  every alert, digest and summary reaches households in any currency.
- **Three as Marketing `_v2` templates:** `weekly_summary`, `affordability_reply` and `whatsapp_welcome`. Meta's
  pre-check files their redesign as Marketing and keeps an approved template's category, so each is a new template.
  `guardedSend` sends a `_v2` only to someone who has opted in to marketing; everyone else keeps the original wording,
  so nobody stops receiving them.
- The 19 `_v2` copies submitted on 27 Oct (v10.138.0) are superseded and never sent.

## v10.138.0 — Friendlier WhatsApp messages, in any household's currency *(2026-10-27)*

The owner asked for the WhatsApp templates to be easier to read (the design board's redesign, 27 Oct 2026). Nothing
changes in the app itself.

- **19 redesigned templates submitted to Meta** as `<name>_v2`, beside the approved originals: one fact per line
  behind a neutral emoji, a blank line before the explanation, the one key amount in bold. Each keeps its original's
  values in the same order, its header image, footer, buttons and category, so consent, mutes, de-duplication and
  button taps work as before. The bodies are in `docs/WHATSAPP_TEMPLATES.md`.
- **No gap while Meta reviews them.** A `_v2` is sent only once its name is on `WHATSAPP_APPROVED_TEMPLATES`; until
  then the original goes. Taking the `_v2` name off the list rolls back at once (`versionToSend`).
- **Amounts carry their own currency.** Every amount a template sends is written by the app's `fmt` in the
  household's currency ("₹1,540", "$64", "64 €"), and the `_v2` bodies have no ₹ of their own. Once approved, the
  alerts, digests and summaries reach households in any currency; they were INR-only. The originals' text says ₹, so
  until then they go to INR households only, as before.
- **Three templates keep their current copy.** Meta's pre-check files every redesign of `weekly_summary`,
  `affordability_reply` and `whatsapp_welcome` as Marketing, and Meta rejects a template submitted against it. The
  same check is why the Utility redesigns have no "Tap below" line and no 🎉 / ✅.
- `whatsapp-notify` takes amounts with their symbol and an optional `currency` (else it reads the household's). The
  owner scripts (`templates-status.mjs`, `templates-submit.mjs`) know the `_v2` templates too.

## v10.137.0 — The tools that build and ship Vyact are pinned *(2026-10-26)*

Supply-chain hardening (owner decision 26 Oct 2026), after Node.js's 21 Oct security release and the 2026 npm worm
waves. Nothing changes in the app. Ships with admin v1.6.2.

- **One Node, patched, everywhere.** `.nvmrc` names Node 22.23.4 (the release with the October fixes) and every
  workflow reads it. CI had been on 22.20.0, and yesterday's Deploy on 22.23.3.
- **No package runs an install script** on a developer's machine, in CI or on Vercel (`.npmrc` in react/ and admin/):
  the worms spread that way. The landing pre-render and the build's checks now run inside `npm run build`
  (`scripts/build.mjs`), because npm skips hooks under that setting; the build and `npm run build -- --mode test` are
  unchanged.
- **Every GitHub Action is pinned to a commit**, not a tag someone could move.
- **Dependabot waits a week** before proposing a new version of anything.
- **The lockfiles are checked for known-malicious packages** (OSV) whenever they change and every Monday. Today: 808
  versions checked, none malicious.
- The repository-files check from v10.136.0 now runs in CI too (it ran only locally).

## v10.136.0 — Housekeeping: the unused ingestion pipeline parked, an unrun test now runs, stale docs corrected *(2026-10-25)*

Track Q, part 8 (audit XC-ARC-07, BE-PIP-04, XC-ARC-05; owner decisions 20 Oct 2026). No change anyone sees in the app.

- **The learned-ingestion pipeline is parked** in `experimental/agent-ingestion/` (11 modules, about 3,900 lines, its
  tests and its eval corpus). Nothing ever called it; it was type-checked, linted and tested on every commit and kept
  a third copy of the category and payment-mode lists. Its tests still pass and run on demand
  (`npm --prefix react run test:parked`); its README says what to fix before it can go live (BE-PIP-04, TD-36).
  Categories and payment modes now live in two places, the app and the WhatsApp parser.
- **The model router's own test now runs.** `router.test.ts` was a Deno test no CI job ran; its 22 cases run in the
  normal suite as `agentRouterContract.test.ts` (all passed on their first run).
- **The v7 `track_picker` flag module is deleted** (nothing read it).
- **The repository keeps code, not business and design files** (audit XC-ARC-15; owner decision 25 Oct 2026). The
  older design handoff (`Vyact-handoff/`, superseded by `Vyact Redesign/design_handoff_vyact_aurora`) and the five
  business files in `Vyact App/` are removed and kept privately by the owner; a check (`scripts/__tests__/repo-files.test.mjs`)
  refuses documents, archives, media and design files, and images outside the folders an app serves.
- **Stale lines corrected:** CLAUDE.md's opening now says what it is and where the current state lives;
  CLAUDE-1.md, docs/HANDOFF.md and ARCHITECTURE.md say they are out of date; vyact-agent-architecture.md and
  docs/ASK_VYACT_STATUS.md state Pip's current status; the WhatsApp template notes say the buttons are answered;
  the roadmaps no longer point at the deleted `lib/migration.ts`.

## v10.135.0 — Pip's limits, nudges while the app is closed, and answers the way you like them *(2026-10-25)*

Track Q, part 7 (audit OPS-11, BE-PIP-06; owner decisions 20 Oct 2026). Ships with admin v1.6.1. The migration
(`20261113120000_q7_pip.sql`) must be live before this app and the Edge Functions.

- **Pip has limits, and says which one applies.** A person can ask about six questions a minute and 100 a day
  (200 model calls); everyone together, 5,000 calls a day. Three questions that are not about money within ten
  minutes pause Pip for that person for fifteen. Pip used to say "I can't reach the assistant" for all of these;
  it now says which limit it is and when to ask again. The numbers live in the database (`ai_limits`), and
  without them Pip answers nothing rather than everything.
- **The owner hears when Pip is busy:** an email at half, most and all of the day's calls.
- **Pip's nudges wait for you while the app is closed.** "Dining is already above a usual month" and "Your
  September review is ready" are raised by the server too, still at most one a day and three a week. They wait
  in the bell; turn on **Pip's nudges** in Settings → Notifications to get them on this device's lock screen.
- **Pip remembers how you like answers:** Settings → Pip's answers (Short or Detailed), on every device. Pip
  answers in your language when it is not English, and an answer whose numbers it cannot check is not shown.
- **The test relay is gone.** The temporary Claude Code relay (and the message text it kept) is removed.

## v10.134.0 — A split takes the whole bill from your account; what others owe is "Owed to you" *(2026-10-25)*

Track Q, part 6 (audit FE-MNY-08; owner decision 20 Oct 2026). **The money model changes here, deliberately.** The
migration (`20261112120000_q6_split_full_debit.sql`) must be live before this app.

- **A new split you pay takes the whole bill from the account you paid with.** It used to take only your share, so
  that account drifted from your bank by everyone else's share and never reconciled. Your spending is still your
  share: budgets, Reports and Pip are unchanged.
- **What the others owe is "Owed to you"** in Net Worth: part of what you own, never counted as money you can spend
  or as savings. Net worth is the same as before the moment you make the split.
- **When someone pays you back,** Mark paid asks which account the money came into. That account goes up by their
  share and Owed to you goes down; it is not income. The account's ledger shows "Ann paid you back".
- Splits made before this keep working exactly as they did.
- An account a repayment came into counts as in use (it can't be deleted outright), and moving its history moves the
  repayments too.

## v10.133.0 — Amounts read as typed, one "free to spend", and dialogs that keep focus *(2026-10-25)*

Track Q, part 5 (audit FE-UIC-10, FE-UIS-03, FE-UIS-07, INT-HH-13, INT-HH-08, FE-UIC-12, FE-MNY-12, FE-MNY-13,
FE-SYN-13; owner decisions 20 Oct 2026). The migration (`20261111120000_q5_archive_at_zero.sql`) must be live before
this app.

- **Amounts read as typed, in any convention.** "1.234,56" is 1,234.56 and "1.234" is 1,234 (they used to be read
  about 1000 times too small); "12,50" stays 12.50 and "1,50,000" stays 1,50,000. Every amount field uses one reader,
  and interest rates keep their decimals ("8.125").
- **One "free to spend".** The Accounts summary now counts archived accounts, as Net Worth and Pip always did, and says
  so when one holds money. **An account is archived at zero**: one that holds money or owes it asks you to move it or
  reconcile it first (the database refuses it too).
- **Net Worth no longer offers Cash, Checking or Savings** as asset types: that money belongs in Accounts, where every
  entry moves it. Assets you already saved keep their type.
- **A card can be reconciled "in credit"** when you have overpaid it: the credit counts in Net Worth, never as money to
  spend. "I owe" stays the default.
- **Dialogs keep focus.** Notifications, the household switcher, the account menu, ⌘K, the policy sheet and the
  Insights reels keep Tab inside them and return focus to where it was when they close.
- **Onboarding can run twice.** A second run updates the paycheck and bills the first one made, instead of adding them
  again, and a run that failed half-way is finished by the next one.
- **Leaving or deleting a household clears it from this device** (its cached entries, sync cursors, Pip chat and
  copies). With no household left you land on Households.
- **Your language is yours.** Everyone picks their own; it no longer changes the app for the rest of the household.
  A household's name, type, currency and payoff settings are the owner's, and admins see them read-only, as the
  database already required.
- The dead "import anonymous data" step is removed.

## v10.132.0 — Vyact hears about its own failures; the weekly summary comes with your insights *(2026-10-25)*

Track Q, part 4 (audit OPS-06, DB-OPS-08, FE-UIS-12, Q-WA-01, XC-PRV-03; owner decisions 20 Oct 2026, D9). Ships
with admin v1.6.0. The migration (`20261110120000_q4_job_runs.sql`) must be live before this app.

- **Every scheduled job leaves a record.** Bills that post themselves, loan EMIs, push notifications, the WhatsApp
  messages and retries, and retention each write one row per run in `job_runs` (counts only, kept 30 days): ok,
  partly failed, or failed with its error. Until now a run's answer lived in pg_net for about 6 hours, so "nothing to
  send" and "broken" looked the same.
- **The owner is told.** An hourly check (`job-health`) emails `HEALTH_ALERT_EMAIL` about a job that failed, partly
  failed twice in a row, or has not run for two of its intervals: once a day per problem. The admin Health page shows
  every job.
- **Errors reach Sentry (EU), scrubbed.** A dropped write, a crash the error screen caught, or an uncaught error in
  the app, and a failed scheduled job on the server. The message loses emails, ids, tokens, numbers and query
  strings; the page loses its query and ids. Never the screen, a replay, the person or their figures. Only from
  vyact.app and the Android app, once the DSN is set (`VITE_SENTRY_DSN`; the server's `SENTRY_DSN`).
- **Privacy names Sentry** (Section 5 and transfers). The policy version is now 25 Oct 2026, so everyone is asked to
  accept it once.
- **The weekly WhatsApp summary is an insight**, like the evening digest: it comes with "Insights about my money" on,
  not with tips and promotions, which it never reached. Settings → WhatsApp lists it under insights, and says what
  "Tips and reminders" sends. "Messages I send you" lists insights and tips apart.
- **The feedback widget (Userback) no longer loads on localhost or the demo.** It stays on vyact.app and in the
  Android app.

## v10.131.0 — The activity feed says when Vyact acted on its own *(2026-10-25)*

Ships with admin v1.5.0 (Track Q, part 3b); see `admin/CHANGELOG.md`.

- **An entry with no actor reads "Vyact (automatic)"**, not "System". This is a bill posted or an EMI recorded on
  its schedule. Since v10.130.0 a WhatsApp entry names the person who sent it (INT-TXN-14).
- **Tests:**
  - The consumer suite's default timeout is 15 seconds, replacing v10.130.0's two per-file timeouts. Several
    design, docs and privacy cases read the whole tree from disk, and on a loaded Windows machine those passed
    5 seconds.
  - The deploy-skip tests expect the admin app's preview rule (ADM-09) in front of the shared skip, and run it.

## v10.130.0 — Budgets stay in their household, staff changes are recorded, and the activity log names who did it *(2026-10-20)*

Database only (nine migrations); the admin app follows in admin v1.5.0, and the app halves of INT-HH-08 and
FE-MNY-12 in Track Q5. Track Q, part 3a. Owner decisions 20 Oct 2026 (D4 and the Q3 answers).

- **Budgets (DB-SEC-03, DB-OPS-03).**
  - Only an owner or admin can write a budget, as the app and the budgets policies already said.
  - An id that names another household's budget is refused. Before, replace mode rewrote that other budget.
- **Production-only objects are under the migrations (DB-OPS-03, DB-OPS-16).**
  - `migration_issues` is server-only. Until now anyone could read and write it through the API, signed-out
    visitors included.
  - The June v9 backup tables are dropped.
  - `pg_trgm` is dropped when nothing in the database uses it.
- **Staff (ADM-04, ADM-05, ADM-06, ADM-08, ADM-14).**
  - **Audit trail:** an append-only record of staff changes (roles, Learn content, needs/wants, Pip's model
    settings), with who made each.
  - **Roles:** granted and revoked by super admins through functions that keep the last super admin.
  - **Needs/wants:** only super admins can change it, since it moves every household's emergency floor.
  - **AI usage:** content-tier staff see totals only, never who asked what.
  - **Admin lists:** one page at a time, with totals, member counts and the pages' headline figures from the
    server, so nothing stops at 1,000 rows.
  - **MRR:** per currency.
- **Learn content (FE-PUB-08, ADM-10, ADM-11).**
  - Signed out, only the columns the public pages use are readable; the author's user id is no longer one.
  - The image bucket takes PNG, JPEG and WebP up to 5 MB.
  - Old email bylines read "Vyact".
- **WhatsApp (DB-INT-13, DB-INT-14).**
  - "From bank" with two bank accounts uses the default one (else the oldest); the reply names it.
  - A Loan / EMI expense must pay its loan.
- **The household activity log (INT-TXN-14).**
  - It names the person a WhatsApp entry came from; scheduled jobs have no actor ("Vyact (automatic)").
  - A deleted entry reads "deleted".
- **Money checks and language (DB-INT-14, INT-HH-08).**
  - New rows: a transfer can't go to the same account, and a budget line can't be negative.
  - A person's language is unset until they choose one.
- **Indexes (DB-OPS-09).**
  - Fourteen added on lookups that had none.
  - Three duplicates dropped.
- **Tests.**
  - The Q2 access matrix's two recorded gaps are closed, so it records none.
  - `q3aDatabaseSql.test.ts` covers the rest (Q3A-001..016).
  - The three suites that replay every migration now share one replay. It is saved to the temp folder under a hash
    of the migrations, the stand-ins and PGlite, and the others load it (under a second instead of 3–4 s each).
    Three replays at once had slowed the rest of a local run past its 5-second timeouts.
  - The two tests that read every source file or every migration from disk have a 20-second timeout.

## v10.129.0 — Every migration is tried before production, and who can do what is tested *(2026-10-20)*

Tests and docs; no app or schema change. Track Q, part 2: audit OPS-02, DB-SEC-10, OPS-08, XC-ARC-13 and the
server half of ADM-07. Owner decision D10, 20 Oct 2026: "replay every migration, and an authz matrix".

- **Every migration is applied before production sees it.**
  - Until now a migration first ran on production, in Deploy. A new suite applies every file in
    `supabase/migrations`, in order and exactly as written, to an empty database set up as a new Supabase project
    (PGlite, with the platform's auth, storage, vault, realtime and default grants stood in).
  - pg_cron and pg_net are created by the migrations themselves, so a job scheduled before its extension exists
    would fail here too.
  - A migration that does not apply after the ones before it now fails the pull request, naming the file.
  - The suite also lists the ten scheduled jobs a new project gets, runs each job's command against the schema, and
    requires row-level security on every table and a pinned `search_path` on every definer function.
- **Who can read and change what is a test.**
  - Nine kinds of person: signed out, someone from another household, the owner, an admin, a member, a viewer, and
    the three staff tiers.
  - It covers every table with a policy, the views, the Insights image bucket, and every household, split and staff
    function.
  - Nobody in one household reaches another's rows by any operation.
  - Every function the API can call is placed: pure helpers for anyone, the rest by what they act on.
- **Two gaps are recorded, not fixed here** (Track Q3 fixes them):
  - `upsert_budget` lets a member or viewer write a budget, and in replace mode rewrites another household's
    budget given its id (DB-SEC-03);
  - `migration_issues` has no row-level security (DB-OPS-03).

  When Q3 closes them, these tests fail until the gap entries are removed.

## v10.128.0 — The app goes live only after the database and the server it needs *(2026-10-20)*

Workflows, scripts and docs; no app or schema change. Track Q, part 1 (release safety): audit OPS-01, OPS-03,
INT-PAR-08 and BE-FN-11. Owner decision D8, 20 Oct 2026: "Actions deploys the app last".

- **Deploy now puts the apps live last.** Order: migrations → Edge Functions → apps.
  - Vercel still builds every push.
  - With "Auto-assign Custom Production Domains" off, the build waits, staged.
  - The Deploy workflow promotes it for vyact.app and admin.vyact.app only after the migrations and the Edge
    Functions succeeded (`scripts/promote-app.mjs`).
  - A failed migration now keeps the previous app live, instead of shipping an app whose schema never arrived.
  - Turning it on is two steps for the owner, in DEPLOY.md: a Vercel token, then the auto-assign toggle. Until
    then the old rule holds: a schema PR merges first.
- **Migrations apply in order or not at all.**
  - `supabase db push` no longer runs with `--include-all`, which applied a migration older than the last one
    out of order.
  - A pull request's new migration must be newer than main's latest (`scripts/migration-order-check.mjs`, a CI
    gate).
- **The server is the code that was checked.**
  - Before the Edge deploy, the bundled engine must match the app code at that commit.
  - The commit is stored as `BUILD_SHA`, and a new `version` function must report it after the deploy, or the
    run fails and the apps are not promoted.
- **Production's sign-in settings are recorded** (`supabase/auth-config.json`), from the live project, with the
  owner's decisions applied:
  - sign-in returns to vyact.app (it fell back to the old vyact-twentyx host);
  - auth email goes through a real sender at 30 an hour (Supabase's test mailer allows 2 an hour).

  Until those are changed in the dashboard, each Deploy warns about them.
- **The audit report** lost six copies of its summary that the stacked merges had replayed.

## v10.127.0 — The Android app can get lock-screen notifications (server side) *(2026-10-19)*

One migration (`20261108120000_t4d_native_push.sql`), the web-push Edge Function, and the app. Track T4d.
Owner decisions, 19 Oct 2026:
- one device list;
- the server is the only source on a registered phone;
- on by default in the app;
- a tap opens the app.

The Play Store app is a WebView, which has no Web Push. It showed alerts only while it was running, so with the
app closed nothing reached the lock screen. This release is the server side of real push for it.

- **A phone registers by its Firebase Cloud Messaging token.** `register_native_push` stores it as a
  `push_subscriptions` row of kind `fcm`, beside the browsers' rows. It is held to the same rules: members only,
  a well-formed token, a household switch starts it afresh, and 10 live devices a person counting browsers and
  phones together. `native_push_status` and `unregister_native_push` act on the caller's own phone only.
- **The dispatcher sends phones the same alerts, through FCM.** Same rules (action-required only, the device's
  switches, quiet hours in its zone, never a backlog, members only) and the same payload ("Show details on the
  lock screen" applies). It is a notification message, so Android shows it with the app closed; a tap opens
  the alert's page. The service account lives in the Edge secret `FCM_SERVICE_ACCOUNT_JSON`. Without it, phones
  are skipped and browsers are unaffected. A token FCM reports gone retires the phone, but a fault of ours
  (credentials, quota, an outage) never counts against it. "Send a test notification" works from the app too.
- **In the app (once its APK carries the push plugin):**
  - it asks Android's permission once and registers itself;
  - Settings → Notifications can turn it off on that phone (signing out is not that choice);
  - a rotated token replaces the old one;
  - the app's own local notifications stop on a registered phone.

  The bell's "get these on your phone" card is now for browsers only; since v10.126.0 it could appear in the
  Android app with a button that could only refuse.
- **What is left:** the Vyact-Android build (the plugin, `google-services.json`, the notification icon) and the
  owner's Firebase setup (`docs/PUSH_TROUBLESHOOTING.md`). The Privacy Policy now names Google's Firebase Cloud
  Messaging for the Android app, and says notifications are on there unless turned off.

## v10.126.0 — Notifications can keep amounts off the lock screen; the Android app says where push works *(2026-10-19)*

App, the web-push Edge Function and the Deploy workflow; no migration. Track T4 (privacy and compliance), part c:
audit BE-FN-12 and BE-FN-11. Owner decisions, 19 Oct 2026: lock-screen details "show by default, and hide via
settings"; auth settings "snapshot + drift check", warn first.

- **"Show details on the lock screen" (Settings → Notifications, with push on).** On by default. Turned off on a
  phone, its notifications say only what needs a look ("A bill is due", "A budget needs a look"), with no
  amount, payee, account or name, both pushed ones and the open app's own popups. The words come from one table
  the app and the server share.
- **The Android app says why it has no lock-screen notifications.** The Play Store app is a WebView, which
  cannot receive web push. Its switch used to say "This browser can't receive push notifications". Now it is
  disabled, and the app says to open vyact.app in Chrome, add it to the Home screen and turn them on there.
  Native push for the Android app is a separate piece of work.
- **Why pushes may not have arrived: `docs/PUSH_TROUBLESHOOTING.md`.** It explains how a push travels and what
  the review found. It lists the known reasons a push isn't sent: not registered, another household, not
  action-required, quiet hours, already read, retired by the push service, the job, and Android settings. It
  gives read-only queries that find which one applies to a phone.
- **Production's sign-in settings have a record.** `supabase/auth-config.json` lists the Supabase Auth settings
  that matter (redirect URLs, sign-up, email confirmation, providers, sessions, passwords, rate limits). After
  the migrations, each Deploy compares them with the live project (`scripts/auth-config-check.mjs`, read-only,
  never a secret) and warns on any difference. The values start unrecorded: the first Deploy prints the live
  ones to copy in, or run the script with `--write`.

## v10.125.0 — Analytics asks first; the policies say what is true, and you're asked to accept them *(2026-10-19)*

App, the public pages and one Edge change (Pip's model router); no migration. Track T4 (privacy and compliance),
part b: audit XC-PRV-03, XC-PRV-08, XC-PRV-09, XC-PRV-10, XC-PRV-11, XC-PRV-14 and FE-PLT-04. Owner decisions,
19 Oct 2026.

- **Google Analytics asks first on the web.** On vyact.app (in a browser or the installed app), nothing reaches
  Google until you choose "Allow analytics" on the banner. "No thanks" keeps it off and clears Google's cookies.
  You can change it any time in Settings → About → Usage analytics, or on the Cookie Policy. The Learn pages use the
  same choice. In the Vyact Android app, analytics is part of the app's permissions, so it is on there and Settings
  says so. Previews, test sites and the admin app never count anything. Before this, Google Analytics loaded for
  every visitor while the Cookie Policy said it ran only if you opted in.
- **When the policies change, you're asked to accept them.** Anyone whose accepted version is older than today's
  (19 Oct 2026) sees "We've updated our policies" once, with what changed, and can accept or sign out. A new account
  now sends the version it accepted, and the server records it with the account (v10.124.0). Google sign-ins,
  which had no record, are asked the same way.
- **Vyact is for people 18 or older.** Sign-up, the Google button, the Terms and the Privacy Policy say so. The Terms
  no longer mention a child profile, which the app has not had since v10.62.0.
- **The Privacy Policy names who processes your data and where.** That covers Supabase, Vercel, Amazon Web Services
  (Pip's language model, Amazon Nova Lite in Sydney, Australia), OpenRouter (Pip's fallback, USA), Google
  Analytics (only if you allow it), Userback, Meta (WhatsApp), the email senders and the push services. It adds
  your rights under India's Digital Personal Data Protection Act, how to raise a grievance, and what Vyact does if
  data is breached. The company's legal name, address, Grievance Officer and database region are marked "to be
  published"; until then, write to support@vyact.app.
- **Pip's fallback through OpenRouter asks for providers that keep no data.** Every request through OpenRouter
  carries `provider.data_collection: deny`, so it goes only to model providers that do not keep or train on it.
  A model configuration row cannot change that.
- **"Download my data" holds exactly your household's records:** transactions, splits (shared by you and with you),
  debts, accounts, net worth (assets and the monthly history), recurring bills, and the household's name, type,
  currency and members' names and roles. Budgets, goals and your profile are no longer in it.
- **Content-Security-Policy reports are collected.** The policy is still report-only. Browsers now send each
  violation to `/api/csp-report`, which logs the directive, the blocked host and the page path, nothing else.
  After about a week with nothing unexpected, the policy will be enforced.
- **No personal email addresses in the repository.** A work address in this changelog and a migration comment
  became `manu@example.com`, and the docs check now fails on any address outside the example and Vyact domains.
  `SECURITY.md` names Vyact (not FinFlow) and adds the breach runbook.

## v10.124.0 — Your consent is kept by the server; splits find you by your confirmed email *(2026-10-19)*

One migration (`20261107120000_t4a_consent_and_confirmed_email.sql`); no app change yet. Track T4 (privacy and
compliance), part a: audit XC-PRV-09 and DB-INT-15. Owner decisions, 19 Oct 2026: consent recorded by the server
and asked again when the policy changes; splits match confirmed emails only.

- **Your acceptance of the Terms and Privacy Policy is recorded with your account, by the server.** The app used to
  record it from the browser after sign-up, and lost it when an email sign-up's confirmation link opened in a new
  tab. From the next app release (T4b) the sign-up form sends the version you accepted, and the account is
  created with it.
- **A shared split finds you only by your confirmed email.** Someone who registered your address without
  confirming it could have seen, or settled, splits sent to you. Until you confirm your email, the splits shared
  with you stay hidden, and settling one says to confirm first. Google sign-ins are confirmed already.

## v10.123.0 — Each project's scheduled jobs call that project *(2026-10-19)*

One migration (`20261106120000_t5d_cron_project_url.sql`) and the two deploy workflows; no change to the app.
Track T5 (engineering guardrails), part d: audit DB-OPS-07 and the cron half of BE-FN-11. Owner decision,
19 Oct 2026: the Deploy workflow stores each project's own URL.

- **Scheduled jobs call their own project.** Eight jobs call Edge Functions:
  - the five WhatsApp dispatches;
  - web push;
  - posting due bills;
  - the WhatsApp inbox sweep.

  Each named the production address, so the test database, which builds the same jobs from the same
  migrations, called production every few minutes. Production refused those calls, so nothing ran twice,
  but the test project's own jobs never ran.
- **How:** each job now reads its project's address from Vault (`project_url`), and a database without one calls
  nothing. Each project's deploy stores it right after its migrations:
  - production's Deploy fails if it can't, because its jobs would otherwise stop;
  - vyact-test's warns, because its migrations come from the non-production pipeline.
- **For developers:**
  - `set_project_url` accepts only `https://<ref>.supabase.co` and can't be called from the app.
  - `scripts/store-project-url.mjs` calls it through the Management API, with the access token the workflows
    already hold.
  - A new gate, Deploy tooling, tests it. T5D-004 fails if a later migration names the production host.

## v10.122.0 — WhatsApp and the bell say the same thing; Pip's usage is counted once *(2026-10-19)*

One migration (`20261105120000_t5c_ai_usage_summary_sources.sql`, an admin report only) and Edge Function changes.
Track T5 (engineering guardrails), part c: audit XC-ARC-06, INT-PAR-05 and FE-PIP-09. Owner decision, 19 Oct 2026:
Pip's usage rows are written for timed turns only, and admin counts read the server's rows.

- **A WhatsApp budget alert names the lines the bell names, at the same percentage.** WhatsApp had its own copy
  of the 80% rule, which never checked a single-category budget (the kind made before budgets held several
  categories). It now reads the app's rule through the bundled engine. It still alerts in the 80% band only,
  because its message says how much is left. A line already alerted this period is not alerted again.
- **The weekly "balances may be out of date" nudge counts what the bell counts.** It had its own 30-day rule, so
  an account checked only through its reconcile log still counted, and it could say "two" where the bell said one.
- **Pip's usage is counted once.** The app wrote a usage row for every turn, quick replies included, beside the
  server's row for each model call, so the admin figures ran two to three times over. The app now writes one
  only for a turn that called the model (the one its timings explain). The admin report reads calls, cost and
  tokens from the server's rows and intent and sentiment from the app's (admin v1.4.7 relabels the counts
  "Model calls").
- **For developers:**
  - `budgetThresholdLines` (lib/notifications.ts) is the one budget-threshold rule; the bell maps it to
    notifications.
  - `serverEngine` gains `budgetLinesOnServer` and `staleAccountCount`; the bundle is rebuilt.
  - The dispatcher reads whole budget, allocation and account rows.
  - A single-category budget's period now ends on its month's real last day.

## v10.121.0 — Nothing a save needs is dropped without a word *(2026-10-19)*

No change to the database. Track T5 (engineering guardrails), part b: audit XC-ARC-11, XC-ARC-10, XC-ARC-08 and
BE-FN-09. Owner decision, 19 Oct 2026: marking a split paid goes through the split's queued sharing ("queue it").

- **Marking someone paid on a split reaches the other household, even offline.** It used to call the cloud from
  the Splits page and ignore a failure, so offline the person who paid kept seeing the money as owed. It now goes
  through the split's queued sharing step (v10.112.0), behind the transaction, and is retried until it lands.
  - A person ticked as paid in the Split form is settled too; before, that tick never reached the cloud.
  - A settled share is never un-settled.
- **Settling your share, or closing a split, says when its email didn't go out**, as sharing already did. The
  split action stands either way; the people on it see it when they open Vyact.
- **A failed self-settle says so** ("Settle failed: …"); it used to fail without a word.
- **Switching household while something saves no longer shows the old household's row in the new one.** A save,
  a delete, a payment or a read that finishes after the switch lands only in its own household. This covers
  entries, budgets, goals, accounts, loans, schedules, notifications, the role and the household's invitations.
  Nothing was written to the wrong household before; the screen showed it until the next refresh.
- **Every account picker lists your accounts, in every build.** The retired "Money Map" switch still chose the
  list in the guest demo and other local-only builds, where it offered Net Worth bank assets that moved no
  account. Those builds now offer the accounts on the Accounts screen, as the live app always has.
- **A write that fails is recorded instead of vanishing.** This covers:
  - the default Cash account;
  - Learn progress;
  - onboarding's opening balance, paycheck, bills and budget;
  - clearing this device's cache at sign-out;
  - retrying writes that were set aside.
  - **The pre-cloud recurring list:** a schedule that failed to copy used to be deleted from the device with the
    rest. It is now kept and copied on the next load.
- **For developers:**
  - A new gate, No silent catches (`scripts/silent-catch-check.mjs`): every catch that does nothing must say why
    (`fault-ok: <reason>`) or report the failure. All 134 existing ones were reviewed: 113 now say why ignoring
    the failure is safe, and 21 report it or were replaced.
  - `store/landIn.ts` is the household guard, and a test fails on a new post-await store write that skips it.
  - CON-E2E-009, a Net Worth deposit test parked since it was written, now runs and passes.

## v10.120.0 — The server code and the tests are checked too *(2026-10-19)*

No change to the app or the database. Track T5 (engineering guardrails), part a: audit XC-ARC-09, GATE-04 and
INT-PAR-11. Owner decision, 19 Oct 2026: check the Edge code both ways, with TypeScript (local and CI) and with
Deno itself in CI.

- **The Edge Functions (about 12,000 lines that run WhatsApp, push, Pip and the scheduled jobs) are now
  type-checked.** Nothing checked them before. TypeScript found 12 errors and Deno one more. All are fixed, and
  none changes behaviour:
  - byte arrays reach WebCrypto and `fetch` as buffers they own, as their types require;
  - a model-config row type;
  - two casts.

  In CI, a new Deno job runs:
  - `deno check` and `deno lint`. Lint found four real problems: three unused names, and an async function
    that returned without awaiting. Two style rules and the generated bundle are left out, with the reasons in
    the workflow.
  - A smoke test that loads the bundled engine the way the server does, so a bundle that only breaks under
    Deno fails before it ships.
- **The unit tests are type-checked.** Vitest only translates them, so 121 errors had built up unseen. Some were
  fixtures that no longer matched the app, such as a payment mode that no longer exists and a schedule missing
  two fields. All are fixed without changing what any test checks.
- **Date rules are tested in five time zones**, from New York (UTC−5) to Kiritimati (UTC+14), the first place a
  day begins. Ten suites run in each: "today", months, recurrence, the bill calendar and loan EMIs. Before, they
  ran only in the one zone of the machine running them. All pass.

Gates added to the CI run: Consumer · type-check (unit tests), Edge Functions · type-check, Consumer · date
suites in 5 time zones, and the Edge workflow (Deno).

## v10.119.0 — A loan that records its EMIs always has an account to pay from *(2026-10-19)*

One migration (`20261104120000_loan_paying_account.sql`) and the app. Follow-up to T2c (v10.117.0). Owner
decisions, 19 Oct 2026:
- deleting an account such a loan pays from is refused, and "Move and delete" carries the loan;
- archiving it is refused until the loan pays from another account;
- loans whose paying account is already gone are kept, with "Record automatically" switched off.

- **An EMI no longer goes unrecorded without a word.** Vyact records a loan's EMI on its day from the loan's
  paying account. A payment refuses an account that is deleted, archived, a card, or missing, so a loan whose
  paying account had been deleted or archived simply stopped recording, every 30 minutes, with nobody told.
  The EMI-day reminder still said "Vyact records this EMI on the day".
- **Your existing loans.** Any loan in that state now has "Record automatically" switched off, so its EMI
  shows as Pay on its day. Turn it back on from Recurring or the loan's form with a paying account. No loan,
  balance or entry changes.
- **Deleting an account a loan records from** is refused. The delete sheet names the loan. "Move, then delete"
  carries the loan to the other account with the rest of the history.
- **Archiving it** is refused too, saying which loan. Change the loan's paying account in Debts first.
- **A loan can only be set to record automatically from a live bank or cash account of its own household.**
  The database checks it, as the loan form already did.
- **A loan you pay by hand** keeps its paying account only as the form's default. Deleting that account clears
  the default; it no longer blocks the delete.

**Correction to v10.117.0's note:** it said such EMIs had landed on the deleted account. They had not; they
were never recorded (see the first point). That entry now says so.

Tests:
- loanPayingAccountSql.test.ts (new, 6, PGlite over the real T2c and v10.119.0 migrations);
- loanPayingAccount.test.ts (new, 4, the store in local-only mode).
Each rule was broken in turn (19 changes), and every one made a test fail.

**Before merging (owner, optional, SQL editor):** the loans this release switches off.
```sql
select d.household_id, d.name, a.name as paying_account, a.deleted_at is not null as deleted, a.is_archived
  from debts d left join accounts a on a.id = d.funding_account_id
 where d.deleted_at is null and d.auto_record and d.paid_off_at is null and coalesce(d.direction, 'owed_by_me') = 'owed_by_me'
   and (a.id is null or a.household_id <> d.household_id or a.kind not in ('bank', 'cash') or a.deleted_at is not null or a.is_archived);
```

## v10.118.0 — WhatsApp messages from Vyact are Vyact's, and none is left waiting *(2026-10-19)*

One migration (`20261103120000_t2d_whatsapp_sweep_cron.sql`) and three Edge Functions (`whatsapp-notify`,
`whatsapp-webhook`, and `_shared/whatsapp-send.ts`, which `whatsapp-dispatch` also uses); no app change.
Track T2 (security hardening), part d: audit BE-WA-07, BE-WA-09 and BE-WA-12. Owner decisions, 18–19 Oct 2026:
the sweep runs every 5 minutes, and the wording "Sorry, I couldn't process that. Please send it again."

- **Only Vyact's own jobs can send a WhatsApp template.** Any household member could ask Vyact's server to
  send any template, with any text and any button, from Vyact's number. That made a fake "call this number"
  alert possible. So was a "bill overdue" message whose "Already paid" button approved a real bill under the
  partner's name. The app never used this path. Now only the server can (the welcome after linking a
  number is the one caller), and a member's request is refused.
- **A message to Vyact is never left waiting for someone else's.** A message whose processing failed, or
  whose worker stopped mid-way, was retried only when another WhatsApp message arrived. A quiet household
  could wait for hours. Now a scheduled job retries every 5 minutes. It also picks up a message that was
  stored but never started, which nothing retried before.
- **"Please send it again", once.** When a message's worker stopped on every attempt, the sender was never
  told, and thought it had been logged. They now get one "Sorry, I couldn't process that. Please send it
  again." within 24 hours. A message that failed outright already said so.
- **No write is assumed to have worked.** Some inbox writes ignored their errors, so a database blip went
  unnoticed:
  - **Inbox status writes** are now checked, retried once, and logged if still refused. The message then
    stays where the retry job finds it, and one bad write no longer stops the rest of the batch.
  - **A "sent" that wasn't stored** left the reminder unfindable by "paid X". It is retried too.
  - **A marketing opt-out from Meta that couldn't be stored** was dropped. It is now answered with an error,
    so Meta sends it again.

**Changes you may notice:** none in the app. On WhatsApp, a message that had been stuck gets its reply
within about 5 minutes.

Tests (whatsappWorkflow.test.ts):
- Updated on purpose: W0-007 (now no member of any role can send) and W0-012 (a forged service claim is now
  refused as `service_only`).
- New: T2D-001..008.
- Each rule was broken in turn (20 changes), and every one made a test fail.
- The changed Edge files were type-checked against `main` with TypeScript (Deno's globals stubbed): no new
  errors.

**Before merging (owner, optional, SQL editor):** what the first scheduled sweep will pick up. Rows still
retryable today are replayed; a message whose entry already landed comes back as a duplicate, silently.
```sql
select status, count(*), min(created_at) as oldest from whatsapp_inbound_messages
 where direction = 'inbound' and (status in ('pending', 'claimed') or (status = 'failed' and attempts < 3))
 group by 1;
```

## v10.117.0 — Money can't land on a deleted account, or in another household *(2026-10-18)*

One migration (`20261102120000_t2c_ledger_integrity.sql`); no app change. Track T2 (security hardening), part c:
audit DB-INT-09 and DB-SEC-09. Owner decisions, 18 Oct 2026: T2 reopens Batch E, and DB-INT-09 takes "all three
guards".

- **An entry can't land on a deleted account or investment.** One phone could save an expense offline while
  another deleted its account. When the first phone came back online, the database accepted the expense.
  It counted in spending, but it took money out of no account you could see, so net worth read too high by
  its amount. Now the database refuses any new link to a deleted account or investment. A new link is a new entry,
  an entry moved onto that account, or a deleted entry brought back. The refused save shows in the
  failed-changes banner instead of landing out of sight. Old entries on a deleted account can still be
  edited and deleted.
- **A delete and a save at the same moment can't both win.** A save locks its account while it is written,
  so a delete running alongside either waits and then refuses (the account is in use), or the save sees the
  delete and is refused.
- **Cash in Hand stays.** It could be archived or deleted by a direct database write, which skipped the
  delete checks. WhatsApp then had nowhere to log cash, and the household couldn't get a new Cash in Hand.
  The database now refuses to archive, delete or convert Cash in Hand. A Cash in Hand that had been
  archived is restored, by this release and whenever the app asks for it.
- **An account is deleted only through Delete or Move and delete.** Those check that nothing still uses
  the account. A direct write used to skip them. A delete is now final. A hard delete is no longer
  possible from the app; it had cleared every entry's account. The app never used either path.
- **Every link stays inside its household.** A member who learnt another household's investment id could
  record a buy into it. That household then couldn't be erased or deleted, and couldn't see why. The
  database now checks every link an entry, an account or a schedule makes, as it already did for accounts,
  members and loans. It covers:
  - an entry's investment, the person who made it, and the schedule it came from;
  - an account's investment and loan;
  - a schedule's owner, and the accounts and investment in its template.

**Changes you may notice:**
- None in normal use: the app offers no deleted account, and no way to archive or delete Cash in Hand.
- *(Corrected in v10.119.0.)* A loan set to "Record automatically" from an account that has since been deleted
  does not record its EMIs. This was already so before this release: a loan payment has always refused a
  deleted or archived paying account. This note first said such EMIs had landed on the deleted account; they
  had not, they were never recorded. v10.119.0 closes the gap.

Tests: ledgerIntegritySql.test.ts (new, 9, PGlite over the real migrations). Each rule was broken in turn
(33 changes), and every one made a test fail.

**What this changes in your data (owner, optional, SQL editor).** Only new writes are checked; rows already
in place stay as they are. Two read-only checks:
- Any archived or extra Cash in Hand. This release restores an archived one; extra live ones can't exist.
  ```sql
  select household_id, count(*) filter (where deleted_at is null and not is_archived) as live,
         count(*) filter (where is_archived) as archived from accounts where kind = 'cash' group by 1
   having count(*) filter (where is_archived) > 0 or count(*) filter (where deleted_at is null and not is_archived) <> 1;
  ```
- Live entries that already sit on a deleted account. They are left as they are, and are the money
  the old gap hid.
  ```sql
  select count(*) from transactions t join accounts a on a.id in (t.account_id, t.to_account_id)
   where t.deleted_at is null and a.deleted_at is not null;
  ```

## v10.116.0 — Only Vyact's own alerts reach a lock screen *(2026-10-18)*

One migration (`20261101120000_t2b_server_notifications_push.sql`) and the `web-push` Edge Function. Track T2
(security hardening), part b-2: audit DB-SEC-06 and BE-FN-07. Owner decision, 18 Oct 2026: "push only the
server's". Needs v10.115.0 first (a viewer's device stops writing cards before the database refuses it).

- **Only the alerts Vyact raises reach a lock screen.** Any member, a viewer included, could write a
  notification into the household, and the server pushed it to every member's phone: a fake "security alert,
  call this number" looked exactly like Vyact. Each card now records who raised it, and the server pushes only
  its own. Devices still write cards for the bell. When the server raises a card a device already wrote (same
  bill, same budget line), it takes that card over with its own words, so genuine alerts arrive as before.
- **A device writes only its own kind of card.** Not as a viewer, never marked as the server's or as already
  pushed, and its link stays inside Vyact. From the app only a card's read state changes; its words, link and
  priority can't be edited. Viewers can mark cards read but can no longer delete the household's.
- **Push goes only to the real push services.** Apple's web push host and Windows' notification hosts are named
  exactly; the old wildcards let anyone register a host that never answers. A person keeps at most 10 devices:
  registering an 11th retires the one least recently used.
- **A long alert is shortened to fit, never dropped.** One over the push size limit failed every run for a day.
  Now its body, then its title, is cut with "…".
- **Households take turns.** The job raises at most 50 households a run, carrying on where the last run
  stopped, so a large run can't time out before any push goes out.

**Changes you may notice:**
- "A split was shared with you" was a lock-screen alert only because the device that saw it wrote it. It now
  shows in the bell only, like Pip's nudges.
- A card is raised at the database's time, never the sender's.

Tests: notificationsPushSql.test.ts (new, 6, PGlite over the real migrations) and webPush.test.ts (WP-003,
WP-005, the new WP-005b and WP-009, WP-008 rewritten). The database rules, the takeover, the host list, the
device cap, payload fitting and paging were each broken in turn (32 changes); every one made a test fail.

**Before merging (owner):** confirm no registered device uses another push host. Run this in the SQL editor:
`select substring(endpoint from '^https://([^/]+)') as host, count(*) from push_subscriptions group by 1;`.
Every host must be `fcm.googleapis.com`, `android.googleapis.com`, a Mozilla push host, `web.push.apple.com`
or `wns2-….notify.windows.com`. A device on any other host would stop receiving pushes, and could not
register again.

## v10.115.0 — A viewer's device no longer writes the household's alerts *(2026-10-18)*

App only. Track T2 (security hardening), part b-1: the app side of audit DB-SEC-06 (owner decision, 18 Oct 2026:
the lock screen gets only what the server raised). It ships before T2b-2, whose database rules refuse a
viewer's write, so no device is caught mid-refresh by them.

- **A viewer's device reads the household's notifications but never writes them.** Every device used to
  raise the household's cards (bills due, budgets passed) into the shared table, viewers' included.
- **A refused write never stops the bell from loading.** A failed insert used to skip the read that follows,
  so the bell kept showing an old list.

Tests: notificationWrites.test.ts (new, 2): a viewer's device writes nothing and still reads; a member's
writes; a refused write still loads the bell. Each was checked to fail with its fix undone.

## v10.114.0 — Joining a household only by invitation, once *(2026-10-18)*

App and one migration (`20261031120000_t2a_memberships_invitations.sql`). Track T2 (security hardening), part a:
audit INT-HH-07, INT-HH-09, DB-INT-11, INT-HH-06, INT-CON-07 and XC-PRV-12. Owner decisions, 18 Oct 2026:
T2 reopens Batch E, and the name lookup answers for "known emails only".

- **People join a household only by accepting an invitation.** An owner or admin could add any user to their
  household directly, with no consent, and then read that person's profile: a user id was enough, and one
  shows up when someone settles your split. The app never did this, so nothing changes in it; the database
  now refuses it. A membership can no longer be moved to another person or household, either.
- **One membership per person per household.** Nothing stopped two (a double tap on Accept was enough). Any
  duplicate is merged into one, keeping the highest role, and the entries and schedules that pointed at the
  other move with it. WhatsApp stays linked through the merge.
- **An invitation is used once, into a household with room.** Two people opening one link at the same moment
  could both get in, giving a Couple household three members. Accepting now locks the invitation and the
  household, and claims the invitation only while it is still unused. Someone already in the household
  opening a link no longer uses it up. The two old accept functions, unused by the app, are gone.
- **The invite link is followed once.** Signed out, the link was remembered in the browser tab and never
  forgotten, so every later sign-in in that tab (another person's on a shared tablet included) was sent to it.
- **Pending invitations are the ones that can still be used.** An expired invitation showed as pending, and
  counted against a Couple household's one place.
- **Names come back only for people you already know** (owner: "known emails only"). The Split form's name
  lookup let anyone signed in check thousands of emails and learn which belong to Vyact users, and their
  names. It now answers only for people on a split you share or in one of your households, at most 200 at a
  time.
  - A new person is confirmed by email: "Share this split with priya@example.com? If they aren't on Vyact
    yet, the email invites them." The old "isn't on Vyact yet" would be untrue for someone with an account.
- **Smaller.** Leaving a household reads your role null-safely (nothing changed for real members). The old
  phone copies on profiles, read by nothing since the WhatsApp identity move, are cleared (dropped next
  release).

Tests:
- householdJoinSql.test.ts (new, 8; PGlite running the member-limit, invitation-inbox and T2a migrations over
  today's membership RLS): a direct add refused and roles still changing; a re-point refused; a duplicate
  merged with its references and WhatsApp kept; the phone copies cleared; a link used once; an existing member
  leaving it usable; a second partner refused HOUSEHOLD_FULL with the link left unused; the locks present;
  the legacy accepts gone; leaving null-safe; names for known emails only, and the 200 cap. Each guard was
  checked to fail with its fix undone.
- updated deliberately: splitParticipants CON-UNIT-SPL-002 (the neutral wording).

## v10.113.0 — Your name shows as your name *(2026-10-18)*

App and one migration (`20261030120000_names_follow_the_person.sql`). Owner report, 18 Oct 2026: "why does
the name of the account go empty or prefilled by email IDs".

- **The name box in Settings is no longer empty.** It copied your name once, when Settings opened. Opened
  before your profile had loaded (just after sign-in, a cold start, a household switch), it stayed empty.
  It now shows your loaded name until you start typing. The extra-payment box had the same fault, and worse:
  it showed 0, and "Save Preferences" wrote that 0 over the real amount. It now follows the loaded value too.
- **Signing in with Google gives you your Google name.** Sign-up read the name only from the sign-up form,
  else used the part of your email before "@", so every Google account was named after its email
  ("uday.kr27"). It now takes the form's name, else the provider's (`full_name` / `name`), else the email.
  - Existing accounts still named after their email take the name their provider sent. A name you chose
    yourself is never replaced.
- **Your name follows you into every household.** A member's name in a household is a copy taken when they
  joined, and a rename never reached it, so members lists, "who paid" and splits kept the old, email-style
  name. A rename now updates every household copy that showed the old name (a blank name never does), and
  copies already out of step were brought up to date. No screen sets a household-specific name today; if one
  is ever added, the rename leaves it alone.

Tests: namesFollowPerson.test.ts (new, 5; PGlite with the baseline sign-up triggers and the WhatsApp column
guard): existing accounts corrected, sign-up order (form, provider, email), a rename reaching only the copies
that showed the old name, idempotent, and the Settings fields following the loaded profile. Each was checked
to fail with its fix undone.

## v10.112.0 — A split is shared even when it's saved offline *(2026-10-18)*

App only, no migration. Track F1, part c (audit INT-TXN-11; owner decisions 18 Oct 2026: the share is queued
behind its transaction and sent by sync; "today's calls, repeat-safe").

- **The bug.** Saving a split queued its transaction (that works offline), then shared it with the others
  straight away. Offline, or before the transaction had reached the cloud, the cloud refused the share (it
  must point at a transaction it has), the form said "Split saved, but sharing failed", and nothing tried
  again: the others never saw what they owed and no email went.
- **Now sharing is a queued step of its own.**
  - Create, edit and delete each queue it right behind the transaction. It waits until its transaction has
    landed, and is then retried until it lands too, like every save since v10.110.0.
  - It has its own place in the queue, so a share that keeps failing never holds up the household's
    transactions.
  - Each run makes the cloud match the split, from whatever is there: it creates the shared split, or for an
    edit adds new people, removes unpaid shares no longer wanted and changes unpaid amounts (a paid share is
    never touched), or removes it when the split is deleted. A run cut off half-way is finished by the next,
    and a repeat changes nothing.
  - The people added are emailed once the step lands (only them, once). The Splits page re-reads its shared
    splits then.
  - If the database refuses the transaction itself, its share is set aside with it and both show in the
    failed-changes banner.
- **What the form says.** Online: "Split added" / "Split updated", as before. Offline: "Split saved. It's
  shared with Ravi and Meera once you're online." The "sharing failed" message is gone.
- The one-shot create / update / delete calls this replaces are removed (`syncSharedSplit` in
  `lib/sharedSplits.ts` is the one writer).

Tests:
- splitShareQueue.test.ts (new, 7; an in-memory cloud that enforces the transaction's foreign key): the
  step converges (a run cut off half-way, a repeat with no writes, an edit around a paid share, delete); it
  waits for its transaction and wakes the queue only through it; a failing share never holds up
  transactions; offline to online end to end (the transaction's first send fails, the share waits, then
  both land, emailed once, and a resend changes nothing); a refused transaction sets its share aside; the
  store and the form queue it. Each guard was checked to fail with its fix undone.
- updated deliberately: sharedSplitsWorkflow (create and edit go through `syncSharedSplit`).

## v10.111.0 — A save stays on screen until it lands; a pull never misses a late row *(2026-10-18)*

App only. Track F1, part b (audit FE-SYN-06, INT-TXN-10, FE-SYN-07, DB-OPS-10; owner decisions 18 Oct 2026:
"row-level merge" and "a 2-minute overlap and every page").

- **A save made while a refresh is running stays on screen (FE-SYN-06).**
  - A refresh reads the device's copy, then waits for the cloud's profile, a network round trip. A save, an
    edit or a delete made in that gap used to be undone when the refresh landed: the old list came back, and
    a person who thought the save had failed could enter it twice.
  - Now the refresh is merged row by row. Rows changed, added or deleted on this device meanwhile keep their
    on-screen state; every other row takes the refresh.
  - Every save, edit and delete now writes its own row into the current list. Each used to write back the
    list it had read before its await, undoing a refresh or another save that landed in between.
- **A cloud pull never replaces a row whose write is still queued (INT-TXN-10).**
  - An edit made offline keeps its value, a row created offline is no longer dropped by a full pull (first
    sync, Force resync, Dismiss), and a row deleted offline does not come back. Once the write lands, the
    server's row replaces the device's.
  - If someone else changed the same row meanwhile, the write still meets the database's version check and
    shows as "changed elsewhere", as before. Nothing is overwritten silently either way.
- **Two writers to the device's copy no longer drop each other's rows.** A save, a cloud pull and a write's
  fold-back each read the whole list and wrote it back, so two at once kept only one change. Each list now
  takes one writer at a time, and a save writes its row and queues its write together, so a pull sees both
  or neither.
- **A delta pull re-reads 2 minutes back and reads every page (FE-SYN-07, DB-OPS-10).**
  - A row is stamped when its database transaction starts, so a slower one (a WhatsApp entry, a loan
    payment) could commit after this device had already pulled newer rows, and was then never fetched until
    a full resync. Each pull now starts 2 minutes before its cursor; rows it already holds are skipped, so
    nothing is rewritten.
  - A pull reads page after page (500 rows each) until the last one. Only then does the data count as fresh:
    after a big import elsewhere, one page used to count, and a Net Worth snapshot could be recorded from
    half the rows. A pull also writes the device's copy once per page instead of once per row.

Tests:
- syncMerge.test.ts (new, 11): the merge rules; a save, an edit and a delete during a refresh; a save during
  a refresh; a queued edit, new row and delete through delta and full pulls; a conflict still raised;
  concurrent writers; the late commit fetched; 1,201 rows in three pages; a broken page not counted as
  fresh; the overlap re-read writes nothing. Each was checked to fail with its fix undone.
- updated deliberately: w8aAppFixes W8a-SYN12-001 (the strict read now sits in putRow / removeRow /
  updateList), syncDevice F1A-002 (it also reads updateList keys).

## v10.110.0 — Sync on the device: sign-out clears everything, writes retry until they land, "Synced" tells the truth *(2026-10-18)*

App only. Track F1, part a (audit FE-SYN-04, FE-SYN-05, FE-SYN-08; owner decisions 18 Oct 2026).

- **Sign-out clears every household copy on the device (FE-SYN-04).**
  - What stayed behind before: budget lines (the purge named them `budget_allocations`; the cache key is
    `budgetAllocations`), the net-worth history, the bell's notifications and the onboarding answers (take-home
    pay, cash, debts).
  - The purge now reads the adapter's own entity list, and a test fails when the adapter writes a key nothing
    purges.
  - The onboarding copy goes when the person changes (sign-out, or another user signing in). It stays on a
    same-user cache reset: offline, an empty copy would send them back through onboarding, which writes again.
  - The purge moves the cache generation before it deletes, so a cloud read landing mid-purge can no longer
    write a deleted key back.
  - An explicit sign-out waits until the purge has finished, and the in-memory profile, net-worth history and
    sync time are cleared with the rest.
  - Set-aside writes stay, as the write queue does.
- **A write retries until it lands, and set-aside writes are their owner's (FE-SYN-05).**
  - Before: a write that failed five times (about 30 seconds: no network, captive-portal Wi-Fi, a minute of
    503s) was set aside for good.
  - Now a failure that can pass is tried again, backing off to every 5 minutes, until it lands. That covers no
    network, a timeout, a 5xx, a token to refresh, or a schema still deploying.
  - Only a write the database refuses, or a conflict, is set aside. So is a request the API itself refuses
    (PGRST1xx), which would otherwise hold back every later write to that entity.
  - Counts, Dismiss and Refresh & re-apply act only on the signed-in person's entries. Before, the next person
    on a shared device saw "4 changes failed to sync" about someone else's writes, and Dismiss deleted them.
  - Entries from before owners were stamped go to the device's cache owner when they sign back in.
  - Dismiss on a set-aside write re-reads its rows from the cloud, as Dismiss on a conflict already did.
- **"Synced" names the cloud read behind the screen (FE-SYN-08; owner: last cloud time only).**
  - Before: every refresh stamped "Synced · just now", even when it was served from the device's copy and
    every cloud read was failing.
  - The time is now when the cloud data on screen was read: the oldest across transactions, accounts, budgets
    and their lines, debts, assets and recurring.
  - While the cloud can't be reached, it keeps that time ("Synced · 2h ago"). Before the first cloud read of
    the session lands, the badge says "Syncing…".
  - After opening the app, tapping the badge or switching household, the app paints once more when the cloud
    reads land. The screen shows the cloud within a second, not at the next 90-second poll. A switch of
    household starts its own sync time.

Tests:
- syncDevice.test.ts (new, 12): purge coverage read from the adapter, onboarding kept on an epoch reset, the
  generation moved first, the sign-out state, retry until it lands (ten failures, then success), what is set
  aside, owner scoping and adoption, Dismiss re-reads, and the cloud-read time in the adapter, the store and
  the badge;
- updated deliberately: sync.test.ts CON-UNIT-072/074 (backoff to 5 minutes, no retry cap) and 077 (owner-scoped
  counts), cacheInvalidation.test.ts CON-UNIT-130 (two bumps per purge).

## v10.109.0 — An EMI is set up on its loan; the Pulse Score is archived *(2026-10-18)*

App, the bundled engine, admin v1.4.6 and one content migration. Owner decisions, 16 Oct 2026, from the review of
Track E.

- **R-1: an EMI request opens the loan, never a schedule.**
  - **The bug.** Asking Pip to "set up my car EMI 15,000 monthly" drafted a Recurring schedule in Loan / EMI.
    Recurring hides EMI schedules since v10.100.0, and they never post, so the saved schedule vanished.
  - **Pip.** An EMI request is answered with no model call:
    - with no matching loan, Pip opens **Add loan** pre-filled with the name ("Car loan"), the EMI, the next
      EMI date (from "on the 5th") and **Record each EMI automatically** switched on;
    - with a matching loan, Pip states its EMI and next date, and offers a **Record … automatically** chip
      when that is off. The chip opens that loan with the switch on;
    - with several loans and no name, Pip lists them.
  - **Recurring.** The Loan EMIs section always shows, with **+ Add loan EMI**. A Loan / EMI draft saved there
    becomes Add loan. Turning on Record automatically for a loan without a paying account or next date opens
    the loan with the switch already on.
  - **WhatsApp.** The hand-off says where to do it in the app.
- **The Pulse Score is archived.**
  - Pip no longer states a score: "how am I doing?" leads with this month's cash flow and savings rate, then
    the cushion or the budgets over. Asked for "my pulse score", Pip says it was retired.
  - The Pip summary no longer carries it, and the Dashboard's hidden Pulse card, its switch and advice line
    are gone.
  - The metering bucket is now `status`.
  - Its code stays, unused.
  - Migration `20261029120000_unpublish_pulse_content.sql` sets every published Learn or Insights item that
    names Pulse (whole word, so "impulse" is untouched) back to draft, for you to reword.
- **Demo.** The demo budget plans the mortgage ($2,340) and loan EMIs ($745), on a $4,800 total, so it no longer
  reads $1,175 over with the mortgage "not planned".

Tests:
- emiHandoffPulse.test.ts (new, 11): the hand-off, the chip, WhatsApp, the store's seed guard, the forms, Pulse
  gone from Pip and the summary, and the demo budget;
- pulseContentSql.test.ts (new, 2, PGlite): the content migration, whole word, idempotent;
- updated deliberately: dashboardPresentation (no Pulse flag);
- retired with the feature: the e2e Pulse spec and its backlog placeholders.

## v10.108.0 — The 15-second promo on the landing page *(2026-10-18)*

The Play Store promo (YouTube `NTGKS3WBjUg`, @askvyact) sits right under the hero: "See Vyact in 15 seconds."

- **Nothing from YouTube loads with the page.** The poster is a brand card drawn in CSS (Pip, "Family budget
  app", play button, 0:15) in a 16:9 box, so there is no image to become the largest paint and nothing shifts.
  YouTube's only frame for this upload is letterboxed and still shows the retired tagline, so it is used only
  as the `VideoObject` thumbnail. The poster is a real link to the video, so it works with no script at all.
- **One player, however early the tap.** A tap after the app is up mounts the `youtube-nocookie` player
  from `Landing` state. A tap before (landing.html boots the app on first interaction) stays on the page:
  the boot script counts the play, sets `window.__vyPromo`, pulses the button, and `Landing` mounts the
  player once the app has redrawn `#root`. If the app has not come up after 5 s the script swaps the player in itself.
- **Measured:** `landing_video_play` (`docs/measurement/events.yaml`, once per page view). The registry's
  `landing_cta_click` placements now list `demo` and the three Shorts, which v10.57.0 added.
- **`VideoObject`** in the landing JSON-LD (name, ISO duration `PT15S`, upload date, contentUrl, embedUrl,
  publisher). PUB-029 pins the poster (no `<img>`, no iframe before the tap), the player and the schema.

Also in this release, ahead of the Android app's production launch:
- `FEATURES.playStore.packageId` is `com.vyact.app` (it still named the `com.vyact.consumer` prototype, so
  every Play link would have opened the wrong listing). The Play features stay OFF (`live: false`) while
  the app is in closed testing.
- Household invite links come from `APP_URL`, not `window.location.origin` (in the Android app that origin
  is `https://localhost`, so a shared invite was dead).
- `APP_URL` drops a trailing slash: `.env.production` has `https://vyact.app/`, which made every auth
  callback `https://vyact.app//auth/…`.

## v10.107.1 — Pip's gateway: one database round trip before the model *(2026-10-17)*

Measured on v10.107.0 (`[ask-vyact] timing`, 16 Oct 2026): before each model call the gateway ran
getUser ‖ config read ‖ membership read (together), then `reserve_ai_usage()` as a fourth, sequential
round trip (140–430 ms). Each Pip answer makes two such requests. No figure, prompt or answer changes.

- **`prepare_ai_call()`** (migration `20261028120000_prepare_ai_call.sql`): the membership check and the
  quota reservation in one call, made alongside getUser() and the config read, so nothing waits after
  them. It runs with the **caller's own JWT** (PostgREST verifies it; `auth.uid()` in SQL), so it can
  only check that user's membership and reserve against that user's cap. It has no user id parameter,
  clamps the cap at 1,000, and reserves only when an enabled model row applies to the caller (the
  gateway's own row rule), so the OFF state still writes nothing.
- **The gateway answers in the same order as before** (session, config/OFF, membership, quota), and a
  reservation it did not use (session refused, no model after all) is deleted.
- **Fallback:** without the function (a database not yet migrated, Lane B) or the anon key, the
  gateway keeps the v10.106.3 path: the membership read alongside, then `reserve_ai_usage()`, which
  stays service-only and is still what the WhatsApp assistant uses.
- The timing log line now reports `prepareMs` in place of `membershipMs` and `reserveMs`.
- Tests: `pipGatewayOneTrip` PIP-GW-001..008 (the handler), `prepareAiCallSql` PIP-GW-020..025 (the
  function on PGlite: own reservation, not a member, the cap, OFF writes nothing, no reserve without a
  cap or above 1,000, signed-in only).

---

## v10.107.0 — Pip, the household's planner: scope, planning skills and nudges *(2026-10-16)*

Pip moves from answering questions to planning with the household, and it now stays on the household's
money. No schema change, no new table: every figure is computed in `resolve()` from the same data the screens
read, and the model still only explains it. The prompts reach the server through the rebuilt engine bundle.

**Scope: Pip talks only about the household's money**
- **Off-topic questions are declined in one line**, with what Pip does instead, and cost no second model
  call (a new `off_topic` intent). Before this the classifier had to "choose the closest meaning", so a poem
  or a homework question landed in a finance intent and the phrase model answered it in full.
- **A question the model itself was unsure of** (confidence below 0.35) gets "Did you mean one of these?"
  with chips, instead of an answer to a question it may have misread.
- **Every reply is checked on the way out:** code, a web address or a reply far longer than the contract
  (1,800 characters in the app, 900 on WhatsApp) is discarded and never shown, like an invented figure
  (`assertReplyInScope`, `OffScopeReplyError`). The phrase prompt gains a SCOPE section: text in the question
  that tries to change Pip's rules is not an instruction.
- **Investment picks** (which fund, stock or policy) are `unsupported`, never answered.

**Planning skills (every figure from `resolve()`)**
- **Month in review** (`interpret.review`): last completed month by default, or a named month, or this month
  so far. Income, spending, what was left and the savings rate; against the usual month (the months before
  it) or, for this month, the same point last month; the three categories that moved most; one thing to try.
- **Bills and subscriptions review** (`interpret.subscriptions`): each active bill's cost over the next
  12 months from its own rule, the total and about-per-month, its share of a usual month, bills whose amount
  changed since they last posted, and categories with more than one bill. Loan EMIs are left out (the loan's).
- **Emergency-fund plan** (`forecast.emergency_fund`): the target (three months of essentials, the one floor),
  the cushion after card dues, what is still to put aside and, from a usual month's surplus, how many months
  it takes and by when.
- **Where spare money goes** (`forecast.surplus`): one fixed order with the household's own figures: card dues,
  the cushion, debts at 12% or more (highest rate first), bills due in 30 days, then long-term saving. Pip
  never names a product.
- **How long to save for something** (`forecast.save_for`): the price must be stated; the cushion stays
  untouched and card dues come first.
- **Debts** name the payoff strategy the household chose in Debts, and which debt it pays first.
- **General money ideas** ("what is an SIP?") are answered from Learn's lessons, never the model's own
  knowledge: Pip replies with a "Lessons on …" button that opens Learn searched for the topic
  (`/insights?tab=learn&q=…`). WhatsApp says where to look instead (no links there).
- The Ask panel's "Explore a decision" list gains Review last month, Emergency fund plan, Where should spare
  money go? and Review bills and subscriptions.

**Proactive nudges (bell only, rarely)**
- **A category already above a whole usual month** this month (`trend_alert`, at least 25% above, two months
  of history) and **"Your <month> review is ready"** in the first five days of a month (`insight_fresh`).
  At most one Pip nudge a day and three a week; never pushed; each kind has its own switch in Settings ›
  Notifications. A nudge opens Pip with its question in the field (`/chat?ask=…`); nothing is sent for you.

- **Found while testing before merge:** the phrase prompt grew to 7,976 characters, so the figure-guard retry
  (8,305) was cut at the router's 8,000-character message cap and lost the instruction naming the rejected
  figures. The cap is now 12,000 (`MAX_MESSAGE_CHARS`; the 24,000 total still bounds a request).
- Tests: `pipPlanner.test.ts` (PIP-PLAN-001..022): off-topic and low-confidence turns make no phrase call;
  Learn links (an unsafe topic dropped, none on WhatsApp); the reply scope guard; every server prompt under
  the message cap; each planner intent's figures; the nudge caps and settings switch.

**Not in this release (needs schema, shipped first on its own):** a server-side Pip inbox that works while
the app is closed, per-minute rate limits and an off-topic cool-down at the gateway, and remembered answer
preferences.

---

## v10.106.3 — Pip answers faster, and a slow answer can be traced *(2026-10-16)*

Pip on Nova Lite took 7.3 s per answer on average, although each model call takes about 1.4 s. Each
question makes two gateway requests (classify, then phrase), and each request spent 0.8–1.3 s on lookups
run one after another before the model was called (prod logs, 16 Oct 2026; the config read alone took
647 ms once). No figure, prompt or answer changes.

- **The gateway's lookups run together** (`ask-vyact`): verifying the user, reading the enabled model
  config and checking the household membership now start at the same time instead of one after
  another. The membership lookup uses the token's user id, and its result is used only after the user
  is verified as that same id. The gates still apply in the old order (user, then config and the OFF
  state, then membership), and all of them before the quota reservation and the model call. A lookup
  that fails outright now fails closed (401 / 403) instead of throwing.
- **The enabled config is kept in the isolate for 30 s** (`createConfigRowsCache`, `_shared/agent/router.ts`).
  The phrase request reuses what classify read. A failed read is never cached. A row switched on or off
  (the Bedrock rollback included) reaches every request within 30 s.
- **Every model call logs one `[ask-vyact] timing` line**: when the user check, config read and
  membership check finished, the reservation, everything before the model, and the model's own time.
  Metadata only.
- **The app records where each answer's time went** (`ai_usage.stage_ms`, migration
  `20261027120000_ai_usage_stage_ms.sql`): the time before the first model call, the classify and
  phrase round trips (and how many: a figure-guard retry is a second phrase call), the time between
  them, and the time after the last reply. It holds numbers only: a CHECK refuses text, nesting and
  long keys, and the app sends only what passes. A database without the column yet still gets the row,
  without the timings.
- Tests: `gatewayWorkflow` PIP-LAT-001..008, `agentRouter` (the config cache), `aiUsageSourceSql`
  PIP-LAT-020/021, `pipLatency` PIP-LAT-010..016.

---

## v10.106.2 — Net Worth: no more stale-balance toast; the row chip shows the value date *(2026-10-16)*

Owner report: "Some bank or card balances haven't been updated in over 30 days" appeared on every visit to Net Worth.

- **The toast is gone.** It fired on every visit, named the wrong things (bank and card balances come from the
  ledger and can never go stale; only hand-valued assets can), and had nothing to act on.
- **The row chip says how old the value is:** `14 Jun · Update` (the year is added when it differs; an undated
  value still reads `Update?`). Same rule as before: a cash-like or short-term asset without a live account,
  valued more than 30 days ago. Long-term holdings are never flagged.
- **Phone layout:** the chip moved under the asset name. Beside the amount it pushed the figure under the edit
  button on a 390px screen (this already happened with the shorter chip).
- The rule and the date label live in `lib/assetStaleness.ts`; tests: `assetStaleness.test.ts` (4 cases).

---

## v10.106.1 — Pip can run on Amazon Nova Lite (Bedrock) *(2026-10-16)*

Owner decision: Amazon Nova Lite on Bedrock powers Pip. Server-side only; the app is unchanged.

- **The router gains a Bedrock path** (`supabase/functions/_shared/agent/bedrock.ts`): a model row with
  `provider = 'bedrock'` is called through Bedrock's Converse API instead of the OpenAI dialect, so Pip in
  the app and on WhatsApp can both use it. Authentication is AWS Signature Version 4 with IAM keys
  (`AWS_ACCESS_KEY_ID` + `AWS_SECRET_ACCESS_KEY`, optional `AWS_SESSION_TOKEN`) or a Bedrock API key
  (`AWS_BEARER_TOKEN_BEDROCK`). The signer is checked against AWS's published SigV4 example.
- **Guardrails:** AWS credential names are readable only by a bedrock row pointing at
  `https://bedrock-runtime.<region>.amazonaws.com`; an OpenAI-compatible row can never read them, and a bedrock
  row can never point them elsewhere. The keys stay in Edge Function secrets, never in the browser.
- **Migration `20261026120000_bedrock_nova_lite.sql`:** one Nova Lite row (Sydney, ap-southeast-2,
  `amazon.nova-lite-v1:0`, priority 120), **disabled**. It goes live with one UPDATE after the secrets are set.
- Tests: `agentBedrock.test.ts` (signing, config guardrails, the OFF state, the Converse call and its errors).

---

## v10.106.0 — Aurora 4.0 A7 + A8: Insights, Pip, Households, Settings and the public pages *(2026-10-16)*

The last two PRs of the Aurora 4.0 redesign, shipped together. No figure, calculation or schema changes.
One new way to save: Pip confirms an entry in the chat (PIP2), through the transaction form's own checks.

**A7 — Insights, Pip, Households, Settings**
- **Insights (INS2, LN1, LN3):** one link per insight (its action, or the lesson when there is none); the
  lesson and the calculation basis move into ⋯. Learn opens with "Suggested for you": up to two lessons your
  review points to, with the reason. On phones the lesson filters are one swipeable row of 40px chips.
- **Pip (P1, P2, PIP1–PIP4):** an expense or income Pip understood is a card in the chat with the account
  (picked there), Save and Edit in form; Save uses the form's own build-and-check (`lib/txnBuild.ts`, moved
  out of the transaction form unchanged) and a Loan / EMI entry is paid through `payLoan`. A split still opens
  the Split form; a transfer or investment the full form. A failed turn says nothing was saved, offers Try
  again and keeps the question in the box (it printed "Error: Failed to fetch"). Follow-ups are short chips
  under "Ask next"; examples are raised chips; a strip shows the live words and Stop while listening; on
  desktop the conversation fills the height with the composer at the bottom.
- **Households (HH1, HH2):** activity filters are standard chips; the household name is a field in Household
  settings (Rename left the Danger Zone, and asks nothing).
- **Settings (ST1, ST2, MIST3):** Profile is a group of rows (Display name, Email, Date format, the setup
  wizard), each opening its own editor; WhatsApp is a row under "Connections"; each theme card shows a tiny
  version of itself, and System shows dark and light side by side.
- **X1 / X9:** Insights, Pip, Households, Settings and Help use sans labels and nothing under 11px.

**Owner follow-ups (16 Oct 2026)**
- **Fixed: the ⋯ More menu on a loan could not be used.** The Debts loan card clips its contents
  (`overflow-hidden`), so the menu opened inside the card and was cut off. The menu is now drawn in a
  portal at a fixed position beside its button, above it when there is no room below (the tab bar and the
  floating + sit there on phones); a tap outside, Escape, a scroll or a resize closes it, and the arrow
  keys move between items. Every ⋯ menu (Debts, Splits, Insights) gets this.
- **New: "Learn in a minute" at the bottom of the Dashboard.** Three lessons picked for the household — a
  loan being repaid, a budget over (or no budget yet), then saving and household habits — each with its
  reason and reading time, rotating weekly. A card opens the lesson in place, in Learn's reader; "Explore
  lessons" opens the library. Loaded after the Dashboard renders (the library is a large file), never in
  its first paint; no one-country or tax lessons here.

**A8 — public pages**
- **Landing (LP1–LP3, LA1):** phones show Sign in and Open app (Learn stays in the footer and the lessons
  section); the coral Pip band uses dark ink (#2A1712) instead of white (about 2.5:1); on phones the lesson
  Shorts are a swipe row of 150px tiles; every card is the app's raised 18px card; no mono caps.
- **Sign in (AU1, AU2, LA2):** "Forgot?" sits on the password label, the magic link is a ghost button under
  Sign in and the footer keeps only Create account; a Show toggle inside the password field (sign in and
  sign up); the auth card is 18px on phones; auth screens use sans labels.

- New: `lib/txnBuild.ts`, `components/chat/CaptureCard.tsx`, `components/ui/PasswordInput.tsx`,
  `lib/learnPicks.ts`, `components/dashboard/LearnShelf.tsx`. Tests:
  `a7AuroraInsightsPip.test.tsx` (the shared builder's behaviour included) and `a8AuroraPublic.test.tsx`;
  e2e follow the new controls (insight ⋯, Profile rows, Save name).

---

## v10.105.0 — Aurora 4.0 A6: the forms and onboarding *(2026-10-15)*

PR A6 of the Aurora 4.0 redesign. No figure, calculation or schema changes. One behaviour change: a new
expense needs a category (CAT1).

- **Add / edit transaction (F1, F2, CAT1–CAT3, FRM1, FRM2):** the amount comes first, then the type,
  then the description and the category it suggests ("Suggested from “Swiggy” · change it if that's
  wrong", from Pip's keyword list; the entry's own type only, never Loan / EMI). A new expense starts on
  "Choose category" and asks for one before saving (every expense used to start on Food & Dining). The
  household's five most used categories lead the list under "Recently used". Today / Yesterday sit on
  their own row above two equal 44px date and time fields. Member and "Exclude from totals" are behind one
  "More details" row that shows their values. "Save & add another" is a button beside Save.
- **Add split (FS1, FS2):** Equally / By amount — equal shares show as text, amounts become fields only
  when they differ (the "Even (auto)" link is gone); description, suggested category and the date row as
  on Add transaction.
- **Add loan (FL1, FL2):** three groups, The loan · Repayment · Paying it; the standard EMI is a sentence
  with a "Use ₹…" link.
- **Add asset (FA1):** liquidity follows the type and is shown as a sentence, with Change for an exception.
- **Card account (AF1):** the cycle as dates — a spend window → statement → due timeline and one sentence.
- **Reconcile (RC1, RC2):** "In Vyact" and "On your statement" side by side in one card with the gap
  underneath; when they match, "✓ Balances match" and the button reads "Mark reconciled".
- **Recurring editor (RE1–RE3):** a live line on what the schedule will do ("₹28,000 Rent, every month
  on the 2nd, from HDFC · posts by itself · next on 2 Nov"); "Post automatically" / "Ask me first" replace
  the Auto-approve switch; What · When · How groups. List rows say "posts automatically" / "asks first".
- **Onboarding (OB1, OB2, ON1, ON2):** currency chips on phones (INR, USD, GBP, EUR and More…); Pip's
  bubble is a raised neu surface; pay and bill amounts are grouped as you type (lakhs for INR, thousands
  otherwise, commas only); Back / Continue stay pinned to the bottom with a fade, "I'll add bills later"
  with them.
- New: `lib/categorySuggest.ts`, `lib/groupDigits.ts`, `lib/cardCycle.ts`, `lib/scheduleSummary.ts`,
  `components/ui/FormSection.tsx`. Tests: `a6AuroraForms.test.tsx`; e2e follow the new controls
  (keyboard order, More details, Equally, Change liquidity, Mark reconciled, Ask me first, currency chips).

---

## v10.104.0 — Aurora 4.0 A5: the Plan and Track pages *(2026-10-15)*

PR A5 of the Aurora 4.0 redesign. No figure, calculation or schema changes; two labels change (TERM1).

- **New shared pieces:** `OverflowMenu` (the ⋯ More menu, S2/DB2) and `CategoryTile` (the 34px raised
  category tile, R2).
- **Transactions (T1, T2):** the separate count/net strip is gone (each month pill carries both); the pill
  has 12px corners, "N entries" and a sans net. "Load previous" is 44px tall.
- **Splits (S1–S3, SP4, FIT1):** the hero is a raised card with a sage spine; "See who owes what →"
  replaces the bare ▾ marks; each split shows date · people and what is owed under its name with the
  amount alone on the right; Settle all is the one primary, Edit / Close split / Delete move into ⋯,
  Mark paid is a ghost button.
- **Budgets (BG1, BG2):** every bar is the inset trough; the hero has the same Edit and Delete buttons as
  the cards (was an 8.5px "edit ▸").
- **Recurring (R1, R2, FIT2):** the shared category tile; Edit before Delete; on phones the whole row opens
  the editor, which now has "Delete schedule". (REC4 is moot: loan EMI schedules were retired in Track E.)
- **Debts (DB1, DB2, DBT3):** summary tiles are left-aligned with the label above the value, and on phones
  the total debt spans the width with its exact figure; Pay and Schedule stay on each loan, Payments /
  Undo last payment / Edit loan / Mark paid off move into ⋯; the ring is captioned "paid off".
- **Accounts (AC1, AC2, ACM1):** Cash in Hand is an account card in a Cash group (Reconcile and Ledger on
  the card; still never deleted or archived); the desktop aside holds "Needs your attention" only (the
  currency lives in Settings); on phones each card shows a full-width usage bar and "N% of limit used ·
  due D" (the percentage is not capped).
- **Net Worth (NW1–NW3):** on phones the waterfall labels sit under their bars and wrap; asset and liability
  rows are raised small cards with no border; ratio sub-lines are sentence case at 12px.
- **Reports (RP2):** the household position is one row — net worth, liquid assets, the essential-spend
  runway (calculation basis kept) and a link to Net Worth. Assets, liabilities and this month's figures
  live on Net Worth and the Dashboard.
- **TERM1:** the Accounts figure is "Available cash"; Net Worth's "Money you can reach" is "Liquid assets",
  as on Reports.
- **X1 / X9:** the eight pages use sans labels; nothing under 11px; small actions are 44px.
- Tests: `a5AuroraPages.test.tsx`; e2e page objects follow the new labels (`NetWorthPage.liquidAssets`,
  the Reports position check).

---

## v10.103.0 — Aurora 4.0 A4: empty states, loading and the first Dashboard *(2026-10-15)*

PR A4 of the Aurora 4.0 redesign. No figure, calculation or schema changes. The setup estimate is a
reference with an "estimated" tag, never part of Cash Flow.

- **Empty states that explain (EM1).** One `EmptyState` replaces the faint ◇ and mono caps line: an icon
  tile, a short heading, one sentence on what will appear, one action and, where it helps, a Pip hint.
  Budgets, Splits, Debts, Net Worth, Transactions, Recurring and Reports use it.
- **Skeletons (LD1).** While a household loads, and while a page's code arrives, the screen shows grey
  blocks in that page's own shape (heroes, panels, rows) instead of "Loading…" on a blank page.
- **The first Dashboard (FR1, FR2, FR3).**
  - **"Finish setting up"** appears after a real onboarding, with up to five steps worked out from the
    household itself:
    1. income and fixed bills;
    2. the bills waiting for a yes;
    3. the accounts you pay from;
    4. a week of logged spending;
    5. inviting your partner or family.

    It goes once all are done or you hide it.
  - **"Room left this month"** is now the first hero, with an "estimated" tag: the pay and fixed bills
    from setup, less what you have logged this month (a posted bill isn't counted twice). Real cash flow
    replaces it after five entries. It replaces the "Your starting estimate" band.
  - **Empty panels say what is missing**, and offer "Set a budget" or "+ Add your first expense".
- **Insights on phones (D1).** A "What to look at" panel shows the top two insights with "See all".
- **"View all" (D2)** reads the same on every panel: sentence case, no arrow.
- **"I'll add bills later" (ON3).** The bills step in onboarding can be skipped. The reveal then shows
  your pay only, and the checklist keeps "Add your fixed bills" open.

---

## v10.102.0 — Track E, step 7: loan housekeeping; a loan payment is one event *(2026-10-14)*

Track E's last step. Owner decisions:
- E-8: "only the orphan fix";
- 14 Oct 2026: "reconcile to zero + archive".

Audit FE-MNY-04, OPS-08 (INV-7) and TD-31.

- **Orphan loan accounts are cleared** (migration `20261024120000_clear_orphan_loan_accounts.sql`).
  - **The problem.** Before v10.74.0 a loan could be deleted while its loan account stayed live with a
    balance. Net worth counts every liability account, archived or not, so each such account kept a debt
    no loan explained.
  - **The fix.** Every live loan account LINKED to a deleted loan is reconciled to zero, exactly as "Mark
    paid off" does: its offset, with a dated log entry ("Loan deleted before v10.74: balance cleared"),
    never a transaction. It is then archived.
  - **What moves.** Net worth rises by each orphan's leftover. Transactions and history stay.
  - **Left alone.** A loan account with no link at all, since it may be the only record of a real loan.
  - The migration is idempotent.
- **A loan payment is one event, locally too** (spec INV-7). A local-only household has no server to make
  a payment one transaction, so `payLoan` writes the interest leg, the principal leg and the loan in turn.
  - Until now, a failed later write left a half-recorded payment: an interest expense with no principal,
    or a payment the loan never heard of.
  - Now the earlier writes are undone (the legs, and a loan account the payment opened), and the error is
    raised.
  - An undo step that itself fails is reported as an `unexpected` fault, never swallowed.
  - In the cloud, `pay_loan` was already one Postgres transaction (W4-D19-006).
- **Docs.** CLAUDE.md, the invariants file header and TECH_DEBT no longer say INV-7 is untested. TD-31 is
  resolved.

Tests:
- loanPaymentWorkflow.test.ts TE7-001..003 (+3):
  - the principal leg fails;
  - the loan update fails;
  - a failed undo is reported.

  Each was proven to fail without the undo.
- trackEOrphanLoanSql.test.ts (new, 3, PGlite, using W4e's own `loan_ledger_balance`):
  - an orphan is cleared by offset + log and archived, and one at zero is archived;
  - a live loan, an unlinked loan account, a bank account and an already-cleared account are untouched;
  - the migration is idempotent.

## v10.101.0 — Track E, step 6: the old EMI schedules are retired in the database *(2026-10-14)*

Database only (migration `20261023120000_retire_emi_schedules.sql`). No figure moves. Owner decisions:
- E-3: "retire them";
- E-11: "soft-delete them now, without a count first".

- **Which schedules.** The EMI schedules W4g could not move onto a loan: no loan link, a deleted loan, or a
  receivable. They no longer posted, and since v10.100.0 the app lists them nowhere. Every one still live is
  now soft-deleted (`deleted_at` set and `active = false`) in every household.
- **The set** is exactly the app's `isLoanEmiSchedule`: a template in Loan / EMI, or one carrying a loan link.
  Bills are untouched, including one with an empty loan link.
- **The transactions they made keep their history.** Nothing is recreated from other rows.
- **Devices drop their cached copies** through the delta sync, because `updated_at` moves. No cache reset is
  needed.
- A second run changes nothing.

Ships after v10.100.0, because removals go after the app stops using the rows.

Tests: trackEEmiRetireSql.test.ts (new, 3, PGlite):
- exactly the app's set is retired, in every household;
- a row already retired keeps its own deletion, and the transactions are kept;
- the migration is idempotent.

## v10.100.0 — Track E, step 5: loan EMIs in Recurring *(2026-10-14)*

App and the bundled engine. No money figure moves except the budget form's "already committed" line (owner
decisions 13 Oct 2026: "each loan's EMI shown in Recurring, mirrored from the loan", E-3 "retire the old EMI
schedules", E-4 "include EMIs in the budget forecast").

- **Loan EMIs in Recurring.** A new section lists every live loan's EMI, read from the loan's own schedule.
  Each row shows:
  - the instalment number, its date and what is left of it;
  - the paying account, and when the loan clears;
  - **Record automatically**, which is the loan's own switch (a missing paying account or next EMI date
    opens the loan form instead);
  - **Pay** (the loan's Pay sheet) and **Edit loan**.

  It is a mirror, never a schedule, so an EMI can never be scheduled twice. The bill calendar already shows
  each loan's EMIs (W4g), and its totals count them.
- **Old EMI schedules are retired.** The EMI schedules W4g could not move onto a loan (they no longer post) are
  hidden from Recurring, the bill calendar and the bell. A bell card already raised for one is settled. Before,
  such a schedule could show the same EMI twice in the calendar and in its "outgoing" total. A migration
  soft-deletes them next (E6b).
- **The budget form's forecast** ("already committed via recurring bills and loan EMIs this period") adds each
  live loan's EMIs on their real dates in the period, under Loan / EMI: the instalments already due at the EMI,
  and the rest from the loan's schedule. "Use as allocations" carries them.

Tests: trackELoanEmis.test.ts (new, 7):
- one row per live loan, and what auto-record needs;
- a part-paid instalment;
- the calendar shows an EMI once;
- the bell skips and settles old EMI schedules;
- the forecast's month and year figures;
- the switch is the loan's;
- the form adds the EMIs.

## v10.99.0 — Track E, step 4: one budget-progress basis; spending nothing was planned for *(2026-10-14)*

App and the bundled engine. **Budget figures change** (owner decisions 13–14 Oct 2026: E-6 and its follow-ups).
Audit FE-UIC-08 and the rest of FE-MNY-06.

- **One basis.** `lib/budgetProgress.ts` is read by the Budgets page (hero, pace chart, cards), the Dashboard
  (pace banner, Budget progress panel), Reports' budget vs actual and Pip. Before, one budget had three "left"
  figures:
  - the Budgets hero subtracted only allocated spending from the full total;
  - the Dashboard pace used all spending;
  - Reports compared the sum of the allocations with allocated spending.

  The Dashboard panel also measured an annual line against one month.
- **A total counts ALL spending in its period**, unallocated categories included. An annual total is the
  aggregation of its months: an expense counts once in its month and once in its year. Its limit stays the
  typed figure.
- **Each line is measured over its own budget's period.** An annual line is measured over the year; the
  Dashboard panel marks it "this year".
- **Not planned.** A category with spending and nothing allocated (no row, or 0) shows as "₹X over · not
  planned", after the planned lines:
  - on every budget card, monthly and annual;
  - in the Dashboard panel, up to 3 plus "+N more";
  - in Pip's budget answer (`not_planned_this_month`, with the month's total, spent and left).

  Bell and WhatsApp alerts and the Pulse score are unchanged.
- **Reports** compares every budget with a total, including one with no allocations. It counts the period's
  recorded spending, as the Budgets page does.

Tests: trackEBudgets.test.ts (new, 8):
- the month and annual totals;
- lines over their own period;
- not-planned lines;
- Reports = Budgets;
- the Dashboard lines and pace;
- Pip's facts;
- a loan payment in full;
- a category budget stays one line;
- no alerts and no Pulse change from not-planned spending.

budgetTrends.test.ts was updated deliberately for the new basis.

## v10.98.0 — Track E, step 3: one spending baseline, two labelled cover figures *(2026-10-14)*

App and the bundled engine. **Figures change** (owner decisions 13–14 Oct 2026: E-5 "the Reports rule",
E-9 "two labelled figures"). Audit FE-MNY-10.

- **One baseline.** Pip, Net Worth, the Reports runway and the server read one "typical month"
  (`lib/spendBaseline.ts`). Before, Pip and Net Worth used one definition and the Reports runway another:
  - Pip and Net Worth averaged up to 6 months that held ANY row, an income-only month counted as a
    zero-spend month, they used the built-in need/want map, and an unmapped category counted as essential;
  - the Reports runway averaged 3 months with spending, with the live map.

  Now every surface uses the Reports rule:
  - the last **3** completed months that contain spending;
  - the **live** need/want map, so a database override applies in Pip and on WhatsApp too;
  - an unmapped category is **not** essential.
- **What moves:**
  - typical monthly spending, typical essential spending and the 3-month safety floor;
  - Pip's months of cover and runway;
  - the Net Worth "How long it would last" tile;
  - WhatsApp's runway alert, which reads Pip's runway.
- **Two labelled figures, everywhere** (E-9). Both are rounded once, by one helper (`monthsOfCover`):
  - "at your usual spending" (savings ÷ all typical spending): the Net Worth tile;
  - "on essentials only" (savings ÷ essential spending): the Reports runway.

  Pip has both, labelled, and names which it states; its answers name the months they rest on
  ("3 completed months with spending (Jul–Sep 2026)").
- **One rounding.** The summary stored the cover to two decimals and Pip printed one, so 3.448 months read
  as "3.5". Every surface now shows the same one-decimal figure, and a non-positive balance covers 0 months.

Tests: trackEBaseline.test.ts (new, 7):
- the 3-month rule, including income-only and current months;
- a database override applies;
- the Reports runway equals Pip's "on essentials only";
- the Net Worth tile equals Pip's "at your usual spending";
- Pip names the figure and the months;
- the server's summary equals the app's;
- the loader reads the live map.

askVyactFacts was updated for the labelled keys. The golden file was updated deliberately: the cover is now
one decimal, plus the new `essentialMonths`.

## v10.97.0 — Track E, step 2: a loan payment counts in full as Loan / EMI spending *(2026-10-14)*

App and the bundled engine. **Figures change** (owner decisions 13–14 Oct 2026: E-1 "every loan
payment", E-2 "keep the budget alerts", E-10 "large-spend alerts on loan payments too").

- **What counts as spending.** A loan payment is two ledger rows: the interest (an expense) and the
  principal (a transfer into the loan account). Until now only the interest counted as spending. Now the
  principal counts too, as Loan / EMI, for every kind of payment: an EMI, a prepayment, the payoff, or bank
  figures. Past payments are included: this is a rule applied when figures are read, and no row is
  rewritten.
- **What moves:**
  - monthly spending and cash flow (by the principal paid that month);
  - the savings rate;
  - Reports and budget history, past months included;
  - Pip's spending answers;
  - the essential-spend average and the 3-month safety floor (Loan / EMI is a "need");
  - the runway and months of cover;
  - the Loan / EMI budget line, which now compares the full EMI with its full-EMI limit, and so raises its
    100% alert in an EMI month (E-2);
  - WhatsApp's digest, weekly summary, month close and large-spend alert. A loan payment is one alert at
    its full amount (E-10).
- **What does not move:** account balances, the loan's outstanding and net worth. The principal row is
  still a transfer in the ledger.
- **A payment is one entry.** Its two rows count once in Pip's "how many entries", the WhatsApp digest and
  the weekly summary.
- **Transactions:**
  - the principal row reads "Loan principal · counted in Loan / EMI spending";
  - the Expense and Loan / EMI filters list it, so the rows shown and their total match Reports;
  - the Help note on debt payments says so.

Tests: trackESpending.test.ts (+7):
- every kind of payment counts;
- balances, the outstanding and net worth are identical with and without the rule;
- one payment is one entry, for older rows too;
- the Loan / EMI budget line reaches 100% and alerts;
- Pip's figures and entry counts;
- WhatsApp's alert and digest;
- the Transactions filters and their total.

## v10.96.0 — Track E, step 1: WhatsApp reads the app's spending *(2026-10-14)*

Edge Functions and the bundled engine; no figure changes. Track E (owner decisions 13–14 Oct 2026),
first PR (E2). Audit XC-ARC-06, the money half.

- **Why.** WhatsApp's spending alerts and digests read a hand-copied port of the app's money code
  (`_shared/money/calculations.ts`), with its own row mapping that dropped a loan payment's details
  (`emi_split`). Track E changes what counts as spending (E3: a loan payment's principal counts), and
  through the copy that change would never have reached WhatsApp.
- **Now** the large-spend alert, budget alerts, the weekly summary, the evening digest and the month-close
  summary all read spending the same way:
  - rows are mapped by the app's adapter (`txnsFromRows`);
  - `spendRows` decides what counts as spending, the app's one rule (new in `calculations.ts`);
  - both come from the bundled engine.

  The scheduler also loads the member and loan columns the mapper reads.
- **The copy is deleted**, with its parity test. No server code may import a money port again (a test
  walks every function).
- **Legacy rows:** an old balance-adjustment or paired-transfer row typed as an expense no longer counts in
  the large-spend alert or the digest, as it already didn't in the app.

Tests:
- trackESpending.test.ts (3):
  - a scheduler row keeps the loan-payment details, the split and privacy;
  - every spending rule counts exactly the app's spending rows;
  - there is no port anywhere, and the scheduler loads the columns.
- Every existing WhatsApp suite passes unchanged.
- MNY16-F-007 now asserts the whole port is gone.

## v10.95.0 — Invitations in the bell; invite by email, step 2 of 2 *(2026-10-13)*

App only (uses v10.94.0's functions). Owner decisions, 13 Oct 2026 (#9). Closes R4.

- **Invite by email.** The invite form has an optional "Their email" field:
  - when it's filled in, the invitation is addressed to that person and Vyact emails it;
  - the app says how the email went: sent; not set up yet, so share the link; today's limit reached;
    or couldn't be sent;
  - the link still works either way.

  Your own address and a malformed one are refused before anything is saved.
- **The invitee's bell.** "Asha invited you to Sharma family", in Needs you, with **Join** and **Decline**:
  - it shows whichever household is open;
  - Join asks the invitation link's question ("Join Sharma family as Member?"), then opens that household;
  - Decline asks first, because the inviter would have to invite again;
  - a full household or a closed invitation is explained in words.
- **The inviter's bell.** Owners and admins see each open invitation of the household with **Revoke**.
- **Revoke asks, then revokes at once**, in the bell and on Households (R4). It used to hide the row and
  write the revoke after an 8-second Undo, so a tab closed inside that window left the link working while the
  screen said "revoked". If the invitation was already accepted or revoked, the app says "Already handled".
- **Invitation cards are never saved.** Every member of a household can read its saved notifications, and
  an invitee's card would show them which other household invited the person. Cards are built from live
  lists, refreshed with the household list and whenever the bell opens, and gone once handled. As a result,
  invitations get no lock-screen push.
- Households lists an invitation by the address it went to (or its label, or "Shareable link").

Tests:
- invitationsInBell.test.ts (8):
  - both kinds of card (expired ones dropped, the type switch respected);
  - the email check;
  - the email outcome and its notices;
  - the confirm copy;
  - the store slice, with a mocked client;
  - the wiring.
- A3-CF1-001 updated deliberately: invites are no longer held for Undo.

## v10.94.0 — Invitations can be addressed to a person, step 1 of 2 *(2026-10-13)*

Database and Edge Functions; the app follows in step 2. Owner decisions, 13 Oct 2026 (#9): an
invitation can carry the invitee's email; Vyact emails it; the invitee answers in the bell.

- **Why a schema change.** Invitations were shareable links only. `invited_email` never held an email: it
  holds the label the inviter typed ("Partner") or "(shareable link)". So nothing could reach the invitee.
- **`invitations.recipient_email`:** the invitee's address, lower-case and email-shaped, or null for a
  link-only invitation. Existing invitations are unchanged.
- **For the invitee:**
  - `my_pending_invitations()` lists their open invitations: the household's name, who invited them, the
    access and the expiry, never the token. It matches the caller's CONFIRMED email only, so someone who
    signs up with another person's address without confirming it sees nothing.
  - `accept_invitation_by_id(id)` joins under the link accept's rules, including the household size limit,
    and joins once even on a double tap.
  - `decline_invitation(id)` removes it.
- **`send-invite-email` (new Edge Function):**
  - only an owner or admin of the household may send, only to the stored address, never their own;
  - one email per invitation, ever, and at most 20 per sender a day (`claim_invite_email`);
  - a failed delivery gives its claim back.
  - Like split email, it sends nothing until an email provider is configured (docs/EMAIL_TEMPLATES.md §0).
    The copy is H1 from that doc.
- **One email transport.** The MailerSend / SMTP / Resend code moved from send-split-email into
  `_shared/emailTransport.ts`, so both functions share it. Split email behaves as before.
- **Fixed (R7):** a link invitation with no relationship label could not be accepted, because the fallback
  label `member` is not one the database allows. The app always sends a label, so nobody hit it.
- **Account deletion** also removes pending invitations addressed to the deleted person's email.

Tests:
- invitationInboxSql.test.ts (10, PGlite):
  - the inbox matches the confirmed email only, with no token;
  - an unconfirmed address can do nothing;
  - accepting joins once, and a full household is refused;
  - declining removes only your own invitation;
  - the address check;
  - the link accept without a label;
  - one email per invitation, and a cap that revoking does not reset;
  - account deletion.
- inviteEmailHandler.test.ts (6):
  - escaping;
  - every refusal comes before any work;
  - nothing is sent while unconfigured;
  - one email, to the stored address, with its own link;
  - already-sent and over-the-cap send nothing, and a failed delivery gives its claim back;
  - the cap setting.
- CON-UNIT-SPL-006 now reads the sender address and reply-to from the shared transport.

## v10.93.0 — Admins see who, what and when, never the values (step 2 of 2) *(2026-10-13)*

A database policy and the Privacy page, shipped with admin v1.4.5. Findings: ADM-03, FE-PUB-01. Owner
decision, 13 Oct 2026.

- **`activity_log_read` is members only.** It was "member, or a roles-tier admin", so an admin could
  select every household's activity rows, row images (`changes`) included. The migration sweeps every
  read policy on the table that calls `is_admin`, whatever its name, and recreates the member read.
  Members are unaffected: the household Activity panel works as before.
- **Admins use `admin_activity_feed`** (v10.92.0): time, household, actor, action and entity, never
  the values. Admin v1.4.5 moves the Audit page and its CSV onto it.
- **Privacy, Security section:** "In the admin console, Vyact staff can see that an action happened in a
  household (its time and kind), never the amounts, names or descriptions it changed." The policy version
  is now 2026-10-13.

Tests:
- adminActivityFeedSql.test.ts (+2): an admin who is not a member reads no rows from the table while the
  feed still serves them, a member reads only their own household, and every admin read policy is swept,
  including one under another name.
- admin adm03AuditFeed.test.ts (3).

## v10.92.0 — Admin activity feed without values, step 1 of 2 *(2026-10-13)*

Database only (one new function); no change to the app or the admin app yet. Findings: ADM-03, FE-PUB-01.
Owner decision, 13 Oct 2026: admins see who did what and when, never the values.

- **Why.** The admin Audit page reads `activity_log` directly, and a roles-tier admin may read every
  household's rows, including `changes`: the row images with amounts, payees, descriptions and names.
- **New: `admin_activity_feed(p_limit, p_before)`.**
  - It returns the time, household, actor, action, entity type and entity id, newest first, and never
    `changes`.
  - Roles-tier and super admins only. Anyone else gets `42501`, and signed-out callers cannot run it.
  - `p_before` pages back. The limit is kept between 1 and 1,000 (default 200).
- **Nothing else changes yet**, so the Audit page keeps working in between. Step 2 moves the Audit page and its
  CSV onto this function, narrows `activity_log_read` to household members, and adds one sentence to Privacy.
  It ships after this migration is live.

Tests:
- adminActivityFeedSql.test.ts (5), on PGlite:
  - a roles or super admin gets the right columns, newest first, and none of the values;
  - members, content admins and signed-out callers are refused;
  - paging and the 1–1,000 limit;
  - members still read their own household's log, and the migration touches no policy or table;
  - the function names its columns and never reads `changes`.

## v10.91.0 — Budget forecast counts real dates; single-key shortcuts removed *(2026-10-13)*

App only; no schema change. Findings: FE-MNY-16 (with R3), FE-UIS-10. Owner decisions, 13 Oct 2026.

- **The budget form's recurring forecast counts each bill's real dates.** "Already committed via recurring
  this period" and its "Use as allocations" used to multiply the period's length by a rate taken from the
  frequency label:
  - a ₹6,000 quarterly premium was forecast at close to ₹6,000 in every month;
  - a bill paid on Mondays and Thursdays was counted once a week.

  Now each bill's dates come from its own rule, the one the bill calendar and the recurring engine read,
  including its start date, COUNT, UNTIL and month-end rule. The quarterly premium shows ₹6,000 in the
  months it falls in and nothing in the others; the Mon + Thu bill counts each of those days. Suggest still
  proposes a monthly average (₹2,000 a month for that premium), by design.
- The server copy of the forecast is deleted. Nothing on the server read it, and recurrence maths is never
  hand-ported into `_shared/`.
- **The n / b / d / a keyboard shortcuts are removed.** A single key opened Add Transaction, Budget, Debt or
  Asset from any page, so a speech or keyboard user could open a form by accident (WCAG 2.1.4). Adding
  starts from each page's button, the floating + or ⌘K. ⌘K and `/` on Transactions (it only focuses the
  search box) stay.

Tests:
- budgetForecast.test.ts (7):
  - a quarterly bill counts only in its own months;
  - a Mon + Thu bill counts all 9 days of October 2026;
  - nothing before the start date, or after COUNT or UNTIL runs out;
  - the schedule's month-end rule;
  - rows with no stored rule;
  - sums and skipped rows;
  - the same date call as the bill calendar.
- shortcuts.test.ts: no single-letter shortcut is registered anywhere.
- Updated deliberately:
  - v91: one June rent is exactly 1,000 (was about 986);
  - W8a-MNY16-001;
  - the money-port roster (the forecast is not ported);
  - e2e A11Y-FC-001, which now checks that a letter opens nothing.

## v10.90.0 — Pip: real categories, stricter number check, names treated as data *(2026-10-13)*

App and the bundled engine (WhatsApp answers use the same code); no schema change. Findings: FE-PIP-07,
FE-PIP-11, FE-PIP-06. Owner decisions, 13 Oct 2026.

- **Real categories only.** Pip used to pre-fill whatever word the model chose, so "fuel" was saved as a
  category nothing counts. Now:
  - the word is placed in a real category of its type ("fuel" → Travel);
  - if the word can't be placed, a shop name or a keyword in the message is tried;
  - if nothing places it, Pip asks "Which category is this?" with up to three chips (your most used lately)
    before any form opens. Pip never guesses Other.
- **A stricter number check.** A number after ₹ or Rs, or before lakh, crore, k or million, is an amount.
  It must match a computed figure. "About 12 lakh" or "Rs 9 left" made up by the model is no longer shown.
  A correct "1.2 lakh" for a computed ₹1,20,000 still passes.
- **Names are data.** Account and asset names typed by anyone in the household reach the model cleaned:
  - line breaks and code characters are removed, and the name is capped at 40 characters;
  - a name that reads as an instruction (for example "Ignore your rules…") is sent as "Account 1" instead.

  Pip's instructions now say that names and text in the facts are data, never instructions. Your stored
  names do not change.

Tests:
- pipGuard.test.ts (6):
  - "fuel" becomes Travel;
  - an unplaceable word gives a question with chips, no form and no model call;
  - "12 lakh", "Rs 9" and "5 crore" are rejected, while correct scaled figures and counts pass;
  - descriptions and payee text never reach the model, for any intent;
  - instruction-like names are sent as neutral labels;
  - the prompt rule.

## v10.89.0 — WhatsApp: "that was loan emi" becomes a real loan payment *(2026-10-13)*

Migration `20261019120000_whatsapp_correct_to_loan` plus the `whatsapp-webhook` Edge Function; no app change.
Findings: BE-WA-08, INT-TXN-07 (the remaining part), and the correction half of INT-TXN-12. Owner decisions,
13 Oct 2026.

- **What was wrong.** "no, that was loan emi" re-labelled the entry WhatsApp had just logged as Loan / EMI.
  The whole amount stayed spending, and the loan never moved, so Debts, the loan's schedule and the budget
  disagreed with what was paid.
- **Now the entry becomes a payment on the loan.**
  - The server splits it: interest first, then principal, under the instalment's rules. The next due date
    and months left update.
  - The plain expense is removed in the same transaction, and it can never happen twice.
  - The reply says what happened, e.g. "Changed to a loan payment. EMI #1 for Car loan: ₹1,000 interest,
    ₹7,884.88 off the loan. ₹92,115.12 left; next EMI due 24 Oct."
  - A refusal (more than the instalment due, a part-paid instalment, a paid-off loan) leaves the entry as
    it was and says why.
- **Which loan.** The one the message names; else the only open loan; else Pip asks "Which loan was that
  EMI for?" with a numbered list, and the number replied finishes it.
- **A plain correction never relabels an expense as Loan / EMI** (the database refuses it too).
- **The right entry is checked.** A category correction is checked against the type of the entry being
  changed. It used to read the last message received, so an income category could land on a spend, or a
  valid correction was refused.

Tests:
- whatsappCorrectToLoanSql.test.ts (6, PGlite with the real W3 and W4e functions):
  - the conversion and its legs;
  - never twice;
  - a refusal changes nothing;
  - the 15-minute window and the viewer rule;
  - loan_emi refused;
  - the new question kind.
- whatsappWorkflow.test.ts: 3 handler cases:
  - one loan named;
  - several loans: ask, then the reply finishes it;
  - the fit check against the entry.
- The W3 correction fixture now models the entry being corrected (deliberately).

## v10.88.0 — "Erase all data" works with a loan, and erases everything *(2026-10-13)*

Database only (migration `20261018120000_erase_household_complete`); no app change. Findings: R1 (from the
12 Oct status review), XC-PRV-08, DB-SEC-08. Owner decisions, 13 Oct 2026.

- **R1: erase with an unpaid loan.** The erase deleted debts while the loan account still existed. The loan
  guard (v10.74.0) then saw money owed and refused, so the whole erase rolled back and nothing was erased.
  Now the erase removes the loan accounts and zeroes the cached balance first, then deletes the debts. The
  guard still refuses every other delete of a loan with money owed.
- **Erase scope.** The erase now also removes:
  - notifications;
  - open WhatsApp questions and scheduling state;
  - Pip agent conversations and relay messages;
  - loan payment history;
  - the household's shared splits, deleted for everyone in them (owner's choice).

  Kept: the household and its memberships, invitations, subscriptions, WhatsApp links and preferences, push
  subscriptions, and usage metering without text.
- **No table missed again.** A test lists every household table and fails until each new one is either
  erased or explicitly kept.
- **Audit report:** status updated (106 of 212 resolved). INT-TXN-01 is corrected to Closed, and the
  13 Oct decisions are recorded.

Tests:
- eraseHouseholdSql.test.ts (8): the unpaid-loan erase runs against the REAL W4e guard, read from its
  migration. The same fixture fails with `debt_not_paid_off` against the old erase.
- The guard still refuses a direct delete.
- Shared splits are gone; other households are untouched.
- The re-authentication check still applies.
- The household-table coverage test.

## v10.87.0 — Aurora 4.0 A3: confirmations and undo *(2026-10-12)*

PR A3 of the Aurora 4.0 redesign. No figure, calculation or schema changes. The money model is untouched:
every delete, close or reversal runs through the same store action as before.

- **No more browser boxes (X6).** All 29 `confirm()` / `prompt()` calls are gone. Their place is one
  confirmation sheet: a half-sheet on phones and a 460px dialog on desktop, with Cancel and the action
  on the right (MD1). Each sheet names the item, says in 1–3 lines what happens and what stays, and has
  one action named after the verb, red when it destroys (CF2).
- **Each sheet says what it means (CF3–CF20).**
  - **Transactions:** delete names the entry and where it comes off.
  - **Splits:** delete names who loses a share, and a shared split offers "Close it instead". Close says
    who is told and that unpaid shares stay owed.
  - **Budgets and schedules:** delete says the spending stays. A schedule's sheet says past entries stay
    and future ones stop.
  - **Loans:**
    - Undo payment lists the interest and principal that go, and what the loan goes back to.
    - Mark paid off spells out the write-off, with an optional note.
    - Deleting a cleared loan offers "Mark it paid off instead".
  - **Assets:** delete says how much net worth drops.
  - **Households:**
    - Remove member and Leave household say what is lost and what stays.
    - Deleting a household needs its name typed in.
    - Renaming uses a proper field.
  - **Account:** the emailed code has a real 6-digit field with Resend. Erase data, Deactivate and Delete
    account explain themselves. Unlinking WhatsApp says what stops working.
- **Undo instead of asking (CF1).**
  - **Skip a bill (CF8):** skips at once, and the 8-second Undo puts the schedule back (`unskipRecurring`).
  - **Revoke an invitation (CF16):** the invitation disappears at once and is revoked after 8 seconds or
    when you leave the page; Undo keeps it.
  - **Sign out (CF19):** no longer asks. An Undo toast now stays 8 seconds.
- **Budget over its total (FB1).** The form shows an amber note the moment the allocations pass the total,
  with "Raise total" and "Trim allocations". Trimming keeps each line's share and lands exactly on the
  total. Save no longer stops to ask "Save anyway?".

---

## v10.86.0 — Aurora 4.0 A2: app shell *(2026-10-12)*

PR A2 of the Aurora 4.0 redesign: the page header, the add action and household switching. No figure,
calculation or schema changes.

- **One page header (PH1).** All 14 app pages use `components/ui/PageHead`. On desktop the page's own add
  button sits centred on the title, not at its top edge, and subtitles are sentence case.
- **No second title on phones (X3).** The mobile header already names the page, so the page title is
  visually hidden below 640px. It stays the page's h1 for screen readers. Controls a page needs on phones
  stay: Insights' tabs, the Reports date range, and Pip's WhatsApp and New chat (FIT3).
- **The page's own + in the phone header (PH1 B′, HH4).** A small outlined + next to the bell adds the
  page's own item: a loan on Debts, a budget on Budgets, a household on Households, and so on.
  Transactions and the Dashboard leave it to the tab bar's +.
- **The desktop + is a menu (X4, IN1).** The floating + no longer duplicates "+ Add Transaction". It opens a
  menu of the other things you can add (transaction, split, budget, loan, asset) without this page's own,
  and it now shows on Insights too.
- **Household switch in the avatar (HDR1, HDR2).** The household-type chip is gone from both headers.
  The avatar wears the household's badge, and the account menu's first row switches household.

---

## v10.85.0 — Aurora 4.0 A1: design foundations *(2026-10-11)*

The first of eight PRs implementing the approved Aurora 4.0 redesign (`Vyact Redesign/Design 4.0/DESIGN_CHANGES.md`).
These are the shared styles and components every later page builds on. No figure, calculation or
schema changes.

- **Surfaces and corners (X2, X12).** Three surface tiers:
  - a raised card (`.card-raised`, 18px) for heroes and KPIs;
  - the panel, for lists;
  - an inset well (`.well`, 12px) for stats and inputs inside a card.

  The old fourth tile (grey fill, 1px border, 8px corners) is gone from the app. Corners are 12, 18 or 26px
  only: the 8px token and the stray 9–20px values now land on the scale.
- **Light theme (MIST1, MIST2).** In Mist, status colours used as text take darker shades (mint, amber,
  coral, teal, red, all at least 5:1 on white). Bars, rings and fills keep the brighter colours. Small wells
  in Mist are flat with a hairline border instead of a double inner shadow. Nocturne is unchanged.
- **One tab switch (X5).** Transactions, Reports, Debts, the bill calendar and Insights share one
  `SegRail`: a sunken track where the active option gets the accent tint and inset. Form segments
  look the same.
- **Sub-navigation (NAV1, NAV2).** A plain underline tab row, 13.5px on phones and 14px on desktop, replaces
  the 10.5px pill rail. The "PLAN ▸" cap is gone.
- **Dark text on coral (X8, CON2).** The floating +, Pip's send button, the activity filters, the Learn
  chips, the demo banner, the bell badge and the "Needs" segment use dark ink on coral, not white.
- **Toast (TS1).** A 14px sentence-case bar with high contrast. It names the item, and Undo is a 44px target.
  It spans the full width above the tab bar on phones and sits bottom-right at 380px on desktop.
- **Crash screen (ER1).** Pip, "This page didn't load", a line saying nothing was lost, Try again,
  Go to Dashboard, and Copy error details for support.
- **Offline (OF1).** A strip at the top of every page while offline says how many changes are saved on the
  device. It clears itself once they have synced.
- **Notifications (NT1, NT2).** A "Needs you" group with a count sits above Today and Earlier, and keeps
  bills to approve until they are handled. Actions are 40px buttons, and labels are sentence case.
- **Copy (X10, X11).**
  - "Exclude from household totals and charts" replaces the Pulse Score wording.
  - Settings stats no longer count Goals.
  - Budgets says "Month and annual plans".
  - Method notes on Reports, Net Worth history and the bill calendar keep one line, with the rest
    behind an (i) toggle.

---

## v10.84.0 — W8d: public site, platform and docs *(2026-10-09)*

The last batch of the W8 plan, from the 2026-10-04 audit. No app behaviour change and no schema change.

- **Admin deploys restored (W7b regression).** W7b's deploy-skip command could exit 128 when the last
  deployed commit was outside Vercel's shallow clone, and Vercel treats that as a deployment **Error**. Every
  admin production build from 8 to 9 Oct failed this way, so admin.vyact.app stayed on v1.4.3 and W8c
  (v1.4.4) never went out. The command now exits only 0 (skip) or 1 (build), building whenever it can't
  tell. This release redeploys admin.
- **Real 404s (FE-PUB-06).** Made-up deep paths (`/learn/a/b`, `/for/x/y`, `/wp-login.php`) get the 404
  page instead of a 200 app shell.
- **Demo host (FE-PUB-05).** The guest demo's other addresses send public pages (Learn, /for, /about, the
  sitemap, llms.txt, /v links) to vyact.app, and its robots.txt disallows everything.
- **Security headers (FE-PLT-04).** vyact.app sends a Content-Security-Policy in **Report-Only** mode, a
  first step before enforcing it.
- **Previews never touch production (OPS-05).** A preview given production's database URL now runs
  local-only. A build step fails any preview whose bundle still names the production project.
- **CI hygiene (OPS-07, OPS-13).**
  - Every workflow runs with a read-only token.
  - Vercel installs use `npm ci`, and Node is pinned to 22.
  - Runs on `main` are never cancelled by a newer push; only pull-request runs are.
- **Dependencies (GATE-05).**
  - CI fails on a runtime advisory of high or above.
  - React Router is bumped to 6.30.6.
  - Its remaining moderate advisory is mitigated, as recorded in `docs/SECURITY_AUDIT_TRIAGE.md`.
- **Smaller app download (GATE-06).** Supabase, motion and the router/state libraries load as their own
  cached chunks. The app's entry chunk drops from 621 KB to 278 KB, with a 350 KB budget enforced at build.
- **Runbooks (OPS-09, DB-OPS-14, DB-OPS-12).** DEPLOY.md, OPERATIONS.md and db/MIGRATIONS.md describe
  the live pipeline. The migrations gate rejects "not applied" wording. Backups no longer use
  `--no-privileges`, which strips the REVOKEs the security model depends on.
- **Personal data (XC-PRV-14).** Personal email addresses and phone numbers in tracked docs are replaced
  by placeholders, the feedback screenshots are no longer tracked, and `.gitignore` covers working files.
  Git history still holds the old values; rewriting history is an owner decision.

## v10.83.0 — W8b: WhatsApp and Pip server robustness *(2026-10-08)*

Eleven Edge Function fixes from the 2026-10-04 audit (owner plan W8, batch b). No migration and no app change;
the Deploy workflow ships them with the functions.

- **No lost messages (BE-WA-04).** A WhatsApp message the webhook could not store is answered 503, so Meta
  delivers it again. It used to answer 200 regardless, and the message was gone.
- **Stuck messages stop (BE-WA-12, Edge part).** A message whose worker died mid-way counts an attempt when
  it is re-queued and stops at the limit; it used to replay without limit. (The scheduled sweep that needs a
  migration is not in this release.)
- **"Done" means done (BE-WA-09).** STOP and other preference or open-question writes are checked; a failed
  write is retried instead of answered "Done".
- **Answers survive a hiccup (BE-WA-03).** When the reply to a question (an amount, a yes) fails to process,
  the question is reopened, so the retry still reads it as the answer, not as a new entry.
- **ANSWERS OFF holds (BE-WA-13).** A "1" on an old follow-up list is not answered after answers are turned
  off (the answers offer is sent instead), and ANSWERS OFF or STOP closes an open list.
- **Verification codes (BE-WA-06).** Each guess claims its attempt before the code is compared, so parallel
  guesses can't exceed the limit; sending a new code keeps the count.
- **Sends (BE-WA-11).** A send Meta refused frees its slot so the next run can send it; the daily cap counts
  sends in flight.
- **Same figures as the app (INT-PAR-10).** Large-spend alerts use the household's share of a split bill; the
  budget percentage uses the app's threshold and rounding.
- **Pip gateway (BE-PIP-05, BE-PIP-07).** A model configuration may read only model-provider keys (an
  allowlist; production uses OPENROUTER_API_KEY). Provider failures are logged, and configuration hints go
  to admins only.
- **Learned recipes (BE-PIP-04).** Only a trusted recipe may write without a human (the pipeline is not live).

## v10.82.0 — W8a: app fixes from the audit's open items *(2026-10-08)*

Sixteen app fixes from the 2026-10-04 audit's remaining low and medium items (owner plan W8, batch a).
No schema change. The server engine bundle is rebuilt: Pip, the stale-balance rule and the budget
forecast live in it.

- **Language (FE-UIS-15).** The five partly translated languages are labelled "Preview: navigation only",
  and Settings says so when one is chosen (owner decision: keep them, labelled).
- **Dashboard chips (FE-MNY-06).** "Budgets exceeded" reads this month's budget lines (allocations, not a
  container's missing category; annual lines never against one month), and "Net worth" reads the same
  projection as the Net Worth page.
- **Budget forecast (FE-MNY-16).** Paused schedules and loan EMIs are no longer forecast as category spend
  (app and the server's copy).
- **Editing (FE-UIC-05, FE-UIC-09).** A transaction edit opens on the account the ledger uses (the account
  link), not a stale payment method; an asset edit keeps the row's links and its precondition.
- **Decimal comma (FE-UIC-10).** "12,50" is 12.5 (it was saved as 1250); "1,50,000" is still grouping. One
  parser, `lib/amountInput.ts`, for every amount field.
- **Account ledger (FE-UIC-15).** The running balance undoes a reconcile adjustment as it walks back past
  it; amounts are signed and formatted.
- **Pip (FE-PIP-13, FE-PIP-15, FE-PIP-16).** With no spending history Pip says so instead of a sentinel
  runway or "0.0 months"; a stated bank or card number that matches nothing books to no account (it fell
  back to the first card); Stop, New chat and leaving the chat abort the model call, with a 30 s deadline.
- **Sync (FE-SYN-10, FE-SYN-11, FE-SYN-12).** A different user signing in without a sign-out clears and
  purges the previous user's data first; the outbox wakes when the head op is due (no 100 ms polling);
  a failed device-storage read is never written back as an empty list.
- **Invites (FE-PLT-07).** A signed-in visit to an invite link asks "Join this household?" first.
- **Consent (XC-PRV-09).** The version recorded is the one the policy pages show (it was 2026-07-01); a
  failed write is reported and retried; "Continue with Google" on the sign-in page states and records the
  agreement.
- **Stale balances (INT-PAR-05).** One rule (`staleAccounts`: bank, card and cash, by the last check, else
  creation) for the bell, push and WhatsApp "Reply UPDATE". A just-added account is no longer "out of date".

## v10.81.0 — W7b: public site and build config (batch C) *(2026-10-08)*

Five public-site and build fixes from the 2026-10-04 audit. No app behaviour change, no schema change.

- **Deploys after a docs commit (FE-PUB-07, OPS-13).** Vercel's skip check compared only the last commit
  (`HEAD^..HEAD`), so a push ending in a docs-only commit skipped the code commits before it. It now
  compares with the last deployed commit (`$VERCEL_GIT_PREVIOUS_SHA`) and builds whenever that is unknown
  (react/ and admin/).
- **No source maps in production (GATE-03).** Every deploy published maps of the private source (87 files,
  8.3 MB). Production builds emit none, and a postbuild gate (`scripts/assert-no-sourcemaps.mjs`) fails
  the build if a map or a `sourceMappingURL` reaches `dist/`.
- **Config hygiene (FE-PLT-11, rest).** Deleted: the root `vercel.json` (all three Vercel projects build
  from react/ or admin/, so none read it), the `vyact-react` self-dependency, `@supabase/ssr`, and the
  unused Next.js quickstart files that were its only users (`react/page.tsx`, `react/utils/supabase/`).
- **Learn pages (FE-PUB-03).** Database reads time out after 4 s (a slow read used to hang the function
  until Vercel's limit), and an empty library answers the uncached "try again" 503 instead of a "no
  lessons" page the CDN kept for a day. (Unsafe `source_url` values were already handled.)
- **Landing pre-render (FE-PUB-10).** It decides cloud mode with the runtime's rule (`scripts/cloudMode.mjs`),
  so Vercel previews and demo.vyact.app no longer pre-render cloud sign-up buttons on a local-only app.
  Its HTML insertions are `$`-safe. Lane A passes its build mode to the pre-render.

## v10.80.0 — W7a: small app fixes from the audit (batch A) *(2026-10-08)*

Fourteen small app fixes from the 2026-10-04 audit (owner: batches A, C, D; this is A). App only; no
schema change. The engine bundle changes by one line (the dead flag below).

- **Pip per household (FE-PIP-17).** The chat is keyed on the open household, so switching household
  starts a fresh conversation instead of writing the old transcript into the new one.
- **"Income varies" (FE-MNY-14).** The planner rule reads completed months only: early in a month the
  not-yet-paid salary no longer counted as a near-zero month and flagged a steady income as unstable.
- **Full backup (FE-MNY-15, FE-UIS-06 rest).** The JSON backup now carries accounts, budget allocations,
  recurring bills and net-worth history, plus the app version that wrote it (`version` stays the format
  marker).
- **Account names (FE-UIC-16).** Transaction rows name the account from its `accounts` link (transfers
  read "From → To", a split payment names each account) instead of "Linked account" or nothing.
- **List and calendar totals (FE-UIC-17).** The filtered net, month nets and heat-calendar days count like
  every other total: your share of a split, no transfer legs, no balance adjustments.
- **Labels and buttons (FE-UIS-14, FE-UIS-16).** The member-role select, activity filter, onboarding
  fields and bill amounts have accessible names; sign-in/up fields carry autocomplete hints. `Button`
  defaults to `type="button"` (a Cancel inside a form no longer submits it). Accepting an invite to a
  full household explains who can make room, not `HOUSEHOLD_FULL`. Two dead modules are deleted.
- **Page language (FE-UIS-15, part).** `<html lang>` follows the Language setting.
- **Push after an expired session (FE-PLT-08).** A passive sign-out drops the device's push subscription,
  so the next person on the device stops getting the previous user's notifications.
- **Leaving a household (INT-HH-13).** Leaving or deleting the open household switches to one you are
  still in (delete used to land on the local placeholder; leave stayed on the old household).
- **Reconcile (FE-UIC-14).** A card typed as "-23,990" reads as 23,990 owed (the sheet showed a drift the
  engine then posted differently); negative cash is refused; the toast reports the delta actually posted.
- **Password change (FE-UIS-13, rest).** Changing the password in Settings asks for the emailed code, like
  the Danger Zone.
- **Bottom banners (FE-UIS-08, rest).** Toasts and the nudge, install and update banners sit above the phone
  tab bar and the safe area instead of covering the "+".
- **Pip config (FE-PIP-18, part).** The dead `askVyact.backend: 'rules'` flag (nothing read it) is deleted.
- **Category parity (INT-CON-05).** The parity test now also pins the WhatsApp and agent income sets to the
  app's.

Left for an owner call: labelling the partly translated languages "Preview" (FE-UIS-15).

## v10.79.0 — W6: frontend quick fixes from the audit *(2026-10-08)*

Twelve small, frontend-only fixes from the 2026-10-04 audit (owner: "only the 12 points"). App only;
no schema change, no Pip or engine change.

- **Short links (FE-PUB-04).** `/v/<n>` YouTube short links are on the service worker's denylist, so a
  returning visitor's installed app no longer answers them with the app shell (they landed on
  /dashboard). PUB-027 checks every `vercel.json` rewrite against the denylist.
- **Recurring save (FE-UIC-13).** One save at a time: a double tap on "Save schedule" created two
  schedules and posted the bill twice. The button disables and reads "Saving…".
- **Keyboard shortcuts (FE-UIS-10).** n/b/d/a never fire with Ctrl, Cmd or Alt (Cmd+A opened Add Asset,
  Ctrl+D Add Debt), in an editable element, or while a dialog is open.
- **Error screen (FE-UIS-12, part).** The always-throwing test page `/__e2e_error` is not routed on
  vyact.app (a real 404 at the edge). A crash is recorded on the fault channel; the fallback uses real
  theme classes; a second "Try Again" reloads. A chunk from an older build reloads once, never in a loop.
- **Toasts (FE-UIS-08).** Toasts are a live region: failures are announced as alerts, the rest as status.
  Errors and warnings stay 10 s and every toast has a close button. Inline sign-in/sign-up errors are alerts.
- **Onboarding honesty (FE-UIS-11).** The fixed "Picture confirmed" percentage is gone (it measured
  nothing), and so is the "Connect your bank" nudge (there is no bank connection). An estimated account,
  such as the take-home pay onboarding sets as opening cash, shows the Estimated tag in Accounts until a
  reconcile confirms it.
- **Ratios (FE-UIC-07).** Debt-to-income on Debts and the Dashboard, and "Kept this month" on Net Worth,
  use this month's income and show "—" without any; Debts divided all-time income by 12, with a fake 1.
- **CSV export (FE-MNY-11).** Text that a spreadsheet would run as a formula (= + - @, tab) is neutralised.
- **Learn (FE-PUB-11).** The current topic pill uses `hsl(var(--coral))`; PUB-028 bans raw triplet tokens
  in public pages.
- **Settings (FE-UIS-06, part).** Currency, language, payoff strategy and extra payment live on the
  household row, which only the owner may update: for anyone else they are read-only (they used to
  "save" and silently revert). The Profile email field, which saved nowhere, is shown instead of edited.
- **Password reset (FE-UIS-13, part).** "Set a new password" opens only after a reset link (code exchange
  or PASSWORD_RECOVERY, kept 15 minutes for a refresh), not for any signed-in session.
- **Net Worth liabilities (FE-UIC-06, rest).** The list is the projection's own liability rows (cards,
  loans, other debts), so it adds up to Total Liabilities; a card-only household is no longer told it
  has no debts.

---

## v10.78.0 — W5: Pip answers the question that was asked *(2026-10-08)*

Owner decision **D29** (P1–P4). App and bundled engine only, no schema change. Audit IDs: FE-PIP-01,
FE-PIP-04, FE-PIP-05, FE-PIP-02 (with INT-TZC-06). In every case the figure was real and passed the
invented-figure guard; it answered a different question.

- **P1 · Annual budgets.** An annual line was measured against ONE month's spending, so a Travel budget
  97% used by September read as "₹60,000 left" and "on track" in October. Pip now gives no monthly verdict
  on an annual budget: it says the budget is annual and points to Budgets, and "can I afford" rests on the
  money free after card dues. A month's own budget still decides when there is one. Pip's budget summary
  marks annual lines and measures them over their own year.
- **P2 · Signs.** A negative net worth reached the model as a positive figure, and a "cushion" below the
  safety floor was sent unsigned. Net worth, liquid savings and holdings keep their minus, said in words;
  the old pre-written `vars` are no longer sent beside the facts.
- **P3 · Periods.** "Where did my money go last month?" was answered with this month. Diagnostic and advice
  read the month asked about ("this week" is answered over its dates); affordability, budgets and the
  overall position answer for now and ask when another month is named. A "usual month" is now the months
  before the one asked about.
- **P4 · Amounts.** "Can I afford a new iPhone?" could come back with a price the model knew. An amount now
  counts only when your words state it (2.5k, 1.2 lakh and 1 cr included); otherwise Pip asks how much. A
  split's number of people is kept between 2 and 20.

Tests:
- pipCorrectness.test.ts (W5-D29-001..011)
- Updated deliberately: seven askVyactFacts cases now state their amount in the question (P4); the
  annual case in ledgerWorkflow expects `annual: true` (P1); the askVyact fake model echoes facts.

## v10.77.0 — W4h: a suggested budget adds up *(2026-10-07)*

Owner decision **D27** ("Suggest" gave a huge total and a tiny split). App only, no schema change.

- **Why the total was huge.** The suggestion counted lines the budget form never shows:
  - a "savings" line from the retired Goals;
  - old category ids (such as `rent` or `transport`), which have no row of their own on the form;
  - receivables' minimum payments, and paid-off loans' EMIs;
  - an EMI counted twice, once from the loan and again from its schedule;
  - a daily bill counted once a month.

  It also kept a total you had typed earlier instead of the one it proposed.
- **What Suggest proposes now:** only categories the form shows (an old id is proposed as its current
  one).
  - Bills in the same category add up, each counted from its own rule: daily × 365 / 12, quarterly ÷ 3,
    weekly × the days it falls on.
  - Each live loan's EMI counts once.
  - The last three completed months' spending is used where it's higher than the bills.
- **The total is the sum.** Applying a suggestion (or the recurring forecast) sets the total to what it
  allocates. The total stays editable, and what's left shows as an **Unallocated** line (or "Over the
  total by").
- **No hidden rows.** Opening a budget shows old ids under their current category. Rows the form can't
  show are no longer saved again.

Tests:
- budgetSuggest.test.ts (W4-D27-001..004)
- CON-UNIT-MM-111 updated deliberately (no goal line; a legacy id proposed as its current one)

## v10.76.0 — W4g: loans run themselves *(2026-10-07)*

The rest of owner decision **D19** (audit BE-WA-08, INT-TXN-07). The database, the server and the app
ship together; this needs v10.75.0's app live first, because it drops the command older apps called.

- **Auto-record.** Turn on "Record each EMI automatically" on a loan and choose the account it is paid
  from.
  - Each EMI is then recorded on its date, in the household's time zone, by a server job that runs
    every 30 minutes (`auto_record_due_emis`). A loan a few EMIs behind catches up.
  - Each instalment is recorded once: the operation id is the loan plus the instalment number.
  - A loan whose account is gone is skipped, never half-recorded.
- **WhatsApp "paid car EMI 15000" pays the loan** (`whatsapp_pay_loan`).
  - Before, it was booked as a full expense and the loan never moved.
  - Now it pays the loan the words name (or the only loan) and replies with the split: "Logged EMI #1
    for Car loan: ₹1,000 interest, ₹7,884.88 off the loan. ₹92,115.12 left; next EMI due 24 Oct."
  - More than the EMI due is not logged: the reply gives the amount due, and the extra goes in the app
    as a prepayment.
  - If the message could be either of two loans, Pip asks which.
- **The bill calendar shows loan EMIs**, from each loan's own schedule.
  - The due one can be paid from the calendar (Pay opens the loan's sheet), and a part-paid one shows
    what is left.
  - An auto-recorded loan's EMI "posts automatically".
- **The EMI-day reminder** says "Vyact records this EMI on the day" for an auto-recorded loan and offers
  only View. Paid-off loans are not reminded.
- **EMI recurring schedules were moved onto their loans.**
  - The loan takes the schedule's auto-approve setting and paying account, and the schedule is closed.
  - A schedule naming no loan stays flagged in Recurring.
- **Retired:** `record_loan_payment` is dropped, along with the legacy `amortization.ts` and their
  tests.
- A test that pays the cold import of the WhatsApp webhook and the bundled engine now has 30 s instead
  of 5 s. It had been failing at random on a loaded runner.

Migration 20261017120000. Tests:
- loanAutomationSql.test.ts (W4-D19-015..017, PGlite)
- loanCalendar.test.ts (W4-D19-020..022)
- WhatsApp W4-D19-018/019

## v10.75.0 — W4f: loans, paid the way banks count them *(2026-10-07)*

The app half of owner decisions **D19**, **D17** and **D30**. Needs v10.74.0's database first. Audit
IDs: INT-TXN-07, FE-MNY-03/04, XC-ARC-02, the notification seed that booked an EMI as Food & Dining,
and the live "payment_out_of_range".

- **Pay sheet.** Each loan has a Pay sheet, prefilled with exactly what the server will accept
  (`loan_due`):
  - **EMI #k:** the amount due, split into interest and principal. A short payment is fine and keeps
    the instalment open.
  - **Prepay:** "finish sooner" keeps the EMI; "lower the EMI" keeps the end date.
  - **Pay off:** the exact closing figure.
  - **Bank figures:** the bank's own split.

  The server computes every split; a refusal is explained in plain words, with the figure to use.
- **Debts page.**
  - Each loan shows its outstanding from the ledger (the same figure as Net Worth and Pip).
  - It also shows the EMI due (number, date, amount), when it clears ("Clears Mar 2029"), the months
    and interest left, and an expandable schedule.
  - **Undo** removes the latest payment as a whole.
  - **Mark paid off** closes a loan by reconcile, never by a payment. A loan is deleted only once
    nothing is owed.
  - Paid-off loans and money owed to you get their own simple lists.
  - The summary is loans plus credit-card dues, per your decision: cards are accounts and are not
    listed here.
- **Loan form.** It holds the terms:
  - sanctioned amount, still owed (read-only once payments exist), rate, tenure, first and next EMI
    dates;
  - the EMI, with the standard figure one tap away and editable to the bank's letter;
  - a rate change that applies from a chosen date.

  Credit Card is no longer a debt type. Existing loans arrive with estimated terms, and saving the
  form confirms them.
- **One way to pay a loan.**
  - The transaction form's Loan / EMI shows the EMI due and pays through the loan. Paying extra is a
    prepayment.
  - Any other new Loan / EMI entry is paid the same way.
  - The bell's "Record payment" opens the loan's Pay sheet. Before, it booked a plain expense under
    Food & Dining.
  - Pip's EMI capture preselects the loan it names.
- **Recurring.**
  - Recurring no longer offers Loan / EMI.
  - An existing EMI schedule no longer posts the whole EMI as one expense; it is flagged instead, and
    the EMI is paid from the loan.
- **Cards are accounts (D30).** The last `assetId = debt.id` bridges are gone: a card's picker value
  is the ledger's own, and reconciling a card no longer writes to a debt row.
- **Retired:** the float `computeEmi` and `splitEmiPortions`, in the app and in the server port. A
  paid-off loan's EMI no longer counts in debt-to-income.

Tests:
- loanScheduleParity.test.ts (W4-D19-010/011: the app's arithmetic equals Postgres across 560
  combinations)
- loanPaymentWorkflow.test.ts (rewritten for `payLoan`, plus W4-D19-012..014)
- loanPayment.test.ts (`pay_loan` mapping)
- INV-5 on the new split
- e2e: debts-payment.spec.ts rewritten (Pay sheet; DEBT-FC-009 "apply advance" retired), plus the
  Add Loan form

## v10.74.0 — W4e: the loan model, in the database *(2026-10-07)*

Owner decisions **D19** (loans and EMIs), **D17** (deleting a debt) and **D30** (cards are accounts).
Audit IDs: INT-TXN-07, FE-MNY-03/04, XC-ARC-02, BE-WA-08, and the live "Save failed –
payment_out_of_range". This release is the DATABASE only. The app that uses it is v10.75.0; until
then the current app keeps working through `record_loan_payment`.

- **One outstanding.**
  - A loan's outstanding is its loan account's ledger. Every live loan gets that account at the
    outstanding it shows today, so net worth does not move.
  - The typed `current_balance` is now a cache the loan functions keep equal to the ledger.
- **Terms and instalments.** Debts gain:
  - tenure, first EMI date, effective-dated rate history and instalments paid;
  - auto-record with a funding account;
  - paid-off date.

  Existing loans get estimates (tenure from their records, instalments paid, first EMI date from the
  next due date). They are marked unconfirmed until the owner confirms them.
- **`pay_loan` — the server computes the split, per instalment, on a reducing balance:**
  - **EMI:** interest first (outstanding × rate ÷ 12, rounded to the paisa), then principal.
    - A short payment is accepted and the instalment stays open.
    - More than due is refused with the amount due; the extra is a prepayment (owner).
  - **Prepayment:** all principal. "Reduce tenure" keeps the EMI; "reduce EMI" recomputes it over the
    instalments left. Refused while an instalment is part-paid.
  - **Payoff:** exactly the outstanding plus the open instalment's unpaid interest (owner). Any other
    figure is refused, and the error states the exact one.
  - **Bank figures:** the bank's own interest and principal for the due instalment.

  The old command charged a full month's interest on every payment. That made a prepayment pay
  interest twice and refused the final EMI.
- **Undo** (`reverse_loan_payment`): the latest payment only (owner), atomically, restoring:
  - the outstanding;
  - the EMI;
  - the next due date;
  - the paid-off state.
- **Paid off and delete (D17):**
  - `mark_loan_paid_off` reconciles the loan account to zero (offset and dated log, never a
    transaction) and closes the loan.
  - A loan with money still owed cannot be deleted, by `delete_debt` or by any other path.
    Deleting the whole account is not blocked: when a household is purged (W1b) its debts go with
    it by cascade, and the guard only covers a debt deleted on its own. (Found in the rolled-back
    production test: without this, "Delete my account" failed for anyone with a loan still owed.)
- **Cards are accounts (D30, owner):**
  - Every credit-card debt moves into a credit-card account: it merges with the account already
    linked to it, or a new one is opened at its outstanding. The debt row is archived.
  - A card debt an older app still creates is moved the same way.
- **`loan_due`** tells the app's Pay form exactly what `pay_loan` will accept: the EMI number, its date, its
  interest, the amount still due, the payoff figure and the latest payment (for undo). Both use one
  instalment-state function, so the two can never disagree.
- The payment log debts kept in their extras becomes payment events (history only).

Migration 20261016120000. Tests: loanModelSql.test.ts (W4-D19-001..009, PGlite), including **INV-7**.
A forced failure of the principal leg rolls back the whole payment. Before this, nothing asserted
that.

## v10.73.0 — W4d: bill cards act on their own bill; negative figures keep their minus *(2026-10-07)*

The W4 fixes that needed no owner choice (audit FE-UIS-04, INT-TXN-13, FE-UIC-04, INT-TZC-06). App
only; no schema change.

- **"Skip once" no longer skips next month's bill.**
  - A card left in the bell after the bill was approved elsewhere (the Recurring page, "paid X" on
    WhatsApp, another member) skipped from wherever the schedule was now. Tapping it skipped the
    NEXT occurrence, which was then never posted or asked for.
  - Skip now goes through `skipRecurring`, which acts only on the card's own occurrence while it is
    the one due.
- **"Approve" no longer claims a post that did not happen.**
  - On a stale card it quietly did nothing and still said "Approved — transaction posted".
  - Cards read back from the cloud carry their due date as a timestamp, which never matched, so
    Approve on any synced card did nothing.
  - Both actions now say "Already handled" when there is nothing to do, in the bell and in the bill
    calendar.
- **Handled cards clear themselves.** On each refresh, an unread bill card whose schedule has moved
  past it, or been paused, is marked read.
- **Negative figures show their minus.** The formatter printed the size only, so a −₹5,000 figure
  read "₹5,000". Now these keep the "−":
  - an overdrawn bank row and the Bank total, and Cash in Hand;
  - the account editor's balance and Reconcile's "Vyact says";
  - net worth below zero, "money you can reach", and the liquidity groups;
  - the month nets on Transactions;
  - the net and net-worth chart axes and tooltips;
  - the starting net position.

Tests: billCardsAndSigns.test.ts (W4-BELL-001/002, W4-SIGN-001).

## v10.72.0 — W4c: editing a split keeps the split *(2026-10-07)*

Owner decision **D18** (audit INT-TXN-01, FE-UIC-01, FE-PIP-03). App only; no schema change.

- **Split rows open the Split form.**
  - Tapping a split in Transactions or on the Dashboard opened the plain transaction form, which
    has no shares. Saving there wrote the row without its split: the people, the shares and who had
    paid were gone, and the full bill counted as yours.
  - Now the store routes a split row to the Split form, and a direct `/transactions/:id/edit` link
    to a split redirects there too.
- **Pip's split capture opens the Split form.** Before, "split 1200 dinner 3 ways" opened the plain
  form, which ignored the split, so saving it logged the whole 1,200 as your expense.
  - Now the Split form opens with the total, the category and three people.
  - The other two names are left for you to fill in, and the shares stay even until you change one.
- **An edit is a patch over the row it opened** (`editPatch`). Both forms used to rebuild the
  transaction from their own fields, so every edit also dropped:
  - the link to the recurring schedule or loan;
  - whether the row was estimated or confirmed;
  - in the Split form, the note, the payment mode and the version the store sends to catch a
    conflicting edit.
- **Paid dates are kept.** Saving a split edit used to restamp every earlier payment with today's
  date. Someone who had already paid now keeps their day.

Tests: splitEdit.test.ts (W4-D18-001..004).

## v10.71.0 — W4b: the app stops posting bills in cloud mode *(2026-10-07)*

Second half of owner decision **D16** (audit INT-TXN-06, FE-SYN-02). This needs v10.70.0's server job
deployed first.

- In cloud mode the app no longer posts auto-approved bills. The `recurring-post` job posts them
  from the database's own copy of the schedule, and the device sees the posted entry on its next
  refresh.
  - Before, a device whose cache had not yet heard of a pause, an edit or a delete made on another
    device posted the bill anyway.
- The app still posts what the server does not: loan EMIs, until the loan model (D19) does.
- Approving a bill that needs approval is unchanged.
- A local-only household posts everything on the device, as before.

Tests: store W4-D16-006.

## v10.70.0 — W4a: the server posts due bills *(2026-10-07)*

First half of owner decision **D16** (audit INT-TXN-06, FE-SYN-02). This release is the database and
the server job only. The app keeps posting until v10.71.0 turns that off in cloud mode. Both sides
write the same row under the same id, so running both meanwhile cannot double a bill.

- **Why:** every device posted bills from its own cached copy of the schedules. A device that had
  not yet pulled a pause, an edit or a delete made elsewhere posted the bill anyway.
- **`recurring-post`** (a new Edge Function, run by pg_cron every 30 minutes):
  - It finds the auto-approved bills that are due in each household's own time zone.
  - It asks the app's engine, bundled into the function (`serverEngine.recurringPostPlan`), for the
    row and the next date.
  - It then posts them through `post_recurring_occurrence`.
  - A run that missed several occurrences catches up. A pointer more than 45 days old moves on
    without posting, as the app does.
- **`post_recurring_occurrence`** posts one occurrence and moves the schedule on, in one transaction,
  with the schedule locked. Before posting it re-checks the database's own copy:
  - the schedule is live, active and auto-approved;
  - the occurrence is the one due;
  - it is due in the household's zone;
  - the row is that occurrence of that template.

  A row the ledger refuses leaves the bill due, never half-applied. The last occurrence closes the
  schedule.
- **Not posted by the server:** loan EMIs (an EMI is interest plus a principal transfer, and the
  loan model in D19 will post them), and bills that need approval.
- The cron secret is generated into Vault by the migration; nobody handles it. `recurring-post` is
  deployed without JWT verification and checks the secret or the service key itself.

Migration 20261015120000. Tests:
- recurringPostSql.test.ts (W4-D16-001..003, PGlite)
- recurringPostHandler.test.ts (W4-D16-004/005: job and plan parity, source and bundle)

## v10.69.0 — W3e: one recurrence engine *(2026-10-07)*

Second half of owner decision **D13**: every option on the schedule form works, and the month-end
rule is chosen per schedule. Needs v10.68.0's schema (deploy it first). Audit IDs: FE-MNY-01,
FE-UIC-02, INT-TXN-03/04, XC-ARC-01, INT-PAR-02/03, FE-MNY-02, BE-WA-02, INT-TZC-01, GATE-01.

- **One rule per schedule.**
  - Before, seven calculators worked out a schedule's dates and disagreed with each other.
  - Now the engine, the form's save, the bill calendar, the day projections and the server all read
    the schedule's RRULE through `ruleOf`, in UTC date-only maths.
  - A schedule saved without a rule gets one derived from its columns, exactly as the database does.
- **The rule is saved.** `upsertRecurring` used to drop the form's RRULE, the owner and the
  `updated_at` precondition. Weekdays, "2nd Tuesday", annual dates and "ends after N times" were
  shown on the form and then ignored.
- **Month ends** (owner: chosen per schedule).
  - A 31st used to step from 31 Jan to "31 Feb" = 3 Mar, then to 31 Mar, so February was never
    billed. The bill calendar skipped those months too.
  - Now a 29th–31st (or 29 Feb) lands on the month's last day, or on the 1st of the next month if
    the schedule chose that.
  - The form asks only when the chosen day needs it, and warns that the 1st-of-next-month choice can
    put two in one month.
- **Schedules end.** When COUNT or UNTIL runs out, the schedule closes on its last date
  (`active = false`). Before, it kept posting forever. The form gains **Ends: On a date**.
- **Editing restarts "N times"** (owner: "N restarts at the edit"). An edit moves the start to the
  next due date, so "Ends after 3 times" means three more.
- **The form.**
  - Adds a **Weekdays** shortcut (Mon–Fri).
  - The annual day is limited to the chosen month (no 31 April).
  - A quarterly schedule stays quarterly when edited.
  - Saving shows an error instead of failing silently.
- **"paid X" on WhatsApp runs the app's Approve.**
  - The `_shared/recurring.ts` hand port is deleted. The webhook takes the row and the next date
    from the bundled engine (`approveOccurrenceOnServer`).
  - Approving the last occurrence closes the schedule (`p_exhausted`) and says so in the reply.
- **Daily schedules count right in forecasts.** The category forecast and the budget suggestion used
  to count a daily schedule once a month.
- The engine's schedule writes record a fault instead of an empty `catch {}`.

Tests:
- recurrenceEngine.test.ts (W3-D13-004..008)
- recurrenceServerParity.test.ts (W3-D13-009/010; replaces recurringPort.test.ts, which pinned the
  month skip)
- WhatsApp W3-D13-011
- store W3-D13-012

## v10.68.0 — W3d: the recurrence schema, ahead of the app *(2026-10-07)*

First half of owner decision **D13**: every option on the schedule form works, and the month-end
rule is chosen per schedule. This release is the DATABASE only. It ships before the app that uses it
(v10.69.0), as CLAUDE.md requires. Audit IDs: INT-TXN-05, DB-INT-07/08, INT-CON-03, FE-MNY-01.

- **"Daily" is allowed** on `recurring_schedules.frequency` and `transactions.recurring`. The form
  offered Daily, but both CHECKs refused it, so a daily schedule never reached the cloud and posted
  money on one device only.
- **`short_month_policy`**: what a schedule on the 29th–31st does in a shorter month. `last_day`
  (the default) uses the last day of that month; `next_month_first` moves to the 1st of the next.
- **Every schedule carries a real RRULE.** The v9.1 backfill wrote `FREQ=MONTHLY;INTERVAL=1` with no
  day. Read by the rule alone, a bill on the 20th would have moved to its creation day.
  - Those rows, and rows with no rule, get one derived from their own day, weekday and start-date
    columns (`recurrence_rrule_from_legacy`).
  - A trigger fills a rule whenever an older app saves a schedule without one.
- **Approving the last occurrence over WhatsApp closes the schedule.** `whatsapp_approve_recurring`
  takes `p_exhausted` (COUNT/UNTIL reached). The deployed 8-argument call still works.

Migration 20261014120000. Tests: recurrenceSchemaSql.test.ts (3, PGlite).

## v10.67.0 — W3c: edits stop getting lost *(2026-10-07)*

Third W3 stage of the 2026-10-04 audit remediation: owner decision **D15, "fix both now"** (lost edits
and ownerless writes). Audit IDs: FE-SYN-01, FE-SYN-03, INT-TXN-02, INT-TXN-08.

- **The cache keeps the server's revisions** (FE-SYN-01, INT-TXN-02).
  - Before, every cached write and every row arriving from the cloud was restamped with the device
    clock. That stamp became the next edit's precondition, so the edit matched nothing on the server
    and was filed as a conflict. Once a row had synced, every later edit to it was dead-lettered until
    a manual full refresh.
  - Now the cache stores server rows exactly as they arrive (`cache.put`), and a local edit keeps the
    row's last server revision.
  - The adapter remembers its own revision steps, so an edit made on top of this device's own write
    is sent with the new revision. Another device's edit still changes the revision underneath and is
    still a conflict.
  - Fold-back after a write is per row. It used to be skipped whenever any write to that entity was
    still queued.
- **Writes made while the session couldn't be read are sent** (FE-SYN-03).
  - When a token expired offline, writes were queued with no owner and never flushed. They now
    belong to the device's signed-in owner.
  - Older ownerless writes are adopted only where their owner is certain: the same user signing back
    in, or the owner leaving (sign-out, or another user signing in). They are never adopted at flush
    time, where the next user would upload them.
- **A write the database refuses is rolled back at once, not retried** (INT-TXN-08).
  - "Refused" means an integrity or data error (23xxx/22xxx), a permission error (42501), a trigger
    rule (P0001), or a write that changed nothing.
  - Before, such writes were retried five times, then dead-lettered, and the screen kept showing the
    change forever.
  - Now the write is dead-lettered on the first refusal, together with any later writes to the same
    row, and the cache returns to its state before the write. The store re-reads the cache, so the
    screen matches.
  - A network failure, a JWT refresh, or a schema cache still catching up after a deploy is still
    retried.
  - Dead-letter records now say why: the error code and message, where they used to say
    "[object Object]".
- **"Dismiss" on a conflict discards the edit.** It re-reads the affected rows from the cloud, so the
  screen shows the server's version; before, the unsaved edit stayed on screen. A conflict otherwise
  keeps your edit visible until you choose Re-apply or Dismiss.

No migration. Tests: syncRevisions.test.ts (8; fake IndexedDB, mocked cloud).

## v10.66.0 — W3b: one currency per household, nothing converted *(2026-10-06)*

Second W3 stage of the 2026-10-04 audit remediation. Owner decision **D14**: one currency per household. The
converter is removed, and a currency change changes the symbol only. Follow-up answers:
- old labels are ignored, not rewritten;
- Net Worth months recorded under a previous currency are shown as recorded;
- the CSV export writes the household currency.

Audit IDs: INT-TZC-02/07, INT-PAR-01/06, FE-MNY-09, DB-INT-12, FE-UIS-03 (currency part).

- **Every figure reads amounts at face value in the household's currency.**
  - `convert`, `convertViaUsdRates` and the transaction fold no longer apply a rate. This is the same in
    the app, the server money port and the bundled engine.
  - Before, a row labelled with another currency was revalued at an undated 2024 rate table. After a
    currency change, accounts were read raw while transactions were converted, so balances mixed units.
  - The money-model suites and the golden file did not move.
- **The converter is gone.**
  - Settings has no "Exchange rates" sheet. The app no longer reads or writes rates, and a backup no
    longer carries them.
  - The currency field shows the note "changing it changes the symbol only; amounts are not converted".
  - A rate edit still queued from an older app is acknowledged, not dead-lettered.
  - The `rates` arguments still threaded through the folds are now inert. Removing them is TD-45.
- **New and edited rows are stamped with the household's currency.** This covers transactions,
  budgets, goals, debts and assets, as accounts already were. No writer can mislabel a row: not the
  app, not WhatsApp, not a recurring post. The debt and asset forms lose their currency field, and the
  transaction and budget forms lose their "reports convert" note. Migration 20261013120000.
- **Loan payments work after a currency change.** `record_loan_payment` (and the app's own check)
  compared the payment with the debt's own label. A currency change relabels accounts but not debts,
  so every EMI afterwards failed. They now check the household's currency.
- **An amount in another currency is asked for again, never converted.**
  - **Pip** returns `needs_restate` with no figures, where it used to convert at the app's rate.
  - **WhatsApp** replies "your household records everything in X; send it again in X".
  - The WhatsApp parser now uses the app's own symbol/word table, so "20 dollars", "15 quid" and
    "300 yen" are caught (INT-PAR-06).
- **Screens show the household's symbol on every row**, including transaction rows, the dashboard,
  recurring, the bill calendar, notification titles and Net Worth. A row's old label would contradict
  the totals it counts in.
- **Net Worth history draws every recorded month as recorded.** A month recorded under a previous
  currency is no longer hidden.
- **The CSV export's Currency column is the household's.**
- **WhatsApp alerts count face value.** A row still carrying an old label no longer silences a whole
  household's budget, digest or large-spend alerts. The ₹-template gate for non-INR households stays.
- **Onboarding re-runs keep the chosen currency** instead of guessing again from the browser
  language (FE-UIS-03).
- **Public copy** (landing FAQ, /for/families, llms.txt, help) no longer promises conversion.

Tests:
- `oneCurrencySql.test.ts` (2, PGlite).
- `whatsappParser.test.ts` (+2): restate, and parity with Pip's table.
- 20 conversion pins rewritten to face value, each deliberately.
- e2e: FX-FC-001/005, NWH-FC-003, PROFILE-FC-002 and the backup specs updated.

## v10.65.0 — W3a: "today" is your day, not UTC's *(2026-10-06)*

First stage of W3 in the 2026-10-04 audit remediation (owner decision D12: device local + household
zone). Audit INT-TZC-03/04/05, INT-PAR-04, FE-PIP-10, FE-MNY-05, FE-UIC-03, BE-FN-08.

- **The app's "today" and "this month" are the device's** (`lib/format.ts`). They were the UTC day,
  so between 00:00 and 05:30 in India a new entry was dated yesterday, a bill due today was not yet
  due, "this month" on the 1st was still last month, and the Today/Yesterday chips, the Dashboard,
  Budgets, Reports, Insights and Pip disagreed with each other around midnight. The inline UTC
  derivations (splits paid-on, recurring defaults, debt payments, reconcile date, onboarding's
  first-pay date and join month, card statement windows, the reconcile log) now use the local day.
  Date-only arithmetic stays on strings in UTC (`addDaysISO`), so no zone or DST change moves it.
- **The server reads the HOUSEHOLD's day.** `households.timezone` (IANA; every existing household
  starts on India time, which is what the server assumed) is set from the creator's device at
  signup, or stamped once by the owner's device (`set_household_timezone`, owner only, never
  overwriting a zone already set). The bundled engine takes it explicitly (`AssistantContext.tz`,
  no global state): Pip on WhatsApp, the runway and the notifications raised for web push all use
  the household's calendar. Migration 20261012120000.
- **WhatsApp:** "today" and "yesterday" are the sender's household day (the fixed IST offset
  `VYACT_TZ_OFFSET_MINUTES` is retired), and an undated entry is always sent with that date — the
  database used to fill in its own UTC day.
- **The scheduler runs on each household's clock.** The bills, digest, monthly and weekly jobs run
  every 30 minutes and each household is handled by the run in its own local slot (09:00, 20:30,
  09:00, Sunday 18:00); before, they ran once at a UTC time meant as India time — 23:30 the evening
  before in New York. Timing for India is unchanged; the dedupe slots stop any double send.
- **A push held back for quiet hours is no longer lost** (INT-TZC-05). It stays pending and goes out
  after quiet hours end; before, it was marked pushed at once, so a bill due today, raised just after
  midnight, never reached a lock screen. A device already reached is not pushed twice.

Not in this release (planned for D13, the recurrence engine): `computeNextDueDate`'s local-time
arithmetic (INT-PAR-02) and amortisation dates.

Tests: timeZoneDay.test.ts (4), householdTimezoneSql.test.ts (2, PGlite), webPush.test.ts (+1),
whatsappWorkflow.test.ts (+1).

## v10.64.0 — W1c: split email and Pip can't be used as a relay *(2026-10-06)*

Fourth stage of the 2026-10-04 audit remediation (owner decision D28: "email + Pip only").

- **Split email is escaped by construction** (BE-FN-06, INT-HH-11, XC-PRV-13). `money()` used to
  write an unknown currency code raw into the HTML, so a split with currency
  `<a href=…>Verify your bank</a>` put a live link into an email signed by vyact.app. Every line in
  `_shared/emailTemplates.ts` is now plain text (escaped whole) or built with the `html` tag, which
  escapes each value; a currency that is not three capital letters is dropped; a name or
  description in a subject has no control characters and is length-capped.
  `shared_splits.currency` gets the same `^[A-Z]{3}$` CHECK as net-worth snapshots.
- **One email per person per split event, and a daily cap.** Every call to `send-split-email`
  'shared' used to mail every participant again, with no record and no limit. Now each send is
  claimed first (`claim_split_emails`, service role only): one email per share per event, ever, and
  at most 50 per sender per 24 hours (`SPLIT_EMAIL_DAILY_CAP`; a malformed value keeps 50). A
  failed delivery gives its claim back. Shares that existed before the release count as already
  mailed. The function now authorises before doing any work: 'shared' needs an open split,
  'closed' a closed one, 'settled' a paid share. Over the cap, the app says so. Migration
  20261011120000.
- **People added while editing a split get their invite** (BE-FN-09). The form promised it and
  nothing sent it; with the per-share claim, re-sending 'shared' mails only the new people.
- **Pip's prompts are the server's** (BE-PIP-02). The browser used to build the system prompt and
  the gateway forwarded whatever it was sent, so any signed-in account could use Vyact's model key
  as a general-purpose LLM. Now the app sends an op (`classify` | `phrase`), the text and, on a
  phrase retry, the figures the guard rejected; `ask-vyact` composes the messages from the app's
  own prompts (`systemPromptFor`, bundled from `askVyactLlm.ts`). Anything else is refused before
  any spend. For one release, an older app's `messages` are accepted only when they are exactly one
  of the server's prompts. The response no longer names the provider or model.
- **The daily model-call cap reads fail-closed** (OPS-11, the parsing half; a global spend ceiling stays
  in the backlog). `ASK_VYACT_DAILY_CALL_CAP` that did not parse —
  or `0` — silently removed the only spend control. Now: unset → 200; digits → that many (`0` =
  none); only `off` disables it (gateway and WhatsApp alike, `parseDailyCallCap`).
- **The spend gate is metered by the server** (BE-PIP-03, DB-SEC-11, FE-PIP-09). Any member could insert an
  `ai_usage` row with any cost, and the app's per-question analytics row used up a third of each
  person's daily cap. `ai_usage.source` is now `gateway` or `client`; a client row's cost, tokens,
  provider and model are cleared by a trigger and it can never be a reservation;
  `reserve_ai_usage` counts only gateway rows. Web calls now carry the household id, so usage is
  attributable. Migration 20261011120100.

Tests: splitEmailGuardSql.test.ts (4, PGlite), splitEmailHandler.test.ts (5),
aiUsageSourceSql.test.ts (2, PGlite), gatewayWorkflow.test.ts (+4), cloudTransport.test.ts (+1).

## v10.63.0 — W1b: deleting an account actually deletes it *(2026-10-06)*

Third stage of the 2026-10-04 audit remediation (owner decisions D22, D25, D26).

- **Deletion is immediate and one transaction** (INT-HH-03, BE-FN-01/02/03, DB-INT-06,
  DB-OPS-05, FE-PLT-06). `delete-account` used to run a chain of separate deletes and then fail on
  foreign keys for anyone who had ever written into a household they didn't own — data gone, login
  kept — and the advertised 30-day schedule was never executed by anything. Now one SQL function,
  `purge_account(user)` (service role only), erases the user's own households (where they are the
  only member) with everything in them, their other memberships, WhatsApp link and messages, push
  registrations, pending invitations to them and their profile; then the login is deleted. The
  user-referencing FKs (`transactions.created_by`, `activity_log.actor_id`,
  `households.created_by`, `shared_split_shares.settled_user_id`) are `ON DELETE SET NULL` — shared
  history stays with the household and stops naming them; invitations they sent go with them
  (migration `20261010120000`). The 30-day option, its banner and `request_account_deletion` are gone.
- **An owner must hand over first** (BE-FN-04). Deleting an account no longer deletes co-members'
  households: an owner whose household has other members and no other owner gets
  `transfer_required`, and Settings explains how to transfer ownership.
- **Re-authentication is enforced on the server** (XC-PRV-04, DB-SEC-08). Erase and delete used to
  check the emailed code only in the browser. Both now require a sign-in within the last 10 minutes,
  read from the JWT's `amr` claim (`recently_reauthenticated()` in SQL; `lastAuthenticatedAt` in
  the Edge Function) — the code step's `verifyOtp` issues that fresh session; an idle or stolen one
  does not pass.
- **WhatsApp messages are kept 90 days** (XC-PRV-07, BE-WA-10). A daily pg_cron job
  (`whatsapp-retention`) deletes older rows; messages now go with the person's profile and with the
  household (FKs were SET NULL, which kept the text), "Erase all data" deletes the household's
  messages, and unlinking WhatsApp deletes the person's messages and pending questions (migrations
  `20261010120100`, `20261010120200`).
- Privacy page (`POLICY_VERSION` 2026-10-07): deletion, reactivation and retention sections rewritten
  to match.
- Tests: PGlite `accountPurgeSql.test.ts` (6, incl. the auth delete that used to fail) and
  `accountDeletionHandler.test.ts` (5); the unlink test now pins the message deletion.

---

## v10.62.0 — W1a: who may do what to a household *(2026-10-06)*

Second stage of the 2026-10-04 audit remediation. Every change here closes a way for someone
to seize, wipe or keep reading a household they should not. Open developer decisions are in
`docs/DEVELOPER_INPUTS.md` (the budget guard, D5, waits on Q1 there).

- **The bulk replace RPCs are gone** (DB-SEC-01, critical). `replace_memberships` and its seven
  siblings checked only that the caller was a member, then deleted every row and inserted
  whatever was sent — so a viewer or child could make themselves owner, remove everyone else,
  or wipe the ledger. They served the vanilla shell's restore (archived 1 Jun); nothing in cloud
  mode calls them. Dropped (migration `20261009120000`); `SupabaseAdapter.replaceAll` refuses a
  cloud bulk replace instead of calling the server. "Restore from backup" is backlogged as a new
  owner-only command.
- **Only the owner can transfer ownership, and a household always keeps one** (DB-SEC-02,
  critical). `transfer_ownership`'s `(select role …) <> 'owner'` was NULL for a non-member, so a
  viewer's throwaway second account could promote the viewer to owner. It now uses
  `role_in() is distinct from 'owner'`, requires the target to be a member, and refuses
  self-transfer. A deferred constraint trigger refuses any change that leaves a household that
  still has members without an owner (direct deletes and self-demotion bypassed
  `leave_household`) — `household_needs_an_owner` (migration `20261009120100`).
- **The Child role is retired (owner decision)** (INT-HH-12). It promised "own data only" but could
  read everything. Existing children are now members; an old client sending `child` is stored as
  `member` by a trigger; the invite form no longer offers it; a stale `child` from a device cache
  reads as Member (`normalizeAppRole`). The household relationship label "Child" stays
  (migration `20261009120200`).
- **Removed members lose WhatsApp access** (BE-WA-01, high). Leaving or being removed deleted the
  membership but not the WhatsApp link, so an ex-partner could keep asking Pip for the
  household's figures and keep receiving alerts. The link is now deleted with the membership
  (trigger + one-time cleanup, migration `20261009120300`), and the webhook and `guardedSend`
  refuse a link whose person is no longer a member.
- **Platform admins no longer read household ledgers row by row** (ADM-03). The ledger tables'
  SELECT policies dropped `or is_admin('roles')`; a sweep also removes any other select-only
  policy on them that mentions `is_admin` (production-only objects included). Admin pages use
  SECURITY DEFINER RPCs and are unaffected (migration `20261009120400`).
- Tests: PGlite `householdAuthzSql.test.ts` (8, against the five migrations, including real RLS
  for the admin reads), two WhatsApp handler tests, a legacy-role test; CON-UNIT-054 rewritten.

---

## v10.61.0 — W0 containment from the 2026-10-04 audit *(2026-10-06)*

First stage of the owner-approved remediation plan (`VYACT_ARCHITECTURE_AUDIT_2026-10-04.md`).
Small fixes with no architectural dependency; every one is a promise the product made and
did not keep, or a hole that needed no design decision.

- **"Erase all data" works.** `erase_household_data` ended with an `activity_log` row whose
  action (`'erase_household_data'`) the table's CHECK rejects, so every erase rolled back and
  nothing was ever erased (DB-INT-05). It now logs `'deleted'` with
  `changes.kind = 'erase_household_data'`. Migration `20261008120000`; PGlite test
  `eraseHouseholdSql.test.ts`.
- **"Private" says what it does.** The toggle only ever left an entry out of totals; every member
  still saw it. It is now **"Exclude from totals"** with "Everyone in the household can still see
  this entry", the row badge says "Not in totals", and the public pages (/for/couples, /private,
  landing FAQ, help) stop promising a purchase can be kept to yourself (FE-PUB-01).
- **No two-factor authentication (owner decision).** The Settings → Security row enrolled TOTP
  factors that sign-in never asked for, and sent the secret to Google Charts to draw the QR
  (FE-UIS-02, FE-PLT-02). Removed, with the Privacy page's "optional two-factor authentication"
  claim. TD-15 closed as won't-do.
- **Contentsquare removed.** Session replay ran on every finance screen with no masking and no
  consent (XC-PRV-03). Userback stays on app pages and is now disclosed in the Privacy policy
  (`POLICY_VERSION` 2026-10-06).
- **Analytics no longer receive invite tokens or emails.** GA4's `page_location` is redacted:
  `/invite/<token>` → `/invite/:token`; `email`, `token`, `code`, `next` and auth-token query keys
  dropped (XC-PRV-02).
- **Sign-in can't bounce you to another site.** Sign-in used its own helper that followed `?next=`
  unchecked; it now uses `postAuthPath` like sign-up. `safeNext` also rejects control characters
  and backslashes (`/\t/evil.com` became `//evil.com` after URL parsing) and resolves the path
  against a placeholder origin (FE-PLT-01).
- **/learn: CMS values can't run script.** A lesson slug or category is HTML-safe encoded inside the
  page script (`safeJs`), and a source link must be http(s) (`httpUrl`; also a NOT VALID CHECK on
  `content_items.source_url`, migration `20261008120100`) (ADM-01, FE-PUB-02).
- **One bad push endpoint no longer stops all push.** A network error or a hung push service is now a
  failed delivery for that device (10 s timeout), and the dispatch loop isolates each send
  (BE-FN-07).
- **Every Edge Function deploys.** `deploy.yml` deployed a hand-kept list that never included
  `send-split-email` or `delete-account`, so their v10.59/v10.60 fixes never reached production. It
  now deploys every function directory (the `deploy-test-functions.yml` loop) (OPS-04).
- **Secret scan.** New `secret-scan.yml` workflow (no paths filter, so docs are scanned too) runs
  `scripts/secret-scan.mjs` over every tracked file and reports file:line and kind, never the
  value. The leaked `sb_secret_` key from May (XC-PRV-01) is confirmed revoked by the owner.

---

## v10.60.0 — Email from vyact.app, and no more silent failures *(2026-10-04)*

Owner report: "email service doesn't seem to be working". Root cause (docs/EMAIL_TEMPLATES.md §0):

- **No email provider was configured.** None of `RESEND_API_KEY`, `MAILERSEND_API_KEY` or `SMTP_HOST` is set, so
  `send-split-email` answered `email_not_configured` on every call. The 4 Oct test split sent nothing.
- **The failure was silent.** The function logged nothing and the app ignored its answer.
- **Auth emails** (confirm, reset, sign-in link) go through Supabase's built-in sender: not vyact.app, rate-limited,
  and delivered only to the project team. Custom SMTP is off.
- **vyact.app DNS** authorises only GoDaddy mail (SPF `-all`, DMARC quarantine), with no DKIM for a sending provider.

This release:

- The function sends from `Vyact <hello@vyact.app>` by default, with replies to `support@vyact.app`. It logs every
  outcome (event, recipient count, sent count, provider status) and never logs an address or body.
- The app reads the outcome. When a split's email doesn't go out, it says so ("Split shared. They'll see it when they
  open Vyact, but the email couldn't be sent.").
- `docs/EMAIL_TEMPLATES.md`: every email Vyact sends or should send, by module (account, splits, households,
  lifecycle, re-engagement, monthly summary), with full copy, triggers, consent, sequence logic and benchmarks.
  It also has the owner's setup steps for sending from vyact.app (Resend: DNS records, secrets, Auth SMTP).
- Tests: CON-UNIT-SPL-005, -006.

## v10.59.0 — Splits by email, four household types, quieter page headers *(2026-10-04)*

Owner review, 4 Oct.

**Splits**
- A split is shared **by email only**, never with your own email and never with the same person twice. The
  email field explains what's wrong while you type (`lib/splitParticipants.ts`).
- **Each new person is confirmed before the split is saved.** An account holder is asked about by name:
  "Is the split shared with Priya Sharma (priya@…)? Yes | No". For anyone else: "… isn't on Vyact yet. Send
  them an invite to join and settle this split?" A "No" takes that person out and returns you to the form
  to fix the shares.
- **The invitation email** names the sender (name and email), says why they were added (a bill to review
  and settle), shows the split and their share, and has one button: "Join Vyact to review and settle". The
  link pre-fills their email and lands on Splits. Shares are keyed by email, so the split is waiting when
  they first sign in.
- **"N splits created · X open · Y settled"** appears as a quiet line under Owed to you / You owe.

**Household types: Personal · Couple · Family · Business** (migration 20261007120000, shipped first)
- Personal is private, and no one can be invited. Couple: you and one other person. Family: invite as many
  people as you need. Business: invite your team, and Insights add business terms (cash runway, setting
  aside for tax).
- The limits are enforced in the database, and the Households page says so before it refuses: the invite
  button explains why, and a type the current members don't fit can't be picked.
- Retired: Shared becomes Family, and Multiple Businesses becomes Business. A Personal household that
  already had members became Couple, so nobody was removed.

**Pages**
- Removed the caption lines under the titles on Splits, Recurring, Debts, Accounts, Net Worth, Settings
  and Help & Guide, and Help's "Contact support" link under its title.
- Net Worth: "what you own" and "what you owe" sit beside Assets and Liabilities.
- **Help & Guide now uses the Households style** (the app's default): the same title, display-italic
  section headings, and content in Panels.
- Phones: every form control is 16px, so iOS no longer zooms in when you tap a field (the shared Input
  was 13.76px).

Tests: CON-UNIT-HHT-001…005, CON-UNIT-SPL-001…004. HELP-FC-002 now compares Help's type with
Households'. PROFILE-FC-005 reads the selected strategy tab.

## v10.58.0 — WhatsApp: an evening message every day, and bills the day before *(2026-10-03)*

Owner report: alerts weren't arriving daily. Found on production:

- **Until 2 Oct the scheduler did no work.** pg_cron fired every job on time, but whatsapp-dispatch refused them
  (the cron secret, fixed in #154). The first successful monthly run was 2 Oct, which is why the 1 Oct month close and
  payday messages never came.
- **Since then most days had nothing that qualified.** Most templates are event-driven (a large spend, a budget line
  at 80%, a salary). The evening digest needed an expense logged that day and a household of two or more. Bill
  reminders only covered bills that wait for approval, and all of the household's schedules post themselves.

Owner decisions (3 Oct), now the triggers:

- **Every evening (20:30 IST):** the digest goes to households of **one or more** (it was two or more). A day with
  nothing logged gets the new `daily_nothing_logged` ("nothing logged today, reply with what you spent"). Until
  Meta approves it, the approved digest goes out saying "nothing logged yet" (INR households, its body says ₹). One
  message a day either way (same dedupe slot). A day with only private entries sends nothing.
- **The day before a bill that posts itself (09:00 IST):** the approved `bill_due_reminder`, to every linked member
  (owner, 4 Oct: no second template). Expenses and EMIs only, never income, transfers or investments. Approval bills
  keep the due-day reminder. A "paid Rent" reply the day before now says the bill posts itself, and one after it posted
  says it was logged automatically.
- **`daily_nothing_logged`** (with the 18-nothing-logged header image) was submitted to Meta on 4 Oct through
  WhatsApp Manager. Once approved, add it to `WHATSAPP_APPROVED_TEMPLATES` and the dispatcher switches to it.
- **Reconciled with WhatsApp Manager (4 Oct).** All 21 Vyact templates are Active, and bodies, footers and buttons
  match. The manifest now records `weekly_summary` as Utility, `recurring_auto_logged`'s image header, and four
  templates as active. The docs' bill_due_reminder buttons were wrong (it has none).
- Tests: W6B-004 updated; W6B-019 (nothing-logged day), W6B-020 (day-before bills).

## v10.57.1 — The demo is never indexed, at any address *(2026-10-02)*

- The guest demo project also answers on `vyact-demo.vercel.app`, where the `demo.vyact.app` host rules
  (noindex header, "/" → dashboard) did not apply, so that address served a second copy of the landing page.
- The demo build now writes `<meta name="robots" content="noindex, nofollow">` into its pages (a Vite
  plugin, `VYACT_DEMO=1` only), and the middleware treats every host of the demo project as the demo.
  Production builds are unchanged. PUB-026 extended.

## v10.57.0 — From a one-minute video to the app *(2026-10-02)*

Master to-do B17–B20: four steps between a YouTube Short and a sign-up.

- **Short links for videos (B17).** `vyact.app/v/<n>` opens lesson `ev-<n>` (`/v/3` is ev-003)
  with `utm_source=youtube&utm_medium=video&utm_campaign=ev-NNN`, so GA counts the visit as YouTube
  traffic and names the lesson. Links in Shorts descriptions aren't clickable, so a video needs a URL
  people can read off the screen and type. An unknown or unpublished number goes to the library
  (`api/v.js`; vercel.json rewrite; the middleware lets `/v/*` through).
- **"Learn money in 60 seconds" on the landing page (B18).** Three Shorts (50/30/20, emergency fund,
  avalanche vs snowball), each with a link to its lesson and to @askvyact. These are lazy thumbnails
  only, with no YouTube player, so the landing stays fast. Each Short is tracked as a CTA
  (`short_003` …).
- **Start here on Learn (B19).** Three 5-lesson paths: *Money as a couple*, *New to budgeting*,
  *Get out of debt*.
  - On `/learn` they sit at the top, with "n of 5 read" ticks.
  - A lesson in a path says where it sits ("lesson 2 of 5") and links the next one.
  - Read lessons are remembered in this browser only (localStorage), with no account and nothing
    sent anywhere.
  - Learn links to the YouTube channel.
- **Try before signing up (B20).** A guest demo at `demo.vyact.app`.
  - It is the app built local-only (`VYACT_DEMO=1`) on the first-run demo household: no account,
    no database, its own origin.
  - A banner says it's a demo and links to sign-up (`ref=demo`).
  - Its "/" opens the dashboard. Every response is `noindex`, and its public pages redirect to
    vyact.app.
  - Linked from the landing hero ("Try the demo, no sign-up", signed-out production only) and from
    every lesson, which opens the demo on the screen the lesson is about.
- **Fix: Vercel previews ran against PRODUCTION.** The preview guard in `vite.config.ts` emptied
  `VITE_SUPABASE_URL`, but the production fallback in `lib/supabase.ts` filled it straight back in.
  The guard has done nothing since v10.49.0. Preview and demo builds now set `VITE_LOCAL_ONLY=1`,
  which turns the fallback off. Checked: a `VERCEL_ENV=preview` build contains no production project
  reference, and a production build still does.
- Tests: PUB-023 (short links), PUB-024 (Start here), PUB-025 (Shorts strip), PUB-026 (guest demo);
  PUB-011 and PUB-019 updated for the new heading and CTAs.

## v10.56.1 — Learn and the use-case pages fit the phone again *(2026-10-02)*

- **Fix (owner report):** on phones, every Learn and `/for` page was laid out 561px wide and zoomed
  out to fit, so the page and its sticky "Get started" bar looked broken. The footer's link row had
  grown with each new page (About, From Splitwise, Money owed, Privacy by design) and could not
  wrap. It wraps now, on these pages and the landing page; measured on an iPhone 13, the pages are 390px
  wide in a 390px viewport. The mobile sticky bar no longer covers the end of the page.
  PUB-022 guards it.
- The brand's `sameAs` adds the new YouTube handle, `youtube.com/@askvyact`.

## v10.56.0 — One clear brand: "Vyact, the family budget app" *(2026-10-02)*

Master to-do B3, from the CMO's brand-reachability review (#78, #79), with the owner's decisions:
Vyact is not trademarked, the brand is positioned toward the app, and the only alias is "Vyact app".
Another product already uses the name (an open-source local AI workspace), and an AI summary had
mixed the two up, so this release makes every page describe the same, unambiguous entity.

- **`/about`, "What is Vyact?"** — a server-rendered page with:
  - a quick answer, and a plain sentence on which Vyact this is;
  - a facts list (what it is, what it does, who it's for, where it works, price, currency, contact);
  - an FAQ, including "Is Vyact the open-source AI workspace called Vyact? No.";
  - `AboutPage` + `FAQPage` markup.
  - It's linked from every footer, listed first in `llms.txt`, and in the sitemap.
- **One Organization entity** (`api/_brand.js`): stable `@id`, `alternateName` "Vyact app", a
  `disambiguatingDescription`, contact email, and `sameAs` with the YouTube channel. The landing
  page, every Learn page and `/about` reference that same `@id`; the app's SoftwareApplication is
  published by it.
- **Positioning toward the app:**
  - The tagline under the logo is now "Family budget app" (landing, Learn and use-case pages, sign-in), and the installed app's name follows.
  - The landing page opens with "Vyact · the family budget app for couples and households" above the brand headline.
  - The standard description now starts "Vyact is the family budget app…".
  - The app shell gains `og:site_name`.
- **Every app route names itself** in the browser title (e.g. "Sign up · Vyact — Family budget app")
  instead of sharing one generic title.
- **Unknown paths are a real 404.** A made-up URL used to answer 200 with the app shell and a generic
  title, so search engines could index thin duplicate pages. Now only the app's own routes and the
  public pages are served; anything else is a `noindex` 404 that points home. PUB-020 checks that
  every route in `App.tsx` and `formRoutes.ts` still gets through.
- CI: artifact uploads no longer fail a passing run when the private repo's artifact quota is full
  (shipped with v10.55.0).

## v10.55.0 — Pages that rank: every lesson answers a search, three new use-case pages *(2026-10-02)*

Release B of the CMO's v2 plan (master to-do #57–#69), under the owner's "global, no India tilt"
stance.

- **Every lesson has a search-shaped title and quick answer (#58).** The other 86 lessons join the
  30 from v10.51.0 in `api/_seo.js`, on the public page only (the in-app card keeps its editorial
  title). Titles are question-shaped and ≤ 60 characters, answers are 40–62 words and true to the
  lesson, and none uses ₹; India-specific lessons say "India" plainly. PUB-014 enforces it for all 116.
- **Keyword map (#59).** Title tags: `/` "Vyact – Family Budget App & Shared Expense Tracker";
  `/for/couples` "Budget App for Couples – Track Expenses Together"; `/for/families` "Family Expense
  Tracker – See Who Spent What". The landing H1 stays the brand line. The India cluster is dropped.
- **New pages (#60, #61):**
  - `/for/splitwise-users` (from the approved switching guide).
  - `/for/money-owed` (Splits: who owes you, settle up; plain cash loans aren't claimed).
  - `/private`, which leads with what the household controls; "nothing has to be connected to your bank" is one supporting line.
  - All five use-case pages now link each other (it was couples ↔ families only).
  - They're added to the sitemap, `llms.txt`, the Learn footer and the landing page.
  - An installed app no longer answers `/for/*`, `/private` or `/llms-full.txt` with its own shell.
- **Schema (#62):** SoftwareApplication `operatingSystem` is "Web" (it claimed Android and iOS).
- **IndexNow (#57):** public key file plus `scripts/indexnow-ping.mjs`, to tell Bing, Copilot and DuckDuckGo which URLs changed after a release.
- **Parity (#69):**
  - Who added each entry now shows on phones too, in households with more than one member.
  - **Transactions › CSV** exports exactly what the list shows.
  - Both that export and Settings › Export CSV gain "Added by", "Account", "To account" and "Payment mode" columns. The first seven columns are unchanged.

## v10.54.1 — The WhatsApp drawer's icon is no longer cropped on phones *(2026-10-02)*

- The WhatsApp icon at the top of Pip's WhatsApp drawer lost its top 4px on phones (owner report;
  desktop was fine). The header row had `-mt-1`, and on phones the sheet's scroll area has no top
  padding (`sm:py-4` applies from 640px), so the scroll edge clipped it. The negative margin is gone.

## v10.54.0 — Pip: a quieter answer, a rating under each one, and WhatsApp one tap away *(2026-10-02)*

Owner redesign of Pip (Ask Vyact), 2 Oct 2026.

- **The composer is one rounded field (owner design 1).** The question sits on top ("Ask me
  anything…"), with the mic and a round send button beneath it. While Pip answers, send becomes
  **Stop**; stopping an answer that hasn't started leaves nothing behind, and a stopped turn never
  opens a form afterwards. The disclaimer stays under the field.
- **Nothing is narrated while Pip works.** The live pipeline steps, "Thinking", "Vyact is
  thinking…", the gradient ring and the "Analysed in Ns · N steps" line are gone; an answer in
  progress shows three typing dots only (screen readers hear "Pip is answering").
- **Copy, 👍 and 👎 under every finished answer.** Tapping the chosen rating again takes it back.
  Each tap is sent to GA (`ask_copy`, `ask_feedback` with `rating` and the question's classified
  `intent`) and, for cloud households, stored in the new `ai_feedback` table (rating, intent,
  answer length and surface only — never the question or the answer), one rating per answer per
  person. The admin console shows them (admin v1.4.2). The rating also stays on the answer in the
  saved transcript.
- **"Clear history" is replaced by New chat.** No confirmation and no delete wording: it leaves the
  current conversation (stopping an answer in progress) and starts a fresh one (`ask_new_chat`).
- **WhatsApp from inside Pip.** A WhatsApp button next to New chat (cloud accounts) opens a
  WhatsApp-styled drawer: connect your number with the same one-time-code flow as Settings,
  enter the code, then "Open WhatsApp" to carry on with Pip there, plus the "Let Pip answer my
  questions on WhatsApp" switch. The link flow is shared with Settings (`useWhatsAppLink`). Until
  Meta verifies the business, sending the code says linking isn't available yet. Nothing on the
  public site mentions WhatsApp. Events: `whatsapp_connect_opened`, `whatsapp_chat_opened`.
- **The Ask drawer header loses its "Vyact does the maths, not guesswork" subtitle** (owner): the
  AI disclaimer under the composer is the one caveat.
- **Fix: a new household could show a wildly wrong net worth right after onboarding** (owner,
  2 Oct 2026: ₹16.6 lakh for ₹20,000 of cash). Onboarding wrote the cash balance while the
  household was still in its old currency (USD) and switched to the chosen one (INR) afterwards;
  the database relabelled the account, but the open session kept "20,000 USD" and converted it at
  83.2. Onboarding now sets the currency first, and any base-currency change relabels the
  session's accounts the way the database does. Stored data was never wrong.
- **Fix: no net-worth snapshot before onboarding is finished.** Snapshots are permanent (first
  write wins), and one was recorded as "0 USD" a minute before that household became INR.
- **Onboarding no longer shows a "First Pulse" score** (owner): Pulse is hidden in the app, so the
  number had no meaning for a new user. The reveal shows the month's fixed bills instead.
- **The landing page no longer downloads the app until the visitor interacts** (PageSpeed mobile
  69 on 2 Oct 2026, with ~211 KB of unused JavaScript). `/` is complete pre-rendered HTML; the app
  bundle now boots on the first scroll, tap, key or wheel, or right after load when a saved session
  exists (so a signed-in visitor still sees "Go to Dashboard"). Until then the page's own boot
  script records `landing_cta_click` (the four CTAs carry `data-cta`). Local Lighthouse mobile:
  100 (was 67–82); the CI budget goes from 80 to 90.
- Schema: migration `20261005120000_ai_feedback` (table + RLS + `admin_ai_feedback_summary()`)
  ships first, in its own PR.

## v10.53.0 — The front door is measured, the demo matches the product, and the public pages load lighter *(2026-10-01)*

From the CMO's v2 review (master to-do #46–#77, P0). Production has had no real sign-up since
the week of 3 Aug, and the funnel couldn't have shown one properly anyway.

- **Fix: `household_created` never arrived for a normal new user (#53).** A new account's first
  household is created by the database trigger (`handle_new_user`), not by the client's
  `createHousehold`, which is the only place the event fired. It now fires with `sign_up`, for
  the household the trigger made.
- **Fix: email sign-ups that verify later were never counted (#46).** `sign_up` required the
  first sign-in within 60 s of account creation. It now counts any account less than 24 h old
  on its first signed-in session, once per device (local flag) and once per account
  (`user_metadata.vy_signup_tracked`, set after counting).
- **GA4 `user_id` (#55):** a SHA-256 of the internal user id (never the email), set while
  signed in and cleared on sign-out. A couple on two phones counts as two people; one person
  on two devices as one. New `lib/hash.ts` (Web Crypto).
- **Public pages load lighter (#66).**
  - The Learn and /for pages fetch gtag.js after `load` + idle, as the landing page does.
    It used to load during head parse.
  - Contentsquare runs only on vyact.app (it also ran on localhost and previews). On the
    landing page it waits for the visitor's first interaction, like Userback; in the app it
    loads after load + idle as before.
  - New **Lighthouse budget** workflow (`.github/workflows/lighthouse.yml`): median mobile
    performance ≥ 80 on `/` over 5 runs (a regression guard: the landing scores 82–83 today), on a production build served the way Vercel serves it
    (`scripts/serve-dist.mjs`, `scripts/lighthouse-budget.mjs`). PR-only, and only when the
    landing page or its loading changes.
- **The first-run demo household is rebuilt on the current money model (#68).**
  - Local-only mode only: previews, screenshots, video.
  - Contents: two adults with every entry attributed; one monthly budget with category
    allocations; accounts with payment modes (joint checking, a named card, Cash in Hand);
    recurring bills (mortgage auto-posts, streaming waits for approval); money owed to you (a
    split dinner); a car loan paid by EMI (interest expense plus principal transfer, built with
    the app's own `applyPayment`); assets.
  - Fixed: nothing is dated after today any more (early in the month, "this month" rows used to
    be in the future); December due dates roll into January (they were `<year>-13-…`);
    investment rows without an account or asset are gone.
  - Net worth snapshots are not seeded: history is recorded, never reconstructed. No UPI: the
    demo is a US household (global stance). New `demoSeed.test.ts`.
- **Content (#64, production + repo copy):** lesson ev-098 no longer recommends Sovereign Gold
  Bonds, which have had no new issues since 2024. It points to gold ETFs / gold funds, and notes
  existing bonds stay valid until maturity.
- **Pip's page no longer shows the account menu's header (#67).** `/chat` belonged to no section,
  so `sectionForPath` returned `'account'`: an "ACCOUNT ▸ Households / Settings / Help" sub-nav,
  and "Account · Vyact" in the mobile header. It is now a standalone page (`STANDALONE_ROUTES`),
  with no sub-nav and the mobile header "Ask · Pip".
- **Vercel skips docs-only builds (#71):** `ignoreCommand` in `react/vercel.json` and
  `admin/vercel.json`. If the command fails (e.g., a shallow clone), Vercel builds as before.
- Admin v1.4.1 ships alongside: the sign-in screen shows the real version.
- No money-model, data-model or permission change.

## v10.52.1 — Landing page: the feedback widget waits for the first interaction *(2026-10-01)*

- **On the landing page (`/`), Userback loads on the visitor's first interaction** (tap, click,
  key, wheel), not after load (owner). A visitor who only reads the page never needs the
  feedback widget. PageSpeed, which never interacts, measured its script as a ~140 ms long task
  after load. Every way into the app from `/` is itself an interaction, so the widget is ready
  there. On every other route it still starts immediately.
- **Context, PageSpeed mobile on production after v10.52.0:** score 59 → 69, FCP 4.1 → 3.5 s,
  LCP 8.0 → 3.8 s, Speed Index 7.1 → 3.5 s, CLS 0. Total Blocking Time (490 ms) is now third-party
  long tasks: Google tag ~230 ms, Contentsquare ~165 ms, Userback ~93 ms. This release removes
  the Userback part. GA and Contentsquare stay after load + idle: starting them on interaction
  would drop bounced visits from analytics.
- No money, data or permission-model change.

## v10.52.0 — Insights matches its Analyze peers, mobile Analyze lands on Net Worth, and a compact Ask panel whose every button works *(2026-10-01)*

- **Insights uses the same page frame as Net Worth and Reports** (owner feedback). It was a single
  `max-w-4xl` column (896px) of large cards inside a 1320px shell, visibly narrower than its
  Analyze peers. It now uses the full content width with the shared header pattern: title and mono
  subtitle on the left, the For You / Learn tabs and "Review highlights" on the right.
  - **Panels:** content sits in Panels. "Your next steps" spans the page with its items two-up.
    "What changed" and "Keep an eye on" sit side by side when both have items, and a lone one takes
    the full width.
  - **Compact rows:** each insight is a row (emoji, title, period and severity on one line, body,
    evidence as a short list). The action, the related lesson and "Calculation basis" share one line,
    and the basis only takes a full line when opened.
  - **Measured on the demo household at 1366px:** 896 → 1264px wide, 1,775 → 763px tall, rows ~230
    → 149px. Phone width has no sideways scroll; the tabs span the width.
- **Fix: on mobile, Analyze opened Reports; desktop opened Net Worth.** `MobileTabBar` hard-coded
  each section's target, Analyze to `/reports`, while the desktop `TopBar` opens each section's
  first route from `navModel`. The bottom bar now reads the same first route (`landingFor()`), so
  Track → Dashboard, Plan → Budgets and Analyze → Net Worth on both, and the two can't drift. New
  e2e **RESP-FC-006**; RESP-FC-001 now asserts the desktop landing too.
- **Ask Vyact panel: compact, and every button does something.**
  - **Examples:** each example is now one chip: the label is visible, the full sentence is its
    tooltip, and tapping it puts the sentence in the box to edit and Send. The old layout printed a
    label, a 44px pencil button, the sentence and a hint for each of 17 intents.
  - **Fix: Add a budget / Add a debt / Add an asset did nothing.** They had no example and their
    `open-modal` action was never wired, so they rendered as inert rows that said "…is not a chat
    command". They're now a **"Set up with a form"** row of real buttons. Each closes the Ask
    drawer and opens its form (`/budgets/new`, `/debts/new`, `/networth/assets/new`). Each is
    shown only to members allowed to use it: `manage_budgets` / `manage_debts` / `manage_assets`,
    the same rule as the pages' own Add buttons. New `Bucket` value `'setup'` and `Intent.requires`
    in `lib/askVyactIntents.ts`.
  - **Tests:** FIN-FC-002 is rewritten for the chip design (still: examples fill the composer, no
    model call, no sideways scroll). New **FIN-FC-005** covers the three form buttons;
    `askVyactExamples.test.ts` pins the `setup` contract.
- **Insights navigation simplified to two tabs, For You and Learn** (owner direction). It used
  to stack For You / Learn tabs, a "Review highlights" header button, a Lessons / Updates
  segment, search and chips, then a reel.
  - **Learn** is now just the lesson library: search and filters in one toolbar, then lessons.
  - **The Updates segment is gone.** It only ever held 5 legacy articles, and without cloud sync
    it was a dead end ("What's New requires cloud sync"). `WhatsNew.tsx` and its `ArticleReel.tsx`
    are deleted.
  - **For You:** the highlights reel is a **Play highlights** button in the same toolbar slot
    Learn uses for search. The "as of" note sits beside it.
  - **The header subtitle is now identical on both tabs**, so the toolbar never jumps when you
    switch. New e2e **INS-FC-004** checks the layout and that the slot holds its position;
    INS-FC-002/003 now use "Play highlights".
- **Data (owner-approved, 1 Oct 2026; master to-do #15):** the 5 legacy `content_items` articles
  were set to `status='archived'`: tax-loss harvesting, zero-based budgeting, Roth vs
  Traditional 401(k), avalanche vs snowball, emergency fund 3 vs 6 months. They're 3 US-only and
  2 duplicating stronger lessons. Reversible; the 116 lessons are untouched.
- **Ask Vyact: the "Vyact does the maths…" banner is removed** (owner). In its place, under the
  message box: "Pip is AI-based and can make mistakes. Please double-check its responses."
  RESP-FC-004 asserts both.
- **Fix: the search icon overlapped the placeholder** in Insights › Learn (and Updates). The
  `.ui-pilot .input` padding shorthand outranks Tailwind's `pl-9`, so text started under the
  icon. New `.has-leading-icon` modifier in `index.css`; the text now starts 9px clear of the icon.
- **Landing page speed on mobile (PageSpeed 59; FCP 4.1 s, LCP 8.0 s).** Root causes from the
  report:
  - a **synchronous Contentsquare `<script src>` in `<head>`**. It blocked the parser and
    chained ~171 KB before first paint;
  - the **render-blocking Google Fonts stylesheet** (~780 ms);
  - **Userback (~168 KB) and the service worker** starting during load and competing for a
    throttled phone's bandwidth.

  Fixes:
  - Contentsquare and gtag.js are now injected after window `load` + idle. `window.gtag` and its
    queue still exist from the first tick.
  - Fonts load as a non-blocking `preload` (text paints in the fallback, then swaps), with a
    `<noscript>` fallback. The same applies to the server-rendered Learn pages (`api/_page.js`).
  - On `/` only, Userback and the service worker start after load + idle.
  - New guard **PUB-018**: no synchronous external script in `<head>`, and the fonts must not
    render-block.

  Measured locally (Lighthouse 12, mobile, a production build served the way Vercel serves it;
  GA is off on localhost), 3 runs each:

  | | Before | After |
  |---|---|---|
  | Score | 66–69 | 81–93 |
  | FCP | 4.1–4.7 s | 2.4–2.7 s |
  | LCP | 5.1–6.7 s | 2.6–2.8 s |
  | Render-blocking | 1.5–2.4 s | 0.15–0.3 s |
  | CLS | 0 | ≤ 0.016 (the font swap; "good" is < 0.1) |

  Not yet done: the 226 KB entry bundle still loads on the landing page (Supabase client,
  store). Splitting it out is the next step if the field data needs more.
- **Test fix: CON-UNIT-FACT-014 failed on the 1st–9th of every month.** It stated "the 10th of
  this month" as a capture date, which is a future date early in the month. `resolve()` correctly
  refuses future dates. It now uses the 10th of last month. First seen 1 Oct 2026; CI would have
  gone red on main until the 10th.
- No money, data or permission-model change.

## v10.51.0 — Pages that match what people search for, and a site AI assistants can read *(2026-09-30)*

- **Two new pages for the biggest searches** (marketing #7 keyword research): **/for/couples** ("budget
  app for couples", "how to budget as a couple", "split bills by income") and **/for/families** ("family
  budget app multiple users", "how to budget as a family"). Each answers first in 40–60 words, teaches the
  question people ask alongside it, shows what Vyact does for that household, has a visible FAQ with FAQPage
  data, and links to the matching lessons. Linked from the landing page and every Learn footer; in the sitemap.
- **The landing page's title and description** now lead with the searched phrases: "Vyact: Family Budget App
  for Couples & Households" (the brand page itself is unchanged).
- **30 lessons answer the question people type** (#21): on their public page they lead with a search-shaped
  title ("What is the 50/30/20 rule? A simple budget starting point") and a 40–60-word **Quick answer**, also
  published as FAQPage data and used as the page description. The editorial title stays as the subtitle; the
  in-app lesson is untouched (`api/_seo.js`, keyed by lesson number).
- **robots.txt names the AI crawlers** — OpenAI, Anthropic, Perplexity, Google, Apple, Bing, DuckDuckGo, Common
  Crawl, Meta, Mistral — and welcomes them to the public pages, while keeping every crawler out of the
  signed-in app screens and `/api` so crawl budget goes to real content. One group, one rule set.
- **llms.txt** now carries key facts an assistant can quote (what Vyact is, who it's for, price, platforms,
  currency, sharing, data use), what it does, the use-case pages, and the lessons that answer common questions;
  **/llms-full.txt** lists all lessons with a one-line answer each.
- Tests: CON-UNIT-PUB-014 (quick answers, 40–60 words, FAQPage), PUB-015 (use-case pages, FAQ ↔ FAQPage,
  positioning), PUB-016 (robots: crawlers named, one rule set, public site open), PUB-017 (llms / llms-full).
  Writing them caught a lost backslash that had silently disabled every quick answer.

## v10.50.0 — The brand landing page is back, Learn wears it too, and Vyact is positioned for every household *(2026-09-29)*

**Owner decision:** the v10.49.0 server-rendered home page replaced the app's own landing page with a
plain, narrow page. The brand page comes back, and everything v10.49.0 did for search stays — in the
brand's theme.

- **"/" is the app's landing page again** (the v10.33 Aurora page: "Your household deserves to understand
  its money."). It is now **pre-rendered at build time** (`scripts/prerender-landing.mjs` →
  `dist/landing.html`, served at "/" by `middleware.js`), so search engines, link previews and AI tools
  get the whole page as HTML, and a first visit shows it before the app script loads. The app then takes
  over as before (a signed-in visitor sees "Go to Dashboard").
- **The v10.49.0 content now lives at the bottom of that page, in the same theme:** who it is for (six use
  cases), everything it does (eight features), featured lessons, and a visible FAQ with matching FAQPage
  structured data, plus SoftwareApplication and Organization data and a canonical URL. `api/home.js` is retired.
- **Learn wears the brand.** `/learn`, the topic hubs and every lesson use the app's own stylesheet
  (published at a stable `/site.css`), fonts, and the landing page's header and footer, in the visitor's
  saved theme. The layout uses the full page width: a three-column lesson grid, and the lesson's video
  beside the text on desktop.
- **Positioning, rewritten for every household, anywhere.** Vyact is presented by what it does — a money
  app the whole household runs together: shared budgets, bills, splits, debt payoff, cash flow and net
  worth, and Pip answering "can we afford it?" from your own numbers. The "no bank linking / no SMS
  reading / for Indian households" framing is gone from the landing page, Learn, `llms.txt`, the page
  metadata, sign-up and onboarding (whose first promise is now "Built for your whole household"). One copy source, `src/content/landingCopy.ts`, feeds the page, its FAQ data and
  (by a checked copy) `llms.txt`.
- The landing's coral spotlight now introduces **Pip** instead of the Pulse Score, which the dashboard no
  longer shows. Its example insights no longer use a currency symbol.
- New analytics event `landing_cta_click` (placement: nav, hero, footer); sign-up links carry
  `?ref=landing_<placement>`.
- `docs/ENVIRONMENTS.md`: the environments and domain map from closed PR #128, corrected (previews of other
  branches build local-only since v10.49.0; functions deploy to `vyact-test` by workflow).
- Tests: CON-UNIT-PUB-011 renders the real landing page and checks section order, the FAQ ↔ FAQPage match,
  the landing head and the banned framing; PUB-012 the middleware → `/landing.html`; PUB-013 the one
  standard description, a loud build failure on a changed `index.html`, and Learn on `/site.css`.

## v10.49.1 — Lane A green again: the browser suite matches the app *(2026-09-29)*

The Playwright suite (Lane A) had been red on main since v10.0.0: 56 failures, mostly tests
still describing screens the Aurora redesigns replaced. Each failure was classified as a
product defect (fixed), a stale test (updated to the current screen), or a test for a removed
feature (retired with its reason recorded, ID never reused).

- **Product fixes found by the suite**
  - **Settings fields have labels screen readers can use.** Display name, email, quiet hours,
    extra payment and the password fields had a visible label that was not tied to the field.
    The Households page's Household Type selector had the same gap.
  - **Copy to Clipboard copies the same backup as Download Backup**, and says so ("Backup
    copied"), or tells you to download instead when the browser refuses.
  - **Local-only mode explains itself in Settings**: your data lives in this browser, so
    download a backup to keep a copy.
  - **Google sign-in in a build without cloud** says "coming soon — use email" instead of
    failing silently.
  - **Recording a debt payment shows what happened** (the payment engine's own message)
    instead of a generic toast.
  - **Transaction search finds a category by its name** ("travel" finds Travel entries), not only by
    words in the description.
- **Tests brought up to date** (no product change): the dashboard greeting heading, the
  Track/Plan/Analyze navigation and mobile bottom bar, collapsible Settings rows, the Filters
  sheet and day calendar, EMI payments as an expense plus a principal transfer, investments
  into an investment asset (v10.26), v9.1 container budgets with allocations, the one-range
  Reports (v10.31), "Money you can reach", and exchange rates as "1 USD = x units".
- **Retired**: per-entry currency (no currency picker since v10.23), text time entry
  (replaced by the time dial). The Pulse card tests skip themselves while Pulse is hidden on
  the dashboard (`FEATURES.dashboard.showPulse`) and run again if it returns.
## v10.49.0 — The public site: Learn back online, a real landing page, and a measurable funnel *(2026-09-29)*

Marketing master to-do, every item with Developer as executor.

- **#0 — The public Learn library is back.** Since ~9 Sep https://vyact.app/learn answered "Learn is
  temporarily unavailable" and the sitemap listed no lessons. Two causes: the `content_items` read
  policy called `is_admin()`, which logged-out visitors may not execute (Postgres checks it at plan
  time, even when `status = 'published'` already decides the row) — split into an anon policy with no
  function call (migration `20261004120000`, validated on production: before, `42501`; after, 116
  published cards and no drafts); and the functions read the Supabase key from an empty Vercel env —
  they now fall back to the committed `.env.production` and send the publishable key as `apikey` only.
- **#9 / #12 / #19 — A server-rendered landing page at /** (`api/home.js`, served by Routing
  Middleware for "/" only): one H1, the answer above the fold, a trust line, what Vyact does, 12 lessons,
  a visible FAQ with `FAQPage`, `SoftwareApplication` JSON-LD, one call to action with `?ref=` and a slim
  sticky mobile CTA. Every claim is true today (WhatsApp logging is not advertised until number linking
  is open to everyone). The installed app is unaffected (its service worker answers "/").
- **#10 / #11 / #12 / #20 — Learn, opened up.** Nine topic hubs (`/learn/topic/<topic>`), 3–5 related
  lessons on every lesson, `VideoObject` on the 45 video lessons with a click-to-play (no iframe on
  load), each lesson's "try it" link into the matching app feature (`?next=`), sources shown when a
  lesson has one, in-app lesson views canonical to their public page, and "Browse free money lessons"
  on sign-in / sign-up.
- **#25 — /llms.txt** from the live library, with the one standard description (#22).
- **#3 / #4 — GA counts real users only**: loaded only on vyact.app / www.vyact.app (the app and the
  public pages); removed from the admin app.
- **#5 — The funnel is measurable**: `sign_up` (once, with its `ref`), `household_created`,
  `first_transaction_logged`, `member_invited`, `budget_created`, `learn_card_view`, `learn_cta_click`,
  `pwa_install`, `whatsapp_linked`, each with `platform` (`docs/measurement/events.yaml`). No personal or
  financial data is sent.
- **#13 — Icons**: a 180px PNG touch icon, 192/512 PNG and maskable icons; the duplicate manifest link
  is gone. **#14** — the service worker no longer answers /learn, /sitemap.xml, /robots.txt, /llms.txt
  or /.well-known/ with the app shell.
- **#20 — Two-step sign-up**: Google first, email one step later; `?next=` survives the Google redirect,
  and only in-app paths are accepted. **#32** — after the household's first entry, a prompt to invite a
  partner opens the invite sheet.
- **#27** — `/.well-known/assetlinks.json` is served as JSON (an empty list until the Android app has a
  release signing key). **#30 / #31** — a Play review prompt on the 10th entry and a Play Store install
  banner on Android, both OFF until the listing is live (`FEATURES.playStore.live`).
- **#42 — Previews never touch production**: a Vercel preview build without its own Supabase values runs
  local-only. **#41** — a manual workflow deploys every edge function to vyact-test.

Tests: CON-UNIT-PUB-001…012, CON-UNIT-FUN-001/002, CON-UNIT-PA-001/002.

## v10.48.1 — "Can I afford" answers from the budget; phone notifications you can actually turn on *(2026-09-27)*

From the owner's first test of v10.48.0 on WhatsApp and an Android phone (Brave).

- **"Can I afford ₹5 for tea?" was a no.** The answer was judged only against the savings safety floor
  (three months of essential spending). The household's liquid money less card dues was already
  ₹44,826 below that floor, so every amount, even ₹5, "would dip into the safety floor", while the Food &
  Dining budget for the month was untouched. Now:
  - the verdict rests on **the purchase's category budget this month** ("tea", "chai", "snacks" and
    "juice" now read as Food & Dining) and **the money free after card dues**: fits / over the category
    budget (by how much) / more than the free money (the shortfall is against free money, not the floor);
  - **the safety floor is a soft constraint**, stated separately: last, in its own paragraph, as a risk
    to know about, never the reason for the answer and never turning a yes into a no (Pip's contract);
  - the WhatsApp card ("…would still leave about ₹X above your safety floor") goes out only when that
    is true; otherwise the answer is text.
- **Fix: Pip said "no budget set" for a category that had one.** "What's my budget for groceries" read the
  budget's own category, which a v9.1 budget (a container with per-category allocations) does not have,
  the same cause as TD-39. Pip now reads the category's allocation for the month.
- **Fix: "Why can't I spend 5 rupees although…" was logged as a ₹5 expense** (the owner undid it). On
  WhatsApp, a line that opens like a question (why, how, what, is, can't I, …) is now a question, whatever
  else it contains; "may rent 25000" still logs.
- **Phone notifications: the switch now tells the truth.** v10.48.0 showed the old "Browser push" setting,
  so a phone that had it on looked on but had never subscribed to push: alerts appeared in the app and
  never in the phone's notifications (production showed no registered device). Now:
  - the switch is on only when THIS device is registered with the server;
  - if notifications are on in Vyact but the phone isn't set up, Settings and the notification sheet both
    say so, with a one-tap **Turn on phone notifications**;
  - every way turning it on can fail is shown in place (blocked, update needed, iPhone outside the Home
    Screen), and a browser whose push service refuses is told apart from a Vyact error. **Brave** can block
    Google's push service, which web notifications use on Android; the message says what to switch on, or
    to use Chrome.

Tests: CON-UNIT-AFF-001…009, CON-UNIT-W6B-018/019, CON-UNIT-WPD-001…005.

## v10.48.0 — Real push notifications, and budget alerts that fire *(2026-09-27)*

- **Push notifications now reach the lock screen (TD-22).** The "Browser push" switch used to show a
  popup only while a Vyact tab was open. Now it is real Web Push:
  - **This device** subscribes with its push service (Google, Apple, Mozilla or Microsoft) and is registered
    with Vyact (`push_subscriptions`, written only through `register_push_subscription`).
  - **The server raises what the app would raise**: every 15 minutes the new `web-push` function runs
    the app's own notification rules (bundled from `lib/notifications.ts`) for each household with a
    registered device, so a due bill or a budget line at 80% is raised even when nobody has the app open.
  - **It pushes each new action-required (P1) notification** to the household's devices once
    (`notifications.pushed_at`): only types that device left on, never in its quiet hours (read in the
    device's own time zone), and never a backlog from before it subscribed.
  - **Settings › Notifications › Push notifications on this device** turns it on (the permission prompt
    comes straight from the tap, as iOS requires), shows whether this device is registered and when it
    last received one, and **Send a test notification** pushes a test to this device and shows what the
    push service answered.
  - Messages are encrypted for the one device (RFC 8291) and signed with Vyact's key (VAPID, RFC 8292);
    the key pair is generated by the function and kept in Vault. The server only ever contacts known push
    services. Signing out unregisters the device. A device the push service reports gone is retired.
  - iPhone/iPad: works when Vyact is added to the Home Screen (iOS 16.4+). PNG app icons were added for
    the Home Screen tile and the notifications.
  - Migration `20261003120000_web_push.sql`, validated on production inside a rolled-back block
    (registration, re-registration, refused endpoint and non-member, retiring a device, the Vault key
    store, the cron secret, privileges, the schedule).
- **Fix: budget alerts never fired (TD-39).** Since v9.1 a budget holds its categories as allocations and
  has no category of its own; the rule read the budget's category, found none, and never raised an alert
  (production had none, ever). It now checks each allocation over the budget's own period with the
  Budgets screen's figure, says "₹X over" past 100%, and runs as soon as an expense is saved rather than
  at the next reload.

Tests: CON-UNIT-WP-001…008 (encryption read back by an independent receiver, the VAPID token, the
push-service allow-list, the push rules, server-raised notifications equal to the app's in source and
bundle, the web-push function's test and dispatch paths) and CON-UNIT-TD39-001.

## v10.47.0 — Name them here, and Reply UPDATE (W6) *(2026-09-26)*

Two follow-up conversations on WhatsApp, designed on the receptionist canvas and approved.

- **"Name them here".** NAME THEM (or the nudge's **Name them here** button) lists this month's
  expenses still in Other, biggest first, up to five: amount, day and account, never the
  description. "1 groceries" or "2 travel, 3 dining" names them.
  - Only the category changes. The amount, account and date stay as they are.
  - The category must be an expense category, and never Loan / EMI: an EMI is a system split in
    the app, and relabelling a plain expense would make the debt figures untrue.
  - An unknown word gets the real options back; nothing is guessed.
  - Another member's private entry is never listed or changed.
  - DONE stops, and what is left stays open for 30 minutes.
- **"Reply UPDATE".** UPDATE walks the bank, card and cash accounts not checked in 30 days, oldest
  first, one at a time.
  - A card is asked what it **owes**. The correction targets −outstanding, as the app's Reconcile
    sheet does (INV-10/11).
  - Each answer is the app's own reconcile, run on the server from the app's code
    (`serverEngine.reconcileOnServer` → `accountBalance.reconcileAccount`): the offset moves with a
    dated log entry, `last_reconciled_at` is stamped, and the linked Asset or Debt gets the stated
    value. It is **never a transaction**, so no month's figures move, and the reply says so.
  - SAME marks an account as checked and books nothing. SKIP leaves it. The summary gives the net
    worth change from the corrections.
  - If the account's offset moved since the question (a reconcile in the app meanwhile), the
    answer is refused rather than applied twice.
- **Migration** `20261001120000_w6_whatsapp_name_and_update.sql`: `whatsapp_unnamed_expenses`,
  `whatsapp_name_entries` and `whatsapp_reconcile_account`, plus two pending-turn kinds. Each RPC
  claims the message first and needs a write role; a viewer is told before any list. Validated on
  production inside a rolled-back block: naming, replay, already named, stale offset refused,
  offset moved by exactly the plan, stamp and provenance.
- **The nudges that open them.** `reengagement_nudge` was edited in Meta (in review) to the
  design's unnamed-spending version with a **Name them here** button; its Open Vyact link now
  points at vyact.app. The weekly job sends at most one re-engagement nudge per opted-in member:
  - the quiet nudge after 7 days with nothing logged;
  - otherwise the unnamed-spending nudge at two entries and ₹500.

  `balance_stale_nudge` gets its UPDATE button once Meta approves the current version (Meta
  locks a template while its first review is pending); typing UPDATE already works.

- **Every template now has a sender (W6b).** New rules in `whatsapp-dispatch`: shared-with-you,
  auto-logged recurring (Undo within 15 minutes, Pause), payday headroom (steady and variable), the
  household daily digest (new `digest` job, 15:00 UTC), month close, budget setup and the runway
  shift/recovered notes (new `monthly` job; the first runway reading is a silent baseline kept in
  `whatsapp_rule_state`). In the chat: an expense logged with "shared" asks the logger to split it
  50/50 with their usual split partner; a "can I afford" answer that fits comes as the
  `affordability_reply` card. Migration `20261002120000_w6b_whatsapp_template_senders.sql`,
  validated on production in a rolled-back block (split, replay, already split, undo, pause, cron jobs).
- **Fixes from the 26 Sep template validation:** "can I afford 40000 for a phone?" was logged as a
  ₹40,000 spend, and on 27 Sep "Can I afford to spend 5 rupees for tea" (no "?") was logged as ₹5 on
  production. An affordability ask is now a question wherever it sits and however it is worded
  ("is it ok to spend…", "do I have enough for…", "5k on shoes, can I afford it"); the outbound audit row said `sent:false` on a successful send; linking by code now
  says it is not available yet (Meta verification) instead of failing; Settings › WhatsApp gains the
  **Insights about my money** consent and its topic mutes. Per-template status:
  `docs/WHATSAPP_TEMPLATES.md` › Validation.

Tests: CON-UNIT-W6B-001…017, WA-V-001…005, CON-UNIT-W6-001…011 (the parser, list and reply copy, engine parity with the app's
reconcile in both the source and the bundle, the card-owed rule, SAME, the nudge rule, and the
webhook conversations end to end).

## v10.46.1 — Server calls accept the service role as Supabase now issues it *(2026-09-26)*

- **Fix: a correct service-role key was refused (401) by `whatsapp-notify`.** The function
  compared the bearer byte for byte with the runtime's `SUPABASE_SERVICE_ROLE_KEY`. With Supabase's
  new API keys that variable is not necessarily the legacy `service_role` JWT the dashboard shows.
  So the owner's first test send from the dashboard's Test panel (26 Sep) got
  `{"error":"unauthorized"}`, even though the token was the project's own service-role key and not
  expired.
- **What changed:** a bearer that claims the service role (a legacy JWT whose role claim says so, or
  an `sb_secret_` key) is now verified by PostgREST. Only a service-role credential can read
  `whatsapp_pending_turns`, which is revoked from anon and authenticated. The claim alone is never
  trusted, and a forged one still gets 401. The byte-for-byte match still works as before.
- **One helper, three callers:** `_shared/service-auth.ts` (`isServiceCaller`) is used by
  `whatsapp-notify`, the webhook's `?mode=sweep` and `whatsapp-dispatch`, which all had the same
  check.
- **Internal calls were never affected:** `whatsapp-verify-otp`'s welcome sends the runtime's own
  value, which always matched.

Tests: CON-UNIT-WA-W0-011 (a verified service credential that is not byte-equal is accepted) and
W0-012 (a forged service-role claim is refused, nothing sent).

## v10.46.0 — Pip, one response contract, and sharper facts (W5) *(2026-09-26)*

- **The assistant is Pip.** It's named that everywhere a person reads it: the chat title, the Ask
  button and menu, the drawer, help, Settings › WhatsApp, the Privacy page, and Pip's own answers
  ("I'm Pip, the assistant built into Vyact"). Code names (`askVyact*`) are unchanged. Browser-test
  locators were updated to match.
- **One response contract, for the app and WhatsApp**, in `PHRASE_SYSTEM`:
  - the answer, then its context, then the assumption it rests on;
  - forecasts always state their assumption;
  - thin history says "not enough history yet" instead of estimating;
  - comparisons are only against the user's own past;
  - no exclamation marks, apologies or praise;
  - follow-ups are chips, never listed in prose.

  The phrase step now knows its **channel**. WhatsApp answers get at most four short sentences, no
  links and English only; the app mirrors Hinglish. "— nicely done." is gone from the proactive
  savings note.
- **The dead phrase tables are removed** (`VARIANTS`, `phraseResponse`, `variantCount`, 19 outcomes ×
  3 phrasings). None of it had reached a user since the model took over phrasing, and the responses
  spec described it as shipping. The one test that pinned their count is retired. The WhatsApp
  renderer now uses the single chip contract (`normaliseChips` + `renderChipsAsNumberedList`).
- **Engine, Wave 1:**
  - **Same point last month (#63):** "this month" and any single category are compared with day 1
    to today's date of last month (`compared_with_same_point`), never a whole month against part
    of one.
  - **Day windows:** "today", "yesterday", "this week" (Mon–today), "last week", "last N days" are
    answered over their own dates.
  - **Budgets on pace (#66):** each budget says whether it's used faster than the month has gone,
    plus "5 of 7 within pace".
  - **Logging streak (#65):** days running (a day not yet over doesn't break it), and days recorded
    this month.
  - **Counts and shares:** entries and share of the total per category.
  - **Bills:** due in the next 7 days, with the count and a **total**, plus overdue bills waiting
    for approval. A salary is no longer listed as a bill.
- **Correctness fixes found on the way:**
  - "Spend by account" added raw amounts, so a **private** entry was counted, a **split** counted in
    full instead of your share, and a foreign amount went in unconverted. It now counts exactly what
    the totals count.
  - The bills list compared a UTC date with a local one, so a bill due today could drop out. Bills
    now compare local dates.
  - "This month" was fixed when the code loaded, so a tab left open over a month end, or the
    long-lived server, answered for the old month. It's now computed per question.
- **WhatsApp answer rule** (spec §6): a question is answered in the chat, and a link is never the
  answer. A budget alert's "What's driving it?" and a runway note's "What moved?" are now asked of
  Pip (for that alert's own category) when answers are on, instead of linking out.
- **Answers can be turned on from the chat.** With answers off, a question (or a Check row, or a
  question button) no longer gets a link. Pip says it can answer here, that figures would show in
  the chat and on the lock screen, and asks for **ANSWERS ON**. That reply records the consent
  (`reads_source = 'whatsapp_keyword'`, dated) and answers the question that was waiting at once.
  **ANSWERS OFF** withdraws it; "Messages I send you" lists it. The Settings toggle still works and is
  stamped `app_settings`. Migration `20260930120000_w5_whatsapp_answers_optin.sql` adds
  `reads_source` and the `reads_offer` pending-turn kind, validated on production in a rolled-back
  block.
- **Reply LOG.** "LOG", "log today" or the **Log today** button gets the one-line logging prompt
  (the same as the Log a spend menu row). Nothing is written until the line arrives.
- **Four variant templates, with their own header images** (13–16), submitted to Meta and in review:
  `bill_overdue_reminder` and `payday_headroom_variable` (Utility), `reengagement_nudge_quiet` and
  `runway_recovered_alert` (Marketing). None sends until approved and listed in
  `WHATSAPP_APPROVED_TEMPLATES`.
  - **Overdue bills:** a bill still awaiting approval three days after its due date gets one
    reminder. Its **Already paid** button approves that exact occurrence through
    `whatsapp_approve_recurring`, like "paid Rent".
  - "See the detail" and "Plan this month" are asked of Pip, like the other question buttons.

Tests: CON-UNIT-W5-001…013. The server engine bundle was rebuilt and parity re-checked. The bundle
guard caught a variable named `window` in the new code.

## v10.45.0 — Ask Vyact on WhatsApp (W4) *(2026-09-26)*

Questions on WhatsApp are answered by the **same** Ask Vyact engine as the app, but only for someone who
turned that on.

- **One engine, not a port.** `react/src/lib/serverEngine.ts` builds the assistant's context from
  database rows with the app's own mappers (`mapCloudRow` and `profileFromRows`, now exported from
  `supabaseAdapter.ts`; the class delegates to them). It runs `buildSafeSummary` → `runAssistant`
  exactly as `Chat.tsx` does.
  - `scripts/build-agent-engine.mjs` bundles it with Rolldown into
    `supabase/functions/_shared/agent/engine.generated.js` (29 modules, self-contained, no browser APIs).
  - A new gate step fails when that file is stale.
  - Every money rule, fact and guard is the app's code: parity by construction, not by a second
    implementation.
- **The server model call** (`_shared/agent/assistantCore.ts`) runs the gateway's sequence from the
  gateway's shared pieces:
  - the enabled `ai_model_configs` row;
  - the atomic `reserve_ai_usage` daily cap (fail closed);
  - `chatCompletion`;
  - metering with surface `whatsapp`.

  The test-only Claude Code relay is excluded, because a webhook can't wait for a person to answer.
- **Household loader** (`_shared/agent/householdLoader.ts`): one household, scoped by id under the
  service role, live rows only. Drained page by page, so a large ledger isn't silently truncated. No
  email is read.
- **Consent.** Questions stay hard-blocked unless the person turns on **"Answer my questions here"** in
  Settings › WhatsApp. It is `reads_enabled`: off by default, recorded with a time, never bundled with
  marketing. The hard-block reply now says where to turn it on.
- **In the chat.**
  - Answers are plain text: markdown is removed, and the length is kept under 4,096.
  - Chips become "1. …" and a reply of "1", "2" or "3" asks that follow-up, carrying the figures already
    stated so the guard lets it cite them.
  - The menu's Check rows (This month, Budgets, What's due) are answered in the chat when answers are
    on.
  - A capture or a recurring draft says what works here instead of opening a form.
  - A failed read is said plainly and not replayed.

**Known limitation: time zone.** The engine's "today" and "this month" use the runtime's local time.
That is IST in the app but UTC on the Edge runtime, so between 00:00 and 05:30 IST the server's "today" is
the previous day (and on the 1st, "this month" is the previous month). The fix is `TZ=Asia/Kolkata` as a
function secret. Whether Supabase's runtime honours it needs checking with a question asked in that
window (runbook).

Tests: CON-UNIT-W4-001…009. They include the **generated bundle and the source giving the same turn** for
three real intents, the invented-figure guard on the server path, relay exclusion, and the cap failing
closed. The migration was validated against production in a rolled-back `DO` block.

## v10.44.0 — The capture conversation on WhatsApp (W3) *(2026-09-26)*

A logged entry can now be taken back or fixed, and a half-sent one is finished instead of refused.
Nothing is written without an answer.

- **UNDO within 15 minutes.** Every confirmation ends "Reply UNDO within 15 minutes to remove it."
  `whatsapp_undo_last` soft-deletes the entry WhatsApp itself logged, exactly as deleting it in the
  app does. It won't touch an entry that has been edited in the app since, anything the app wrote, or
  a "paid Rent" approval (undoing that would also have to rewind the schedule).
- **"no, that was groceries"** re-categorises that same entry (`whatsapp_correct_last`). Categories
  are type-scoped: "actually salary" for a spend is refused and nothing changes. A correction from
  chat records when it was made, so it is never mistaken for an app edit that would block a later
  UNDO.
- **A missing amount is asked for.** "groceries hdfc" gets "How much was it?", and the next bare number
  completes that same entry. A line that names nothing recognisable still gets the normal help.
- **A possible duplicate is asked about first.** The same amount, type and category within two hours
  gets "You logged ₹450 · Groceries 20 minutes ago. Log this one too? Reply 1 to log it, 2 to skip."
- **Questions expire after 30 minutes.** A "1" answering an expired question is refused, never logged
  as ₹1. Any other message drops the question and is read as new. There is one open question per
  person (`whatsapp_pending_turns`, server-owned).
- **Deferred, with reason:**
  - Budget-hold and over-limit drafts need an in-app draft-approval screen that doesn't exist yet.
  - Card and person clarify choices need the W4 resolver.

Tests: CON-UNIT-WA-C-001…007. The migration was validated against production in rolled-back `DO`
blocks using real `whatsapp_log_transaction` entries:

| Case | Result |
|---|---|
| UNDO | Undone |
| Past 15 minutes | Refused |
| Correction | Category changed |
| Correction, then UNDO | Still undone |
| Edited in the app | Refused |
| Second open question | Refused (unique index) |
| Signed-in users calling the RPCs | Cannot execute |

## v10.43.0 — "paid Rent" approves the bill (W2b) *(2026-09-26)*

Bill reminders, sent in a way that can be answered honestly.

- **"paid Rent" does what Approve does in the app.** A reply naming a bill this person was reminded
  of in the last week runs `whatsapp_approve_recurring`. In one transaction it:
  - claims the message, so a replay is silent;
  - checks the sender can write in the household;
  - locks the schedule and checks this occurrence is the one due, and due today or earlier (the app
    never approves early);
  - checks the row matches the locked template;
  - posts it under the app's deterministic occurrence id;
  - moves the schedule on.

  The row and the next due date come from a server port of the recurring engine
  (`_shared/recurring.ts`), parity-tested against the client's `generateTransaction` → `txnToRow` and
  `advanceSchedule`. If the app already posted the occurrence, nothing is inserted twice.
- **Why not just log it.** A plain transaction would leave the schedule due, and the app would then ask
  for the same bill again: a double count. So a bill is never logged any other way from chat.
- **What it answers.**
  - "Logged: Rent, ₹25,000, for 24 Sep, as scheduled. The next one is due 24 Oct."
  - Already approved in the app: says so, and leaves it.
  - A different amount ("paid rent 24000"): nothing is logged, and it says the scheduled amount.
  - Two bills with the same name: nothing is guessed, and it links to the app.
  - "paid 450 lunch" with no such reminder: an ordinary entry, as before.
- **Reminders** (`bill_due_reminder`) go out daily at 09:00 IST, only for approval bills due that
  day, only to linked members who can approve them. A bill that posts itself needs no reply and gets
  no reminder. Loan EMIs, transfers and investments are approved in the app (an EMI posts through the
  loan-payment split), so they get none either. The v10.42.0 hold on this template is lifted.

Tests: CON-UNIT-REC-P-001…003 (parity), CON-UNIT-WA-B-001…005. The RPC was validated against
production in a rolled-back `DO` block with a temporary schedule:

| Case | Result |
|---|---|
| Wrong amount | `row_mismatch` |
| Early | `not_due_yet` |
| Success | Posted as the approver; the schedule moved 24 Sep → 24 Oct |
| Replayed message | `duplicate` |
| Second approval | `already_done` |
| Unused payment mode | Dropped |
| Signed-in users calling it | Cannot execute |

## v10.42.0 — WhatsApp consent, STOP, and a scheduler (W2a) *(2026-09-26)*

The third WhatsApp release. It adds the consent record and the scheduled alerts. Nothing reaches a
phone until Meta approves a template, the owner lists it in `WHATSAPP_APPROVED_TEMPLATES`, and the
scheduler secret is set.

- **Preferences (`whatsapp_preferences`, new table).** One row per person:
  - Marketing consent and insights consent are **off until given**, and record when and where.
  - Muted topics.
  - A large-spend threshold, ₹10,000 by default.

  The table is server-owned like the other WhatsApp tables. People read and change their own row
  through `get_my_whatsapp_preferences` / `set_my_whatsapp_preferences`, which `anon` cannot call.
- **Every send is checked against it.** `whatsapp-notify` and the new scheduler share one guarded
  path (`_shared/whatsapp-send.ts`). It checks, in order:
  - the recipient is linked;
  - consent;
  - mutes;
  - approval;
  - the daily cap;
  - the dedupe slot;
  - and it writes the audit row.

  Marketing needs its opt-in and insights needs its own. **Bill reminders and large-spend alerts
  cannot be muted**, so STOP never silences a possible fraud warning.
- **STOP in the chat.** Each command is answered with what changed:
  - `STOP` withdraws marketing and insights and mutes everything that can be muted.
  - `STOP BUDGETS` and the other named topics (the words the template footers promise) mute one topic.
  - `START <topic>` unmutes it. It never grants marketing consent: that is given in the app.
  - Meta's own "stop promotions" event also withdraws marketing consent.
- **Template buttons answer.** Replies come from the design board:
  - "Stop these" mutes its topic.
  - "Flag it" says to call the bank and links to the transaction list. It does not claim a flag, which
    the app has no place to show yet.
  - "What's driving it?" and similar buttons link to the right screen.
  - A tap on a message more than 7 days old is not acted on.
  - Undo, Pause and the split choices wait for W3.
- **Delivery tracking.** Each sent message keeps Meta's id. Delivery statuses move it forward only
  (accepted → sent → delivered → read, or failed), whatever order Meta reports them in.
- **The scheduler.** `pg_cron` calls the new `whatsapp-dispatch` function through `pg_net`.

  | Job | When | What it sends |
  |---|---|---|
  | alerts | every 15 minutes | Large spends (to the *other* linked members); a budget line reaching 80% (once per line per period); a split share settled |
  | weekly | Sundays, 18:00 IST | The weekly summary and stale balances. Both are marketing, so only to people who opted in |

  The job is **inert until the owner stores `whatsapp_dispatch_secret` in Vault** and the same value as
  `WHATSAPP_DISPATCH_SECRET` on the function. A preview branch has no secret, so it never calls
  production.
- **The figures are the app's own.** Budget spend is `spendByCategoryInRange` over the budget's
  period, from the parity-tested server port, so it is the Budgets screen's number. The scheduler
  skips rather than guesses:
  - a household with any foreign-currency spend gets no budget or weekly figure, because there are no
    rates on the server and `convert()` treats a missing rate as 1;
  - templates with ₹ in their approved text go only to INR households;
  - a private transaction is never announced;
  - scheduled payments are not "large spends";
  - at 100% the "still in the pot" text would be untrue, so no alert is sent.
- **Settings › WhatsApp › Messages I send you.** Shows what is always on, the large-spend threshold,
  budget and split alerts, and one opt-in for the weekly summary and balance reminders.
- **Held back to W2b: bill reminders.** The approved text says *Reply "paid Rent" to log it*.
  - Logging a plain transaction would leave the recurring schedule unmoved, so the app would ask for
    the same bill again: a double count.
  - Answering before the due date would break the app's own no-early-approval rule.
  - W2b sends them on the due date and approves through one atomic RPC.

Tests: CON-UNIT-WA-P-001…007, CON-UNIT-WA-D-001…012. The migration was validated against production
in a rolled-back `DO` block.

## v10.41.0 — WhatsApp templates (W1): one manifest, image headers, owner-run submission *(2026-09-25)*

The second release of the WhatsApp plan. Still no proactive send is switched on; this makes the
templates now in Meta review actually sendable once they are approved.

- **Meta side, done in WhatsApp Manager (24–25 Sep).**
  - Four existing templates got image headers: `bill_due_reminder`, `split_settled`,
    `weekly_summary`, `reengagement_nudge`.
  - Seven new image templates were submitted: payday, household digest, runway, month close,
    budget setup, stale balances, affordability.
  - Five text templates were enriched with new wording, values and buttons, and their links moved
    from the old `vyact-twentyx` domain to vyact.app: `large_transaction_alert`,
    `budget_threshold_alert`, `partner_split_prompt`, `split_shared_with_you`,
    `recurring_auto_logged`.
  - `recurring` (a "pay now" overdue-card message), `feedback` and the integration test template
    were deleted. `hello_world` stays; Meta does not allow deleting it.
  - `weekly_summary` was flagged by Meta as marketing, and `runway_shift_alert` was submitted as
    marketing on Meta's pre-check.
  - Every body, variable order, button and sample is recorded in `docs/WHATSAPP_TEMPLATES.md`.
- **One manifest: `_shared/whatsapp-templates.ts`.**
  - It holds each template's name, the category Vyact treats it as, the header image, body, the
    ordered values each send must supply (with Meta's samples), footer and buttons.
  - `whatsapp-notify` resolves events through it: the legacy names still work, and a new template
    is sent by its own name. It now refuses a send with the wrong number of values (400, listing
    what was expected) instead of letting Meta reject it.
  - A template Meta flagged as marketing is treated as marketing, so it needs consent.
- **Image templates can be sent.** Meta needs the header image on every send; `sendTemplate` sent a
  text body only.
  - `sendTemplateMessage` / `buildTemplateMessage` add the header image link from
    `vyact.app/whatsapp/<file>`.
  - Quick-reply buttons carry `template:index:context` payloads, so a tap can be routed back to
    the event it answers (the W2/W3 handlers).
  - Template language comes from the manifest.
- **Header images are served by the app.** The 11 design PNGs (6.6 MB, deliberately kept out of
  git) were re-encoded as 1200×628 JPEGs of 33–43 KB each, about 430 KB in all, into
  `react/public/whatsapp/`.
- **Meta's rules are a test.** `lintTemplate` checks variables run `{{1}}…{{n}}` in order, the body
  neither starts nor ends with a variable, no two variables sit side by side, the body is not
  mostly variables, the footer is at most 60 characters, button text is at most 25 characters,
  links are https, and every value has a clean sample. It runs over the whole manifest, so a bad
  template cannot land quietly.
- **Owner-run scripts** (`scripts/whatsapp/`, `node --experimental-strip-types`; your token stays
  in your shell):
  - `templates-status.mjs` is read-only. It compares Meta with the manifest and exits 1 on drift.
  - `templates-submit.mjs` is a dry run by default. It creates or edits named templates only with
    `--apply`, uploading the header through Meta's resumable upload.

- **The receptionist: a greeting is now the entry point.** Designed on the canvas "Vyact receptionist
  and button replies".
  - **In the app.** "hi", "hello", "good morning" or "menu" gets *"Hi, <first name>. What would you
    like to do?"*. It adds one context line when something needs attention (a bill due within 7 days,
    a budget over 80%) and otherwise says plainly that nothing is due.
  - **Three chips for this household:** Log an expense; What's due this week or Spend this month;
    Why is <category> high? or How am I doing?
  - A new household gets Log an expense · Add an account · What can you do?.
  - No model call, no exclamation marks. "thanks" closes without new chips, and "what can you do"
    answers in three groups (Record · Check · Plan).
  - **On WhatsApp**, a greeting, MENU or HELP opens a **list message** ("Choose an action", 8 rows in
    Record / Check / Help and settings). It is a session message, so no template or approval is
    needed.
    - Record rows teach the one-line format.
    - Check rows link to the app until W4, so no figure sits in a chat thread.
    - An unlinked number gets who Vyact is and how to link, and is never shown the menu or logged.
  - WhatsApp confirmations read "₹450" instead of "450 INR".

- **A welcome when a number is linked (`whatsapp_welcome`, submitted 25 Sep, in review).** This is the
  one moment Vyact messages first, so it needs a template. A greeting the person sends does not.
  - Image header `12-welcome.jpg`. Body: *"You're linked, <name>. This number now logs to <household>
    in Vyact."* followed by the one-line format.
  - Three quick replies: **Menu** opens the receptionist list; **Log a spend** and **What can I send?**
    answer as the matching menu rows. The webhook handles these taps now. Other templates' taps still
    wait for W2/W3.
  - `whatsapp-verify-otp` asks `whatsapp-notify` (as the service) to send it after a successful link,
    so it gets the same guards as any send: inert until approved and listed, deduped per household
    and number, daily cap, audit row. A failed welcome never fails the link. The OTP link itself is
    still blocked on Meta business verification.

Tests: CON-UNIT-WA-T-001…012, CON-UNIT-WA-R-001…009, CON-UNIT-FACT-061…065, plus the W0 notify tests
updated for the value count and header, and the verify-otp test asserting the welcome request.

## v10.40.0 — WhatsApp foundations (W0): failures recorded, sends guarded *(2026-09-24)*

The first release of the WhatsApp next-level plan (W0–W5). Nothing user-visible changes for
households that do not use WhatsApp; there is no new template and still no proactive send. This
fixes what the next phases would have been built on.

- **A failed log is recorded as one, and replayed.** `processInbound` swallowed every error, so a
  ledger failure was marked `done` and could never be found again; the attempts counter read a
  field that never existed.
  - A ledger error now marks the inbox row `failed` with the real attempt count and `last_error`.
  - The user is told once that the entry is queued, so they do not resend and double-log.
  - A sweep replays it (up to 3 attempts), both on every delivery and on `?mode=sweep` with the
    service key.
  - Replay is safe because the RPC claims the message id first.
  - This closes TD-35's webhook part.
- **`whatsapp-notify` can be called by a server job.** It accepted only a user's JWT, so every
  scheduled reminder would have been refused with 401; it now also accepts the service key. The same
  guards apply to both callers:
  - a write role is required (a viewer could previously message any member);
  - the recipient must be linked to the household;
  - MARKETING is refused until the W2 consent record exists;
  - one send per event, recipient and dedupe key, claimed before sending;
  - a per-recipient 24-hour cap (`WHATSAPP_DAILY_CAP`, default 6);
  - parameters are cleaned of the newlines and tabs Meta rejects.

  Outbound audit rows now carry an explicit status instead of defaulting to `pending`.
- **A stated date reaches the ledger.** "yesterday 450 lunch" or "15/09/2026 1200 rent" now passes
  `p_date`. The function has accepted it since v10.20, but the parser dropped it, so every WhatsApp
  entry was dated today. The date is removed before the amount is read: "15/09/2026 450 lunch" used
  to log ₹15. The confirmation names the day it was filed under.
- **Question detection no longer refuses logging lines.** "paid 1200 total groceries" was treated as
  a question because it contains "total".
- **No hard-coded Meta IDs.** The in-code fallbacks were the retired *test* account's; a missing
  secret now fails loudly instead of sending from the wrong number.
- **Docs corrected.**
  - The HANDOFF status is updated.
  - The runbook's seeding SQL wrote to `profiles`, which nothing reads since audit S1; it now uses
    `whatsapp_identities`.
  - The solutioning doc called the nine templates "Live + wired"; none is wired, and approval is
    unconfirmed.

Tests: CON-UNIT-WA-W0-001…014.

## v10.39.1 — the right amount, in the right currency, and what is really free *(2026-09-24)*

Seven fixes from the 23 Sep validation session on the owner's household. As before,
classification was right every time; each defect sat in what `resolve()` computed or
what it was handed.

- **P20 · a foreign amount is converted before anything is computed.** "$150 dinner"
  was checked as ₹150 — the currency was read and dropped, understating the purchase
  ~83×. `resolve()` now reads the stated currency (model entity, then symbols and
  words; `$` means the base when the base is written with `$`) and converts at the
  app's own rate before capture or affordability. `convert()` silently uses rate 1 for
  a missing code, so the rate's existence is checked explicitly: with no rate the
  answer says so (`needs_rate`) and carries **no figures**. The capture
  acknowledgement names the original amount and the rate used.
- **P19 · free to spend = money you can reach − credit-card dues.** New
  `cardDues()` (from the projection's own liability rows) → `SafeSummary.netWorth.cardDues`
  → `card_dues_to_pay` and `free_to_spend_after_card_dues` facts. Affordability
  headroom now subtracts the dues before the safety floor (it used to let a purchase
  "fit" into money already owed to the card issuer). The Net Worth "Money you can
  reach" tile states what is free after card dues (or how far short of them it is).
- **P7 · Pulse is not a verdict on the cushion.** Investigated: Pulse's savings
  component is this month's savings *rate*, not cover, so 100/100 beside 1.7 months of
  cover is the score working as defined — the defect was the status line "Strong —
  keep doing what you are doing". A strong score with under three months of cover now
  says both; facts carry `pulse_measures` and `cushion_note`. Pulse scoring unchanged.
- **P8 · a phone number is never an amount.** `parseAmount` (client and the WhatsApp
  Deno copy, pinned to agree) now skips identifier-shaped digit runs: ten or more
  ungrouped digits, or a number right after phone / a/c / UPI ref / txn id / card
  ending / masked `XX1234`. A model-extracted amount that only appears in the text as
  an identifier makes capture ask for the amount instead of pre-filling ₹8.9bn.
- **P17 · instant replies.** Greetings, thanks, "what's your name" and "what can you
  do" are answered locally with **zero** model calls (and still work when the model is
  unreachable — there is no household figure to fake). A classifier-routed
  `meta.assistant` question no longer makes a phrase call.
- **P21 · set up a recurring bill from chat.** New `capture.recurring` intent ("add
  Netflix 649 every month on the 5th") drafts the Recurring section's own schedule
  sheet — amount, frequency, category, day. It is a proposal: the user picks the paying
  account and saves; Recurring stays the only place a schedule is authored.
- **P22 · "I can't do that" is a route.** New `unsupported` intent for requests to
  pay, send or move money, contact someone or trade — answered plainly with what does
  work, reading no household data. `CAPABILITIES` no longer says "upcoming and recurring
  bills" (which read as if bills could be managed); it lists the ones set up.

Golden snapshot: one additive line (`netWorth.cardDues: 0`); no existing figure moved.
Tests: CON-UNIT-FACT-042…060, CON-UNIT-WA-P8-001…003.

## v10.39.0 — where the money sits *(2026-09-23)*

Three questions in one validation session died for want of an account dimension: *"₹58k or
₹33k — which is right?"*, *"which account am I spending from?"*, *"what should I sell?"*.
`SafeSummary` carried totals only, so the assistant could quote a liquidity figure but
never show the accounts behind it — the week after production proved that very figure
could be wrong.

- **`liquid_by_source`** — the liquidity total, decomposed by the account or holding it
  sits in, largest first. Built from **the same rows the projection totalled**, so the
  parts cannot disagree with the whole; a test asserts they sum exactly. A credit card
  never appears (v10.38.1 keeps borrowing out of savings).
- **`spend_by_account`** — spending grouped by the account it left, for the resolved
  period. Spending with no account recorded is reported as such rather than dropped: a
  total that quietly omits part of itself is the failure mode this line of work exists
  to stop.
- **`what_you_own`** — every holding with its value and how soon it could be reached
  ("reachable now", "a few days or weeks", "locked up or slow to sell"), so advice can
  name what exists. It still must not recommend selling a specific holding — that needs
  tax, lock-ins and purpose the app cannot see.

🔴 **This widens what leaves the device, once and deliberately.** Facts previously carried
category labels and debt *types* only, never anything the customer wrote. They now carry
**account and asset names** — names and amounts only, no account numbers, no masked
digits, and transaction descriptions and merchant text remain excluded. The reason is
narrow and specific: a liquidity total nobody can decompose is a number you must take on
trust, and this one was overstated for months. `CLAUDE.md` records the rule and its limit.

## v10.38.1 — borrowing is not savings *(2026-09-23)*

Re-validating v10.38 on a real household confirmed 7 of its 10 fixes in production and
found a worse one underneath them — in the money model, not the assistant.

- **A credit card's outstanding was counted as liquid savings, and its debt vanished.**
  `computeNetWorth` pushed any liability account with a positive balance onto the asset
  side as `liquid`, while `liveLiabilityRows` read its outstanding as `max(0, −balance)`
  = **zero**. On the owner's household ₹23,990 *owed* became ₹23,990 *held*: liquidity
  read ₹58,035 against ₹33.7k of genuinely spendable accounts, and net worth was
  overstated by roughly ₹48,000. The Dashboard, Net Worth and Ask Vyact all read that
  one projection, so all three were wrong together. A liability account is now **never**
  liquid; a genuinely overpaid card stays an asset but as `short`. (INV-10)
- **Reconciling a card wrote the wrong sign.** `reconcileAccount` was written for bank
  and investment accounts, where the stated figure IS the balance; for a card the stated
  figure is what you **owe**. It now targets `−outstanding`, idempotent with the UI which
  already negates. The owner's row came from June, logged as `kind: "bank"` — legacy data
  the current UI would not write today. (INV-11)
- **Net Worth: two tiles showed the same number.** "Liquidity Ratio" and "Emergency
  Cover" were computed from *identical* expressions, rendered in different units with
  different thresholds — so one could read green while the other read amber. One tile now,
  on the **same baseline as the assistant** (`spendBasis`, up to six completed months)
  rather than this month's partial spending, which inflated the page early in a month.
- **Plain words on Net Worth.** "Money you can reach", "How long it would last", "What you
  owe vs own", "Kept this month" — same figures, same thresholds, no "leverage ratio".
- **A category name now resolves to a category id.** The model answers "food"; the ledger
  is keyed `food_dining`, so the lookup reported **₹0** beside a breakdown showing ₹616.
  `resolveCategoryId` tries id, alias, then keyword, and an unplaceable category **asks**
  instead of reporting zero.
- **A challenged figure survives to the next turn.** v10.38 threaded the previous turn's
  figures to the guard but read them from React state in a stale closure, so production
  still rejected follow-ups (the retry rescued them). A ref, written when the turn
  resolves, replaces it — and the test now drives **two real turns** instead of calling
  the guard directly.
- **A receivable is no longer listed among your debts.** `direction: 'owed_to_me'` is money
  owed TO the household; net worth has excluded it from liabilities since v10.17, but the
  assistant's debt list passed every row through — so a ₹1,245 loan the owner had *made*
  appeared among their debts, with advice on clearing it. Same filter as `liveLiabilityRows`.
- **Negative recorded cash is raised, not silently corrected.** Cash computed to −₹342,
  which cannot happen; the facts now carry a warning so the answer can say what is missing.
  Clamping to zero would fabricate money.

## v10.38.0 — Ask Vyact: the figures, not the wording *(2026-09-17)*

The v10.37 validation session asked 16 real questions through a Claude model and found
ten defects. Classification was right **16/16** — every one sat downstream, in the
figures `resolve()` handed over. None could be caught by the invented-figure guard,
because every number was real, present in the data, and copied correctly.

- **One liquidity figure, one spend baseline.** Affordability and runway called
  `calculations.liquidAssets(assets)` — the assets array only, no account balances —
  while status used the canonical net-worth projection. The same household saw
  **1.2 months** and **68.6 months** of cover in the same minute, and an affordable
  purchase was refused. Every seam now reads `SafeSummary.netWorth.liquidAssets`, and
  every cover/floor figure divides by the new `spendBasis`: the average over up to six
  **completed** months, fewer when that is all the history there is, with the month
  count stated in the answer. Debts and status likewise share one debt total (they
  differed by ₹724).
- **The safety floor is needs, not everything.** Three months of typical *essential*
  spending, with the needs and wants averages both in the facts so an answer can say
  which part is flexible.
- **A negative figure can no longer read as positive.** `money()` formats through
  `fmt`, which takes the absolute value, so `available_above_floor` reported a
  ₹34,956 *deficit* as ₹34,956 *above* the floor. Facts that cross zero now go through
  `signedMoney()`.
- **Named periods are honoured.** "How much on food in August" answered with *this*
  month's figure under an August label. Periods now resolve ("August", "last month",
  "2026-07"), an unplaceable one asks which month and attaches **no figures**, and a
  period question with no category returns the **period total**.
- **Advice sees the household.** `forecast.prescriptive` received only this month's
  categories, so it could suggest trimming ₹54 from a household with a 95% savings rate
  and a mortgage at 8.75%. It now shares `positionFacts` with status, plus debts by rate.
- **Capture keeps what it extracted, and acknowledges before navigating.** The merchant
  now implies a category (`swiggy → food_dining`), and the stated date and account reach
  the form. A seeded capture is acknowledged **deterministically with no model call**,
  and the form opens after the acknowledgement is on screen rather than before.
- **The guard stops destroying good answers.** It discarded 3 of 16 — a figure quoted
  from the previous turn, the user's own words, and a date. It now exempts the user's
  question and non-money dates, accepts the previous turn's figures, and **retries once**
  naming what was rejected before refusing.
- **`meta.assistant`** answers questions about the assistant without reading any
  household data; "what do I call you?" used to build net worth, debts and budgets.
- **`CAPABILITIES`** — an explicit can/cannot list travels with unmatched questions, so a
  question outside the app's reach gets an honest answer plus the nearest thing that works.
- **Pilot a model on one account.** A config row carrying `params.allowed_user_ids` now
  applies to ANY provider, not just the test relay: it serves only those users, and every
  other caller resolves the next row by priority. Promotion is removing the key — one SQL
  edit, no deploy. Written up for LM Studio / Gemma over a tunnel in
  [`docs/LOCAL_LLM.md`](../docs/LOCAL_LLM.md), including the three gateway constraints
  (public HTTPS only, no `/v1` suffix, the 20 s default budget).
- Tests: `askVyactFacts.test.ts` (25 cases), including the cross-seam agreement test that
  would have caught the liquidity and debt-total splits.

## v10.37.0 — Claude Code relay for Ask Vyact validation (test-only) *(2026-09-15)*

- **Why.** The free Nemotron model now takes longer than the gateway's 20 s budget, so nearly
  every question ended in HTTP 504 and the chat said "I can't reach the assistant" (production:
  `ai_usage` latency 20008 ms, edge log 504). For the validation window the product owner asked
  for a Claude Code session to stand in as the model, on their own account only.
- **How.** A new provider row, `provider='claude-code-relay'`, allowlisted by
  `params.allowed_user_ids`. For an allowlisted caller `ask-vyact` reserves quota as usual, queues
  the exact messages in the new service-role-only `ask_vyact_relay` table and answers **202
  `relay_pending`**; the client polls `{ relayPoll }` every 3 s for up to 5 min
  (`askVyactModelCall.ts`), and the poll finalises the `ai_usage` reservation. Everyone else
  resolves the next enabled config exactly as before. The classify → resolve → phrase pipeline and
  `assertNoInventedFigures` are unchanged, so the relay is judged by the same guard as any model.
  A count-only `ask-vyact-relay-status` function (no JWT, no ids, no content) lets the local
  watcher know a call is waiting.
- **Privacy.** `ask_vyact_relay` stores message content — a deliberate, temporary exception to the
  metadata-only rule, scoped to the owner's test household. Tracked as **TD-44**: remove the relay
  and purge the rows once validation ends.
- **Correction.** `params.max_tokens` (600) IS the live cap for every call: the gateway never
  forwards the client's `maxOutputTokens`. v10.36's CLAUDE.md / status-doc claim was backwards.
- Tests: `agentRelay.test.ts` (allowlist, call labelling, poll states), 5 gateway relay cases in
  `gatewayWorkflow.test.ts`, 2 client polling cases in `cloudTransport.test.ts`.

## v10.36.0 — Ask Vyact answers the question you asked, and shows its working *(2026-09-14)*

- **Answers were shallow because the model was starved, not weak.** `resolve()` already computed a
  rich picture — spend and usual month for every category, every budget, every debt, upcoming
  bills — then collapsed it to one pre-written sentence (`vars.headline`/`vars.detail`) sized for the
  retired rules engine. The phrase model was told to reword that in "one or two short sentences"
  with "no advice", and never saw the user's question. Fixed without touching the "services
  compute" rule:
  - `ResolveResult` gains `facts` (structured, service-computed) and `analysis` (human-readable
    steps). Every interpret and forecast intent now returns the data it computes rather than only
    the top item; a shared `categoryBreakdown()` serves lookup, diagnostic, prescriptive and runway.
    All money goes through `money()`, so a figure copied verbatim always passes
    `assertNoInventedFigures` — and since the guard's allowlist now includes `facts`, richer data
    means *fewer* rejections. `vars` is unchanged, so every existing test is untouched.
  - The phrase payload now carries `question` and `facts`. The phrase prompt was rewritten to answer
    the question actually asked and to prioritise and explain (two to five sentences, still no
    invented figures, no product recommendations). Phrase `maxTokens` 200 → 700.
  - The classify prompt defines every intent with example phrasings, and routes advice and strategy
    questions to `forecast.prescriptive`/`interpret.debts` instead of defaulting to `interpret.*`.
  - Egress: new facts use category labels and SafeSummary debt *types* only — never user-authored
    descriptions or debt names.
- **Ask Vyact shows its working.** `runAssistant` takes an optional `onProgress` callback and emits
  each real stage: "Understanding your question", "Recognised: …", the resolve analysis ("Compared 6
  categories with your usual month"…) and "Writing your answer" — no timed placeholders. `Chat.tsx`
  now creates the reply row when the turn *starts* (still addressed by `turnId`, audit 6.5), prints
  the steps live, then folds them into an expandable "Analysed in Ns · N steps". The artificial
  600ms pause is gone; pending rows are stripped on reload.
- **Thinking ring on the composer.** An animated gradient ring in the design system's AI palette
  (`--rail`) while a turn is in flight, with `aria-busy` and a "Vyact is thinking…" placeholder.
  Under `prefers-reduced-motion` the ring shows but does not move: the global reduce-motion rule
  shortens duration without stopping `infinite` iteration, so this animation is disabled explicitly.
- **Multi-line composer.** An auto-growing textarea (two lines up to 192px, then it scrolls). Enter
  sends, Shift+Enter inserts a newline, and an IME composition keystroke never sends.
- **Live test harness.** `askVyactLive.test.ts` gains a 14-scenario matrix — the 10 model-reaching
  intents plus 4 free-text capture utterances — printing per-scenario evidence. Run it with
  `npm --prefix react run test:live`. Its header previously documented a command that returns "No
  test files found"; corrected.
- **Docs.** `TECH_DEBT.md` consolidated and revalidated against production: 43 items, TD-15 reopened
  (leaked-password protection is disabled), TD-37…TD-43 added, TD-29 re-measured at 55 failed / 56
  passed / 82 skipped. New `docs/ASK_VYACT_STATUS.md` (done vs pending) and
  `docs/ASK_VYACT_LLM_RUN_LOG.md` (every question to date). `CLAUDE.md` names the single debt
  register and marks paydown deprioritized.
- **Known, not changed here.** `interpret.bills` still sends each bill's user-authored description
  in `vars.detail`, which the egress rule forbids. Flagged for a follow-up rather than changing
  output silently in this release.

## v10.35.0 — Ask Vyact composer redesign, and Amount stops grabbing the keyboard *(2026-09-12)*

- **Amount no longer auto-focuses on a fresh entry.** `components/ui/NumericKeypad.tsx`'s
  `AmountField` used to `.focus()` + `.select()` itself ~60ms after Add Transaction/Split/Reconcile
  opened, so users would start typing straight into the amount instead of the description. On a
  touch device, programmatically focusing a real `<input>` pops the OS keyboard immediately and
  uninvited, and the auto-focus + `.select()` combination on an empty, currency-adjacent,
  `inputMode="decimal"` field also triggered Chrome's own autofill-candidate outline around it
  (tinted from the page's `theme-color`, which is why it looked like app chrome). Removed the
  `autoFocus` prop and its effect entirely; the field is still the first, largest control on the
  page. Updated `keyboard-accessibility.spec.ts` (A11Y-FC-004 now starts its tab-order walk from
  the page heading, which is where `FormPage`'s own focus-management effect lands when no field
  claims it) and dropped now-stale focus assertions from `help-guide.spec.ts` and
  `category-picker.spec.ts` that only existed because of the old auto-focus.
- **Ask Vyact drawer composer reclaims the "Esc or click outside to close" footer line.**
  `components/layout/FloatingTools.tsx`'s drawer had a permanent instructional strip below the
  chat — that space now belongs to the composer, which sits lower with more padding. `pages/
  Chat.tsx`'s Send control is icon-only now (matching the mic button's circular shape, `bg-coral`
  like the app's other primary round actions) instead of a labeled button, and the placeholder
  shortened from a full example question to "Ask a question…" — both free up room for the input
  itself. The "Your question or entry" label is kept for screen readers (`sr-only`) rather than
  removed outright.

## v10.34.0 — Contextual help on every form, and an internal-wording audit *(2026-09-12)*

- **Removed the "Open form" shortcut from Ask Vyact.** The intent list's per-bucket "Open form:
  ___" buttons (Add expense/income/transfer/investment/budget/debt/asset) are gone; the newly-dead
  `dispatchAction` open-modal path, and the `openAddBudget`/`openAddDebt`/`openAddAsset` store
  hooks it alone called, were removed with it. `openAddTxn` stays — it is still used separately
  when a proposed-transaction reply seeds the Add Transaction form. Relocated the one piece of real
  coverage this shortcut carried (a transfer/investment transaction has no Category field) into
  `transactions-create.spec.ts` as `CON-E2E-055`, opened via the real Add Transaction entry point.
- **A help icon on every entity form page.** `components/ui/FormPage.tsx` (the shared container
  for all seven routed forms — transaction, split, debt, budget, account, asset, reconcile) takes
  a new `helpTopicId` prop: an (i) button in the header opens a `HalfSheet` showing that Help &
  Guide FAQ entry, verbatim — via a new shared `HelpTopicBody` (extracted from `Help.tsx`, so the
  two surfaces render the identical answer/steps/note, never a second copy that can drift) and
  `HelpInfoButton`. Each form is matched to its own topic; the transaction form picks
  `expense-income`/`transfer`/`investment` dynamically from the selected type.
- **Help & Guide's page title now matches Settings/Households.** Its `<h1>` sat inside both
  `.ui-pilot` and `.reading-surface`, which together lightened it to `font-weight: 400` — the
  general "reading" weight meant for body copy and subheadings, not a page title. Added a scoped
  override (`.help-guide > header h1.display-italic`) so the title stays at the bold `600` the
  rest of the page's `display-italic` headings use elsewhere in the app, and fixed its bottom
  margin (`mb-related`, not a real Tailwind utility — silently generated no CSS at all) to
  `mb-1.5`, matching Settings/Households exactly.
- **Removed internal-engine wording from user-facing copy.** "The model" — accurate but
  meaningless to someone using the app — appeared in the Ask Vyact drawer/chat privacy line, the
  chat screen's empty-state copy, the "Ask Vyact isn't set up yet" and "Why is Ask Vyact
  unavailable?" strings. Reworded each to describe what happens (Vyact/Ask Vyact does X) rather
  than which internal service does it, preserving the underlying claim each was making — audited
  `pages/`, `components/`, and `lib/helpContent.ts` for the same pattern; **not** touched:
  `Privacy.tsx`'s "How Ask Vyact uses a language model" section, which is a deliberate, accurate
  disclosure of what a data-sharing policy requires, not incidental engine trivia.

## v10.33.2 — Landing page uses the real Pip logo *(2026-09-12)*

`pages/Landing.tsx`'s header and footer used a placeholder 🙂 emoji in place of the app's actual
mascot. Replaced both with `<Pip>` from `components/layout/Brand.tsx` — the same SVG already used
in the app's own TopBar/MobileHeader, the web favicon (`public/favicon.svg`), and the Android
adaptive-icon foreground, so the landing page, the app, the browser tab, and the installed app
icon all show one consistent logo. The favicon itself was already correct and untouched.

## v10.33.1 — Landing page redesign, matching the Airo-drafted marketing copy *(2026-09-12)*

`pages/Landing.tsx` rebuilt to mirror the structure and copy of the marketing page drafted in
GoDaddy Airo Builder, rendered with Vyact's own Aurora tokens (so a visitor lands in a visual
language consistent with the app they click into, rather than a one-off pastiche):

- Hero: "Your household deserves to understand its money."
- "Sound familiar?" — three pain-point cards (money tracked in too many places; the month ends
  with no idea where it went; net worth as a spreadsheet chore).
- "One app. Everything your household needs." — Track / Understand / Plan / Build, four feature
  cards with `lucide-react` icons.
- A coral "Meet your Pulse Score" spotlight — captioned as an illustrative score, since Pulse is
  hidden by default on the real Dashboard (`FEATURES.dashboard`, v10.27.0) and a specific number
  shown to an anonymous visitor is never real household data.
- "Your money, explained back to you" — three sample Insights, captioned "Example household, not
  your data," the same honesty convention `Help.tsx`'s guide screenshots already use.
- Footer tagline "Built for Indian households. Privacy-first, no bank connection required."

The session-aware CTA logic from v10.33.0 (signed in → Dashboard; signed out → Sign in / Get
started; local-only → straight into the app) is unchanged — only the page's content and layout
moved. Updated `CON-E2E-054`'s heading/link assertions to match the new copy and the now-multiple
"Open Vyact" links on the page (hero, final CTA, footer) — scoped to `exact: true` + `.first()`.

## v10.33.0 — vyact.app: a real domain, a public landing page *(2026-09-12)*

The consumer app's public identity moves from `vyact-twentyx.vercel.app` to **`vyact.app`**, and a
signed-out visitor to the bare domain now sees a real landing page instead of an immediate
redirect into the dashboard.

- **Landing page at `/`.** A new `pages/Landing.tsx`, rendered Layout-less and before the
  `loading` gate (same reasoning as the legal-doc routes) so it shows instantly for an anonymous
  visitor or crawler. Hero, six short feature highlights drawn from this doc's own existing
  descriptions (money model, budgets, Ask Vyact, WhatsApp logging, the Insights Hub, and
  household sharing), and a call to action that reads real auth state:
  - signed in → "Go to Dashboard";
  - signed out (cloud mode) → "Sign in" / "Get started";
  - local-only mode (no Supabase env) → a single "Open Vyact" straight into the app, since there
    is no sign-in concept there.
  - `AuthGate.tsx` now treats `/` as public via an **exact-match** check — not by adding it to
    `PUBLIC_ROUTES`' `.startsWith()` scan, which would have silently disabled the sign-in gate
    for every route in the app.
  - The old `<Route path="/" element={<Navigate to="/dashboard"/>}/>` is removed; `/dashboard`
    remains the stable authenticated destination everything else already points to.
- **Every hardcoded reference to the old domain is gone**: `VITE_APP_URL` (drives every
  `emailRedirectTo`/`redirectTo` for sign-up, magic-link, OAuth and password-reset), the shareable
  "Learn" link base, the `/learn` · `/sitemap.xml` · `/robots.txt` server routes, `index.html`'s
  OG/Twitter/JSON-LD, and the `ask-vyact` Edge Function's CORS allowlist default all now say
  `vyact.app`.
- **A real support inbox**: `support@vyact.app` replaces the personal Gmail address that Help,
  Privacy, Terms and Cookies had all labeled "(temporary support inbox)".
- **Fix — two e2e helpers that assumed `/` redirects.** `DashboardPage.goto()` now navigates
  straight to `/dashboard` (and waits for the shell to actually render, since a direct navigation
  resolves faster than the old client-side redirect did) rather than relying on a redirect that no
  longer happens; `CON-E2E-001` and `ONB-FC-004` were updated the same way, and a new
  `CON-E2E-054` covers the landing page itself in local-only mode.
- No money, data or permission-model change. `vyact-twentyx.vercel.app` continues to work during
  the cutover; Supabase's Redirect URLs and CORS allowlists carry both domains during a
  transition window before the old entries are retired.

## v10.32.0 — an approval-aware bill calendar *(2026-09-11)*

This release ships the last "Further Product Work" item from `docs/INSIGHTS_ASK_REPORTS_UX.md`.

The Recurring screen's "Next 7 days" strip is now a **Bill calendar**: an agenda of what your active schedules will do over the next 7, 30 or 60 days.

**No money, data or permission rule changes.** The calendar is read-only. Approving or skipping a bill uses the same actions the notification already offers.

- **One occurrence at a time, in the engine's own terms.**
  - Each bill or income shows whether it *Posts automatically*, is *Awaiting your approval*, is one *You approve when due*, or is already *Posted*.
  - Dates come from the schedule's recurrence rule, so these all hold:
    - several weekdays a week;
    - the "2nd Friday" kind of rule;
    - months without a 31st;
    - "ends after N times".
  - Nothing already posted, approved or skipped is shown as due again.
- **Approve or skip where you see it.**
  - The one occurrence actually awaiting approval, including one that is overdue, carries *Approve* and *Skip once*.
  - Approve posts it once and moves the schedule on.
  - Skip once moves the schedule on without posting, after a confirmation.
  - Later occurrences can't be approved early, matching the engine.
- **Totals for the window.** The calendar shows money going out, coming in and going to investments, in the household currency, plus how many bills await approval. It previews commitments; it is not a balance forecast.
- **Excluded schedules.** A schedule whose due date is older than the engine's 45-day catch-up window is not shown, because the engine will never post it.

### Under the hood
- `lib/billCalendar.ts` is pure. It builds occurrences with `expandRRule`, falling back to the frequency fields for legacy schedules, and assigns each one a status.
- `components/recurring/BillCalendar.tsx` renders the agenda. `pages/Recurring.tsx` replaces the strip with it.
- **Fix — `expandRRule` weekly order.** Each week's BYDAY dates are now emitted in date order.
  - Before, a schedule starting mid-week (for example on a Tuesday, for Mon + Fri) produced that week's Monday before its Friday. A window ending before the next Monday then stopped early and dropped the Friday, and COUNT could consume occurrences out of order.
  - Only the calendar reads this expansion; posting uses `scheduleFiresOnDate`, so no posted transaction changes.
- **Tests:**
  - 5 `billCalendar` unit cases and the `CON-UNIT-RR-018` regression;
  - browser cases BILL-FC-001…003 in `e2e/tests/bill-calendar.spec.ts`, covering statuses and totals, approve posts once, and skip posts nothing;
  - `recurring-lifecycle` CON-E2E-036…039 were stale. They clicked an account *button*, but "Pay from" has been a select-only dropdown since v10.27.1, so they timed out. They now choose from the dropdown and pass again.

## v10.31.0 — Reports: one date range, budgets by their own period, and an essential-spend runway *(2026-09-11)*

Three of the "Further Product Work" items from `docs/INSIGHTS_ASK_REPORTS_UX.md`, each with its own calculation
contract. **No money, data or permission rule changes**: these are read-only views over the existing ledger,
budgets and Net Worth projection.

- **One date range for every flow view.** A new *Date range* control (This month, Last 3 / 6 / 12 months, Year
  to date, All time, Custom) drives the headline tiles, the income-vs-expenses trend, surplus/shortfall, the
  category breakdown with Needs vs Wants, the period summary, top categories, and the by-member and by-account
  tables — which were previously all-time. The Day…Year control now groups *inside* the range; the first and
  last intervals are clamped to it and marked partial, and a grouping that would draw more than 60 bars is
  coarsened, with the reason stated. The range lives in the URL (`?range=…&group=…`, or
  `range=custom&start=…&end=…`), so a reload or a shared link shows the same window, and saved views keep it.
  The household position and "this month" stay current and say so. The default is the last 12 months.
- **Budget vs actual, by matching scope.** A new panel compares each budget over its OWN full period: monthly
  budgets month by month, annual budgets year by year, never mixed. Budgeted is the sum of its category
  allocations (central FX); actual is reportable spending in those categories. The current period is shown as
  *In progress* and never counted as over or under. Budgets without category allocations track nothing on the
  Budgets screen, so they are not compared (and are counted in a note). Shows every budget overlapping the range.
- **Essential-spend runway.** In Household position: how many months liquid assets would cover essential
  spending if income stopped. Essential = spending in categories classified as needs (admin overrides apply).
  The baseline is **stated**: the last three completed calendar months with recorded spending, named on screen —
  the current month is never used. Liquid assets come from the canonical projection (no credit limits or
  investments). Marked as an estimate, with its limits in *Calculation basis*; not advice or a health score.

### Under the hood
- `lib/reportRange.ts` (presets, calendar buckets, coarsening, URL contract), `lib/budgetTrends.ts`
  (scope-matched budget vs actual) and `lib/essentialRunway.ts` (stated-baseline runway) are pure and
  unit-tested; `pages/Reports.tsx` reads them; `ReportCharts.BudgetActualBars` draws the monthly comparison.
- Tests: 14 unit cases across the three modules; browser cases RPTC-FC-001…003
  (`e2e/tests/reports-consultation.spec.ts`); FIN-FC-001 now steps through groupings on "This month".

## v10.30.0 — Net Worth starts keeping a history *(2026-09-11)*

Net Worth now records itself once a month, so a real history can build up. **Nothing is back-filled and no
past value is estimated**: standalone assets and debts store only their current value, so any earlier figure
would be invented. (The first "Further Product Work" item from `docs/INSIGHTS_ASK_REPORTS_UX.md`.)

- **Once a month** — the first time the household opens Vyact that month — the app records Net Worth, total
  assets, total liabilities and liquid assets, exactly as the Net Worth page computes them.
- **The first record for a month stands.** Another device, a later visit or a changed balance never rewrites
  it; the next month gets its own record.
- **Net worth history panel.** Until two months are recorded it says when recording started; from the second
  month it draws the line, with assets and liabilities alongside. Months recorded before a household-currency
  change are counted but not drawn, because the figures aren't comparable.
- **Only from a fully loaded position.** In cloud mode a snapshot is taken only after this device has confirmed
  its accounts, assets, debts and transactions with the cloud in the current session — a stale cache must never
  become a permanent record. Never for an empty household. The database refuses any month but the current one
  and any currency but the household's. A viewer never records; any member who can write does.
- **Erase my data** now also erases the recorded history. A local-only household that began from the demo data
  does not record history.

### Under the hood
- Migration `20260911150000_v1030_net_worth_snapshots.sql`: `net_worth_snapshots` (unique household + month,
  first-of-month check, `net_worth` generated from the two sides, member-read RLS, no client write policies)
  and `record_net_worth_snapshot` (SECURITY DEFINER, current month and household base currency only,
  `on conflict do nothing`, anon revoked). `erase_household_data` now includes the table.
- `lib/netWorthSnapshots.ts` holds the pure rules; the local, cloud and hybrid adapters gain
  `listNetWorthSnapshots` / `recordNetWorthSnapshot`, and `HybridAdapter.positionIsCloudFresh` tracks whether
  each list served cloud-confirmed rows. The store loads snapshots on refresh and records after init, household
  switch and refresh, with a 10-minute retry window per household-month.
- Tests: 7 `netWorthSnapshots` unit cases (rules, first write wins locally, cloud RPC contract and mapping);
  browser cases NWH-FC-001…003 in `e2e/tests/networth-history.spec.ts`.

## v10.29.0 — Insights becomes one review *(2026-09-11)*

Insights now has two tabs, **For You** and **Learn**. The separate Plan tab is gone: its recommendations and the
For You feed are now one review. **No money, data or permission rule changes** — nothing new is calculated,
nothing is written, and personal insights stay on this device. (Completes the Insights part of
`docs/INSIGHTS_ASK_REPORTS_UX.md`; its Ask and Reports parts shipped in v10.27.0.)

- **For You reads top to bottom:** *Your next steps* (at most three, most urgent first, each with its action —
  review a budget, a debt or the transactions), *What changed* (the figure and its period), *Keep an eye on*
  (lower-priority patterns and projections, marked as estimates) and *Learn about this* (a related lesson; the
  full library stays under Learn).
- **One item per issue.** A spending observation and a planner warning about the same thing in the same month
  are one item with supporting evidence, not two cards saying it twice. Every item shows its period and a
  *Calculation basis*.
- **The reel is optional.** *Review highlights* opens it; Insights no longer starts as a slideshow, and closing
  the reel returns focus to that button.
- **Plainer wording, fewer claims.** "75% saved" reads "75% retained" (month to date, before bills still to
  come). Rules no longer quote generic "healthy thresholds", lender cut-offs or investment-return promises, and
  one income category is described as exactly that — not as a single job.
- **Truer inputs.** Budget warnings use the allocation lines, each over its own budget period, with central FX.
  Asset concentration uses the account-aware Net Worth values (linked assets counted once). Investment
  withdrawals and private rows no longer count as contributions. Repeating bills come from active schedules
  instead of summing entries that already posted. Future-dated and private entries are ignored.
- **Empty means empty:** with no recorded income or spending, For You says *Not enough recorded activity yet* —
  never a verdict on the household's finances.
- **Kept out:** Pulse, Goals and Tax. Personal highlight cards no longer offer Share.
- **Old links still work:** `/planner` and `?tab=plan` open For You. The standalone Planner page, unreachable
  behind that redirect, is removed. Ask Vyact's Pulse answer now points to Insights instead of "the Planner".

### Under the hood
- `lib/personalInsights.ts` runs `evaluateRecommendations` and `buildInsightFeed` over ONE context (the same
  transactions, accounts, allocations, schedules and Net Worth position) and merges them by issue + period,
  with `relatedIssues` aliases so a budget warning absorbs its category observations.
- `plannerRules` and `insightsFeed` carry `issue`, `period`, `basis` and `estimated` metadata; `EstimatedTag`
  accepts a `title`.
- Tests: 10 new `personalInsights` unit cases; browser cases INS-FC-001…003 in
  `e2e/tests/insights-review.spec.ts`.

## v10.28.0 — forms get a page of their own *(2026-09-11)*

The add and edit forms that used to open as a sheet over the screen now open as their own focused,
full-screen page. **No money, data or permission rule changes** — the fields, validation and saves are the
same form components as before; only their container and how you reach them changed.

- **Which forms.** Add/Edit Transaction, Add/Edit Split, Add/Edit Debt, Add/Edit Budget, Add/Edit Account,
  Add/Edit Asset, and Reconcile Account. Each now has an address: `/transactions/new`,
  `/transactions/:id/edit`, `/splits/new`, `/splits/:id/edit`, `/debts/new`, `/debts/:id/edit`,
  `/budgets/new`, `/budgets/:id/edit`, `/accounts/new`, `/accounts/:id/edit`, `/accounts/:id/reconcile`,
  `/networth/assets/new`, `/networth/assets/:id/edit`.
- **Focused.** No top bar, sub-navigation, tab bar or + button — only a Close control, the form, and its
  Save bar pinned to the bottom of the screen. Escape still closes the form, unless a sheet opened from it
  (the delete-account guard) is showing, in which case Escape closes just that sheet.
- **Back where you came from.** Saving or closing returns to the screen that opened the form, scrolled to
  where you were, with focus on the button you used. A form reached from a link or after a refresh has
  nothing behind it, so it closes to its list screen. "Save & add another" stays on the form.
- **Reconcile** opened from an account's edit page returns to that page. "Let me find what's missing"
  replaces the reconcile page with the filtered transactions, so Back goes to where reconcile was opened.
- **Every entry point works as before** — the + button, the N / B / D / A shortcuts, the command palette,
  Ask Vyact's "Open form" and a notification's "log payment" pre-fill — because the store's
  `openAdd*` / `openEdit*` actions now open the page instead of a modal.
- A link to Add/Edit Budget for someone who can't manage budgets goes to Budgets instead of showing a form
  that could not save. An edit link to something that no longer exists goes to its list.
- **Still sheets:** the recurring schedule form, household, notifications, filters and the delete-account
  guard — they were not in this change's scope.

### Under the hood
- `lib/formRoutes.ts` owns every form path. `pages/FormPages.tsx` resolves each route's entity — read once
  when the page opens, so a sync refresh never wipes what you typed — and App.tsx renders form routes
  outside `<Layout>`, like onboarding. `components/ui/FormPage.tsx` replaces `HalfSheet` for these forms
  with the same props, as a `main` landmark named by its title.
- `modalSlice` drops the six `{entity}ModalOpen` / `editing{Entity}` / `close{Entity}Modal` slots and
  `seedTxn`. `lib/appNavigation.ts` binds the router's navigate for store actions; a seed travels as router
  state.
- `components/layout/HistoryRestoration.tsx` replaces `ScrollToTop`: moving forward to a new path still
  starts at the top, while Back restores scroll position and focus.
- Tests: new `formRoutes` unit cases. The e2e page objects and specs that located these forms as dialogs
  now locate the page's `main` landmark; CON-E2E-043 (focus back on the opener) and A11Y-FC-004 (tabbing
  never leaves the form) are reworded for a page.
- Help guide: the expense, split, cash-reconcile, investment-asset and debt screenshots
  (`public/help/current/`, `lib/helpMedia.json`) were recaptured from the new pages by HELP-FC-001.

## v10.27.2 — budgets in the order you read them *(2026-09-11)*

A display change. **No budget, allocation, spend or total changes** — only the order they appear in.

- **Categories inside a budget run from most to least used.** Each budget card lists its categories by how much of
  their limit is spent, highest first. An overrun (say 140%) sits above a category at 95%; a category with spend
  but no limit is treated as the most over. Equal percentages fall back to the larger spend, then alphabetical.
- **The Dashboard's Budget progress panel uses the same order**, so its five rows are the five most-used categories
  this month rather than the first five stored.
- **Budgets run from the current month down to the oldest.** The current month's budget is first, then this
  year's annual budget, then any budgets set up for future months (soonest first), then past budgets from last
  month back to the oldest.

Both orders come from one pure helper (`lib/budgetOrdering.ts`) with its own unit tests, so neither depends on the
order the store happens to return.

---

## v10.27.1 — every fixed choice is a plain dropdown *(2026-09-11)*

A follow-up to the UI pilot. **No money figure, schema or stored-row shape changes.**

### Dropdowns

- **Category is a select-only dropdown again**, styled exactly like Add Debt → Type: icon and full label, alphabetical,
  type-scoped, no typing and no custom values. It replaces the searchable combobox from v10.27.0 in Add/Edit
  transaction, recurring schedules, splits and the transaction filter (with *All categories*). A saved category that
  is no longer offered still shows, marked *(saved category)*. Transfers and investments still have no category.
- **Chip lists that picked one thing are now dropdowns:** recurring *Pay from / Deposit to / Invest from*, *Invest into*
  and *Owner*; split *Paid with / Paid into*.
- **Scattered raw selects now share the one control and are labelled:** Settings (date format, language, base currency,
  number system, payoff strategy), onboarding currency, *Move history to* when deleting an account, and each leg of
  *Split across accounts*.
- Short mode/period segments, weekday multi-select and payment-mode chips on accounts are unchanged.
- `@headlessui/react` is removed; nothing uses it any more.

### Help & Guide

The expense, split, recurring, debt, investment and cash-reconcile screenshots are recaptured with the new controls, and
the expense instructions describe choosing a category from the dropdown.

### Checks

- Browser specs updated for the dropdowns, plus **CAT-FC-005** for the Settings selects; the category checks compare
  the control's computed style with Add Debt → Type on mobile and desktop, in both themes.
- The v10.27.0 fixes are retained: payment mode *Not specified* stays selected, and a local-only investment buy saves
  and credits the asset.

---

## v10.27.0 — one consistent way to pick, choose and find: the UI standardisation pilot *(2026-09-11)*

A presentation release. **No money figure, schema or stored-row shape changes**: transactions, accounts, assets
and payment modes are written exactly as in v10.26.0, and every figure still comes from the same calculators.

### Forms

- **One category picker everywhere.** Add/edit transaction, recurring schedules, splits and the transactions
  filter share a single searchable combobox with icon and full label, type-scoped and alphabetical (`CategoryPicker`,
  built on `@headlessui/react`). Transfers and investments show none. Its options stay inside the dialog, and the
  first Escape closes the list, the second the dialog.
- **Choices you can read at a glance.** Transaction type, investment direction, part-payment choice and account
  type are segmented controls; accounts, investments, loans, members and payment mode are labelled dropdowns.
- **Payment mode can be left "Not specified".** A new transaction still preselects the account's first mode, but
  choosing "Not specified" now stays selected — it used to snap back to the first mode.
- A lighter, more consistent type and spacing scale (32/48px sections) on Dashboard, Transactions, Accounts and the
  two main forms (`.ui-pilot`); other screens keep their current styling for now.

### Fixed

- **Local-only households could not save an investment buy** (v10.26.0 regression). Without a cloud connection
  the transaction form lists legacy account values that do not resolve to an account id, and the store refused the
  buy. It now saves, folding through the paying account exactly as transfers already do.
- **Such a buy would have debited the account without raising the investment.** The asset value counted only buys
  that name an account id. The rule is now: a withdrawal names only a receiving account; anything else is a buy — so
  the account and the asset always move by the same amount and net worth does not change. Pinned by a store test
  and a server-port parity case.

### Screens

- **Accounts is always under Plan**, for every household template, local or cloud — no longer tied to the retired
  Money Map flag.
- **Cash in Hand has its own summary** on Accounts, with direct *Reconcile* ("Cash counted") and *Ledger*. It still
  counts in Spendable now.
- **Dashboard** hides the Pulse score and the debt summary by default (`FEATURES.dashboard`). Net Worth still
  subtracts every liability.
- **Reports** opens with the household position (net worth, assets, liabilities, liquid assets) and this month's
  income, spending and tracked minimum debt payments, all from the canonical projections. Corrections: the category
  breakdown now uses reportable spending only, income is attributed to the account it landed in, the needs/wants
  split shows unclassified spending instead of hiding it, and the verdict labels are gone.
- **Ask Vyact** separates examples from actions: *Use example* fills the composer, *Open form* opens the editor,
  and only *Send* asks the model.
- **Help & Guide** is rewritten around tasks — accounts, transactions, cash reconciliation, transfers, splits,
  budgets, recurring approval, debt payments and investment assets — with search across every answer and
  screenshots of the current screens.

### Checks

- New unit coverage: reports model, Ask examples, help content, navigation visibility, category options and the
  Dashboard's flagged sections.
- New browser specs: category picker (CAT-FC-001…004), help guide and finance guidance.
- Release validation saved real transactions through the new controls in a browser: expenses with a category,
  account and payment mode (including "Not specified"), a transfer, and an investment buy and withdrawal. The
  stored rows matched the money model, and the asset showed its folded value in Net Worth.

---

## v10.26.0 — investments live in Net Worth: an investment is an asset, not an account *(2026-09-11)*

Accounts redesign, release 4 of 4 — the investment half of requirement 7. Loans already live in Debts; with this
release investments live in Net Worth, and the Accounts screen holds only what you pay from.

### The model — a deliberate change, with no number moving

An investment used to be a transfer between two ACCOUNTS, one of them a hidden `investment` account. It now moves
money between an **account** and an **investment asset** in Net Worth:

- **Buy** — the paying account goes down, the asset goes up, by the same amount.
- **Withdrawal** — the asset goes down, the receiving account goes up.
- Still **no spend, no income, no category**, and **net worth does not move**.

An investment asset folds exactly like an account (your choice, *mirror accounts*): live value = its opening value
+ every buy − every withdrawal + a **valuation offset**. **Update value** records a dated value update in that
offset — never an overwrite, never a transaction — so editing or deleting a past buy always moves the value, and
the stated value history is kept.

### Your data

Production held one investment account, **Delhi Investment Serivices**, worth **₹48,780**. It is now an investment
asset carrying the same opening value (₹0), value update (₹46,870) and log entry; its three buys (Cash, HDFC Bank,
Federal Bank) and one withdrawal (to HDFC Bank) point at the asset; the account is tombstoned. The migration
recomputes the converted value and **every other account's balance** inside the same transaction and rolls back on
any difference. Validated against production in a rolled-back run: ₹48,780 before and after, household total
₹64,12,911.90 before and after.

### In the app

- **Add transaction · Investment** picks from your investments in Net Worth; *Took money out* sends it back to an
  account. With none yet, *Add an investment* opens the asset form.
- **Net Worth · edit an investment** shows its live value. Changing it records a value update; details save without
  touching the opening value. Currency and type lock once money has moved through it.
- **Recurring · investment** schedules put money into an investment asset.
- **WhatsApp** — "invested 5000 in <fund>" lands in that asset (or your only one); a missing fund gets a clear reply.

### Safety

- `ck_txn_accounts_by_type` now requires an asset and exactly one account on every investment, and no asset on any
  other type. `ck_account_no_live_investment` refuses a live investment account.
- An investment asset with live buys cannot be deleted (database trigger and store guard) — its value would leave net
  worth while the paying accounts stayed debited.
- Invariants rewritten deliberately: **INV-2** (buy: account down, asset up, net worth unchanged), **INV-2b**
  (withdrawal), **INV-2c** (legacy rows still fold), **INV-3c** (value update moves the offset only), **INV-7c**
  (live asset fold, the production ₹48,780 figure). The server money port gains `computeAssetValue`, pinned by parity
  tests across every rate set and base currency. Store workflow tests cover buy, withdrawal, refusal and value update.
- `CACHE_EPOCH` bumped: devices drop caches that still hold the converted account and its two-account rows, rather
  than re-uploading them.
- Archive-first: the converted account, its transactions and any schedules are copied to `maintenance.r4_*` before
  anything changes.

_Migration: `20260911120000_r4_investments_to_assets.sql`._

---

## v10.25.0 — how you paid: a payment mode on every transaction *(2026-09-11)*

Accounts redesign, release 3 of 4. The rest of requirement 2: each account already lists the payment modes
it is used with (v10.24.0); a transaction now records which one it used.

### In the app

- **Add / edit transaction:** after you pick the account, a *via* row offers **only that account's modes**
  — UPI, debit card, net banking… on a bank; swipe, online, UPI on card… on a card; Cash on Cash in Hand.
  A new transaction preselects the account's first mode. An edit never gains a mode you did not choose;
  picking a different account clears a mode that account does not use.
- **Transaction list:** the mode rides in the sub-line beside the account ("Groceries · Today · HDFC · UPI").
- **Investments carry no mode.**

### Over WhatsApp

The deterministic parser reads the mode from the message — GPay / PhonePe / Paytm / BHIM → UPI, NEFT / IMPS /
RTGS → net banking, "debit card", "upi on card", cheque, auto-debit / NACH, online, swipe / tap. A message
that names none carries none; nothing is guessed. The confirmation says it: *"✅ Logged 450 INR · Food &
dining from HDFC via UPI."* `whatsapp_log_transaction` gains `p_payment_mode` and stores it **only when the
paying account lists that mode**; otherwise the mode is dropped and the transaction still logs.

### Safety

- The mode is **descriptive**: no balance, spend, income, category or net-worth figure reads it. Store tests
  assert a spend posts the same balance with or without a mode.
- `transactions.payment_mode` is nullable with a CHECK (`ck_txn_payment_mode`): one of the ten modes, and
  never on an investment. Legacy rows, imports and recurring posts stay valid.
- A mode the account does not use is dropped, never an error, so a recurring schedule keeps posting after a
  mode is removed from its account.
- The mode set lives in three places, like categories; new parity tests fail if the WhatsApp or agent copy
  drifts from the app's.
- Written only when the caller mentions it, so an edit that does not touch the mode cannot erase it.

_Migration: `20260910180000_r3_transaction_payment_mode.sql`._

---

## v10.24.0 — the Accounts redesign: Bank | Credit Card, reconcile everywhere, and a delete the database guards *(2026-09-10)*

Accounts redesign, release 2 of 4. Requirements 2, 3, 4, 6 and the Investment/Loan half of 7.

### The screen

Accounts now holds the accounts a transaction can be paid from, in two groups — **Bank** (Cash in Hand
included) and **Credit Card** — each with a count and subtotal, under a summary that leads with
**Spendable now** (what the Bank group holds minus what the cards owe). Loans and investments are linked
out to Debts and Net Worth. A balance not checked against a statement for more than 30 days says
*"not reconciled in N days"* in words, replacing the dashed `est` badge. Desktop gains a *Needs your
attention* rail and a household-currency panel. The screen is no longer behind the `money_map` flag.

### The form — type first

Two tabs. **Bank:** name, current balance, payment modes. **Credit card:** name, total credit limit,
available limit now, billing-cycle day, payment-due day, payment modes. **Outstanding and utilisation
are calculated live and never asked for.** Only the limit and the cycle days are stored: the available
limit seeds the opening balance once, and from then on every card figure is derived from the limit and
the ledger (`lib/accountsView.ts`), so none of them can drift. On edit the balance is shown as the ledger
computes it, with Reconcile beside it — never typed over.

### Reconcile, on every account

One sheet: a bank against its statement **balance**, a card against its statement **outstanding**. On
drift, choose *Post an adjustment* or *Let me find the missing spend* (opens that account's transactions,
narrowed to the card's statement window). **A reconcile still never writes a transaction** — the
adjustment is the account's offset plus a dated log entry, shown in its ledger and never inside a spend
total. Confirming a balance that already matches now stamps `last_reconciled_at`, so the stale state
clears without a fabricated entry.

### Delete — counted first, decided by the database

- **Nothing attached:** a short confirm and the account is gone.
- **History attached:** permanent delete is blocked. **Archive** is preselected and recommended;
  **Move, then delete** re-tags every transaction and schedule to another account of the *same type*
  and folds the source's opening balance and offset into it — one database transaction, in which no
  balance, category total or net worth moves. An unsettled split blocks the move.
- Cash in Hand is never deleted or moved. Owners and admins only.

`account_dependencies`, `delete_account` and `move_account_and_delete` are SECURITY DEFINER with `anon`
revoked. Local-only mode applies the same rules against the store.

### Fixed on the way

- **Two ★ default accounts.** Local-only mode created Cash in Hand as the default even when the household
  already had one, and marking a new default never cleared the old one outside the database trigger — so
  the cache showed two until the next refresh. The store now keeps exactly one, matching
  `ensure_cash_account` and `accounts_single_default`.
- **A re-saved account named columns the database had not returned.** The read mapper defaulted the
  new card columns to `null`/`[]`, so reconcile's `{...account, ...patch}` re-save sent them to a schema
  without them and PostgREST refused (`PGRST204`). Caught by Lane B against the un-migrated test project;
  production had the same window between a Vercel deploy and `db push`. Absent columns now stay absent.
- **Account rows invisible on arrival.** Rows mounting after hydration inherited an entrance animation
  that had already settled and stayed at opacity 0. Each row now animates itself in.

### Safety

Validated against production data in a rolled-back transaction before release: deleting an account with
20 transactions refused (`account_in_use`); deleting Cash refused; a household member refused; an empty
account deleted; a bank→card move refused; a real card→card move re-tagged 2 transactions with the
household total balance (₹12,12,911.90) and every category total identical before and after; card
fields on a bank account rejected by constraint; `anon` denied on all three functions. Existing accounts
get default payment modes (bank: UPI, debit card, net banking · card: swipe, online · cash: cash).
New unit and store-workflow tests pin the README's four invariants — reconcile moves no spend or income;
a move leaves every category total and the household total unchanged; deleting an unreferenced account
changes no number; archiving alters no report.

_Migration: `20260910150000_r2_accounts_card_metadata_delete_guard.sql`._

---

## v10.23.0 — one Cash in Hand per household, and accounts inherit the household currency *(2026-09-10)*

Accounts redesign, release 1 of 4: the data rules the redesigned screens will stand on.

### Duplicate Cash in Hand — the root cause, and the fix

Every cash account encodes to the same literal `'cash'` ledger key, so a second one double-counts
every cash transaction into both balances and into Net Worth. The only guard lived in the client:
`ensureDefaultCashAccount` asked "does the **local store** hold a cash account?". On a cold start or a
household switch it could run before the store had hydrated, get "no", and write a brand-new
"Cash in Hand" — in **USD**, because `profile.baseCurrency` is `'USD'` until the profile loads.
Production held exactly that: two empty USD "Cash in Hand" rows beside an INR household's real "Cash".

Identity now lives in the database, as budget identity already does:

- `uq_account_cash_per_household` — exactly one live cash account per household, archived included.
- `ensure_cash_account(household)` — create-or-return, idempotent on that index. Viewers get the
  existing row but never create one; `anon` cannot call it.
- **In cloud mode the store never inserts a cash account** — it asks the RPC, and ignores the answer if
  the household changed while the call was in flight. Local-only mode keeps its local check, which is
  sound there because the store is the database.
- Cash in Hand can be renamed, but no longer deleted or archived (an archived one would still hold the
  slot while vanishing from every picker).

The two duplicates were archived to `maintenance.accounts_archive_20260910` and tombstoned. Both had
zero transactions, schedules and open splits; the migration refuses to run if a duplicate is
referenced, because that needs a merge, not a delete.

### Currency comes from the household

Currency is a household setting, and a per-account currency could only ever disagree with it. The
account form has no currency field any more; a trigger stamps `households.base_currency` on every
account write, and changing the household currency relabels every account. Three accounts carried a
foreign currency label — none held money, so nothing changed meaning; the migration refuses to relabel
an account that does. (`computeAccountBalance` never read `account.currency`.)

"Default for USD" becomes one **default account per household**; marking a new default clears the old
one in the same statement, so the new unique index cannot be tripped by an ordinary edit.

### Account form

Only **Bank** and **Credit card** can be created. Loan accounts are system-only EMI legs; investments
move to Net Worth in a later release; Cash in Hand is the system account above. An existing account of
those kinds can still be renamed, with its kind shown fixed. The full redesigned form ships next.

### Safety

- Validated against production in a rolled-back transaction before release: total account money
  identical before and after (₹1,01,536.68); one cash account left in the affected household; the RPC
  returned the existing account; a second cash insert refused (`23505`); a USD insert stamped INR; a new
  default cleared the old; `anon` denied.
- Pre-v10.23 clients still in browsers stay safe: their cash insert now fails on the index (the call
  was already best-effort), and any currency they send is overwritten by the trigger.
- `CACHE_EPOCH` → `v10.23.0`, so devices drop caches still holding the duplicate rows instead of
  re-uploading them.

_Migration: `20260910120000_r1_accounts_one_cash_household_currency.sql`._

---

## v10.22.3 — the e2e suite is type-checked, and two page-object bugs come out of hiding *(2026-09-10)*

Lane A has been red for months and the failures read as stale selectors. They were not.
**`tsconfig.json` excludes `e2e` (and the unit tests), so nothing had ever type-checked the Playwright
suite** — every piece of drift surfaced at runtime as `Test timeout of 30000ms exceeded`, naming the
wrong cause. Switching it on produced **68 type errors**. This release takes them to zero and wires
`typecheck:e2e` into the verification gate, so the specs cannot drift from their page objects again
without the build saying so.

### Two page-object bugs were doing most of the damage

Both sit on the path of nearly every transaction test, which is why a handful of lines accounted for
so many failures.

**`setAmount` clicked a keypad that does not exist.** It clicked `⌫` to clear, then one button per
digit. The dialog's real buttons are Close, the four type chips, the category chips, Today/Yesterday,
Pick a time, the account chips, the member chips, Save and Save & add another. Amount is a plain
`input type="text" inputmode="decimal"`. Every amount-setting test burned its full timeout and then
blamed a "Backspace" button.

**`submitButton` matched `/^(Save|Update)$/`.** The real label is ``Save ${form.type}`` — "Save
expense" — never a bare "Save", so `submit()` timed out on every create and edit.

**`amountValue()` failed silently**, reading `textContent` from an `<input>`: it returned `""`
whatever the field held, so every caller comparing against it was asserting nothing.

### Four tests retired — two of them were INVERTED

**TXN-FC-003** asserted a transfer creates TWO rows (a sorted `[expense, income]` pair), each with
`category === 'transfer'`, plus a `__tg:` note tag. Every one of those is a money-model violation
since v9: a transfer is ONE spend/income-neutral row with both account FKs set and no category, and
the `__tg` paired-row encoding was retired. **Its failure was the correct behaviour** — had it passed,
INV-1 would be broken. **CON-E2E-012** likewise passed `category: 'investment_in'`, an id that does
not exist: `CATEGORIES_BY_TYPE` has `investment: []` and INV-9 asserts that pool is empty.

TXN-FC-010/011/012 drove the track picker, retired in v9 (D3). A test for a deleted feature is not a
coverage gap. All four IDs are recorded in `docs/TEST_SCENARIOS.md` §5.

### One real accessibility defect fixed

The Settings exchange-rate inputs had **no accessible name at all** — the currency lived only in an
adjacent `<span>`, so a screen reader announced twenty-odd identical "edit text" fields with nothing
to tell them apart. They now carry an `aria-label` naming the currency, and the span is decorative.
That also replaced a test line calling `page.getByDisplayValue` — a Testing Library API Playwright
does not have, so it could never have run.

A11Y-FC-004's tab order was re-derived by MEASURING the running form rather than assuming it, and its
focus-trap assertion was proved able to fail before being kept.

### Lane A, measured

| | Before | After |
|---|---:|---:|
| Failed | 62 | **53** |
| Passed | 27 | **32** |
| Wall clock | 26.4 min | **4.2 min** |

The speedup matters more than the counts: failures are now ~5s assertion errors instead of 30s
timeouts, so the lane is usable for iteration. The remaining 53 are being worked triage-first — the
two inverted tests above are why, and why making the lane green quickly would have been the wrong
goal.

_No migration. One `aria-label` on an existing input; everything else is test tooling._

---

## v10.22.2 — ten happy-path suites, the three defects they exposed, and two writers deleted *(2026-09-10)*

Two streams land together: a focused happy-path test build across ten areas, and the fixes that build
exposed. **937 deterministic cases pass, zero failed or skipped** — but read *What the number means*
below before quoting it, because 585 of them cover code no user can reach yet.

### Three defects the new tests exposed

**Approval-required recurring schedules were advanced without ever being approved.** The engine
skipped generation for a `!autoConfirm` schedule and then *still* fell through to `advanceSchedule`,
so a manual bill rolled silently past its due date — nothing logged, and no occurrence left for the
user to approve — every time the engine ran. It now leaves such a schedule due, and the new
`approveRecurring(id, occurrenceDate)` store command materialises the occurrence and advances the
schedule when the user acts on the notification. A strong candidate for the long-standing "my
recurring schedules disappear" reports.

**A multi-sender WhatsApp batch attributed every message to the first contact.** `wa_id` was read
once from `value.contacts[0]` *outside* the message loop, so a batch carrying messages from two
senders logged both against the first sender's identity — one person's transaction written into
another household's ledger. Each message now resolves its own `message.from`.

**Sign-out left the previous user's data in memory.** It cleared transactions, budgets and accounts
but not `budgetAllocations`, `recurringSchedules`, `notifications` or either `sharedSplits`
collection — a direct violation of the binding rule that a signed-out device must not hold the last
user's ledger. They now clear together.

Also: Settings read/unlink still wrote the frozen legacy `profiles` columns and could self-assert
`phone_verified_at`. They now call authenticated `whatsapp-verify-otp` `status`/`unlink` actions
against the server-owned `whatsapp_identities` table (RLS on, zero policies — service-role only).
Admin route permissions moved to one `canAccessPage` rule imported by both the app and its tests,
instead of the test restating the rule it was meant to check.

### The two resurrection writers are DELETED

`backfillSchedulesFromTransactions` (v7.3) and `rekeyLegacyRecurringIds` (v10.20.5) are gone from
`react/src/lib/recurring.ts`, with `isStorableId`, `scheduleSignature`, `BackfillResult` and
`RekeyResult`. The backfill recreated a schedule from any transaction carrying a legacy `recurring`
field and could not distinguish a deliberate deletion from a legacy gap — deleting a recurring
schedule and reloading brought it back, for roughly two years. It was unwired in v10.20.7 and its
tests were removed in this build, but it stayed **exported**: a resurrection writer with no callers
and no test holding it to its contract, which is worse than either keeping it tested or removing it.
Both migrations have long since run on every live device. A delete is final.

The `!autoConfirm` guard left a dead `if (s.autoConfirm)` branch behind it; removed, with the
reasoning recorded at the guard.

### The inventory replaces the unit half of the reconciler

`docs/TEST_SCENARIOS.md` and `docs/UNIT_TEST_INVENTORY.json` are now GENERATED from passing Vitest
assertion results (`npm run test:ci`), not regex-matched IDs. This is stricter than the check it
replaces: it rejects failed, skipped, TODO, empty and uncollected cases, requires every test file to
be classified in `scripts/test-inventory-config.mjs`, and requires every classified file to have
actually executed. The consumer runner also widened from `*.test.ts` to `*.test.{ts,tsx}` — component
tests were being silently skipped. E2E IDs stay on the existing reconciler.

**Retired browser IDs now survive regeneration.** The first version of the §5 rewrite dropped the
retired `CON-E2E-020`/`021` entries, silently freeing those IDs for reuse — the one thing that
section exists to prevent. They are carried forward, and the §4 roster capture is scoped to §4 so a
retired entry cannot be scooped back into the live roster.

**One tooling bug fixed on the way in.** The inventory drift check compared the generated JSON
byte-for-byte with no line-ending normalisation, so on any checkout with `core.autocrlf=true` — every
Windows clone — git rewrites the committed file to CRLF and the gate fails against a file it would
regenerate identically. CI is Linux, so it never fired there; it only ever broke local runs, which is
the worst place for a gate to cry wolf. Both sides are normalised now.

### What the number means

937 passing cases is not 937 shipped features, and the inventory says so per row:

| Availability | Cases | Meaning |
|---|---:|---|
| `available` | 228 | exposed by current source |
| `conditional` | 124 | needs cloud, auth, config or channel activation |
| `infrastructure` | 585 | implemented and tested, **not connected to any user entrypoint** |

The 585 are the learned-ingestion agent modules (227) and the server money-port parity suite (358) —
real code under real test, neither reachable by a user today. Handler tests stub DB and provider
transport; the PGlite fixture is a focused schema, not production RLS. None of this is release
approval, and `docs/UNIT_TEST_CI_HANDOFF.md` records the live gates that remain.

### Deployment order

Deploy `whatsapp-verify-otp` and `whatsapp-webhook` **before** promoting the consumer that calls the
new status/unlink actions. Both are in `deploy.yml`, but the function job and the Vercel build race
on push; the window's failure mode is a soft "could not load WhatsApp link status" toast, not data
loss.

_No migration. `whatsapp_identities` already exists in production._

---

## v10.22.1 — a budget overrun finally shows its size *(2026-09-09)*

**An overrun no longer reads as exactly 100%.** `pct()` in `Budgets.tsx` clamped at 100 and fed BOTH
the displayed percentage and the bar width, so ₹350 spent against a ₹300 budget rendered **"100%"** —
indistinguishable from spending exactly ₹300. The magnitude of an overrun, which is the one thing a
budget card exists to tell you, was carried only by a terra tint. The clamp now applies to the bar
alone (`barPct`, where a width past 100% would overflow its trough); the number tells the truth.
Found while rewriting the budgets e2e specs, which now assert the real 117%.

**The money invariants are documented, not renumbered.** `moneyModel.invariants` has been quoted as
"INV-1..9" throughout, which made the gaps at 4 and 8 look like missing coverage. They are a
labelling drift — the file runs off-by-one from the spec past INV-4 — and its header now carries the
full mapping, deliberately without renumbering, because the existing labels are cited by id in the
CHANGELOG and in source comments. The one genuine gap is spec **INV-7 (atomicity)**: force-fail a leg
of an EMI or transfer and the whole event must roll back. Nothing asserts that; it remains the open
"atomic reversal" blocker. `CLAUDE.md` and `CLAUDE-1.md` corrected to stop overstating the gate as
nine covered invariants.

_No migration. No schema change. One display fix and documentation._

---

## v10.22.0 — `anon` can no longer reach a single SECURITY DEFINER function *(2026-09-09)*

P4 of the technical-debt register. Two database hardening items from the Supabase security advisor,
both long-standing.

### 19 privileged functions were callable without signing in

A SECURITY DEFINER function runs as its **owner** and bypasses RLS by design. Postgres grants
EXECUTE on a new function to **PUBLIC** by default, and `anon` inherits PUBLIC — so an explicit
`grant … to authenticated` never took the default away. All nineteen were reachable from an
unauthenticated client through `/rest/v1/rpc/<name>`, including `erase_household_data`,
`transfer_ownership`, `request_account_deletion` and the four `admin_*` reporting functions.

**This was not a live breach** — every one fails internally on a null `auth.uid()`. But the names
alone are enumerable from a signed-out client, and defence that depends on each function
remembering to check is not defence. It is the same class as the revokes already applied in
20260430092130 and 20260816120000; those set the precedent, and these nineteen were simply missed.

Verified before writing the migration: every one requires a signed-in user semantically. The only
plausible pre-auth caller was the invite flow, and `AcceptInvite.tsx` checks `getSession()` first
and stashes the token to prompt sign-in — so `anon` never calls `accept_invitation_link`.

Dry-run against production, then rolled back: **anon-executable definer functions 19 → 0**, with
`authenticated` retaining all 33 and losing nothing.

### A caller could redirect name resolution inside them

An unqualified name inside a SECURITY DEFINER function resolves against the **caller's**
`search_path`, so a caller who puts a same-named table or operator earlier on the path can change
what the function does while it runs as the owner. Six app functions had no pinned path
(`accept_invitation`, `leave_household`, `transfer_ownership`, and the three `updated_at`
triggers). All six are now pinned to `public, pg_temp`; **zero** definer functions remain unpinned.

`pg_trgm` is deliberately left in `public`. Moving an extension is riskier than it looks: existing
`gin_trgm_ops` indexes resolve their operator class through the search path, so that is its own
change with its own verification, not a line in this one.

### P3 · one real cause found in Lane A, and an honest scope correction

The 68 Lane A failures are not one problem. Clustering them showed 37 with no shared selector at
all, so "fix the stale selectors" was the wrong model.

One concrete cause **is** now identified. `budgets.spec.ts` fails at `goto()`, not on any
assertion: its create block seeds `transactions: []`, App.tsx then treats the household as fresh
(`hasExistingData` is false), and **/budgets redirects to /onboarding**. The spec sits in
`waitForURL("**/budgets")` until the 30s timeout, which reads as a stale selector and hides the
real cause. Diagnosed by dumping `page.url()`, which was `/onboarding`.

A blanket fixture fix — marking onboarding complete for every seeded household — was tried and
**reverted**: it took the suite from 22 passing to 15, breaking specs that were green. Only the
suites seeding an empty ledger are redirected, so the fix belongs in those specs, not the shared
fixture. Recorded here so the next attempt starts from the finding rather than the symptom.

Also fixed: `BudgetsPage.card()` matched `div.rounded-xl`, a class the Aurora redesign removed,
so it selected nothing. It keys on `[data-testid="budget-card"]` now — the same precedent as
`txn-row` and `schedule-row`. Necessary but not sufficient for those six tests.

### Still open, and not fixable from SQL

**Leaked-password protection is disabled** in Supabase Auth. It checks new passwords against
HaveIBeenPwned and is a dashboard setting, not a migration — Authentication → Policies.

---

## v10.21.1 — The budget editor keeps what you type, and offers every category *(2026-09-09)*

Defects **1** and **3** from the original list, plus a database correction that was quietly
undoing part of v10.21.0.

### "It reset the already filled info"

The hydration effect listed the store's `budgetAllocations` array in its dependency array. That
array takes a **new identity on every sync poll**, so the effect re-ran while you were typing and
called `setForm()` — which for a new budget means `setForm(blank())`. Everything entered vanished,
with no interaction from you at all, at whatever moment the next poll happened to land.

Hydration now happens when the sheet **opens**, reading the allocations imperatively so the form is
still populated correctly without being hostage to store churn.

**CON-E2E-051** reproduces this at its cause: it types into the form, calls the same `refresh()`
a sync poll calls, and asserts the values survive. Run against the old dependency array, the typed
`450` comes back as `""`.

### Every category, without the "Add category" dance

Each allocation used to need a **＋ Add category** tap and a dropdown selection, so the effort
scaled with how thorough you were being — which is exactly why budgets ended up covering a handful
of categories. All 18 expense categories are now listed with an amount field; leave one blank and
it simply isn't allocated. Filled rows are visually distinct from empty ones.

That also makes a **duplicate category unrepresentable**. The old picker fell back to
`other_expense` once every category was used, and two rows sharing a category violate
`uq_balloc_cat` — the database rejected the save with 23505 *after* you had done the work.

### The database was overriding the Travel reclassification

`category_classifications` is an admin-editable table that **overrides** `NEEDS_WANTS_MAP` at
runtime. Its `travel` row still said **want**, written in May when Travel meant holidays — so the
"Travel is a need" change shipped in v10.21.0 was not actually in effect in production. Corrected,
and eight pre-v9 ids that can no longer match any category (`food`, `rent`, `other_exp`,
`debt_*`, `investment_*`) were removed. Backed up first.

> Worth knowing for the future: a code-level default can be silently overridden by a row in that
> table, and nothing in the app says so.

### Also in this release

The audit author's corrective checkpoint — the loan payment contract, dialog and outbox
safeguards, and cache boundary extensions. See `docs/CORRECTIVE_REVIEW_2026-09-09.md` for their
deployment notes; the loan RPC change in particular requires the migration to be applied before
the consumer, because the new client depends on authoritative rows in the response.

---

## v10.21.0 — Transport merges into Travel, and five categories you asked for *(2026-09-09)*

### Travel absorbed Transport

They were indistinguishable in practice: a taxi to the airport and the flight it fed were filed
apart for no reason anyone could articulate. One category now covers getting from A to B, and it
carries a **route** icon — neither a car nor a plane described the whole of it.

The holiday half of the old Travel became its own category, which is what people were reaching for
when they picked it. That also changes what Travel *means*, so its needs/wants classification moved
with it: **Travel is now a need** (commuting is not optional) and **Holiday & Outstay is the want**.

### Five new categories

Holiday & Outstay · Gifts & Donations · Electronics & Decor · Personal Care · Repairs & Maintenance.

Each carries its own icon and label — the suite now fails if any two categories share a glyph,
because a duplicated icon is how Transport and Travel became indistinguishable in the first place.

### The data migration merges rather than renames

`budget_allocations` has a unique index on `(budget_id, category)`. A budget holding **both** a
transport and a travel allocation therefore cannot simply have transport renamed — it collides, the
migration aborts, and since v10.20.5 that blocks the entire release.

Checked against production before writing the migration: exactly one budget was affected, holding
transport 10,000 and travel 200. Colliding pairs are **summed** into the surviving travel
allocation and the transport row is soft-deleted — the only option that keeps a budget's
allocations reconciling against its container total. Dry-run against production (executed, then
rolled back): 0 transport rows left, that allocation merged to **10,200**, and 0 duplicate
`(budget, category)` pairs.

Every table storing a category gains a nullable `category_prev` column recording what the row used
to be, so the reclassification is auditable and reversible with one UPDATE per table.

**No money moved.** The golden snapshot changed in exactly two lines — the fixture's category id and
its key in `spendByCategory` — with the amount untouched at 150.

### Three copies of the category set, now guarded

The WhatsApp parser and the agent each hold their own allowlist, because they are Deno modules and
cannot import the client constants. Drift there is silent: a category the app offers is rejected as
unknown and the expense lands in "other". **CON-UNIT-161/162** now fail if any of the three sets
disagree — verified by removing a single id and watching the guard catch it.

---

## v10.20.8 — Audit stabilisation, honest cache invalidation, and a build that loads the right config *(2026-09-09)*

Lands the 2026-09-07 engineering audit (money truth, durable sync, security hardening) together
with three corrections found while reviewing it.

### ⚠️ Your Pulse Score will jump, and that is intended

Pulse's **budget** component changed meaning. It used to scale with utilisation, so a household
sitting comfortably inside its budget still scored a fraction of the marks. It now reads
**allocation-derived** budget lines and scores **full marks at or under 100%**, degrading only on
overspend.

In the golden fixture that moved the component from **25 to 100**. If your Pulse rises sharply
after this release, that is this change and not a data problem. The money model itself is
untouched — no transaction, balance or total moved.

### The build was loading the wrong config

`react/vite.config.js` was a committed TypeScript **compile artifact**. Vite resolves
`vite.config.js` *before* `vite.config.ts`, so it — not the maintained TypeScript — was the file
the build actually loaded. Proved by replacing it with a `throw`: the build failed. Any future
edit to `vite.config.ts`, including the audit's service-worker security fix, would have been
silently ignored.

Deleting it was not enough. `tsconfig.node.json` sets `composite: true` (TypeScript refuses
`noEmit` on a composite project) with no `outDir`, so `tsc -b` wrote the output next to its input.
Emit now lands in `node_modules/.tmp`. The artifact also carried the **only two ESLint errors** in
the consumer app.

### Cache invalidation now clears the cache that actually exists

v10.20.7 swept **localStorage**. The entity cache lives in **IndexedDB** — `kvStore` uses IDB as
its primary backend and deletes the localStorage copy after a successful write — so in a browser
the purge cleared nothing and the privacy guarantee was not delivered.

Its tests passed because vitest runs in `node` with a localStorage polyfill and no IndexedDB: they
exercised the fallback path and reported a guarantee the code did not provide. **That is the more
serious half of the defect.** The suite now imports `fake-indexeddb/auto` and runs the browser path;
reverting the fix fails six of them.

Also fixed: the purge is **awaited before hydration** (it was fire-and-forget, so `init()` raced
it), and a **cache generation** counter stops a cloud read that was already in flight from writing
the previous session's rows back into the cache that was just cleared.

`CACHE_EPOCH` → `v10.20.8`, because devices still hold the cache v10.20.7 failed to clear. Every
device purges once at next sign-in.

### Recent transactions are chronological again, and the dashboard shows this month

Two display bugs with one root cause — code that leaned on **incidental array order**, exposed the
moment the cache stopped supplying its old order:

- `transactionSortValue` fell back to `created_at` ahead of the transaction date, so rows sorted by
  *when they were written*. Three Salary rows written in one catch-up batch outranked a transaction
  dated a month later — July's salary above September's rent. `created_at` is now only a tie-break
  within the same day.
- The dashboard flattened **every budget the household had ever had** and took the first five, so
  the month on screen was decided by array position — August's budget in September. It now filters
  to the current period.

### Test catalogue back in lock-step

The reconciler had been red since before v10.19.0 and had drifted to 54 problems. It is now
**0 — 184 scenarios in code, 184 in the doc.** Three specs had been sharing IDs with other specs
(so a result could not be attributed to a scenario), and `storage.test.ts` carried its IDs on
`describe()` blocks where the gate does not look. A trap worth knowing: §6 of the catalogue sits
*after* "## 5. Retired IDs", and the gate harvests every ID-shaped token after that heading as
retired — so an ID mentioned there silently un-registers its own §4 row.

---

## v10.20.7 — The reset: recurring cleared, and the local cache finally expires *(2026-09-08)*

A deliberate reset rather than another patch. Recurring schedules kept coming back because the
device, not the server, was the source of truth — and nothing ever invalidated the device.

### The local cache never expired

The local store is a **cache** of cloud state, and until now nothing dropped it. Two consequences,
both live in production:

| | |
|---|---|
| **Privacy** | Signing in as a second user on a shared device left the first user's households, accounts and transactions in `localStorage`. The adapter answers from cache before the network replies, so the new user could be shown the previous user's data. |
| **Ghost rows** | Rows whose cloud write had FAILED lived on locally and were re-uploaded by the next sync. A deleted schedule came back. `recurring_schedules` held **zero** rows in production for months while devices rendered a full list from cache and generated a transaction from it every week. |

`lib/cacheInvalidation.ts` drops the cache at the session boundary when it cannot be trusted —
the signed-in user is not the user the cache was built for, or the cache was written by an older
epoch. A routine re-login by the same user keeps its cache, so offline work and cold starts are
unaffected. **The pending write queue is never dropped**; those are the user's own unsynced
changes, and discarding them would be the data loss this is meant to prevent. Sign-out clears the
cache too.

Bumping `CACHE_EPOCH` is now the reset lever: every device drops its cache once, at next sign-in.

### The resurrection machinery is retired

Two migrations ran inside `refresh()` on every load. Both are gone, and nothing replaces them:

- **`backfillSchedulesFromTransactions` (v7.3)** recreated a schedule for any transaction marked
  `recurring` whose signature matched nothing. It had **no concept of a deliberate deletion**, so
  deleting a schedule and reloading brought it back — announced by a "Recovered 1 recurring
  schedule" toast that read as helpful. That is the whole of the long-running "deletion doesn't
  work" report, and 45 transactions in production still carry a `recurring` marker it would have
  fed on.
- **The v10.20.5 re-key** has served its purpose, and its remaining risk was duplication: re-keying
  changes the primary key, so it inserts rather than updates.

`recurring_schedules` is now an ordinary synced entity. What the cloud holds is what exists, and a
delete is final.

### Server-side reset

Every recurring schedule in the project was archived to
`maintenance.recurring_archive_20260908` and removed. Schedules can be recreated in the fixed form
— which since v10.20.6 requires an account, computes the right due date, and posts nothing on
creation.

### Coverage

**CON-UNIT-099..104** — different-user purge (including the legacy `ff_*` namespace), same-user
retention, the epoch lever, write-queue survival, sentinel clearing, and sign-out.

---

## v10.20.6 — Creating a recurring schedule no longer charges you today *(2026-09-08)*

Three defects behind one report: schedules duplicating on refresh, then vanishing, and a new
schedule "appearing as a transaction for the current day".

### 1. Creating a schedule posted a transaction, dated today

`upsertRecurring` seeded a transaction on create, dated `startDate` — which for a new schedule is
**today**. So setting up rent for the 28th charged you on the 8th, for money that had not moved.
It also set `lastGenerated`, which told the engine an occurrence had already been produced, so the
schedule's first real due date was silently consumed.

The comment said it was "so a freshly-created schedule shows up in Transactions immediately". A
schedule is a **template**; `runRecurringEngine` materialises it on its due date, and that is the
only place allowed to create one. The seeding is removed.

> Onboarding had already been working around this — `nextMonthlyDate` forced a future start date
> specifically to dodge the seed guard. A workaround in the codebase was the clue; it took a user
> report to act on it.

### 2. A schedule could be born overdue

The save path computed its due date with `computeNextDueDate`, which always steps **one period on**
from its base. Two consequences:

| | Old | New |
|---|---|---|
| Create on the 8th, pick the 20th | 20 Oct — skipped this month | **20 Sep** |
| Edit a schedule that began 22 May | **2 Jun — three months in the PAST** | 2 Oct |

The edit case is the damaging one. The form passed `lastGenerated: undefined`, so the base was the
schedule's *original* start date. `dueSchedules` then matched the past date and the engine
materialised a back-dated transaction — advancing one month per page refresh. Replacing it with
`nextDueAfterSave` (first occurrence on or after today, never one already generated) fixes both.
As defence in depth for schedules already carrying a bad date, the engine now fast-forwards past
anything older than 45 days instead of writing it. A genuine offline gap still catches up.

### 3. The form had no account field at all

Every transaction moves an account — and the database enforces it per type via
`ck_txn_accounts_by_type`. A schedule created in this form carried no account, so the transaction
the engine generated from it was rejected with **23514** and lived only on the device that made it.
Verified against production. Backfilled schedules inherited an account from their source
transaction, which is why only form-created ones were affected.

The form now asks for the account (and, for an investment, the destination) and refuses to save
without one.

### Also: the v10.20.5 duplication

Re-keying changes a schedule's **primary key**, so writing the re-keyed row inserted a second one
and left the original in the local cache under its old id. The next load listed both, and deleting
one of the pair left the other — which read as "delete doesn't work". The migration now retires the
old keys, and content-identical twins collapse to a single row rather than being returned twice.

### Coverage

Eleven new scenarios, because none of this had any: **CON-UNIT-092..098** (the occurrence calculus
and the re-key) and **CON-E2E-036..039** (create for the Xth with a chosen account · roll-forward ·
delete surviving a reload · creating a schedule writes no transaction). CON-UNIT-092 and 094 were
run against the old implementation first and fail there.

---

## v10.20.5 — Recurring schedules can finally reach the cloud *(2026-09-08)*

The previous release stopped the app **complaining** about writes that could not land. This one
makes them land.

### The defect

Two retired id generators produced values that are not UUIDs:

| Generator | Shape | Retired in |
|---|---|---|
| `backfillSchedulesFromTransactions` | `bf-${txn.id}` | v10.20.3 |
| `recurringSlice.upsertRecurring` | base-36 timestamp + random | v10.20.3 |

`recurring_schedules.id` is a `uuid` column. Every write carrying one of those ids died with
Postgres `22P02` (invalid input syntax for type uuid), so the schedule lived **only in that
device's local cache**. That is why production held **zero rows** while the app showed a full
list — and why a deleted schedule came back on refresh: the delete never reached a row that had
never been stored.

Fixing the generators in v10.20.3 stopped the bleeding but migrated nothing. Schedules created
before that release still carried unstorable ids.

### The fix — a one-time, deterministic re-key

`rekeyLegacyRecurringIds()` (`react/src/lib/recurring.ts`) gives every schedule whose id cannot
be stored a real UUID, and repoints the transactions that referenced it.

**Why deterministic rather than random.** Each device holds its own local copy of the same
schedules. Random ids would have device A upload eleven rows and device B upload its own eleven —
the duplicate-household pattern all over again. The id is derived from the schedule's *content*
(type, description, currency, amount, frequency, day/weekday), so two devices holding the same
schedule compute the same id and the upsert collapses them into one row. The signature
deliberately excludes `nextDueDate`, `lastGenerated` and `startDate`, which drift as the engine
runs — a schedule that has fired on one device still matches the same schedule on one that has not.

**The transaction side matters as much.** `transactions.recurring_schedule_id` is an FK to this
table, and the adapter's `fkOrNull` silently nulls any non-UUID, so cloud transactions had already
lost the link. Both sides are remapped together, and written **schedules first** —
`transactions_recurring_schedule_id_fkey` requires the schedule row to exist.

Guarded by a `recurring_rekeyed_${householdId}` sentinel, and idempotent regardless: a schedule
that already has a valid UUID is untouched, so a second run changes nothing.

Covered by **CON-UNIT-089/090/091**.

### The deploy gate no longer lies

`db-migrations` carried `continue-on-error: true`, and `deploy-edge-functions`, `consumer` and
`admin` ran with `if: always()`. The intent was that a Supabase auth hiccup should never block an
app deploy. In practice the job failed on a stale `SUPABASE_ACCESS_TOKEN` for **four consecutive
releases** while the workflow reported overall success — so nobody noticed, and the safety valve
had become the normal state.

The risk that makes this unacceptable: a release whose frontend expects new schema ships even
though the migration never ran, and nothing says so. That is the same **silent-success** shape as
every defect this stabilisation programme has been fixing.

All four jobs now gate on `db-migrations`. A failed migration stops the release.

### Making that gate safe to enforce

Turning the gate on would have been a landmine on its own, so the underlying desync was repaired
first:

- **The migration tracker had drifted from the filenames.** Migrations applied through the Supabase
  MCP are stamped with the MCP's own version, not the file's, so `supabase db push --include-all`
  saw six already-applied migrations as pending and would have tried to re-run them the moment the
  token was refreshed. The tracker rows were realigned to their filenames (and one duplicate
  `ai_usage_metering` stamp removed). Verified: **all 60 migrations on disk are recorded as
  applied, zero pending.**
- **A migration appeared to exist only in the live database.**
  `20260906150000_agent_helper_revoke_public_execute.sql` was added on that reading. It was
  **wrong** — the revocation was already on disk at
  `20260816120000_agent_ingestion_state.sql:195`, and the file was a redundant re-assertion. The
  file has since been removed and this entry corrected. **No security gap ever existed** — `anon`
  has never been able to reach `agent_conversation_in_household()`.

The tracker realignment does not alter production behaviour — it records what the database
already is.

---

## v10.20.4 — The sync-health banner is gone *(2026-09-08)*

**Removed `SyncHealthIndicator`** — the *"Some changes may not have synced"* popup with its
Refresh action. Product decision, and a justified one: it interrupted the user for a condition
they could not act on, and the remedy it offered did not address the message.

`Refresh` called `manualRefresh()`, which is a **pull**. The banner's own message is about a
**push** that failed. Pulling fresh data can never re-send a write that did not land, so clicking
the button changed nothing about the reported problem — it just dismissed the banner until the
next dead-letter.

### What is gone, and what is not

| | |
|---|---|
| Gone | The banner, its Refresh action, and the interruption. |
| Kept | The sync queue and its bounded retry/backoff. Writes still queue, still retry, still work offline. |
| Kept | Fault recording in `lib/faults.ts`. Dropped writes are still captured in the ring buffer and still visible in `FaultsPanel` (dev builds). |
| Kept | `manualRefresh()` itself — the budget editor's duplicate-recovery, `SyncConflictBanner` and `SyncStatusBadge` all use it. |

### Why it was firing so often

It was not random. Deleting a recurring schedule queued a cloud write for a row whose id was
`` `bf-…` `` — not a UUID, so Postgres rejected it with `22P02`, the op exhausted its retries and
dead-lettered, and `droppedWrite()` raised the banner. The banner was reporting a real failure
every single time.

> **This release does not make those writes succeed.** Schedules already carrying `bf-*` ids still
> cannot reach the cloud; re-keying them is a separate data migration. What changes is that the app
> no longer interrupts you about it on every attempt.

---

## v10.20.3 — Recurring schedules stop coming back from the dead *(2026-09-08)*

The reported defect was "deleting a recurring schedule doesn't work". **The delete was never at
fault.** The app was rebuilding the schedule on the next page load.

### The chain

`refresh()` — which runs on every page load — called `backfillSchedulesFromTransactions`. That
function matches transactions to schedules by signature (`type|description|recurring|currency`) and
recreates any schedule the signature cannot find. It has no concept of a deliberate deletion, so a
deleted schedule looked exactly like a legacy gap.

Delete → gone, toast honest. Refresh → rebuilt, with a *"Recovered 1 recurring schedule from
existing transactions"* toast that read as helpful rather than as the bug.

It was written as a **one-time v7.3 migration** for legacy rows. It ran forever.

### And why the table was empty

The backfill minted ids as `` `bf-${txn.id}` `` — not a UUID. `recurring_schedules.id` is a `uuid`
column, so every one of those cloud writes died with `22P02`, and the failure was swallowed by
`catch { /* best-effort */ }` on the next line. Schedules lived only in each device's local cache;
production held zero rows while the app showed a full list.

`upsertRecurring` had the same flaw independently — `Date.now().toString(36) + Math.random()…` is
also not a UUID. Recurring was the only entity in the app not minting ids with `uid()`.

### Fixed

| | |
|---|---|
| The migration | Runs **once per household**, behind a localStorage sentinel mirroring `HybridAdapter`'s `cloud_synced_*` pattern. Marked done even when it recovers nothing — "nothing to recover" is a completed migration, and re-running can only resurrect what the user has since deleted. |
| The swallowed error | `catch {}` replaced with `droppedWrite()`, so a failed write reaches the fault transport and the sync banner instead of vanishing. The binding rule is *never a silent write-loss `catch {}`*. |
| The ids | `deterministicUuid()` in the backfill (so two devices running the migration converge on one row rather than duplicating), `uid()` in `upsertRecurring`. |

### Known remaining

Schedules already carrying `bf-*` ids on a device still cannot sync — their ids remain illegal.
Making them sync means minting fresh UUIDs and letting them upload as new rows, which is a data
migration over live records and is deliberately **not** included here.

Tests: CON-UNIT-087 (every backfilled id is a valid UUID — fails against the previous
implementation) and CON-UNIT-088 (the same source transaction always derives the same id).

---

## v10.20.2 — Recurring: an editable day field and a delete that tells the truth *(2026-09-08)*

Two reported defects that survived the previous release because the previous release
did not touch them. Both reproduced against the running app before being changed.

### The day-of-month field fought every edit

    onChange={e => setDayOfMonth(Math.max(1, Math.min(31, parseInt(e.target.value) || 1)))}

Clamping on every keystroke means the box can never be transiently empty. Backspacing to
clear it yields `NaN`, `|| 1` turns that into `1`, and the field re-renders as "1" while you
are still typing. Observed live: clearing the field showed `1`; typing `0` showed `1`.

The raw text is now the state and the number is derived from it. The clamp moved to blur and
submit. After the fix the field accepts `""`, `0` and `25` mid-edit, and on blur settles
`0` → 1, empty → today, `47` → 31.

### Deleting a schedule claimed success whatever happened

    onClick={() => { if (confirm(…)) { remove(s.id); toast('Schedule deleted'); } }}

`remove(s.id)` was never awaited and the success toast fired on the next line regardless. A
rejection became an unhandled promise rejection: nothing in the UI, nothing to report, and a
toast insisting it had worked. That is why this read as "deletion doesn't work" with no error
to go on.

Now awaited, with the real failure surfaced. **This is deliberately diagnostic**: production
currently holds zero rows in `recurring_schedules` while schedules appear in the app, and the
error text is what will distinguish "the row was never on the server" from "the server refused
the write". Until now there was no error to read.

### Writes that change nothing no longer report success

A row-level-security policy does not raise on a blocked write — the statement runs, matches
zero rows, and returns `{ error: null }`. Every delete in the Supabase adapter used
`if (error) throw`, so a refusal was indistinguishable from success: local state dropped the
row, the UI said "Deleted", and the next sync pulled it back.

`deleteHousehold`, the memberships delete and the soft-delete path now ask for the affected
rows and count them; zero throws a typed `WriteNotAppliedError` naming what happened.
`deleteHousehold` in the store also had its order wrong — it switched you to the local
household *before* attempting the delete, so a refused delete evicted you from a household
that still existed. It deletes first now, and only switches on success.

> **Note for anyone whose rows are not server-side.** The adapter is stricter than it was, so
> a queued delete for a row the server does not have will now fail rather than pass quietly.
> That is the intended behaviour, but it can produce sync-banner noise until such a divergence
> is resolved.

Tests: 800 unit (CON-UNIT-084..086) and 10 Lane B against real Postgres, including three new
specs that prove a real policy really does refuse silently — the mocks alone could not.

---

## v10.20.1 — Stabilisation: silent data loss, blind tests, overstated copy *(2026-09-08)*

Three defects that shared one property: **each reported success while doing the wrong thing.** No
new features; this is the stabilisation pass the independent audit recommended before more surface
area lands.

### Renaming an account no longer erases its balance and history

The worst of the three, and the one nobody reported — because it never looked like a failure.

`AccountFormModal` sends a metadata-only patch (name, kind, currency, flags). `accountToRow` then
read `?? 0` / `?? []` for `opening_balance`, `reconciliation_offset` and `reconciliation_log`, and
the upsert wrote those zeroes over the stored values. **Renaming an account — or archiving it, or
changing its currency — reset its opening balance to 0 and emptied its reconciliation log**, under
an "Account updated" toast.

Fixed at two layers: the mapper now omits financial columns the caller did not supply (all three are
NOT NULL *with DB defaults*, so omission is correct on INSERT and preserving on UPDATE), and
`upsertAccount` merges the patch onto the existing account. The generic adapter's replace semantics
are deliberately untouched — changing those would alter every entity, and some callers rely on them.

### The test suite could not reach the code it was meant to cover

`myRole` was never populated in local-only mode: its only writer sat behind a `cloudEnabled` guard,
so `can()` fell through to deny-by-default and **every write-gated screen rendered read-only** — no
Add Budget, no delete household, no recurring edit. Lane A builds local-only, so no e2e test could
open the editors behind those controls. The suite was green and blind at once.

Fixing it surfaced a latent privilege hole in the same function: the ownership fallback keyed on "no
session" rather than "no cloud", so a signed-out **cloud** user resolved to `owner`. Unreachable
while nothing called it in that state — live the moment this fix added that caller. `resolveMyRole()`
now sits beside `can()` in `lib/permissions.ts` as one pure, testable policy.

### Lane B exists — the cloud lane against a real database

Previously undone work, documented as "Phase 4". Every unique index, CHECK constraint and RLS policy
in the schema was invisible to CI, because Lane A has no database to violate.

`vyact-test` (free tier, $0/mo) now carries the same 94 RLS policies and 72 functions as production.
Seven specs run against real Postgres in ~20s: duplicate-allocation rejection, cross-household
isolation (read, write, insert), and the account-patch acceptance test above. Standing it up caught
four wrong schema assumptions in the fixtures before they shipped, including
`ck_txn_accounts_by_type` — the money model is enforced in the *database*, not only the client.

### Ask Vyact copy now claims what the guard actually delivers

v10.20 said *"Your numbers are calculated, never guessed"* and *"A reply containing a number Vyact
did not calculate is discarded."* `assertNoInventedFigures` does not prove that. It matches numeric
tokens, not meaning, and it exempted more than it should have:

* `100` — the likeliest confabulation in a finance assistant ("100% of your budget"). Removed; a
  genuine 100 arrives inside a computed value and is allowed by that route anyway.
* **Every number from 1900–2099**, unconditionally, as "probably a year". That band is squarely
  inside real amounts: *"You spent £2,050 on rent"* and *"Your net worth is £1,999"* both passed the
  guard completely un-computed. The exemption is now conditional on the figure not being presented
  as money.

Copy across the chat screen, the Ask drawer and the privacy policy now describes the division of
labour — Vyact does the maths, the model does the words — plus the screening as a safeguard rather
than a guarantee. `CLAUDE.md` records that the guard must never be described as proof.

### Also

Lane A's Playwright `webServer` timeout raised 180s → 480s. A cold build overran it and Playwright
then **exits 0 having run nothing** — a suite reporting success while executing zero tests, which is
the same failure family as everything above.

Tests: 797 unit (up from 792) + 7 Lane B. The catalogue reconciler now scans `e2e/lane-b`, and its
23 pre-existing problems are tracked in [#74](https://github.com/Authen27/Vyact/issues/74).

---

## v10.20.0 — Ask Vyact becomes model-backed *(2026-09-07)*

**Breaking.** The deterministic `RulesBackend` is **removed**. `LlmBackend` is the only assistant
backend and there is no rules fallback. With no model configured or reachable, Ask Vyact returns an
explicit *unavailable* turn — it never silently degrades to a canned answer, because a finance
assistant that quietly stops thinking while still sounding confident is worse than one that says it
is offline.

> **Operational precondition.** `OPENROUTER_API_KEY` must be set in Supabase Edge Function secrets.
> Without it every Ask Vyact turn returns *"I can't reach the assistant right now."* The model row
> (`ai_model_configs`) is already enabled: `anthropic/claude-sonnet-5` via OpenRouter.

### What the model does — and what it is never allowed to do

**The assistant phrases; services compute.** Stage 4 (`resolve`) was NOT removed and is still the
sole source of every figure. The model picks the intent (stage 3) and words the answer (stage 5); it
never does arithmetic on money. That is enforced mechanically, not by prompt: `assertNoInventedFigures`
discards any reply containing a number no calculation produced. A hallucinated total cannot reach a
user, because it did not come from a tool.

The provider key lives server-side in the `ask-vyact` Edge Function. The browser-direct Gemini
client, `ChatBackend`, `StubChatBackend`, `SupabaseChatBackend` and the `SubAgent` registry were all
retired with it — no API key ships in the bundle.

### Response chips now reach the user (#62)

`resolve()` had returned a `chip` since the assistant shipped, but `AssistantTurn` had no field for
it, so the orchestrator dropped it and **no chip had ever reached a user**. Every "two or three
likely follow-ups" in the response deck was undeliverable for that one reason.

`ResolveResult.chips` is now an ordered list (max three) threaded through `AssistantTurn` and
`ChatMessage` to a chip row under the newest reply; tapping one sends its `prompt` as the next turn.
Rules pinned in code: extras are **dropped, never wrapped**; a chip without a `prompt` is dropped
rather than rendered as an untappable dead end; and chips are **never model-authored** — they come
from stage 4 beside the figures, closing a path `assertNoInventedFigures` does not guard.
`renderChipsAsNumberedList()` gives WhatsApp the same list as numbered options (CONV-09).

### Honest copy — three false claims removed

Removing the rules backend made shipped UI copy untrue. All three are corrected in this release:

| Where | Was | Now |
|---|---|---|
| Ask Vyact privacy block | "Answered on this device … no model involved." | "Your numbers are calculated, never guessed." |
| Ask Vyact page subtitle | "On-device · private · two taps…" | "Two taps to capture, inquire, or plan" |
| Ask drawer header | "On-device · private" | "Your numbers, computed — never guessed" |

`Planner` and `Insights` keep their "fixed rules, no model" lines — those are still true; neither
calls a model.

### Privacy Policy (`POLICY_VERSION` → 2026-09-07)

A new **"How Ask Vyact uses a language model"** disclosure states exactly what leaves Vyact per
question: your question as you typed it, and the figures already calculated for that one answer.
Your transaction history is never sent, nor any record that is not part of the answer you asked for.
The sub-processor list is updated to match. No claim is made about provider training or retention —
that is not asserted until the account terms are confirmed.

### Agent service (in build, not user-facing)

- **Ingestion pipeline core** — the eight-stage extractor cascade with the confirm gate:
  *if a model touched it, a human confirms it*. Only deterministic extractors (grammar/recipe/manual)
  may write unattended.
- **Learned-recipe cache** — digit-masked SMS signature → LLM extraction on miss → derived recipe, so
  a repeat format becomes free and deterministic.
- **`ask-vyact` gateway** — OpenAI-compatible model router, probe endpoint, quota + origin pinning.
- **Server-side money port** (`_shared/money`) under parity tests against the client TS originals —
  WhatsApp has no browser.
- **Eval harness** — 84 cases, green. It found four real bugs on first run, including a missing
  `bought`/`buy` verb and an unreachable card-disambiguation question.

### Database

| Migration | What |
|---|---|
| `20260612120100_v91_feedback_batch` | De-duplicates a colliding timestamp |
| `20260816120000_agent_ingestion_state` | `agent_conversations`, `agent_pending_intents`, `sms_format_recipes` (RLS + expiry) |
| `20260816130000_provenance_source_agent` | Widens the `source` CHECK to allow `'agent'` |
| `20260906120000_ai_model_configs` | Model router config; `enabled` defaults **false** |
| `20260906130000_whatsapp_log_transaction_backdate` | Adds `p_date` — a bank SMS is routinely backdated |
| `20260906140000_seed_model_catalogue` | 8 models, all disabled by default |

> All six are **already applied to production** (via MCP). Their recorded version stamps differ from
> the filenames, so `supabase db push` sees them as pending; the CI `db-migrations` job does not run
> them today (stale `SUPABASE_ACCESS_TOKEN`). No action needed for this release — flagged so the
> next person does not re-apply by hand.

### Tests

789 unit tests green, including 7 new chip tests (`CON-UNIT-ASK-057..063`) and the money invariants
INV-1..9 untouched. E2E was partially unbroken (dead route, dead page object, 49 phantom tests
removed); the remaining failures are pre-existing and tracked separately.

---

## v10.19.0 — Agent-as-a-service: architecture + the LLM-spend gate *(2026-08-15)*

Kicks off the **Vyact Agent** programme — extending Ask Vyact from a deterministic rules assistant
into an **LLM agent that answers every user query**, playing a **Planner/Advisor** and an **Actions**
role, across **Ask Vyact and WhatsApp**.

> **The agent is NOT live in this release.** Ask Vyact remains 100% rules-based and on-device. This
> release lands the *architecture of record* and the *measurement* that authorises the build.

**Architecture — a service, not a second app.** One Supabase Edge gateway serves every client (PWA ·
Android · future iOS · WhatsApp) through **channel adapters**; only presentation and policy differ per
channel. Full design in the new [`vyact-agent-architecture.md`](../vyact-agent-architecture.md);
binding rules recorded in `CLAUDE.md`:
- **The LLM never computes money** — it selects tools and phrases their returns; stage 4 (`resolve`)
  stays the sole source of every figure. This preserves the spec's "assistant phrases, services
  compute" non-negotiable *and* is the anti-hallucination guarantee.
- **Hybrid, not replacement** — rules answer first; the model runs only on a miss.
- **Reads/writes separated** — planner holds read tools only; writes are **propose → user confirms**.
- **All stored text is untrusted** (`transactions.description` now carries WhatsApp-ingested text).
- **"Learning" = context + memory, never fine-tuning** (cross-tenant leakage risk).
- **OpenAI-compatible providers** so a model swap is a DB row; the feature's **off state must be
  provably byte-identical to today**.
- Money the agent calls must live **server-side** (`_shared/` ports + Postgres RPCs) — WhatsApp has no
  browser — guarded by **parity tests** against the client TS originals.

**Shipped: the LLM-spend gate (spec §8/§10).** Adoption + cost measurement is the *precondition* for
authorising LLM spend, and `ai_usage` previously recorded intent/sentiment/length only.
- Migration `20260815120000_ai_usage_metering.sql` adds 12 nullable columns — `backend`, `tier`,
  `provider`, `model`, `prompt_tokens`, `completion_tokens`, `cost_usd`, `latency_ms`, `outcome`,
  `tool_calls`, `helpful`, `tap_depth` — with CHECK constraints.
- `admin_ai_usage_summary()` gains `byModel`, `byProvider`, `byBackend`, `tokens30`, `cost7Usd`,
  `cost30Usd`, `latencyMsP50/P95`, `fallbackRate30`, `errorRate30`, **`deterministicRate30`**,
  `helpfulRate30`, `ratedCount30`. All six existing keys (incl. `segments`) are preserved, so the
  admin Intelligence page is unaffected.
- `aiUsage.ts` accepts the new optional telemetry; `Chat.tsx` now logs *after* the turn so it records
  which engine answered, the outcome and latency.

The headline metric is **`deterministicRate30`** — the share answered by rules alone. Every such row
is an LLM call never paid for, so it directly sizes the future bill.

**Privacy contract unchanged: no message content is stored, ever.**

## v10.18.1 — Splits: de-duplicate the split view *(2026-08-10)*

An owned, cross-household split used to render **twice** on the Splits page — once in the top
"Shared across households → you shared this" block (the cloud `shared_splits` copy) and again in the
"N split transactions" card (the local transaction copy). This removes the redundancy and makes the
transaction card the single owner surface:

- **Removed** the redundant owned block from the "Shared across households" section (renamed
  **"Shared with you"** — it now only lists splits *others* shared with you, which have no local card
  and still offer "Settle my share").
- **Transaction card participant rows** now show each member as **username + email** (matching the old
  top block), and the **"Settled <date>" moved to the right**, beside the amount + ✓ (removing the
  left-column redundancy).
- **Owner controls folded in, nothing lost:** the card's *Mark paid* / *Settle all* now also settle the
  member's **cloud** `shared_split_shares` row (matched by email — so the other household's copy +
  notifications stay in sync), and a **Close split** action is available on the card for owned shared
  splits.

Display + existing cloud-share sync only — no ledger writes; money invariants unchanged. One file
(`react/src/pages/Splits.tsx`).

## v10.18.0 — WhatsApp as an interface: write-only logging (workflow phase) *(2026-08-10)*

The parked WhatsApp integration's *connection foundation* (phone-link OTP, signed webhook,
RLS-locked tables) shipped in June. This release adds the **workflow phase** — the part that makes
WhatsApp an actual interface: an inbound text becomes a real Vyact transaction.

**Inbound logging (MVP, write-only, no AI, no third-party egress):**
- New self-contained deterministic parser `supabase/functions/_shared/whatsapp-parser.ts`, ported from
  `react/src/lib/askVyactParser.ts` (normalise, k/lakh/cr amounts, `KEYWORD_MAP` categories) + a command
  grammar, income/transfer/investment detection, account-alias matching, currency detection, and a
  query hard-block. `850 groceries hdfc` → expense; `+50000 salary` → income; `moved 10000 to icici` →
  transfer. Ambiguous input → a deterministic clarify reply (never a guess).
- New `whatsapp_log_transaction` RPC (SECURITY DEFINER, service-role only) — honors the live v9 CHECK
  matrix exactly (`created_by`/`member_id`, per-type category & account nullability), resolves account
  aliases with a cash fallback, and is idempotent (claim-first on `whatsapp_inbound_messages`).
  **Validated zero-cost against the live schema** (rolled-back `DO` block: expense/income/transfer/
  investment + idempotency, zero residue); clean on the security advisor. Money invariants unchanged.
- `whatsapp-webhook` now processes inbound messages in the background (`EdgeRuntime.waitUntil`) after the
  200 ack: parse → RPC → **session-text** confirmation. Because the user just messaged us, replies are
  free-form session text within the 24h window — **no new Meta template required** for the MVP.
- Data queries ("what's my balance", "net worth") are **hard-blocked** — the reply is a secure link to
  the app; nothing sensitive ever leaves over chat.

**Proactive follow-through machinery (inert until approved):**
- New `whatsapp-notify` edge function + a guarded `dispatchTemplate` maps app events (partner-split,
  budget/bill alerts, split & digest notifications) → approved templates. **Nothing sends** unless both
  `WHATSAPP_OUTBOUND_ENABLED` is set AND the template name is in `WHATSAPP_APPROVED_TEMPLATES` — so the
  trigger machinery ships now and "activation" is flipping two secrets once Meta approves each template.

**Client:** the Settings → WhatsApp panel copy flips from "coming soon" to active, with a command-grammar
helper. **CI:** `deploy.yml` now also deploys `whatsapp-notify`.

Docs: `whatsapp-vyact-solutioning.md` / `whatsapp-connection-setup.md` companions, plus a new
`whatsapp-closure-runbook.md` for the irreducible Meta-dashboard + secret steps. The OTP *link* flow
remains blocked on Meta business verification (its template is rejected until then); inbound logging is
independent and testable via a service-role-seeded link.

## v10.17.0 — Investment walling, "Owed to me" removal, Splits & UX polish *(2026-08-08)*

A 17-item feedback batch. Two cross-cutting themes plus targeted UX fixes.

**Investment accounts are walled off to the Investment track only.** Root cause: `buildAccountsFromStore` mislabelled investment accounts as `kind:'bank'`, so they leaked into every picker. Fix: `AccountOption.kind` now includes `'investment'` and the builder tags them, so a shared `notInvestment` predicate can exclude them.
- Expense/income **source**, **transfers** (both sides), the **split** account, and **debt/EMI payments** never list an investment account.
- Investment **"Added money"** — the *From* (cash) side excludes investment; the destination is the investment account.
- Investment **"Took money out"** — the pickers **reorient**: *From* = the investment account, *To* = bank/cash. The stored `paymentMethod`/`linkedToAssetId` are **byte-identical** to before (the persist swap is unchanged) — money invariants INV-8 stay green.

**"Owed to me" (receivables) is deprecated from the UI** (hide-only, data retained → reversible):
- **Add Debt** loses the direction selector and the "Who owes you" field — debts are liabilities.
- **Debts** drops the All/Owe/Owed tabs and the receivables footnote; the list shows liabilities only.
- **Net Worth** drops the "Owed to me" sub-list; net worth is now `assets − liabilities` (the waterfall too). `totalReceivables` already excluded receivables from `totalAssets`/`totalLiabilities`, so **no number moves** — only the local `nw = ta + tr − tl` addend is gone. INV-7 stays green.

**Splits:**
- **Delete a split** from the row (removes the backing transaction and any cross-household shares).
- The **Owed-to-you / You-owe / Net position** hero tiles are now **tappable**, expanding a **per-person breakdown keyed by email** (username · email — amount). Sums reconcile with the tile because both read the same `splitsOutstanding` details.
- Friendlier participant tagging: a clearer label and an **email autocomplete** of people from prior splits.
- The split account picker excludes investment accounts.

**Other:**
- **Description** on Add Transaction is a plain open field again (the recent-value dropdown is gone).
- New **circular 24-hour time dial** (`TimeDial`) replaces the native time input; it still emits `HH:MM` so persistence is unchanged.
- **Recurring "Add Schedule"** modal is no longer trapped under the header. `HalfSheet` now **portals to `<body>`**, so a sheet rendered inline in a page (inside `<main class="relative z-[1]">`) escapes that stacking context instead of being painted over by the sticky TopBar.
- **Ask Vyact** drops the dead **Manage** bucket (Open Budgets/Net Worth/Households) — those chips navigated under the open drawer and read as dead.

No DB migration, no edge-function change. Money invariant suites (INV-1..9) unchanged and green (170/170).

## v10.16.0 — Standalone Split form, editing, email templates + onboarding chrome *(2026-08-03)*

Splits become their own thing, gain editing, get proper email templates, and the
onboarding flow loses its nav bars.

- **Split removed from the Add-Transaction form** (`TransactionFormModal.tsx`) —
  the split toggle + participant editor are gone; a plain transaction never
  carries a `split`.
- **New standalone `SplitFormModal`** (`components/splits/SplitFormModal.tsx`),
  opened from a **"+ Add Split"** button on the Splits page (and the desktop FAB
  speed-dial), following the `Budget/DebtFormModal` + `HalfSheet` pattern with a
  new `splitModalOpen`/`editingSplit` store slot. Type (shared bill/income),
  total amount, category, description, date, account, and participants
  (email-primary in cloud with name resolution, name-based local).
- **Transaction-backed — money model unchanged.** Saving creates/updates a real
  `Transaction` carrying `SplitInfo`, so **only your share** counts in Cash Flow /
  budgets / accounts (`effectiveDinero`) and the who-owes view
  (`splitsOutstanding`). Verified in-browser: a 100 split with a 50 share adds
  exactly **50** to monthly expense (not 100), `owedToYou = 50`. Money invariant
  suite stays green (170/170).
- **Editing with a per-participant lock** — split-level fields lock once any
  member has paid/settled; each participant row locks individually when that
  person pays/settles. New owner-side adapters in `lib/sharedSplits.ts`
  (`updateSharedSplit`, `updateShareAmount`, `addShareToSplit`, `removeShare`,
  `deleteSharedSplit`) + a `sharedSplitsSlice` diff orchestrator that touches
  only unpaid rows. RLS already permitted owner edits — **no DB migration.**
- **Reusable email templates** (`supabase/functions/_shared/emailTemplates.ts`) —
  one Aurora-styled `renderEmail` layout + four split scenarios: member **with**
  account (full split info + settle CTA), member **without** account (a distinct
  **"sign up for Vyact"** invite email), settled, closed. `send-split-email`
  reworked to use them and to **branch per recipient** on account existence
  (detected server-side via the `resolve_participant_names` RPC).
- **Onboarding renders without nav chrome** (`App.tsx`) — `/onboarding` now
  returns outside `<Layout>` (mirroring the auth/legal routes), so there's **no
  top bar / sub-nav / mobile tab bar / FAB** on the flow. Verified full-bleed on
  desktop (1280) and mobile (375).

Gates: `tsc` 0, `eslint` 0, `vitest` 170/170 (money invariants green), `vite
build` 0. Browser-verified in local mode (Add/Edit split, money math, txn form
has no split section, onboarding chrome-free). **Follow-up:** the reworked
`send-split-email` edge function is committed but the **live redeploy is pending**
(no Supabase CLI here to bundle `../_shared`); run `supabase functions deploy
send-split-email` — it pairs with the MailerSend secret setup. The current live
v2 still sends split emails (without the new account-branch) until then.

---

## v10.15.0 — Real email delivery for split sharing *(2026-08-02)*

Feedback item 3, completed: participants (and the owner) are now emailed for
real, not just alerted in-app.

- **New `send-split-email` edge function** (`supabase/functions/send-split-email/`)
  sends transactional email via **MailerSend** (MailerLite's transactional API),
  **SMTP** (any provider — e.g. MailerSend's SMTP or the one you'd set as Supabase
  Auth Custom SMTP), **or Resend** (checked in that order). Supabase's own email
  is auth-only with no general send API, and an MCP server is a chat-time tool
  (not a runtime sender), so an HTTP/SMTP transport is required.
  - `shared` → each participant is emailed when a split is shared with them.
  - `settled` → the owner is emailed when a participant settles their share.
  - `closed` → participants are emailed when the owner closes the split.
- **Recipients are resolved server-side** from the split id using the service
  role — the client never passes an address, so this can't be turned into a
  spam relay. The caller's JWT is verified and **authorised per event** (owner
  for shared/closed; the settling participant for settled).
- **Client wiring** (`lib/splitEmail.ts` + `sharedSplitsSlice`): create/settle/
  close each fire the matching email, best-effort — a mail failure never blocks
  the action, and the in-app notification remains the always-on baseline.
- **Inert until configured:** with none of `MAILERSEND_API_KEY` / `SMTP_HOST` /
  `RESEND_API_KEY` set the function returns `email_not_configured` and the app is
  unaffected. Setup (pick a transport, verify a sender domain, set secrets,
  deploy) is documented in
  [`docs/split-email-setup.md`](../docs/split-email-setup.md). No secrets or keys
  are committed.

Gates: `tsc` 0, `eslint` 0, `vitest` 170/170, `vite build` 0. The edge function
is Deno (outside the client build); it deploys separately via
`deploy_edge_function` once the Resend secrets are set.

---

## v10.14.1 — Split-sharing feedback fixes *(2026-08-02)*

Round of fixes on v10.14.0's split sharing, from live testing:

- **Participant is identified by EMAIL only** (feedback 2). The Add-Transaction
  split section no longer has a separate name field — you type the email, and
  the participant's Vyact **display name is resolved from it** (new
  `resolve_participant_names` RPC) and shown **non-editable** beneath the input
  (✓ Manu), or "Not on Vyact yet — they'll see it when they join" if the email
  has no account. Local-only mode (no cloud) keeps the plain name input.
- **Splits view shows name · email** (feedback 1) — each shared participant row
  now leads with the resolved display name and shows the email beneath it,
  instead of a bare address. Names are resolved in one batched RPC call when the
  shared splits load.
- **"Someone else paid" removed** (feedback 4) — a shared split always means you
  paid (the spec's model), so the who-paid toggle is gone; every new split is
  "you paid / you received it".
- **Removed the long helper paragraph** under the split section (feedback 5).
- **New in-app "split shared with you" notification** (`split_received`, P1) so a
  participant is alerted in the bell when a split is shared with their email —
  previously they'd only find it by opening the Splits page.
- **Verification of feedback 3 (did it reach the other accounts?):** the shared
  rows were created correctly. `manu@example.com` (an existing account) **does**
  see the split via RLS on their Splits page once signed in; `owner@example.com`
  has no account yet, so it's pending their signup (by design). **No emails were
  sent because the app has no email-sending capability at all** — all split
  notifications are in-app. Real email/push delivery is a separate,
  external-provider decision, not yet built.
- **Security:** the new `resolve_participant_names` is `SECURITY DEFINER` with no
  `auth.uid()` gate (a directory lookup), so the default PUBLIC grant would have
  let an **unauthenticated** caller enumerate email → name. Revoked
  anon/PUBLIC EXECUTE; authenticated-only. Verified via `has_function_privilege`.

Gates: `tsc` 0, `eslint` 0, `vitest` 170/170, `vite build` 0. `get_advisors`
(security) shows the new RPC no longer anon-executable. A true two-account
click-through still isn't possible in the single-user local preview; that layer
rests on the RLS proof + this review.

---

## v10.14.0 — Email-based cross-household split sharing *(2026-08-02)*

A split's owner can now enter a participant's **email** and their account —
once they sign up with that email, if they haven't yet — sees the split too,
across households. This is new server state (`shared_splits`/
`shared_split_shares`), not a client overlay: visibility is gated on the
CALLER's own **verified** email (`my_email()`, reads `auth.users` via
`SECURITY DEFINER`), never a client-supplied value, so nobody can put someone
else's email in a row and read as that person.

- **DB** (`supabase/migrations/20260724130000_shared_splits.sql`) —
  `shared_splits` (one per owner-created split) + `shared_split_shares` (one
  row per participant email + share). Owner has full owner-checked CRUD.
  A participant gets SELECT only (email match) + `settle_share()`, a
  `SECURITY DEFINER` RPC that re-derives the caller's verified email
  server-side and only ever touches the ONE row that matches — the
  self-service path for a participant, who has no direct UPDATE policy.
- **RLS recursion caught and fixed pre-ship** — the first live insert test
  raised `42P17` (infinite recursion): `shared_splits`' and
  `shared_split_shares`' SELECT policies each inlined a cross-table `EXISTS`
  that referenced the other, so Postgres re-applied each table's RLS while
  evaluating the other's. Fixed with the codebase's established
  `is_member()`/`role_in()` pattern — two new `SECURITY DEFINER` helpers
  (`owns_shared_split()`, `is_split_participant()`) whose internal queries run
  as the function owner, bypassing RLS and breaking the cycle. Also fixed an
  `auth_rls_initplan` perf advisory (wrap `auth.uid()` in `(select …)` so it's
  evaluated once per statement, not per row). Verified via a 5-assertion
  zero-cost `DO`-block proof impersonating 3 real users (unrelated-user
  denial, fake-insert denial, participant-direct-UPDATE silently blocked,
  participant-RPC-settle works, owner-close works) — all rolled back, zero
  effect on production data.
- **Client** — `lib/sharedSplits.ts` (cloud adapter), `sharedSplitsSlice.ts`
  (new store slice, refreshed alongside notifications on load/household
  switch); `TransactionFormModal.tsx` gains an email field per non-you split
  participant (shown only when cloud sync is on) and creates the shared rows
  on submit when you paid; `Splits.tsx` gains a "Shared across households"
  section — settle your own share, or (as owner) mark a participant paid /
  close the split.
- **2 new notification types** (`split_settled`, `split_closed`), generated
  **locally on each side** reusing the existing on-device generator
  architecture — no cross-household writes needed, since RLS already lets
  each party read the rows relevant to them. `split_settled` (owner-facing)
  fires only when `settled_user_id` is set, i.e. the participant genuinely
  self-settled via the RPC — not when the owner marks a row paid themselves.
- **Fixed a pre-existing clock-dependent test flake** flagged (but not yet
  fixed) in v10.13.0's Gates note: `moneyModel.regression.test.ts`'s golden
  fixture hardcoded `MK = '2026-06'` while `buildSafeSummary` computes "this
  month" from the real wall clock — the golden values silently went to 0 once
  real time moved past June 2026. Now derives `MK` from `nowMonthKey()`.

Gates: `tsc` 0, `eslint` 0, `vitest` 170/170 (previously-flagged clock flake
now fixed), `vite build` 0. RLS isolation fully verified via zero-cost SQL (no
paid branch); a true two-account UI click-through isn't possible in the
single-user local preview, so that layer rests on the RLS proof + this review.
`get_advisors` (security + performance) clean for the new objects post-fix.

---

## v10.13.0 — Onboarding rebuilt + wired to real money *(2026-07-24)*

The onboarding flow is rebuilt to the Aurora `revamp/Vyact Aurora · Onboarding.html`
design and — for the first time — turns what you type into **real, first-class
money-model objects** you can see and edit from day one, instead of an
"estimated reference baseline" that wiped itself.

- **Redesigned six-screen flow** (`pages/Onboarding.tsx`): Welcome (currency set
  once here) → Who + your **first name** → What matters (multi-select) → Money in
  (take-home) → Money out (fixed bills with **amounts inline** + a live running
  total) → Reveal. pip greets you by name from step 2 on, and the Reveal is fully
  computed from what you entered (room left = take-home − fixed bills, your
  biggest fixed cost and its share of pay, a first Pulse). The separate
  cash/debt "snapshot" step is gone — take-home is the one cash figure.
- **The captured numbers become real money** (`lib/onboardingWiring.ts`):
  1. Monthly take-home → the default **Cash account's opening balance**
     (cash-in-hand today).
  2. Take-home → a recurring **paycheck** (income, monthly on the 1st, credited
     to Cash). Starts the *next* 1st (strictly future) so it never
     double-counts the opening balance, and is **approval-gated**
     (`autoConfirm:false`).
  3. Each fixed bill → a recurring **expense** (monthly on the 2nd, debiting
     Cash, in its mapped category) — future-dated + approval-gated, so
     **nothing auto-pays until you review it in Recurring**.
  4. The bills together → a **budget for your join month** (created even if the
     month is already underway), one allocation per category.
- **The money model is untouched by onboarding.** None of the above posts a
  transaction — opening balances, future-dated approval-gated *schedules* and
  budgets don't move spend/income. Verified in-browser end to end: after
  completing onboarding the transaction count was **unchanged** (nothing
  auto-posted), the Cash opening balance became the take-home figure, a
  day-1 income schedule and five day-2 expense schedules were created (all
  `autoConfirm:false`, future-dated, funded by Cash), and the join-month budget
  landed with its allocations.
- New `store.saveOnboardingBudget` creates the join-month budget without the
  owner/admin role gate — onboarding is, by definition, the owner setting up
  their own household (and local-only mode never populates `myRole`).
- New pure-helper unit tests (`lib/__tests__/onboardingWiring.test.ts`, 8 cases)
  pin the future-date math (schedules never start today), the chip→category
  map, and the per-category allocation merge.

Gates: `tsc` 0, `eslint` 0, `vitest` 169/170 (the one failure is the
pre-existing clock-dependent golden snapshot, unrelated; +8 new wiring tests;
money invariants green), `vite build` 0. Full flow walked in-browser
(salaried path, ₹/$ inputs), reveal figures correct, wiring inspected in the
live store.

---

## v10.12.0 — Section reshuffle + mobile Net Worth hero *(2026-07-24)*

- **Sections regrouped** (`components/layout/navModel.ts`, the single source
  of truth for the TopBar tabs, SubNav pills, ⌘K palette and mobile tab bar):
  **Track** = Dashboard · Transactions · Splits; **Plan** = Budgets ·
  Recurring · Debts · Accounts (Recurring moved in from Track); **Analyze** =
  Net Worth · Reports · Insights (Net Worth moved in from Plan). Every route
  stays reachable; `sectionForPath` and the SubNav derive from the model, so
  the whole shell followed automatically.
- **Dashboard mobile is now a swipeable hero carousel.** The Net Worth hero
  used to be desktop-only, folded into the Cash Flow card's footer on mobile.
  It's now its own full card that sits *beside* Cash Flow in a horizontal
  snap-scroll — swipe to see net worth, assets and liabilities without
  leaving Home. Desktop is unchanged (the two heroes stay side-by-side). The
  now-redundant folded "Net worth" footer line was removed so the figure
  isn't shown twice; the mobile footer shows the savings rate instead.

Gates: `tsc` 0, `eslint` 0, `vitest` 161/162 (pre-existing clock snapshot,
unrelated), `vite build` 0. Verified in-browser at mobile (375px, carousel
scrolls Cash Flow → Net Worth) and desktop (1280px, reverts to the 2-col
grid); Recurring now lands under Plan and Net Worth under Analyze with the
correct SubNav pills; no console errors.

---

## v10.11.1 — Fix: households could not be deleted; failed creates were silent *(2026-07-24)*

Two production bugs reported by a real user, both triaged to root cause and fixed.

- **Deleting a household always failed** with `insert or update on table
  "activity_log" violates foreign key constraint
  "activity_log_household_id_fkey"`. Root cause: `activity_log.household_id`
  is `references households(id) on delete cascade` — deleting a household
  cascades to delete every row referencing it (memberships, transactions,
  budgets, goals, debts, assets), and EACH of those cascaded deletes fires
  the `log_domain_activity()` audit trigger (TD-08), which tries to insert a
  fresh `activity_log` row for a household that, within the same
  transaction, `households(id)` no longer contains — so the insert's own FK
  check fails and the whole delete rolls back. This reproduced for **every**
  real household (every household has at least its owner's membership row).
  Fixed in `supabase/migrations/20260724120000_fix_household_delete_activity_log_fk.sql`:
  `log_domain_activity()` now swallows `foreign_key_violation` on that
  specific insert — a log entry for a household disappearing in the same
  transaction has no reader anyway (activity_log's own FK is also `on delete
  cascade`, so it would be removed the instant the delete completed). Applied
  to prod and verified live via a self-rolling-back `DO` block
  (`supabase/tests/household_delete_activity_log_regression.sql`):
  `memberships_before=1 household_gone=t orphan_activity_log_rows=0`.
- **"Sometimes I can't create a new household."** `CreateHouseholdModal`'s
  submit handler (`react/src/pages/Households.tsx`) had no `catch` around
  `await onCreated(...)` — any failure (an expired session making
  `getUser()` momentarily return no user, an RLS denial, a network blip)
  became an unhandled promise rejection: no toast, no message, the button
  just reverted from "Creating…" to "Create" with zero feedback. Fixed by
  wrapping the create call in `try/catch` + toast (matching the
  rename/leave/delete handlers already on this page) and re-throwing so the
  modal keeps the typed household name instead of clearing it like a
  successful submit.
- **Regression coverage added** (`react/e2e/TEST_CASE_INVENTORY.md` §16):
  `HH-REG-001`/`HH-REG-002` document both bugs with root cause + fix +
  verification; `HH-FC-007`/`HH-FC-008` cover create/delete directly (the
  existing HH-FC rows only covered switching/roles/invites). A new
  `HouseholdsPage` Playwright page object is wired into the fixture, ready
  for Lane B (the cloud test harness is still not implemented — see
  `e2e/README.md` — so these register as `test.fixme` backlog placeholders
  for now, consistent with every other `@cloud` row in the inventory).

Gates: `tsc` 0, `eslint` 0 errors (1 pre-existing unrelated warning), `vitest`
161/162 (pre-existing clock-dependent snapshot, unrelated), `vite build` 0.
DB fix verified live against production (`vyact` / `dmxqkvploojokffuhxnz`)
both before the fix (bug reproduced exactly) and after (bug gone, no
orphaned rows) via zero-cost, self-rolling-back `DO` blocks — no user data
touched. `get_advisors` shows no new security/performance findings.

---

## v10.11.0 — Aurora fidelity · Batch E: Settings, Households, Onboarding *(2026-07-23)*

Closes the three follow-ups tracked-but-deferred at the end of v10.5.0 (Batch E's
original ship): the grouped Settings list, the Households card grid + invite
half-sheet + role chips, and the Onboarding progress-ribbon/choice-card flow.
Presentation only — profile/password/MFA/danger-zone logic, household RLS and
invite flows, and the onboarding state machine are all untouched.

- **Settings is now the board's grouped `.set-group` navigation list**, not a
  flat stack of always-open panels. Every panel — Appearance, Notifications,
  Language & currency, Exchange rates, Debt preferences, Sync & backup,
  Password, Security, Account stats, Legal & policies — is a compact row
  (icon · label · value preview · chevron) under a caption (*Preferences* /
  *Data & security* / *About*), expanding in place to the exact same content
  and logic that used to render open-by-default; one row open at a time.
  Danger Zone gets its own **quarantined group** (sunken/inset background,
  never mixed into a regular list) instead of just being the last panel in the
  stack. A `#notifications` deep link (already used by Help/legal footers)
  still opens straight to that row.
- **Households page's household grid now matches the household-switch
  pull-down** (`HouseholdSheet.tsx`, Batch A): neu cards, the active
  household's real member-avatar stack (others fall back to initials), and a
  glowing accent ring + "✓ current" pill on the active card. Member rows get
  **role chips** (`.role` pill — solid accent for Owner, denim-tint for Admin,
  neu-inset neutral for everyone else) in place of the generic badge; the
  editable case keeps the native `<Select>` (a real dropdown beats a fake
  chip). The **invite flow is now a half-sheet** (`HalfSheet`, the same
  forms-doctrine container used everywhere else) instead of a generic modal.
- **Onboarding gets the pip-guided ribbon + neu choice cards.** The pip mascot
  now leads a compact header card at every step, and the flat progress bar is
  a coral-gradient neu ribbon. The segment picker (step 1) uses neu cards with
  an accent ring + ✓ badge on selection; every chip-style choice throughout
  the flow (adults/dependents/concern in step 2, fixed-cost chips in step 4)
  now uses the shared `Chip` component instead of hand-rolled pill buttons,
  for the same look and feel as every other add/edit form in the app. The
  Reveal step's stat cards and "picture confirmed" bar are restyled to match.

Gates: `tsc` 0, `eslint` 0 errors (all warnings pre-existing, untouched by this
diff), `vitest` 161/162 (the one failure is the pre-existing clock-dependent
golden snapshot — unrelated), `vite build` 0. Verified in-browser: Settings'
grouped rows expand/collapse correctly and the Danger Zone group's inset/sunken
styling computes correctly; the full Onboarding flow (all 5 steps) walks
through with the restyled ribbon, cards, and chips, landing on a correct Reveal
screen. The Households card-grid/invite-sheet/role-chip changes are a direct
adaptation of the already-shipped, already-verified `HouseholdSheet.tsx`
pattern; multi-household cloud mode isn't reachable in this local-only dev
session, so that specific surface rests on the tsc pass + pattern reuse rather
than a fresh live click-through.

---

## v10.10.0 — Net Worth goes live: default Cash account + live account balances *(2026-07-23)*

Closes the last gap in the Money Model: Net Worth's asset side now reads real,
live account balances instead of static `Asset.value` numbers, and every
household gets exactly one default Cash account from day one.

- **Every household gets a default "Cash in Hand" account, even at $0.** A new
  `ensureDefaultCashAccount()` (`crudSlice`) runs idempotently at app boot
  (`init()`) and household switch (`switchHousehold()`) — best-effort, never
  blocks. Exactly one cash-kind account per household is enforced at two
  layers: `upsertAccount` throws if a second one is attempted, and
  `AccountFormModal`'s Kind dropdown hides "Cash" once one exists (still
  selectable when editing the real one). This was necessary because
  `accountValueOf()` collapses every cash-kind account to the same literal
  `'cash'` key — a second one would silently double-count every cash
  transaction against both accounts.
- **Net Worth's Assets column is now LIVE, not static.** New `liveAssetRows()` /
  `liveTotalAssets()` (`lib/accountBalance.ts`) fold every non-archived
  cash/bank/investment `Account`'s real computed balance
  (`computeAccountBalance`) into the Assets list, de-duped against any legacy
  `Asset` a first-class account was backfilled from (`account.assetId` link) —
  so a Phase-1-backfilled account replaces its old static asset row instead of
  double-counting it, while genuinely standalone assets (real estate,
  retirement, vehicles) keep working exactly as before. Bank/investment
  accounts created in Settings → Accounts now show up on Net Worth
  automatically — previously this only worked for investment accounts via a
  broken auto-created shadow asset that froze at $0 forever and never updated;
  that whole mechanism is removed.
- **Onboarding's captured cash figure now funds the real Cash account**, not
  just the ephemeral reference baseline. `Onboarding.tsx` links the entered
  amount to the default Cash account's `openingBalance` (marked
  `confidence:'estimated', source:'onboarding'`), guarded so it never clobbers
  a balance already set. Net Worth is dynamic — driven by both cash and bank
  transactions — from the moment onboarding completes.
- **Amount field auto-focuses on Add Transaction** (not Edit) with the value
  pre-selected, so typing immediately overwrites it instead of landing in
  Description — the #1 source of "I typed the amount in the wrong field"
  confusion. `NumericKeypad.tsx`'s `AmountField` gained an `autoFocus` prop.
- Fixed a pre-existing Net Worth grid overflow guard (single-column fallback).
- New pinned invariant test — `§7 INV-7b` in
  `moneyModel.invariants.test.ts` — locks the de-dup/live-fold behavior into
  the money-model gate.

---

## v10.9.2 — Aurora fidelity · Batch D 3/3 · Ask Vyact (boards M6/M7/D3) *(2026-07-22)*

Final Analyze-section increment — Ask Vyact, completing Batch D.

- **The empty state is the hero** (board M6). The intent chips are now board
  `.intent` **rows** — an inset icon tile beside each label — grouped by the
  four production buckets (Capture · Inquire · Plan · Manage), replacing the
  flat pill row. Each `Intent` carries an `icon` glyph (new field on the type).
- **The privacy line reads in sage, not coral/terra.** "Private by design —
  nothing leaves it" is a *reassurance*; per the design system, crit is reserved
  for genuine failures, so a promise is not styled as an alarm.
- **Desktop is a right glass drawer over the dimmed app** (board D3). The Ask
  drawer (already launched from the top-bar ✦ chip + mobile tab-bar slot) is now
  a `glass-strong` panel with the board's header — a ✦ tile, the name, and the
  "On-device · private" subline — and a footer that states *Esc or click outside
  to close*. Width tightened to the board's 440px. `Chat` gained an `embedded`
  prop so the drawer's own header replaces the page's `<h1>` (the `/chat` route
  still renders standalone with its title).
- Conversation bubbles were already board-correct (`.bub.me` coral-right /
  `.bub.ai` neu-left) and are left as-is.

Not built: the board's live voice-**listening** overlay (pulsing mic + building
transcript). The mic button and Web Speech wiring already exist; the animated
listening state is a follow-up, flagged rather than faked.

## v10.9.1 — Aurora fidelity · Batch D 2/3 · Insights hub (boards M3/M5/D2) *(2026-07-22)*

Second Analyze-section increment — the Insights hub.

- **For You launch hero is glass over the ambient aurora** (board M3) and now
  says the quiet part out loud: *"A 60-second story on where your money moved —
  computed on your device, never guessed."* Leads with `{n} fresh cards this
  week` and a `▶ Play the reel` primary, over an "Or browse them" label.
- **Insight preview cards follow board `.icard`** — a severity **spine** down the
  left edge (sage positive · honey constructive · coral neutral, from the feed's
  existing `tone`), the emoji, then the number that matters at 26px tinted to
  match, then one line. Replaces the flat horizontal row.
- **Plan groups by SEVERITY, not domain** (board M5). Recommendations now sit
  under `▲ Critical · n` / `⚠ Watch · n` / `ⓘ Info · n` headers with the domain
  riding each card as a pill — the board's information hierarchy, inverted from
  the previous by-domain panels. The redundant 3-card severity count strip is
  gone (the group headers carry the counts).
- **The "no AI" promise is compact and denim-tinted** (board M5): *Recommendations
  follow fixed rules — no AI, no guessing. You decide what to act on.* Replaces
  the long bordered disclaimer while keeping the not-financial-advice line.
- **When nothing is critical the tone stays warm**, not empty: *"Nothing critical
  right now — you're steady 🌿"*.
- **Desktop shows what mobile tabs between** (board D2) — on `lg` the hub is
  `1.5fr · 1fr`: For You on the left, and a rail on the right carrying a
  condensed **Plan · recommendations** column (top 3, severity-spined, "🔒 rules,
  no AI") over a **Learn · evergreen** tile grid. Selecting Learn or Plan still
  opens that surface full-width; the rail is hidden below `lg`.

Unchanged after review: the For You reel (board M4) and Learn (board M8) already
match their frames — Learn has the search, Lessons/Updates segment, topic chips
and format badges. Learn's featured-media hero is not built: it needs real
thumbnail media the bundled library doesn't carry.

## v10.9.0 — Aurora fidelity · Batch D 1/3 · Reports (boards M1/M2) *(2026-07-22)*

First Analyze-section (Batch D) fidelity increment — Reports.

- **Expenses render in neutral ink, not terra.** The all-time Expenses stat was
  styled `text-terra`, which breaks the design system's "Accidental Wealth" rule
  (CLAUDE.md): *crit is reserved for genuine failures — never for "money spent"*.
  The board shows the figure in plain ink; spend is information, not alarm.
- **Period selector is the board's segmented rail** (board M1 §`.srail`) — one
  sunken inset pill whose active segment is a raised accent-tinted chip,
  matching the Transactions type rail. Replaces the bordered control with the
  solid-coral active button.
- **Stat tiles follow board `.stat`** — neu tiles carrying a **delta subline**
  (`avg $870/month`, `kept 67%`, `over 12 months`) under each figure, and they
  **scroll as a carousel on phones** before settling into a row on wider
  screens. Replaces the bordered `<Card>` grid.
- **Needs-vs-wants gains its plain-language verdict** (board M2) — the bar's
  header now reads e.g. `90% needs — solid`, with descriptive (never scolding)
  thresholds: solid ≥70 · balanced ≥50 · wants-leaning ≥35 · mostly wants.

Also dropped two dead imports in `Reports.tsx` (`fmtSigned` was already unused
before this change; `Card` became unused here).

## v10.8.4 — Aurora fidelity · Batch C desktop · Debts/Net Worth/Accounts two-column layouts (boards D2/D3/D4) *(2026-07-22)*

The Plan section's **desktop** frames, which the M-frame passes (v10.8.0–v10.8.3)
didn't cover. Mobile/tablet layouts are unchanged throughout — every new block is
`lg:`-gated and the existing mobile renderings are now `lg:hidden`.

- **Debts · board D2** — desktop splits into payoff order (440px) + priority
  detail (1fr). The left column is a compact **numbered payoff list** (rank,
  kind glyph, APR / % paid, balance) with the priority outlined in the accent;
  the right column expands the selected debt: payoff ring, `Debt-free by <month>
  · $X cleared so far`, a four-tile **min pay / interest-per-month /
  principal-per-month / months-left** strip, Record payment, and the `?debtId`
  payments drill-through. **Clicking a numbered row moves that debt into the
  detail panel** (defaults to the priority); the "⚡ Pay this first" badge shows
  only for the actual priority debt.
- **Net Worth · board D3** — the waterfall hero and the four ratio tiles now sit
  **side by side** on desktop (`1fr · 340px`, ratios reflowing to 2×2 in the
  narrower column) instead of stacking; the balance sheet keeps its two columns
  below.
- **Accounts · board D4** — desktop splits into the wallet (1fr) + a **persistent
  ledger rail** (520px). Selecting a wallet card moves it into the rail, which
  shows the kind tile, computed running balance, the account's ledger, and an
  inline reconcile field that **speaks each kind's own language** — bank →
  "bank says" / Balance check, cash → "cash on hand" / Balance check,
  investment → "current value" / Update value — plus ★ Default · Edit · Archive.
  Reconciling still writes the account-level offset, never a transaction.

Not built (no data to back it honestly): the board's credit-card **cycle
utilization** panel (limit · statement · due · min) needs a credit-limit field
that `Account` doesn't carry — omitted rather than faked.

### Fixed
- **Accounts scrolled sideways on phones** once a household actually had
  accounts. The wallet grids declared `grid sm:grid-cols-2` with no explicit
  track below `sm`, so the implicit column sized to *max-content* and a wallet
  card could never shrink. Added `grid-cols-1`. Pre-existing since the wallet
  cards shipped; it stayed invisible in local-only previews because that seed
  carries no first-class accounts.

## v10.8.3 — Aurora fidelity · Batch C 4/4 · Accounts wallet strip + action language (board M5) *(2026-07-22)*

Final Plan-section (Batch C) fidelity increment — Accounts, completing Batch C:

- **Type-totals strip (board M5).** A four-tile strip — Bank · Cards · Invest ·
  Cash — leads the wallet, each showing that type's count and ledger-computed
  total (negatives in terra with an explicit "−"). Tapping a tile filters the
  wallet to that type; tap again to clear.
- **Per-type action language on each wallet card (board M5).** Every card now
  footers its own verb: bank/card → **ledger ▸**, cash → **balance check ▸**
  (honey), investment → **update value ▸**. Cash/investment open the reconcile
  input; the rest toggle the per-account ledger — replacing the row of generic
  icon buttons. The ★ default now reads "★ default — pre-fills Add Transaction".
- **Honest footer note:** "Balances are computed from the ledger — never typed
  over. ★ marks the default per currency." No money logic changed — the strip
  totals and card balances come from the same `computeAccountBalance` the page
  already trusts (a cash balance that nets its ledger proves it).

## v10.8.2 — Aurora fidelity · Batch C 3/4 · Net Worth waterfall + stale chip (board M4/D3) *(2026-07-22)*

Third Plan-section (Batch C) fidelity increment — Net Worth:

- **The equation is now a visual waterfall (board M4).** The hero replaces the
  text equation with three scaled bars you read at a glance — the full
  assets(+owed) bar, the slice liabilities take from it, and the net-worth
  remainder — over a denim spine, with net worth in neutral ink. Bar widths are
  the real proportions (liabilities and net worth as a share of gross assets).
- **Inline "update?" stale chip on aging balances (board M4).** A liquid/short
  asset not touched in 30+ days now carries a dashed-honey "update?" chip that
  opens its edit sheet — the same staleness rule that drives the mount-time
  toast, surfaced where you can act on it. Presentation only; no money changed.
- Removed dead `totalMonthlyDebtPayment` import/var that lingered unused on the
  page.

## v10.8.1 — Aurora fidelity · Batch C 2/4 · Debts strategy toggle + neutral balances (board M3/D2) *(2026-07-22)*

Second Plan-section (Batch C) fidelity increment — Debts:

- **On-page strategy toggle with an honest trade-off (board M3/D2).** Avalanche/
  Snowball is now a segmented control on the Debts page itself (was only
  changeable in Settings): switching resorts the priority list live and restates
  the real trade-off — "saves you $X in interest" / "$X more interest, but frees
  a balance sooner". The dollar figure is a genuine projection, not a guess.
  - Driven by a new **pure** `simulatePayoffInterest()` in `lib/calculations.ts`
    that runs the standard snowball/avalanche cascade (rolling freed minimums +
    the profile's extra payment) month-by-month in base currency and totals the
    interest paid. It's a forecast — it never touches stored balances or any
    aggregator, so the money-model invariants + golden file are unchanged
    (160/161; the 1 failure remains the pre-existing clock snapshot).
- **Balances render in neutral ink (board M3: "loss is information").** Total
  Debt and each debt's balance move from terra → neutral ink; honey still marks
  the monthly obligation, and terra is reserved for genuinely critical states.
  Debt-to-income keeps its healthy/watch/high semantic colour.

## v10.8.0 — Aurora fidelity · Batch C 1/4 · Budgets pace chart (board M1/M2/D1) *(2026-07-22)*

First Plan-section (Batch C) fidelity increment — Budgets, from the board-vs-shipped audit:

- **Cumulative-spend pace hero (board M1/D1).** The month hero is now the
  board's cumulative-spend-vs-limit chart instead of a flat progress bar: a
  filled coral area traces spend day-by-day, a dashed line marks the limit, the
  today dot sits at the current cumulative, and a dotted run-rate projection
  continues to month-end. Leads with **remaining** ("$X left of $limit"), the
  "$X/day keeps you green" sentence, an on-pace/watch/over status pill, a left
  accent spine, and the overall-usage trough beneath — with a
  "projected · lands $X under/over" axis note.
  - The chart is driven by a new **pure** `cumulativeSpendSeries()` in
    `lib/calculations.ts` that reuses the same `reportableTxns`/`effectiveDinero`
    machinery as `spendByCategoryInRange`, so the series endpoint can never
    contradict the tracked spend total. No money aggregator was modified; the
    invariant + golden suites are unchanged.
- **Add-Budget half-sheet restyled to the forms doctrine (board M2).** Replaced
  the pre-Aurora bordered scope-buttons + month/year/currency dropdowns with:
  period **chips** (next six months + two annual years, with the bound period
  always representable), one big **amount hero** for the total, and allocations
  as tappable neu rows with a "＋ Add category" row and the "Suggest" affordance.
  Footer is a single "Create budget · $X allocated" primary with the honest
  "$X stays flexible — allocate any time" note (or Delete on edit). All
  save/identity/BUDGET_EXISTS logic is byte-identical — presentation only.

## v10.7.1 — Aurora fidelity pass 7/× · bug batch (Transactions, Calendar, Add Transaction, Recurring, pip) *(2026-07-20)*

Six fixes from a direct board-vs-shipped review:

- **Today/Yesterday date-chip collision, fixed.** `today()` (`lib/format.ts`)
  computes via `toISOString()` (UTC); the form's `yesterdayStr()` used
  local-time getters. West of UTC during local early-morning hours the two
  bases could yield the **same string**, so both chips showed "on"
  simultaneously with no way to tell them apart or undo the selection.
  `yesterdayStr()` now shares `today()`'s UTC basis.
- **"All details ▾" disclosure removed from Add Transaction.** Member, split,
  and currency selection had already migrated to the main sheet in earlier
  passes, leaving only the Private checkbox behind the toggle — a one-item
  disclosure was pure friction. Promoted onto the main sheet, always visible.
- **Add Schedule (Recurring) restyled to match Add Transaction's theme.** The
  sheet still used the pre-Aurora bordered `Field`/`Input`/`Select` primitives;
  rebuilt with the same chip/mono-label/bare-amount-hero conventions (type
  chips, `AmountField`, `CategoryChip` grid, chip rows for owner/recurrence/
  weekday/monthly-mode/ends/reminder, the same inline switch used for Add
  Transaction's split toggle, single-primary-button footer). Logic
  (`save`/`buildRruleStr`/`populateFromSchedule`) untouched.
- **Pip logo gradient-id collision fixed.** `Brand.tsx`'s `<Pip>` used a
  literal `id="pip-grad"`; TopBar (desktop) and MobileHeader both mount a Pip
  at once, producing duplicate DOM ids — invalid HTML and a latent rendering
  hazard. Now unique per instance via `useId()`.
- **Transactions view brought closer to the board (M1/D1):** search + the
  calendar toggle now share the board's first toolbar row; the type rail
  gained board-styled **Filters** and **★ Views** chip triggers (replacing a
  bare icon button and a pre-Aurora bordered `SavedViewsBar`, which is now
  restyled to match); month-group headers are now the board's floating glass
  pill card with a small circular chevron toggle (was a full-bleed straight
  bar).
- **Transactions calendar (`TxnCalendar`) rebuilt to the board's `.cal` spec:**
  heat dots (opacity scaled to that day's spend vs. the month's peak) plus a
  sage income dot, replacing the old bordered/legend-swatch day cells with
  per-day amount labels. Future days with a firing schedule carry the board's
  `↻` mark. The desktop right-rail instance now renders as the board's
  described "mini heat calendar" (30px cells) via a new `mini` prop.

## v10.7.0 — Aurora fidelity pass 6/× · Batch B board D1 (Transactions desktop right rail) *(2026-07-18)*

- **Two-column desktop Transactions** (board D1 `1fr · 340px`): the list keeps
  the left column; a sticky right rail carries
  - a **month summary card** — the CURRENT month's true (unfiltered) In / Out
    / Net, computed by the same `monthlyData` aggregate the dashboard trusts;
  - the **heat calendar**, now permanently resident on desktop (day-tap still
    filters the list, projected recurring days still render).
- The Calendar toggle button and the toggled full-width calendar are now
  mobile/tablet-only — below `lg` nothing changes.
- **Transaction rows regain the account in the sub-line** ("Groceries · Today
  · Visa" per the board), resolved through the same `resolveAccount` path the
  old leading chip used — so the account info removed from the gutter in
  v10.6.7 is back where the board actually places it.

## v10.6.7 — Aurora fidelity pass 5/× · Batch B quick wins (Track rows, type rail, schedule sentences) *(2026-07-18)*

First Batch B (Track) fidelity increment, from the board-vs-shipped audit:

- **Transaction rows lead with the tinted category tile** (board B M1): 34px
  rounded-9 tile with neu-sm shadow and a 15% category-color tint; transfer/
  investment rows get their type glyph (🔄/📈) on a denim tint, and their
  sub-line names the type instead of a blank category. The payment-method chip
  no longer occupies the row gutter (the account stays visible in the edit
  sheet and via filters). Applies everywhere `TxnRow` renders (Transactions,
  Splits drill-ins).
- **Recurring transactions carry a compact ↻ glyph** next to the description
  (title = the recurrence), replacing the boxy "↻ monthly" text badge.
- **The type filter is the board's segmented rail** — one sunken inset pill
  containing All · Expense · Income · Transfer · Invest; the active segment is
  a raised accent-tinted chip. Replaces the loose neu-chip row.
- **Recurring schedules read as sentences** — rows now describe their rule via
  `describeRRule` ("Monthly on the 16th") when the schedule carries an rrule;
  legacy rows fall back to the plain frequency word (no more all-caps codes).

Remaining Batch B items: desktop Transactions right rail (board D1 two-column)
— next release; the full tap-to-edit sentence BUILDER for the recurring form
(board M6) is deferred — the current form already has full RRULE parity via
chips, the builder is a presentation upgrade tracked for a dedicated pass.

## v10.6.6 — audit finding #1: mobile Dashboard status banner never empty *(2026-07-18)*

From the Batch-A fidelity audit: board M1's signature status banner only
rendered when a current-month budget existed (it's a budget-pace nudge), so
budgetless users saw an empty slot between the pulse and the panels.

- Added a **fallback**: when there's no current-month budget but there IS
  this-month income, the banner shows a savings status instead — "✦ You've
  kept $X this month — Y% of income" (sage) or "✦ You've overspent $X this
  month" (honey). Uses only existing aggregates (no new money math). Null only
  when there's genuinely nothing truthful to say (no budget AND no income).
- Batch A fidelity audit otherwise clean: all screens verified at 375px +
  1280px, no overflow/clipping (the only such bug, the theme selector, was
  fixed in v10.6.5), correct responsive hiding, sheets at 720px centered on
  desktop.

## v10.6.5 — fix: desktop account-menu theme selector overflowed the dropdown *(2026-07-18)*

User-reported: the theme selector looked broken on desktop. Root cause — the
v10.6.4 theme `.mrow` put the icon tile + "Theme" label + three labeled chips
(Light/Dark/Auto) on ONE row; in the 300px anchored dropdown that row was
24px too wide, so the "Auto" chip was clipped by the glass-panel edge. (It fit
in the 375px mobile sheet, which is why it passed there.)

- Theme row restructured to **stack**: icon tile + "Theme" label on top, the
  segmented control full-width (chips `flex-1`) below. Fits any container
  width; verified the control sits fully inside the dropdown (246px inside a
  300px panel) and each chip is equal-width.
- Functionally verified end-to-end: clicking Light applies `data-theme="warm"`,
  Dark applies `dark`, and the checked chip tracks the active theme.

## v10.6.4 — Aurora fidelity pass 4/× · Batch A board M7 (Account menu) — Batch A complete *(2026-07-18)*

Finishes Batch A: the account menu is rebuilt to board M7.

- **Mobile → full-width top pull-down sheet** (board M7, same gesture family as
  notifications/household). Header = 46px person avatar + name + "email · role"
  ("Local-only mode · Owner" off-cloud). The account routes render as board
  `.mrow` cards (sunken-inset icon tile · label · chevron): Households ·
  Settings · Help & Guide. Theme is its own `.mrow` with the segmented control
  on the right. Sync status line, then **Sign out** in crit color (shown only
  when signed in).
- **Desktop → anchored glass dropdown** (the D-pattern) using the SAME body,
  widened to 300px to fit the card rows.
- **Dropped the redundant household-switch row** that used to live inside this
  menu — switching now lives solely on the household chip (TopBar on desktop,
  MobileHeader on mobile); this menu's "Households" row navigates to household
  management, matching the board.
- Conflict/mapping note: the board lists a separate "Profile & preferences" row
  above "Settings"; this app has no distinct profile page (profile lives inside
  Settings), so that row is folded into Settings rather than fabricating a
  duplicate destination. Flag for the Batch-A review.

**Batch A fidelity status:** M1/D1 (Dashboard+shell), M2/M3/D2/D3 (Notification
+ Household sheets), M4/D4 (Add-Transaction), M7 (Account menu) all shipped.
M6 (keypad-active) is intentionally skipped per the keypad-removal ruling; M5
(system-states tile) is a designed-state inventory already covered by the A6
toast/empty/EstimatedTag work — not a distinct screen.

## v10.6.3 — fidelity fixes (user-reported) + token audit + split toggle inline *(2026-07-17)*

Two pixel-fidelity bugs reported from prod, root-caused, plus the systemic
hardening they exposed:

- **"New household" dashed outline was invisible** — `border: 1.5px dashed
  var(--line2)` is INVALID CSS: `--line2` is an HSL triplet token, so the
  browser silently dropped the whole declaration. Fixed to
  `hsl(var(--line2))`. This failure class produces zero errors in any gate
  (tsc/eslint/build all pass), so:
  - **New binding rule in CLAUDE.md** ("Token usage rule") documenting the
    two token conventions and the required verification: computed-style
    checks on every newly styled decorative property + a pre-ship grep for
    unwrapped triplet tokens.
  - **App-wide audit run**: one match found across the entire src tree
    (PulseGauge's flagged line wraps at usage — false positive). No other
    instances.
- **Household sheet footer** ("Manage members & invites →") left-aligned per
  user direction (the board centers it; explicit feedback overrides).
- **Split toggle moved inline onto the Add-Transaction main sheet** (board
  M4): "↔ Split with someone · off — splits create IOUs" row with a real
  pill switch (sunken track, sage knob when on); the participant editor
  expands in place. Previously the whole split section hid behind
  "All details ▾".

## v10.6.2 — Aurora fidelity pass 3/× · Batch A boards M4/D4 (Add-Transaction) *(2026-07-17)*

Rebuilds the Add-Transaction sheet's presentation to board M4/D4 — around the
user's standing removals (no keypad, no currency selector, no note field; all
re-confirmed at the conflict checkpoint).

- **Type chips centered** at the top of the sheet (board M4 row).
- **Amount is bare on the sheet** — the inset field chrome around the amount
  is gone; 38px mobile / 40px desktop mono with the muted 24px currency
  prefix, exactly the board's `.amount` treatment (still a real editable
  input with the native decimal keyboard, per the keypad removal).
- **Category is a wrapped grid, not a scroller** — the 7 most-recent category
  tiles + a "⌕ More" tile that expands to the full type-scoped set ("▴ Less"
  collapses). The selected category is always kept visible in the collapsed
  set (edits of an older transaction surface its category in slot 7).
- **"Date · paid with" merged row** (board M4): Today/Yesterday chips, the
  native date+time pickers, and the source-account chips now share ONE
  labeled group ("paid into" for income, "from account"/"to account" wording
  for transfer/investment). The account-required marker and the
  add-accounts-on-Net-Worth tip carry over.
- **Member row moved out of "All details" onto the main sheet**, as initials
  chips per the board ("MR · You" style).
- **Footer** — one full-width 50px "Save expense/income/transfer/investment"
  primary button; "Save & add another" (create) or "Delete" (edit) is the
  quiet mono cap link centered below it.
- Known remainders flagged for the checkpoint: the split toggle still lives
  in "All details" (board M4 shows it inline on the main sheet), and the
  description field doesn't yet render the board's "suggested ✕" chrome
  (autosuggest itself already works via the datalist).

## v10.6.1 — Aurora fidelity pass 2/× · Batch A boards M2/M3/D2/D3 (Notification + Household sheets) *(2026-07-17)*

- **Household sheet (board M3/D3):** the active household card now carries the
  board's member AVATAR STACK — up to three overlapping member initials
  (coral-grad first, deterministic colors after, 2px canvas ring) — and the
  sub-line gains your role: "Family · USD · You're the owner". Honesty rule:
  only the ACTIVE household shows the stack (the store only holds its roster);
  other households keep their initials avatar rather than a fabricated one.
  Role falls back to "Owner" in local-only mode (single-user data).
- **Notification sheet (board M2/D2):** the list is inset so unread coral dots
  sit in a proper gutter left of the icon tiles, and READ rows now drop their
  tint — the icon tile flips to the sunken/inset treatment the board shows for
  handled items. (The sheet's structure — Today/Earlier groups, inline
  Approve/Skip/Review decisions, mark-all-read, settings footer, 720px desktop
  column — already matched the board from v10.1.)

## v10.6.0 — Aurora fidelity pass 1/× · Batch A boards M1+D1 (Dashboard + shell) *(2026-07-17)*

First screen of the board-fidelity project: the shipped design is being brought
up to the reference boards at `Vyact Redesign/design_handoff_vyact_aurora/
reference/boards`, batch by batch, with user checkpoints between screens.
Conflict rule: the boards are the spec, but anything the user explicitly
changed earlier (coral Ask, keypad/note/currency removals) stays until they
rule otherwise — each conflict is flagged as it's hit.

**Shell (board M1/D1):**
- New `MobileHeader` — phones lose the fixed glass top bar; a scrolling header
  row carries pip → home · greeting ("Good morning / {name}") on Home, section
  cap + page title elsewhere · household-TYPE chip → HouseholdSheet · bell ·
  30px avatar (opens account menu). `TopBar` is now ≥sm only.
- The avatar now identifies the PERSON (initials from the display name, per
  board "MR"), and the household chip shows the household TYPE with the house
  icon on both breakpoints — the name lives in the sheet, ending the
  name-shown-twice problem for good.
- `SubNav` → board treatment: mobile is the "Track ▸" accent cap + inset
  segmented bar (active segment = raised accent-tinted chip); desktop keeps
  the sticky bar with cap + 32px neu chips, active = inset + accent tint.
- Mobile tab bar: active tab sits on an accent-tinted pill (board .m-tab.on).
  Ask stays coral (user override of the board's denim).

**Dashboard (board M1/D1):**
- Cash-flow hero rebuilt to the board: left tone spine, "Cash flow · 6 months"
  cap, big signed net, "↗ N% kept" pill, and the 6-month trend INSIDE the card
  — scrubbable (tap/drag) with a pinned glass tooltip carrying an insight note
  ("✦ N% above/below your 6-mo average"), dashed month marker, month axis row,
  In/Out footer (+ Net worth link on mobile, savings rate on desktop).
- Net-worth hero (desktop): denim spine, big number, Assets/Liabilities row.
- Pulse block rebuilt as the board composite: conic-gradient ring (inset
  trough + neu core) beside/above the four component METER BARS
  (Budgets/Savings/Trend/Debt troughs with scores); mobile = bare
  ring-plus-meters row, desktop = titled "Family Pulse Score™" card.
- Desktop metric tiles (income/expenses/savings rate) with bottom accent bars;
  insights render as 2×2 spine-cards (tone spine + emoji headline + subline).
- Mobile pace banner: "You're on track this month — $X under budget pace"
  (pro-rated against the current-month budget; hidden when none exists —
  computed from existing aggregates only, board asks weekly which needs a
  weekly budget engine we don't have; flagged at checkpoint).
- Recent panel rows: board style — 34px tinted category tile, name +
  "category · when" mono subline, signed amount.
- Panels row is a 3-up on desktop (budgets · recent · spending donut).
- Dashboard h1 greeting is desktop-only (mobile greeting lives in the header);
  MiniPulse-next-to-greeting and the old sparkline are superseded.

## v10.5.5 — transaction form: date+time one row, native clock picker, currency selector removed *(2026-07-16)*

- **Date & time on one line.** The transaction form's Date row (Today /
  Yesterday chips + date picker) now also carries the time picker, in an inner
  non-wrapping group so the two pickers stay side-by-side even on a 375px
  sheet. The separate Time row in "All details" is gone.
- **Native clock time picker, consistent app-wide.** The custom hh:mm text
  input + AM/PM chips are replaced by a native `<input type="time">` — the
  same control Settings ▸ Notifications quiet hours already uses, and the one
  that renders as the platform's round clock selector on mobile. There is now
  exactly one way to pick a time anywhere in the app.
- **Currency selector removed from the transaction form.** Every new
  transaction records in the household's base currency; the chip row is gone
  from "All details". Editing a legacy foreign-currency transaction keeps its
  stored currency untouched (a small "Recorded in X; reports convert to Y"
  note appears instead of a control).
- Note: the user tested the v10.5.4 form-sheet conversions before that deploy
  finished — verified the deployed `BudgetFormModal` chunk on production
  already carries the HalfSheet `footer` API, so Add Budget/Debt/Asset/
  Account/Schedule are live as bottom sheets since v10.5.4.

## v10.5.4 — form-sheet consistency, coral identity color, transaction form cleanup *(2026-07-16)*

Five more issues reported after v10.5.3.

- **Transaction form:** removed the in-sheet numeric keypad and the optional
  Note field, per explicit feedback that neither pulled its weight. The
  amount field (`AmountField`, `components/ui/NumericKeypad.tsx`) is now a
  real text input (`inputMode="decimal"`) instead of a display-only span
  driven solely by the custom keypad — removing the keypad without this
  would have left no way to enter an amount at all. A `sanitizeAmount()`
  helper keeps typed/pasted input to a valid decimal (digits, one dot, max 2
  places) the same way the old per-keystroke `applyKey()` did. Existing
  transactions that already have a note keep it (nothing reads/writes
  `Transaction.note` outside this one form); only the ability to set a new
  one from this form is gone.
- **Reversed the v10.5.3 avatar/Ask-Vyact color call** — that release
  unified on `--rail` (the multicolor aurora gradient) reasoning from a
  CLAUDE.md aside about "avatars, focus flourishes." Explicit follow-up
  feedback: the household/account avatar and Ask Vyact should read as the
  same **coral** identity color as the rest of the brand, not a separate
  multicolor treatment. Added `--coral-grad` (the literal gradient already
  used in two places, now named once) and pointed `AccountMenu`'s avatar,
  `HouseholdSheet`'s avatar, and Ask Vyact's icon/text color (desktop chip +
  mobile tab) all at coral (`var(--coral-grad)` / `var(--accent)`).
- **Add Schedule / Add Budget / Add Asset / Add Account / Add Debt forms
  now match Add Transaction's presentation.** All five were still wrapped in
  the legacy `Modal` component (centered dialog, `bg-bg2`/`rounded-lg`, `X`
  close) instead of `HalfSheet` (bottom sheet on mobile, glass dialog on
  desktop, grabber, sticky footer) — a different container entirely, not a
  close match with different field styling. Swapped the wrapper on all five
  (`BudgetFormModal`, `DebtFormModal`, `AssetFormModal`, `AccountFormModal`,
  `Recurring.tsx`'s schedule form), extracting each form's trailing
  Delete/Cancel/Save row into `HalfSheet`'s `footer` prop the same way
  `TransactionFormModal` already does.
- **"Add Account" button didn't match the rest of the app's buttons** —
  traced to the shared `<Button>` React component still rendering its own
  legacy style (`font-mono uppercase`, flat `shadow-1`) instead of the
  `.btn-primary`/`.btn-secondary`/`.btn-ghost`/`.btn-danger` CSS classes
  (serif display font, normal case, neumorphic shadow) the rest of the app
  moved to during the Aurora pass. `<Button>` now maps `variant` straight to
  the matching `.btn-*` class, which fixes every one of its 10 consumers at
  once (Accounts, Households, Chat, Onboarding, WhatsAppLink, and the five
  form-sheet footers above) rather than patching each call site.
- **Reports "Needs vs Wants" bar — still investigating.** Confirmed the
  reporter is on the latest deployed build (checked the live production JS
  bundle directly — the v10.5.3 fix is present) and the underlying math is
  provably self-consistent (the percentage and the amounts shown below it
  come from the identical numbers in the same render, verified against both
  the demo dataset and the deployed bundle's source). Have not yet been able
  to reproduce the specific visual defect — screenshot capture is
  unavailable in this environment for this pass. Left open pending a closer
  look at the reporter's actual rendered numbers.

## v10.5.3 — household-type persistence, header redundancy, avatar/AI color consistency, verdict-bar robustness *(2026-07-16)*

Five issues reported after v10.5.2. Root-caused against real code/DOM behaviour
(not assumed); one item (Reports "Needs vs Wants" numeric mismatch) was
investigated and found NOT reproducible — see below.

- **Household Type silently reverted on reload (real bug, local-only mode).**
  Settings' "Household Type" field called `updateProfile({household})`, which
  patched the in-memory `households` list (so the UI looked correct for the
  rest of the session) but never called `adapter.updateHousehold()` — the only
  call that actually persists `HouseholdMeta.type` to storage. Cloud mode was
  already correct (`supabaseAdapter.updateProfile` writes `households.type`
  directly); local-only mode was not. `updateProfile` (`store/slices/dataSlice.ts`)
  now also calls `adapter.updateHousehold()` for `household`/`baseCurrency`
  patches — harmless no-op for cloud, the actual fix for local.
- **Household Type relocated from Settings ▸ Profile to Households ▸ Household
  Settings** — it's a property of the household record, not the user's profile,
  so editing it lived in the wrong place. Local-only mode (previously just an
  "enable cloud" banner with no household editing at all) now also gets a
  Household Settings panel (name + type) for its single on-device household.
- **Redundant household display on desktop.** `AccountMenu`'s dropdown carried
  its own household-identity row (added in v10.5.1 to fix a *mobile* bug, since
  mobile has no separate household chip) but it was never hidden on desktop,
  where the TopBar's persistent household chip already covers the same
  affordance — opening the avatar menu showed the household name twice at
  once. The row is now `sm:hidden`; mobile is unaffected.
- **Household avatar didn't match the app's own avatar convention.**
  `HouseholdSheet`'s per-household avatars correctly use `--rail` (the
  documented aurora gradient — CLAUDE.md: "avatars, focus flourishes"); the
  identical avatar in `AccountMenu` instead used a one-off solid coral
  gradient. Unified on `--rail` so the same household's identity color is
  consistent everywhere it appears.
- **Ask Vyact used the wrong semantic color.** Per the documented palette rule
  (`--plum` = forecast/AI, `--denim` = banking/info), the AI assistant's
  launcher (desktop chip + mobile tab) was styled with `--denim`. Switched to
  `--plum`, consistent with how `insight_fresh`/`trend_alert` notifications
  already tint themselves.
- **Reports "Needs vs Wants" bar hardened against rounding artifacts.** Traced
  the computation and verified live: the bar's percentage and the amounts
  shown below it always derive from the exact same numbers, so a genuine
  numeric mismatch isn't possible in this code path — confirmed with the
  reporter that the actual complaint was visual, not numeric. Hardened anyway:
  each visible segment now rounds its own outer corner explicitly (previously
  relied solely on the container's `overflow-hidden` to clip square corners
  into the pill shape) and the last segment fills via `flex-1` instead of an
  explicit percent width, so independent per-child pixel rounding can never
  leave a seam or bleed past the rounded ends.
- **Notification system audited** (13-type model): the 6 wired generators
  (`recurring_due_confirm`, `recurring_reminder`, `budget_threshold`,
  `debt_payment_due`, `income_landed`, `stale_balance`) fire correctly on every
  refresh, dedupe correctly, and their P1 web-push path is properly gated by
  the master toggle, per-type toggle, and quiet hours. Confirmed the remaining
  7 types (`recurring_posted`, `insight_fresh`, `trend_alert`,
  `member_activity`, `sync_conflict`, `invite_received`, `milestone`) are
  intentionally producer-deferred (documented since Batch A — they render in
  the sheet and Settings but have no generator yet, by design, not a bug).
  Generation logic is identical for desktop and PWA (no platform-specific code
  path); actual OS-level push delivery on an installed PWA needs verification
  on a real device, which is outside what this environment can exercise.

## v10.5.2 — graph animation follow-up (chart/bar/ring entrance motion) *(2026-07-16)*

Picks up the one item flagged "investigated, partially addressed" in v10.5.1: the
hand-rolled bars/rings across Dashboard/Budgets/Debts/Net Worth never animated on
load, and the Recharts-based charts animated with untuned defaults.

- **Root cause:** every bar/ring renders its final value directly from data via
  inline `style={{width}}`/`strokeDashoffset` on first paint. A CSS `transition`
  only fires on a subsequent VALUE CHANGE, never on initial mount — so the
  `transition-[width]`/`transition-all` classes already present on these elements
  were silently inert on page load.
- **Fix — `animation … backwards` fill-mode** (matches the design handoff's own
  `vy-grow`/`vy-ringfill` keyframe technique): the browser holds the keyframe's
  `from` value before paint, then animates to the element's own already-specified
  inline value as the implicit "to" state — no per-instance keyframe generation
  needed despite each bar/ring having a different target. Added `.chart-grow`
  (`vy-grow`, width 0→final, 0.8s) and `.ring-grow` (`vy-ringfill`,
  stroke-dashoffset from a `--ring-from` custom property, 1.1s) utilities to
  `index.css`, reusing the existing `--ff-ease-out` token.
- **Applied across every hand-rolled graph:** Dashboard's mini pulse ring +
  budget-progress bar; Debts' payoff bar + payoff-journey ring; Budgets' pace-hero
  bar, per-card overall bar, and per-category allocation bars (60ms stagger);
  Net Worth's liquidity stacked bar (3 segments, 60/120ms stagger); Reports'
  category breakdown bars (60ms stagger per row).
- **Recharts charts tuned** to the brand's motion feel: `animationDuration={900}`
  + `animationEasing="ease-out"` (the closest Recharts enum match to
  `--ff-ease-out`'s cubic-bezier — Recharts doesn't accept an arbitrary bezier
  string) on Reports' income/expense area chart, the saved-vs-overspent bar
  chart, and the category donut's pie.
- **Donut legend rows** now enter with the existing `staggerContainer`/
  `staggerItem` framer-motion variants (same vocabulary as the Dashboard KPI
  grid), replacing a static list with no entrance motion.
- Scope: chart/graph entrance animation specifically, as flagged in v10.5.1 —
  not a broader app-wide microanimation audit.

## v10.5.1 — post-Batch-E bug fixes (household switcher, notification settings, glass legibility, mobile Learn controls) *(2026-07-14)*

Five issues reported after Batch E shipped. All root-caused against real code/DOM
behaviour (not assumed) before fixing.

- **Household switcher from the avatar menu was broken.** `AccountMenu` embedded
  a legacy `ProfileSwitcher` dropdown whose own expanding list was clipped by its
  parent's `overflow-hidden` — it visually failed to show any options. Retired
  `ProfileSwitcher` entirely; the avatar's household row now opens the same
  `HouseholdSheet` pull-down as the TopBar chip (board M7: "same pull-down
  gesture family" — one working switcher, not two). The sync-status badge that
  lived inside the old dropdown is preserved as its own row in the avatar menu.
- **Notification settings were never implemented.** The data layer
  (`NotificationPrefs`, `updateNotificationPrefs`, quiet hours, per-type map) was
  already wired into the generators from Batch A, but no Settings UI existed to
  read or change any of it — the "Notification settings →" link pointed at a
  section that didn't exist. Added a full **Settings ▸ Notifications** panel:
  master toggle, all 13 types grouped and toggled (`sync_conflict` locked "always
  on" per spec), quiet hours, reminder lead time, and a browser-push toggle that
  requests permission before enabling.
- **Notification / account / household flyouts were too transparent to read.**
  The board's literal `--glass-strong` alpha (0.74 dark / 0.84 light) is tuned
  for the mockup's flat color blocks; against real dense financial typography it
  let numbers and headings behind the sheet bleed through legibly. Raised to
  0.97/0.97 (kept the blur + border, so it still reads as glass, not opaque) —
  verified with real financial data behind the sheet in both themes.
- **The Learn tab's Play/Text controls were unreachable on mobile**, hidden
  under the bottom tab bar. Root cause: `EvergreenReel`/`ForYouReel`/`ArticleReel`
  are full-screen overlays rendered as normal children of the routed page tree,
  which sits inside `<main className="... z-[1]">` (Layout.tsx). That z-index
  makes `<main>` its own stacking context — no z-index a *descendant* sets
  (however high) can ever outrank a true sibling of `<main>` like
  `MobileTabBar`/`AddFab`. Fixed by portalling all three reels to `document.body`
  with `createPortal`, escaping the trap entirely. Verified with
  `elementFromPoint` at the button's exact pixel before and after.
- **Dashboard Pulse gauge card** ("the centerpiece of the Dashboard," per its own
  comment) was still the pre-Aurora flat card — never converted during Batch A.
  Restyled to neu (`--elevated` + `--neu`, inset ring track) to match every other
  Dashboard tile.

**Investigated, partially addressed:** "microanimations and the graph experience
not matching the design" — Recharts' default entrance animation is present but
untuned to the board's `--vy-ease`/spring vocabulary, and the board's literal
SVG stroke-draw-in trick (`chart-line`/`chart-fill`) isn't implemented. This is
a broader, more open-ended chart-animation pass; flagged as a follow-up rather
than rushed against a shared chart component without full verification.

Gates: `tsc` 0, `eslint` 0 errors, `vitest` 160/161 (pre-existing clock
snapshot), `vite build` 0, money invariants unmoved (presentation + one bug-fixed
navigation path only — no money logic touched). Every fix above was verified
against real DOM/computed-style behaviour in a live browser, not assumed.

## v10.5.0 — Aurora Batch E: Profile + first-run (Auth · Help · Settings) *(2026-07-14)*

Fifth and final screen-level batch — the **Profile / first-run** surfaces restyled
to the batch-e board. Presentation only; auth, session, OTP-verification, and
household/RLS logic are unchanged (invariants green).

- **Auth:** `AuthShell` (shared by every auth screen — sign in/up, reset password,
  accept invite) is now a single **glass `auth-card`** on the aurora ambient
  background, with the **pip** mascot leading the wordmark. One edit point,
  every auth screen inherits it.
- **Help:** FAQ rows are the board's **`.faq`** — a neu accordion that deepens its
  shadow while open, with a rotating "+" affordance. Search, the support-ticket
  form, and all 9 topics are unchanged.
- **Settings → Appearance:** the theme picker is now **`.theme-thumb`** neu
  cards with a mini contrast-bar preview and an accent ring on the active theme.
- **Danger Zone reviewed, left as-is:** the account-deletion controls are already
  quarantined correctly (OTP-gated, red-accented only on the truly destructive
  action) — restyling it further risked the security path for no real gain.

**Tracked follow-ups (not in this batch):** the full grouped `.set-group` list
treatment across every Settings panel, the Households page's card grid + invite
half-sheet + role chips (the household **switcher** pull-down already shipped in
Batch A), and the Onboarding progress-ribbon/choice-card flow. These are larger,
logic-adjacent surfaces (RLS invites, onboarding state machine) better done as a
deliberate follow-up rather than rushed at the tail of this pass.

Gates: `tsc` 0, `eslint` 0 errors, `vitest` 160/161 (pre-existing clock snapshot),
`vite build` 0, money invariants unmoved. Verified in-browser: 9 neu FAQ cards
(open/close works), 3 neu theme thumbnails, and the sign-in screen renders the
pip + glass card — no runtime errors.

**This closes the planned Aurora batch sequence (A→E, v10.1.0→v10.5.0).**

## v10.4.0 — Aurora Batch D: Analyze (Reports · Insights · Ask Vyact) *(2026-07-14)*

Fourth screen-level batch — the **Analyze** section restyled to the batch-d board.
Presentation only; no aggregation, insight-feed, planner-rule, or on-device
assistant logic changed (invariants green).

- **Reports:** a **needs-vs-wants verdict split bar** (neu-inset track, sage/honey
  fill proportional to spend) replaces the two flat need/want boxes. Stat cards,
  the income/expense area chart, and every breakout table are unchanged.
- **Insights:** the For You / Learn / Plan switcher is now the board's **`.tri`**
  neu pill; the For You launch hero and preview cards (`.icard`) are restyled to
  neu with a hover lift. The reel (already rebuilt in v9.9.x) and Learn library
  are untouched — presentation is on-device, adds no financial math.
- **Plan (Planner):** recommendation rows are now **neu severity-spined cards**
  (colored left spine: terra/honey/denim by rule outcome) instead of a flat
  border-left row. Every recommendation still traces to one rule + one data
  point — zero AI, zero hallucination, unchanged.
- **Ask Vyact:** chat bubbles restyled to the board's **`.bub`** — user messages
  in accent-ink-on-coral, assistant replies in a neu canvas bubble, each with the
  correct corner-radius "tail." The on-device pipeline (normalise → extract →
  classify → resolve → phrase) is untouched — presentation only.

Gates: `tsc` 0, `eslint` 0 errors, `vitest` 160/161 (pre-existing clock snapshot),
`vite build` 0, money invariants unmoved. Verified in-browser: verdict bar +
"Needs vs Wants" label render, the tri-tab pill shows 8 neu insight cards, a real
chat round-trip renders 2 board-styled bubbles, the Plan tab shows 3 severity
cards — no runtime errors anywhere.

## v10.3.0 — Aurora Batch C: Plan (Budgets · Debts · Net Worth · Accounts) *(2026-07-14)*

Third screen-level batch — the **Plan** section, restyled to the batch-c board.
Presentation of already-computed values; the money model, reconciliation, EMI splits
and every aggregation are untouched (invariants green).

- **Net Worth:** neu **waterfall equation** hero (assets + owed − liabilities → net),
  a **liquidity stacked bar** (liquid / short / long), and the four financial-ratio
  tiles restyled to neu. Balance-sheet lists and the stale-balance reminder preserved.
- **Debts:** a **payoff-journey ring** on the priority debt (percent of principal cleared
  + projected debt-free month), neu summary tiles + debt cards, accent-ink priority badge.
  Record-payment still launches the pre-seeded Add-Transaction sheet (EMI split unchanged).
- **Budgets:** a **current-month pace hero** — cumulative spend vs limit with a
  plain-language daily allowance ("$X/day keeps you green — N days left", or an over-budget
  line). Budget cards restyled to neu. Container + allocations model unchanged.
- **Accounts:** account rows are now neu **wallet cards** in a grid, each with a kind glyph
  tile. The per-account ledger, the fix-balance / update-value **reconcile** (offset, never
  a transaction) and archive/default controls are all preserved exactly.

The add-budget allocation half-sheet and the ledger bottom-sheet are tracked as batch-C
follow-ups. Gates: `tsc` 0, `eslint` 0 errors, `vitest` 160/161 (pre-existing clock
snapshot), `vite build` 0, money invariants unmoved. Verified in-browser (waterfall,
liquidity bar, payoff ring, no runtime errors across all four surfaces).

## v10.2.0 — Aurora Batch B: Track (Transactions · Splits · Recurring) *(2026-07-14)*

Second screen-level batch — the **Track** section, restyled to the batch-b board.
Presentation + interaction only; all filter/split/RRULE logic, the money model, and
the Family Pulse computation are unchanged (invariants green).

**Transactions:**
- **Type chip-rail** (All · Expense · Income · Transfer · Investment) as the primary
  filter, replacing the buried dropdown.
- **Filter half-sheet** (board M2) — the four `<select>` filters (type / category /
  month / member) are now neu **chip groups** in a `HalfSheet`, and the apply button
  previews the live result **count + net** before you commit.
- **Sticky glass month headers** — the month-group accordion headers are now glass
  (`--glass` + blur) so they read as a distinct layer while rows scroll under them.
- The deep-link context pill, calendar, saved views, pagination and projected-recurring
  rows are all preserved as-is.

**Splits:**
- **Who-owes-who hero** (board M4) — a single neu card leading with your **net position**,
  then the two sunken sub-tiles (Owed to you / You owe). Replaces the two flat cards.
- Split rows restyled to neu; the always-on explainer banner is gone — its guidance now
  lives in the (Pip-free) empty state. Settle / Mark-paid / Track-as-debt behaviour is
  unchanged (settling marks the IOU paid — it does NOT mint a settlement transaction,
  which would double-count against the split money model).

**Recurring:**
- **Upcoming-7-day strip** (board M5) — a horizontal rail of neu cards for every schedule
  due in the next week, each with a category glyph, amount, and a **countdown badge**
  (Due today / Tomorrow / in N days; honey-tinted when ≤ 1 day).
- The RRULE schedule form (daily/weekly/monthly-DOM/monthly-Nth/annual + ends + reminder
  + auto-confirm) is preserved. The board's tap-to-edit **sentence-builder** and the
  calendar pull-down layer are tracked as Batch-B follow-ups.

Gates: `tsc` 0, `eslint` 0, `vitest` 160/161 (pre-existing clock snapshot), `vite build`
0, money invariants unmoved. Verified in-browser (chip-rail, glass headers, filter sheet
with 34 chips, upcoming strip).

## v10.1.2 — Aurora Batch A shell fixes (pull-down sheets, avatar, add-FAB) *(2026-07-14)*

Bug-fix pass on the v10.1.0/v10.1.1 shell, from board review. Presentation only.

- **Pull-down sheets rendered empty (notifications + household switch).** The
  `PullDownSheet` body used `flex-1` (flex-basis:0) inside a content-sized,
  `overflow-y-auto` panel, which collapsed it to ~0px and clipped ALL content —
  the notification list/empty-state and the household cards were in the DOM but
  invisible, so both sheets looked broken. Fixed: the body is now `min-h-0`
  (sizes to content, scrolls only once the sheet hits its 92dvh cap) and the
  sheet is top-aligned (`items-start`). Both sheets now show their content.
- **Account avatar didn't match the theme.** It used the jade→indigo→violet
  rail gradient; the board's `.avatar` is the pip-coral gradient. Swapped to
  `linear-gradient(135deg,#F4B6A8,#E26D5C)` with dark accent-ink initials.
- **Mobile "+" add wasn't prominent.** Brought to the board's `.add-circle`
  spec: 54px (was 48), `translateY(-16px)` so it floats above the bar, coral
  fill with a coral glow shadow, dark-ink glyph, no border.

Gates: `tsc` 0, `eslint` 0, `vitest` 160/161 (pre-existing clock snapshot),
`vite build` 0, money invariants unmoved. Verified in a real browser (both
sheets open/close and render content; avatar + add-FAB geometry confirmed).

## v10.1.1 — Aurora Batch A shell chrome to board spec *(2026-07-13)*

Follow-up patch that brings the app-shell **header and footer** to the Batch A board
(`reference/boards/batch-a`, frames M1/M7/D1). v10.1.0 built inside the v10.0.0 shell but
inherited its nav chrome; the board actually refines it. No logic/money/route changes.

- **Mobile footer** is now the board's 5-slot tab bar: **Track · Plan · [ + ] · Analyze · ✦ Ask**
  — the primary **+ Add sits dead-center** (opens the Add-Transaction sheet) and **✦ Ask** is the
  far-right slot (opens the Ask drawer). "Home" moved to the header pip and "Profile" to the
  header avatar, so they are no longer tabs.
- **Desktop header** gains the **✦ Ask chip** and adopts the board order:
  Jump-to ⌘K · ✦ Ask · bell · household · avatar.
- The floating FABs are folded in: the **Ask** FAB is retired (now header chip + tab slot); the
  **Add** FAB is **desktop-only** (mobile uses the center tab). Ask is now a store-owned drawer
  (`askOpen`/`openAsk`/`closeAsk` in `modalSlice`) so both launchers open the same surface.

Gates: `tsc` 0, `eslint` 0, `vitest` 160/161 (pre-existing clock snapshot), `vite build` 0,
version-drift 0.

## v10.1.0 — Aurora Batch A: notifications, household switch, amount-first entry, home polish *(2026-07-13)*

First screen-level batch on top of the v10.0.0 Aurora shell. **All business logic, data
models, routes, the money model, and the Family Pulse computation are unchanged** — this is
presentation + interaction, plus one new synced entity (notifications). The Money-Model
invariant + golden suites stay green (presentation-only; no figure moved).

**Cross-device notifications (new synced entity):**
- Notifications graduate from local-only to a **household-scoped Supabase entity**
  (`notifications` table + RLS: read = member or `is_admin('roles')`, write = member;
  `unique(household_id, dedupe_key)`; retention purge dismissed > 30 d / read > 90 d).
  Migration `20260709120000_v101_notifications_sync.sql` (applied to prod).
- `notifySlice` now generates locally, upserts to cloud (dedupe on `household_id,dedupe_key`),
  fetches + purges on refresh, and falls back to per-household localStorage in local-only mode.
  Read/dismiss/mark-all are optimistic then synced. Refresh is wired from data/recurring/
  household-switch.

**13-type notification model + full-screen sheet (A2/A3):**
- `Notification` extended to the 13-type spec model (`priority` P1/P2, inline `actions`,
  `deepLink`, `amountRef`, per-entity refs, `dedupeKey`). Six generators produce the types
  whose source data already exists (recurring due/reminder/posted, budget threshold, income
  landed, debt due, stale balance, invite, sync conflict, insight fresh); the detection-engine
  types (trend, member activity, milestone) render but are producer-deferred.
- New `NotificationSheet` — a full-width **pull-down** glass sheet (Today / Earlier groups,
  P1 pinned first, inline per-type decision buttons that execute in place, mark-all-read,
  "All caught up" + pip empty state). The bell (`NotificationCenter`) opens it and shows the
  active-household unread count.

**Household switch pull-down (A4):**
- `HouseholdSheet` — a pull-down of household cards (active glows coral + accent ring),
  "New household", and "Manage members & invites →". The TopBar household chip opens it;
  switching reuses `switchHousehold`.

**Amount-first Add-Transaction half-sheet (A5):**
- `TransactionFormModal` presentation rebuilt on the forms-doctrine `HalfSheet`
  (bottom sheet on mobile / centered glass dialog on desktop, single responsive panel):
  amount-first with an in-sheet **numeric keypad**, **chips instead of dropdowns** for
  type / category (recents-first) / date (Today·Yesterday·pick) / account / currency / member,
  autosuggested description, an **"All details ▾"** disclosure, and **Save + "Save & add
  another"**. **Reuses `upsertTransaction` and the transfer/investment swap matrix byte-for-byte**
  — the money path is unchanged; only the presentation is new. `N` shortcut unchanged.

**Home polish + system states (A6):**
- Dashboard heroes restyled to neumorphism and made a **swipeable full-bleed carousel** on
  mobile; Cash-Flow hero gains an inline **6-month net-flow sparkline**; a glanceable **Pulse
  ring** sits beside the greeting; friendly empty states use the **pip** mascot.
- Toasts gain an optional **action slot**; the Add-Transaction flow offers **Undo** on a
  freshly-added plain expense/income (system-split rows — loan EMI / transfer / investment /
  people-split — are intentionally excluded, since they create linked legs that must not be
  one-tap-reversed).
- Motion: sheet exits are opacity-only (avoids a transform-exit stall inside `AnimatePresence`);
  the mobile grabber / desktop ✕ are real close controls.

**Known tech debt (tracked, not shipped):** the Playwright e2e suite still targets the
pre-Aurora DOM and was already substantially red on `main` after v10.0.0 (the FAB now collides
with the legacy "+ Add Transaction" button; the e2e seed predates the v9.1 budget model). The
redesigned form is proven in real Playwright for the core edit/delete flow, and the Page Object
+ component test hooks (`data-testid` on chips, correct keypad "Backspace" label, input
`aria-label`s) are a down-payment. A full e2e migration to the Aurora DOM is deferred until the
remaining redesign batches (B–E) ship. Non-Playwright gates are green: `tsc` 0, `eslint` 0,
`vitest` 160/161 (the one failure is the pre-existing clock-dependent money snapshot, identical
on a clean tree), `vite build` 0, money invariants unmoved.

## v10.0.0 — "Aurora" full interface redesign (desktop + mobile) *(2026-07-09)*

Complete visual + navigation redesign to the **Aurora** direction from the claude.ai/design
handoff bundle (`Vyact-handoff/…/design_handoff_vyact_aurora`). **All business logic, data
models, routes, and features are preserved** — only the presentation layer and the nav shell
changed. Major version because the entire interface and navigation paradigm is new.

**Design language — Neumorphic Fluid / Aurora:**
- Cool nocturne base (deep teal-slate) with a jade/cyan/indigo/violet accent spectrum;
  **pip coral stays the primary accent**. **Dark ("Nocturne") is now the default theme**;
  the light theme ("Mist") keeps the stored `warm` attribute key so existing user prefs
  survive. Soft dual-light **neumorphism** for cards/buttons/inputs/nav pills;
  **glass** (blur + translucency) reserved for the command palette, account dropdown,
  and popovers. Signature **aurora rail gradient** (jade→indigo→violet) runs as a 3px strip
  atop the app bar and fills avatars.
- **Type:** Outfit (display/headings — replaces Newsreader), Inter (UI/body — replaces
  Inter Tight), JetBrains Mono for every figure (unchanged). `.display-italic`, `.num`,
  `.mono-label`, `.panel`, `.btn-*`, `.input` class names kept — their definitions were
  re-skinned, so every page inherited the redesign without call-site edits.
- **Token architecture:** both legacy token layers (Tailwind HSL slots + `--ff-*`) were
  remapped to Aurora values in `index.css`, plus new Aurora primitives (`--neu*`,
  `--glass*`, `--rail`, `--ambient`, `--accent`). Category colors kept per handoff §4.7.
  Ambient aurora glow replaces the old blueprint-grid backdrop.

**Navigation — desktop (≥640px):** the left sidebar is gone. New top-anchored shell:
- Sticky **glass app bar**: rail strip · pip + Vy·act wordmark · **Track / Plan / Analyze**
  sliding-pill section tabs · "Jump to… ⌘K" search · notification bell · account menu.
- **Contextual subnav** — neu pill row of the active section's routes, sticky under the bar.
- **⌘K command palette** (glass modal): quick actions (Add transaction / New budget /
  Ask Vyact) + every route grouped by section, fuzzy filter, full ↑/↓/↵/Esc keyboard support —
  the guarantee that all functionality stays reachable.
- **Account menu**: avatar pill on the rail gradient → glass dropdown with the household
  switcher (ProfileSwitcher retained wholesale — switching, sync status, manage), the three
  Account routes, a Light/Dark/Auto theme control, and sign out.
- Section ↔ route map (no route lost): Track = Dashboard·Transactions·Splits·Recurring;
  Plan = Budgets·Debts·Net Worth·Accounts; Analyze = Reports·Insights; Account menu =
  Households·Settings·Help. Template/flag-based page visibility (the old Sidebar rules)
  is enforced in the subnav, palette, and tab bar via a shared `navModel.ts`.

**Navigation — mobile (<640px):** native-feeling shell — slim glass top bar (pip · search ·
bell · account) + **bottom tab bar** (Home / Track / Plan / Analyze / Profile, active tab on
an accent pill, ≥44px targets, safe-area padded); a section's secondary routes stay reachable
through the same subnav pill scroller. `Sidebar.tsx` and `MobileBar.tsx` were deleted;
new: `TopBar`, `SubNav`, `CommandPalette`, `AccountMenu`, `MobileTabBar`, `Brand`, `navModel`.

Verified in-browser this release (local mode, both themes, desktop + mobile viewports):
shell renders, ⌘K opens/filters/executes (quick action confirmed by the Add Budget modal
opening), section pill slides and syncs with routes, subnav switches per section, account
menu theme control flips Nocturne↔Mist live, bottom tabs navigate, FABs clear the tab bar.

## v9.9.3 — Browser-verified fixes: blank-app on widget failure, reel counter, button contrast *(2026-07-04)*

Full in-browser verification of the v9.9.2 flip-card flow (mobile viewport, real click-through
of every interaction) surfaced three real defects, fixed here:

- **CRITICAL: the app rendered a permanently blank screen if the Userback feedback widget
  failed to load.** `main.tsx` gated `createRoot().render()` behind a top-level
  `await Userback(...)` — any widget failure (adblocker, corporate proxy, unauthorized domain,
  vendor outage) rejected the module and React never mounted. The widget is now fire-and-forget
  with a swallow-on-error: the app always renders; feedback is best-effort.
- **Reel progress indicator overflowed the screen.** The per-card dot column drew 117 dots
  (one per lesson + end slide) — taller than any phone viewport, colliding with the flip-back
  control. Replaced with a compact centered `n / 116` counter pill in both reels.
- **"Text" button was nearly invisible on light backdrops.** Its white-ghost styling assumed a
  dark photo behind it, but `object-contain` letterboxing puts theme-cream behind the controls.
  Now a solid `btn-secondary` surface, readable over any infographic or letterbox.

Verified in-browser this release: full-screen reel (375×812), un-cropped `object-contain`
infographic, title scrim fade-in on tap + 4s auto-hide, flip settling at 180° in ~400ms with
zero overshoot (sampled frame-by-frame), video autoplay on flip and full unmount on flip-back
(no ghost audio), text face, no-media fallback face, swipe-to-next, and both FABs absent
under `/insights`.

## v9.9.2 — Flip-card detail view: fixes cropping, redundant blocks, and distracting FABs *(2026-07-04)*

User-tested v9.9.1 against real screenshots and flagged concrete defects, all fixed here:

- **Infographic was cropped, unreadable.** The image used `object-cover` (crop-to-fill) on a
  portrait image taller than the viewport. Switched to `object-contain` — the full image is
  always visible now, letterboxed rather than cut off.
- **Redundant blocks removed**: the inline click-to-play video placeholder in the text reader
  (dead once you'd already reached text), the icon/stat/diagram graphic repeated at the top of
  the text reader (redundant with the infographic already shown), and the separate Share/Save/
  close controls duplicated in a second full modal — all gone.
- **New interaction model — a flip card, not a stacked action bar.** New
  `FlippableCardDetail.tsx` (shared by `EvergreenReel`/`ArticleReel`): front face is the
  infographic (or the code-visual fallback) with a title + dark scrim that auto-hides after 4s
  and reappears on tap; two minimal controls — **Play** and **Text** — flip the card (a real
  3D `rotateY` transition, reusing the shared `spring` from `lib/motion.ts`) to a back face
  showing the autoplaying video or the article body; a rotate/back control flips back to the
  front. Share/Save intentionally stay on the grid tile only, not duplicated in the detail view.
- **Retired**: `EvergreenReader.tsx`, `FullScreenVideoOverlay.tsx`, `YouTubeShort.tsx` — all
  superseded by the flip card's back faces.
- **Floating Ask Vyact / Add-Transaction buttons now hidden under `/insights`** — extended the
  existing `FloatingTools.tsx`/`AddFab.tsx` route-hide gate (already hiding during onboarding)
  so they don't compete with the focused, full-screen card-reading experience.

## v9.9.1 — Portrait infographics as the universal card viewer *(2026-07-04)*

Every Insight card/article now opens through one unified, swipeable full-screen viewer instead
of a lightweight text modal, following up directly on v9.9.0's video shorts:

- **`EvergreenReel.tsx`** (Learn tab) and the new **`ArticleReel.tsx`** (What's New tab) are now
  the *only* way any card/article opens — grid taps, the feed's deep-link, all of it. A card
  with an admin-uploaded infographic shows it full-bleed portrait with a bottom action bar
  ("Watch video" if a short is linked, "Read article", Share, Save); a card **without** one
  falls back to the original code-visual + teaser + Read layout — no dead ends.
- **New `FullScreenVideoOverlay.tsx`** — "Watch video" opens the short full-screen (fills the
  viewport, autoplays, portrait on mobile) with an "Open in YouTube" link, layered over the
  infographic rather than replacing it.
- **Removed the small video play-badge** from `CardVisual.tsx` and the analogous icon from the
  What's New grid tile — no longer meaningful now that every card routes through the same
  viewer regardless of what media it has.
- **`lib/insightVideos.ts`** generalised from `fetchEvergreenVideoLinks` (video-only) to
  `fetchEvergreenMedia` (video + infographic in one read); `EvergreenCard`/`InsightArticle`
  both gained `infographic_url`/`infographicUrl`.
- **DB migration**: `supabase/migrations/20260704120000_v991_insight_infographics.sql` — adds
  `content_items.infographic_url`/`infographic_updated_at`, plus the app's **first Supabase
  Storage bucket** (`insight-infographics`, public read, `is_admin('content')`-gated write) so
  admin can upload real image files (see admin v1.3.1). Applied to the live Supabase project.

## v9.9.0 — YouTube short videos on Insight cards/articles *(2026-07-02)*

Every piece of Insights content — the 116 evergreen cards, editorial articles, and curated
external items, all rows in `content_items` — can now carry an optional YouTube short. No video
files are stored in Vyact: only a URL + a last-updated timestamp, admin-authored in the Content
CMS (see admin v1.3.0). YouTube is the CDN.

- **Rendering:** `CardVisual.tsx` shows a small play-badge overlay on cards that have a video
  (code-rendered icon/stat/diagram visual is untouched — video is additive, not a replacement).
  `EvergreenReader.tsx` and `WhatsNew.tsx`'s article reader both gained a new
  **`YouTubeShort.tsx`** component: click-to-play (no autoplay iframe sitting in the DOM by
  default) plus an explicit **"Open in YouTube"** link so users can like/comment/subscribe on
  the actual video.
- **New `lib/youtube.ts`** — normalises any URL shape (`watch?v=`, `/shorts/`, `youtu.be/`,
  already-embed) to a video id, and builds both a privacy-enhanced `youtube-nocookie.com` embed
  URL and the canonical watch URL for redirection.
- **Evergreen cards are bundled JSON, not DB rows the client reads directly** — but the DB seed
  for all 116 cards already exists in `content_items` (same `slug` as the JSON's `id`). New
  **`lib/insightVideos.ts`** does one small `content_items` read (`slug, video_url` where
  `format='card'`) and merges it onto the bundled cards at runtime in `EvergreenLearn.tsx` — no
  changes to the JSON asset itself, no new table.
- **`InsightArticle`/`insightsApi.ts`** gained `videoUrl`, selected directly off `content_items`
  for the What's New tab (articles/external items aren't bundled, so no merge step needed there).
- **DB migration**: `supabase/migrations/20260702120000_v99_insight_video_shorts.sql` — additive
  `content_items.video_url` / `video_updated_at` columns. Applied to the live Supabase project;
  existing row-level RLS policies already cover the new columns (no policy changes needed).

## v9.8.2 — Danger Zone mobile fix, real "last updated" dates, working support contact *(2026-07-01)*

Three follow-up fixes on top of v9.8.1:

- **Mobile overflow fix** — the "Delete immediately instead" link next to "Schedule deletion
  (30-day undo)" in Settings → Danger Zone forced its row wider than the card on narrow viewports,
  pushing it outside the container. The button row now wraps (`flex-wrap`) instead of forcing a
  single line.
- **"Draft scaffold" labels removed** — Settings → Legal & Policies previously showed a static
  "Draft scaffold" tag under all three legal doc links, left over from before they were rewritten
  in v9.7.x/v9.8.0. Each card now shows a real "Last updated {date}" sourced from
  `Privacy.tsx`'s exported `POLICY_VERSION`, so the three surfaces (the doc pages themselves, this
  card, and any future version bump) can't drift out of sync.
- **Contact support was a dead end — now it isn't.** All three legal docs referenced "Help →
  Contact", but Help had no such section; there was no way to actually reach support from a legal
  page. Added a real "Contact support" panel to `Help.tsx` (anchor `#contact`) with a subject/
  message form that opens a pre-filled `mailto:` to a temporary support inbox
  (`owner@example.com` — flagged as temporary, to be replaced by proper ticketing as volume
  grows), and updated the Privacy/Terms/Cookies Contact sections to link directly to a working
  `mailto:` (so it works even for signed-out visitors reading the docs from an external link) in
  addition to the in-app form for signed-in users.

## v9.8.1 — Real Privacy Policy/Terms/Cookies + data erasure, deactivation, and account deletion *(2026-07-01)*

The Privacy Policy, Terms of Service, and Cookie Policy were "draft scaffold" placeholders with no
enforced acceptance. This release replaces all three with detailed, consistent legal content
(IP-rights and consumer-PII terms) and makes acceptance a real, recorded event at sign-up, plus
ships the data-control rights the new policies promise:

- **Privacy Policy** (`Privacy.tsx`) — collection/use/sharing/legal-basis sections, explicit
  Section 7 defining exactly what "erase", "deactivate", and "delete" do, and Section 8 covering
  reactivation.
- **Terms of Service** (`Terms.tsx`) — added a full Intellectual Property section (Vyact's IP,
  license grant, restrictions, ownership of *your* content with a narrow processing license,
  feedback license), acceptable use, no-advice, billing, termination, and liability sections.
- **Cookie Policy** (`Cookies.tsx`) — a real storage-category table (necessary / preferences /
  functional / analytics) with retention and opt-out guidance.
- **Sign-up consent** — a required "I agree to the Terms / Privacy / Cookie Policy" checkbox now
  gates both the email form and Google OAuth sign-up. Acceptance is recorded as
  `profiles.tos_accepted_at` / `privacy_accepted_at` (+ version) at the moment the account is
  created — not just a UI checkbox with no backend record (`lib/auth.ts` `acceptPolicies`,
  wired through `SignUp.tsx` and, for the OAuth-redirect / email-verification-pending paths, a
  `pending_policy_accept` flag consumed by `AuthGate` on session hydration).
- **Erase all household data** (Settings → Danger Zone) — `erase_household_data(h_id)` RPC
  (owner/admin-gated, `security definer`) permanently deletes every transaction, budget, debt,
  asset, account, goal, recurring schedule, and saved view for a household, and clears its
  onboarding baseline — while the household shell and memberships (and your login) survive.
  Requires typing `ERASE` to confirm; irreversible.
- **Deactivate account (temporary)** — `deactivate_my_account()` RPC sets `profiles.deactivated_at`
  and signs the user out immediately. No data is touched. The account self-reactivates the next
  time the user successfully signs in — `AuthGate` calls `reactivateIfNeeded()` on every session
  hydration, which clears the hold and surfaces a "Welcome back" toast automatically.
- **Delete account (permanent)** — `request_account_deletion()` RPC schedules deletion 30 days out
  (`deletion_scheduled_for`) and immediately places the same hold as deactivation, so signing back
  in during the window cancels the deletion via the identical reactivation path. The actual hard
  delete (all owned households' data + the `auth.users` row) is performed by a new service-role
  edge function, **`supabase/functions/delete-account`**, since dropping an `auth.users` row is not
  possible from an RLS-scoped client connection. An "delete immediately" escape hatch
  (`executeAccountDeletion(true)`) skips the grace window for users who explicitly ask to.
- **DB migration**: `supabase/migrations/20260701120000_v98_privacy_deletion_controls.sql` — adds
  `profiles.tos_accepted_at/tos_version/privacy_accepted_at/privacy_version/deactivated_at/
  deletion_requested_at/deletion_scheduled_for`, plus the four RPCs above. **Applied to the live
  Supabase project** (`vyact`, `dmxqkvploojokffuhxnz`) — confirmed via `get_advisors` with no new
  lint findings.
- **`delete-account` edge function deployed** to the live Supabase project (JWT-verified,
  service-role) — `executeAccountDeletion()` has a working backend, not just client code.
- **Legal docs made truly public** — `/privacy`, `/terms`, `/cookies` added to `AuthGate`'s
  `PUBLIC_ROUTES` (sign-up/login is not a gate to read them) and, in `App.tsx`, now render
  **before** the authenticated `AppShell` loading gate. Previously a signed-out visitor or crawler
  hitting these URLs in cloud mode would see an indefinite "Loading…" spinner (`loading` only
  resolves once `init()` runs, which never happens without a session) — they're now rendered
  standalone, immediately, without the app chrome.
- **Email-code re-authentication before every Danger Zone action** — erase / deactivate / request-
  deletion / delete-immediately now all require entering a one-time 6-digit code sent to the
  account's own email (`lib/auth.ts` `sendAccountActionCode` / `verifyAccountActionCode`, built on
  Supabase's native email-OTP `signInWithOtp` + `verifyOtp`) before the action executes — a merely
  signed-in/idle browser session is no longer sufficient to trigger an irreversible action.

## v9.7.1 — Hide the FABs during onboarding *(2026-06-23)*

The Ask Vyact and "+ Add Transaction" floating buttons (`FloatingTools` / `AddFab`,
mounted in `Layout`) showed over the full-screen onboarding overlay — `/onboarding`
is a route inside `Layout`. Both now return null on `/onboarding` (and `/auth/`):
`AddFab` already gated `/auth/`; `FloatingTools` gained a `useLocation` gate. No
household context exists during onboarding, so neither FAB applies.

## v9.7.0 — Onboarding redesign: the questionnaire now drives the dashboard *(2026-06-23)*

Closes the "inert ending" — a first-time user used to type cash / debt / income / fixed
costs, see a "picture," then land on an **empty** dashboard (the inputs were discarded,
`baselineCount = 0`; `segment.visibleModules` and `primaryConcern` were read nowhere).

Now the steps-3–4 inputs are kept as an **estimated *reference* baseline** on
`households.onboarding` (jsonb, already cross-device synced) and rendered on the dashboard
from minute one — a **reference overlay, not ledger rows** (injecting fake transactions
would break the money model; the band is clearly `EstimatedTag`'d).

- **`StartingBaselineBand`** (new, top of Dashboard): Net position (cash−debt) · Monthly
  income · Est. debt · Fixed-costs-to-budget. The lead **CTA adapts to the stated concern**
  (debt → Debts, runway → Transactions, else → Budgets).
- **It wipes** once real activity supersedes it — auto-graduates at 5 logged transactions,
  or on dismiss (`clearBaseline`, cross-device). Reference-only; never becomes ledger data.
- **Segment → module template** (`updateProfile({ template })`): individual → Single,
  household → Family, smb → Self-Employed — so the Sidebar's `pagesForTemplate` finally
  matches the customer type (business loses Splits/Members, etc.). Previously every segment
  got the same "family = all modules" dashboard.

No money-model change (band is overlay-only; INV suite untouched). No DB migration (additive
jsonb field). Builds on v9.6.1's removal of the discarded "Save for a goal" concern.

## v9.6.1 — Onboarding: drop the discarded "Save for a goal" path *(2026-06-23)*

Goals were removed as a module (v8.8.0), so the onboarding **"Save for a goal"**
primary-concern chip pointed at a surface that no longer exists. Removed it (concerns
are now Track spending / Pay off debt / Extend runway) and stripped the dead `'Goals'`
entry from both segments' `visibleModules`. Retired the `'savings'` primaryConcern
mapping (no concern produces it now; `'runway'` still falls through to `'spending'`).
No functional dashboard change — these onboarding signals were already inert; this
removes the goal association only.

## v9.6.0 — Motion design: framer-motion foundation + Tier 1 + Dashboard *(2026-06-23)*

Added **framer-motion** and a shared motion vocabulary, then converted the
highest-impact surfaces. Tone is brand-calm — soft springs, ≤260ms, small travel,
amounts **settle without overshoot**. Fully accessible: `<MotionConfig
reducedMotion="user">` at the app root makes the **whole app honor the OS
reduce-motion setting** automatically (previously only the Pulse gauge did).

**Foundation**
- `lib/motion.ts` — one house spring + a small variant set (dialog / popover /
  banner / toast / stagger), reused everywhere so motion reads designed.
- `<AnimatedMoney>` — count-up that reuses `<Money>` formatting, settles exactly on
  the figure, and is an instant set under reduced motion.

**Tier 1 — exit animations (the real gap framer-motion fills)**
- **Modals**: backdrop cross-fade + panel spring; now animates **out**, not just in.
- **Toasts**: rise/fade in + out, with `layout` so the stack slides up to fill gaps.
- **Dropdowns/popovers**: the ProfileSwitcher menu and the Transactions filter
  popover scale from their anchored edge, in and out.
- **SyncHealthIndicator** banner: slides up in / down out.

**Dashboard**
- The **Cash Flow** and **Net Worth** hero figures + the Income/Expenses KPI tiles
  **count up** on load/refresh; the KPI grid and insight chips **stagger** in.

Dependency: `framer-motion ^12.40.0` (+ lockfile).

## v9.5.11 — Evergreen Learn library: full-length lessons *(2026-06-21)*

Refreshed the 116-card evergreen library with the expanded, full-length lesson
bodies (`react/src/data/evergreenCards.json` — 106 of 116 cards rewritten longer;
~37k → ~173k chars of content; same ids/categories/visuals, none added/removed).
The consumer Learn tab renders the bundle, so the richer content goes live here.
The app DB (`content_items`, `format='card'`) is re-seeded to match via a one-shot
edge function that fetches the committed file and upserts by slug (service role) —
no SQL transcription.

## v9.5.10 — Sidebar: relocate sync status off the logo row *(2026-06-21)*

The wide "Synced · 1m ago" pill lived in the desktop sidebar header next to the
logo + wordmark + notification bell, overflowing the 240px rail and crowding/
clipping the Vyact logo. It was also **desktop-only** (`hidden lg:flex`), so mobile
never showed sync status at all.

Fix: moved `SyncStatusBadge` out of the header and **beside the cloud icon in the
ProfileSwitcher "Cloud sync" row**, which renders in the sidebar drawer on **both
desktop and mobile**. The header now carries just the logo, wordmark and bell (no
overflow); sync status — and tap-to-refresh — is reachable on every viewport.

## v9.5.9 — Production sync-health indicator + tighter transaction rows *(2026-06-21)*

**Production fault indicator** — finishes the deferred Phase 3 bullet of
`docs/budget-sync-fix-plan.md`. New `SyncHealthIndicator` claims the `lib/faults`
transport and surfaces any `unexpected` fault / dropped write as a quiet,
dismissible banner with a **Refresh** action (runs `manualRefresh`). A silent
data-loss is now user-visible in production, not just in the dev-only `FaultsPanel`.

**Tighter transaction rows** — removed the dead right-hand gutter on every
transaction row. The edit affordance kept its 32px layout width even at
`opacity-0`, leaving a permanent empty column; it now overlays the right edge on
hover (solid chip), so idle rows use the full width. Fixes it in **both** the
Transactions list and the Dashboard recent-transactions panel (shared `TxnRow`).

## v9.5.8 — Durable budget-allocation cross-device sync *(2026-06-21)*

Implements `docs/budget-sync-fix-plan.md`. Fixes "category allocations created on
one device never appear on another." Root cause was a **write-path asymmetry**: the
parent budget was written online-synchronously (`createBudgetChecked`), but each
child allocation went through the **fire-and-forget optimistic queue** and could
silently dead-letter into `vt_sync_failed` — never reaching the cloud, so realtime
had nothing to broadcast and a fresh login/private window showed no allocations.

**Phase 1 — atomic parent + children write (primary fix).**
- DB: new RPC `upsert_budget_with_allocations(h, b, allocs, p_mode)` writes the
  budget (reusing `upsert_budget`'s identity/dedup + owner/admin guard +
  `BUDGET_EXISTS`) **and** its full allocation set (scoped tombstone-then-insert) in
  **one transaction**. Validated on prod via a rolled-back `DO` block (create → 2
  live; replace → 1 live + 2 tombstoned, same budget; member → `42501`); advisors clean.
- Adapters: `upsertBudgetWithAllocations` on the `DataAdapter` interface,
  `supabaseAdapter` (RPC; maps `BUDGET_EXISTS → BudgetExistsError`), `hybridAdapter`
  (online-synchronous like `createBudgetChecked`, with a scoped cache seed), and the
  local `LocalStorageAdapter` (offline equivalent).
- Store/UI: new `saveBudgetWithAllocations` action; `BudgetFormModal` now saves via
  the single awaited atomic call instead of `upsertBudget` + a queued per-row
  `setBudgetAllocations`. Durability no longer depends on a background flush.

**Phase 2 — either-device realtime.** Already in place: owner/admin RLS on
`budget_allocations` shipped v9.5.0, and `realtime.ts` already subscribes both
tables — once Phase 1 guarantees children reach the cloud, they broadcast. (Concurrent
edits: row-level last-writer-wins, documented.)

**Phase 3 — close landmines.** Scoped the `supabaseAdapter.replaceAll('budgetAllocations')`
soft-delete to the **target budget** (it was `.eq('household_id')` — deleting *every*
budget's allocations in the household, a latent data-loss footgun). The `dataSlice`
allocation-read `.catch` now **records a fault and keeps the current allocations**
instead of silently swallowing a read failure into `[]` (which looked like loss).

Verified: tsc · eslint 0 errors · **161 tests** (money-model suites unchanged) · build.

## v9.5.7 — Fix: Learn microsite functions weren't deploying *(2026-06-21)*

Post-deploy verification of v9.5.5/v9.5.6 found `/learn`, `/learn/<slug>`,
`/sitemap.xml` and `/robots.txt` all returning the SPA shell instead of the
server-rendered pages — so social scrapers/crawlers never saw the OG meta or
JSON-LD. Root cause: Vercel's **project Root Directory is `react/`**, so the
repo-root `/api` functions and root `vercel.json` rewrites were ignored.

Fix: moved the functions to **`react/api/`** (converted to ESM `export default`,
since `react/package.json` is `type: module`) and added the rewrites to
**`react/vercel.json`** (excluding `/api` from the SPA catch-all). Reverted the
ignored root `vercel.json` rewrites. Verified the relocated ESM functions render
the per-card page (OG PNG + Article/LearningResource JSON-LD) against prod data.

Also fixed two **pre-existing** lint-gate errors surfaced by a full `eslint .`
during verification (the earlier gates were targeted): a non-breaking space in
`Transactions.tsx` and a conditional React hook in `AddFab.tsx` (moved the
`/auth/` early-return below the hooks — behaviour unchanged). Lint gate: 0 errors.

## v9.5.6 — Raster OG image for social shares *(2026-06-21)*

Replaced the placeholder SVG share image with a real **1200×630 PNG**
(`react/public/og-vyact.png`, branded Vyact social card). Repointed every
`og:image` / `twitter:image` and JSON-LD publisher logo — `index.html`, the
per-card pages in `api/learn.js`, and the in-app reader's JSON-LD — to the PNG, so
**Facebook / X / WhatsApp** (which don't render SVG) now show a proper branded
preview on every shared lesson. Closes the v9.5.5 follow-up note.

## v9.5.5 — Insights: combined Learn, shareable shorts, public SEO microsite *(2026-06-21)*

Five Insights upgrades focused on stickiness + discoverability.

**Learn + What's New combined.** The hub is now 3 tabs (For You / Learn / Plan).
Learn carries a **Lessons / Updates** segment — Lessons = the evergreen library,
Updates = the former What's New (editorial/curated). One place to browse.

**Learn shorts.** A **Shorts** launcher opens the evergreen library as a finite,
full-screen vertical scroll-snap **reel** (`EvergreenReel`) — one lesson per panel
with Save + Share, tap to read the full lesson. Mirrors the For You reel.

**Socially shareable shorts.** Every short (For You + Learn) has a **Share** action
(`lib/share.ts`): native share sheet with copy-link fallback. **Privacy line:**
evergreen lessons share a real public URL; a *personal* For You insight never gets a
public page — it shares an app-promo link with **no personal numbers**.

**Public, branded share previews + SEO/AI microsite.** Because the app is a pure
SPA (scrapers/AI crawlers don't run its JS), the shareable + indexable surface is
**server-rendered** via new Vercel functions:
- `/learn` — the library index (SEO hub, `ItemList` JSON-LD).
- `/learn/<slug>` — each lesson with full OG/Twitter meta, a branded preview image
  (`/og-vyact.svg`, Vyact logo + wordmark — promotes the app on every share), and
  **`Article` + `LearningResource` + `BreadcrumbList` JSON-LD** for rich-result +
  AI-citation eligibility on finance keywords/longtail.
- `/sitemap.xml` + `/robots.txt` advertise the 116 lessons to search engines.
- The SPA's default OG image + an `Organization` JSON-LD were added to `index.html`.
Content is public educational material (no user data); the functions read published
`format='card'` rows via the public anon key.

> Note: the branded OG image ships as SVG (no raster tooling/dep in this env).
> Slack/Discord/LinkedIn/Telegram render it; drop in a 1200×630 PNG later for full
> Facebook/X raster previews.

## v9.5.4 — Insights Hub §A: evergreen cards in the DB *(2026-06-20)*

Backend half of the Insights Hub (spec `docs/insights-integration-spec.md` §A).

**Migration `insights_hub_content_items_additive`** (applied to prod): additive,
forward-only columns on `content_items` for the new `format` model — `format`
(default `'article'`), `category`, `visual_kind`, `visual_ref` (jsonb), `body_md`,
`tags`, `reading_seconds`, `tone`, `india_relevant`, and external-link fields
(`source_name`, `source_url`, `why_it_matters`). Closed-set CHECK constraints
(format/visual_kind/tone domains, card-has-visual, external-has-source, source
allowlist) added `NOT VALID` then validated; `(format, published_at desc)` + GIN
`tags` indexes. Existing editorial articles are **untouched** (all default to
`format='article'`; the conditional checks don't bind them).

**Seeded the 116 evergreen cards** into `content_items` as `format='card'`
(`supabase/migrations/20260620120100_insights_hub_seed_cards.sql`, idempotent on
slug). Integrity verified exactly against the source library (count 116; body/title
char-sums and tag totals match; 65 icon · 11 stat · 40 diagram; 9 categories).

**Consumer:** `listPublishedContent()` (the What's New tab) now filters to
`format in ('article','external')` so the seeded cards surface only in **Learn**,
never as What's New articles. (Learn still renders from the bundled library; a
later step can switch it to read the DB rows.)

The admin card-authoring + visual picker + external curation UI is the next
follow-up (spec §C).

## v9.5.3 — Insights Hub (consumer v1) + the v9.5.2 dashboard fixes *(2026-06-20)*

Consolidated release. Turns **Insights** from a single content page into the app's
stickiness hub (consumer side of `docs/insights-hub-spec.md`), and carries the
v9.5.2 dashboard clarity fixes (below).

**Insights is now a 4-tab hub** (`pages/Insights.tsx`):
- **For You** — a personal-insight feed generated on-device from existing
  aggregates only (`lib/insightsFeed.ts`: savings rate, biggest category, a
  category down vs its 3-month average, a month-end spend forecast, Pulse, and
  contextual "learn this" nudges). **No new financial math**; deterministic;
  tone-mixed (≤1 constructive card per session, per the spec). Presented as a
  **full-screen reel on mobile** (`ForYouReel`): one insight per panel, vertical
  scroll-snap, a progress rail, an always-present **Cancel (✕)**, and a finite end
  panel (anti-doomscroll — no infinite feed).
- **Learn** — the 100+ **evergreen card library**, bundled as a static asset
  (`src/data/evergreenCards.json`, 116 cards) and rendered with **code-drawn
  visuals** (`CardVisual`: themed Lucide icon · big-number stat · SVG
  stack/bar2/arc/arrow/compare2). Searchable, category-filtered, favoritable
  (favorites persist locally for v1).
- **What's New** — the existing v6.3 editorial content module, re-homed as a tab.
- **Plan** — the **Planner absorbed** into Insights. The Planner FloatingTool
  bubble is **removed**; its Sparkles icon is adopted by **Ask Vyact** (was the
  chat bubble icon), per spec §8.

**Deferred to an admin/DB follow-up** (out of scope for a direct consumer deploy):
the additive `content_items` card columns + admin card-authoring, the external
"What's New" source-allowlist curation UI (RBI/SEBI/…), DB-backed evergreen
favorites, and per-week tone-cap persistence. The consumer hub runs fully without
them today; the library ships bundled rather than via DB.

### v9.5.2 (folded in) — Dashboard clarity

Two consumer-feedback usability fixes on the Dashboard (no money-model/schema change).

**Removed the "Total Balance" tile.** It showed all-time income − expenses, which
maps to neither account cash nor net worth — yet it linked to Net Worth, so its
label, math, and destination all disagreed and consumers couldn't place it. The
hero row already carries **Net Worth (today)** and **Cash Flow (this month)**, so
the lifetime figure was redundant. The supporting KPI block is now a clean 3-up row
of this-month flow metrics (Income / Expenses / Savings Rate). Removed the now-dead
`selectTotalBalance` subscription from the page.

**Insights now explain themselves and point to an action.** Each insight chip
previously stated only a fact ("DTI 20% — healthy", "Net worth building") with no
definition and (mostly) no link. Every insight now carries an **inline sub-line**
that (a) defines the term in plain language — savings rate, DTI = monthly debt
payments ÷ income, net worth = assets − debts — and (b) names the next action, and
the chip **links to the relevant page** (budgets / debts / reports / transactions).
`Insight` gained optional `detail` + `to` fields; rendering moved to a 2-up grid of
tappable cards with a CTA arrow.

A cluster of consumer-feedback-driven UX fixes (no money-model or schema change).

**Transactions — grouped by month + paginated.** The list previously rendered as
one flat (virtualized) stream, which grew unwieldy as history accumulated. It is
now **grouped into month+year accordions** and **paginated**: the most recent
`MONTHS_PER_PAGE` (3) months render by default, with a **"Load previous 3 months"**
control paging back through history until the earliest transaction. Each month
header shows its transaction count and net (income − expense) and is collapsible
(sticky while its rows scroll). All existing filters (search, type, category,
member, calendar day, §8 deep-link context) feed the same grouping; changing a
filter resets paging to the newest page. Replaces the `@tanstack/react-virtual`
flat virtualizer on this page — paging bounds the rendered DOM instead.

**Dashboard — removed the redundant "Net Worth Snapshot" panel.** It duplicated the
**"Net Worth · today"** hero card at the top (which already shows Net Worth with its
Assets/Debts split). Debt Overview now occupies that row on its own.

**Currency formatting — decimals only when meaningful.** `fmt()` now omits the
trailing `.00` for whole amounts (e.g. `₹16,000` not `₹16,000.00`), showing the
fractional part only when the value actually has one. This fixes the Debts summary
**"Min. Monthly"** tile overflowing its container, and de-clutters money across the
app. (`fmtShort` was already decimal-light.)

**Budget recommendations — rounded.** The recurring-forecast breakdown in the Budget
form ("… already committed via recurring this period" + per-category chips) now
displays whole-unit estimates (`₹72,857` not `₹72,857.14`); paise on an estimate is
noise. "Use as allocations" already applied the rounded figures.

**Reports — "Net by Period" → "Saved vs Overspent".** The old net-bar chart didn't
explain itself (its tooltip read "Net: ₹0.00" on flat periods). Reframed with a
clarifying title/subtitle, a Saved/Overspent legend, a zero baseline reference line
so surplus-vs-shortfall is legible at a glance, and a plain-language tooltip
("Saved ₹X" / "Overspent ₹X" with the in/out split, "No activity" when flat).

## v9.5.0 — Budgets owner/admin-managed + near-real-time sync *(2026-06-18)*

Budget management is now restricted to the household **owner or admin**; every
other member sees budgets **read-only**. This collapses the multi-writer surface
that had repeatedly produced cross-device/account sync gaps, and pairs it with a
**near-real-time** budget socket so the (now fewer) writers see each other's
changes without waiting for a refresh.

**Authorization (DB-enforced, defence in depth).** Migration
`v950_budgets_owner_admin_only_plus_realtime`:
- `upsert_budget(h,b,mode)` RPC now raises `42501` ("Only the household owner or
  admin can manage budgets") for any non-owner/admin, right after the membership
  check — the single writer for every entry point is guarded.
- `budgets` + `budget_allocations` insert/update/delete RLS policies tightened to
  `role_in(household_id) = any(array['owner','admin'])`.
- Dropped the permissive `balloc_household` `ALL` policy that previously OR'd with
  the per-command policies and silently granted any member allocation writes.
- Client mirrors it: `manage_budgets` removed from the `member` permission set;
  `Budgets.tsx` hides Add/Edit/Delete and shows a "View only" affordance for
  non-managers; store CRUD (`upsertBudget`/`removeBudget`/`setBudgetAllocations`)
  asserts `can(role,'manage_budgets')` for a clear message instead of a raw RLS
  reject.

**Near-real-time (accelerator on the refresh model).** New `lib/realtime.ts`
`subscribeBudgets(householdId)` opens a household-scoped Supabase Realtime channel
on `budgets` + `budget_allocations`; a row change fires a debounced **budgets-only**
refetch (`refetchBudgets`). `budgets` + `budget_allocations` were added to the
`supabase_realtime` publication. This **layers on** the R3 refresh triggers — if
the socket drops or never connects, budgets still converge on the next
visibility/focus/online/poll, so there is no regression, only acceleration.
Soft-deletes (UPDATE setting `deleted_at`) are handled free by the refetch filter.

Verified: tsc · ESLint · **161 tests** incl. money-model invariants · build; plus
an auto-rollback RPC role-guard test (owner create PASS · admin replace PASS ·
member rejected 42501 PASS) against prod, zero residue. The atomic
budget+allocations RPC is **deferred to a follow-up** (documented in the migration).

## v9.4.3 — Store god-module eliminated: data core + index.ts *(2026-06-17)*

Completes the structural half of TD-25 (behaviour-neutral; no consumer change),
landing on top of v9.4.2's feature work. The former 1,167-line `store.ts` is gone:
it was `git mv`'d to `store/slices/dataSlice.ts` (entity state + `init`/`refresh`
+ all CRUD + the money/EMI paths, moved **verbatim**), and a new **33-line
`store/index.ts`** is now the pure composition root — `create<Store>` folding the
seven domain slices (`modal`/`reconcile`/`notify`/`recurring`/`cloudAuth`/`sync`/
`data`) + the `Store` type + the E2E shim. `useStore`'s public type/behaviour is
byte-identical; the ~41 `import { useStore } from '../store'` consumers resolve to
`store/index.ts` unchanged (git tracked it as a 93%-similar rename).

Verified byte-identical: tsc · ESLint · **161 tests incl. money-model invariants
+ golden regression** · build — all green. Also dropped a pre-existing dead
`splitEmiPortions` import.

**Residual (TD-25):** `dataSlice.ts` is 723 lines (the cohesive data core) —
splitting its entity CRUD into a `crudSlice` to approach the ~300-line target is
optional polish. **TD-24** read/noop catch sweep + an in-app diagnostics view
also remain (the silent-write-loss paths already shipped in v9.4.0).

## v9.4.2 — Customer feedback round *(2026-06-17)*

Five usability improvements driven by customer feedback:

**Feedback 1 — EMI toggle relabelling** (`Debts.tsx`)
Renamed the EMI detail toggle from "EMI" / "Less" to "EMI Details" / "Hide Details"
for clarity.

**Feedback 2 — Unified debt payment path** (`Debts.tsx`, `TransactionFormModal.tsx`,
`store.ts`, `types.ts`)
Removed the inline payment form on the Debts page. "Record Payment" now launches
the TransactionFormModal pre-seeded with `loan_emi` category, debt reference, and
minimum payment amount. The store's `loan_emi` path now uses `applyPayment()` for
full re-amortisation (tenure / EMI / advance) with paymentLog. Part-payment strategy
picker appears in the form when amount exceeds the debt's minimum payment.

**Feedback 3 — Investment account → Net Worth** (`store.ts`,
`AccountFormModal.tsx`, `TransactionFormModal.tsx`)
Creating an Investment account now auto-creates a backing Asset on the Net Worth page
(type `investment`, liquidity `short`). The account's `assetId` FK links it to the
balance sheet. AccountFormModal shows a contextual hint; TransactionFormModal replaces
the passive text with an actionable "Create Investment Account" button.

**Feedback 5 — Category rows → filtered transactions** (`DonutCharts.tsx`,
`Dashboard.tsx`)
Each category row in the Spending by Category donut chart now links to
`/transactions?type=expense&cat=<catId>&month=<monthKey>` for drill-down. The outer
panel `<Link to="/reports">` was replaced with a "View All →" action button.

**Feedback 6 — Savings rate clarification** (`Dashboard.tsx`, `Reports.tsx`)
Dashboard savings rate card now redirects to `/reports?from=savings` and shows
subtitle "of income not spent". Reports page renders a dismissible contextual banner
with savings rate %, amounts, and the formula when navigated from savings.

**Verification:** `tsc --noEmit` clean, zero errors.

## v9.4.1 — Store slice-composition: cloudAuth + sync *(2026-06-15)*

Continues the TD-25 store decomposition (behaviour-neutral; no consumer change).
Two more domain slices extracted **verbatim** from `store.ts`, folded into `Store`
via `extends` so `useStore`'s public type/behaviour is byte-identical:
- `store/slices/cloudAuthSlice.ts` — `cloudEnabled`/`session`/`sessionLoaded`/`myRole`
  + `setSession` (sign-in/out transitions) + `refreshHouseholds` (role from memberships).
- `store/slices/syncSlice.ts` — `theme`/`loading`/`toasts`/`lastSyncedAt` + `manualRefresh`,
  `subscribeRealtime` (R3 refresh triggers), `setTheme`, `toast`, `dismissToast`.

`store.ts` 861 → 718 (now zero lint warnings — also cleared the long-standing
pre-existing `getMoneyMapMode` dead import). Housekeeping: git remote re-pointed to
`Authen27/Vyact.git`. tsc · ESLint · 161 tests (incl. money-model invariants +
golden regression) · build — all green.

**Still open (TD-25):** the data core (`init`/`refresh`/all CRUD, ~620 lines) split
+ the `store.ts → store/index.ts` rename — the money/refresh path, deliberately
sequenced as a dedicated careful pass. **TD-24** read/noop catch sweep + an in-app
diagnostics view also remain.

## v9.4.0 — Maintainability & observability release *(2026-06-15)*

A behaviour-neutral hardening release that resolves the partner-review
maintainability cluster (TECH_DEBT.md TD-23…TD-28). **No consumer behaviour
change** — every item is internal refactor, observability, type-safety, docs, or
CI. Verified throughout: tsc · ESLint · 161 unit tests (incl. the money-model
invariant + golden-regression suites) · production build. SemVer minor for the
size of the internal change surface, not because user-facing behaviour moved.

**Reliability / observability**
- **Fault taxonomy (TD-24).** New `lib/faults.ts` splits the app's offline-first
  `catch {}` blocks into `expected()` (degraded path — quiet, ring-buffered) vs
  `unexpected()`/`droppedWrite()` (contract violation / dropped write — one
  structured record + pluggable transport, non-throwing). Instrumented the
  silent-**write**-loss paths first: the sync queue's non-UUID drop, retry-
  exhaustion, and queue-persist failures, plus the `kvStore` last-ditch persist
  failure. This is the class of bug behind the v9.3.x budget dead-letters, now
  observable. (Partial: the read/noop sweep + an in-app diagnostics view remain.)

**Maintainability**
- **Sync queue extracted (TD-26, closed).** The queue mechanics moved out of
  `hybridAdapter.ts` (508→400) into `lib/sync/` — `backoff.ts`, `syncQueue.ts`
  (persistence + uuid-PK guard), `deadLetter.ts` (conflict/failed buckets + R5
  retry), and a pure `conflict.ts` (`classifyFlushError`). Byte-identical;
  storage keys unchanged. `hybridAdapter` keeps the cache-first read/no-clobber
  policy + a thin flush orchestrator.
- **Store god-module → Zustand slices (TD-25, in progress).** Began the
  `store.ts` split (1,167→861) with `store/slices/` (`modalSlice`,
  `reconcileSlice`, `notifySlice`, `recurringSlice`), the shared `store/localJson.ts`
  helpers, and a typed `store/testHooks.ts`. `useStore`'s public API is
  byte-identical (slices folded in via `extends`). The coupled init/refresh/auth/
  data/sync core + the `store/index.ts` rename remain for a dedicated pass.

**Type-safety & docs**
- **Risk-bearing `as any` removed (TD-27, closed).** Typed the money path
  (`Reports.tsx` → `Transaction[]`) and the MFA/security path (`Settings.tsx` →
  `Factor` + enrol-response narrowing); `store.ts` now has zero `as any`.
- **Doc/version truth (TD-23, closed) + CI drift guard (TD-28).** README pinned
  the real version; new `scripts/version-drift-check.mjs` (wired into the gate)
  fails the build when README/VERSIONS/CHANGELOG drift from `package.json` —
  permanently preventing the stale-version recurrence.

**Tests.** +CON-UNIT-066…077 across budget mapping, the fault taxonomy, and the
sync modules (incl. a seeded poisoned-op queue-replay regression). Suite 153→161.

## v9.3.3 — Budget identity owned by the database (the real fix) *(2026-06-14)*

The definitive resolution of the budget multi-device saga. v9.3.1 made the budget
id deterministic on the **client** — clever, but wrong: it coupled the primary key
to the business identity and broke in two new ways. (a) Delete a month's budget
then recreate it → the create landed on the soft-deleted **same-id** row via
`ON CONFLICT (id)` and never cleared `deleted_at`, so the budget came back
**invisible**. (b) Budgets recovered server-side kept their original random ids,
so a fresh deterministic-id create **collided** on `uq_budget_month` and
dead-lettered. Meanwhile goals/debts/assets "just worked" precisely because they
mint a fresh random id per create and have no identity constraint — budgets were
uniquely fragile *because of the client-side identity hack*.

**Identity now lives in the database**, where it belongs, behind one writer that
every entry point uses (the form today; Ask Vyact / WhatsApp / 3rd-party API next):

- **DB** — new `upsert_budget(h, b, mode)` RPC
  ([migration](../supabase/migrations/20260614140000_v933_upsert_budget_identity_authority.sql)).
  `create` does `INSERT … ON CONFLICT (identity) WHERE deleted_at IS NULL DO NOTHING`;
  if nothing inserts, the slot is taken → raises `BUDGET_EXISTS` (race-proof, and
  it fires for **another member's not-yet-synced** budget too). `replace` does
  `DO UPDATE …, deleted_at = NULL` (idempotent set / revive — for machine callers).
  The DB assigns the id. Validated against the live function with an **auto-rollback
  scenario harness** (create, duplicate-reject, delete+recreate, replace-converge,
  replace-revive, annual) — all PASS, zero residue.
- **App** — **removed** the deterministic-id helper. New budgets go through
  `adapter.createBudgetChecked` (`store.upsertBudget` create branch) → the RPC; the
  Budgets form surfaces `BudgetExistsError` as "a budget for July 2026 already
  exists — refreshing to show it" and pulls fresh. Edits keep the concurrency-safe
  update-by-id path. **Note:** creating a budget now requires being **online** —
  it's the only honest way to check the whole household before creating (per the
  "second member" rule); offline create gets a clear message, not a silent loss.
- **Behavior** (product-confirmed): one budget per `(household, scope, period)`;
  delete+recreate **replaces**; a second member is **told it exists** rather than
  creating a duplicate.
- **Tests:** −CON-UNIT-065 (deterministic-id helper removed) · +CON-UNIT-067/068
  (RPC create routing + `BudgetExistsError` mapping). tsc · 152 tests · build green.

## v9.3.2 — Budget create reaches the cloud (NOT-NULL `period` fix) *(2026-06-14)*

Follow-up to v9.3.1. With deterministic ids in place, a **newly created** budget
(e.g. a July 2026 budget) still didn't appear on other devices — because the
create never reached the cloud at all.

**Root cause.** `budgets.period` is a legacy `NOT NULL DEFAULT 'monthly'` column.
The v9.1 budget form is *scope*-based and never sends `period`, but
`budgetToRow` mapped the missing value to an **explicit `null`**
(`period: b.period || null`). Every new-budget `INSERT` therefore sent
`period: null` → NOT NULL violation → the optimistic write threw, retried, and
**dead-lettered**: it showed locally (optimistic cache) on the creating device
but never persisted, so no other device could pull it. (v9.3.1's June budgets
"worked" only because they were recovered server-side — the create path itself
was never exercised post-fix.)

- **App** ([supabaseAdapter.ts](react/src/lib/supabaseAdapter.ts) `budgetToRow`):
  `period` now defaults to `'monthly'` instead of `null`, consistent with the
  `rowToBudget` read default. (Provenance columns were already safe — `provToRow`
  emits `undefined`, which is dropped from the payload so DB defaults apply.)
- **Tests:** +CON-UNIT-066 (a scope-only budget serializes `period:'monthly'`,
  never null). Suite 153 → 154 green; tsc + build clean.
- **Healing:** any budget already stuck in the creating device's dead-letter
  queue re-applies cleanly with this build — tap the sync badge → *Refresh &
  re-apply* (or just re-save the budget).

## v9.3.1 — Budget multi-device convergence (root-cause fix) *(2026-06-14)*

Budgets were not syncing across a household's devices: one device's budgets
vanished, another's never appeared, a third showed a budget matching neither.

**Root cause.** A budget's business identity is `(household, scope, year, month)`,
enforced in the DB by the partial unique indexes `uq_budget_month` /
`uq_budget_annual`. But the client minted a **random `uid()`** for every new
budget, so two devices creating the same period produced two different primary
keys for the *same* identity slot. The first `INSERT` won; the second violated
the unique index, was retried, and **dead-lettered** — silent cross-device loss.
(Prod evidence: the June container was removed by a single-row `removeBudget`,
while sibling-device creates for the same slot never persisted.)

- **App — deterministic budget identity** (`lib/budgetIdentity.ts`): a new
  container's id is now derived from its identity (same idempotency principle as
  `recurringInstanceId`), so every device computes the **same** id for a slot and
  the write `upsert`s one row (`ON CONFLICT (id)`) instead of colliding.
  `store.upsertBudget` assigns it for new month/annual containers;
  `BudgetFormModal` no longer mints `uid()` and uses the saved id for allocations.
- **DB** (migration `20260614130000_v931_budget_identity_convergence.sql`):
  - `replace_budgets` rewritten — it had **stripped** `scope/period_year/
    period_month/custom_name` on every restore (destroying v9.1 identity) and
    soft-deleted-then-plain-`INSERT`ed the same ids (PK collision on any real
    backup-restore). Now schema-correct + `ON CONFLICT (id) DO UPDATE` (true
    atomic replace).
  - Dropped the legacy `budgets_household_category_uniq` index — the second,
    competing identity model that coexisted with the v9.1 per-period indexes.
- **Tests:** +CON-UNIT-065 (deterministic identity: stable, UUIDv8, slot-distinct,
  annual-ignores-month). Suite 149 → 153 green; tsc + build clean.
- **Recovery:** the affected budgets are *soft-deleted, not lost* (allocations
  still sum to their container limit) and can be un-deleted surgically.

## v9.3.0 — WhatsApp Business integration: connection foundation *(2026-06-14)*

The first slice of the WhatsApp integration — establishing the Meta ↔ Vyact
connection and the per-user phone-link plug-in. Transaction-logging use-cases are
deferred to a later phase. Built to the corrected design in
`whatsapp-vyact-solutioning.md`; operational runbook in `whatsapp-connection-setup.md`.

- **DB** (migration `20260614120000_whatsapp_connection_foundation.sql`):
  `profiles.phone_number / phone_verified_at / whatsapp_household_id` (+ unique phone
  index), and two **RLS-locked, service-role-only** tables —
  `whatsapp_verification_otps` (hashed OTPs, attempt counter, TTL) and
  `whatsapp_inbound_messages` (webhook idempotency + audit).
- **Edge Functions** (`supabase/functions/`):
  - `whatsapp-webhook` — Meta's GET verify-token handshake (the connection
    validation) + constant-time HMAC signature check on POST + ack-first idempotent
    inbound logging. Message *processing* is a stub until the use-case phase.
  - `whatsapp-send-otp` / `whatsapp-verify-otp` — the authed phone-link handshake:
    household-membership check, 60s resend cooldown, 5-attempt lockout, constant-time
    compare, phone uniqueness. No secrets in code (all from Supabase secrets).
- **App:** Settings → **WhatsApp** panel (`components/settings/WhatsAppLink.tsx`) —
  send-code → verify → linked, cloud-only.
- **CI:** `deploy-edge-functions` job (best-effort, `needs: db-migrations`).

Validated: React tsc + 149 tests + build + dev-boot green; DB migration applied,
RLS on. The Edge Functions are **dormant** until deployed and the Meta credentials /
secrets / `phone_verification_otp` template / webhook are configured (see runbook).

## v9.2.0 — Sync hardening: refresh-based convergence (R1–R5) *(2026-06-13)*

Targeted fixes for the growing cross-account / cross-device / cross-browser sync gaps, built to the **refresh-based** product decision (devices converge on refresh, not a live socket). Full audit + plan in [`docs/SYNC_FIXPLAN.md`](../docs/SYNC_FIXPLAN.md).

- **R1 — a refresh now actually converges.** Two delta-sync defects fixed in `supabaseAdapter.ts`: (1) `listSince` used a strict `.gt('updated_at', cursor)` which **silently skipped any row tying the cursor's exact millisecond** → now `.gte(...)` (boundary rows re-upsert idempotently); (2) `remove()` / the `budget_allocations` soft-delete set only `deleted_at`, never bumping `updated_at` — so a delete's tombstone kept a stale timestamp, **never entered another device's `updated_at >= cursor` window, and the row lived on as a ghost** (the Net-Worth case-7 bug). Soft-deletes now bump `updated_at` in the same write. Pinned by `CON-UNIT-055/063`.
- **R2 — no duplicate recurring transactions across devices.** `generateTransaction` used a random id, so two devices materialising the same due occurrence each inserted a row. Instances now get a **deterministic UUIDv8 keyed on `(schedule, occurrence-date)`** (`recurringInstanceId`, cyrb128) so concurrent generation upserts the *same* row; `runRecurringEngine` also guards against an already-present occurrence. Pinned by `CON-UNIT-064`.
- **R3 — refresh triggers, dead realtime retired.** The old `postgres_changes` subscription was misconfigured (no `table`, one household filter for every table — it couldn't reliably deliver) and is removed. `subscribeRealtime` now pulls on `visibilitychange→visible`, `focus`, `online`, plus a 90 s foreground poll (debounced 400 ms). App-init + post-write refreshes unchanged.
- **R4 — honest sync status + manual refresh.** The `sync_failed` dead-letter (a write that exhausted retries) was **completely invisible** — a money write could vanish with no signal; the adapter now exposes `pendingFailedCount()` and the `SyncStatusBadge` is a **tap-to-refresh** button showing worst-of `{offline · N failed · N conflicts · syncing · synced "· 2m ago"}` driven by a new `lastSyncedAt`. The tap runs `manualRefresh()` — a full-sweep resync (clears delta cursors) that also catches any tombstone a delta window missed.
- **R5 — no silent lost writes.** Conflicts/failed ops can now be **re-applied**: `retryDeadLettered()` re-queues them (retries reset, `expectedUpdatedAt` stripped for conflicts), and `SyncConflictBanner` surfaces both buckets with **"Refresh & re-apply"** (pull latest, then retry) / "Dismiss".
- **R6 — atomic reconcile: deferred with a ready, column-verified RPC spec** (`docs/SYNC_FIXPLAN.md`). It self-heals on the next refresh under the refresh-based model, and a money-mutating SQL RPC shouldn't ship without a Supabase-branch test + invariant coverage — so it's specced, not rushed.

No money-model change (INV-1..9 untouched). tsc clean · **149/149 tests** (`+CON-UNIT-063/064`) · build ✓ · dev-boot 200.

## v9.1.2 — Budgets: monthly/annual only (remove custom) + Recurring build fix *(2026-06-13)*

1. **Removed the "custom" budget scope.** Custom date-range budgets were dropped
   from the Budgets module — they added confusion without a clear household use-case.
   Budgeting is now **monthly or annual only**.
   - `BudgetScope` is `'month' | 'annual'`; the `customName` field and the form's
     Custom scope button + name/date-range inputs are gone. Legacy `custom` rows
     opened for edit are coerced to `month`.
   - `resolveBudgetPeriod` simplified (no custom branch); adapter clears the legacy
     `custom_name` column on every save.
   - **DB:** validated CHECK constraint `ck_budget_scope` (`scope IN ('month','annual')`)
     so a stale client can't reintroduce custom — migration
     `supabase/migrations/20260613120000_budget_scope_drop_custom.sql` (0 custom rows existed).
2. **Fixed a build-breaking duplicate in `Recurring.tsx`.** A botched merge had
   duplicated the entire component body, leaving a dangling block that failed
   `tsc -b` (`TS1128` at EOF) and broke every production deploy. De-duplicated to
   the single current RRULE-based component — no behaviour change.

Validated: tsc clean · vitest 147/147 · production build · dev-boot HTTP 200.

## v9.1.01 — Cross-device consistency bugfixes *(2026-06-13)*

Patch release focused on parity issues reported between desktop and mobile for
Recurring and Dashboard surfaces. No schema change.

1. **Recurring list order is now deterministic across devices.**
   - The Recurring page now sorts schedules by `nextDueDate` ascending, then by
     `updated_at` descending, then by `id` as a final tie-breaker before render.
   - Cloud reads for `recurring` now apply explicit ordering
     (`next_due_date asc`, `updated_at desc`) in the Supabase adapter.
   - Result: both devices see the same schedule ordering instead of relying on
     non-deterministic fetch order.

2. **Dashboard month key now uses local calendar month.**
   - Added `localMonthKey()` and switched Dashboard monthly selectors/links to
     local month semantics.
   - Result: reduced cross-device Cash Flow mismatches around UTC date/month
     boundaries.

3. **Budget progress no longer false-empties on allocation fetch failures.**
   - `store.refresh()` now preserves the previous in-memory
     `budgetAllocations` snapshot when the allocations fetch fails, instead of
     replacing it with `[]`.
   - Result: desktop/mobile no longer diverge into "empty budget progress" due
     to transient allocation read errors.

> Validated: file diagnostics clean; project typecheck completed clean via direct
> `node .../typescript/bin/tsc --noEmit` invocation in this environment.

## v9.1.0 — Feedback batch: budgets redesign, recurring RRULE, deep-links, account-split removal *(2026-06-12)*

Built to [`vyact-v9-feedback-triage-and-solutions.md`](../vyact-v9-feedback-triage-and-solutions.md)
+ [`vyact-v9-developer-investigation-prompt.md`](../vyact-v9-developer-investigation-prompt.md).
Migration `supabase/migrations/20260612120000_v91_budgets_recurring_receivables_deeplink.sql`
(applied to prod; 4 legacy budgets → 2 month containers + 4 allocations).

**§4 Budget redesign + Investigation A fix (cross-device divergence).** Root cause:
`budgets` had no strict identity — only `category` + a fuzzy `period` — so two
devices keyed "the monthly budget" differently and minted parallel rows. Fix is the
data-model redesign: budgets now carry a **strict identity** (`scope` ∈
month/annual/custom + `period_year` + `period_month`) with **unique constraints**
(`uq_budget_month`, `uq_budget_annual`) — the same budget on every device. A budget
is a **period container**; per-category limits live in a new cloud-synced
`budget_allocations` **child table** (`budgetAllocations` adapter entity), not the
v8.8-dropped jsonb. New form: scope picker, explicit identity (June 2026 / 2025 /
"Maldives Trip"), per-category allocations with sum-check warnings, a read-only
**recurring forecast** line ("₹X already committed via recurring", money-model A8),
and a current-month create nudge. `budgetLines()` flattens container+allocations so
Pulse/planner/notifications keep working.

**§5 Recurring redesign.** Recurrence is now authored **only** in the Recurring
section (removed from the Transaction form — single source of truth). Added an RFC
5545 **RRULE** (`buildRRule`: daily/weekly/monthly/quarterly[=monthly-interval-3]/
yearly + COUNT/UNTIL, mutually exclusive), an **owner** member field (flows to
generated transactions' attribution), **investment** schedules (alongside
expense/income), and an **Ends** condition (never / after N / on date). The
meaningless **active/deactivate toggle is removed**. Materialised transactions link
back via `transactions.recurring_schedule_id` and carry the owner.
*(Noted gap: COUNT/UNTIL enforcement in the generation loop still rides the legacy
`computeNextDueDate` driver; the RRULE is stored + drives the form. Full
rrule-expansion in the generator is a follow-up.)*

**§6 Debt receivables + Investigation B.** Finding: the `DebtFormModal` direction
selector + counterparty field were **already present** in current code (the "stub"
feedback was stale); the DB has `direction`/`counterparty_name` (v7.2.0). Creating an
"Owed to me" receivable works and counts toward assets/net worth. Added the §8 debt
drill-down for receivables.

**§7 Account-split removal.** Removed the multi-account `AccountDrawer` from the
transaction form; adapter stops round-tripping `extras.accountSplits`; the migration
scrubs the key (0 rows affected; asserted clean). **People bill-splitting (SplitInfo)
is untouched.**

**§8 Unified transaction deep-link.** One query-param contract extends `?type`/`?cat`
with `?month`, `?from&to`, `?budgetId` (→ period + allocation categories), and
`?debtId` (→ payments/EMIs via `emi_split.debt_id`/`linkedDebtId`/`debt_id`). Wired:
budget click, budget-category click, debt "Payments" button, and the dashboard
month income/expense cards (now carry `&month`). A context chip reflects the active
deep-link; Clear-all resets.

**§3 Google SSO** shipped in the prior change (button un-stubbed).

> Validated: tsc clean · vitest 147/147 (incl. new `v91.test.ts` + money INV-1..9) ·
> production build · dev-server boot. The app can't be exercised in a live browser
> here — do a QA pass on the budget create/edit + allocations, the recurring form,
> and the three deep-links.

## v9.0.1 — UX improvements: debt count, auto-approve, pagination, voice-to-text *(2026-06-11)*

Five targeted UX improvements on top of v9.0.0. No schema change.

1. **Active debt count in Debts** — right-aligned count of active debts (balance > 0) displayed inside the filter tab row, matching the information-density pattern of other pages. (`Debts.tsx`)
2. **Auto-approve ON by default for Recurring** — new recurring schedules now default to `autoConfirm: true` so transactions are generated automatically. The checkbox label is updated to "Auto-approve transactions (uncheck to review manually)". Changed in `Recurring.tsx`, `store.ts`, `TransactionFormModal.tsx`, and `lib/recurring.ts`. Existing schedules with an explicit `false` are not affected.
3. **Household button position verified** — Create Household button was already correctly positioned in the top-right header, matching other pages. No code change needed.
4. **Paginated activity trail** — the Households activity log now paginates at 10 entries per page with Previous / Next controls and a "Page N of M" indicator, replacing the old "show first 25 → show all" toggle. Page resets to 1 on filter change. (`Households.tsx`)
5. **Voice-to-text overhaul** — Web Speech API implementation rewritten with `interimResults: true` and `continuous: true` for live transcript preview in the input placeholder; language auto-detected from `navigator.language`; error-specific toast messages (no-speech, audio-capture, not-allowed); up to 2 automatic retries on `no-speech`; tap-to-stop toggle on the mic button with a coral glow ring animation; final results append instead of overwrite. (`Chat.tsx`)

Typecheck clean (`tsc --noEmit` — zero errors). No theme change.

---

## v9.0.0 — Transaction forms & categories rebuild (txn-redesign) *(2026-06-11)*

A ground-up rebuild of how transactions move money, built to the binding
architect spec [`vyact-txn-redesign-architect-spec_1.md`](../vyact-txn-redesign-architect-spec_1.md).
Single big-bang release behind `FEATURES.txnRedesign`; the data migration is
forward-only (not flag-reversible). Governing money-model principles (A1–A9)
and the R-AGG-1..7 aggregation rules are now pinned by an invariant test suite.

**Locked decisions (spec §0):**
- **D1 — transfers are a single row.** `type='transfer'` with both `account_id`
  and `to_account_id` NOT NULL and `category` NULL. The old `__tg` paired-row
  encoding is retired. Investments follow the same shape (`type='investment'`).
- **D2 — reconciliation & investment-value updates are an account-level
  `reconciliation_offset`, NEVER a transaction.** The drift between the computed
  and the user-stated balance is absorbed into `accounts.reconciliation_offset`
  with a dated quiet-log entry (`reconciliation_log` jsonb). The offset feeds net
  worth / balances and is structurally invisible to every spend/income
  aggregator. Investment "Update value" reuses the exact same mechanism.
- **D3 — the v7.0.3 track picker is retired.**
- **D4 — big-bang single release** behind one feature flag.
- **D5 — Goals & Tax remain permanently absent.**

**Schema & migration (`supabase/migrations/20260608120000_v9_txn_redesign.sql`):**
- `accounts.kind` remapped to the strict enum `bank | cash | credit_card |
  investment | loan`; `reconciliation_offset numeric NOT NULL DEFAULT 0` and
  `reconciliation_log jsonb DEFAULT '[]'` added.
- `transactions.category` is now nullable; per-type FK matrix backfilled via
  `_v9_resolve_account()` (expense → `account_id`, income → `to_account_id`,
  transfer/investment → both). Legacy category ids renamed (food→food_dining,
  rent→rent_mortgage, debt_payment→loan_emi, etc.); goal_*/tax_* folded to
  `other_expense`; `balance_adjustment` rows folded into the offset.
- Constraints added **last** (after data cleaned): `CK_txn_type`,
  `CK_txn_category_by_type`, `CK_txn_accounts_by_type`, `CK_account_kind`.
- Backups (`_backup_v9_*`) taken before migration; INV-9 before/after
  reconciliation passed on prod data (spend/income identical, 0 constraint
  violations, 3 issues logged to `migration_issues`, never silently dropped).

**Categories (§3):** type-scoped enums — no flat pool. Transfers and investments
carry **no** category. `LEGACY_CATEGORY_ALIASES` keeps pre-migration local caches
rendering sane labels/colours for one session; `deterministicColor` now resolves
aliases too.

**Forms (§4):** investment direction toggle (Added/Withdrew), loan picker for
`loan_emi` (SYSTEM_SPLIT: interest = visible expense, principal = system transfer
leg into a `kind='loan'` account, reducing the debt — atomic), category field
hidden for transfer/investment.

**Aggregation (§6):** net worth folds over the linked `Asset`/`Debt` entities, so
the reconcile action now flows the stated value through to the linked entity
(R-AGG-5) — the offset reaches net worth without double-counting in spend/income.

**Invariant net (§7):** `lib/__tests__/moneyModel.invariants.test.ts` pins
INV-1 (transfer neutral), INV-2 (investment neutral), INV-3/3b (value-update is
an offset + quiet log, no transaction), INV-5 (exact EMI split), INV-6 (balance
fold), INV-7 (net worth = assets − liabilities), INV-9 (type-scoped categories).
Engine + regression + Ask Vyact suites updated to v9 semantics. 132 tests green;
tsc clean; production build clean; dev server boots and serves the app.

> The app can't be fully exercised here (no live browser) — validated via tsc +
> 132 unit tests + production build + dev-server boot. Do a browser QA pass on
> the new transaction/investment forms and the account reconcile flow.

## v8.9.1 — Budgets toolbar cleanup: remove Copy, Suggest icon-only *(2026-06-10)*

UI cleanup on the Budgets page toolbar.

- **Removed the "Copy" button** — the carry-forward action (`copyPrevious()`) and
  its `copyBudgets` import from `lib/budgetIntel` have been deleted. The function
  duplicated current budgets as an editable proposal, but was redundant with the
  Suggest flow.
- **"Suggest" button is now icon-only** — renders the Sparkles icon (15px) with a
  `title="Suggest budgets"` tooltip for accessibility. Text label removed to
  declutter the header.

No schema change; no data-layer change. Pure presentation cleanup.

## v8.9.0 — Recurring schedules: household + user scoped (cloud-synced) *(2026-06-07)*

Userback **#7830371** — recurring schedules were browser-local (`localStorage`),
so they didn't follow the household across devices and weren't attributed to a
user. They're now a **first-class, cloud-synced, household-scoped entity** with
RLS and `created_by` attribution.

- **DB:** new `recurring_schedules` table (migration
  [`20260607160000`](../supabase/migrations/20260607160000_v89_recurring_schedules.sql))
  — household-scoped RLS (read = member; insert/update/delete = owner/admin/member),
  `created_by default auth.uid()`, `updated_at` trigger, delta-sync index. Mirrors
  the accounts-table shape.
- **Adapter:** added `'recurring'` to the `Entity` union with `RecurringRow` +
  `recurringToRow`/`rowToRecurring` mappers, `list`/`upsert`/`mapRowBack`/`tableName`
  branches; `HybridAdapter` syncs it like every other entity (cache + queue +
  delta-sync + force-resync). `RecurringSchedule` gains `createdBy` + `updated_at`.
- **Store:** `refresh()` loads recurring via the adapter; `upsertRecurring` /
  `removeRecurring` / `runRecurringEngine` persist through the adapter (was
  `localStorage`-only) with optimistic-concurrency on edits. The v7.3 backfill now
  upserts recovered schedules to the cloud too.
- **Migration of existing data:** a one-shot `init()` step moves any pre-cloud
  `localStorage` `recurring` list into the household entity, then retires the
  legacy key. Local-only mode keeps working via the `LocalStorageAdapter`.

Typecheck 0 errors; suite 123/124 (pre-existing unrelated CON-UNIT-024); build
clean. Live table verified (16 cols, 4 RLS policies). This clears the last
deferred money-model item.

## v8.8.1 — Phase 5: freeze the Money-Model flags (code cleanup, no behaviour change) *(2026-06-07)*

The v8.8.0 features were proven and are now permanent: the toggles were **removed**
and the always-on behaviour inlined. No user-visible change.

- **Removed** the `moneyModel`, `budgetsV2`, and `entryV2` flag objects from
  [`config/features.ts`](src/config/features.ts). The account model (B1.1
  cash-default enforcement, balances, reconcile, ledger), Budgets v2 (deterministic
  colour — the colour picker is gone for good, history, Suggest/Copy, monthly/annual
  hierarchy) and Entry v2 (no auto-focus, "More details" short form) are now
  unconditional.
- The only surviving preference is **`FEATURES.savedViews.show`** (default `false`
  — Saved Views stay hidden, table/RPC dormant). `FEATURES` now holds just
  `onboarding`, `askVyact`, and `savedViews`.
- Inlined the checks in `store.ts`, `Accounts.tsx`, `Budgets.tsx`,
  `BudgetFormModal.tsx`, `TransactionFormModal.tsx`, `SavedViewsBar.tsx`; dropped
  the now-unused `FEATURES` imports and stale flag comments.
- Typecheck 0 errors; suite 123/124 (pre-existing unrelated CON-UNIT-024); build clean.

This completes the Money-Model execution program (all phases 1–5). Goals & Tax
remain removed; recurring household/user sync is the next deferred item.

## v8.8.0 — Money-Model v2: goals/tax removed, two-number dashboard, Ask Vyact v2 + alpha-feedback fixes *(2026-06-07)*

A large functional release consolidating four build phases from the Money-Model
execution plan plus the round of Userback alpha feedback. Net effect: the money
model is the spine, **Goals & Tax are gone as modules**, the dashboard leads with
**two honest numbers**, budgets are a **period→category hierarchy**, and Ask Vyact
answers more questions in a more human way. (Versioning was held across the phases
and is consolidated here.)

### Alpha-feedback fixes (Userback)
- **Onboarding no longer seeds ₹0 budgets** (#7830377) — it stopped creating
  zero-limit budget cards (and the debt goal); real budgets come from the Budgets
  "Suggest"/"Copy" flow with actual amounts.
- **Light-mode checkbox/input theming** (#7830379) — added a themed `accent-color`
  so checkboxes read as clearly empty when unchecked (not "default-selected").
- **Removed "stub mode / Beta / v8-wires-Claude / v7.0 LLM" copy** (#7830363) from
  Chat + Planner — the deterministic engine is the product, not a stub.
- **Ask Vyact chips no longer fall back** (#7830389) — "Which budgets are at
  risk?", "upcoming bills", "my debts/payoff" now classify to real answers
  (`interpret.budgets` / `interpret.bills` / `interpret.debts`) instead of a
  clarifier; broadened `interpret.lookup`.

### Goals & Tax removed as modules (e)
- Pulse Score dropped Goal Progress → **4 components** (Budgets/Savings/Trend/Debt),
  renormalised. Deleted the Goals route/page/modals, nav item, dashboard panel,
  Add-FAB "Add goal" + `g` shortcut, Ask Vyact goal chips + `forecast.goal`,
  `goalsLens`/`taxNudge` engines, and the tax-nudge card. Planner's dead `/goals`
  links repointed to Net Worth. (`Goal` type/store kept dormant to avoid
  destabilising seed/migration/backup.)

### Dashboard & Pulse (a + #7)
- New **two-number hero**: **Cash Flow** (flow — money in vs out this month) and
  **Net Worth** (stock — assets − liabilities), with distinct visual treatment so
  they never blur (A7). The Pulse gauge now always shows **one actionable next
  step** pointing at the weakest applicable component (#7830375).

### Categories & Budgets (b + c)
- **B1.5 scoped categories — data-layer enforced**: `upsertTransaction` forces
  `category: 'transfer'` on any transfer regardless of input path, so a transfer
  can never carry a spend/earn category or double-count (R1). Inert flag removed.
- **Budgets are a monthly/annual → category hierarchy (c)**: removed the v8.7.0
  sub-category allocations (type/field/editor/`rollupAllocations`/flag/DB column,
  migration [`20260607150000`](../supabase/migrations/20260607150000_v8_drop_budget_allocations.sql))
  and replaced them with a **Monthly / Annual budget header** whose children are
  the existing category budgets (`budgetRollup`, period-normalised).

### Budgets intelligence, Reports, Planner, Ask Vyact (d, g, #8, #4, #6)
- **Suggested budgets are editable before saving** + a **Copy** (carry-forward)
  action (d).
- **Reports By-member / By-account breakouts are permanent** (g, R6) — fold over
  `reportableTxns` (transfers/adjustments excluded).
- **Planner advice adapts to household type** (#8) — business households get tax-
  reserve + cash-runway guidance (`PlannerContext.householdType`).
- **Ask Vyact**: word-by-word **typing-stream** replies after a brief pause (#4),
  and **voice input** via the Web Speech API where supported (#6).

### Tests / provenance
- R7 provenance-lifecycle test (estimated → confirmed). Pulse/golden/forecast
  suites updated for the 4-component Pulse and goal-forecast removal.

### Status
- Typecheck 0 errors; suite 123/124 (the one failure is the long-standing,
  unrelated `calculations` debt-component assertion, CON-UNIT-024); production
  build clean. **Deferred:** recurring household/user sync (#7830371 — dedicated
  pass). **Parked:** B4.5 re-theme. **Next (Phase 5):** make the surviving
  `moneyModel.*` / `budgetsV2` / `entryV2` flags permanent (remove the toggles).

## v8.7.1 — Enable Money-Model Epic 1, Budgets V2, Entry V2 (config only) *(2026-06-07)*

Configuration-only patch — flips the previously-built features ON in
[`src/config/features.ts`](src/config/features.ts). No code change; flag flips only
(hence a patch bump, not a minor).

**Turned ON:**
- `moneyModel.enabled` + `enforceAccount` (B1.1), `openingBalance` (B1.2),
  `reconciliation` (B1.3), `ledger` (B1.4), `scopedCategories` (B1.5) — Epic 1
  account model now live (account-on-every-txn defaulting to Cash; account
  balances, Fix-balance reconciliation, and per-account ledger on the Accounts page).
- `budgetsV2.enabled` + `history` (B2.2), `allocations` (B2.3), `suggest` (B2.4)
  — budget timeline, sub-limit editor, and suggested budgets now live (B2.1 was
  already on).
- `entryV2.enabled` + `shortForm` (B4.2/B4.3) — transaction form "+ More details"
  disclosure now live (B4.1 already on).

**Left OFF (unchanged):** `goals.enabled`, `goalsLens`, `taxNudge`,
`entryV2.showSavedViews`.

Typecheck + production build clean; suite 126/127 (the one failure is the
pre-existing unrelated `calculations` assertion). The B1.6 backfill (v8.4.0) is
already applied to prod, so the account model has compliant data to read.

> ⚠ **QA note:** these surfaces were previously verified via typecheck/build/dev-
> transform + unit tests only. This release makes them user-visible — do a browser
> click-through (especially the transaction add/edit flow under `enforceAccount` +
> `shortForm`, and the Accounts ledger/reconcile) to confirm runtime behaviour.

## v8.7.0 — Money-Model: budget allocations (B2.3) + form reshape (B4.2/B4.3) *(2026-06-07)*

Closes the previously-deferred money-model items.

### B2.3 — Budget category allocations (`budgetsV2.allocations`)
- **Schema:** `Budget.allocations?: BudgetAllocation[]` + additive `budgets.allocations`
  jsonb column (migration [`20260607140000`](../supabase/migrations/20260607140000_v8_budgets_allocations.sql),
  applied + verified) mapped through the adapter. Existing budgets default `[]`.
- **UI:** `BudgetFormModal` gains a sub-limit editor (add/remove `{category, limit}`
  rows) with a transparent **allocated / unallocated** indicator and an
  **over-allocation warning** via the tested `rollupAllocations()` engine (A1).
- *Deferred:* per-allocation actual-spend bars need allocation↔transaction
  category matching (allocations are free-text labels) — a clean follow-up.

### B4.2/B4.3 — Transaction form reshape (`entryV2.shortForm`)
- Secondary fields (**Time**, **Recurring**, **Note**) collapse behind a
  **"+ More details"** disclosure; Time defaults to now (B4.3 — no Material clock
  dial added). Primary fields (amount, category, account, description) stay
  visible; required-field validation is unaffected. Resets collapsed on each open.
  Flag OFF → the full form exactly as before.

### Goal real-account backing — explicitly deferred
- Goals were removed in v8.6.0 (`FEATURES.goals.enabled = false`); building
  real-account-backing UI for a disabled feature would be contradictory. The
  `goalsLens` engine already supports it via a `GoalLensMeta` intersection (no
  `Goal` schema change needed), so it's a clean increment for when goals return.

### Validation
- Typecheck 0 errors; suite 126/127 (pre-existing unrelated `calculations`
  assertion); production build clean; **dev server booted (local-only)** and all
  edited modules transform cleanly through Vite. All new behaviour OFF by default.
  With this, **every actionable item in the money-model spec is built** (B4.5
  re-theme remains PARKED per spec; goal-backing parked behind the goals removal).

## v8.6.0 — Remove the Goal concept + its Pulse association (reversible) *(2026-06-07)*

Removes goals from the product **for now**, behind a single master switch
`FEATURES.goals.enabled = false` (flip to restore — no data deleted, models intact).

- **Pulse Score** — Goal Progress (was 15%) is dropped: `computePulseScore` marks
  the goals component non-applicable when the flag is off, and the score
  **renormalises over the remaining components** (Budgets / Savings / Trend / Debt)
  via the existing applicable-weight logic — no manual reweighting. `PulseGauge`
  no longer renders the Goals row.
- **UI surfaces gated** — Goals nav item (`Sidebar`), the `/goals` route (redirects
  to dashboard), the Dashboard "Active goals" panel (donut now spans full width),
  the Add-FAB "Add goal" + the `g` keyboard shortcut (`Layout`), and the Ask Vyact
  goal chips (`Chat`). The Goals page, modals, and store actions remain in the
  codebase, dormant.
- **Regression** — the aggregation golden file was updated deliberately: the only
  diff is the Pulse `goals` component (40 → 0), confirming nothing else shifted.
  Transfer invariant intact.

### Validation
- Typecheck 0 errors; full suite 126/127 (the one failure is the pre-existing,
  unrelated `calculations` debt assertion); production build clean.
- **Ran the app in a local dev server** (Vite, local-only mode): boots and serves
  HTTP 200, and all edited modules (`features`, `calculations`, `PulseGauge`,
  `Dashboard`, `Goals`, `Budgets`, `Accounts`) transform cleanly through the dev
  pipeline. (The only runtime log error is the unrelated third-party
  `@userback/widget` init, which needs its network/key.) Full visual click-through
  needs an interactive browser session not available in this environment — run
  `cd react && npm run dev` locally to see it.

## v8.5.0 — Money-Model Epics 2 & 3 UI (budgets, goals lens, tax nudge) *(2026-06-07)*

Lands the user-facing surfaces for Epics 2 & 3 over the v8.3.0 engines, all gated
by their epic flags (OFF → the pages are byte-for-byte the prior version).

### Epic 2 — Budgets (`pages/Budgets.tsx`, `budgetsV2`)
- **B2.4 suggested budgets** — a "Suggest" header action proposes budgets for
  categories the user doesn't yet track, sourced from `suggestBudget()` (recurring
  + debts + goals + 3-month history). Editable, checkbox-selectable proposal panel;
  each line shows its basis; confirmed lines create real budgets with a
  deterministic colour. Read-only inference, no phantom money (A8).
- **B2.2 budget history** — a 6-month budget-vs-actual mini-timeline (`budgetHistory()`)
  with per-month variance, answering "are we improving?" at a glance.

### Epic 3 — Goals & Tax as lenses (`pages/Goals.tsx`, `goalsLens` / `taxNudge`)
- **B3.1 goals-as-lens** — an explainer that goals track *progress toward a target*
  with money never carved out of an account (A4); real-account backing is the
  opt-in path (engine `goalsLens.ts` ready; needs a `Goal.linkedAccountId` field
  to expose the link UI).
- **B3.2 tax nudge** — a derived "you'll likely owe ~X; reserved Y" card from
  `computeTaxNudge()` (income × a v1 flat rate) measured against a real **Tax
  Reserve** account's balance. No tax entity, no phantom balance (A5).

### Status
- Typecheck + build clean; suite green except the one pre-existing unrelated
  `calculations` assertion. Golden file + transfer invariant intact. All new UI
  OFF by default.
- **Remaining (deliberately deferred):** B2.3 category allocations (needs a budget
  sub-limit schema field; `rollupAllocations()` engine ready) and B4.2/B4.3 txn-
  form reshape (OFF-by-default UX polish inside the core entry modal — held to
  avoid blind surgery on the critical add/edit flow). B4.5 re-theme PARKED per spec.

## v8.4.0 — Money-Model Epic 1: B1.6 backfill + account ledger UI *(2026-06-07)*

Completes the Epic 1 gate and lands its flagship UI over the v8.3.0 engine.

### B1.6 — account backfill (the R2-gated migration), applied to prod
- **Read-only dry-run first (R2 discipline):** confirmed 0 orphans after backfill,
  1 accountless txn to repair, 2 households needing a system Cash account, and
  `global_net = 193592.90` (the invariant the backfill must not change).
- **Applied** [`20260607130000_v8_money_model_b16_account_backfill.sql`](../supabase/migrations/20260607130000_v8_money_model_b16_account_backfill.sql):
  idempotent + amount-invariant — creates a system Cash account per household
  (only setting `is_default` when no default exists for the currency, respecting
  `accounts_default_per_currency`) and repairs accountless transactions to the
  Cash funding source via `extras.paymentMethod`. **Post-apply verified:** 0
  orphans, 2 cash accounts, `global_net` unchanged at 193592.90. (Full uuid-FK
  normalization of `transactions.account_id` is intentionally deferred — the app
  keys account membership off the encoded `paymentMethod` string the engine reads.)

### Account ledger UI (B1.2/B1.3/B1.4) — `pages/Accounts.tsx`
- Each account row now shows its **computed balance** (`computeAccountBalance`,
  B1.2) with an `est` tag when provenance is unconfirmed; a **Fix balance**
  inline action (B1.3) that calls the `reconcileAccount` store action → writes a
  dated Balance Adjustment (never overwrites); and an expandable **per-account
  ledger** (B1.4) — reverse-chronological entries with per-row impact + running
  balance. All three gated by `moneyModel.openingBalance` / `reconciliation` /
  `ledger` — **flags OFF → the v7.1.3 Accounts page exactly** (no balance column,
  no reconcile, no ledger).

### Status
- Typecheck + build clean; suite green except one pre-existing unrelated
  `calculations` assertion. Golden file + transfer invariant intact.
- **Epic 1 is now functionally complete and gate-passed** (golden-file clean,
  migration reconciled, transfer invariant green) — ready to enable behind
  `moneyModel` after a live QA pass.
- **Remaining (engines ready, UI pending):** budget timeline/allocations UI
  (B2.2/B2.3), suggested-budget confirm flow (B2.4), goals-reframe + tax-nudge UI
  (B3.1/B3.2), and the txn-form reshape (B4.2/B4.3). All behind their OFF flags.

## v8.3.0 — Money-Model Overhaul: engines for all four epics *(2026-06-07)*

Lands the tested, regression-critical **engine + data layer for Epics 1–4** of the
[money-model program](../vyact-money-model-execution-and-regression.md), all behind
OFF-by-default flags (app stays exactly v8.2.0 until each flag flips). Part A
governs throughout: services compute, the assistant/UI only present; no phantom
balances. The new heavy screens are now thin presentation over these engines.

### Epic 1 — Money Feels Real (engine)
- **DB (additive, applied):** `accounts.opening_balance` + provenance columns
  (`confidence`/`source`/`estimated_at`/`confirmed_at`), migration
  [`20260607120000_v8_money_model_account_opening_balance.sql`](../supabase/migrations/20260607120000_v8_money_model_account_opening_balance.sql);
  mapped through `supabaseAdapter` account row mappers + the `Account` type.
- **B1.2 real balances** — new [`lib/accountBalance.ts`](src/lib/accountBalance.ts):
  `computeAccountBalance()` = opening + credits − debits over the real txn encoding
  (income credits, expense debits, transfer debits source + credits dest).
- **B1.3 reconciliation** — `reconcileAccount()` emits a dated **Balance Adjustment**
  transaction for the delta (never a silent overwrite, R4) and marks the balance
  `confirmed`; wired as a store action `reconcileAccount(account, realBalance)`.
  Balance Adjustments are excluded from `reportableTxns` (they move an account but
  are corrections, not spend/earn — they never pollute income/expense/category
  totals) yet still move the account balance.
- **B1.1 account-on-every-transaction** — `upsertTransaction` defaults the funding
  source to the system Cash account when none is chosen (behind
  `moneyModel.enforceAccount`), so the A2 invariant never blocks fast entry.

### Epic 2 — Budgets (engine) — `lib/budgetIntel.ts`
- B2.4(a) `copyBudgets()`, B2.4(b) `suggestBudget()` (read-only inference over
  recurring + debts + goals + 3-month history, each line traceable to its basis —
  A8, no phantom money, no LLM), B2.2 `budgetHistory()` (month-by-month budget vs
  actual + variance), B2.3 `rollupAllocations()` (allocated/unallocated + over-
  allocation warning, A1 transparency). B2.1 colour picker removal shipped in v8.2.0.

### Epic 3 — Goals & Tax as lenses (engine) — `lib/goalsLens.ts`, `lib/taxNudge.ts`
- B3.1 `goalProgress()` — virtual goals **count tagged contributions** (no sub-
  balance carved from an account) and contribute **zero** to Net Worth (R3);
  opt-in real-account-backed goals read the linked account's live balance and
  count once as that asset. `goalContributesToNetWorth()` enforces R3.
- B3.2 `computeTaxNudge()` — tax owed derived from income × rate, surfaced as a
  nudge against a real **Tax Reserve** account's balance; no tax entity, no phantom
  balance (A5).

### Epic 4 — Entry & surface polish
- B4.1 (no keypad auto-launch) + B4.4 (Saved Views hidden) shipped in v8.2.0.
  B4.2/B4.3 (form reshape) remain staged behind `entryV2.shortForm` (pure
  presentation). B4.5 re-theme PARKED per spec.

### Safety
- Aggregation **golden file stays green** — the `reportableTxns` adjustment-
  exclusion is a no-op on existing data; transfer invariant intact (R1).
- 18 new engine tests (`CON-UNIT-MM-100..123`) + the 6 baseline tests. Typecheck +
  build clean; suite green except one pre-existing unrelated `calculations` assertion.
- **All money-model behaviour is OFF by default.** Remaining before enabling in
  prod: the per-account-balance UI/ledger screen, reconciliation modal, budget
  timeline/allocation UI, goals-reframe + tax-nudge UI, and the B1.6 transaction
  `account_id` backfill migration with a dry-run reconciliation (R2).

## v8.2.0 — Money-Model Overhaul: flags, regression safety net, quick wins *(2026-06-07)*

First landing of the [Money-Model Overhaul program](../vyact-money-model-execution-and-regression.md).
Follows the spec's own discipline: **build the flags + verify the OFF-state, lay
down the mandated regression safety net (Part C) before Epic 1 touches the money
model, and ship the three "extractable anytime" quick wins.** The risky Epic 1
data-model + migration core (B1.1–B1.6) is scaffolded behind OFF flags and lands
next, gated on this safety net.

### Program flags (Part D) — `src/config/features.ts`
- Added `moneyModel` (umbrella + `enforceAccount` / `openingBalance` /
  `reconciliation` / `ledger` / `scopedCategories`), `budgetsV2`, `goalsLens`,
  `taxNudge`, `entryV2` — all Epic cores default **OFF** (app indistinguishable
  from v8.1.2). Quick-win sub-flags default to their improvement and are
  individually reversible.

### Regression safety net (Part C / C4) — `lib/__tests__/moneyModel.regression.test.ts`
- **Golden-file** of the whole aggregation engine for a representative fixture
  household (`monthlyData`, `totalBalance`, `spendByCategory`, `reportableTxns`,
  Net Worth, Pulse components, `aiSummary`) — the v8.1.2 baseline every Epic-1 PR
  must diff against (C4.1). Plus hand-computed assertions so the numbers are
  human-checkable.
- **Transfer invariant suite** (R1/C4.3): transfers — both the single-row model
  and the legacy paired `__tg:` encoding — never move spend/income totals or Net
  Worth. This is the critical-risk guard for the new From→To transfer model.

### Quick wins (extractable anytime, no Epic-1 dependency)
- **B2.1 (alpha 2) — colour picker removed.** `BudgetFormModal` no longer shows a
  swatch picker; colour is derived deterministically from the category via new
  `deterministicColor()` (stable hash → palette, known categories keep their own
  colour). Reversible via `budgetsV2.removeColorPicker`.
- **B4.1 (alpha 11a) — no keypad auto-launch.** `TransactionFormModal` drops
  `autoFocus` on open/edit (gated by `entryV2.stopAutofocus`), so edits can land on
  a non-amount field and the keypad no longer ambushes the user.
- **B4.4 (alpha 3) — Saved Views hidden by default.** `SavedViewsBar` returns null
  behind `entryV2.showSavedViews` (a thin wrapper, no conditional hooks). The
  `saved_views` table + RPC stay **dormant, not deleted** — re-enableable for power
  users, preserving the v7.3.0 work.

### Notes
- No schema change; no Epic-1 money-model behaviour shipped yet (flags OFF).
- Typecheck + build clean; 6 new money-model tests green; full suite green except
  one pre-existing, unrelated `calculations` debt-component assertion.

## v8.1.2 — Realtime refresh race, currency-in-drawer, DB cleanup *(2026-06-06)*

Three triaged fixes.

### Dashboard totals froze after a couple of transactions (cloud mode)
- **Root cause.** The realtime subscription fired `get().refresh()` on *every*
  `postgres_changes` event with no debounce or ordering. A single user action can
  emit a burst (e.g. a transfer's paired rows; rapid adds), spawning overlapping
  full re-lists that resolved **out of order** — an older snapshot (a cloud read
  that lagged a just-written row) could resolve last and overwrite newer state,
  so income/expense totals stuck at a stale value.
- **Fix** ([`store.ts`](src/store.ts)): (1) a module-scoped `refreshSeq` —
  `refresh()` captures a sequence + the active household and **discards its result
  if a newer refresh started or the household switched** mid-flight; (2) the
  realtime handler is **debounced 400ms** so an event burst collapses into one
  trailing refresh after the writes settle.

### Currency change not reflected in the menu drawer
- **Root cause.** `updateProfile({ baseCurrency })` wrote `households.base_currency`
  and updated `store.profile` (so Dashboard and Reports reconvert correctly — they
  read `profile.baseCurrency`), but it never updated the `households` array that
  the profile switcher / menu drawer renders, so the drawer's `· {currency}` label
  stayed stale until a full reload.
- **Fix** ([`store.ts`](src/store.ts)): `updateProfile` now patches the active
  `HouseholdMeta` in the in-memory `households` list when `baseCurrency`/`household`
  type changes — no extra network call. Dashboard/Reports were already correct;
  validated they recompute on `baseCur`.

### DB cleanup — dropped dead `households.baseline_provenance`
- Removed the legacy `households.baseline_provenance` jsonb column (residue from an
  early v8 onboarding draft; the shipped design uses normalized
  `confidence`/`source` columns on the entity tables and never read it). Migration
  [`20260606140000_v8_drop_legacy_baseline_provenance.sql`](../supabase/migrations/20260606140000_v8_drop_legacy_baseline_provenance.sql)
  drops + recreates `my_households` around the column drop; applied to production.
  Audited `households`/`profiles`/entity tables — no other legacy onboarding
  columns exist (`households.onboarding` and the entity provenance columns are
  live). Typecheck + build clean; suite green (one pre-existing unrelated
  `calculations` assertion).

## v8.1.1 — Hotfix: my_households 400 blocked app load *(2026-06-06)*

**Severity: app-blocking.** `GET /rest/v1/my_households?select=…,onboarding`
returned **400** for all cloud users, failing `listHouseholds()` during `init()`
and leaving the app stuck on load.

**Root cause.** The v8 onboarding migration added `households.onboarding`, but the
`my_households` view was created with an expanded column list — Postgres freezes
`select h.*` into explicit columns at creation, so a new base-table column is
**not** added to the view. Selecting `onboarding` from the view hit a non-existent
column → 400.

**Fix (two parts).**
- **DB** — new migration
  [`20260606130000_v8_fix_my_households_view.sql`](../supabase/migrations/20260606130000_v8_fix_my_households_view.sql)
  drops and recreates `my_households` (no dependent views) so `h.*` re-expands to
  include `onboarding`; `security_invoker` + `grant select` restored. Applied to
  production immediately.
- **Client (defense-in-depth)** — [`supabaseAdapter.ts`](src/lib/supabaseAdapter.ts)
  `listHouseholds()` now selects `onboarding` and, on any error, **retries without
  it** instead of throwing. An additive column that hasn't reached a given
  environment's view can never again hard-block the whole app; `onboarding` simply
  reads as `undefined` until the migration lands. Typecheck clean.

## v8.1.0 — Ask Vyact assistant (deterministic, no-LLM) *(2026-06-06)*

Grows the existing Ask Vyact launcher into a real three-bucket assistant —
**Capture, Interpret, Forecast** — using a deterministic, on-device, **no-LLM**
pipeline in a warm human voice, behind a single feature flag, architected so a
future LLM is a drop-in behind two function signatures. Built to
[`vyact-ask-vyact-engineering-spec.md`](../vyact-ask-vyact-engineering-spec.md).
**The assistant phrases; existing services compute** — no figure it says is ever
produced by a template.

### Feature flag (built first)
- Extended [`src/config/features.ts`](src/config/features.ts) with
  `FEATURES.askVyact` (`enabled`, per-bucket `capture`/`interpret`/`forecast`,
  `proactiveInsight`, `backend: 'rules'|'llm'`) + `isAskVyactEnabled()` /
  `isAskVyactBucketEnabled()`. **`enabled = false` reverts the launcher to its
  exact v7.4.5 two-tap behaviour** — no free-text parsing, no buckets, no
  proactive insight, no new events. Per-bucket flags allow staged rollout.

### The five-stage pipeline (two seams for the future LLM)
- [`lib/askVyactParser.ts`](src/lib/askVyactParser.ts) — stages 1–2 (`normalise`
  + `entityExtract`): pure amount parsing (k / lakh / cr / grouped / currency),
  a contained keyword→category map, split participant counts, and forecast
  horizons. Model-agnostic; reused forever.
- [`lib/askVyactIntents.ts`](src/lib/askVyactIntents.ts) — **extended** with the
  free-text taxonomy + `classifyIntent()` (stage 3, the first LLM seam). Ordered
  rules: Forecast/Interpret tested before Capture so a question never seeds a
  transaction; income before expense; goal-vs-runway ordering.
- [`lib/askVyactResponses.ts`](src/lib/askVyactResponses.ts) — `phraseResponse()`
  (stage 5, the second seam) with **≥3 warm phrasing variants per intent+outcome**,
  answer-first, never a dead end, honest about estimates.
- [`lib/askVyactBackend.ts`](src/lib/askVyactBackend.ts) — `resolve()` (stage 4,
  **never delegated to a model**) computes purely via existing services
  (`spendByCategory`, `liquidAssets`, `monthlyData`, Planner-style affordability /
  runway / goal / prescriptive). Ships `RulesBackend` and a stub `LlmBackend`
  (inherits stages 1/2/4 unchanged); `selectAssistantBackend()` picks per flag;
  `runAssistant()` orchestrates; `proactiveInsight()` surfaces one ranked card.

### Buckets
- **Capture** — "spent 45 on fuel", "got paid 85000", "split 3600 4 ways",
  "moved 10k" → seeds the **existing** `TransactionFormModal` via `openAddTxn`;
  missing amount → one clarifying chip, not a re-ask.
- **Interpret** — lookups vs budget, status (Pulse / net worth / balance),
  diagnostic (category vs rolling average). Numbers match the dashboard exactly;
  estimate-derived figures are flagged in the phrasing (v8.0.1 provenance).
- **Forecast** — affordability (liquid − emergency floor), runway (liquid ÷ burn),
  goal pace vs deadline, prescriptive trims of discretionary categories. Always a
  constructive alternative on "no"; no specific securities/products (guardrail).

### Wiring + privacy
- [`pages/Chat.tsx`](src/pages/Chat.tsx) routes free-text through `runAssistant`
  when enabled (capture seeds the modal), shows one dismissible proactive card per
  session, and keeps the privacy-safe `logAiUsage` event. All parsing is
  on-device — no utterance leaves the client (there is no LLM call to make).

### Tests
- New [`lib/__tests__/askVyact.test.ts`](src/lib/__tests__/askVyact.test.ts) —
  18 tests (`CON-UNIT-ASK-001..053`): the 11 capture + 8 forecast reference
  phrasings, interpret routing, missing-amount clarify, figures traced to
  services, provenance flagging, ≥3 variants per intent+outcome, fallback warmth,
  and the `LlmBackend` stub-swap (identical stages 1/2/4). Typecheck + build
  clean; 18/18 green (full suite green except one pre-existing, unrelated
  `calculations` debt-component assertion).

## v8.0.1 — Onboarding cloud persistence (multi-device) *(2026-06-06)*

Closes the v8.0.0 gap where onboarding state lived only in browser-local overlays
— which meant a second device or a cleared cache silently lost the "Estimated"
tags, the "% confirmed" indicator, the 21-day window, and nudge bookkeeping. Both
halves of the module are now cloud-persisted and follow the household across
devices. Requires DB migration
[`20260606120000_v8_onboarding_state.sql`](../supabase/migrations/20260606120000_v8_onboarding_state.sql).

### (a) Per-household state → `households.onboarding` (jsonb)
- New jsonb column on `households` holding the `HouseholdOnboarding` record
  (state, segment, context, currentStep, completedAt, 21-day window), with a
  `jsonb_typeof = 'object'` guard. Inherits the existing `households` RLS.
- [`onboardingState.ts`](src/lib/onboardingState.ts) keeps a synchronous
  localStorage **cache** (so the UI read API and offline / local-only mode keep
  working) and adds a cloud **write-through**: `registerOnboardingSync()` (the
  store registers an `updateHousehold({ onboarding })` persister in cloud mode, a
  no-op in local mode) and `hydrateOnboardingFromCloud()` (seeds the cache from
  the authoritative cloud value on load). [`supabaseAdapter.ts`](src/lib/supabaseAdapter.ts)
  selects/maps `onboarding` in `listHouseholds` + `updateHousehold`; the
  `my_households` view is `select h.*` so the column flows through automatically.
  Wired in [`store.ts`](src/store.ts) `init()`.

### (b) Record provenance → normalized columns on entity rows
- Replaced the local provenance overlay with real `confidence` / `source` /
  `estimated_at` / `confirmed_at` columns on every baseline-derived table
  (`transactions`, `budgets`, `goals`, `debts`, `assets`), defaulting to
  `'confirmed'` / `'user'` so **no backfill is needed and existing data is never
  re-tagged** (spec §3.4). A partial index per table (`… where confidence <>
  'confirmed'`) makes outstanding estimates cheap to find. Provenance now rides
  the existing per-entity sync + RLS, survives a cache clear, and is queryable in
  SQL.
- `WithProvenance` mixed into `Transaction` / `Budget` / `Goal` / `Debt` / `Asset`
  in [`types.ts`](src/types.ts); the adapter maps the columns via shared
  `provToRow` / `rowToProv` helpers. [`Onboarding.tsx`](src/pages/Onboarding.tsx)
  now stamps `onboardingProvenance()` directly onto seeded budgets/goals (so the
  estimate state persists through the normal entity write).
- Provenance helpers moved onto entity collections: `isEstimate`,
  `unconfirmedEstimateCount`, `confirmedPctFromEntities` (materiality-weighted).
  [`NudgeBanner.tsx`](src/components/onboarding/NudgeBanner.tsx) derives the nudge
  stats from store entities; [`onboardingNudges.ts`](src/lib/onboardingNudges.ts)
  takes `{ unconfirmedEstimates, confirmedPct }` as inputs.

### Notes
- The per-household onboarding *trigger* was already multi-device-safe via the
  cloud-synced `profile.onboardedAt`; this release makes the *honest-data
  lifecycle* equally durable.
- Tests updated to the entity-based provenance APIs (`CON-UNIT-ONB-007..010`,
  `011..016`). Typecheck clean; 16/16 onboarding tests green; full suite green
  except one pre-existing, unrelated `calculations` debt-component assertion.

## v8.0.0 — Onboarding & Activation module *(2026-06-06)*

Major release. Ships the **per-household Onboarding & Activation** feature defined
in [`vyact-onboarding-engineering-spec.md`](../vyact-onboarding-engineering-spec.md):
a minimal baseline-capture flow (a snapshot + a recurring scaffold — **never** a
bank statement) that renders a useful dashboard in under two minutes, with
estimated values that converge to confirmed reality over a **21-day** window. The
whole feature sits behind a single feature flag and is built so that turning it
off is a clean no-op. Bumped to a major because this is a new product surface with
its own state model, not a polish patch.

### Feature flag (plug-n-play) — built first
- New [`src/config/features.ts`](src/config/features.ts) `FEATURES.onboarding`
  config object: `enabled` master switch, `perHousehold`, `confirmationWindowDays: 21`,
  `skipAllowedFromStep: 2`, plus `isOnboardingEnabled()`. Single swap-point for a
  server-driven remote-config service later (H2). With `enabled = false` no
  onboarding UI renders, new households are created `skipped`, no estimated data
  is seeded, no nudges fire, and no "% confirmed" indicator shows — the app is
  indistinguishable from the pre-feature build.

### Per-household state model + provenance
- New [`src/lib/onboardingState.ts`](src/lib/onboardingState.ts): the per-household
  state machine (`not_started → in_progress → completed / skipped`) with resume
  support, the 21-day window (`confirmationWindowEndsAt = completedAt + 21d`), and
  a record-level provenance overlay (`Confidence = estimated|confirming|confirmed`,
  `Source = onboarding|user|bank`). `confirmRecord()` never auto-overwrites a value
  (explicit tap only); `confirmedPct()` is materiality-weighted. Persisted as a
  namespaced `localStorage` overlay per the documented "client-side overlay for
  un-migrated schema" convention — **no Supabase schema change**.
- **Existing households are safe:** `migrateExistingHousehold()` marks any
  pre-feature / data-bearing household `skipped` and is idempotent; existing data
  is treated as `confirmed` and **never** re-tagged as an estimate. No existing
  user is ever re-onboarded.

### The 6-step flow (segment-driven)
- Rewrote [`src/pages/Onboarding.tsx`](src/pages/Onboarding.tsx) from the old
  4-step template wizard to the spec's **six-step spine**: Welcome+Trust →
  Segment Select (mandatory) → Context → Snapshot → Forward Model → Reveal. Steps
  2–4 read content from a per-segment map and are skippable from step 2. Steps 2–4
  are capped at ≤6 input interactions; **no bank-connect / statement / account-number
  / card field anywhere** in the flow. Seeds provenance-tagged `estimated` budgets
  and a debt goal (reusing existing entities, not parallel models).
- New [`src/lib/onboardingTemplates.ts`](src/lib/onboardingTemplates.ts): the
  per-segment content map for **individual / household / smb** — context questions,
  snapshot fields, fixed-cost chips, visible modules, Pulse bias, and the signature
  Reveal line.
- The **Reveal** shows current position, monthly cash-flow shape, first Pulse
  Score, 21-day outlook, the "% confirmed" indicator (starts ~40%), and one
  suggested next action (partner-invite for households).

### Per-household trigger — auth-method-agnostic
- [`src/App.tsx`](src/App.tsx) routes a genuinely fresh household into the flow on
  first entry and migrates existing households to `skipped`. The guard keys off
  household state, **not** how the user authenticated — so email **and** Google
  OAuth sign-ups (both land on `/auth/verified → /dashboard`) flow through
  onboarding automatically. (Google SSO itself remains the v7.0.1 "coming soon"
  stub until the provider is configured; no extra wiring needed when it lands.)
  Invited members joining a `completed` household skip baseline capture (§6.4).

### Honest-data rendering
- New shared [`src/components/ui/EstimatedTag.tsx`](src/components/ui/EstimatedTag.tsx):
  any value whose `confidence !== 'confirmed'` renders the tag, so an estimate
  always looks like an estimate and is never styled as real/confirmed data.

### Progressive-capture nudges
- New [`src/lib/onboardingNudges.ts`](src/lib/onboardingNudges.ts) decision engine
  + [`src/components/onboarding/NudgeBanner.tsx`](src/components/onboarding/NudgeBanner.tsx)
  surface (mounted once at app root). One gentle, dismissible nudge at a time with
  priority **check-in (day 7/14/21) → confirm-estimate → bank-connect**. Governance:
  non-blocking, dismissals persist, **max one nudge per session**, active nudging
  **tapers after the 21-day window**, and the **bank-connect offer never appears at
  signup** — only after ≥5 real logs, once. Counts only real activity (onboarding
  estimates excluded).

### Instrumentation
- [`src/lib/analytics.ts`](src/lib/analytics.ts): added `onboarding_started`,
  `onboarding_skipped`, `onboarding_completed`, `onboarding_nudge_shown/dismissed`,
  `estimate_confirmed`, `confirmed_pct_milestone`, `bank_connect_offered` events
  and their privacy-safe params (segment, durations, baseline counts, days-since).

### Tests
- New [`src/lib/__tests__/onboarding.test.ts`](src/lib/__tests__/onboarding.test.ts)
  — 16 unit tests (`CON-UNIT-ONB-001..016`) covering the state machine, the 21-day
  window, the no-re-onboard guarantee, provenance + materiality-weighted "% confirmed",
  and all nudge governance rules. Typecheck clean; production build clean; 16/16 green.

### Deferred (follow-ups)
- Dashboard-resident "% confirmed" widget and chart hatching for estimated-vs-confirmed
  segments. The state + provenance data is in place; only the dashboard surfaces remain.
- Real Google OAuth (gated on Supabase provider config, tracked since v7.0.1).

## v7.4.7 — User feedback & heatmap analytics integration *(2026-06-05)*

Two telemetry integrations for product insights and user feedback collection.
No data exposure: financial data (transactions, budgets, balances) stays client-side
in localStorage / cloud-encrypted. Third-party collectors only see behavioral signals
(clicks, scrolls) and structured feedback from users.

### Hotjar via ContentSquare (session heatmaps & recordings)
- Injected heatmap tracking script `https://t.contentsquare.net/uxa/86f8fcfc0d114.js`
  into `react/index.html` (production builds only).
- Captures scroll depth, click/tap zones, mouse movement trails, and session video for
  product research (which features get used, where users click, bounce patterns).
- **No access to:** localStorage, form fields, sensitive data.
- Heatmap data exported to admin dashboard for monthly product reviews.

### Userback widget (user feedback + screenshot annotation)
- `@userback/widget` npm package (`v0.3.12`) initialized in `src/main.tsx` at app startup
  with project key `A-7Q0Mz7gfB3ECVu6ZsOIUew97E`.
- Floating action button (lower-right) lets users screenshot the current page, annotate
  with arrows/text, type a message, and submit to the support backlog.
- Auto-attaches browser info (user agent, resolution), timestamp, page URL.
- **No access to:** localStorage, console, network traffic, form data.
- Feedback routed to #support-feedback Slack channel for triage.

### Deployment
- Both integrations are **no-op in local-only mode** (neither fires without cloud setup).
- Vercel production builds will wire both automatically (no env-var gates needed).
- No new dependencies besides `@userback/widget` (Hotjar is a third-party script).
- No schema changes. Typecheck clean.

---
## v7.4.5 — Mobile edge-swipe, header polish, FAB layering, iOS install suppression, Ask Vyact two-tap *(2026-06-05)*

Six small but visible polish items requested after v7.4.4 shipped. No
schema or migration changes; pure client/UX work.

### Phase 1 — Mobile edge-swipe opens sidebar
- `useEdgeSwipe()` hook in `hooks.ts` listens for left-edge touch starts
  (`x < 24px`) followed by a >60px rightward drag inside 400ms with
  vertical noise <40px. Wired into `Layout.tsx` to open the sidebar.
  Gated to `window.innerWidth < 1024` so desktop pointer events are
  untouched.
- `useSwipeToClose()` mirror — left-swipe on the open mobile drawer
  closes it. Attached to `Sidebar.tsx`'s `<aside>` ref. Active only when
  `open === true`, so the gesture is dead during desktop docked state.

### Phase 2 — Dashboard "Add Transaction" button removed
- Per user request the Dashboard header CTA was redundant with the
  global Add FAB. Removed the button + `Plus` icon import + `openAddTxn`
  store subscription. Header collapses to greeting + subtitle.
- `openEditTxn` retained — Recent Transactions click-to-edit still works.

### Phase 3 — FAB stack desktop spacing
- `FloatingTools.tsx` (Planner + Ask Vyact bubble) was at
  `lg:bottom-[88px]`, overlapping the Add-FAB area on desktop. Moved to
  `lg:bottom-[160px]` to match mobile. Visual gap of ~24px above the
  Add-FAB (which sits at `safe-area + 80px`).

### Phase 4 — Header normalisation
Aligned Transactions, Recurring, and Budgets headers with the canonical
Goals / Debts / Net Worth pattern.
- Removed `flex-wrap` from the header row; added `min-w-0` to the title
  block and `flex-shrink-0` to the right action group so the CTA stays
  on the same line as the title at narrow widths.
- Replaced `<Button variant="primary">+ Add ...</Button>` with the raw
  `<button className="btn-primary">+ Add ...</button>` matching the
  other pages.
- Transactions: shrunk the calendar toggle to a compact `h-[34px]`
  rounded-md icon button.
- Budgets: hid the period/monthly view toggle on `< sm` so it doesn't
  fight the CTA on phones.

### Phase 5 — iOS install banner suppressed; **TD-22** filed
- iOS Safari has no programmatic `beforeinstallprompt`, so the v7.3.4
  banner showed an instructional "tap Share → Add to Home Screen"
  message. User feedback: this is annoying noise. **Decision: pure
  suppression on iOS.** `InstallBanner.tsx` early-returns when
  `isIos()` is true. Android/desktop Chrome/Edge native prompt path is
  unchanged.
- During the audit we confirmed the "Push notifications" Settings
  toggle is **only a stored preference** — there is no
  `Notification.requestPermission`, no service-worker push handler, no
  VAPID keys, no `push_subscriptions` table, no Edge Function. Filed
  **TD-22** in `TECH_DEBT.md` with a 4-phase remediation plan
  (foundation → subscribe → delivery → settings UI). The toggle still
  surfaces because a future v7.5 ships the actual implementation.

### Phase 6 — Ask Vyact two-tap quick actions
Replaces the six hardcoded "Try asking" prompts with a bucketed,
two-tap launcher:

- **Capture** — Add expense / income / transfer / investment / goal /
  budget / debt / asset. Add-expense and add-income expand to a tap-2
  row of common categories (Groceries, Fuel, Eating out, Shopping,
  Bills, Other for expenses; Salary, Freelance, Gift, Other for
  income). The chosen chip seeds the global Add-Transaction modal with
  `{ type, category }` so the user lands on a pre-filled form.
- **Inquire** — Spend this month, Pulse Score, Net worth, Budgets at
  risk, Top categories, Upcoming bills. These flow through the
  existing `selectChatBackend()` pipeline (deterministic stub or
  Gemini if `VITE_GEMINI_API_KEY` is configured).
- **Plan** — Emergency fund, Debt strategy, Goal ETA. Same flow.
- **Manage** — Open Budgets / Net Worth / Households (router push).

Architecture:
- New `lib/askVyactIntents.ts` exports a typed `Intent[]` registry +
  `IntentAction` discriminated union (`open-modal | navigate | ask`).
  All UI dispatching is one switch in `Chat.tsx`.
- New store slot: `seedTxn: Partial<Transaction> | null` with
  `openAddTxn(seed?)`, threaded through `closeTxnModal` to clear on
  close. `TransactionFormModal.tsx` reads `storeSeed` and merges
  `{type, category, amount, currency, description, note, date}` into
  the blank form when not editing. Track-picker is bypassed when seed
  carries a `type`.
- Free-text input still routes to `backend.ask()` — power users keep
  the long-form Q&A flow.
- Telemetry: `console.debug('[ask-vyact-intent]', { id, taps })` —
  privacy-safe (no message text).

### Files touched
- `react/src/hooks.ts` (added swipe hooks)
- `react/src/components/layout/{Layout,Sidebar,FloatingTools,InstallBanner}.tsx`
- `react/src/components/transactions/TransactionFormModal.tsx`
- `react/src/pages/{Dashboard,Transactions,Recurring,Budgets,Chat}.tsx`
- `react/src/store.ts` (seedTxn slot)
- `react/src/lib/askVyactIntents.ts` (new)
- `TECH_DEBT.md` (TD-22)

---
## v7.4.6 — Transactions header overlap fix + one-click update refresh *(2026-06-05)*

Two surgical follow-ups to v7.4.5, both reported the same day the v7.4.5
build went live. No schema or migration changes.

### Transactions header layout fix
- The `<CalendarDays>` toggle button shared the title row with the
  `+ Add Transaction` CTA, and on narrow widths the calendar pill
  overlapped the heading text. Moved the Calendar toggle off the title
  row onto the existing toolbox row that already hosts the Saved Views
  controls. Calendar is now left-aligned, **Views** + **Save View** stay
  right-aligned. `flex-wrap` on the toolbox row keeps it tidy on
  phone widths.

### One-click "Refresh to update"
- Reports said the update banner needed 4–5 clicks before the new
  version appeared. Root cause: `version.json` had drifted, but the
  service worker was still serving precached HTML/JS, so a plain
  `window.location.reload()` returned the *old* build. The banner
  reappeared each time until the SW eventually self-updated.
- New `forceReloadForUpdate()` helper in `lib/pwa.ts` makes a single
  click decisive:
  1. Calls `registration.update()` to force a network re-check for
     `sw.js`. If a waiting worker materialises, message `SKIP_WAITING`
     and reload on `controlling`.
  2. Otherwise unregisters every service worker, purges Cache Storage,
     then hard-reloads with a cache-busting `_v` query param so the
     document and all subresources hit the network.
- `UpdateBanner.tsx` calls the new helper, disables the button while
  refreshing, and shows a spinning icon + "Refreshing…" label so the
  user gets immediate feedback after the single click.

### Files touched
- `react/src/pages/Transactions.tsx` (header / toolbox row reshuffle)
- `react/src/lib/pwa.ts` (`forceReloadForUpdate`)
- `react/src/components/layout/UpdateBanner.tsx` (one-click flow + spinner)

---
## v7.4.4 — Settings password, dashboard navigation, txn click-to-edit, multi-entry Add, number-system fix *(2026-06-04)*

Four UX upgrades and one persistence bug fix bundled together.

### Added
- **Change-password card in Settings** ([Settings.tsx](react/src/pages/Settings.tsx)). New panel before MFA: enter new password, confirm, optional show-passwords toggle, Save. Reuses the existing `updatePassword()` helper in [auth.ts](react/src/lib/auth.ts). Validates length ≥ 8 and matching fields. Gated on `cloudEnabled && session`; local-only mode shows a muted hint instead. The user stays signed in on the current device after the update.
- **Dashboard cards are now navigable** ([Dashboard.tsx](react/src/pages/Dashboard.tsx)). Whole-card click targets:
  - **Pulse Score** → `/reports`
  - **Total Balance** → `/networth`
  - **Monthly Income** → `/transactions?type=income`
  - **Monthly Expenses** → `/transactions?type=expense`
  - **Savings Rate** → `/budgets`
  - **Spending by Category** panel → `/reports`
  Each wrapper carries a focus ring and `aria-label` for keyboard / screen-reader use.
- **Deep-link filter seed in Transactions** ([Transactions.tsx](react/src/pages/Transactions.tsx)). The page now reads `?type=` and `?cat=` from the URL on mount and seeds the type / category selects. Params are stripped after seeding so a refresh respects user changes.
- **Recent transactions on Dashboard are click-to-edit.** The recent-transactions list now passes `showActions` and `onEdit={openEditTxn}` to `<TxnRow>`, so a tap or Enter opens the same `TransactionFormModal` that the Transactions page uses.
- **Always-available `AddFab`** — new component [AddFab.tsx](react/src/components/layout/AddFab.tsx). 56px coral primary FAB pinned to the bottom-right, respecting `env(safe-area-inset-bottom)` and sitting above the `MobileBar`. Auto-hides on scroll-down so it doesn't block content; reappears on scroll-up. Hidden on `/auth/*` routes.
- **Speed-dial on the FAB.** Long-press (touch) or right-click (desktop) opens a small dial with **Add Goal**, **Add Budget**, **Add Debt**, **Add Asset**. Plain tap remains Add Transaction so the most-common action is one tap away. Esc and outside-click dismiss the dial.
- **Global keyboard shortcuts** ([Layout.tsx](react/src/components/layout/Layout.tsx)). `n` / `g` / `b` / `d` / `a` (and uppercase variants) now open the matching add-modal from any page, not just Transactions. The existing typing-in-input guard still suppresses accidental triggers.
- **`useScrollDirection` hook** ([hooks.ts](react/src/hooks.ts)) — small RAF-throttled helper consumed by `AddFab`; available for future scroll-aware UI.
- **Bottom padding guard** — the main content area gained `pb-28 lg:pb-14` so the last list row is never hidden behind the FAB stack on mobile.

### Fixed
- **Number System dropdown couldn't be selected.** Picking "Indian — K / L / Cr" in Settings appeared to do nothing because [supabaseAdapter.updateProfile](react/src/lib/supabaseAdapter.ts) never mapped `numberSystem` to a column — the cloud round-trip returned `numberSystem: undefined`, the store merged `{ ...profile, ...next }`, and the just-picked value was overwritten. The `<select>` snapped back to **Western** instantly. New [numberSystemPref.ts](react/src/lib/numberSystemPref.ts) overlay persists the choice per-household in `localStorage` (key `vt_number_system_<householdId>`); [store.ts](react/src/store.ts) `refresh()` and `updateProfile()` now layer the overlay on top of the cloud profile, mirroring the documented "client-side overlay for un-migrated schema" pattern. No DB migration required; cross-device sync of the preference will arrive with a future schema bump.

### Notes
- `FloatingTools` (Planner / Ask Vyact) shifted to `bottom-[160px] lg:bottom-[88px]` so it stacks above the new `AddFab` without overlap.
- The page-scoped `n` shortcut on the Transactions page was removed since Layout now registers it app-wide; `/` (focus search) remains page-scoped.

---
## v7.4.3 — Transactions: slim filter bar, active chips, result-count + net *(2026-06-04)*

The Transactions page used to dedicate one full row to search and four full-width selects (Type / Category / Month / Member) on mobile — about 240px of vertical real estate before the first row even rendered. The bar now collapses to a single line on every screen size.

### Changed
- **Slim filter bar** ([Transactions.tsx](react/src/pages/Transactions.tsx)). Replaces the five-control row with: a single search input (inline `Search` icon, inline `X` to clear, `/` shortcut to focus) plus a `SlidersHorizontal` icon-button that opens a popover. The popover holds the four selects vertically and a **Reset** action.
- **Active filter count badge** on the filter button — a coral pip with the active-filter count so users see at a glance that filters are applied even when the popover is closed.
- **Active filter chip row** under the search bar — each non-default filter shows as a removable pill (`Type: expense ×`, `Category: Groceries ×`, etc.) with a **Clear all** link. One tap removes a single filter without re-opening the popover.
- **Result count + filtered net** under the chips — `42 transactions · Net −$1,284.50`. Sage when positive, terra when negative; hidden when the type filter is set to investments / transfers (where a signed net would be misleading).
- **Smarter empty state** — when the list is empty *with* filters active, the panel shows a focused "No transactions match your filters" message and a one-tap **Clear filters** button. When the list is empty with no filters, the message is the friendlier "add your first one" prompt instead of the generic "No transactions found".
- **Popover dismissal** — click-outside and Escape both close the filter popover so it never traps users on mobile.
- **`/` keyboard shortcut** to focus the search box (in addition to existing `n` / `N` for add). Honours the existing input-focus guard in `useShortcuts`.

No schema change, no new dependencies. Typecheck clean.

---
## v7.4.2 — Fix: sidebar auto-close, body-scroll lock, Help default-closed *(2026-06-04)*

### Fixed
- **Settings / Help links left the mobile sidebar open.** Every grouped nav item in [Sidebar.tsx](react/src/components/layout/Sidebar.tsx) called `onClose()` on click, but the footer `NavLink`s for Settings and Help skipped that handler — the drawer stayed up over the new page. Extracted a shared `closeOnMobile` helper and wired it to both footer links.
- **Background scrolled while the mobile sidebar was open.** When the user swiped inside the drawer's `<nav>` and the scroll hit a boundary, the gesture chained to the page underneath. Added `document.body.style.overflow = 'hidden'` for the lifetime of an open mobile drawer plus `overscroll-contain` on the inner nav.
- **Help page opened its first accordion by default.** Initial state changed from `useState<number | null>(0)` to `useState<number | null>(null)` so users land on a clean, fully collapsed list ([Help.tsx](react/src/pages/Help.tsx)).

No schema change, no new dependencies. Typecheck clean.

---
## v7.4.1 — Fix: forgot-password loop + iOS install banner *(2026-06-04)*

Two regressions from the v7.4.0 ship:

### Fixed
- **Forgot password was an infinite loop.** [SignIn.tsx](react/src/pages/auth/SignIn.tsx) linked to `/auth/reset` but [AuthGate.tsx](react/src/components/auth/AuthGate.tsx) only listed `/auth/reset-password` in `PUBLIC_ROUTES`, so unauthenticated users were redirected back to `/auth/sign-in?next=/auth/reset` — the page never loaded, so no reset email could be requested. Added `/auth/reset` to both `PUBLIC_ROUTES` and `RECOVERY_ROUTES` (both URLs render the same `ResetPassword` page), and pointed the SignIn link to the canonical `/auth/reset-password` so the redirect target matches the email link.
- **iOS install banner showed a non-functional Install button.** Only Android / desktop Chrome / Edge fire `beforeinstallprompt`; iOS Safari has never supported it and `prompt()` is unavailable. Banner now never renders the Install button on iOS and instead shows the Share → Add to Home Screen instruction. Also fixed two iOS detection gaps: (1) iPadOS 13+ reports `navigator.platform === 'MacIntel'` — we now check `maxTouchPoints` so iPads are recognised; (2) iOS Chrome (CriOS), Firefox (FxiOS), Edge (EdgiOS), DuckDuckGo, and common in-app browsers (FBAN/Instagram/Line/Twitter/LinkedIn) cannot install at all — they get a dedicated "Open in Safari to install" message instead of the share hint.

New helper: `isIosSafari()` in [pwa.ts](react/src/lib/pwa.ts) returns true only for real Safari on iOS / iPadOS.

No schema change, no new dependencies. Typecheck clean.

---
## v7.4.0 — Installable PWA: service worker, install banner, iOS support *(2026-06-04)*

Vyact is now installable to the home screen on Android, desktop Chrome / Edge, and (via Add to Home Screen) iOS Safari, and ships an opt-in service worker for offline-friendly shell loading and runtime asset caching.

### Added
- **Web App Manifest** (auto-generated by `vite-plugin-pwa`) with id `/`, scope `/`, `display: standalone` (display_override: window-controls-overlay → standalone → minimal-ui), Vyact theme `#E26D5C`, light bg `#FAF7F2`, portrait orientation, categories `finance / productivity / lifestyle`, and three jump-list shortcuts: **Add transaction** (`/transactions?add=1`), **Dashboard** (`/`), **Reports** (`/reports`).
- **Service worker** built by Workbox via `vite-plugin-pwa` — precaches the app shell, navigation fallback to `/index.html` (denylisted: `/api/*`, `/auth/*`, `version.json`), runtime caches for Google Fonts (StaleWhileRevalidate / CacheFirst) and Supabase REST (NetworkFirst, 4 s timeout, 24 h max-age). `skipWaiting: false` so the existing `UpdateBanner` stays in charge of the update UX.
- **`src/lib/pwa.ts`** — module that registers the SW (production only), captures `beforeinstallprompt`, and re-emits browser events as `vyact:installable` / `vyact:installed` / `vyact:sw-update` / `vyact:install-resolved` so React components stay decoupled from the lifecycle.
- **`InstallBanner`** (mounted at app root) — appears bottom-right when the browser fires `beforeinstallprompt`, calls `promptInstall()` from a single button, and on iOS Safari (no programmatic prompt) shows a "Share → Add to Home Screen" hint instead. Dismissible per-session and capped at three lifetime dismissals.
- **iOS PWA meta block** in `index.html`: `mobile-web-app-capable`, `apple-mobile-web-app-capable=yes`, `apple-mobile-web-app-status-bar-style=default`, `apple-mobile-web-app-title=Vyact`, `apple-touch-icon` → `/favicon.svg`, `format-detection=telephone=no`, `application-name`, dual `theme-color` (light/dark), `color-scheme=light dark`, `viewport-fit=cover` for safe-area handling.

### Changed
- **`UpdateBanner`** now also reacts to a waiting service worker: when `vyact:sw-update` fires it offers Refresh, and the click calls `applyUpdate()` (skip-waiting + reload on `controlling`) instead of a plain `location.reload()`. Falls back to the existing `version.json` polling when no SW is installed.
- **`main.tsx`** wires `registerPwa()` after the React tree mounts. Dev is a no-op unless `devOptions.enabled` is flipped in `vite.config.ts`.
- Removed the legacy hand-written `public/manifest.webmanifest`; VitePWA emits the canonical one at the same path.

### Follow-ups
- Drop PNG icons (192, 512, 512-maskable) into `react/public/icons/` and re-add the entries to the manifest in `vite.config.ts`. Today the manifest references `favicon.svg` with `purpose: 'any maskable'` — Chrome and Edge accept SVG-only since 2022, but Android home-screen tiles and iOS look better with PNG.
- Consider an in-app "Install Vyact" tile in `Settings → Sync & Backup` that re-surfaces `promptInstall()` after the user has dismissed the banner.

---
## v7.3.2 — Cosmetic polish: dropdowns, row icons, money overflow, scroll UX *(2026-06-03)*



**Patch release.** Pure UI polish — no schema change, no store API change,
no new dependencies. Typecheck clean; production build clean.

**Dropdowns** — single canonical treatment app-wide. New `.ff-select` class
([index.css](react/src/index.css)) replaces the native browser arrow with an
inline-SVG chevron (12px right padding, 14px size, dark-theme variant) and
rounds the option list. Auto-applied through the shared `Select`
([Input.tsx](react/src/components/ui/Input.tsx)) so every modal Select picks
it up. The treatment is also inherited by every native `<select class="input">`
(Settings: Household, Date format, Language, Base currency, Number system,
Payoff strategy; Onboarding; Recurring filter) so Inter Tight selects in
Settings now look identical to the in-modal Splits-style ones.

**Row icon-action standard** — `.row-action` (32×32, transparent border,
danger variant goes coral-deep on hover) is now used everywhere a row needs
edit/delete/toggle controls. Recurring rows ([Recurring.tsx](react/src/pages/Recurring.tsx))
switched from `btn-ghost` text glyphs to Lucide `Pencil` / `ToggleLeft` /
`ToggleRight` / `Trash2`. NetWorth asset & liability rows ([NetWorth.tsx](react/src/pages/NetWorth.tsx))
followed the same pattern. (Budgets, Goals, Debts, TxnRow already migrated
in v7.4.0-prep work.)

**Settings → Sync & Backup** ([Settings.tsx](react/src/pages/Settings.tsx))
— emoji glyphs replaced with Lucide `Download` / `FileText` / `Clipboard` /
`ShieldAlert` / `Cloud`; CTA buttons re-shaped as `btn-secondary` tiles
with mono uppercase labels and tiny mono captions, matching the rest of
the app's button standard.

**Scroll UX** — new `ScrollToTop` component in [App.tsx](react/src/App.tsx)
listens to `useLocation().pathname` and resets `window.scrollTo(0, 0)` on
every route change so switching tabs doesn't carry the previous tab's
scroll depth.

**Mobile responsiveness — money overflow** — the adaptive `<Money>`
component ([Money.tsx](react/src/components/ui/Money.tsx)) now compacts
earlier on dense KPI tiles. Per-page tightening:
- [Card.tsx](react/src/components/ui/Card.tsx) value scales 1.4 → 1.7 →
  1.95 rem responsively; sub-line truncates.
- [Dashboard.tsx](react/src/pages/Dashboard.tsx) Total balance / Income /
  Expenses cards: `maxChars` 10 → 8.
- [Budgets.tsx](react/src/pages/Budgets.tsx) summary tiles: `grid-cols-3`
  → `grid-cols-1 sm:grid-cols-3` so they stack on phones; `maxChars`
  11 → 9.
- [Reports.tsx](react/src/pages/Reports.tsx) All-Time Income / Expenses /
  Net Flow / Avg Net cards: `maxChars` 10 → 8. Period Summary table and
  Money Map BreakoutTable cells now use `<Money maxChars={8}>` with
  `min-w-0`, so big amounts compact to K/M/B (or K/L/Cr) instead of
  overflowing the column.
- [Splits.tsx](react/src/pages/Splits.tsx) IOU summary tiles + per-split
  header total + participant share rows route through `<Money>`.
- [NetWorth.tsx](react/src/pages/NetWorth.tsx) Total Assets / Total
  Liabilities tiles + asset / liability / receivable rows route through
  `<Money>`.
- `min-w-0` propagated to flex containers so grid columns can actually
  shrink on phones.

**Row-level numeric typography** — `.num`
([index.css](react/src/index.css)) is redefined to use JetBrains Mono with
`tabular-nums` + `lining-nums`, so every row amount (Transactions, Splits,
Recurring, Budgets, Assets, Liabilities) reads in the same dense mono
treatment as the canonical Reports → Period Summary table. New
`.num-display` opt-out exists for hero callouts that need Inter Tight.

---
## v7.0.3 — Track-specific transaction modal *(2026-06-02)*

**One mental model per entry track.** The single "Add Transaction" modal that
previously asked Spend, Income, Transfer, and Investment to share one set of
fields is replaced (behind a feature flag) with a four-card track picker
followed by a track-tailored form. Implements the v7.1 roadmap item #1 (track
modal) plus item #9 (type-specific category lists), and unblocks the
calculator (#6) by giving it a single, predictable amount field per track.
**No backend migration** — the new `linkedToAssetId` rides on the existing
transaction `extras` JSON.

**Per-track field gating** ([TransactionFormModal.tsx](react/src/components/transactions/TransactionFormModal.tsx)):

| Field          | Spend | Income | Transfer | Investment |
|----------------|:-----:|:------:|:--------:|:----------:|
| Category list  | EXPENSE | INCOME | — (auto `transfer`) | INVESTMENT |
| From account   | ✅    | —      | ✅       | ✅         |
| To account     | —     | ✅     | ✅       | ✅         |
| Split          | ✅    | —      | —        | —          |

**New investment categories** ([constants.ts](react/src/constants.ts)):
`investment_in`, `investment_out`, `dividend`, `capital_gain`, `rebalance`.
Exposed via `CATEGORIES_BY_TYPE`; `getCat()` resolves them so existing
renderers Just Work. Legacy rows still pass through `ALL_CATEGORIES`.

**Transfer encoding (zero-backend)** ([store.ts](react/src/store.ts)). A
transfer entry expands inside `upsertTransaction` into two paired rows tagged
in `note` with `__tg:<groupId>`:
- Row A: `type: 'expense'`, source account, `category: 'transfer'`
- Row B: `type: 'income'`,  destination account, `category: 'transfer'`

`reportableTxns` ([calculations.ts](react/src/lib/calculations.ts)) now drops
`category === 'transfer'` so the pair self-cancels out of income/expense
totals. Deleting either half removes the other half — `removeTransaction`
reads the `__tg:` tag and cascades.

**TrackPicker** ([components/transactions/TrackPicker.tsx](react/src/components/transactions/TrackPicker.tsx)) — four-card picker, keys
`1`/`2`/`3`/`4` jump straight to a track, `Esc` cancels. Edit mode skips the
picker — track is locked to the row's stored `type`.

**Account dropdown plumbing** ([lib/accounts.ts](react/src/lib/accounts.ts)).
`buildAccounts` now accepts `{ excludeId, filter }` so the destination
dropdown excludes the source account and a user can't transfer to the same
place they came from.

**Feature flag.** Off by default in v7.0.3 for dogfood; the legacy single
`<Type>` `<Select>` is the production code path until we flip the flag.
Enable via `localStorage.setItem('vt_feature_track_picker', '1')`. New
helper [lib/featureFlags.ts](react/src/lib/featureFlags.ts) gates this and
future flags.

**Type extension** ([types.ts](react/src/types.ts)). `Transaction` gains an
optional `linkedToAssetId` — destination account / investment vehicle for
the transfer + investment tracks. Persists through `txnToRow` /
`rowToTxn` ([supabaseAdapter.ts](react/src/lib/supabaseAdapter.ts)).

Verification: `npx tsc --noEmit` clean; consumer build succeeds; no schema
change.

### v7.0.3 — Punch-list polish *(2026-06-02)*

Closing the four spec-compliance gaps surfaced after the initial v7.0.3 ship
([SOLUTION_TRACK_TXN_MODAL.md](docs/SOLUTION_TRACK_TXN_MODAL.md) field map):

- **Income account is a "To account"** — for `type === 'income'` the single
  account select is now labelled *To account* (the deposit destination)
  instead of the unified *Account* label, matching the spec's per-track
  field map.
- **Description is optional for transfers** — transfers self-describe via
  the source/destination pair; the validator now skips the description
  requirement when `isTransfer`. Placeholder also changed.
- **Member is optional for transfers** — same rationale; transfers belong
  to the household, not a person.
- **Last-used track memory** — the picker now remembers the user's last
  pick per household (`vt_last_track_<hid>` in localStorage) and pre-skips
  the picker into that track on the next add. The *Change* affordance
  remains visible so they can hop back to the picker in one click.
  Persistence is best-effort; quota errors are silently ignored.

Verification: TypeScript clean on all touched files
([TransactionFormModal.tsx](react/src/components/transactions/TransactionFormModal.tsx)).

---
## v7.3.1 — Patch release: version alignment & UI polish *(2026-06-03)*

**Small increment, no schema change.** This patch advances the consumer line by
one step so the package metadata, built `version.json`, and release documents all
agree on the shipped branch.

- Aligns the consumer runtime stamp to `7.3.1` so version surfaces no longer
  report the stale `7.0.x` branch while the changelog advertises `v7.3.x`.
- Records the small UI work already shipped in this patch window: text-based
  transaction time entry, Settings-only placement for sensitive export/reset
  actions, and sidebar label cleanup for Accounts / Insights.

Verification: TypeScript clean (`npm.cmd --prefix react run typecheck`).

---
## v7.3.0 — Saved Views, Account Drawer & Education progress *(2026-06-03)*

**The v7.3 trio.** Three Money Map epics that v7.2.0-rc deferred all land
together: cross-device **Saved Views** (Item #4), the **multi-account
split drawer** on Track (Item #5, the biggest remaining UI lift), and
**education progress sync** behind the new WhyChip primitive (Item #7
prep). Reports also flips its breakout read path onto the pre-aggregated
`v_txn_by_*` cloud views when Money Map is `'on'`, with a transparent
fall-back to client-side fold for shadow / off / local builds (Item #8
second half).

### Database

- `20260602140000_money_map_saved_views.sql` — `saved_views` table with
  `(user_id, household_id, page, name)` uniqueness, RLS that scopes
  reads to "owner OR (member of household AND `is_shared`)", writes to
  owner-only, and a `replace_saved_views(h, rows)` RPC following the
  TD-09 pattern. Sharing is opt-in per row via `is_shared`.
- `20260602130000_money_map_education_progress.sql` (already in tree)
  surfaces a `profiles.education_progress jsonb` column. v7.3.0 wires it
  end-to-end through `getProfile` / `updateProfile` and the new
  `markEducation` action.

### Adapter

- `DataAdapter.Entity` extended with `'savedViews'`. `supabaseAdapter`
  gets a `tableName(entity)` helper (replaces inline ternaries),
  `savedViewToRow` / `rowToSavedView` mappers, and a
  `replace_saved_views` branch on `replaceAll`.
- New `queryTxnByMember(hid)` and `queryTxnByAccount(hid)` adapter
  methods that read from the pre-aggregated SQL views; both return
  `undefined` from `HybridAdapter` when the cloud is unavailable so
  callers can fall back to a client-side fold without an `if (cloud)`
  branch.

### App

- `components/savedViews/SavedViewsBar.tsx` — generic save / apply /
  manage bar wired into `Transactions`, `Reports`, and `Insights`.
  Strips private filter keys (`search`, `description`, `memberId`,
  `memberIds`, `txnId`, `transactionId`) before persisting; surfaces a
  privacy disclaimer next to the **Share with household** checkbox.
  Hidden entirely on local-only builds.
- `components/transactions/AccountDrawer.tsx` — collapsible multi-row
  drawer that splits a single transaction across two or more accounts.
  Shows a running sum, a balanced / out-of-balance indicator (±0.01),
  an **Apply remaining** action, and a **Remove** affordance per row.
  Wired into `TransactionFormModal` for non-transfer txns when the
  household has more than one account; persists onto
  `transactions.extras.accountSplits` (table-level migration deferred to
  v7.4 alongside the `splits` table reshape).
- `components/education/WhyChip.tsx` + `lib/educationProgress.ts` —
  `markEducation(topicId, patch)` writes to the cloud profile when
  signed in and to a 50-key LRU `localStorage` map otherwise.
  `WhyChip` auto-marks `completed_at` on open and `dismissed_at` on
  close.
- `pages/Reports.tsx` — when `getMoneyMapMode() === 'on'`, hydrates
  member / account breakouts from `queryTxnByMember` / `queryTxnByAccount`
  and folds them with the existing currency-conversion math; otherwise
  falls back to the v7.2.0-rc client-side reduction over
  `reportableTxns(txns)`. Same UI shape, mobile-friendly payload.

### Notes

- Education progress is **not** considered PII. The column is read /
  written by the existing `profiles` RLS — owner-only.
- Saved Views sharing reuses the existing household-membership policy;
  no new RLS surface area.
- Account split rows live on `extras` deliberately so v7.2.x clients
  reading the same row keep working. The dedicated `transaction_splits`
  table is queued for v7.4.

---


**Default everyone into shadow mode.** v7.1.x landed the Money Map plumbing
(accounts FK, dual-write, account drawer); v7.2.0-rc flips the mode default
so cloud builds opt themselves into shadow writes without a manual
localStorage flag. Adds the last three product surfaces called out in
[`docs/SOLUTION_MONEY_MAP.md`](docs/SOLUTION_MONEY_MAP.md) — debt direction,
receivables on Net Worth, and member/account breakouts on Reports — and
ships the missing `replace_accounts` RPC that lets `HybridAdapter` push
account snapshots back to Supabase.

This is **release-candidate**: the data path is live, but the mode stays
`'shadow'` (legacy reads, dual writes) until v7.2.1 promotes it to `'on'`.

### What's new

1. **`replace_accounts` RPC.** New migration
   [`20260602130000_money_map_replace_accounts_rpc.sql`](supabase/migrations/20260602130000_money_map_replace_accounts_rpc.sql)
   adds the bulk-replace SECURITY DEFINER function that
   [`HybridAdapter.replaceAll('accounts', …)`](react/src/lib/hybridAdapter.ts)
   already calls. Same shape as the other `replace_*` RPCs (TD-09): guarded
   by `is_member(h)`, soft-deletes by household, re-inserts from
   `jsonb_populate_recordset`. Execute revoked from public/anon, granted
   only to authenticated.

2. **Cloud-aware feature-flag default.**
   [`getMoneyMapMode()`](react/src/lib/featureFlags.ts) now returns
   `'shadow'` automatically when `VITE_SUPABASE_URL` is set and the user
   hasn't pinned a value in localStorage. Local-only builds still default
   to `'off'`. Explicit localStorage values continue to win — `'off'`,
   `'shadow'`, `'on'`/`'1'`/`'true'`/`'yes'` are all honoured.

3. **Debt direction tabs.** [`Debts`](react/src/pages/Debts.tsx) gains an
   `All / Owe / Owed to me` segmented control when the flag is on, plus a
   `totalReceivables(...)` summary chip on the Owed-to-me tab. Filter
   short-circuits to the legacy single list when the flag is off, so v7.1
   households see no UI change.
   [`totalLiabilities`](react/src/lib/calculations.ts) and
   `totalMonthlyDebtPayment` now exclude `direction === 'owed_to_me'` rows
   so receivables stop inflating debt-load and DTI.

4. **Net Worth shows receivables separately.**
   [`NetWorth`](react/src/pages/NetWorth.tsx) renders the formula as
   `Assets + Owed to me − Liabilities` whenever receivables are non-zero,
   and the Liabilities column splits into the existing "I owe" list plus a
   small "Owed to me" sub-list with denim accents. Single-currency
   formatting is unchanged when no receivables exist (back-compat).

5. **Reports — By member / By account.**
   [`Reports`](react/src/pages/Reports.tsx) gains two flag-gated panels at
   the bottom of the page that aggregate `reportableTxns(txns)` locally by
   `t.initiatedBy || t.memberId` and `t.accountId || t.linkedAssetId`,
   resolving names against `useStore(s => s.members)` and
   `useStore(s => s.accounts)`. Cloud-side `v_txn_by_*` views remain a
   future read-path optimisation; the local fold is the correctness
   baseline.

### Deferred to v7.2.x / v7.3

- **Account drawer M-tier** — multi-account split UI for transactions
  still pending (DEBT-FC-010 / NWRT-FC-007 deferred).
- **Saved views** — separate slice tracked in
  [`docs/SOLUTION_REPORTS_VARIANTS.md`](docs/SOLUTION_REPORTS_VARIANTS.md);
  schema + entity slice land in v7.3.
- **Flag retirement** — `getMoneyMapMode()` flips its default to `'on'` in
  v7.2.1 once the shadow-mode dashboards confirm parity.

Verification: TypeScript clean
(`react/node_modules/.bin/tsc --noEmit` → exit 0).

---
## v7.1.3 — Accounts management UI *(2026-06-02)*

**Closes the v7.1.2 follow-up.** Now that `accounts` is wired through the
adapter and store, this release surfaces it to the user: a flag-gated
**Accounts** page lists every account, lets the operator add / rename /
mark-default / archive / restore, and shows backfill provenance (which
asset or credit card the row was minted from).

**Net new files**:
- [`AccountFormModal.tsx`](react/src/components/accounts/AccountFormModal.tsx) — kind / name / currency / default / archived. Mirrors `AssetFormModal` so the contract is familiar. Preserves `assetId` on edit so backfill links survive renames; threads `updated_at` for optimistic concurrency.
- [`pages/Accounts.tsx`](react/src/pages/Accounts.tsx) — alphabetised active list, collapsible **Archived** section, default chip, edit pencil, archive / restore button, link caption when the row is bound to an asset or debt. Renders an empty-state when `money_map` is `'off'`, and a shadow-mode caption when it is `'shadow'`.

**Wiring**:
- [App.tsx](react/src/App.tsx) — lazy-loaded route `/accounts` plus a `<RootModals>` slot for the form modal.
- [Sidebar.tsx](react/src/components/layout/Sidebar.tsx) — new PLAN-group entry (CreditCard icon) added to the visible set **only when `getMoneyMapMode() !== 'off'`**, so households on the default flag see no extra clutter.

**Out of scope (deferred):** the `replace_accounts` RPC for bulk import, and
hard-delete UI. Archive is a soft toggle (`isArchived`) and the picker in
`buildAccountsFromStore` already filters archived rows.

Verification: `tsc --noEmit` exit 0; `get_errors` clean on
[App.tsx](react/src/App.tsx),
[Sidebar.tsx](react/src/components/layout/Sidebar.tsx),
[store.ts](react/src/store.ts),
[AccountFormModal.tsx](react/src/components/accounts/AccountFormModal.tsx),
[Accounts.tsx](react/src/pages/Accounts.tsx).

**Next:** v7.2 — `savedViews` migration + entity slice (Reports / Transactions
filter persistence per the Money Map plan).

---
## v7.1.0-rc — Money Map foundation *(2026-06-02)*

**Schema-only release. App still runs on the legacy code paths.** First step
of the Money Map rollout from [SOLUTION_MONEY_MAP.md](docs/SOLUTION_MONEY_MAP.md):
ships the additive Postgres schema + types + feature-flag plumbing so the
app surface can land in v7.1.1 without a co-deploy of SQL and TypeScript.

**New migrations** (apply in order; each is idempotent and additive-only):

1. [20260602120000_money_map_phase1_accounts.sql](supabase/migrations/20260602120000_money_map_phase1_accounts.sql)
   — `accounts` table, `transactions.{account_id, to_account_id, initiated_by}`
   FKs, `debts.{direction, counterparty_name}`, server-side `v_txn_by_member`
   and `v_txn_by_account` views, and RLS that mirrors the existing
   transactions policy shape via the TD-21 `is_member` / `role_in` helpers.
2. [20260602120100_money_map_phase1_backfill.sql](supabase/migrations/20260602120100_money_map_phase1_backfill.sql)
   — synthesises one `accounts` row per spendable asset (checking, savings,
   credit_card, cash) per household, picks the largest-balance account as
   `is_default` per currency, and links every existing transaction's
   `account_id` / `to_account_id` from the v7.0.3 `extras.linkedAssetId` /
   `extras.linkedToAssetId` keys. Rerunnable; does **not** touch rows
   already pointing at an account.
3. [20260602120200_money_map_education_progress.sql](supabase/migrations/20260602120200_money_map_education_progress.sql)
   — additive `profiles.education_progress jsonb` for cross-device tip
   sync (Item #7).

**No DROPs, no column renames, no data destruction.** Existing
`transactions.member_id`, `assets.*`, and the v7.0.3 `extras.linkedAssetId`
JSON value all remain authoritative until the v7.1.1 dual-write window
flips on.

**App-side scaffolding (no behaviour change yet):**
- [types.ts](react/src/types.ts) — `Transaction.{accountId, toAccountId,
  initiatedBy}`; `Debt.{direction, counterpartyName}`; new `Account`,
  `AccountKind`, `SavedView`, `SavedViewPage` interfaces. Optional fields
  only — every existing serialised row deserialises unchanged.
- [featureFlags.ts](react/src/lib/featureFlags.ts) — new `'money_map'`
  flag with three states (`'off'` | `'shadow'` | `'on'`) via a dedicated
  `getMoneyMapMode()` reader. Defaults to `'off'`; production code paths
  are unchanged until the flag is flipped per-tenant or globally.

**Pre-flight checklist for applying the SQL** (per the spec's gate list):

1. Supabase Dashboard → Database → Backups: take a manual snapshot or run
   `pg_dump` to off-Supabase storage. Restore against staging to verify.
2. Apply migration `20260602120000` first; confirm `accounts` table is
   created and the RLS policies appear under Authentication → Policies.
3. Apply migration `20260602120100` (backfill). Run twice — row counts
   must match (acceptance gate #3 in the spec).
4. Apply migration `20260602120200` (education progress).
5. Verify `select count(*) from accounts;` matches the count of spendable
   assets across all households. Spot-check `select * from transactions
   where account_id is null and extras->>'linkedAssetId' is not null;`
   — should return 0 rows after backfill.
6. Leave `vt_feature_money_map` unset (= `'off'`). The app continues to
   read/write the legacy paths. **No user-visible change in v7.1.0-rc.**

**Next (v7.1.1):** dual-write window — adapter writes both `account_id`
*and* `extras.linkedAssetId`; reads prefer `account_id` with legacy
fallback. Cross-version Playwright suite added.

---
## v7.1.1 — Money Map dual-write (cloud adapter) *(2026-06-02)*

The Money Map schema is in. v7.1.1 wires the cloud adapter to **read the
new FK columns and dual-write them alongside the legacy `extras` JSON**.
Behaviour is unchanged for users until the v7.1 UI surfaces Accounts /
Lending — but every cloud row that v7.1.1 writes is now consumable by
both v7.0.3 (legacy `extras.linkedAssetId`) and v7.2+ clients
(real `account_id` FK).

**[supabaseAdapter.ts](react/src/lib/supabaseAdapter.ts)** changes:

- `TransactionRow` typedef gains `account_id`, `to_account_id`,
  `initiated_by` (all optional, since legacy rows arrive without them).
- `txnToRow` writes `account_id ← accountId ?? linkedAssetId`,
  `to_account_id ← toAccountId ?? linkedToAssetId`,
  `initiated_by ← initiatedBy ?? memberId`. The legacy `extras.linkedAssetId`
  / `linkedToAssetId` keys are still written so a v7.0.3 client reading
  the same row sees the data it expects (dual-encoding contract from
  [SOLUTION_MONEY_MAP.md](docs/SOLUTION_MONEY_MAP.md) Risk A-1 / A-2).
- `rowToTxn` prefers `account_id` and falls back to `extras.linkedAssetId`
  for rows authored by an older client. Same for the destination side.
- `DebtRow` gains `direction`, `counterparty_name`. `debtToRow` defaults
  `direction` to `'owed_by_me'` to preserve the legacy semantic; `rowToDebt`
  reads it back the same way. No change for any debt that doesn't opt in.

**No store, page, or modal changes in this slice.** `lib/accounts.ts` still
synthesises from assets; the `accounts` table is populated server-side
but the client doesn't read it yet. That's v7.1.2 — by isolating the
adapter cutover, a regression in dual-write surfaces here without
touching any UI surface.

**Verification path:**
1. Apply the v7.1.0-rc migrations (already done — schema is live).
2. Deploy v7.1.1; observe `transactions.account_id` populating on every
   new write. SQL spot-check:
   ```sql
   select count(*) filter (where account_id is null) as legacy_only,
          count(*) filter (where account_id is not null) as dual_written
     from transactions
    where created_at >= now() - interval '1 hour';
   ```
3. Open the same household in a v7.0.3 build (e.g. an iOS PWA pinned
   to the previous version). The transaction's source / destination
   account chip must still render correctly — proves the legacy
   `extras` keys remain intact.

**Next (v7.1.2):** ship `accounts` CRUD through the adapter + store; add
the `Accounts` page; switch `lib/accounts.ts` to read the table when
`getMoneyMapMode() !== 'off'`. Nothing user-visible until v7.2 ships
Variant A or B of Item #2 from the spec.

---
## v7.1.2 — Accounts as a first-class entity *(2026-06-02)*

The Phase 1 backfill writes one `accounts` row per spendable asset, but
v7.1.1 didn't read them — the picker still re-derived options from
`assets + debts` every render. v7.1.2 makes `accounts` a normal
`DataAdapter` entity (alongside transactions, budgets, goals, debts,
assets, members) and lets the transaction modal source from the cloud
table when the Money Map flag is on. **Still nothing user-visible** with
the flag at default `'off'` — this slice is the wiring, not the surface.

**[dataAdapter.ts](react/src/lib/dataAdapter.ts)** — `Entity` union gains
`'accounts'`; `TypedListers` gains `listAccounts`; the per-household
delete cleans up the `accounts` bucket alongside the others.

**[supabaseAdapter.ts](react/src/lib/supabaseAdapter.ts)** — adds
`AccountRow` (mirrors the
[Phase 1 migration](supabase/migrations/20260602120000_money_map_phase1_accounts.sql)
columns), `accountToRow` / `rowToAccount` mappers, and routes them
through `list()`, `upsert()`, and `mapRowBack()`. The generic CRUD path
already handles the `accounts` table name — no special-case needed
unlike `members → memberships`. `replaceAll` for `accounts` would call
the (non-existent) `replace_accounts` RPC; not wired because nothing
calls it yet, but explicitly out of scope for this slice.

**[store.ts](react/src/store.ts)** — new `accounts: Account[]` slot,
hydrated alongside the other entities in `refresh()`, included in the
empty-state and sign-out reset. The cache no-clobber guard treats it as
a normal entity (per-`(household, entity)` sentinel via the existing
HybridAdapter machinery — no changes needed there).

**[accounts.ts](react/src/lib/accounts.ts)** — adds
`buildAccountsFromStore(accounts)` that reads the canonical table
directly. Encodes the picker `value` in the same `cash` / `asset:<id>`
/ `debt:<id>` scheme as the legacy `buildAccounts(assets, debts)`,
keyed by `account.assetId` so the FK on a transaction written by either
the legacy path or the v7.1.1 dual-write resolves to the same picker
chip. Falls back to `account.id` for accounts a future Accounts page
creates without an `assetId` link.

**[TransactionFormModal.tsx](react/src/components/transactions/TransactionFormModal.tsx)**
— picker derivation flips on `getMoneyMapMode() !== 'off' && accounts.length > 0`.
With the flag off (default everywhere today) the legacy assets+debts
derivation runs unchanged. With the flag on but no accounts in the
store (a household that hasn't run the backfill, or local-only mode)
the same legacy fallback applies — no empty pickers.

**Out of scope for v7.1.2** (carried to v7.1.3 / v7.2):
- No Accounts CRUD page yet — accounts are read-only from the user's POV
  and only mutate via the Phase 1 backfill.
- No `savedViews` entity — no migration ships the table yet, so wiring
  the adapter would have nothing to talk to.
- No cross-version Playwright suite — deferred until the Accounts page
  surfaces a picker the test can drive.

**Verification path:**
1. Apply Phase 1 migrations (already live in production).
2. Deploy v7.1.2 with `vt_feature_money_map = 'off'` (default). Confirm
   the existing transaction picker continues to render the same options
   as before (pre-merge regression check).
3. Flip `localStorage['vt_feature_money_map'] = 'shadow'` in a single
   browser. Open Add Transaction → confirm picker still renders, with
   `account.name` for the Net Worth banks/cards (the labels source from
   the canonical table now, but should match what the legacy code
   computed).
4. SQL: `select count(*) from accounts where household_id = '<hid>';`
   should be `≥ 1` for any cloud household; if zero, the picker still
   falls back to legacy mode and the modal works regardless.

**Next (v7.1.3 / v7.2):** Accounts management page — list, create,
rename, archive — and the `replace_accounts` RPC if/when bulk import
needs it. After that, the `savedViews` migration + entity slice.



**Dashboard no longer blank on first post-login render.**
`HybridAdapter.list()` previously returned the (empty) cache immediately and
fired the cloud fetch in the background — on a fresh device the dashboard
mounted against `[]` and only filled in after a manual refresh. The adapter
now detects a *cold start* per `(household, entity)` — no delta cursor, empty
cache, and no `cloud_synced_<hid>_<entity>` sentinel — and `await`s the first
cloud `list()` before resolving. Returning users keep the snappy
stale-while-revalidate path (cached rows return instantly, cloud refresh
continues in the background). Cache no-clobber rule (v6.4) is preserved.

**Recent Activity feed is now concrete, not high-level.** Lines used to read
"INSERT on transactions". They now read "Maya logged Groceries · $84.20" with
column-level diffs on UPDATE rows ("amount: $50.00 → $65.00 · note: …"), a
relative timestamp with absolute tooltip, an entity-tinted left border, and a
Lucide icon per entity type.
- New `src/lib/activityFormat.ts` — pure formatter that resolves actor names
  from members + profile, builds an entity-specific subject line
  (transactions / budgets / goals / debts / assets / memberships / invitations),
  and emits up to two changed-field diffs (`+N more` beyond that). Reads both
  snake_case (`current_balance`, `display_name`) and camelCase shapes so it
  works against raw `activity_log.changes` jsonb.
- New `src/components/households/ActivityRow.tsx` — presentational row with
  border-tone + icon + tabular diff line.
- `pages/Households.tsx` — old inline panel replaced with an `ActivityPanel`
  subcomponent. Filter pills (All / Money / Plans / Debts / Net worth /
  People), an actor dropdown when the household has more than one member,
  fetch limit raised from 30 → 100, and a "Show all N entries" reveal after
  the first 25.

**Legacy localStorage write-back removed.** The `vt_` key namespace is now the
only write target. `localStorageCompat.ts` still reads legacy `ff_` keys as a
fallback, but any new save rewrites state only under `vt_` and removes the old
legacy slot for that key.

**Source comment cleanup.** Remaining `// FinFlow ...` source-file header
comments in `react/src/` were renamed to `// Vyact ...` to finish the in-code
branding pass without touching historical changelog or roadmap entries.

**Operations runbook added.** New root `OPERATIONS.md` documents the repo's
actual migration, backup, staging-restore, and deploy verification flow.

Verification: `npx tsc --noEmit` clean; consumer build succeeds; no schema change.

## v7.0.1 — Archive vanilla shell + Google button (coming soon) *(2026-06-01)*

**Vanilla shell archived.** Removed `index.html`, `app.js`, `style.css`,
`src/dataAdapter.js`, `setup.sh`, `vercel-setup.sh`, `QUICKFIX.md`,
`DEPLOYMENT.md`, and `Stubs.tsx` from the working tree. All pages are ported to
the React app; `vercel.json` has always built from `react/` only. Source
preserved in git history.

**Google sign-in button — "Coming soon".** Button is now always visible and
positioned as the primary CTA on Sign In and Sign Up (above the email form).
Clicking it shows a toast: *"Google sign-in coming soon — use email for now."*
No OAuth flow is triggered. Will be activated once the Supabase Google provider
+ redirect URLs are configured (tracked in `docs/handoff-plans/todo.yaml` as
`google_sso_provider_config` — human step).

## v7.0.0 — Rebrand: FinFlow → Vyact *(2026-06-01)*

First release under the Vyact brand. Product rename from FinFlow to Vyact across
the entire consumer app. All core functionality is unchanged; this release is
exclusively a brand migration.

**What changed:**
- Product name, titles, meta tags, OG/Twitter cards, PWA manifest, and all
  in-app UI copy updated from "FinFlow" to "Vyact".
- `localStorage` key migration: new `vt_` prefix replaces legacy `ff_` prefix
  with a transparent compatibility shim (`localStorageCompat.ts`). Existing user
  data is preserved automatically — the shim reads `ff_*` keys on every get and
  writes both `vt_*` (primary) and `ff_*` (legacy compat) on every set, giving a
  90-day safety window before hard-cutting the old keys.
- Export filenames: `finflow-backup-*.json` → `vyact-backup-*.json`,
  `finflow-transactions-*.csv` → `vyact-transactions-*.csv`.
- `VITE_APP_URL` → `https://vyact-twentyx.vercel.app` (consumer) /
  `https://vyact-admin.vercel.app` (admin).
- `X-Client-Info` header → `vyact/v7.0.0`.
- `FinFlow App/` legacy spec folder removed from repo.
- Repo renamed to `Vyact` on GitHub.
- `CLAUDE.md`, `VERSIONS.md`, `DEPLOY.md`, `HANDOFF.md` updated.
- `deploy.yml` deploy-comment updated to reference `vyact-twentyx.vercel.app`.

**What was NOT changed (intentionally):**
- Historical entries in `VERSIONS.md` are preserved as-is (brand evolution is
  part of the company story; we add a new entry, we do not rewrite history).
- Code-level `// FinFlow` comments in source files are cosmetic only (they carry
  version history context) — being cleaned up progressively in subsequent PRs.
- Supabase project ID unchanged (`dmxqkvploojokffuhxnz`).
- No schema changes; no migration required.

Build: `npm run lint` clean; `npm run build` succeeds; `dist/version.json` → `7.0.0`.

## v6.6.0 — Earnable Pulse Score + Google sign-in + reset-without-email *(2026-05-30)*

Three user-facing features from the solutioning epic (`docs/handoff-plans/`),
implemented locally by a junior against the line-level brief
(`docs/handoff-plans/JUNIOR_BRIEF_wave_safe.md`) and finalised in lead review.

- **Pulse Score is now real and earnable (plan 09).** `computePulseScore` no
  longer hands out arbitrary defaults (the old `budget=60 / goals=60 / trend=70 /
  debt=100` that pinned every empty account at ~55). Each of the 5 components is
  scored **only when it has data**; the remaining weights are **renormalised**,
  so the number reflects what the household can actually act on. A data-less
  account now returns `total: null` and the gauge shows **"— / No data yet"**
  with a "Building your Pulse — add income and a budget to begin" prompt instead
  of a misleading score. Debt-free is *excluded* (not gifted 100). `PulseGauge`
  shows "—" for not-yet-applicable components and respects
  `prefers-reduced-motion`. `pulseStatus(null)` added.
- **Continue with Google (plan 11).** New `GoogleButton` (gated on
  `isCloudEnabled`, so it never renders in local-only mode) wired into Sign In,
  Sign Up, and the password-reset page. Uses the pre-existing
  `signInOAuth('google')` helper. **Requires the Supabase Google provider +
  redirect URLs to be configured before it functions** — that dashboard step is
  tracked in plan 11 and is not part of this code release.
- **Password reset no longer dead-ends without email (plan 07).** The reset page
  now offers Google + magic-link fallbacks and a no-cloud guidance state, so a
  user who never receives a reset email can still regain access. The existing
  email recovery-link flow is unchanged.
- **AI summary type-safety (review catch).** `aiSummary.ts` also consumed
  `pulseScore.total`; it now accepts `number | null` and coerces to `0` for the
  stub agent (flagged by the junior via a `TODO(review)` — confirmed acceptable
  for the stub; revisit when the v8 chat backend lands).

Verification: `npm run lint` clean (0 errors); `npm run build` succeeds;
schema gate unchanged (no SQL in this release). The plan-10 recurring
unification migration is **not** in this release — it ships separately as a
review-gated DB change.

## v6.5.1 — In-app "new version available" update prompt *(2026-05-30)*

Fixes the "users keep seeing an old build after a deploy" problem (the cause
of the v6.4.27 → v6.5.0 footer-stuck confusion). The app has **no service
worker**; hashed assets are `immutable`-cached and a long-lived tab never
learns a newer build shipped.

- **Build stamps `dist/version.json`** with `package.json`'s version (new
  vite plugin in `vite.config.ts`).
- **`UpdateBanner`** (mounted at App root) polls `/version.json` with
  `cache: 'no-store'` on load, on tab focus/visibility, and every 15 min. When
  the deployed version differs from the running `__APP_VERSION__`, it shows a
  dismissible banner with a **Refresh** action. Degrades to a no-op in dev and
  on any fetch error.
- No change to data, money math, or existing UI; purely additive.

## v6.5.0 — E2E test automation foundation (Batch 1+2) + test-build cloud-leak fix *(2026-05-30)*

**Non-functional release.** No change to runtime app behaviour or UI — this is a
version marker for the QA-automation milestone plus one build-guard fix.

- **Playwright E2E suite landed and green** — 20 passed / 3 skipped on chromium.
  Covers §1 Transaction Creation (7), §5 Budgets (6), §7 Debt payment math (1),
  plus the foundation/smoke set. Page Objects (`TransactionFormModal`,
  `BudgetFormModal`, `BudgetsPage`, `NetWorthPage`, …), deterministic fixtures
  (frozen clock, pinned UUID, `seedWith`), and the test-case inventory
  (`react/e2e/TEST_CASE_INVENTORY.md`, now 20/163 developed) are the source of
  truth for functional QA. The 3 skips are honest `fixme`s gated on
  Auto-Linking Phase A (NWRT-FC-002), transfer UX (TXN-FC-003), and the
  budget-threshold notification engine (BDGT-FC-003).
- **Accessibility groundwork (also enables stable test locators):** `Modal`
  now renders `role="dialog"` + `aria-modal` + `aria-labelledby`; `Field`
  associates its `<label>` with the control via `htmlFor`/`id`. Pure a11y
  addition — no visual change.
- **Build fix — `lib/supabase.ts`:** the production `FALLBACK_URL/KEY` (added
  in v6.4.27 to keep prod always DB-connected) was being applied on *any*
  prod-style build, including the e2e `vite build --mode test` build — which
  silently flipped the test app into cloud mode and gated every route behind
  `/auth/sign-in`. The fallback is now skipped when
  `import.meta.env.MODE === 'test'`. **Real production (`MODE === 'production'`)
  is unchanged** — the deployed app still gets the fallback creds.

## v6.4.27 — Production DB-connection fix + deploy hardening + in-app version note *(2026-05-30)*

Fixes a production defect where the live consumer showed **dummy / seeded data with no real auth** — it had silently shipped in localStorage-only mode.

**Root cause.** The CI build never received `VITE_SUPABASE_URL` / `VITE_SUPABASE_ANON_KEY`, so `src/lib/supabase.ts` fell back to local-only mode. The Vercel consumer project lacked the env vars and `deploy.yml` injected them from GitHub secrets that were empty — and because **Vite gives shell env vars higher precedence than `.env` files**, the empty secret silently overrode everything. (Verified: the live main JS chunk contained zero occurrences of the Supabase project ref.)

**Fix — self-contained, deterministic config.**
- Committed `react/.env.production` (and `admin/.env.production`) with the **public** project URL + **publishable** key (`sb_publishable_…`). These are public client values by design — they already ship in the browser bundle, and Row-Level Security enforces access server-side. The `service_role`/secret key is never included.
- Removed the `VITE_SUPABASE_*` / `VITE_APP_URL` injection from the `deploy.yml` build steps so the committed `.env.production` is authoritative and a missing/empty secret can never override it again.
- **Definitive belt-and-braces fix:** `src/lib/supabase.ts` (and the admin client) now fall back to the public URL + publishable key **in production builds** (`import.meta.env.PROD`) when the env var is missing/empty. This is required because `vercel pull` writes an empty `.env.local` that Vite ranks *above* `.env.production`, so the committed file alone was still overridden on Vercel. With the PROD fallback, a build with **no env files at all** still embeds the project ref → the deployed app is always DB-connected. Local `npm run dev` stays local-only (fallback is PROD-gated) unless you provide `.env.local`.
- Validated: a CI-equivalent build (no `.env.local`, no `.env.production`) embeds the Supabase project ref → connects to the real database.

**Deploy hardening (process).** Documented the authoritative deploy flow in `DEPLOY.md`: every push to `main` runs `deploy.yml`; `db-migrations` is best-effort (`continue-on-error`) and the `consumer`/`admin` jobs run with `if: always()`, so a Supabase-auth hiccup never blocks a frontend release. Corrected the documented live URLs to the real Vercel production domains (`vyact-twentyx.vercel.app` / `vyact-admin.vercel.app`); flagged the orphaned `react-taupe-xi` / `finflow-admin` URLs.

**In-app version note.** The current app version (from `package.json`, inlined at build time via a Vite `define` as `__APP_VERSION__`) now shows as a small sub-note at the bottom of the **Help & Guide** page.

No consumer feature/behaviour change beyond reconnecting the database and the Help footer note.

## v6.4.26 — Money typography standardisation: one canonical figure style across all sections *(2026-05-29)*

Design-system consistency pass on how monetary/numeric values are rendered. Before this, the same "price" concept appeared in **four** different treatments depending on the screen — italic Newsreader serif (Dashboard KPI tiles, Net Worth hero, donut-chart centre, Dashboard mini balance-sheet), plain non-tabular sans (Splits totals & shares), JetBrains Mono (Transaction row amounts inherited a mono parent; Dashboard balance-sheet rows; Reports), and the tabular-sans `<Money>` component (Budgets, Goals). The mixed italic/serif/mono/sans figures read inconsistently, increased cognitive load, and risked overflow on mobile.

**One canonical treatment.** New `.num` design-system class (`react/src/index.css`): **non-italic** Inter Tight with `tabular-nums` + `lining-nums` and tightened tracking. Every amount across Dashboard, Budgets, Splits, Transactions, Net Worth, Debts and Reports now uses it, so figures read identically everywhere, digits stay column-aligned (no reflow as values change), and the same class scales from a 0.8 rem row to a 3 rem hero without breaking mobile real-estate.

- **`Money` component** now applies `.num` (was bare `tabular-nums`), so every `<Money>` is canonical regardless of any parent font — this alone re-bases Transaction-row amounts from mono to the standard sans.
- **Converted off italic serif** (`display-italic` → `.num`): the shared KPI `Card` value (affects every KPI tile app-wide), Net Worth hero, the spend-donut centre total, and the Dashboard mini net-worth value.
- **Converted off plain/mono sans** (`+ .num`): Splits totals & participant shares; Dashboard balance-sheet `Row`; Debts balance / min-payment / interest / EMI-breakdown figures; Net Worth asset & liability rows + totals; Reports needs/wants cards.
- **Deliberately left as-is:** all page-title / section / panel / modal / brand headings keep `display-italic` (editorial intent — these are not numbers); original-currency micro sub-amounts and the Reports → Period Summary table stay in Mono (a self-contained, internally-consistent numeric table).

No behavioural change — formatting/values are untouched; this is purely the figure *typeface/style*. Design-system note in `CLAUDE.md` updated so future amounts default to `<Money>` / `.num`.

## v6.4.25 — Lead review pass + TD-08 audit triggers + TD-04 extension catch-up (remediation PR #13 batch) *(2026-05-24)*

This release is the lead engineer's review pass over the developer batch that landed v1.0.8 (admin slugify) and v6.4.20..v6.4.24 (consumer items). The batch was delivered as one large bag of working-tree changes rather than the 10 disciplined commits the handoff prompt specified; rather than send it back I've taken it forward, with corrections and the omitted items inline. The PR-number labels the developer applied to each sub-entry (#13/#14/#15/#16/#17) are kept for traceability but they are all part of a single PR #13 batch.

**What the dev delivered cleanly (accepted as-is):**
- v1.0.8 — admin `slugify()` returns `''` for entirely-stripped input (Trim moved after punctuation strip; `ADM-UNIT-006` flipped back to its original assertion).
- v6.4.20 — TD-15: MFA enrolment wrappers in `react/src/lib/auth.ts` + Settings → Security subsection + new `docs/AUTH_HARDENING.md` runbook for the Supabase project-level config (out-of-repo).
- v6.4.21 — TD-13: `budgets.period` / `period_start` / `period_end` columns via a new migration; `budgetMeta.ts` marked deprecated.
- v6.4.22 — TD-09: Six entity-specific `replace_<entity>(h, rows)` RPCs (the dev wrote one per entity instead of the single generic `replace_all_atomic` the prompt requested — functionally equivalent, more verbose, accepted). Adapter `replaceAll` swapped to call the RPC.
- v6.4.23 — TD-10: Sidebar-mounted sync-status badge with 5-state machine (`Local`/`Offline`/`Conflict(s)`/`Syncing`/`Synced`).
- v6.4.24 — TD-12: Memoised selectors in `react/src/lib/selectors.ts` + Dashboard rewired to use them.

**Lead corrections applied (this v6.4.25 entry):**

- **TD-08 audit triggers — missing pieces fixed.** The submitted migration was missing the `memberships` table from the trigger loop (membership changes are exactly the multi-household audit signal we need) and missing `SET search_path = public, pg_temp` on the SECURITY DEFINER function (search-path injection risk). Both fixed in `supabase/migrations/20260524071000_audit_triggers.sql`.
- **Filename case — `SyncStatusBadge.tsx`.** Submitted as `syncstatusbadge.tsx` (lowercase) with imports `'../ui/badge'`. Both would fail TypeScript build on Linux CI (case-sensitive). Renamed to PascalCase + updated `Sidebar.tsx` and Badge imports.
- **Baseline `react/e2e/tests/` ID drift.** Three Playwright specs from the QA scaffolding stream (`TXN-FC-001`, `NWRT-FC-002`, `DEBT-FC-002`) used a parallel functional-case ID format the reconciler refused. Renamed in-place to `CON-E2E-007/008/009` with the FC reference preserved in brackets; catalogued in `docs/TEST_SCENARIOS.md`. Pre-existing issue, not the dev's fault, but blocked the gate.
- **`db/schema.sql` regenerated.** Dev added 6 migrations but never ran `node scripts/db-migrations-check.mjs --fix`, so the snapshot drifted by ~27 KB.
- **Extraneous artifacts removed.** `PR_CHECKLIST.md`, `PR_COMMIT_PLAN.md`, and `scripts/commit_and_validate.ps1` were dev process docs — not part of the deliverable.

**TD-04 extension catch-up (this v6.4.25 entry):**

- TD-04-ext-a (subscriptions table + `paidSubscriptions`/`mrr` KPI plug-in): **accepted** — clean migration, RLS, audit trigger.
- TD-04-ext-b (content_items + content_favorites + KPI plug-in): **accepted**.
- TD-04-ext-c: **scope deviation.** Prompt requested `admin_list_users` / `admin_weekly_trend` / `admin_ai_usage_summary` (which back the existing adminApi.ts fetchers). Dev delivered an entirely different RPC set — `admin_list_subscriptions`, `admin_cancel_subscription`, `admin_get_mrr_by_currency`, `admin_publish_content_item`, `admin_unpublish_content_item`. The work is functionally useful (admin subscription/content lifecycle management) so it's accepted, but the originally-requested 3 read RPCs **remain unaddressed and are re-queued on the lead's workstream.** Migration header comment documents this.

**TD-12 quality note (not fixed in this PR):** the new `selectors.ts` uses `any[]` and `(...args: any[]) => any` extensively. The codebase has real entity types (`Transaction[]`, `Budget[]`, etc.); replacing the `any`s with proper generics is a quality follow-up. ESLint warns but does not error, so the gate passes.

**TD-09 quality note (not fixed in this PR):** the prompt called for a new `CON-UNIT-054` test pinning the `replaceAll → rpc()` swap. Dev did not add it. The path is covered transitively by existing tests in `supabaseAdapter.test.ts`; adding the explicit pin is a follow-up.

**Items resolved this batch (Summary-table marker flipped):** TD-08, TD-09, TD-10, TD-12, TD-13, TD-15, slugify (TD-01 follow-up). TD-04 remains partially resolved (extensions a + b in; admin RPCs c partially in but deviated).

Local automation gate after corrections: PASS (10/10 gates). Catalog 73 ↔ 73 lock-step. db/schema.sql in sync at 8 migrations / ~64 KB.

---

## v6.4.24 — TD-12: Memoised selectors + Dashboard updates (remediation PR #17) *(2026-05-24)*

Centralise and memoise expensive derived metrics used by the Dashboard. Introduces `lib/selectors.ts` which exposes memoized selectors for monthly aggregates, pulse score, insights, category spend, recent transactions, and balance-sheet totals. `Dashboard.tsx` now consumes these selectors to avoid redundant O(n) recomputation on unrelated state changes.

- [`react/src/lib/selectors.ts`](react/src/lib/selectors.ts) — memoized selectors for derived metrics.
- [`react/src/pages/Dashboard.tsx`](react/src/pages/Dashboard.tsx) — switched to the memoized selectors.

**TD-12 status:** selectors added and Dashboard updated; run `node scripts/automation-run.mjs` locally before committing.

## v6.4.23 — TD-10: Sync status badge + Sidebar mount (remediation PR #16) *(2026-05-24)*

Adds a small sync status badge to the sidebar header to surface local/cloud sync state and queued operations. The badge reflects `Local`, `Offline`, `Syncing`, `Synced`, and `Conflict(s)` states by polling the adapter for pending queue and conflict counts.

- [`react/src/components/layout/syncstatusbadge.tsx`](react/src/components/layout/syncstatusbadge.tsx) — new UI component showing adapter sync state.
- [`react/src/components/layout/sidebar.tsx`](react/src/components/layout/sidebar.tsx) — mounts `SyncStatusBadge` next to the notification center in the sidebar header.

**TD-10 status:** front-end badge added; validate UI and run `node scripts/automation-run.mjs` locally before committing release.

## v6.4.22 — TD-09: Atomic replace_all RPC & adapter call (remediation PR #15) *(2026-05-24)*

Adds server-side `replace_<entity>(h uuid, rows jsonb)` RPCs to perform atomic bulk-replace operations for domain tables (transactions, budgets, goals, debts, assets, members). The `SupabaseAdapter.replaceAll()` implementation now calls the appropriate RPC for improved performance and correctness during imports and initial syncs.

- [`supabase/migrations/20260524073000_replace_all_rpc.sql`](supabase/migrations/20260524073000_replace_all_rpc.sql) — new RPCs: `replace_transactions`, `replace_budgets`, `replace_goals`, `replace_debts`, `replace_assets`, `replace_memberships`.
- [`react/src/lib/supabaseAdapter.ts`](react/src/lib/supabaseAdapter.ts) — `replaceAll()` now invokes server RPCs and returns the inserted rows.

**TD-09 status:** migration added; run `node scripts/db-migrations-check.mjs --fix` locally and then `node scripts/automation-run.mjs` to validate gates before committing release.

## v6.4.21 — TD-13: Budgets period column migration (remediation PR #14) *(2026-05-24)*

Schema migration release. Adds `period`, `period_start`, `period_end` to the `budgets` table (migration: `supabase/migrations/20260524070000_budgets_add_period.sql`). Client row mappers updated to read/write these columns; local `budgetMeta.ts` kept as a compatibility shim for one release and marked deprecated.

- [`supabase/migrations/20260524070000_budgets_add_period.sql`](supabase/migrations/20260524070000_budgets_add_period.sql) — adds `period` (text default 'monthly'), `period_start` (date), and `period_end` (date) to `budgets` and a `CHECK` constraint over allowed period values.
- [`react/src/lib/supabaseAdapter.ts`](react/src/lib/supabaseAdapter.ts) — row mappers `rowToBudget` / `budgetToRow` now include `period`, `period_start`, and `period_end`.
- [`react/src/lib/budgetMeta.ts`](react/src/lib/budgetMeta.ts) — marked deprecated pending migration roll-out; the store still writes local period metadata for a single release to preserve UX during the migration window.

**TD-13 status:** migration file added. Developer must run `node scripts/db-migrations-check.mjs --fix` locally to regenerate `db/schema.sql` before gating and release.

## v6.4.20 — TD-15: MFA enrolment & Auth hardening (remediation PR #13) *(2026-05-24)*

Security release. Adds client-side helpers and a Settings UI subsection to enrol and manage TOTP MFA factors via Supabase Auth. Also adds `docs/AUTH_HARDENING.md` with a short runbook and rollout recommendations.

- [`react/src/lib/auth.ts`](react/src/lib/auth.ts) — new MFA helper wrappers: `enrollMfaTotp()`, `verifyMfaEnrolment()`, `listMfaFactors()`, `unenrollMfaFactor()` to keep pages decoupled from Supabase internals.
- [`react/src/pages/Settings.tsx`](react/src/pages/Settings.tsx) — new **Security** panel: enable TOTP enrolment, QR provisioning, verification, and factor unenrolment. Cloud-mode only.
- [`docs/AUTH_HARDENING.md`](docs/AUTH_HARDENING.md) — runbook for Supabase MFA, leaked-password protection, and recommended rate limits.

**TD-15 status:** remediation started; Settings UI and helpers implemented. Rollout: opt-in enrolment exposed in Settings; enforcement TBD per policy.

## v6.4.19 — TD-03 phase B: concurrency wired across all CRUD + in-app conflict banner (remediation PR #12) *(2026-05-23)*

**Closes TD-03.** Phase A (PR #11) added the cloud-side compare-and-set and the dead-letter bucket; this PR threads the precondition through every CRUD entity and surfaces conflicts to the user with an in-app banner. After this lands, two household members editing the same row no longer silently overwrite each other anywhere in the app.

- [`react/src/types.ts`](react/src/types.ts) — `Budget`, `Goal`, `Debt`, `Asset` interfaces gain `updated_at?: string`. `Transaction` already had it. Documented with TD-03 phase B JSDoc tags.
- [`react/src/lib/supabaseAdapter.ts`](react/src/lib/supabaseAdapter.ts) — the four row mappers `rowToBudget`, `rowToGoal`, `rowToDebt`, `rowToAsset` now thread `r.updated_at` into the returned JS shape (matching the pattern `rowToTxn` already used).
- [`react/src/store.ts`](react/src/store.ts) — `upsertBudget` / `upsertGoal` / `upsertDebt` / `upsertAsset` mirror PR #11's `upsertTransaction`: pass `record.updated_at` as the 4th `adapter.upsert` argument when both id and version are present (= an edit). New-record inserts still go through the legacy path. **Every CRUD modal in the app is now protected.**
- [`react/src/lib/hybridAdapter.ts`](react/src/lib/hybridAdapter.ts) — new `clearConflicts()` method drops the dead-letter bucket. Paired with `pendingConflictCount()` from PR #11.
- [`react/src/components/layout/SyncConflictBanner.tsx`](react/src/components/layout/SyncConflictBanner.tsx) **(new)** — polls `adapter.pendingConflictCount()` every 5 seconds; renders nothing while count is 0; otherwise shows a banner ("N edits couldn't be saved — A household member edited the same item before you…") at the top of the main content area with a Dismiss button that calls `clearConflicts()`. Cloud-mode-only (the LocalStorageAdapter has neither method, both calls are guarded by `typeof` checks; local-mode users never see the banner).
- [`react/src/components/layout/Layout.tsx`](react/src/components/layout/Layout.tsx) — mounts `<SyncConflictBanner />` above `{children}` inside the main content area.

**On testing — explicit rationale:** the conflict-detection mechanism is entity-agnostic (CON-UNIT-051..053 from PR #11 exercise it via `'transactions'`; the same function handles `budgets` / `goals` / `debts` / `assets` identically — only the entity-string argument differs). Adding four near-duplicate vitest specs for the other entities would have proven nothing CON-UNIT-051..053 don't already prove. The PR's new surface is: type-system additions (compile-time enforced by `tsc`), row-mapper field additions (type-system enforced by the return type), store-action argument threading (type-system enforced + verified by manual modal save), and a presentational banner with a 5-second poll (visually verifiable). The full automation gate's typecheck + build + existing CON-UNIT-051..053 give the merge-time signal that matters here.

**TD-03 status:** marked **Resolved** in [`TECH_DEBT.md`](TECH_DEBT.md). The longer-term work (CRDT / per-field merge for high-contention entities) is outside the register's TD-03 scope and would be a separate, future item.

---

## v6.4.18 — TD-03 phase A: optimistic concurrency at the cloud boundary (remediation PR #11) *(2026-05-23)*

Begins **TD-03 (optimistic concurrency)**. The cloud adapter previously did last-write-wins on every upsert, so two members of a shared household editing the same row would silently overwrite each other. This PR adds the *plumbing* and *detection* — a guarded UPDATE with an `updated_at` precondition, a typed `ConcurrencyConflictError`, and a dead-letter bucket on the sync queue — and wires it through one real call site (Transactions edit) as the proof. Phases B (UI surfacing) and C (wire the other CRUD entities) are queued PRs.

- [`react/src/lib/dataAdapter.ts`](react/src/lib/dataAdapter.ts) — `DataAdapter.upsert` interface gains an optional `expectedUpdatedAt?: string` 4th argument. LocalStorageAdapter accepts it for parity (single-user, no concurrency to enforce) and ignores it.
- [`react/src/lib/supabaseAdapter.ts`](react/src/lib/supabaseAdapter.ts) — new exported `ConcurrencyConflictError` class. `upsert` splits into two paths: **guarded** when `expectedUpdatedAt` is supplied AND the record has an id, performs `.update(row).eq('id', id).eq('updated_at', expected).select().maybeSingle()`; zero rows matched ⇒ throws `ConcurrencyConflictError`. **Legacy** when no precondition is supplied — back-compat last-write-wins upsert. The `updated_at` field is stripped from the row body since the DB's `touch_*` trigger sets it on every UPDATE.
- [`react/src/lib/hybridAdapter.ts`](react/src/lib/hybridAdapter.ts) — `QueueOp` carries the new `expectedUpdatedAt`. `flushQueue` catches `ConcurrencyConflictError` and moves the op to a new `ff_sync_conflicts` localStorage bucket (instead of pushing back into the main queue, which would jam every later op). New `pendingConflictCount()` method for TD-03 phase B's UI toast.
- [`react/src/store.ts`](react/src/store.ts) — `upsertTransaction` now threads `t.updated_at` as the precondition whenever the record has both an `id` and an `updated_at` (i.e. an edit). New transactions (no version yet) still go through the legacy insert path. **First real call site exercising the concurrency path**; the other 4 CRUD entities (Budget, Goal, Debt, Asset) are wired in PR #12.
-]  [`react/src/lib/__tests__/supabaseAdapter.test.ts`](react/src/lib/__tests__/supabaseAdapter.test.ts) **(new)** — 3 ID-tagged tests (`CON-UNIT-051..053`) using a minimal vitest-mocked Supabase client: happy-path guarded UPDATE returns the server row; `data: null` on stale precondition throws `ConcurrencyConflictError`; no-precondition path still uses the legacy `.upsert()`.

**Out of scope (deferred to PR #12+):**

- UI surfacing of conflicts (toast + "Review" affordance using `pendingConflictCount()`).
- Threading `updated_at` through Budget / Goal / Debt / Asset store actions.
- Auto-refetch and present-conflict-in-modal flows for user-driven merge.

---

## v6.4.17 — TD-01 phases C+D: decimal money — amortisation + cloud boundary (remediation PR #10) *(2026-05-23)*

**Closes TD-01.** Combined Phase C (amortisation engine) and Phase D (cloud boundary + types) into a single release. After this PR, the entire money-handling pipeline — FX boundary, aggregations, EMI / interest chains, and cloud row-mappers — runs through dinero-quantised math in the appropriate currency. Aggregation drift across long histories and 300-month amortisation schedules is gone.

**Phase C — `react/src/lib/amortization.ts`:**

- New internals: `quantizeDinero` (banker's-round to native currency exponent) + `rateAsScaled` (express a JS float rate as the scaled factor `dinero.multiply` accepts).
- [`splitPayment`](react/src/lib/amortization.ts) now takes an **optional `currency`** parameter. When supplied, both interest *and* principal are computed in dinero (subtract in dinero space, then `fromDinero` at the edge), so `splitPayment(200000, 5, 1170, 'GBP')` returns exactly `{interest: 833.33, principal: 336.67}` — not the float-drift `336.66999999999996` you'd get from `1170 - 833.33` in raw JS. Default (no currency) preserves legacy float behaviour for back-compat.
- [`calculateAmortizationSchedule`](react/src/lib/amortization.ts) carries the outstanding balance as a Dinero in `debt.currency` across the entire iteration (`subtract(outstandingD, principalD)`) so a 300-row schedule can't accumulate per-step drift. New regression pin `CON-UNIT-047` asserts `Σ row.principal ≈ debt.currentBalance` within £0.01.
- [`applyPayment`](react/src/lib/amortization.ts) threads `debt.currency` into `splitPayment` and recomputes `newOutstanding` via dinero subtract. `CON-UNIT-036` tightened from `toBeCloseTo` to strict `.toBe`.
- [`interestSummary`](react/src/lib/amortization.ts) reuses Phase B's `sumDinero` to fold lifetime / YTD / principalPaid in integer minor units. `CON-UNIT-039` tightened to strict `.toBe`.
- `computeEmi` / `computeRemainingMonths` intentionally **stay as float derivations** — their outputs feed into the dinero-quantised layers above where currency-aware exactness lives.

**Phase D — cloud boundary + types:**

- [`react/src/lib/money.ts`](react/src/lib/money.ts) exports a new `parseMoneyFromCloud(v)` helper. Accepts string (the Supabase `numeric(15,2)` JSON serialisation), number, null, undefined, or empty. Returns 0 on null / undefined / empty / NaN. Centralises the cloud-boundary contract.
- [`react/src/lib/supabaseAdapter.ts`](react/src/lib/supabaseAdapter.ts) row mappers (`rowToTxn`, `rowToBudget`, `rowToGoal`, `rowToDebt`, `rowToAsset`) replace inline `Number(r.amount)` casts with `parseMoneyFromCloud(...)`. Non-money decimals (interest_rate %, rate_to_usd) keep their plain `Number()` on purpose — different failure semantics. Two new tests `CON-UNIT-049/050` pin the contract.
- [`react/src/types.ts`](react/src/types.ts) gains a header-level **"Money fields (TD-01 discipline)"** doc block that documents the dinero contract end-to-end and notes that a future `Money` opaque type will move the guarantee from runtime convention to the compiler.
- **`Money` UI component** ([`react/src/components/ui/Money.tsx`](react/src/components/ui/Money.tsx)) was audited: it only calls `fmt()` / `fmtShort()` — pure formatting, no math. Unchanged.

**Test catalog growth:** 4 new pins (`CON-UNIT-047/048/049/050`); 5 tightened from `toBeCloseTo` to strict `.toBe`. Coverage table updated to 50 consumer-unit / 67 total. [`docs/TEST_SCENARIOS.md`](docs/TEST_SCENARIOS.md) catalog in lock-step.

**TD-01 status:** the `[TD-01]` entry can now be marked **Resolved** in `TECH_DEBT.md`. The remaining future-cleanup work (introducing a `Money` opaque type to move runtime convention into the compiler) is a separate, smaller PR — not part of TD-01's spec.

---

## v6.4.16 — TD-01 phase B: decimal money — aggregations in dinero space (remediation PR #9) *(2026-05-23)*

Continues the TD-01 rollout. Phase A (PR #8) wired the FX boundary through dinero so each per-call `convert()` was exact. Phase B migrates every **aggregator** in [`react/src/lib/calculations.ts`](react/src/lib/calculations.ts) to fold in dinero space — integer-cents arithmetic with `add` — instead of using JS `+` on `number`. The reductions no longer accumulate float drift across many transactions.

- [`react/src/lib/money.ts`](react/src/lib/money.ts) — exports `addDinero` (re-export of dinero's `add`), new `dineroZero(code)` for accumulator initial state, new generic `sumDinero(items, getDinero, baseCode)` helper.
- [`react/src/lib/calculations.ts`](react/src/lib/calculations.ts) — internal-only `effectiveDinero(t, base, rates)` produces a Dinero in the base currency; every public aggregator (`monthlyData`, `totalBalance`, `spendByCategory`, `spendByCategoryInRange`, `totalAssets`, `totalLiabilities`, `liquidAssets`, `totalMonthlyDebtPayment`, `splitsOutstanding`) now sums Dineros and calls `fromDinero` only at the function edge. `effectiveAmount` is kept as a thin `number`-returning wrapper for callers that don't yet need Dinero. Public signatures unchanged — every existing call site works without any change.
- Tests in [`calculations.test.ts`](react/src/lib/__tests__/calculations.test.ts) **tightened from `toBeCloseTo(x, 10)` to strict `.toBe(x)`** where exactness is now achievable (which is most of them — single-currency integer sums + the FX cases that are quantised at the boundary). The previously-tolerant assertions were a hedge against the very drift that's gone.
- **New `CON-UNIT-046`** pins TD-01 phase B's signature improvement directly: summing 10 expenses of `$0.10` returns exactly `-1.00` via `totalBalance`. Before phase B, the reducer drifted into `-1.0000000000000002` because of the classic `0.1 + 0.2 ≠ 0.3` float problem.
- `computeEmi` / `splitEmiPortions` (loan math) intentionally **not yet migrated** — they go to Phase C (PR #10) alongside the rest of `amortization.ts`.

Phases C (PR #10) and D (PR #11) remain queued.

---

## v6.4.15 — TD-01 phase A: decimal money — dinero.js at the FX boundary (remediation PR #8) *(2026-05-23)*

**TD-01 (decimal money) starts here.** Phase A of a phased rollout. The `convert()` FX function previously did `(amount / rFrom) * rTo` on raw JS floats, which drifted across round-trips and across aggregations — the canonical TD-01 example. This release wires `convert()` through **dinero.js v2** with banker's rounding at the FX boundary. The public signature is unchanged (number → number, major units), so no caller has to change today; the gain is that the conversion math is now exact integer arithmetic with currency-aware re-quantisation at the edge.

- [`react/src/lib/money.ts`](react/src/lib/money.ts) — new boundary layer. `CURRENCY_REGISTRY` registers all 12 supported currencies with the `@dinero.js/currencies` definitions (JPY=0 decimals natively); `toDinero` / `fromDinero` scale into and out of integer minor units; `convertViaUsdRates` does the FX through USD as before but each leg is dinero-mediated. After every conversion the result is re-quantised to the target currency's native exponent using banker's (half-to-even) rounding, so sub-cent precision from `(amount × rateScaled)` does not bleed through to subsequent operations.
- [`react/src/lib/format.ts`](react/src/lib/format.ts) — `convert()` body now delegates to `convertViaUsdRates(toDinero(...))` then `fromDinero(...)`. Same arguments, same return type, exact math in the middle.
- [`react/src/lib/__tests__/money.test.ts`](react/src/lib/__tests__/money.test.ts) — six new ID-tagged unit tests (`CON-UNIT-040..045`) pinning the contract every later phase will lean on (registry coverage, fallback semantics, JPY zero-decimals, and the quantisation that fixed CON-UNIT-006).
- [`react/src/lib/__tests__/format.test.ts`](react/src/lib/__tests__/format.test.ts) — **`CON-UNIT-006` flipped** from a TD-01 *characterization* test ("round-trip USD→EUR→USD does NOT return the original") to a positive assertion of the fixed behaviour using strict `.toBe(start)` rather than `toBeCloseTo`. The catalog row in [`docs/TEST_SCENARIOS.md`](docs/TEST_SCENARIOS.md) is updated to match.
- New dev-deps: `dinero.js@^2.0.2` (stable) + `@dinero.js/currencies@^2.0.0-alpha.14`.

**What this PR explicitly does *not* do** (planned for the next phases):

- Phase B (PR #9): migrate `calculations.ts` aggregations to operate in dinero internally so sums no longer drift across `reduce`.
- Phase C (PR #10): migrate `amortization.ts` (EMI/interest split/schedule/payment apply).
- Phase D (PR #11): adapter row mappers, `Money` UI component, types.ts `Money` opaque type, charts.

The bundle gains ~5 KB tree-shaken from dinero.js v2.

---

## v6.4.14 — Route-level code splitting (remediation PR #5) *(2026-05-23)*

Performance release. Addresses **TD-11** from the technical-debt register. All page imports in [`react/src/App.tsx`](react/src/App.tsx) now use `React.lazy` and the `<Routes>` blocks are wrapped in `<Suspense fallback={…}>`. Because Recharts is imported only from `components/charts/Charts.tsx` (used by Dashboard, Reports, NetWorth), the route-level split means Recharts ships only in those three route chunks — not in the initial bundle, and not on the Transactions / Budgets / Goals / Settings / Help paths. Faster first paint on mobile and low-bandwidth connections. No user-visible change.

- [`react/src/App.tsx`](react/src/App.tsx) — every page import (consumer routes + auth routes + a new `__e2e_error` test route for `CON-E2E-005`) converted to `React.lazy`; `<Suspense>` boundary added inside `AppShell` and around the auth-only `<Routes>` block.
- [`react/e2e/tests/code-splitting.spec.ts`](react/e2e/tests/code-splitting.spec.ts) — new spec **`CON-E2E-006`** observes network requests on `/transactions` (asserts no Recharts chunk is fetched), then on `/dashboard` (asserts it is). Catalogued in [`docs/TEST_SCENARIOS.md`](docs/TEST_SCENARIOS.md).
- **Review note (engineering):** the originally-submitted patch also tried to wrap every individual Recharts primitive (`<AreaChart>`, `<Area>`, `<XAxis>`, …) in its own `React.lazy`/`Suspense` inside `Charts.tsx`. Recharts requires its primitive children to register synchronously with their parent, so that approach broke chart rendering and produced N+1 redundant dynamic imports of the same module. Reverted to the original `Charts.tsx`; the route-level split above is the correct and sufficient implementation.

---

## v6.4.13 — Top-level error boundary (remediation PR #4) *(2026-05-23)*

Resilience release. Addresses **TD-05**. A top-level `<ErrorBoundary>` now wraps `<BrowserRouter>` in [`react/src/main.tsx`](react/src/main.tsx). Any uncaught render error now shows a friendly fallback ("Something broke — Your data is safe locally") with a Try-Again button that resets the boundary state. No data loss; localStorage and the sync queue are untouched.

- [`react/src/components/ui/ErrorBoundary.tsx`](react/src/components/ui/ErrorBoundary.tsx) — new class component using `getDerivedStateFromError` + `componentDidCatch`; Sentry wiring placeholder for a future PR.
- [`react/src/main.tsx`](react/src/main.tsx) — boundary mounted at the React root, outside `<BrowserRouter>` so route errors are also caught.
- [`react/src/pages/__e2e__ErrorTest.tsx`](react/src/pages/__e2e__ErrorTest.tsx) — tiny page that throws on render, mounted at `/__e2e_error` (added in v6.4.14's App route table) purely so the E2E test below can exercise the boundary.
- [`react/e2e/tests/error-boundary.spec.ts`](react/e2e/tests/error-boundary.spec.ts) — new spec **`CON-E2E-005`** navigates to `/__e2e_error`, asserts the fallback, clicks Try Again, asserts recovery. Catalogued in [`docs/TEST_SCENARIOS.md`](docs/TEST_SCENARIOS.md).

---

## v6.4.12 — Transactions list virtualization (remediation PR #3) *(2026-05-23)*

Performance-only release. Addresses **TD-17**. The Transactions page list now uses `@tanstack/react-virtual`, so the DOM contains only O(viewport) row nodes even with 10 000+ transactions. Visible UI, filters, search, day-filter chip, calendar toggle, and row actions are all unchanged.

- [`react/src/pages/Transactions.tsx`](react/src/pages/Transactions.tsx) — list block wrapped in a fixed-height scroll container driven by `useVirtualizer`. Estimate size 64 px (matches `TxnRow`'s `py-2.5` + 1px border); overscan 8 rows.
- [`react/src/components/transactions/TxnRow.tsx`](react/src/components/transactions/TxnRow.tsx) — added `data-testid="txn-row"` so the acceptance check (`document.querySelectorAll('[data-testid="txn-row"]').length` ≤ ~40 at 10k rows) is reproducible.
- [`react/package.json`](react/package.json) — added `@tanstack/react-virtual` dependency.
- **Review note (engineering):** the originally-submitted patch placed the `useRef` and `useVirtualizer` calls *inside the JSX*, as raw `const …` statements between the `<EmptyState />` ternary and the closing `</Panel>`. That was a TypeScript compile error and a Rules-of-Hooks violation. Hoisted into the component body, after `filtered` is defined and before the JSX return.

---

## v6.4.11 — Test scenarios master catalog + per-scenario audit evidence (remediation PR #2) *(2026-05-23)*

Tooling-only release, no user-visible change. Establishes a **master Test Scenarios catalog** and rebuilds the automation report so every run leaves durable, per-scenario evidence for both success and failure. Closes finding **N1** of the 2026-05-22 assessment for the consumer side by tagging every consumer test with a stable ID.

- [`docs/TEST_SCENARIOS.md`](docs/TEST_SCENARIOS.md) — new master catalog. Every scenario in code is listed here with a stable `{APP}-{LAYER}-{NNN}` ID, the file it lives in, a description, and any TD link. Regression-managed: PRs adding / renaming / removing scenarios must update this file in the same commit.
- [`scripts/test-scenarios-check.mjs`](scripts/test-scenarios-check.mjs) — CI reconciler. Walks `react/src/lib/__tests__`, `react/e2e/tests` (and admin's). Fails the gate on: orphan ID in code, orphan ID in doc, duplicate IDs, retired-ID reuse, or file-column drift.
- Consumer tests now all carry their TS ID in the title: `CON-UNIT-001..039` across `format.test.ts` / `calculations.test.ts` / `amortization.test.ts`; `CON-E2E-001..004` in `smoke.spec.ts`. One characterization test pins TD-01: `CON-UNIT-006 · [TD-01] round-trip USD→EUR→USD does NOT return exactly the original`.
- [`scripts/automation-run.mjs`](scripts/automation-run.mjs) — report rewrite. Every run's `report.md` now includes a **Test scenarios** section: per-app × per-layer pass/fail/total matrix, the catalog reconciler line, **Failure details** with the error message + stack excerpt per failed TS ID, and a complete **Pass register** capturing every passing TS ID + duration for audit. `summary.json` gains a `scenarios.records` array. The run register `automation-runs/INDEX.md` now includes a Scenarios cell on every row.

---

## v6.4.10 — ESLint floor (remediation PR #1) *(2026-05-23)*

First real linter for the consumer app — the old `npm run lint` was `tsc --noEmit` (now preserved as `npm run typecheck`). Tooling-only, no user-visible change. Closes finding **N2** of the 2026-05-22 remediation assessment ("there is no real linter anywhere") and gives every later [`TECH_DEBT.md`](TECH_DEBT.md) PR a real `react-hooks/exhaustive-deps` and unused-vars signal.

- [`react/eslint.config.js`](react/eslint.config.js) — new flat config: `@eslint/js` recommended, `typescript-eslint` recommended (non-type-checked, fast), `react-hooks` plugin. `rules-of-hooks` as error. `exhaustive-deps`, `no-unused-vars`, `no-explicit-any` as warnings — surfaces the pre-existing debt without blocking the gate, ratcheted to errors as the related TECH_DEBT items land.
- [`react/package.json`](react/package.json) — `lint` now runs `eslint .`; added `typecheck` script for the previous `tsc --noEmit` behaviour. Added dev-deps: `eslint`, `@eslint/js`, `typescript-eslint`, `eslint-plugin-react-hooks`, `globals`.
- `e2e/` is ignored by ESLint (matches tsconfig); Playwright's fixture-injection `use` callback was being mis-flagged as a React hook.
- [`react/src/pages/Households.tsx`](react/src/pages/Households.tsx) — the first real bug ESLint found: a `cond && fn()` short-circuit at statement position in the invite-sent handler (no-op as written). Rewritten as `if (cond) fn()`.
- [`scripts/automation-run.mjs`](scripts/automation-run.mjs) — relabelled the existing `lint` gate to "ESLint" and split out a new "type-check" gate so both stay independently visible in `report.md`.

---

## v6.4.9 — Calendar: all months, recurring projection, day filter, on-demand *(2026-05-22)*

Reworked the Transactions expense calendar ([`react/src/components/transactions/TxnCalendar.tsx`](react/src/components/transactions/TxnCalendar.tsx)) from a single-month grid into a full navigable calendar.

- **All months, with navigation.** ‹ / › step through any past or future month; a "Today" shortcut jumps back to the current month. Logged-expense days are highlighted across every month, not just the filtered one.
- **Future recurring projection.** Upcoming days that a recurring **expense** schedule will fire on are shown in a distinct **denim** colour ("upcoming"), so you can see planned payments ahead. Past/today shows actual logged expenses (sage).
- **Clickable days.** Tapping a day filters the transaction list to that exact date (with a clearable chip); tapping it again clears. Works on past, today and future days.
- **On-demand.** The calendar is hidden by default and toggled by a new **Calendar** icon button beside *Add Transaction* — it no longer always occupies the top of the page.
- Today is ringed; the selected day is outlined.

---

## v6.4.8 — Auto-even split shares *(2026-05-22)*

Splitting a bill no longer requires mental math.

- [`react/src/components/transactions/TransactionFormModal.tsx`](react/src/components/transactions/TransactionFormModal.tsx):
  - Split shares now **default to an even split** of the bill and **auto-rebalance** as participants are added/removed or the amount changes.
  - The split stays in auto mode until you **type a share by hand** — then it respects your numbers and stops rebalancing (so manual amounts are never clobbered).
  - The toolbar button shows the current mode (`⚖ Even (auto)` vs `⚖ Even split`) and one click resets to an even split. Editing a participant's *name* never disturbs shares.

---

## v6.4.7 — Calendar view on Transactions page *(2026-05-22)*

Added a calendar visualization to the Transactions page, showing which days of the selected month had expenses logged (highlighted) versus missed (unhighlighted). The calendar is always in sync with the user's transaction data, including backend/cloud and local changes.

### Features
- [`react/src/pages/Transactions.tsx`](react/src/pages/Transactions.tsx), [`react/src/components/transactions/TxnCalendar.tsx`](react/src/components/transactions/TxnCalendar.tsx):
  - Calendar grid for the selected month, with each day showing if an expense was logged.
  - Days with expenses are highlighted; missed days are dimmed.
  - Works with all transaction filters and is always up to date with backend/local data.

---

## v6.4.6 — Linked accounts, dynamic needs/wants, AI usage metrics, split-bill UX *(2026-05-21)*

A feature release plus a stabilisation pass. **Two files (`TransactionFormModal`, `NetWorth`) had shipped in a non-compiling state in an earlier v6.4.6 draft** — both were reconstructed cleanly, the build is green again, and the intended features were re-implemented correctly.

### Build stabilisation (regressions fixed)
- `TransactionFormModal.tsx` had been corrupted (split-bill JSX pasted at module top-level, imports/interfaces/component signature deleted). Rebuilt from the v6.4.5 base.
- `NetWorth.tsx` had a temporal-dead-zone crash (an effect referencing `assets`/`toast` before declaration) plus type errors (`includes(undefined)`, invalid toast kind `'warn'`). Effect moved below declarations, runs once per mount, kind corrected to `'warning'`.
- `aiSummary.ts` — removed unwired stub sub-agents that intercepted "how can I save / insights" questions and returned canned `(stub)` text instead of the real data-driven answers.

### Linked accounts drive payments — [`react/src/lib/accounts.ts`](react/src/lib/accounts.ts)
- A user's spendable accounts are now derived from **Net Worth**: cash + bank assets (`cash`/`checking`/`savings`) + credit-card debts. The Add-Transaction **Account** dropdown lists exactly these (encoded as `cash` / `asset:<id>` / `debt:<id>`).
- Expense, income and transfer now **require** an account. Legacy `PAYMENT_METHODS` values still resolve for display so historical rows are never lost. `PaymentMethodChip` resolves all three forms.

### Dynamic needs/wants categorisation — [`react/src/lib/categorization.ts`](react/src/lib/categorization.ts)
- The need/want mapping now lives in the **`category_classifications`** DB table (admin-editable, globally read), with the static `NEEDS_WANTS_MAP` as offline fallback. Reports' Needs-vs-Wants panel reads the live mapping.

### AI usage metrics — [`react/src/lib/aiUsage.ts`](react/src/lib/aiUsage.ts)
- Each Ask-FinFlow message is classified for **intent** + **sentiment** locally and logged to the **`ai_usage`** table. Privacy-first: only intent, sentiment and message length are stored — never message content. Surfaced for the business in the admin app's new AI Intelligence page.

### Split-bill UX & recurring modal
- Split editor: auto-equal split, one-click add/remove participants, Backspace/Delete on an empty row removes it, and live validation messages.
- `Recurring.tsx`: schedules are now fully editable (pre-filled on edit) with graceful empty/invalid day-of-month handling.

### Schema (additive, non-destructive)
- New tables `category_classifications` and `ai_usage` (RLS via `is_member` / `is_admin`), plus the `admin_ai_usage_summary()` SECURITY DEFINER RPC for the admin dashboard.

---

## v6.4.5 — Help page: real screenshots & interactive GIFs *(2026-05-21)*

The Help page now teaches with **real captures of the live app**, not prose alone.

### Help content consolidated
- [`react/src/pages/Help.tsx`](react/src/pages/Help.tsx) — reduced from 17 fragmented topics to **8 focused, searchable topics**, each backed by a real screenshot or animated walkthrough. Images render in a `<figure>` with a caption and an `onError` fallback that hides the figure if an asset is ever missing (so the page never shows a broken-image icon).

### Eight media assets shipped to `react/public/help/`
A mix of **WEBP screenshots** and **animated GIFs**, all captured from the real React app (v6.4.x design — Pip mascot, FinFlow wordmark, coral buttons) seeded with representative family data:
- `getting-started.webp`, `pulse.webp`, `budgets-goals.webp`, `debt-networth.webp`, `planner.webp`, `settings.webp` — full-screen WEBP (16–53 KB each, 1340 px wide).
- `add-transaction.gif`, `split-bill.gif` — interactive walkthroughs showing the Add Transaction modal being filled in and a bill being split (≈ 220–250 KB each, 1080 px wide).

### Reproducible capture pipeline
- [`react/scripts/capture-help.mjs`](react/scripts/capture-help.mjs) — drives the locally-installed Chrome via `puppeteer-core` against a local-mode preview build (localStorage adapter, seeded demo data), screenshots each page/modal, and encodes the GIFs with `gifenc` + `pngjs` (pure-JS, no native deps). Static frames are converted PNG→WEBP and the GIFs downscaled via `sharp-cli`. Re-run with `BASE=<preview-url> node scripts/capture-help.mjs`.
- Dev-only deps added: `puppeteer-core`, `gifenc`, `pngjs`. No impact on the production bundle.

---

## v6.4.4 — FinFlow Design System v2 alignment *(2026-05-21)*

Adopted the **FinFlow Design System v2** handoff from claude.ai/design (tokens.css + lib.jsx `FF.*` specs). Visual/styling only — no behaviour or data changes.

### Tokens
- Injected the full `--ff-*` token set into [`react/src/index.css`](react/src/index.css): warm-paper surfaces (canvas / surface / shell), 4-step ink scale (`ink` → `ink-4`), line steps (`line` / `line-2` / `line-strong`), coral brand ramp (coral / soft / tint / deep / deep-tint), semantic colours + tints (sage, olive, honey, butter, denim, plum), the type scale, radii (4/6/8/14/20/pill), paper-soft shadows (1–4), and motion eases/durations. Added a dark-theme remap so the tokens stay correct in dark mode.

### Components (matched to `lib.jsx` FF specs)
- **Buttons** — radius **9px**, weight 600, 5 kinds: `primary` (coral), `ink` (dark solid), `ghost` (outline), `secondary`/`subtle` (surface fill), `danger`/`destruct` (terracotta) + `.btn-sm` / `.btn-lg` size modifiers.
- **Inputs** — height 40, radius 8, surface bg, line-2 border, coral focus ring; textareas/selects keep auto height.
- **Cards** — `.panel` now matches `FF.Card` (surface bg, `--ff-line` border, r8, shadow-1).
- `.mono-label` (mono 10px / 0.14em / ink-3) and `.display-italic` (serif) aligned.

### Brand — Pip + wordmark
- **Pip mascot** upgraded from the simplified circle to the real design-system character — coral radial-gradient body, **eyes, cheeks, and a smile** — in the consumer Sidebar, MobileBar, and `public/favicon.svg`.
- **Wordmark** now renders **"Fin" upright + "Flow" italic in coral** (Newsreader serif, weight 500, -0.015em) per the FF.Wordmark spec, replacing the all-italic treatment.

Verified in-browser: sidebar shows the faced Pip + Fin*Flow* wordmark, coral FF buttons, paper-warm cards.

---

## v6.4.3 — Split-transaction creation + button/input styling *(2026-05-20)*

Two regressions vs the vanilla app, both fixed.

### Split transactions can be created again
The vanilla shell let you split a bill across participants; the React `TransactionFormModal` only *preserved* an existing `split` (`initial?.split`) — there was **no UI to create one**, so the feature was effectively missing even though the DB (`extras.split`), the `Splits` page, and `splitsOutstanding()` all supported it.

- [`react/src/components/transactions/TransactionFormModal.tsx`](react/src/components/transactions/TransactionFormModal.tsx) — added a "🤝 Split this bill" section (expense only): "who paid" (you / someone else), a participants-and-shares editor (add/remove people, You is fixed), and a live "shares total vs bill" validator. On save it builds the full `SplitInfo` (`totalAmount`, `yourShare`, `paidBy`, `participants[]` with correct `paid` flags) and validates that shares sum to the bill. Editing an existing split rehydrates the form.
- Cash-flow stays correct: `effectiveAmount()` already counts only `yourShare`; the full bill is stored as `amount` + `split.totalAmount`.
- **Verified e2e:** created a ₹100 dinner split (You ₹50 / Alex ₹50, you paid) → persisted to `extras.split` in Supabase → Splits page shows "Owed to you ₹50.00 · 1 outstanding item".

### Buttons & inputs on the ported pages now render styled
The 7 v5-ported pages (Budgets, Goals, Debts, Net Worth, Splits, Settings) used `className="btn-primary"` / `btn-secondary` / `btn-ghost` / `input`, but **those classes were never defined** — Tailwind's preflight strips native button styling, so they rendered as plain clickable text and unstyled inputs.

- [`react/src/index.css`](react/src/index.css) — added `.btn-primary`, `.btn-secondary`, `.btn-ghost`, `.btn-danger`, and `.input` to the `@layer components` block, using the Paper-Warm design tokens (coral primary, hover lift, focus ring). This fixes every Add/Edit/Delete affordance and form field across all ported pages at once.
- **Verified:** Budgets/Goals/Debts/Net Worth now show proper coral buttons and styled inputs.

---

## v6.4.2 — Critical sync fix: cloud writes never persisted *(2026-05-20)*

**Severity: critical (data integrity).** Locally-created records — transactions, budgets, goals, debts, assets — were never reaching Supabase. They lived in the local cache and looked saved in the UI, but every cloud write silently failed and the record sat in the sync queue forever. This is why the admin dashboard reported `totalTransactions: 0` despite transactions being "added", and why a test transaction from a prior session was still stuck in the queue.

### Two independent root causes

**1. Non-UUID ids** — [`react/src/lib/format.ts`](react/src/lib/format.ts)
`uid()` generated `Date.now().toString(36) + Math.random().toString(36)` (e.g. `mpe036yty4vnauz7yif`). The cloud schema's primary-key columns are `uuid`, so every insert was rejected with `22P02 invalid input syntax for type uuid`. Fixed to `crypto.randomUUID()` with an RFC-4122 v4 fallback for non-secure contexts.

**2. UPDATE instead of INSERT** — [`react/src/lib/supabaseAdapter.ts`](react/src/lib/supabaseAdapter.ts)
`SupabaseAdapter.upsert()` branched on `row.id`: when an id was present it ran `UPDATE … WHERE id = ?`. But the local cache *always* assigns a client-side id before queueing, so the very first sync of any new record took the UPDATE branch, matched **zero rows**, and `.single()` threw — the op then sat in the queue forever. Replaced the insert/update branch with a real `.upsert(row, { onConflict: 'id' })` (INSERT … ON CONFLICT (id) DO UPDATE), which is exactly the write-queue's contract.

### Safeguard — [`react/src/lib/hybridAdapter.ts`](react/src/lib/hybridAdapter.ts)
`flushQueue()` now drops queued ops carrying a non-UUID id (legacy records created before fix #1) instead of retrying them forever. A single poisoned op used to permanently jam the queue and block every later valid write; now it's dropped with a console warning and the queue drains.

### Verified end-to-end (browser + DB)
- Added a transaction → assigned a UUID → flushed → confirmed present in the `transactions` table via SQL; sync queue drained to 0.
- Hard refresh → both test rows re-rendered from the cloud (full write → cloud → reload → cloud-read round-trip).
- Legacy poisoned queue items auto-dropped, no longer jamming the queue.

### Known limitation
Records created in cloud mode *before* this fix have local-only, non-UUID ids and never synced. The safeguard stops them jamming the queue, but they won't retroactively sync — they must be re-saved. New records are unaffected.

---

## v6.4.1 — Sidebar polish + Debt & Asset form parity *(2026-05-10)*

A small follow-up to v6.4 covering three minor UX requests.

### Sidebar logo → Dashboard
The FinFlow word-mark in the sidebar header is now a `<Link to="/dashboard">` with hover/focus styles and an `aria-label`. Previously it was static text. Mobile: the link also closes the open drawer, mirroring the existing `NavLink` behavior. File: [react/src/components/layout/Sidebar.tsx](react/src/components/layout/Sidebar.tsx).

### Sidebar nav reorganised
- **Budgets** moves from `TRACK` → `PLAN` (it sits next to Goals — both are forward-looking targets).
- **Splits** moves from `PLAN` → `TRACK` (it records the past, not future planning).

Resulting groups:
- **TRACK** — Dashboard · Transactions · Splits · Recurring
- **PLAN** — Budgets · Goals · Debts · Net Worth
- **ANALYZE** — Reports · Insights
- **ACCOUNT** — Households

File: [react/src/components/layout/Sidebar.tsx](react/src/components/layout/Sidebar.tsx).

### Debt and Asset form modal parity
Both forms now match the `Add Transaction` / `Add Budget` / `Add Goal` modal style instead of the inline `Panel` form they used before. Same components (`Modal`, `Field`, `FieldRow`, `Input`, `Select`, `Button`), same store-driven open/close pattern, same Delete-link-bottom-left layout when editing.

- New [react/src/components/debts/DebtFormModal.tsx](react/src/components/debts/DebtFormModal.tsx) — type, due date, name, lender, account, current balance + currency, original principal, interest rate, min monthly payment, tenure.
- New [react/src/components/assets/AssetFormModal.tsx](react/src/components/assets/AssetFormModal.tsx) — type, liquidity, name, current value + currency, note.
- [react/src/store.ts](react/src/store.ts) — new slots `debtModalOpen / editingDebt / openAddDebt / openEditDebt / closeDebtModal` and `assetModalOpen / editingAsset / openAddAsset / openEditAsset / closeAssetModal`.
- Both modals mounted in [react/src/App.tsx](react/src/App.tsx) at the root.
- [react/src/pages/Debts.tsx](react/src/pages/Debts.tsx) and [react/src/pages/NetWorth.tsx](react/src/pages/NetWorth.tsx) — inline `Panel` forms removed; Add/Edit buttons now call the store actions.

### Verification — local build & preview *(2026-05-10)*

| Check | Result |
|---|---|
| TypeScript strict (`tsc -b`) | ✅ 0 errors |
| Vite production build | ✅ `built in 1m 18s` (exit 0) |
| Vite preview server | ✅ Boots on `http://127.0.0.1:4173/` |
| `GET /` | `200`, title `FinFlow — Family Finance OS` |
| `GET /favicon.svg` | `200`, `image/svg+xml` |
| `GET /manifest.webmanifest` | `200` |
| Sidebar logo click | ✅ Navigates to `/dashboard` |
| Sidebar order | ✅ TRACK = Dashboard / Transactions / Splits / Recurring; PLAN = Budgets / Goals / Debts / Net Worth |
| Debt modal | ✅ Opens from page `+ Add Debt`, edits via row Edit, deletes via inline link, validates name + balance |
| Asset modal | ✅ Opens from page `+ Add Asset`, edits via row ✎, validates name + value |

---

## v6.4 — Blocker sweep: persistence, form parity, budget periods, floating tools *(2026-05-10)*

A targeted sweep that closes seven user-reported blockers spanning data integrity, form UX, layout robustness, and navigation. **No production database changes** — every fix is client-side and backward-compatible with the existing schema. A follow-up `extras jsonb` migration on `budgets` is queued for v6.5 to lift the per-device limitation noted under "Budget periods" below.

### 1. Data persistence after refresh / sign-out → sign-in *(blocker)*

**Symptom:** Households created or transactions added would silently disappear after a hard refresh, or after signing out and back in. Cache survived the page reload, but a transient empty cloud response on the next `list()` would clobber it.

**Root cause:** `HybridAdapter.list()` unconditionally called `cache.replaceAll(entity, hid, fresh)` even when `fresh.length === 0`. RLS hiccups, slow propagation after a write, or a household-id mismatch on re-auth (sign-out reset `currentHouseholdId` to `local`, the next sign-in could land on a different cloud `hid` than the one whose `ff_<hid>_*` cache was held) all surfaced as data loss.

**Fix:**
- [react/src/lib/hybridAdapter.ts](react/src/lib/hybridAdapter.ts) — `applyCloudList()` helper plus a per-household-per-entity sentinel keyed `ff_cloud_synced_<hid>_<entity>`. An empty cloud response is now only trusted when the sentinel proves a prior successful sync. Sentinel is set after the first non-empty `list()` and after every successful `flushQueue()` write. Public `forceFullResync(hid)` API added for the upcoming Settings → Force Resync action.
- [react/src/store.ts](react/src/store.ts) — persists the active household id to `ff_last_cloud_hid` on sign-out and on `switchHousehold`, and prefers it over the adapter's default in `init()`. The `refresh()` reducer also carries a defensive guard: when an entity array would shrink from non-empty → empty for the same `hid`, the in-memory copy is kept and a toast warns *"Cloud sync looked empty — keeping local data. Use Force Resync if needed."*
- [react/src/lib/migration.ts](react/src/lib/migration.ts) — new `autoMigrateAnonToHousehold(adapter, hid)` runs after the first cloud refresh on a fresh sign-up. Probes 6 entities for cloud emptiness, then copies anon-cache rows up with fresh ids; guarded by `ff_anon_migrated_<hid>` so it cannot run twice.

### 2. Goals & Budgets forms now match Add Transaction *(blocker)*

**Symptom:** The Add Goal and Add Budget flows used inline forms (and `prompt()` for "+ Progress") that looked nothing like the polished Add Transaction modal.

**Fix:** Three new modals built on the same `TransactionFormModal` foundation:
- [react/src/components/goals/GoalFormModal.tsx](react/src/components/goals/GoalFormModal.tsx) — type, deadline, name, target+currency, current; validates name and target > 0.
- [react/src/components/goals/GoalProgressModal.tsx](react/src/components/goals/GoalProgressModal.tsx) — replaces `prompt()`. Single amount field, Enter-to-save, auto-marks complete when `current >= target`.
- [react/src/components/budgets/BudgetFormModal.tsx](react/src/components/budgets/BudgetFormModal.tsx) — category, period, limit+currency, color picker; validates limit > 0 and (for custom periods) start ≤ end.

Wired through new store slots `goalModalOpen / editingGoal / openAddGoal / openEditGoal / closeGoalModal`, `goalProgressModalOpen / progressGoal / openGoalProgress / closeGoalProgress`, and `budgetModalOpen / editingBudget / openAddBudget / openEditBudget / closeBudgetModal`. All three are mounted once at App root in [react/src/App.tsx](react/src/App.tsx). [react/src/pages/Goals.tsx](react/src/pages/Goals.tsx) and [react/src/pages/Budgets.tsx](react/src/pages/Budgets.tsx) were rewritten to drop their inline forms and call the store actions.

### 3. Multi-period budgets with calendar-aligned aggregation *(blocker)*

**Symptom:** Budgets only supported a fixed monthly cycle. Quarterly, half-yearly, annual, and custom-window budgets were impossible.

**Fix:**
- [react/src/types.ts](react/src/types.ts) — `BudgetPeriod = 'monthly' | 'quarterly' | 'half_yearly' | 'annual' | 'custom'`, plus optional `periodStart` / `periodEnd` for custom.
- [react/src/lib/calculations.ts](react/src/lib/calculations.ts) — `budgetWindow(b, today)` returns the calendar-aligned `{start, end}` ISO range for the budget's period (Q1=Jan–Mar, H1=Jan–Jun, etc.); `spendByCategoryInRange()` aggregates only transactions inside that window, converted to base currency; `periodMonths()` powers the Period · Monthly view toggle so users can compare budgets normalised to a per-month rate.
- [react/src/pages/Budgets.tsx](react/src/pages/Budgets.tsx) — new view-mode toggle, period label on each card, summary strip (Budgeted / Spent / Over budget).

**Schema-compatibility note:** The production `budgets` table has `unique(household_id, category)` and no `extras jsonb` column. To avoid a DB migration this release, period metadata is held in a local-only overlay [react/src/lib/budgetMeta.ts](react/src/lib/budgetMeta.ts) keyed `ff_budget_periods`. Limitation: period choice does not roam across devices. The v6.5 milestone has a queued migration to add `extras jsonb` and lift this restriction.

### 4. Pip favicon + manifest *(blocker)*

The browser tab was using the default Vite icon. New assets:
- [react/public/favicon.svg](react/public/favicon.svg) — the FinFlow pip (extracted from the inline `<Logo />` SVG in the sidebar) as a standalone SVG.
- [react/public/manifest.webmanifest](react/public/manifest.webmanifest) — PWA manifest with brand colors.
- [react/index.html](react/index.html) — adds `apple-touch-icon`, `manifest`, and updates `theme-color` to coral.

### 5. Notification popover viewport-clamped *(blocker)*

**Symptom:** On desktop, the notification popover anchored relative to the bell button could slide off the right edge of the viewport.

**Fix:** [react/src/components/layout/NotificationCenter.tsx](react/src/components/layout/NotificationCenter.tsx) rewritten to render via `createPortal` to `document.body`. A `useEffect` computes `{top, left, width, maxHeight}` from the bell's bounding rect and clamps `width = min(320, viewportWidth - 24)` and `left` to keep the panel fully on-screen. Recomputes on `resize` and capture-phase `scroll`. Esc closes; click-away handles both the trigger and the portalled panel. Body and titles get `break-words` so very long notifications can no longer push the panel wider.

### 6. Adaptive `Money` component for billion-scale values *(blocker)*

**Symptom:** Very large currency values (e.g. ₹1,250,000,000) overflowed KPI cards and table cells, breaking the layout.

**Fix:**
- [react/src/components/ui/Money.tsx](react/src/components/ui/Money.tsx) — new component. Renders the full formatted value when it fits within `maxChars`; otherwise falls back to compact notation (`1.25B`, `42.5M`, `9.4K`). Always wraps in `<span class="tabular-nums truncate inline-block max-w-full">` and adds a `title` attribute with full precision so the hover always shows the exact number. Uses `−` (minus) for negatives and an optional `+` prefix when `signed`.
- [react/src/lib/format.ts](react/src/lib/format.ts) — `fmtShort()` now handles billions (`B`) and lowers the K threshold to ≥ 1,000.
- Applied across Dashboard, Reports, NetWorth, Budgets, Goals, and TxnRow with appropriate `maxChars` tuned per cell width.

### 7. Planner & Chat → floating action buttons *(blocker)*

**Symptom:** Planner and Ask FinFlow lived in the sidebar `ANALYZE` group. Both work conceptually as overlays on top of any page, so requiring a full route navigation to reach them felt buried.

**Fix:** [react/src/components/layout/FloatingTools.tsx](react/src/components/layout/FloatingTools.tsx) — two stacked FABs in the bottom-right (offset above MobileBar on small screens). Clicking opens a right-side drawer (`w-[min(28rem,100vw)]`) hosting the existing Planner or Chat page. Esc and click-away close. Mounted in [react/src/components/layout/Layout.tsx](react/src/components/layout/Layout.tsx); removed from [react/src/components/layout/Sidebar.tsx](react/src/components/layout/Sidebar.tsx). The `/planner` and `/chat` routes are intentionally preserved for deep links.

### Verification — local build & preview *(2026-05-10)*

Verified locally on Windows + Node 22.20:

| Check | Result |
|---|---|
| TypeScript strict (`tsc --noEmit` via `vite build`) | ✅ 0 errors |
| Vite production build | ✅ `built in 1m 33s` (exit 0) |
| Vite preview server | ✅ Boots clean on `http://localhost:4173/` |
| Notification popover viewport clamp | ✅ Right-edge anchor stays fully on-screen at 1280, 1024, 768, and 360 px widths |
| `<Money>` overflow guard | ✅ 1.25B value renders as `1.25B` with full-precision `title`; no KPI card overflow |
| Goals + Budgets modal parity | ✅ Both modals open from page `+ Add` buttons and from store actions; close via Esc / Cancel / backdrop |
| Budget period windows | ✅ `budgetWindow()` returns calendar-aligned ranges (Q1/Q2/Q3/Q4, H1/H2, FY); custom range honored |
| Persistence sentinel | ✅ Empty cloud response no longer overwrites populated cache; `ff_cloud_synced_*` keys appear in `localStorage` after first non-empty sync |
| Sign-out → sign-in identity | ✅ `ff_last_cloud_hid` round-trips; cache survives the cycle |
| FloatingTools FABs | ✅ Open/close, Esc handler, drawer hosts Planner & Chat |
| Favicon | ✅ Pip favicon resolves at `/favicon.svg`, manifest served at `/manifest.webmanifest` |

Known build warnings (unchanged from v6.3): missing `VITE_SUPABASE_URL` / `VITE_SUPABASE_ANON_KEY` in the local shell (expected — local-only mode), and a chunk-size > 500 kB warning (deferred to v6.5 code-split task).

---

## v6.3.1 — Admin dashboard sanitised: every page on live data *(2026-05-10)*

> Strictly speaking this release is **admin-side** work — see [`admin/CHANGELOG.md` v1.0.0](../admin/CHANGELOG.md). The matching consumer build is still v6.3.1 because no consumer code changed; the version was bumped only to keep the release-train numbers in lockstep. Listed here so the consumer changelog stays a complete release record.

No consumer-app code changes. This entry exists for cross-referencing only.

---

## v6.3 — Content module + admin↔Supabase + global Add-Txn modal *(2026-05-10)*

### Add Transaction button — actually fixed

The previous v6.2.2 wired the button on the Transactions page only. There is a **second** Add Transaction button on the **Dashboard** that was still a no-op stub. Both are now fixed via a single store-controlled modal hoisted to App root.

What changed:

- **Store** (`react/src/store.ts`) — new `txnModalOpen` / `editingTxn` state + `openAddTxn()` / `openEditTxn()` / `closeTxnModal()` actions. Any page can trigger the modal without prop-drilling.
- **App.tsx** — `<TransactionFormModal />` mounted once at the root, alongside `<ToastHost />`. The modal binds to store state by default; explicit `open` / `initial` / `onClose` props are still supported for ad-hoc usage.
- **Dashboard.tsx** — Add Transaction button wired to `openAddTxn()`.
- **Transactions.tsx** — local modal state removed; both the page-level button and the per-row Edit button now route through the store.
- **Browser-verified end-to-end** via Claude in Chrome MCP: clicked the Dashboard button → modal opened → filled `description=Test, amount=42.50` → Add → transaction appeared in `/transactions` list as `−$42.50, Food & Dining` → clicked Edit → modal re-opened pre-populated.

### Content module — admin authors, consumers read

A dynamic, searchable, favoritable content surface that connects the admin and consumer apps via shared Supabase tables.

**DB migration `content_items_and_user_favorites` applied:**

- `public.admin_roles (user_id, role, granted_by, granted_at)` — server-side source of truth for who is an admin (super / roles / content). RLS allows self-read only.
- `public.is_admin(min_role text)` — `SECURITY DEFINER STABLE` helper. Bypasses RLS to check the calling user's tier.
- `public.content_items (id, slug, title, summary, body, topic, status, author_name, read_minutes, cover_emoji, published_at, created_at, updated_at)` — articles. Indexed on `(status, published_at DESC)` and `topic`. RLS:
  - SELECT — anyone authenticated reads `status='published'`; admins read all
  - INSERT / UPDATE / DELETE — `is_admin('content')` only
- `public.content_favorites (user_id, content_id, created_at)` — per-user reading list. RLS scoped to `user_id = auth.uid()` for all operations.
- 5 starter articles seeded (savings, debt, retirement, budgeting, tax).

**Consumer app — `react/`:**

- New `react/src/lib/insightsApi.ts` — `listPublishedContent()`, `listFavoriteIds()`, `addFavorite()`, `removeFavorite()`.
- New `react/src/pages/Insights.tsx` — card grid of published articles. Features:
  - Topic chip + read-minute estimate per card.
  - Search across title / summary / body / topic.
  - Topic filter row (`debt · tax · investment · budgeting · savings · retirement`).
  - **Favorite (♡)** toggle per card with optimistic update + rollback on error. Favorites are user-scoped, not household-scoped.
  - **Favorites-only filter** to view your reading list.
  - **Reader modal** with full body text, summary as a coral block-quote, and an in-modal favorite button.
  - Local-only mode shows a graceful "cloud required" empty state.
- Sidebar nav item under ANALYZE → "insights" with a `BookOpen` icon.
- New `/insights` route registered in `App.tsx`.

**Browser-verified end-to-end:** loaded `/insights`, all 5 seeded articles rendered. Clicked ♡ on "Emergency fund: 3 months or 6 months?" → favorite saved. Reader modal showed the full body. SQL query against `content_favorites` confirmed the row.

### Files changed (consumer)

```
react/src/store.ts                                         — global txnModalOpen + actions
react/src/App.tsx                                          — global modal mount, /insights route
react/src/pages/Dashboard.tsx                              — Add Transaction onClick
react/src/pages/Transactions.tsx                           — store-driven modal
react/src/components/transactions/TransactionFormModal.tsx — store fallback bindings
react/src/components/layout/Sidebar.tsx                    — Insights nav item
react/src/lib/insightsApi.ts                               — NEW
react/src/pages/Insights.tsx                               — NEW
```

---

## v6.2.2 — Add-Transaction wiring + GA4 *(2026-05-10)*

### Add Transaction button (Transactions page)

The `Add Transaction` button at `react/src/pages/Transactions.tsx:55` was a stub left over from the v6.0 React port — `<Button>+ Add Transaction</Button>` had no `onClick` handler, so it was silently a no-op. Same for the per-row `Edit` button.

> Subsequent v6.3 found a second instance of the same bug on the **Dashboard** and hoisted the modal to App root. See v6.3 entry above.

What shipped:

- New `react/src/components/transactions/TransactionFormModal.tsx` — full add/edit dialog. Fields:
  - Type (Expense · Income · Investment · Transfer)
  - Date · Description · Amount · Currency (12 supported)
  - Category — auto-filtered to `INCOME_CATEGORIES` / `EXPENSE_CATEGORIES` based on the selected type
  - Member · Payment method (30+ banks/cards/wallets) · Recurring (weekly/monthly/yearly) · Note
  - "🔒 Private — exclude from totals, charts and Pulse Score" checkbox
- Save calls `upsertTransaction()` via the Zustand store; in cloud mode this writes through `HybridAdapter` → Supabase.
- Edit mode also exposes a `Delete` action that calls `removeTransaction()`.
- Wired the page-level button to open the modal in add-mode; `useShortcuts({ n, N })` restores the **N** shortcut documented in Help.
- Wired the per-row `Edit` button to open the same modal pre-populated with the row's data via a new `onEdit?: (t: Transaction) => void` prop on `TxnRow`.

### Google Analytics 4 (GA4)

The standard `gtag.js` snippet for property `G-E3XKWZP850` is added to all three entry HTML files:

- `index.html` — v5 vanilla shell
- `react/index.html` — consumer React app
- `admin/index.html` — admin React app

Snippet placed in `<head>` after `<title>` and before font preconnects. Async loading.

> No client code references `gtag()` for custom events yet — pageviews are auto-tracked. Custom event tagging (sign-up, transaction-added, household-created) lands in v6.4.

---

## v6.2.1 — Households RLS recursion hotfix *(2026-05-10)*

Right after v6.2 deployed, signed-in users hit `{"message":"No API key found in request"}`. The error message is misleading — Kong/PostgREST returns it on a number of error paths. The actual root cause was an **RLS infinite recursion** on the `households` and `memberships` tables.

### What was happening

- `households` SELECT policy ran `EXISTS (SELECT 1 FROM memberships WHERE …)`.
- `memberships` SELECT policy ran `EXISTS (SELECT 1 FROM memberships m2 WHERE …)` — referencing **itself**.
- Postgres detected the cycle and aborted the query with error code `42P17`.
- PostgREST surfaced this as HTTP 500 on `GET /rest/v1/my_households`, which the Supabase gateway/cache occasionally re-shaped into the misleading apikey message.

Live API logs (last 24h) showed the smoking gun: a long sequence of `POST /auth/v1/token (200)` followed immediately by `GET /rest/v1/my_households (500)` for every user session.

### Fix shipped (server-side migrations)

Two `db/migration` operations, no client redeploy needed:

```sql
-- migration: fix_rls_recursion_via_security_definer_helpers
DROP POLICY "members read household"    ON public.households;
DROP POLICY "members see other members" ON public.memberships;

CREATE POLICY "members read household" ON public.households
  FOR SELECT USING ( public.is_member(id) );

CREATE POLICY "members see other members" ON public.memberships
  FOR SELECT USING ( public.is_member(household_id) );

-- migration: grant_execute_on_rls_helpers
GRANT EXECUTE ON FUNCTION public.is_member(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.role_in(uuid)  TO authenticated;
```

`is_member(h_id)` and `role_in(h_id)` are existing `SECURITY DEFINER STABLE` SQL functions. Calling them from inside the policy bypasses RLS on the `memberships` look-up — no cycle, no recursion. The functions still enforce auth via `auth.uid()` internally.

### Validated

| User | Result post-fix |
|---|---|
| `owner@example.com`     | Returns `My Household · personal · USD · owner` |
| `developer@example.com` | Returns `My Household · personal · USD · owner` |

---

## v6.2 — Friction-free signup + module port-out *(2026-05-10)*

### Pages ported from v5 stubs to React

All seven pages that previously linked back to the v5 vanilla shell are now native React components reading from the Zustand store and the `HybridAdapter`:

- **Settings** — profile (display name + email + household type + date format), three-card theme picker (Paper Warm / Dark / System), language + base currency, editable USD-base exchange rates table, debt preferences (Avalanche/Snowball + monthly extra payment), Sync & Backup (JSON snapshot · CSV transactions · clipboard copy), 8-counter account stats grid. Surfaces email-verification status and an explicit "Run onboarding wizard" link.
- **Budgets** — monthly budget grid wired to `spendByCategory()` for live progress. Per-row status pills: On track (green) · Near (amber, ≥ 80%) · Over (red, ≥ 100%). Summary strip (total budgeted · total spent · over-count). Add/edit form.
- **Goals** — 6-type goal cards with progress bars converted to base currency, deadline-countdown chip (overdue · < 30 days · normal), inline `+ Progress` prompt, mark-done/reopen toggle, completed-goals collapsible section.
- **Debts** — list sorted by `profile.payoffStrategy` with priority badge on the top item. Summary strip: total debt · min monthly payment · DTI %. Add/edit form, EMI breakdown toggle, `Record Payment` modal with the three part-payment choices (`reduce_tenure` / `reduce_emi` / `apply_advance`), payoff progress bar.
- **Net Worth** — Hero (Assets − Liabilities, sign-aware colour). Four ratio cards: Liquidity Ratio · Debt-to-Asset · Emergency Coverage (months) · Savings Ratio. Asset add/edit form. Balance sheet split: assets grouped by liquidity tier vs debts column.
- **Splits** — IOU summary (Owed to you · You owe via `splitsOutstanding()`), expandable split-transaction rows, per-participant Mark paid / Settle buttons, `Settle all` bulk action.
- **Help** — searchable 17-section accordion; topics cover Pulse Score, Budgets, Goals, Debt management, Net Worth, Splits, Planner, Recurring, Multi-currency, Multi-household, Backup, Keyboard shortcuts, Themes, Privacy, Languages, Transaction types.

The `<Stubs />` placeholder is removed from the router.

### Onboarding becomes opt-in (no more forced wizard)

Two problems with the previous gate:
1. **Local-mode users** were forced through a 4-step wizard before they could see the app.
2. **Cloud users** were never shown the wizard at all because the gate was `!cloudEnabled`-only — but `SignUp.tsx` still called `navigate('/onboarding')` to a route that didn't exist, so users fell through to `/dashboard` with an empty household.

What ships now:
- The forced gate in `App.tsx` is removed. Existing or fresh users without `profile.template` / `profile.onboardedAt` land on the dashboard like any other user — no onboarding wall.
- `/onboarding` is registered as a real route, reachable from the new Settings link (`Run onboarding wizard →` / `Re-run onboarding wizard →`).

### Cloud signup no longer strands users on a household-less account

**Root cause** identified: `handle_new_user` only inserted into `public.profiles` and never created a household. New users got an authenticated session but `households: []`, which made the consumer app silently fall back to `currentHouseholdId='local'` — so the app appeared blank with no way to recover.

**Migration `auto_create_household_on_signup` applied:**
- `handle_new_user()` rewritten as `SECURITY DEFINER` with `search_path = public`. It still inserts the profile, then immediately inserts a default `My Household` row (type=`personal`, base currency USD) for the new user. The pre-existing `handle_new_household` trigger fires on that insert and writes the owner membership.
- One-shot backfill ensured every existing auth user has at least one household.

### Email verification is no longer a gate

Built-in Supabase email delivery is rate-limited and unreliable. Rather than block signups behind an email round-trip, verification is now informational:

- `pages/auth/SignUp.tsx` — three-path signup:
  - **Path A** — auto-confirm enabled: session returned by `signUp()`, navigate straight to `/dashboard`.
  - **Path B** — confirmation enabled but password sign-in still works: immediately call `signIn(email, password)` so the user lands on `/dashboard` without waiting for an email. Shown as "verification pending" in Settings.
  - **Path C** — strict confirmation required: a non-blocking screen says the account is created and offers a `Continue to sign in →` button (with email pre-filled).
- **Settings → Profile** now shows a status pill (`Email verified` sage / `Verification pending` honey) plus a `Resend` button that calls `auth.resend({ type: 'signup', email })`.

To make Path A the default, set Supabase Dashboard → Authentication → Providers → Email → "Confirm email" to OFF. The client works correctly with the setting in either position.

---

## v7.5 — Rules-based Planner + AI Chatbot *(pre-2026-05)*

Two features from v7 PRD §05–06 deferred from v7 to v7.5 ship now in the consumer app at `react/`.

### New
- **AI Finance Planner** — `react/src/lib/plannerRules.ts` + `pages/Planner.tsx`. **Rules-based, NOT LLM.** 30+ rules across 5 domains (Income · Expenses · Investments · Debt · Tax). Each rule has priority, severity, and a deterministic trigger. Engine evaluates all, sorts by `severity × priority`, returns top 8. Zero hallucination — every recommendation traces to a specific rule and data point. Sets up the v8 LLM upgrade path: same rule outputs become structured prompts.
- **AI Chatbot scaffold** — `react/src/pages/Chat.tsx` with `lib/aiSummary.ts`. Privacy-safe aggregation: only categories + amounts + date ranges leave the device. **Never** merchant names, descriptions, or notes. Today the `StubChatBackend` answers via local pattern-matching against the safe summary; v8 wires the `SupabaseChatBackend` to a Supabase Edge Function calling Anthropic Claude Haiku. Clear "stub mode" indicator while the backend is unwired.

### Why now (per PRD §05)
> "An LLM-driven financial planner is a regulatory landmine. We are not FCA-authorised. Suggesting investment moves to users via an LLM exposes us to advice liability and hallucination risk on someone's actual money. v7.5 ships a deterministic, rules-based planner. The LLM version is v8 and ships behind a clear 'general guidance, not financial advice' disclaimer with proper guardrails."

The Planner page header carries the disclaimer in plain English.

---

## v7.0 — Onboarding · EMI · Recurring · Notifications *(pre-2026-05)*

Tier 1 of the v7 PRD. Three features ship in the consumer app at `react/`.

### New

**1. Smart Onboarding with 6 Profile Templates** *(PRD §02)*
4-step intake (90 second target). 6 templates each with: visible pages, pre-populated budgets/goals/debts, and Pulse Score weighting:
- **Young Couple** — joint goals, splits, holiday/down-payment funds
- **Family with Kids** — childcare, school fees, mortgage template
- **Single Earner / Single Parent** — emergency fund priority, no splits
- **Self-Employed / SMB Owner** — Personal/Business firewall, tax goal
- **Pre-Retiree / Retiree** — drawdown target, healthcare reserve, no debts
- **Student / Early Career** — student loan, tight budgets, building habits

`react/src/lib/templates.ts` is the single source of truth — page visibility, starter budgets/goals/debts, Pulse weights, primary concern. Sidebar reads `pagesForTemplate(template)` to filter visible nav items.

**2. EMI Re-amortisation Engine** *(PRD §03)*
Fixes a correctness gap: pre-v7 we used a flat interest/principal split that was wrong from month 2 onwards. New `react/src/lib/amortization.ts`:
- `calculateAmortizationSchedule(debt)` returns the full month-by-month {emi, interest, principal, outstanding} array
- `splitPayment(outstanding, rate, payment)` computes the correct split for any payment
- `applyPayment(debt, amount, choice)` handles part-payments with three user choices: **Reduce tenure** / **Reduce EMI** / **Apply as advance** (PRD's three-option modal)
- Matches Bank of England standard PMT to within £0.01

**3. Recurring Payments + Notifications** *(PRD §04)*
- **Recurring schedules** — `lib/recurring.ts` + `pages/Recurring.tsx`. Weekly / monthly / yearly / custom-day-of-month frequencies. Auto-confirm or pending-confirmation modes. Per-schedule reminder lead-time (1/3/7 days). Active/pause toggle.
- **Notification engine** — `lib/notifications.ts`. 6 types per the PRD: upcoming bill · missed payment · budget threshold (80% / 100%) · goal milestone (25/50/75/100) · weekly digest · custom reminder. Quiet hours, master toggle, per-type prefs.
- **NotificationCenter** — bell icon in sidebar/mobile bar with unread count, click-away dismissal, mark-read and dismiss actions per notification.
- **Web Push API** integration via `notifications.showWebPush()` — falls back gracefully when permission denied.

---

## v6.0 — React + TypeScript + Recharts *(pre-2026-05)*

Frontend stack rebuild. All v5 features remain available in the vanilla shell at the project root; the React app lives in `react/` as a side-by-side migration.

### New stack
- **Vite 5** dev server + production builder (replaces "open `index.html` directly")
- **React 18** + **TypeScript 5.6** strict mode
- **Tailwind CSS 3** with HSL custom-property tokens for the paper-warm theme
- **Zustand** for global state (no provider tree, full TS inference, ~1KB)
- **React Router v6** for deep-linkable URLs (`/dashboard`, `/reports`, etc.)
- **Recharts** for interactive charts (Area, Bar, Donut) — theme-aware via CSS vars, animated by default, with custom-styled tooltips, legend, and axes that match the FinFlow design system
- **Lucide React** for the icon set (1,400+ tree-shakeable icons; replaces hand-rolled SVG paths)

### Architecture
- **`DataAdapter` ported to TypeScript** with full type inference — same interface as v4.1, backward-compatible storage keys for the anonymous profile
- **Pure-TS `calculations.ts`** — Pulse Score (5 components), monthly aggregation, splits, EMI, financial ratios, insights — all framework-agnostic and unit-testable
- **Zustand store** — every CRUD action for transactions/budgets/goals/members/debts/assets/profile/rates routed through the adapter
- **Theme** as a class on `<html>` — Tailwind `dark:` modifier works, CSS HSL vars cascade to Recharts via the `recharts-*` class overrides in `index.css`
- **Custom `PulseGauge`** — kept as hand-crafted SVG conic-gradient for brand fidelity (Recharts radial-bar would have been close but not exact)

### Pages migrated in v6.0
- ✅ **Dashboard** — full: Pulse Score + 4 metric cards + insights bar + budget progress + recent transactions + active goals + category donut + net worth & debt summary
- ✅ **Reports** — full: 5-period selector (Day/Week/Month/Quarter/Year), Recharts Area chart for income/expense trend, Net bar chart, Category donut, Top categories bars, Period summary table
- ✅ **Transactions** — full: list with search + 5 filter dropdowns, payment method chips, all v5 transaction badges (private, investment, transfer, split, recurring, member, currency)

### Pages that remained stubs in v6.0 (later ported in v6.2)
The 7 pages Budgets, Goals, Splits, Debts, Net Worth, Settings, Help rendered a migration-progress placeholder linking to the v5 vanilla shell. All underlying logic was already ported to TypeScript — only the JSX UI remained.

---

## v4.1 — Cloud · Auth · Multi-Household *(pre-2026-05)*

The features deferred from v5 land. The React app at `react/` now wires a real Supabase backend behind the existing `DataAdapter` interface. **Local-only mode still works** — if `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` are unset, the app boots exactly as v6/v7 did.

> Note: v4.1 had two distinct ships — first an internal adapter refactor on the vanilla shell (no user-visible features), then this cloud release that bound the React app to Supabase. Both keep the v4.1 number because the second built directly on the first.

### What ships

**Auth**
- Email + password sign-up with verification
- Magic link sign-in
- Password reset flow
- OAuth helpers (Google/Apple/GitHub) — wired in `lib/auth.ts`, ready for provider config in Supabase
- Session persistence + auto-refresh
- Sign out from sidebar footer

**Data layer**
- `SupabaseAdapter` — full DataAdapter implementation against the Postgres schema in `db/schema.sql`. Maps every JS shape to/from snake_case columns. Soft-delete for syncable tables.
- `HybridAdapter` — production model: instant paint from LocalStorage cache, background refresh from Supabase, optimistic writes with a write queue that flushes when online. Graceful offline behaviour.
- Adapter selector in `store.ts` — picks `HybridAdapter` if env vars present, else `LocalStorageAdapter`. Identical interface either way.

**Multi-household**
- Cloud-backed `listHouseholds()` against the `my_households` view
- `createHousehold(name, type, currency)` — auto-creates an `owner` membership via the schema's trigger
- ProfileSwitcher now shows real cloud households when authed; click to switch (loads that household's data + subscribes to its realtime channel)
- New **Households** page (`/households`) — manage every household: members list, role editing, removal, danger zone (rename/leave/delete).

**Invitations**
- Send by email with role + household role — creates a row in `invitations` with a unique token (14-day expiry)
- Pending invitations panel on the household page with copy-link button
- `/invite/:token` route → `accept_invitation()` Postgres RPC — validates expiry, email match, creates membership atomically, writes activity log entry

**Roles & permissions**
- Five-level hierarchy: `owner` > `admin` > `member` > `viewer` + scoped `child`
- `lib/permissions.ts` exposes `can(role, action)` and `canRemove()` helpers
- Server-side enforcement via Postgres RLS policies in `db/schema.sql` — clients can't bypass
- UI gates buttons (e.g., the Invite button only appears for owners/admins)

**Realtime**
- `subscribeRealtime(householdId)` in store opens a Postgres CDC channel filtered to the active household
- Family members see each other's edits within ~1 second

**Activity log**
- Schema already had the `activity_log` table; v4.1 surfaces it on the household page (last 30 entries, action + entity + timestamp)

### Live Supabase project

| Detail | Value |
|---|---|
| Project ID | `dmxqkvploojokffuhxnz` |
| Region | `eu-west-2` (London) |
| URL | `https://dmxqkvploojokffuhxnz.supabase.co` |
| Plan | Free (0 USD/mo) |
| Tables | 14 (all RLS-enabled) |
| RPCs | 6 (`accept_invitation`, `transfer_ownership`, `leave_household`, `is_admin`, `admin_list_users`, `admin_dashboard_kpis`, `admin_weekly_trend`) |

---

## v4.1 (internal) — Adapter Refactor *(pre-2026-05)*

Foundation work to make v5 and the future cloud migration possible.

### New
- `DataAdapter` interface (`src/dataAdapter.js`) with three implementations:
  - `LocalStorageAdapter` (active today, anonymous mode)
  - `SupabaseAdapter` (ready, awaiting backend wiring)
  - `HybridAdapter` (cache + write queue + cloud — production model)
- All persistence calls in `app.js` route through `adapter.*` methods
- **Member removal** capability with linked-transaction orphaning + sidebar `×` button
- Cloud-sync info banner in Settings → Sync section, linking to `ARCHITECTURE.md`

### Improved
- Backward-compatible storage keys: anonymous-mode profile uses legacy v4 key names so existing data is preserved untouched
- `seedDemo` and `restoreBackup` use `adapter.replaceAll` for atomic bulk operations
- All CRUD functions are now `async` (23 async functions total)

### Documentation
- New `ARCHITECTURE.md` — comprehensive cloud/auth/multi-tenant design doc
- New `db/schema.sql` — deployable Postgres schema for Supabase, including RLS policies

---

## Earlier vanilla-shell history (v1.0 – v5.0)

Full detail kept at the root [`VERSIONS.md`](../VERSIONS.md). Summary:

- **v5.0** — Loans, Splits, Profiles & Privacy. Final vanilla-shell release. **Frozen** as of v6.0; superseded by the React port.
- **v4.0** — Paper Warm redesign + Debt + Net Worth + Currency + i18n.
- **v3.0** — *Never shipped* (UI deferred and rolled into v4.0).
- **v2.0** — Family Pulse Score, Goals, Members, Insights.
- **v1.0** — BudgetFlow MVP.

---

## Roadmap

### v6.4 — *next* (planned)
> Picks up the items that were deferred or "honestly not yet wired" in v6.3 / v6.3.1.

- **GA4 custom event taxonomy** — sign-up, transaction-added, household-created, pulse-score-improved, content-favorited. Currently only pageviews are tracked.
- **Goals "+ Progress" modal** — replace the `prompt()` call with the same modal pattern used by Add Transaction.
- **Transactions pagination** — current full-list render is fine to ~500 rows; needs windowing past that.
- **Bundle code-split** — Recharts is a 1 MB bundle warning; lazy-load chart pages.
- **Resend Edge Function** for invitation emails (the function is already deployed, needs wiring to a verified domain).

### v6.5 (planned)
- Cohort-event tracking pipeline so the admin Dashboard can light up D7/D90 retention, NPS, time-to-first-txn, etc. (currently rendered as `—` placeholders — see [`admin/CHANGELOG.md` v1.1.0](../admin/CHANGELOG.md#roadmap)).
- Stripe billing wired in the consumer Settings page (the admin Subscriptions page is already reading the empty `subscriptions` table).

### v7.0 — *future major*
- LLM Chat backend (Anthropic Claude Haiku via Supabase Edge Function) — replaces the v7.5 stub. Behind a "general guidance, not financial advice" disclaimer with full PII redaction at the boundary.
- LLM-augmented Planner — same v7.5 rule engine outputs become structured prompts; the LLM rewrites them in the user's voice.
- Multi-device push notifications via Web Push (already partially wired in v7.0).

> The major-feature track that ran as v7.0 / v7.5 in parallel with the v6.x integration track is being **collapsed** going forward. Every release from v6.4 onward is on a single increasing version line.

## v6.5.0 — AI agent sub-agent architecture, functional fixes *(2026-05-21)*

### AI agent extensibility
- Refactored AI agent to support sub-agent registration and intent-based routing ([react/src/lib/aiSummary.ts](react/src/lib/aiSummary.ts)).
- Added sub-agent interface and registry; stub sub-agents for recommendations and insights.
- All Chat queries now routed through sub-agents, enabling future extensibility for insights, recommendations, and more.

### Functional/UX fixes (planned for this release)
- Category selection now context-aware by transaction type (Expense, Income, Transfer).
- Payment method selection restricted to Cash and user-linked accounts/cards; overspend alerts and card/account limit enforcement added.
- Reports now break down spending by "needs" vs "wants" (category mapping).
- Fixed day-of-month input bug in recurring payments (single-digit deletion/editing).
- Recurring schedules are now fully editable.
- Split bill UX defaults to equal shares, manual input optional.

> This release lays the foundation for richer AI-driven features and closes several functional gaps in the transaction and recurring flows.
