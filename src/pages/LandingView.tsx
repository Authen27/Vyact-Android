// Vyact — the public landing page's markup.
//
// v10.148.0 (landing rebuild, owner-approved 10 Dec) — the hero shows the product (an example household's month) and
// leads with what makes Vyact different: a household runs its money TOGETHER. Order: hero → proof → the 15-second
// video → "three apps, or one" → how it starts → four close-ups → Pip → who it's for → trust → Learn → FAQ → final
// CTA. Header and content share the app's 1320px frame, so the logo and edges don't move on the way into the app.
// No pricing, proof numbers or quotes until the owner supplies real ones.
//
// Pure: no store, no browser API, no env. Landing.tsx wraps it with auth state, and
// scripts/prerender-landing.mjs renders it to dist/landing.html at build time so crawlers,
// social scrapers and AI tools get the full page as HTML. Copy lives in content/landingCopy.ts.
//
// Illustrative content is captioned (the Help.tsx honesty convention): nothing shown to an
// anonymous visitor is real user data.
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Users, CalendarClock, Split, LineChart, ShieldCheck, BookOpen, Play, Check, X, ArrowRight, MessageSquare, Bell, Sparkles } from 'lucide-react';
import { Pip } from '../components/layout/Brand';
import VyactMark from '../components/layout/VyactMark';
import {
  HERO, HERO_BRAND, PROOF, THREE_APPS, STEPS, CLOSEUPS, PIP, AUDIENCES, TRUST, LESSONS, FAQ, SHORTS, YOUTUBE_CHANNEL, DEMO_URL,
  PROMO, promoWatchUrl, promoEmbedUrl, VARIANT_B,
} from '../content/landingCopy';

/** v10.152.0 — the landing A/B test: 'a' is the page as it was, 'b' the "where did the money go?" page. */
export type LandingVariant = 'a' | 'b';

type Icon = typeof Users;

/** Aurora 4.0 LA1 — the app's raised small card at 18px. */
const CARD = 'tile !rounded-r3';
/** The app's frame: the same 1320px edges and gutters as Layout and TopBar. */
const FRAME = 'max-w-[1320px] mx-auto px-4 lg:px-7';
const H2 = 'display-italic text-headline md:text-[1.875rem] text-ink';

function IconBadge({ icon: I }: { icon: Icon }) {
  return (
    <span className="inline-flex items-center justify-center w-10 h-10 rounded-lg flex-shrink-0" aria-hidden
      style={{ background: 'color-mix(in srgb, hsl(var(--coral)) 14%, transparent)' }}>
      <I size={20} className="text-coral" />
    </span>
  );
}

const CLOSEUP_ICONS: Icon[] = [Users, CalendarClock, Split, LineChart];

export interface LandingViewProps {
  /** Cloud build (auth exists). Local-only builds go straight into the app. */
  cloudMode: boolean;
  signedIn: boolean;
  /** Analytics hook for CTA clicks (placement); a no-op when pre-rendered. */
  onCta?: (placement: string) => void;
  /** v10.108.0 — the promo player is showing (the visitor tapped the poster). Never true when pre-rendered. */
  promoPlaying?: boolean;
  /** Tapping the poster. Without it (pre-rendered) the poster is a plain link to the video on YouTube,
   *  and the boot script in landing.html handles a tap made before the app is up. */
  onPlayPromo?: () => void;
  /** v10.152.0 — which page of the landing A/B test (middleware.js picks it; default 'a'). */
  variant?: LandingVariant;
}

// ── Shared by both variants ──────────────────────────────────────────────────────────────────────────────────────────

function TrustSection() {
  return (
    <section className="pb-16" aria-labelledby="trust">
      <div className={`${CARD} p-6 md:p-8 grid md:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)] gap-6 items-start`}>
        <div className="flex items-start gap-3.5">
          <IconBadge icon={ShieldCheck} />
          <h2 id="trust" className={H2}>{TRUST.title}</h2>
        </div>
        <ul className="grid sm:grid-cols-2 gap-x-6 gap-y-2.5">
          {TRUST.points.map(p => (
            <li key={p} className="flex items-start gap-2 text-body text-ink-mid"><Check size={16} aria-hidden className="text-sage mt-0.5 flex-shrink-0" /> {p}</li>
          ))}
        </ul>
      </div>
    </section>
  );
}

