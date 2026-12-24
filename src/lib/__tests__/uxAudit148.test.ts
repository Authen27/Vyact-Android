// v10.148.0 — the 9 Dec 2026 design/copy audit and the Pip/search/motion review, implemented.
// Each block names the audit finding it pins (H = high, M = medium, L = low; P = Pip review).
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { getInsights } from '../calculations';
import type { Transaction } from '../../types';

const src = (p: string) => readFileSync(resolve(__dirname, '..', '..', p), 'utf8');

const nowMk = (() => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`; })();
const txn = (o: Partial<Transaction>): Transaction => ({
  id: Math.random().toString(36).slice(2), type: 'expense', amount: 0, currency: 'USD', category: 'groceries',
  description: '', date: `${nowMk}-01`, ...o,
} as Transaction);

describe('H1 · month-to-date figures are not shown as the month', () => {
  const txns = [
    txn({ type: 'income', amount: 1000, category: 'salary' }),
    txn({ type: 'expense', amount: 100 }),
  ];

  it('UXA148-H1-001 · v10.153.0: the savings chip is the one savings rate, so far this month, whatever the projection', () => {
    // Month to date: 90% kept. A projection of 900 no longer changes the savings rate (owner decision 19 Dec 2026).
    const chips = getInsights(txns, [], [], [], [], 'USD', {}, { allocations: [], netWorth: null, spentSoFar: 100, projectedSpend: 900 });
    const savings = chips.find(c => /Savings rate/.test(c.text))!;
    expect(savings.text).toBe('Savings rate 90% so far this month');
    expect(savings.cls).toBe('chip-good');
  });

  it('UXA148-H1-002 · without a projection the chip reads the month so far (no regression)', () => {
    const chips = getInsights(txns, [], [], [], [], 'USD', {});
    expect(chips.find(c => /Savings rate/.test(c.text))!.text).toBe('Savings rate 90% so far this month');
  });

  it('UXA148-H1-003 · the Dashboard calls them "so far" and leaves the open month out of the average', () => {
    const consts = src('constants.ts');
    expect(consts).toContain("'monthly-income':'Income so far'");
    expect(consts).toContain("'monthly-expenses':'Spent so far'");
    const dash = src('pages/Dashboard.tsx');
    expect(dash).toContain('selectMonthProjection');
    expect(dash).toContain('const closed = nets.slice(0, -1);');
    expect(dash).toContain('Month in progress');
  });

  it('UXA148-H1-004 · Pip\'s proactive banner uses the one savings rate (so far, v10.153.0) and waits for the 10th', () => {
    const pip = src('lib/askVyactBackend.ts');
    expect(pip).toContain('dayOfMonth >= 10 && s.thisMonth.income > 0 && keptPct >= 20');
    expect(pip).not.toMatch(/You're on track to save \$\{Math\.round\(s\.thisMonth\.netSavingsRate/);
    expect(src('lib/aiSummary.ts')).toContain('projectedSavingsRate: month.income > 0');
  });
});

describe('L4 · a chip states its change; the definition sits behind an ⓘ', () => {
  it('UXA148-L4-001 · definitions moved from detail to info', () => {
    const chips = getInsights([txn({ type: 'income', amount: 1000, category: 'salary' })], [], [], [], [], 'USD', {},
      { allocations: [], netWorth: 500 });
    const nw = chips.find(c => c.to === '/networth')!;
    expect(nw.info).toMatch(/^Net worth = /);
    expect(nw.detail).not.toMatch(/Net worth = /);
  });
});

describe('H2/H3/M5 · one form shell, one validation pattern, one verb per object', () => {
  const forms = [
    'components/transactions/TransactionFormModal.tsx', 'components/budgets/BudgetFormModal.tsx',
    'components/accounts/AccountFormModal.tsx', 'components/debts/DebtFormModal.tsx',
    'components/splits/SplitFormModal.tsx', 'components/assets/AssetFormModal.tsx', 'pages/Recurring.tsx',
  ];
  it('UXA148-H2-001 · every entity form uses FormPage and the shared FormFooter', () => {
    for (const f of forms) {
      const s = src(f);
      expect(s, f).toMatch(/<FormPage[\s>]/);
      expect(s, f).toMatch(/<FormFooter[\s>]/);
      expect(s, f).not.toMatch(/HalfSheet/);
    }
  });
  it('UXA148-H3-001 · no form disables Save to mean "not ready", and none shows an error before input', () => {
    expect(src('components/accounts/AccountFormModal.tsx')).not.toMatch(/disabled=\{!canSubmit\}/);
    expect(src('pages/Recurring.tsx')).not.toMatch(/Pick an account — without one/);
    expect(src('components/budgets/BudgetFormModal.tsx')).toMatch(/next\.total = /);
  });
  it('UXA148-M5-001 · titles are sentence case', () => {
    for (const f of forms) expect(src(f), f).not.toMatch(/title=\{[^}]*'(Add|Edit) [A-Z]/);
  });
});

describe('H4 · wording follows the household, not India by default', async () => {
  const { paymentModesFor, paymentModeLabel, accountNameExample } = await import('../accountsView');
  it('UXA148-H4-001 · no UPI or Net banking outside INR; US says Check and Autopay; UK says Direct Debit', () => {
    expect(paymentModesFor('bank', 'USD')).not.toContain('upi');
    expect(paymentModesFor('credit_card', 'GBP')).not.toContain('upi_on_card');
    expect(paymentModesFor('bank', 'INR')).toContain('upi');
    expect(paymentModeLabel('cheque', 'USD')).toBe('Check');
    expect(paymentModeLabel('auto_debit', 'USD')).toBe('Autopay');
    expect(paymentModeLabel('auto_debit', 'GBP')).toBe('Direct Debit');
    expect(paymentModeLabel('net_banking', 'EUR')).toBe('Bank transfer (SEPA)');
    expect(paymentModeLabel('net_banking', 'INR')).toBe('Net banking');
    expect(accountNameExample('bank', 'USD')).not.toMatch(/HDFC/);
  });
  it('UXA148-H4-002 · the loan form says "Monthly payment" outside INR and "Loan amount" everywhere', () => {
    const s = src('components/debts/DebtFormModal.tsx');
    expect(s).toContain("const payWord = isInr ? 'EMI' : 'Monthly payment';");
    expect(s).not.toMatch(/Sanctioned amount/);
  });
});

describe('M6 · a split person needs a name; an email only to notify them', async () => {
  const { splitPersonId } = await import('../splitBuild');
  it('UXA148-M6-001 · in the cloud a name alone identifies a person', () => {
    expect(splitPersonId({ name: 'Sam', share: '', isYou: false, paid: false }, true)).toBe('Sam');
    expect(splitPersonId({ name: 'Sam', email: 'sam@example.com', share: '', isYou: false, paid: false }, true)).toBe('sam@example.com');
  });
});

describe('M4 · the schedule form', () => {
  it('UXA148-M4-001 · no default category, plain words, and Transfer', () => {
    const s = src('pages/Recurring.tsx');
    expect(s).toContain("setCategory(''); setAutoConfirm(true);");
    expect(s).toContain('Same weekday (e.g. 2nd Tuesday)');
    expect(s).toContain('After a number of payments');
    expect(s).toContain("transfer:   { label: 'Transfer'");
  });
});

describe('Pip review · what Pip says', async () => {
  const { shopNameIn } = await import('../askVyactBackend');
  it('UXA148-P-001 · the shop the person named is kept ("at More"), not dropped for the category word', () => {
    expect(shopNameIn('spent 640 on groceries at more today, paid with hdfc card')).toBe('More');
    expect(shopNameIn('dinner from big basket yesterday')).toBe('Big Basket');
    expect(shopNameIn('spent 200 on lunch today')).toBeUndefined();
    expect(shopNameIn('paid 500 at 5pm')).toBeUndefined();
  });
  it('UXA148-P-002 · bills facts carry dates in words; a "this month" question is answered for the month', () => {
    const s = src('lib/askVyactBackend.ts');
    expect(s).toContain('due: dayMonth(r.nextDueDate),');
    expect(s).toContain('still_due_this_month: [...restOfMonth.map(billFact), ...loansThisMonth.map(loanFact)],');   // v10.150.1: loans too
    expect(s).not.toMatch(/\(\$\{r\.nextDueDate\}\)/);
  });
  it('UXA148-P-003 · "how am I doing" leads with the month; affordability takes off bills still due', () => {
    const s = src('lib/askVyactBackend.ts');
    expect(s).toContain("question_is_about: 'how THIS MONTH is going");
    // v10.155.0 (F1): free is freeToSpend (money set aside left out), less the bills still due.
    expect(s).toContain('const free = freeToSpend(ctx.summary.netWorth, dues) - billsDue;');
    const llm = src('lib/askVyactLlm.ts');
    expect(llm).toContain('Never write YYYY-MM-DD');
    expect(llm).toContain('two answers in a row never begin the same way');
  });
});

describe('M1 · one number system per screen', async () => {
  const { fmtShort, defaultNumberSystem } = await import('../format');
  it('UXA148-M1-001 · rupees default to lakh/crore, other currencies to K/M', () => {
    expect(defaultNumberSystem('INR')).toBe('indian');
    expect(defaultNumberSystem('USD')).toBe('western');
    expect(fmtShort(314000, 'INR', 'indian')).toBe('₹3.1L');
    expect(fmtShort(314000, 'USD', 'western')).toBe('$314K');
  });
});

describe('H5 · one search finds pages, entries and Pip', async () => {
  const { matchEntries } = await import('../../components/layout/CommandPalette');
  it('UXA148-H5-001 · "groceries" finds grocery entries, newest first, at most five', () => {
    const rows = Array.from({ length: 7 }, (_, i) => txn({ id: `g${i}`, amount: 100 + i, category: 'groceries', date: `2026-11-0${i + 1}` }));
    const found = matchEntries([...rows, txn({ id: 'x', category: 'travel', description: 'Train' })], 'groceries');
    expect(found).toHaveLength(5);
    expect(found[0].id).toBe('g6');
    expect(matchEntries(rows, 'g')).toEqual([]);   // one letter is not a search
    expect(matchEntries([txn({ id: 'a', amount: 640, description: 'More' })], '640').map(t => t.id)).toEqual(['a']);
  });
  it('UXA148-H5-002 · no keyboard hints on touch; Transactions explains its results', () => {
    expect(src('index.css')).toMatch(/@media \(hover: none\), \(pointer: coarse\), \(max-width: 639px\) \{ \.kbd-hint/);
    const t = src('pages/Transactions.tsx');
    expect(t).not.toContain('( / )');
    expect(t).toContain('data-testid="search-summary"');
    expect(src('components/layout/MobileHeader.tsx')).toContain('data-testid="mobile-search"');
  });
});

describe('Motion spec · native feel', () => {
  it('UXA148-MO-001 · page push/pop/tab crossfade, a sliding segment pill, sheets drag to close', () => {
    // v10.153.0: rendered inside the route Suspense in App.tsx (routeMotion.test.ts RM-003), no longer around Layout's children.
    expect(src('App.tsx')).toContain('<RouteTransition>');
    const rt = src('components/layout/RouteTransition.tsx');
    expect(rt).toContain("kind === 'push' ? 24 : -24");
    expect(src('components/ui/SegRail.tsx')).toContain('layoutId={pillId}');
    const dlg = src('components/ui/AccessibleDialog.tsx');
    expect(dlg).toContain("drag={isSheet ? 'y' : false}");
    expect(dlg).toContain('info.offset.y > h * 0.25 || info.velocity.y > 600');
  });
  it('UXA148-MO-002 · Pip: capped reveal, delayed dots, cards after text, receipt on save', () => {
    const chat = src('pages/Chat.tsx');
    expect(chat).toContain('Math.min(600, words.length * 25)');
    expect(chat).toContain('ask-typing-delay');
    expect(chat).toContain('delay: 0.12');
    expect(src('components/chat/CaptureCard.tsx')).toContain('collapses to a one-line receipt');
  });
  it('UXA148-MO-003 · rows press, wash in and swipe; money counts only what changed; no width animation', () => {
    const row = src('components/transactions/TxnRow.tsx');
    expect(row).toContain('row-press');
    expect(row).toContain('row-wash');
    expect(row).toContain('drag="x"');
    expect(src('components/ui/AnimatedMoney.tsx')).toContain('Math.min(600, durationMs)');
    expect(src('index.css')).toContain('@keyframes vy-grow { from { transform: scaleX(0); } }');
    expect(src('pages/Dashboard.tsx')).not.toContain('transition-[width]');
  });
});

describe('Part B · dates once, at the day', async () => {
  const { dayHeaderLabel, shortDate, dayFullLabel } = await import('../format');
  const T = '2026-12-09';   // a Wednesday
  it('UXA148-B-001 · day headers: relative words, the person\'s format, the year only when it differs', () => {
    expect(dayHeaderLabel('2026-12-09', 'us', T)).toBe('Today · Wed, Dec 9');
    expect(dayHeaderLabel('2026-12-08', 'eu', T)).toBe('Yesterday · Tue 8 Dec');
    expect(dayHeaderLabel('2026-12-05', 'iso', T)).toBe('Sat · 2026-12-05');
    expect(dayHeaderLabel('2025-12-05', 'us', T)).toBe('Fri, Dec 5, 2025');
    expect(dayFullLabel('2026-12-05')).toBe('Saturday 5 December 2026');
  });
  it('UXA148-B-002 · short dates for rows without a header', () => {
    expect(shortDate('2026-12-09', 'us', T)).toBe('Today');
    expect(shortDate('2026-12-10', 'us', T)).toBe('Tomorrow');
    expect(shortDate('2026-12-06', 'us', T)).toBe('Sun');
    expect(shortDate('2026-12-12', 'eu', T)).toBe('Sat');
    expect(shortDate('2026-11-20', 'eu', T)).toBe('20 Nov');
    expect(shortDate('2026-11-20', 'us', T)).toBe('Nov 20');
    expect(shortDate('2026-11-20', 'iso', T)).toBe('2026-11-20');
    expect(shortDate('2025-11-20', 'us', T)).toBe('Nov 20, 2025');
  });
  it('UXA148-B-003 · Transactions groups by day; rows drop the date; who added it is an initial', () => {
    const t = src('pages/Transactions.tsx');
    expect(t).toContain('<DayGroup key={day.date}');
    expect(t).toContain('dateShown={false}');
    expect(src('components/transactions/TxnRow.tsx')).toContain('<InitialAvatar name={member.name} testId="txn-added-by" />');
    expect(src('pages/Recurring.tsx')).toContain('next {shortDate(s.nextDueDate, dateFormat)}');
  });
});

describe('Android UX audit (8 Dec) · adopted items', () => {
  it('UXA148-AA-001 · one stacked net-worth bar; customer copy on a local-only Households page', () => {
    expect(src('pages/NetWorth.tsx')).toContain('data-testid="networth-bar"');
    expect(src('pages/NetWorth.tsx')).not.toContain('= Net worth');
    expect(src('pages/Households.tsx')).not.toMatch(/Supabase env vars/);
  });
  it('UXA148-AA-002 · plain words instead of the data model', () => {
    expect(src('pages/Recurring.tsx')).not.toContain('never by a schedule');
    expect(src('lib/plannerRules.ts')).not.toContain('not proof that its payment');
    expect(src('lib/personalInsights.ts')).not.toContain('Rule applied to recorded');
    expect(src('pages/Reports.tsx')).not.toContain('ledger position');
    expect(src('pages/Debts.tsx')).not.toContain('Highest APR');
    expect(src('pages/Budgets.tsx')).not.toContain('keeps you green');
  });
});

describe('Icons (owner, 10 Dec) · emoji for your things, line icons for the app', () => {
  const PICT = /\p{Extended_Pictographic}/u;
  it('UXA148-IC-001 · Settings rows, the date field, warnings and status marks are line icons', () => {
    const settings = src('pages/Settings.tsx');
    expect(settings).not.toMatch(/icon="[^"]*"/);
    for (const f of ['components/ui/DateField.tsx', 'components/layout/OfflineStrip.tsx', 'components/layout/SyncConflictBanner.tsx', 'components/settings/WhatsAppLink.tsx']) {
      const code = src(f).replace(/\/\/.*$/gm, '').replace(/\/\*[\s\S]*?\*\//g, '');
      expect(code, f).not.toMatch(PICT);
    }
    expect(src('pages/Debts.tsx')).toMatch(/<Zap [^>]*size=\{14\}[^>]*\/> Highest interest rate: pay this first/);
  });
  it('UXA148-IC-002 · empty screens use a line icon in the tile', () => {
    for (const f of ['pages/Budgets.tsx', 'pages/Debts.tsx', 'pages/NetWorth.tsx', 'pages/Reports.tsx', 'pages/Splits.tsx', 'pages/Transactions.tsx', 'components/insights/EvergreenLearn.tsx']) {
      expect(src(f), f).not.toMatch(/<EmptyState icon="/);
    }
  });
});

describe('Onboarding audit P1 (#1, #3, #5)', () => {
  const ob = () => src('pages/Onboarding.tsx');
  it('UXA148-OB-001 · the welcome asks for nothing; the currency sits beside the pay amount', () => {
    const welcome = ob().slice(ob().indexOf('Step 0 — Welcome'), ob().indexOf('Step 1 — Who + name'));
    expect(welcome).not.toContain('Currency');
    expect(ob()).toContain('<select aria-label="Currency" data-testid="ob-currency"');
  });
  it('UXA148-OB-002 · the reveal answers what matters with the person’s own figures, and never invents one', () => {
    expect(ob()).toContain('data-testid="ob-concern-cards"');
    expect(ob()).toContain('const known = !billsLater && roomLeft > 0;');
    expect(ob()).toContain('.slice(0, 2)');
  });
  it('UXA148-OB-003 · setup ends on a first entry, with the dashboard still one tap away', () => {
    expect(ob()).toContain("complete('log')");
    expect(ob()).toContain("if (next === 'log') openAddTxn({ type: 'expense' });");
    expect(ob()).toContain("complete('dashboard')");
  });
});

describe('Transactions list option B (owner, 10 Dec)', async () => {
  const { daySpend, listInOut, listNet } = await import('../txnListTotals');
  const T = (o: Partial<Transaction>): Transaction => ({ id: Math.random().toString(36).slice(2), date: '2026-12-01', type: 'expense', amount: 0, category: 'food', description: 'x', currency: 'USD', ...o } as Transaction);
  it('UXA148-LB-001 · the month splits into In and Out, and In − Out is the net', () => {
    const rows = [T({ type: 'income', amount: 4800 }), T({ type: 'expense', amount: 2340 }), T({ type: 'expense', amount: 92 }), T({ type: 'transfer', amount: 500 })];
    const { inflow, outflow } = listInOut(rows, 'USD');
    expect(inflow).toBe(4800);
    expect(outflow).toBe(2432);
    expect(inflow - outflow).toBe(listNet(rows, 'USD'));
  });
  it('UXA148-LB-002 · a day counts its spends only (no income, no transfers), so the list can show it for two or more', () => {
    expect(daySpend([T({ type: 'expense', amount: 2340 }), T({ type: 'income', amount: 4800 })], 'USD')).toEqual({ spent: 2340, count: 1 });
    expect(daySpend([T({ amount: 214 }), T({ amount: 75 }), T({ type: 'transfer', amount: 9 })], 'USD')).toEqual({ spent: 289, count: 2 });
  });
  it('UXA148-LB-003 · the amount comes last (one edge), the pencil is gone, and the day never shows a net', () => {
    const row = src('components/transactions/TxnRow.tsx');
    expect(row).not.toContain('<Pencil');
    expect(row).toContain('<ChevronRight aria-hidden');
    expect(row.indexOf('testId="txn-added-by"')).toBeLessThan(row.indexOf('<Money amount={amount}'));
    expect(src('components/ui/DayGroup.tsx')).not.toContain('fmtSigned');
    expect(src('pages/Transactions.tsx')).toContain('day.spent = count >= 2 ? spent : null;');
  });
});

describe('Design system scales (owner-approved 10 Dec) — guard against drift', async () => {
  const fs = await import('node:fs');
  const path = await import('node:path');
  const SRC = resolve(__dirname, '..', '..');
  const EXEMPT = /(^|[\\/])(LandingView|Landing)\.tsx$|[\\/](prerender|__tests__)[\\/]/;
  const all: string[] = [];
  (function walk(d: string) { for (const e of fs.readdirSync(d, { withFileTypes: true })) { const p = path.join(d, e.name); if (e.isDirectory()) walk(p); else if (/\.tsx?$/.test(e.name) && !EXEMPT.test(p)) all.push(p); } })(SRC);
  const rel = (p: string) => path.relative(SRC, p).replace(/\\/g, '/');
  it('UXA148-DS-001 · every text size is one of the eight steps (no text-[13.5px] one-offs, no xs/sm/lg…)', () => {
    const bad = all.flatMap(f => (fs.readFileSync(f, 'utf8').match(/(?<![\w-])text-(\[\d*\.?\d+(px|rem|em)\]|xs|sm|base|lg|xl|2xl|3xl)(?![\w-])/g) ?? []).map(m => `${rel(f)}: ${m}`));
    expect(bad).toEqual([]);
  });
  it('UXA148-DS-002 · icons use 14 / 16 / 20 / 22 / 48 and take their stroke from CSS', () => {
    const bad: string[] = [];
    for (const f of all.filter(x => x.endsWith('.tsx'))) {
      const s = fs.readFileSync(f, 'utf8');
      const li = s.match(/import \{([^}]*)\} from 'lucide-react'/);
      const names = new Set(li ? li[1].split(',').map(x => x.trim().split(/\s+as\s+/).pop()) : []);
      for (const m of s.matchAll(/<([A-Z]\w*|[a-z]\w*\.icon)(\s[^<>]*?)?\/?>/g)) {
        if (!(names.has(m[1]) || m[1] === 'Icon' || /\.icon$/.test(m[1]))) continue;
        const size = m[2]?.match(/\bsize=\{(\d+)\}/)?.[1];
        if (size && ![14, 16, 20, 22, 48].includes(+size)) bad.push(`${rel(f)}: ${m[1]} size ${size}`);
        if (/\bstrokeWidth=/.test(m[2] ?? '')) bad.push(`${rel(f)}: ${m[1]} strokeWidth`);
      }
    }
    expect(bad).toEqual([]);
    expect(src('index.css')).toContain('svg.lucide { stroke-width: 1.8; }');
  });
});

describe('Desktop page shapes (owner-approved 10 Dec)', () => {
  it('UXA148-PS-001 · list pages put their summary in the panel (first in the DOM, so phones keep it above the list)', () => {
    for (const p of ['Budgets', 'Debts', 'Recurring', 'Splits']) expect(src(`pages/${p}.tsx`), p).toMatch(/<ListDetail asideLabel="[^"]+" aside=\{<>/);
    const shapes = src('components/layout/PageShapes.tsx');
    expect(shapes).toContain('lg:grid-cols-[minmax(0,1fr)_340px]');
    expect(shapes.indexOf('<aside')).toBeLessThan(shapes.indexOf('lg:order-1'));
  });
  it('UXA148-PS-002 · Settings and Help get a section menu beside one 720px column; Households is one column', () => {
    expect(src('pages/Settings.tsx')).toContain('<SettingsShape navLabel="Settings sections" sections={SETTINGS_SECTIONS}>');
    expect(src('pages/Help.tsx')).toContain('<SettingsShape navLabel="Help sections" sections={helpSections}>');
    expect(src('pages/Households.tsx')).toContain('<Column>');
  });
  it('UXA148-PS-003 · Pip keeps the chat to 760px and shows the month beside it only from 1200px', () => {
    expect(src('pages/Chat.tsx')).toContain('{!embedded && <ChatMonthPanel />}');
    expect(src('components/chat/ChatMonthPanel.tsx')).toContain('hidden min-[1200px]:block');
  });
});

describe('One search across every tab (owner, 10 Dec)', async () => {
  const { searchAll } = await import('../globalSearch');
  const T = (o: Partial<Transaction>): Transaction => ({ id: Math.random().toString(36).slice(2), date: '2026-12-01', type: 'expense', amount: 10, category: 'food', description: 'x', currency: 'USD', ...o } as Transaction);
  const data = {
    transactions: [T({ id: 'g1', description: 'Groceries', amount: 214, accountId: 'card' }), T({ id: 'c1', description: 'Car loan EMI', category: 'loan_emi', amount: 450, date: '2026-11-01' }),
      T({ id: 's1', type: 'income', description: 'Salary', amount: 4800, memberId: 'sam', category: 'salary' })],
    recurringSchedules: [{ id: 'r1', active: true, nextDueDate: '2026-12-20', transactionTemplate: { description: 'Car insurance', amount: 90, type: 'expense', category: 'insurance' } }],
    budgets: [{ id: 'b1', scope: 'monthly', periodYear: 2026, periodMonth: 12, periodStart: '2026-12-01', periodEnd: '2026-12-31' }],
    budgetAllocations: [{ id: 'a1', budgetId: 'b1', category: 'food', amount: 600 }],
    accounts: [{ id: 'card', kind: 'credit_card', name: 'Sapphire Card' }],
    debts: [{ id: 'd1', name: 'Car loan', currentBalance: 9000, lender: 'City Bank', type: 'car' }],
    assets: [{ id: 'x1', name: 'Family car', type: 'vehicle', value: 12000 }],
    members: [{ id: 'sam', name: 'Sam' }],
  } as unknown as Parameters<typeof searchAll>[1] extends string ? Parameters<typeof searchAll>[0] : never;
  it('UXA148-GS-001 · one query searches every tab, grouped by tab, with a count', () => {
    const groups = searchAll(data, 'car');
    expect(groups.map(g => g.key)).toEqual(['entries', 'bills', 'accounts', 'loans', 'assets', 'help']);
    // Own words first: the car-loan entry ranks above an entry that only matched through "Sapphire Card".
    expect(groups[0].hits[0].label).toBe('Car loan EMI');
    expect(groups.find(g => g.key === 'loans')!.hits[0]).toMatchObject({ label: 'Car loan', to: '/debts' });
  });
  it('UXA148-GS-002 · a person, an amount or a setting finds what belongs to it; one letter searches nothing', () => {
    expect(searchAll(data, 'sam salary')[0].hits.map(h => h.label)).toEqual(['Salary']);
    expect(searchAll(data, '600').find(g => g.key === 'budgets')!.hits[0].label).toBe('Food & Dining budget');
    expect(searchAll(data, 'date format').find(g => g.key === 'settings')!.hits[0]).toMatchObject({ label: 'Date format', to: '/settings#settings-profile' });
    expect(searchAll(data, 'c')).toEqual([]);
  });
  it('UXA148-GS-003 · the palette opens on actions and recent entries, not a list of pages; a page shows only when named', () => {
    const p = src('components/layout/CommandPalette.tsx');
    expect(p).toContain("'Recent entries'");
    expect(p).toContain(".filter(r => r.label.toLowerCase().includes(ql))");
    expect(p).toContain('searchAll(');
    expect(src('pages/Help.tsx')).toContain("useState(() => searchParams.get('q') ?? '')");
  });
});
