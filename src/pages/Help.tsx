import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ArrowRight, Banknote, CalendarClock, ChevronDown, ExternalLink, Search, X } from 'lucide-react';
import Button from '../components/ui/Button';
import { Panel } from '../components/ui/Card';
import { Field, Input, Textarea } from '../components/ui/Input';
import { HELP_TOPICS, searchHelpTopics, type HelpTopic } from '../lib/helpContent';
import HelpTopicBody from '../components/help/HelpTopicBody';
import PageHead from '../components/ui/PageHead';
import { useStore } from '../store';
import { SettingsShape, type SectionLink } from '../components/layout/PageShapes';

const SUPPORT_EMAIL = 'support@vyact.app';
const GROUPS: HelpTopic['group'][] = ['Start here', 'Everyday money', 'Planning', 'Access and support'];

export default function Help() {
  const hasAccounts = useStore(st => st.accounts.some(a => !a.isArchived));
  const hasSchedules = useStore(st => st.recurringSchedules.some(r => r.active));
  // v10.148.0 — the global search's "Help" results open this page with the same words already searched.
  const [searchParams] = useSearchParams();
  const [query, setQuery] = useState(() => searchParams.get('q') ?? '');
  const [ticketSubject, setTicketSubject] = useState('');
  const [ticketMessage, setTicketMessage] = useState('');
  const [emailAttempted, setEmailAttempted] = useState(false);
  const filtered = searchHelpTopics(query);
  const searching = query.trim().length > 0;
  const helpSections: SectionLink[] = [
    { id: 'help-start', label: 'Your next step' },
    ...GROUPS.map(group => ({ id: `help-${group.toLowerCase().replace(/ /g, '-')}`, label: group })),
    { id: 'contact', label: 'Contact support' },
  ];

  function sendEmail(event: React.FormEvent) {
    event.preventDefault();
    const subject = encodeURIComponent(ticketSubject.trim() || 'Vyact support request');
    const body = encodeURIComponent(`${ticketMessage.trim()}\n\nVyact Consumer v${__APP_VERSION__}`);
    window.location.href = `mailto:${SUPPORT_EMAIL}?subject=${subject}&body=${body}`;
    setEmailAttempted(true);
  }

  // v10.59.0 (owner) — the same type and layout as Households, the app's default page style:
  // display-italic title with no caption, display-italic section headings, content in Panels.
  return (
    <div className="ui-pilot">
      <PageHead title="Help & Guide" />
      {/* v10.148.0 (desktop templates) — a section menu beside one 720px column from 1024px up; phones keep the column. */}
      <SettingsShape navLabel="Help sections" sections={helpSections}>

      {/* v10.149.0 (owner critique #3) — search is one field at the top, as in any help centre: it was a 267px card
          (heading, field, an idle "23 answers" count and a row of links) below "Your next step". The topic links
          stay on phones as one scrolling row; the section menu beside the column does that job from 1024px. */}
      <div role="search" className="mb-6">
        <div className="relative">
          <Search size={16} aria-hidden className="absolute left-3 top-1/2 -translate-y-1/2 text-ink-dim pointer-events-none" />
          <Input type="search" value={query} placeholder="Search Help: cash, split, sync…" aria-label="Search Help & Guide"
            onChange={event => setQuery(event.target.value)} autoComplete="off" className="!pl-9" />
        </div>
        <div className="flex items-center justify-between gap-3 mt-1.5">
          <p role="status" className="text-meta text-ink-dim">
            {searching ? `${filtered.length} matching ${filtered.length === 1 ? 'answer' : 'answers'}` : ''}
          </p>
          {searching && <Button variant="ghost" onClick={() => setQuery('')}><X size={14} aria-hidden /> Clear search</Button>}
        </div>
        {!searching && <nav aria-label="Help topics" className="lg:hidden flex gap-2 overflow-x-auto -mx-1 px-1 [&::-webkit-scrollbar]:hidden" style={{ scrollbarWidth: 'none' }}>
          {GROUPS.map(group => <a key={group} href={`#help-${group.toLowerCase().replace(/ /g, '-')}`}
            className="flex-shrink-0 inline-flex items-center min-h-[36px] px-3.5 rounded-full text-small font-medium text-ink-mid"
            style={{ background: 'var(--canvas)', boxShadow: 'var(--neu-sm)' }}>{group}</a>)}
        </nav>}
      </div>

      <h2 id="help-start" className="display-italic text-headline text-ink mb-3 scroll-mt-36">Your next step</h2>
      <Panel className="mb-6">
        <div className="grid sm:grid-cols-3">
          {[
            // v10.147.0 (UX audit F): the next step follows what is set up — no "Set up an account" when accounts exist.
            hasAccounts
              ? { to: '/accounts', label: 'Check your balances', detail: 'Match each account to its statement.', icon: Banknote }
              : { to: '/accounts', label: 'Set up an account', detail: 'Start with the money you use.', icon: Banknote },
            { to: '/transactions', label: 'Record an entry', detail: 'An expense, income or money move.', icon: ArrowRight },
            hasSchedules
              ? { to: '/recurring', label: 'Review your bills', detail: 'See what is due next.', icon: CalendarClock }
              : { to: '/recurring', label: 'Plan a repeating bill', detail: 'Keep its next date in view.', icon: CalendarClock },
          ].map(({ to, label, detail, icon: Icon }) => (
            <Link key={to} to={to} className="flex items-start gap-3 p-4 min-h-[44px] text-ink hover:text-coral border-b sm:border-b-0 sm:border-r last:border-0 border-line">
              <Icon size={20} aria-hidden className="shrink-0 mt-0.5 text-coral" />
              <span className="min-w-0"><span className="block font-semibold">{label}</span><span className="block text-small text-ink-mid mt-0.5">{detail}</span></span>
            </Link>
          ))}
        </div>
      </Panel>

      {filtered.length === 0 && (
        <Panel className="mb-6">
          <section className="p-5" aria-label="No matching answers">
            <h2 className="font-semibold text-ink mb-1">No answers found</h2>
            <p className="text-body text-ink-mid">Try a shorter search, or <a href="#contact" className="text-coral underline">email support</a> with your question.</p>
          </section>
        </Panel>
      )}

      {GROUPS.map(group => {
        const topics = filtered.filter(topic => topic.group === group);
        if (!topics.length) return null;
        const groupId = `help-${group.toLowerCase().replace(/ /g, '-')}`;
        return <section key={group} aria-labelledby={groupId} className="mb-6">
          <h2 id={groupId} className="display-italic text-headline text-ink mb-3 scroll-mt-36">{group}</h2>
          <Panel>
            {topics.map(topic => <details key={`${topic.id}-${searching}`} open={searching ? true : undefined} className="group border-b border-line last:border-0">
              <summary className="list-none [&::-webkit-details-marker]:hidden flex items-center justify-between gap-4 px-4 py-3.5 cursor-pointer min-h-[52px] text-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-coral">
                <h3 className="font-semibold leading-snug">{topic.question}</h3>
                <ChevronDown size={20} aria-hidden className="shrink-0 text-ink-dim group-open:rotate-180" />
              </summary>
              <div className="px-4 pb-5">
                <HelpTopicBody topic={topic} />
              </div>
            </details>)}
          </Panel>
        </section>;
      })}

      <section id="contact" aria-labelledby="help-contact" className="mb-6 scroll-mt-36">
        <h2 id="help-contact" className="display-italic text-headline text-ink mb-3">Contact support</h2>
        <Panel>
          <div className="p-5">
            <p className="text-body text-ink-mid leading-relaxed mb-4 max-w-2xl">Tell us which page you were on, what you expected and what happened. Leave out passwords, verification codes and full account numbers. Redact financial details from any screenshot you attach.</p>
            <form onSubmit={sendEmail} className="max-w-2xl">
              <Field label="Subject"><Input value={ticketSubject} onChange={event => setTicketSubject(event.target.value)} required maxLength={160} /></Field>
              <Field label="What happened?" hint="Include the page name and any error message."><Textarea value={ticketMessage} onChange={event => setTicketMessage(event.target.value)} required maxLength={4000} /></Field>
              <Button type="submit"><ExternalLink size={16} aria-hidden /> Open email draft</Button>
            </form>
            <p className="text-meta text-ink-dim mt-3 leading-relaxed">Opens your email app; nothing is sent until you send it there. You can also email <a className="text-coral underline break-all" href={`mailto:${SUPPORT_EMAIL}`}>{SUPPORT_EMAIL}</a>.</p>
            {emailAttempted && <p role="status" className="text-body text-ink-mid mt-3">If no draft opened, use the email address above. No support ticket has been submitted here.</p>}
            <div className="flex flex-wrap gap-5 mt-4 text-small font-medium"><Link to="/privacy" className="text-coral">Privacy</Link><Link to="/terms" className="text-coral">Terms</Link></div>
          </div>
        </Panel>
      </section>
      <p className="text-meta text-ink-dim">Vyact Consumer v{__APP_VERSION__}</p>
      </SettingsShape>
    </div>
  );
}
