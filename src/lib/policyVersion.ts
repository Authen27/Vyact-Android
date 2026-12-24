// The version of the Terms / Privacy / Cookies text (an ISO date). One constant, shared by the pages that
// show it and the sign-up path that records which text a person accepted.
//
// Bump whenever the substance of the policy changes — it is rendered as
// "Last updated" on Privacy / Terms / Cookies and recorded against an account
// at sign-up, so it is the auditable record of WHICH text a user accepted.
// 2026-09-07: v10.20 rewrote the Ask Vyact disclosure. The assistant became
// model-backed and the previous text ("minimum context needed") was too vague
// to describe a feature that now calls a provider on every question.
// 2026-10-06: W0 (audit 2026-10-04) — removed the two-factor claim (no 2FA, owner
// decision), disclosed the Userback feedback widget, and Contentsquare session replay
// is gone from the app.
// 2026-10-07: W1b — account deletion is immediate (the 30-day schedule was never executed),
// an owner must hand over a shared household first, and WhatsApp messages are kept 90 days.
// W8a (audit XC-PRV-09): moved here from pages/Privacy.tsx so lib/auth.ts records THIS version — sign-ups
// were stamped '2026-07-01' while the pages showed '2026-10-07'.
// 2026-10-13: ADM-03 (owner decision) — Security says what staff can see in the admin console: that an
// action happened (its time and kind), never the amounts, names or descriptions.
// 2026-10-19: T4b (audit XC-PRV-03/08/09/10/11; owner decisions 19 Oct 2026) — analytics asked first on the
// web; 18 or older; the processors named with their regions (AWS Bedrock in Sydney and OpenRouter in the USA
// for Pip); rights under India's DPDP Act, grievance redressal and the breach process; what "Download my
// data" holds. People who accepted an older version are asked again (components/auth/PolicyUpdateSheet).
// 2026-10-25: Q4 (audit OPS-06; owner decision D9, 20 Oct 2026) — error reports go to Sentry in the EU, scrubbed.
// 2026-12-08: v10.146.0 (owner, 3 Nov 2026) — bank messages in the Android app: read on the phone, the message text
// never leaves it; if you turn it on, the ones left unfinished go to Vyact (what was read, never the text) to finish
// on WhatsApp, and are deleted within 8 days.
// 2026-12-22: v10.154.3 (owner, approved 22 Dec 2026) — the Android app: usage counts through Google Analytics for Firebase,
// experiments with Firebase Remote Config (never the advertising ID, never ads), and opt-in crash reports through
// Firebase Crashlytics.
// 2026-12-24: v10.156.7 (owner, approved 24 Dec 2026) — a new account keeps how the person arrived (the Vyact link,
// its campaign tags and the referring website's name), used only to learn which channels bring people to Vyact.
export const POLICY_VERSION = '2026-12-24';

/** What changed in POLICY_VERSION, one sentence each: the re-consent sheet lists them. */
export const POLICY_CHANGES: readonly string[] = [
  'When you create an account, we keep with it how you arrived: the Vyact link you followed, any campaign tags in that link, and the name of the website that sent you. We use it only to learn which channels bring people to Vyact. It is deleted with your account.',
];

/** POLICY_VERSION (an ISO date) as people read it: "Oct 19, 2026". */
export function formatPolicyDate(iso: string): string {
  const d = new Date(`${iso}T00:00:00Z`);
  if (isNaN(d.getTime())) return iso;
  return d.toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric', timeZone: 'UTC' });
}
