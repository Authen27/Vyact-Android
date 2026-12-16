// Vyact v10.141.0 (owner, 22 Nov 2026) — the opt-in Pip transcript, for staff accounts only.
//
// Pip's turns are never stored (ai_usage and ai_feedback keep metadata only). A staff member may turn on a
// transcript of their OWN turns, so the owner can review what Pip was asked and what it answered: the question
// and the answer, kept 30 days, read only by super admins (migration 20261122120000_pip_transcripts.sql). The
// server decides: record_pip_transcript keeps a turn only for staff who turned it on, in their own household.
// Everyone else's text never leaves their device. Turning it off deletes what was kept.
import { isCloudEnabled, supabase } from './supabase';

export interface TranscriptStatus { staff: boolean; on: boolean }

const OFF: TranscriptStatus = { staff: false, on: false };
let status: Promise<TranscriptStatus> | null = null;

/** Is this person staff, and is their transcript on? Asked once per session; OFF when it can't be read. */
export function pipTranscriptStatus(): Promise<TranscriptStatus> {
  if (!isCloudEnabled() || !supabase) return Promise.resolve(OFF);
  status ??= (async () => {
    try {
      const { data, error } = await supabase!.rpc('pip_transcript_status');
      if (error || !data || typeof data !== 'object') return OFF;
      const d = data as { staff?: unknown; on?: unknown };
      return { staff: d.staff === true, on: d.staff === true && d.on === true };
    } catch { return OFF; /* fault-ok: no transcript is the safe default */ }
  })();
  return status;
}

/** Staff only. Off deletes the transcript kept so far. */
export async function setPipTranscript(on: boolean): Promise<TranscriptStatus> {
  if (!isCloudEnabled() || !supabase) throw new Error('Pip transcripts need a cloud account');
  const { error } = await supabase.rpc('set_pip_transcript', { p_on: on });
  if (error) throw new Error(error.message);
  status = Promise.resolve({ staff: true, on });
  return status;
}

export interface TranscriptTurn {
  householdId: string;
  turnId: string;
  question: string;
  answer: string;
  intent: string;
  outcome: string;
}

/** Keep one turn, when this person's transcript is on. Never blocks or fails the chat. */
export async function recordPipTurn(turn: TranscriptTurn): Promise<void> {
  if (!turn.turnId || !turn.question.trim() || !turn.householdId || turn.householdId === 'local') return;
  if (!(await pipTranscriptStatus()).on || !supabase) return;
  try {
    await supabase.rpc('record_pip_transcript', {
      p_household_id: turn.householdId, p_turn_id: turn.turnId, p_question: turn.question,
      p_answer: turn.answer, p_intent: turn.intent, p_outcome: turn.outcome,
    });
  } catch { /* fault-ok: the transcript is a review aid; the conversation itself is unaffected */ }
}

/** Tests: forget the cached status. */
export function resetPipTranscriptStatus(): void { status = null; }
