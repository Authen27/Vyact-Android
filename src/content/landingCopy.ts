// Vyact — public positioning copy (v10.50.0).
//
// ONE source for the landing page (pages/LandingView.tsx), its build-time pre-render
// (scripts/prerender-landing.mjs → dist/landing.html) and the page's FAQPage JSON-LD, so
// the visible FAQ and the structured data can never disagree.
//
// Positioning (owner, 2026-09-29): Vyact is the money app a household runs TOGETHER, for
// any household, anywhere. Lead with what it does and who it is for. Do not lead with what
// it is not (no bank linking, no SMS, India-only) — those are not the product.
//
// Every claim here must be TRUE of the live app for a new sign-up. WhatsApp logging is not
// advertised until number linking is open to everyone (Meta business verification).

// v10.51.0 — the title and description lead with the phrases people search for in every market
// (keyword sheet, marketing #7): family budget app, budget app for couples, shared/household budget.
// v10.55.0 (#59) — the keyword map gives "/" the family cluster; couples moved to /for/couples.
export const SITE_TITLE = 'Vyact – Family Budget App & Shared Expense Tracker';

export const SITE_DESCRIPTION =
  'The family budget app your whole household shares: budgets, bills, splits, debt payoff and net worth in one place, ' +
  'in your own currency. Free to start.';

/** The one standard description (llms.txt, JSON-LD, store listings, directories — #22). */
export const STANDARD_DESCRIPTION =
  'Vyact is the family budget app a household runs together. Everyone logs spending in seconds, shares budgets and bills, ' +
  'splits costs and plans debt payoff, and sees the same cash flow and net worth. Pip, the built-in assistant, answers ' +
  'questions like “can we afford it?” from the household’s own numbers. Free to start, in your own currency, with a ' +
  'free library of plain-English money lessons.';

// v10.148.0 (landing rebuild, owner-approved 10 Dec) — the hero shows the product and says what makes it different
// (a household runs its money together). No pricing, proof numbers or quotes until the owner supplies real ones.
/** The brand line that opens the hero heading, so the page's main heading names Vyact and what it is (SEO, Dec 2026). */
export const HERO_BRAND = 'Vyact, the family budget app';

export const HERO = {
  title: 'Run your home’s money together.',
  lede:
    'Vyact is the family budget app for everyone at home: spending, bills, splits, debts and net worth, in your own currency. ' +
    'Ask Pip if you can afford it, and get the answer from your own numbers.',
  fine: 'Free to start · No card needed · Phone and desktop',
  /** Caption under the hero phone: the figures in it are an example household, never a visitor's data. */
  phoneCaption: 'Example household',
};

/** True, checkable facts only (12 currencies in constants.ts; 100+ lessons in the Learn library). */
export const PROOF: string[] = ['12 currencies', '100+ free money lessons', 'Never sold, never used for ads'];

export const THREE_APPS = {
  title: 'Three apps, or one shared home.',
  items: ['A budget app that only sees you.', 'A split app for the dinner bill.', 'A spreadsheet for the loans.'],
  answer: 'Vyact puts all three in one place your household shares.',
};

export const STEPS: [string, string][] = [
  ['Tell Pip your pay and big bills', 'Your month fills in as you answer. About two minutes.'],
  ['Invite your partner', 'They see the same numbers. You choose who can edit and who can only view.'],
  ['Log today’s first spend', 'From here, the estimates start turning into real figures.'],
];

export const CLOSEUPS: [string, string][] = [
  ['Shared, not exposed', 'Everyone sees the household’s budgets and bills. A personal spend marked “not in totals” stays out of them.'],
  ['Bills that wait for your OK', 'Rent and subscriptions post themselves or wait for a tap, with a calendar of what’s due.'],
  ['Split with anyone', 'Share a bill with housemates or friends outside your home. Your totals count only your part.'],
  ['Debts down, net worth up', 'See the interest inside each loan payment, choose a payoff order, and watch your net worth month by month.'],
];

export const PIP = {
  title: 'Ask before you spend.',
  body:
    '“Can we afford a weekend away?” Pip answers from your household’s own budgets and balances, with the figures. ' +
    'When it suggests an entry, nothing is saved until you confirm.',
  examples: ['Can we afford a new phone this month?', 'How much is left in the food budget?', 'What did we spend on travel last month?'],
  caption: 'Example questions. Pip answers from your household once you start recording.',
};

/** Who it is for — each card links to its page (plain <a>: /for/* and /learn/* are server-rendered). */
export const AUDIENCES: { title: string; body: string; href: string; link: string }[] = [
  { title: 'Couples', body: 'One budget, one set of bills, and nobody carrying it all in their head.', href: '/for/couples', link: 'Budgeting as a couple' },
  { title: 'Families', body: 'School fees, holidays and the big months planned ahead.', href: '/for/families', link: 'Budgeting as a family' },
  { title: 'Housemates', body: 'Rent, groceries and utilities split fairly, and settled without spreadsheets.', href: '/for/splitwise-users', link: 'Coming from Splitwise' },
  { title: 'Paying off debt', body: 'Loans and cards side by side, and the months each extra payment saves.', href: '/learn/ev-027-avalanche-vs-snowball', link: 'Avalanche or snowball?' },
];