/** FAQ — mirrored exactly by the FAQPage JSON-LD in dist/landing.html. */
function FaqSection() {
  return (
    <section className="pb-16" aria-labelledby="faq">
      <h2 id="faq" className={`${H2} mb-6`}>Questions, answered.</h2>
      <div className="grid lg:grid-cols-2 gap-2.5 items-start">
        {FAQ.map(([q, a]) => (
          <details key={q} className={`${CARD} px-5 py-4 group`}>
            <summary className="text-[0.95rem] font-semibold text-ink cursor-pointer">{q}</summary>
            <p className="text-body leading-6 text-ink-mid mt-2">{a}</p>
          </details>
        ))}
      </div>
    </section>
  );
}

/** v10.57.0 (B18) — three one-minute Shorts. Plain links + lazy thumbnails: no player loads. */
function ShortsStrip({ cta }: { cta: (placement: string) => () => void }) {
  return (
    <div className="flex gap-3 overflow-x-auto snap-x snap-mandatory scroll-px-5 -mx-5 px-5 pb-1 mb-4 sm:scroll-px-0 sm:grid sm:grid-cols-3 lg:grid-cols-[repeat(3,minmax(0,260px))] sm:overflow-visible sm:mx-0 sm:px-0 sm:pb-0 [&::-webkit-scrollbar]:hidden"
      style={{ scrollbarWidth: 'none' }} data-testid="landing-shorts">
      {SHORTS.map(s => (
        <div key={s.id} className="w-[150px] flex-shrink-0 snap-start sm:w-auto min-w-0">
          <a href={`https://www.youtube.com/shorts/${s.id}`} target="_blank" rel="noopener" data-cta={`short_${s.slug.slice(3, 6)}`} onClick={cta(`short_${s.slug.slice(3, 6)}`)}
            className="relative block rounded-xl overflow-hidden border border-line bg-black" style={{ aspectRatio: '9 / 16' }}
            aria-label={`Watch on YouTube: ${s.title}`}>
            {/* v10.148.0 — the Short's own vertical frame (406×720). hqdefault is a 480×360 landscape frame with the
                Short ~200px wide in the middle: cropped to this 9:16 tile it was stretched ~1.5× and looked blurry. */}
            <img src={`https://i.ytimg.com/vi/${s.id}/oardefault.jpg`} alt="" loading="lazy" width={406} height={720}
              className="absolute inset-0 w-full h-full object-cover opacity-85" />
            <span className="absolute inset-x-0 bottom-0 p-2.5 text-small font-semibold text-white leading-snug"
              style={{ background: 'linear-gradient(transparent, rgba(0,0,0,.8))' }}>▶ {s.title}</span>
          </a>
          <a href={`/learn/${s.slug}`} className="block mt-1.5 text-small font-medium text-coral hover:underline min-h-[44px] sm:min-h-0">Read the lesson →</a>
        </div>
      ))}
    </div>
  );
}

// ── Variant B (v10.152.0) ────────────────────────────────────────────────────────────────────────────────────────────

/** The hero's living loop: a bank text becomes an entry, a partner sees it, Pip answers. Four frames lit in turn by CSS
 *  (`.landing-loop` in index.css); with reduced motion every frame shows at once, as a static strip. */
function LivingLoop() {
  const L = VARIANT_B.loop;
  const frame = 'landing-loop-frame rounded-r3 px-3.5 py-2.5';
  return (
    <figure className="mx-auto w-full max-w-[360px]" aria-label="An example household: a bank text becomes an entry, a partner sees it, Pip answers">
      <div className="rounded-[30px] p-3" style={{ background: 'var(--sunken)', boxShadow: 'var(--neu)', border: '1px solid var(--line)' }}>
        <div className="landing-loop rounded-[22px] p-3 space-y-2" style={{ background: 'var(--canvas)' }} data-testid="landing-loop">
          <div className={frame} style={{ background: 'var(--sunken)' }}>
            <div className="flex items-center gap-1.5 text-caption text-ink-dim"><MessageSquare size={13} aria-hidden /> {L.sms.label}</div>
            <div className="text-small text-ink mt-0.5">{L.sms.body}</div>
          </div>
          <div className={`${frame} ${CARD} flex items-center gap-2`}>
            <span className="flex-1 min-w-0">
              <span className="block text-small font-semibold text-ink">{L.entry.name}</span>
              <span className="block text-caption text-ink-dim">{L.entry.meta}</span>
            </span>
            <span className="num text-small font-medium text-ink">{L.entry.amount}</span>
            <span className="text-small font-semibold text-coral">{L.entry.action}</span>
          </div>
          <div className={`${frame} ${CARD} flex items-center gap-2 text-small text-ink`}>
            <Users size={15} aria-hidden className="text-sage flex-shrink-0" /> {L.shared}
          </div>
          <div className={`${frame} ${CARD} text-small text-ink`}>
            <span className="inline-flex items-center gap-1 font-semibold text-coral mr-1"><Pip size={16} /> Pip</span>{L.pip}
          </div>
        </div>
      </div>
      <figcaption className="text-meta text-ink-dim text-center mt-2">{L.caption}</figcaption>
    </figure>
  );
}

