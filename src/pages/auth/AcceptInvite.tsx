import { useState, useEffect } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { CheckCircle, AlertTriangle, Mail, Users } from 'lucide-react';
import Button from '../../components/ui/Button';
import { acceptInvitation, getSession } from '../../lib/auth';
import { AuthShell } from './SignIn';
import { useStore } from '../../store';
import { inviteAcceptMessage } from '../../lib/householdTypes';

export default function AcceptInvite() {
  const params = useParams<{ token?: string; '*': string }>();
  const rawToken = params.token ?? params['*'] ?? new URLSearchParams(window.location.search).get('token') ?? '';
  const token = rawToken ? decodeURIComponent(rawToken) : '';
  const navigate = useNavigate();
  const [status, setStatus] = useState<'loading' | 'need_signin' | 'confirm' | 'joining' | 'success' | 'error'>('loading');
  const [error, setError] = useState('');
  const [householdId, setHouseholdId] = useState<string | null>(null);
  const switchHousehold = useStore(s => s.switchHousehold);
  const refresh = useStore(s => s.refresh);
  const toast = useStore(s => s.toast);

  useEffect(() => {
    if (!token) { setStatus('error'); setError('No invitation token'); return; }
    (async () => {
      const session = await getSession();
      if (!session) {
        // Stash token, prompt sign-in
        sessionStorage.setItem('pending_invite_token', token);
        setStatus('need_signin');
        return;
      }
      // W8a (audit FE-PLT-07): a signed-in visit asks first. Opening a link (one forwarded to the wrong
      // person, or tapped by accident) used to join the household on page load.
      // v10.114.0 (T2a, INT-HH-09): the link has been reached; nothing should send anyone here again.
      try { sessionStorage.removeItem('pending_invite_token'); } catch { /* fault-ok: private mode: nothing was kept there */ }
      setStatus('confirm');
    })();
  }, [token]);

  async function join() {
    setStatus('joining');
    try {
      const result = await acceptInvitation(token);
      setHouseholdId(result.household_id);
      setStatus('success');
      // Switch to the new household after a moment
      setTimeout(async () => {
        await switchHousehold(result.household_id);
        await refresh();
        toast('Welcome to the household!', 'success');
        navigate('/dashboard');
      }, 1800);
    } catch (e) {
      setError(inviteAcceptMessage(e));   // W7a (FE-UIS-16): no raw HOUSEHOLD_FULL code
      setStatus('error');
    }
  }

  if (status === 'loading' || status === 'joining') {
    return <AuthShell title={status === 'joining' ? 'Accepting invitation…' : 'Opening invitation…'}><div className="text-center text-ink-mid py-6">One moment…</div></AuthShell>;
  }

  if (status === 'confirm') {
    return (
      <AuthShell title="Join this household?">
        <div className="text-center">
          <Users size={48} className="mx-auto text-coral mb-4" />
          <p className="text-ink-mid mb-5">
            You've been invited to join a household on Vyact. Joining shares its money picture with you, and yours with its members.
          </p>
          <div className="space-y-2.5">
            <Button full onClick={join}>Join household</Button>
            <Link to="/dashboard" className="block"><Button variant="ghost" full>Not now</Button></Link>
          </div>
        </div>
      </AuthShell>
    );
  }

  if (status === 'need_signin') {
    const next = encodeURIComponent(`/invite/${encodeURIComponent(token)}`);
    return (
      <AuthShell title="Sign in to accept">
        <div className="text-center">
          <Mail size={48} className="mx-auto text-coral mb-4" />
          <p className="text-ink-mid mb-5">
            You've been invited to join a household on Vyact. Sign in or create an account to accept.
          </p>
          <div className="space-y-2.5">
            <Link to={`/auth/sign-in?next=${next}`}>
              <Button full>Sign in</Button>
            </Link>
            <Link to={`/auth/sign-up?next=${next}`} className="block text-coral hover:underline text-body font-medium">
              Don't have an account? Sign up
            </Link>
          </div>
        </div>
      </AuthShell>
    );
  }

  if (status === 'success') {
    return (
      <AuthShell title="Welcome!">
        <div className="text-center">
          <CheckCircle size={48} className="mx-auto text-sage mb-4" />
          <p className="text-ink-mid mb-2">Invitation accepted.</p>
          <p className="text-ink-dim text-body">Switching to your new household…</p>
          {householdId && <code className="block mt-3 font-mono text-caption text-ink-dim">{householdId}</code>}
        </div>
      </AuthShell>
    );
  }

  return (
    <AuthShell title="Couldn't accept invitation">
      <div className="text-center">
        <AlertTriangle size={48} className="mx-auto text-terra mb-4" />
        <p className="text-ink-mid mb-2">Something went wrong:</p>
        <p className="text-terra text-body mb-5 font-mono">{error}</p>
        <p className="text-ink-dim text-body mb-5">
          Common reasons: token expired, already accepted, or sent to a different email than you're signed in with.
        </p>
        <Link to="/dashboard">
          <Button variant="ghost" full>Back to app</Button>
        </Link>
      </div>
    </AuthShell>
  );
}