export const TRUST = {
  title: 'Your money, your people.',
  points: [
    'Only the people you invite can see your household.',
    'You choose who can edit and who can only view.',
    'Export everything, any time.',
    'Leave, or as the owner delete your household, whenever you like.',
    'Never sold. Never used for ads.',
  ],
};

/** v10.57.0 (B18) — "Learn money in 60 seconds": three Shorts from youtube.com/@askvyact, each
 *  with its lesson. Thumbnails only (lazy, no YouTube player on the page), so the landing stays fast. */
export const SHORTS: { id: string; slug: string; title: string }[] = [
  { id: 'DzgUnupPTf8', slug: 'ev-003-the-50-30-20-starting-point', title: 'What is the 50/30/20 rule?' },
  { id: 'DMv1S-9y8Fs', slug: 'ev-021-how-big-is-enough', title: 'How big should your emergency fund be?' },
  { id: '0_b0iSIgZEM', slug: 'ev-027-avalanche-vs-snowball', title: 'Debt avalanche or snowball?' },
];
export const YOUTUBE_CHANNEL = 'https://www.youtube.com/@askvyact';

/** v10.108.0 — the 15-second promo (the Play Store promo video), right under the hero. A poster and a
 *  play button until the visitor taps it: no YouTube player and nothing from YouTube loads with the page.
 *  The poster is drawn in CSS (brand card), not a video frame: YouTube's only frame for this upload is
 *  letterboxed `sddefault` (no `maxresdefault`), and its opening frame still carries the tagline retired
 *  on 2 Oct 2026 (PUB-021). The thumbnail URL below is for the VideoObject only. */
export const PROMO = {
  id: 'NTGKS3WBjUg',
  heading: 'See Vyact in 15 seconds.',
  caption: 'A quick look inside the app.',
  /** VideoObject facts (schema.org): ISO 8601 duration and YouTube's own upload time. */
  name: 'Vyact in 15 seconds',
  duration: 'PT15S',
  uploadDate: '2026-10-17T11:26:15-07:00',
};
export const promoWatchUrl = (id: string) => `https://www.youtube.com/watch?v=${id}`;
export const promoEmbedUrl = (id: string) => `https://www.youtube-nocookie.com/embed/${id}?autoplay=1&rel=0&playsinline=1`;
export const promoThumbnailUrl = (id: string) => `https://i.ytimg.com/vi/${id}/sddefault.jpg`;

/** v10.57.0 (B20) — the guest demo: the app on a demo household, no account, nothing saved to one. */
export const DEMO_URL = 'https://demo.vyact.app/dashboard';

/** Featured lessons (bottom of the page) — globally relevant picks from the live library. */
export const LESSONS: { slug: string; title: string; topic: string }[] = [
  { slug: 'ev-002-pay-yourself-first', title: 'Pay yourself first', topic: 'Saving' },
  { slug: 'ev-003-the-50-30-20-starting-point', title: 'The 50-30-20 starting point', topic: 'Saving' },
  { slug: 'ev-019-what-an-emergency-fund-really-is', title: 'What an emergency fund really is', topic: 'Saving' },
  { slug: 'ev-027-avalanche-vs-snowball', title: 'Avalanche vs snowball', topic: 'Debt' },
  { slug: 'ev-041-a-budget-is-a-plan-not-a-punishment', title: 'A budget is a plan, not a punishment', topic: 'Budgeting' },
  { slug: 'ev-073-cash-flow-vs-net-worth', title: 'Cash flow vs net worth', topic: 'Net Worth' },
  { slug: 'ev-106-the-monthly-money-date', title: 'The monthly money date', topic: 'Household' },
  { slug: 'ev-055-compounding-the-eighth-wonder', title: 'Compounding, the eighth wonder', topic: 'Investing' },
];