/** "Ask Pip" sample: tap a question, see a pre-written answer from the example household (captioned as such). */
function AskPipSample() {
  const [at, setAt] = useState(0);
  const { qa, caption } = VARIANT_B.askPip;
  return (
    <div data-testid="landing-ask-pip">
      <div className="flex flex-wrap gap-2 mb-3" role="group" aria-label="Example questions for Pip">
        {qa.map((x, i) => (
          <button key={x.q} type="button" onClick={() => setAt(i)} aria-pressed={at === i}
            className={`min-h-[40px] px-3.5 rounded-full text-small font-medium border ${at === i ? 'border-coral text-coral' : 'border-line text-ink'}`}
            style={{ background: 'var(--canvas)' }}>
            {x.q}
          </button>
        ))}
      </div>
      <p className="rounded-r3 px-4 py-3 text-body text-ink" style={{ background: 'var(--sunken)' }} aria-live="polite">
        <span className="inline-flex items-center gap-1 font-semibold text-coral mr-1"><Pip size={16} /> Pip</span>{qa[at].a}
      </p>
      <p className="text-meta text-ink-dim mt-2">{caption}</p>
    </div>
  );
}

interface MainProps {
  primary: (ref: string) => string;
  primaryLabel: string;
  cta: (placement: string) => () => void;
  demoOffered: boolean;
}

