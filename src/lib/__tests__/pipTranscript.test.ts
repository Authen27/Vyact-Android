// v10.141.0 (owner, 22 Nov 2026) — the staff-only Pip transcript. The server decides who is kept
// (record_pip_transcript, validated against production in a rolled-back block); this proves the app side:
// it asks only when the person is staff with the transcript on, never for this device's local household,
// and a failure never reaches the chat.
import { beforeEach, describe, expect, it, vi } from 'vitest';

const rpc = vi.fn();
vi.mock('../supabase', () => ({ isCloudEnabled: () => true, supabase: { rpc: (...a: unknown[]) => rpc(...a) } }));

import { pipTranscriptStatus, recordPipTurn, setPipTranscript, resetPipTranscriptStatus } from '../pipTranscript';

const turn = { householdId: 'hh1', turnId: 'turn-1', question: 'I owe Ravi 5000', answer: 'Here is a debt', intent: 'capture.debt', outcome: 'ok' };

describe('the staff Pip transcript (v10.141.0)', () => {
  beforeEach(() => { rpc.mockReset(); resetPipTranscriptStatus(); });

  it('PIP-TR-001 · kept only when the server says staff and on; the turn goes to record_pip_transcript as asked', async () => {
    rpc.mockImplementation(async (fn: string) => (fn === 'pip_transcript_status' ? { data: { staff: true, on: true }, error: null } : { data: true, error: null }));
    await recordPipTurn(turn);
    expect(rpc).toHaveBeenCalledWith('record_pip_transcript', {
      p_household_id: 'hh1', p_turn_id: 'turn-1', p_question: 'I owe Ravi 5000', p_answer: 'Here is a debt',
      p_intent: 'capture.debt', p_outcome: 'ok',
    });
  });

  it('PIP-TR-002 · nothing is sent when off, when not staff, for the local household, or when status cannot be read', async () => {
    for (const data of [{ staff: true, on: false }, { staff: false, on: true }, null]) {
      rpc.mockReset(); resetPipTranscriptStatus();
      rpc.mockResolvedValue({ data, error: data ? null : { message: 'no function' } });
      await recordPipTurn(turn);
      expect(rpc.mock.calls.map(c => c[0])).toEqual(['pip_transcript_status']);
    }
    rpc.mockReset(); resetPipTranscriptStatus();
    await recordPipTurn({ ...turn, householdId: 'local' });
    expect(rpc).not.toHaveBeenCalled();
  });

  it('PIP-TR-003 · the status is asked once; switching updates it; a failed write never throws into the chat', async () => {
    rpc.mockImplementation(async (fn: string) => {
      if (fn === 'pip_transcript_status') return { data: { staff: true, on: false }, error: null };
      if (fn === 'record_pip_transcript') throw new Error('network');
      return { data: true, error: null };
    });
    expect(await pipTranscriptStatus()).toEqual({ staff: true, on: false });
    expect(await pipTranscriptStatus()).toEqual({ staff: true, on: false });
    expect(rpc.mock.calls.filter(c => c[0] === 'pip_transcript_status')).toHaveLength(1);
    expect(await setPipTranscript(true)).toEqual({ staff: true, on: true });
    expect(rpc).toHaveBeenCalledWith('set_pip_transcript', { p_on: true });
    await expect(recordPipTurn(turn)).resolves.toBeUndefined();
  });
});