export const FAQ: [string, string][] = [
  ['What is Vyact?', STANDARD_DESCRIPTION],
  ['Who is Vyact for?',
    'Any household that shares money: couples, families, flatmates, or anyone managing money alone who wants the full picture. Everyone you invite works from the same budgets, bills and totals.'],
  ['How is Vyact different from other budget apps?',
    'Most budgeting apps are built for one person. Vyact is built for a household: shared budgets and bills, splits with people outside your home, debts and net worth, and roles for who can edit. Pip answers questions from all of it.'],
  ['How do entries get in?',
    'A few taps on your phone, bills that post themselves (or wait for your OK), or a sentence to Pip that you confirm before it is saved.'],
  ['Is Vyact free?', 'Yes — Vyact is free to start and needs no credit card. The money lessons are free to read without an account.'],
  ['Can my partner and family use it together?',
    'Yes. Invite them to your household and choose who can edit and who can only view. Everyone sees the same entries, budgets and totals, and an entry marked “Exclude from totals” stays visible but is left out of the shared totals.'],
  ['Can I split a bill with someone outside my household?',
    'Yes. Share a bill by email with friends or flatmates. Once they join Vyact they see their share and can mark it settled, and your own totals only ever count your part.'],
  ['What can I ask Pip?',
    'Ask things like “can we afford a weekend away?”, “how much is left in the grocery budget?” or “what did we spend on travel last month?”. Pip answers from your household’s own figures, not guesses.'],
  ['Which currency does Vyact use?', 'Your household picks one of 12 currencies when you set up; every amount in the household is recorded and shown in it.'],
  ['Does it work on my phone?', 'Yes. Vyact runs in any modern browser and can be added to your home screen on Android and iPhone, where it opens like an app and can send bill and budget alerts.'],
  ['Who can see my household’s data?', 'Only the people you invite to your household, with the access you give them. Your data is never sold or used for advertising, and the privacy policy explains exactly what is stored and why.'],
];

// ── v10.152.0 — landing A/B test, variant B (owner, 12 Dec 2026) ─────────────────────────────────────────────────────
// Thesis picked by the owner from four options: the felt loss every household knows, answered by three jobs shown as
// product moments (PFD strategy, Downloads/vyact-competitive/vyact-impact-strategy-2026-12-11.md). Variant A is the
// page above, unchanged. Rules as above: every claim true for a new sign-up; WhatsApp not advertised; global (no
// India-only framing); the bank-message reader is Android-only and says so; figures are an example household.
export const VARIANT_B = {
  hero: {
    title: 'No more “where did all the money go?”',
    // v10.152.1 (owner, 19 Dec 2026): the Android app is in internal testing, so B leads with what works today.
    lede: 'Vyact reminds the whole home before bills are due and tells you what you can spend today. Soon on Android, your bank’s texts become entries on their own.',
    fine: 'Free to start · No card needed · Android and web',
    demo: 'Try the demo household',
  },
  /** The hero's living loop: four moments of one example household, played in turn (a static strip with reduced motion). */
  loop: {
    caption: 'Example household',
    sms: { label: 'Bank text, on Android', body: 'Card ••4821: $64.20 spent at FreshMart' },
    entry: { name: 'Groceries', meta: 'Card ••4821', amount: '−$64.20', action: 'Save' },
    shared: 'Sam added Groceries · just now',
    pip: 'Yes, a weekend away fits. After bills you’d still have $1,180 this month.',
  },
  jobsTitle: 'Three jobs Vyact does for your home.',
  jobs: [
    {
      title: 'It keeps track for you.',
      tag: 'Coming soon on Android',
      body: 'On Android, your bank’s text messages become entries you confirm in a tap. The message never leaves your phone. Or type it like a text: “64.20 groceries on the joint card”.',
      moment: { label: 'From your bank’s texts', lines: ['Fuel · $48.00 · Confirm', 'Pharmacy · $12.40 · Confirm'] },
    },
    {
      title: 'It speaks up before it’s too late.',
      body: 'Reminders for the whole home before bills are due and budgets run low, what you can spend each day to stay on track, and a recap when the month closes.',
      moment: { label: 'Reminders', lines: ['Rent is due Friday · $1,200', 'Food budget is at 90%', 'Spend up to $38 a day to stay on budget'] },
    },
    {
      title: 'It answers like someone who knows your money.',
      body: 'Ask Pip. It answers from your own bills, budgets and loans, with the figures. Tap a question to see an answer.',
      moment: null,
    },
  ],
  /** "Ask Pip" sample: pre-written answers from the example household (captioned), so a visitor experiences it. */
  askPip: {
    caption: 'Example household. Pip answers from yours once you start.',
    qa: [
      { q: 'Can we afford a weekend away?', a: 'Yes. A $400 weekend fits: after bills you’d still have $1,180 left this month.' },
      { q: 'Plan to clear our loans faster', a: 'Put $900 a month extra on the card first (19%), then the car loan. Debt-free by March 2028, 14 months sooner, about $2,300 less interest.' },
      { q: 'What bills are left this month?', a: 'Two: internet $45 on the 20th and the car loan $310 on the 28th. $355 in all.' },
    ],
  },
  together: {
    title: 'Everyone sees the same numbers.',
    points: ['Invite your partner or housemates; choose who can edit and who can only view.', 'Split a bill with anyone; your totals count only your part.', 'See what others added this week, without asking.'],
  },
  learn: {
    title: 'A free money school for your home.',
    body: 'One-minute videos and 100+ plain-English lessons. Free, no sign-up to read.',
  },
  final: 'Know where the money goes. Together.',
};