function MainB({ primary, primaryLabel, cta, demoOffered }: MainProps) {
  const H = VARIANT_B.hero;
  const JOB_ICONS: Icon[] = [MessageSquare, Bell, Sparkles];
  return (
    <main className={FRAME}>
      <section className="pt-12 pb-12 md:pt-16 md:pb-14 grid md:grid-cols-[minmax(0,1fr)_minmax(0,400px)] gap-10 md:gap-14 items-center">
        <div className="max-w-xl">
          <h1 className="display-italic text-[2.5rem] md:text-[3.25rem] text-ink mb-5 leading-[1.06]"><span className="block not-italic font-sans text-small font-semibold tracking-wide text-ink-mid mb-3">{HERO_BRAND}</span>{H.title}</h1>
          <p className="text-lead leading-7 text-ink mb-8">{H.lede}</p>
          <div className="flex flex-wrap items-center gap-3">
            <Link to={primary('landing_hero_b')} onClick={cta('hero')} data-cta="hero" className="btn-primary inline-flex items-center gap-2 px-6 py-3.5 text-lead font-semibold rounded-full">
              {primaryLabel} <ArrowRight size={16} aria-hidden />
            </Link>
            {demoOffered && (
              <a href={DEMO_URL} onClick={cta('demo')} data-cta="demo"
                className="inline-flex items-center px-6 py-3.5 text-lead font-semibold rounded-full border border-coral text-coral hover:bg-[color-mix(in_srgb,hsl(var(--coral))_10%,transparent)]">
                {H.demo}
              </a>
            )}
          </div>
          <p className="text-small text-ink-mid mt-3">{H.fine}</p>
        </div>
        <LivingLoop />
      </section>

      <section aria-label="At a glance" className="pb-14">
        <ul className="flex flex-wrap gap-x-8 gap-y-2 text-body text-ink-mid">
          {PROOF.map(p => <li key={p} className="inline-flex items-center gap-2"><Check size={16} aria-hidden className="text-sage" /> {p}</li>)}
        </ul>
      </section>

      <section className="pb-16" aria-labelledby="jobs" data-testid="landing-jobs">
        <h2 id="jobs" className={`${H2} mb-6`}>{VARIANT_B.jobsTitle}</h2>
        <div className="space-y-4">
          {VARIANT_B.jobs.map((j, i) => (
            <div key={j.title} className={`${CARD} p-6 md:p-8 grid md:grid-cols-2 gap-6 items-center`}>
              <div className={i % 2 === 1 ? 'md:order-2' : ''}>
                <div className="flex items-center gap-3 mb-2"><IconBadge icon={JOB_ICONS[i]} /><h3 className="text-title font-semibold text-ink">{j.title}</h3></div>
                {'tag' in j && j.tag && <span className="inline-block mb-2 rounded-full px-2.5 py-0.5 text-caption font-medium text-ink-mid" style={{ background: 'var(--sunken)' }} data-testid="landing-job-tag">{j.tag}</span>}
                <p className="text-body leading-7 text-ink-mid">{j.body}</p>
              </div>
              {j.moment ? (
                <div className="rounded-r3 p-4 space-y-1.5" style={{ background: 'var(--sunken)' }}>
                  <div className="text-caption text-ink-dim">{j.moment.label}</div>
                  {j.moment.lines.map(l => <div key={l} className="text-small text-ink">{l}</div>)}
                </div>
              ) : <AskPipSample />}
            </div>
          ))}
        </div>
      </section>

      <section className="pb-16" aria-labelledby="together">
        <div className="rounded-r4 p-6 md:p-8" style={{ background: 'color-mix(in srgb, hsl(var(--coral)) 10%, var(--canvas))', boxShadow: 'var(--neu-sm)' }}>
          <h2 id="together" className={`${H2} mb-4`}>{VARIANT_B.together.title}</h2>
          <ul className="grid md:grid-cols-3 gap-4">
            {VARIANT_B.together.points.map(p => (
              <li key={p} className="flex items-start gap-2 text-body text-ink"><Check size={16} aria-hidden className="text-sage mt-1 flex-shrink-0" /> {p}</li>
            ))}
          </ul>
        </div>
      </section>

      <section className="pb-16" aria-labelledby="learn">
        <div className="flex items-end justify-between gap-4 flex-wrap mb-6">
          <div>
            <h2 id="learn" className={`${H2} mb-2`}>{VARIANT_B.learn.title}</h2>
            <p className="text-body leading-6 text-ink-mid">{VARIANT_B.learn.body}</p>
          </div>
          <a href="/learn" className="text-body font-semibold text-coral hover:underline">Browse the library →</a>
        </div>
        <ShortsStrip cta={cta} />
      </section>

      <TrustSection />
      <FaqSection />

      <section className="pb-16 text-center">
        <h2 className={`${H2} mb-5`}>{VARIANT_B.final}</h2>
        <div className="flex flex-wrap justify-center gap-3">
          <Link to={primary('landing_footer_b')} onClick={cta('footer')} data-cta="footer" className="btn-primary inline-flex items-center gap-2 px-6 py-3.5 text-lead font-semibold rounded-full">
            {primaryLabel} <ArrowRight size={16} aria-hidden />
          </Link>
          {demoOffered && (
            <a href={DEMO_URL} onClick={cta('demo_footer')} data-cta="demo_footer"
              className="inline-flex items-center px-6 py-3.5 text-lead font-semibold rounded-full border border-coral text-coral">{H.demo}</a>
          )}
        </div>
      </section>
    </main>
  );
}

/** v10.108.0 — the promo: a poster in a 16:9 box (no layout shift), and the player only after a tap.
 *  The poster is a brand card drawn in CSS (no image, nothing fetched): see PROMO in landingCopy.ts. */
function PromoVideo({ playing, onPlay }: { playing: boolean; onPlay?: () => void }) {
  return (
    <div className="relative rounded-r4 overflow-hidden border border-line" style={{ aspectRatio: '16 / 9', background: 'var(--sunken)' }}>
      {playing ? (
        <iframe
          src={promoEmbedUrl(PROMO.id)} title={PROMO.name}
          allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowFullScreen
          className="absolute inset-0 w-full h-full border-0 bg-black"
        />
      ) : (
        <a
          href={promoWatchUrl(PROMO.id)} target="_blank" rel="noopener" data-promo={PROMO.id}
          onClick={onPlay ? e => { e.preventDefault(); onPlay(); } : undefined}
          className="group absolute inset-0 block" aria-label={`Play the video: ${PROMO.name}`}
        >
          <span aria-hidden className="absolute inset-0 transition-opacity opacity-80 group-hover:opacity-100"
            style={{ background: 'radial-gradient(90% 120% at 80% 0%, color-mix(in srgb, hsl(var(--coral)) 30%, transparent), transparent 65%)' }} />
          <span aria-hidden className="absolute left-4 top-4 sm:left-6 sm:top-6 flex items-center gap-2">
            <VyactMark size={30} className="text-ink" />
            <span>
              <span className="block display-italic text-title text-ink leading-none">Vyact</span>
              <span className="block text-caption font-medium text-coral">Family budget app</span>
            </span>
          </span>
          <span aria-hidden className="absolute inset-0 flex items-center justify-center">
            <span className="promo-play inline-flex items-center justify-center w-16 h-16 sm:w-20 sm:h-20 rounded-full shadow-lg transition-transform group-hover:scale-105"
              style={{ background: 'hsl(var(--coral))', color: 'var(--accent-ink)' }}>
              <Play size={22} fill="currentColor" className="ml-1" />
            </span>
          </span>
          <span aria-hidden className="absolute left-4 bottom-4 sm:left-6 sm:bottom-5 text-lead font-semibold text-ink">
            {PROMO.name}
          </span>
          <span aria-hidden className="absolute right-4 bottom-4 sm:right-6 sm:bottom-5 rounded-full px-2.5 py-1 text-meta font-semibold text-ink"
            style={{ background: 'color-mix(in srgb, var(--canvas) 70%, transparent)' }}>0:15</span>
        </a>
      )}
    </div>
  );
}

/** The hero picture: the app's own month view, drawn with the app's tokens, filled with an example household
 *  (captioned as such). It is the same "your month" the onboarding builds from the visitor's own answers. */
function HeroPhone() {
  const row = (name: string, meta: string, who: string, amount: string, tone: 'out' | 'in') => (
    <div className="flex items-center gap-2.5 px-3 py-2 border-b border-line last:border-b-0">
      <span className="flex-1 min-w-0">
        <span className="block text-small font-semibold text-ink truncate">{name}</span>
        <span className="block text-caption text-ink-dim truncate">{meta}</span>
      </span>
      <span className="w-[18px] h-[18px] rounded-full flex items-center justify-center text-caption font-semibold flex-shrink-0"
        style={{ background: 'color-mix(in srgb, hsl(var(--denim)) 22%, transparent)', color: 'var(--info-text)' }}>{who}</span>
      <span className={`num text-small font-medium ${tone === 'in' ? 'text-sage' : 'text-terra'}`}>{amount}</span>
    </div>
  );
  return (
    <figure className="mx-auto w-full max-w-[320px]" aria-label="An example household's month in Vyact">
      <div className="rounded-[34px] p-3" style={{ background: 'var(--sunken)', boxShadow: 'var(--neu)', border: '1px solid var(--line)' }}>
        <div className="rounded-[26px] overflow-hidden p-3.5 space-y-3" style={{ background: 'var(--canvas)' }}>
          <div className="flex items-center gap-2">
            <Pip size={24} />
            <span className="text-small font-semibold text-ink">Here’s your month</span>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div className={`${CARD} p-3`}>
              <div className="text-caption text-ink-dim">Left this month</div>
              <div className="num text-title font-semibold text-sage">$3,180</div>
            </div>
            <div className={`${CARD} p-3`}>
              <div className="text-caption text-ink-dim">Fixed bills</div>
              <div className="num text-title font-semibold" style={{ color: 'var(--warn-text)' }}>$2,020</div>
            </div>
          </div>
          <div className={`${CARD} p-3`}>
            <div className="text-small font-semibold text-ink">Put $640 aside on payday</div>
            <div className="text-caption text-ink-dim">A fifth of what’s left after bills.</div>
          </div>
          <div className="rounded-r3 overflow-hidden" style={{ boxShadow: 'var(--neu-sm)' }}>
            <div className="px-3 py-1.5 text-caption font-semibold text-ink-mid" style={{ background: 'var(--sunken)' }}>Today · Wed, Dec 9</div>
            {row('Groceries', 'Food & Dining', 'S', '−$214', 'out')}
            {row('Electricity', 'Utilities', 'A', '−$92', 'out')}
            {row('Sam’s salary', 'Salary', 'S', '+$4,800', 'in')}
          </div>
        </div>
      </div>
      <figcaption className="text-meta text-ink-dim text-center mt-2">{HERO.phoneCaption}</figcaption>
    </figure>
  );
}

export default function LandingView({ cloudMode, signedIn, onCta, promoPlaying = false, onPlayPromo, variant = 'a' }: LandingViewProps) {
  const toApp = !cloudMode || signedIn;
  const primary = (ref: string) => (toApp ? '/dashboard' : `/auth/sign-up?ref=${ref}`);
  const primaryLabel = !cloudMode ? 'Open Vyact' : signedIn ? 'Go to Dashboard' : 'Start free';
  const cta = (placement: string) => () => onCta?.(placement);
  const demoOffered = cloudMode && !signedIn;

  return (
    <div className="min-h-[100dvh]" style={{ background: 'var(--canvas)' }} data-variant={variant}>
      <header className="border-b border-line">
        <div className={`${FRAME} py-3.5 flex items-center justify-between`}>
          <Link to="/" className="flex items-center gap-2" aria-label="Vyact home">
            <VyactMark size={30} className="text-ink" />
            <div>
              <div className="display-italic text-title text-ink leading-none">Vyact</div>
              <div className="text-caption font-medium text-coral">Family budget app</div>
            </div>
          </Link>
          <nav className="flex items-center gap-3 sm:gap-5" aria-label="Main">
            <a href="/learn" className="hidden sm:inline text-body font-medium text-ink-mid hover:text-ink">Learn</a>
            {cloudMode && !signedIn && (
              <Link to="/auth/sign-in" className="text-body font-medium text-ink-mid hover:text-ink">Sign in</Link>
            )}
            <Link to={primary('landing_nav')} onClick={cta('nav')} data-cta="nav" className="btn-primary px-5 py-2.5 text-body font-semibold rounded-full">
              {primaryLabel}
            </Link>
          </nav>
        </div>
      </header>

      {variant === 'b' ? <MainB primary={primary} primaryLabel={primaryLabel} cta={cta} demoOffered={demoOffered} /> : (
      <main className={FRAME}>
        {/* Hero — the promise on the left, the product on the right (below the buttons on phones). */}
        <section className="pt-12 pb-12 md:pt-16 md:pb-16 grid md:grid-cols-[minmax(0,1fr)_minmax(0,400px)] gap-10 md:gap-14 items-center">
          <div className="max-w-xl">
            <h1 className="display-italic text-[2.5rem] md:text-[3rem] text-ink mb-5 leading-[1.06]"><span className="block not-italic font-sans text-small font-semibold tracking-wide text-ink-mid mb-3">{HERO_BRAND}</span>{HERO.title}</h1>
            <p className="text-lead leading-7 text-ink-mid mb-8">{HERO.lede}</p>
            <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
              <Link to={primary('landing_hero')} onClick={cta('hero')} data-cta="hero" className="btn-primary inline-flex items-center gap-2 px-6 py-3.5 text-lead font-semibold rounded-full">
                {primaryLabel} <ArrowRight size={16} aria-hidden />
              </Link>
              {/* v10.57.0 (B20) — a look inside before signing up. Production only: a local build is the app already. */}
              {demoOffered && (
                <a href={DEMO_URL} onClick={cta('demo')} data-cta="demo" className="py-2 text-lead font-semibold text-coral hover:underline">
                  Try a sample household
                </a>
              )}
            </div>
            <p className="text-small text-ink-dim mt-3">{HERO.fine}</p>
          </div>
          <HeroPhone />
        </section>

        {/* Proof — true, checkable facts only. */}
        <section aria-label="At a glance" className="pb-12">
          <ul className="flex flex-wrap gap-x-8 gap-y-2 text-body text-ink-mid">
            {PROOF.map(p => <li key={p} className="inline-flex items-center gap-2"><Check size={16} aria-hidden className="text-sage" /> {p}</li>)}
          </ul>
        </section>

        {/* v10.108.0 — the 15-second promo. Below the fold on phones, so the H1 stays the page's largest paint. */}
        <section className="pb-16 max-w-3xl" aria-labelledby="promo" data-testid="landing-promo">
          <h2 id="promo" className={`${H2} mb-2`}>{PROMO.heading}</h2>
          <p className="text-body leading-6 text-ink-mid mb-5">{PROMO.caption}</p>
          <PromoVideo playing={promoPlaying} onPlay={onPlayPromo} />
        </section>

        {/* Three apps, or one — the differentiator. */}
        <section className="pb-16" aria-labelledby="three-apps" data-testid="landing-three-apps">
          <h2 id="three-apps" className={`${H2} mb-6`}>{THREE_APPS.title}</h2>
          <div className="grid md:grid-cols-[repeat(3,minmax(0,1fr))_auto_minmax(0,1.2fr)] gap-3 items-stretch">
            {THREE_APPS.items.map(t => (
              <div key={t} className={`${CARD} p-4 flex items-start gap-2.5 opacity-80`}>
                <X size={16} aria-hidden className="text-ink-dim mt-0.5 flex-shrink-0" />
                <span className="text-body text-ink-mid">{t}</span>
              </div>
            ))}
            <span aria-hidden className="hidden md:flex items-center text-ink-dim"><ArrowRight size={20} /></span>
            <div className="rounded-r3 p-4 flex items-start gap-2.5" style={{ background: 'color-mix(in srgb, hsl(var(--coral)) 14%, var(--canvas))', boxShadow: 'var(--neu-sm)' }}>
              <Pip size={22} />
              <span className="text-body font-semibold text-ink">{THREE_APPS.answer}</span>
            </div>
          </div>
        </section>

        {/* How it starts */}
        <section className="pb-16" aria-labelledby="how">
          <h2 id="how" className={`${H2} mb-6`}>Set up in about two minutes.</h2>
          <ol className="grid md:grid-cols-3 gap-4">
            {STEPS.map(([title, body], i) => (
              <li key={title} className={`${CARD} p-5`}>
                <span className="num inline-flex items-center justify-center w-8 h-8 rounded-full text-body font-semibold mb-3"
                  style={{ background: 'hsl(var(--coral))', color: 'var(--accent-ink)' }}>{i + 1}</span>
                <h3 className="text-lead font-semibold text-ink mb-1">{title}</h3>
                <p className="text-body leading-6 text-ink-mid">{body}</p>
              </li>
            ))}
          </ol>
        </section>

        {/* Close-ups — what a household gets that a one-person budget app doesn't. */}
        <section className="pb-16" aria-labelledby="features">
          <h2 id="features" className={`${H2} mb-6`}>Built for more than one person.</h2>
          <div className="grid sm:grid-cols-2 gap-4">
            {CLOSEUPS.map(([title, body], i) => (
              <div key={title} className={`${CARD} p-5 flex gap-3.5 items-start`}>
                <IconBadge icon={CLOSEUP_ICONS[i]} />
                <div className="pt-0.5">
                  <h3 className="text-lead font-semibold text-ink mb-1">{title}</h3>
                  <p className="text-body leading-6 text-ink-mid">{body}</p>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Pip spotlight (the v10.33 coral band) — example questions are illustrative */}
        <section className="pb-16">
          <div
            className="rounded-2xl p-8 md:p-10 flex flex-col md:flex-row items-center gap-6 md:gap-10 overflow-hidden relative"
            style={{ background: 'hsl(var(--coral))' }}
          >
            <span
              aria-hidden
              className="absolute -right-2 -bottom-4 font-display font-bold text-[7rem] md:text-[9rem] leading-none select-none"
              style={{ color: 'color-mix(in srgb, var(--accent-ink) 12%, transparent)' }}
            >
              ?
            </span>
            <div className="relative max-w-lg" style={{ color: 'var(--accent-ink)' }} data-testid="landing-pip-band">
              <h2 className="display-italic text-headline md:text-[1.875rem] mb-3" style={{ color: 'var(--accent-ink)' }}>{PIP.title}</h2>
              <p className="text-body leading-6">{PIP.body}</p>
              <p className="text-meta font-medium mt-4" style={{ color: 'color-mix(in srgb, var(--accent-ink) 78%, transparent)' }}>
                {PIP.caption}
              </p>
            </div>
            <ul className="relative space-y-2 w-full md:w-auto md:min-w-[16rem]">
              {PIP.examples.map(q => (
                <li key={q} className="rounded-r2 px-4 py-2.5 text-body font-medium"
                  style={{ background: 'color-mix(in srgb, white 30%, transparent)', color: 'var(--accent-ink)' }}>“{q}”</li>
              ))}
            </ul>
          </div>
        </section>

        {/* Who it's for — plain <a>: /for/* and /learn/* are server-rendered pages, not app routes. */}
        <section className="pb-16" aria-labelledby="who">
          <h2 id="who" className={`${H2} mb-6`}>Made for the way households actually run.</h2>
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {AUDIENCES.map(a => (
              <a key={a.title} href={a.href} className={`${CARD} p-5 block group`}>
                <h3 className="text-lead font-semibold text-ink mb-1.5">{a.title}</h3>
                <p className="text-body leading-6 text-ink-mid mb-3">{a.body}</p>
                <span className="text-body font-semibold text-coral group-hover:underline">{a.link} →</span>
              </a>
            ))}
          </div>
        </section>

        {/* Trust */}
        <TrustSection />

        {/* Learn — plain <a>: /learn is a server-rendered page, not an app route */}
        <section className="pb-16" aria-labelledby="learn">
          <div className="flex items-end justify-between gap-4 flex-wrap mb-6">
            <div>
              <h2 id="learn" className={`${H2} mb-2`}>Learn money in 60 seconds.</h2>
              <p className="text-body leading-6 text-ink-mid">Short, plain-English lessons and one-minute videos. Free, no sign-up to read.</p>
            </div>
            <a href="/learn" className="text-body font-semibold text-coral hover:underline">Browse the library →</a>
          </div>
          <ShortsStrip cta={cta} />
          <p className="text-body text-ink-mid mb-6">
            New one-minute lessons on <a href={YOUTUBE_CHANNEL} target="_blank" rel="noopener" className="font-semibold text-coral hover:underline">YouTube · @askvyact</a>
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {LESSONS.map(l => (
              <a key={l.slug} href={`/learn/${l.slug}`} className={`${CARD} p-4`}>
                <div className="flex items-center gap-1.5 text-meta font-semibold text-coral mb-1.5">
                  <BookOpen size={14} aria-hidden /> {l.topic}
                </div>
                <div className="text-body font-semibold text-ink leading-snug">{l.title}</div>
              </a>
            ))}
          </div>
        </section>

        {/* FAQ — v10.148.0: the full frame width like every other section, two columns from 1024px. */}
        <FaqSection />

        {/* Final CTA */}
        <section className="pb-16 text-center">
          <h2 className={`${H2} mb-5`}>Your household, in one place.</h2>
          <Link to={primary('landing_footer')} onClick={cta('footer')} data-cta="footer" className="btn-primary inline-flex items-center gap-2 px-6 py-3.5 text-lead font-semibold rounded-full">
            {primaryLabel} <ArrowRight size={16} aria-hidden />
          </Link>
          {demoOffered && (
            <p className="mt-3 text-body text-ink-mid">
              or <a href={DEMO_URL} onClick={cta('demo_footer')} data-cta="demo_footer" className="font-semibold text-coral hover:underline">try a sample household first</a>
            </p>
          )}
        </section>
      </main>
      )}

      <footer className="border-t border-line">
        <div className={`${FRAME} py-8 flex flex-wrap justify-between gap-6`}>
          <div>
            <div className="flex items-center gap-2 mb-1.5">
              <VyactMark size={22} className="text-ink" />
              <div>
                <div className="display-italic text-lead text-ink leading-none">Vyact</div>
                <div className="text-caption font-medium text-coral">Family budget app</div>
              </div>
            </div>
            <p className="text-small text-ink-dim">Run your home’s money together.</p>
          </div>
          <div className="text-right">
            <Link to={primary('landing_footer_link')} onClick={cta('footer_link')} data-cta="footer_link" className="text-body font-medium text-coral hover:underline">{primaryLabel} →</Link>
            <p className="text-small text-ink-dim mt-1">Budgets, bills, splits and net worth — shared with the people you share money with.</p>
            <div className="flex flex-wrap gap-x-4 gap-y-2 justify-end mt-3 text-meta text-ink-dim">
              {/* v10.148.0 (layout audit item 2) — the same links as the server pages' footer (api/_page.js). */}
              <a href="/about" className="hover:text-ink">About</a>
              <a href="/learn" className="hover:text-ink">Learn</a>
              <a href="/for/couples" className="hover:text-ink">For couples</a>
              <a href="/for/families" className="hover:text-ink">For families</a>
              <a href="/for/splitwise-users" className="hover:text-ink">From Splitwise</a>
              <a href="/for/money-owed" className="hover:text-ink">Money owed</a>
              <a href="/private" className="hover:text-ink">Private by design</a>
              <Link to="/privacy" className="hover:text-ink">Privacy</Link>
              <Link to="/terms" className="hover:text-ink">Terms</Link>
              <Link to="/cookies" className="hover:text-ink">Cookies</Link>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}
