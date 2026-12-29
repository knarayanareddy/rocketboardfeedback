import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, act } from '@testing-library/react';
import type { InsightReport } from '@/types/feedback';

const rpcMock = vi.fn();

vi.mock('@/integrations/supabase/client', () => ({
  supabase: { rpc: (...args: unknown[]) => rpcMock(...args) },
}));

import { useFeedbackSession } from './useFeedbackSession';

const SESSION = { session_id: 'sess-1', session_token: 'tok-1' };

const REPORT: InsightReport = {
  topBottlenecks: ['stale_info'],
  knowledgeConcentration: ['slack'],
  mustHaveIntegrations: ['github'],
  visionScore: 8,
  frictionScore: 4.2,
  keyThemes: { role: 'vpe', companySize: '45 engineers', workMode: 'remote', productivityMetrics: ['first_pr'] },
};

describe('useFeedbackSession', () => {
  beforeEach(() => {
    rpcMock.mockReset();
    rpcMock.mockResolvedValue({ data: null, error: null });
  });

  it('creates a session through the create_feedback_session RPC', async () => {
    rpcMock.mockResolvedValueOnce({ data: [SESSION], error: null });
    const { result } = renderHook(() => useFeedbackSession());

    let created: unknown;
    await act(async () => {
      created = await result.current.createSession('deep');
    });

    expect(rpcMock).toHaveBeenCalledWith('create_feedback_session', { p_mode: 'deep' });
    expect(created).toEqual({ id: 'sess-1', token: 'tok-1', mode: 'deep' });
    expect(result.current.session).toEqual({ id: 'sess-1', token: 'tok-1', mode: 'deep' });
    expect(result.current.saveError).toBeNull();
  });

  it('does not fabricate a session when creation fails', async () => {
    rpcMock.mockResolvedValueOnce({ data: null, error: { message: 'boom' } });
    const { result } = renderHook(() => useFeedbackSession());

    let created: unknown;
    await act(async () => {
      created = await result.current.createSession('fast');
    });

    expect(created).toBeNull();
    expect(result.current.session).toBeNull();
    expect(result.current.saveError).toMatch(/could not start/i);
  });

  it('saves an answer with the session token and keeps optimistic state', async () => {
    rpcMock.mockResolvedValueOnce({ data: [SESSION], error: null });
    const { result } = renderHook(() => useFeedbackSession());
    await act(async () => {
      await result.current.createSession('fast');
    });

    await act(async () => {
      await result.current.saveAnswer(1, 'role', 'vpe');
    });

    expect(rpcMock).toHaveBeenLastCalledWith('save_feedback_answer', {
      p_session_id: 'sess-1',
      p_token: 'tok-1',
      p_chapter: 1,
      p_question_key: 'role',
      p_answer: { value: 'vpe' },
    });
    expect(result.current.answers[1]).toEqual({ role: 'vpe' });
    expect(result.current.saveError).toBeNull();
  });

  it('sets saveError when saving an answer fails', async () => {
    rpcMock.mockResolvedValueOnce({ data: [SESSION], error: null });
    const { result } = renderHook(() => useFeedbackSession());
    await act(async () => {
      await result.current.createSession('fast');
    });
    rpcMock.mockResolvedValueOnce({ data: null, error: { message: 'network' } });

    await act(async () => {
      await result.current.saveAnswer(1, 'role', 'cto');
    });

    expect(result.current.answers[1]).toEqual({ role: 'cto' });
    expect(result.current.saveError).toMatch(/could not save/i);
  });

  it('sets saveError when no session exists', async () => {
    const { result } = renderHook(() => useFeedbackSession());
    await act(async () => {
      await result.current.saveAnswer(1, 'role', 'cto');
    });
    expect(rpcMock).not.toHaveBeenCalled();
    expect(result.current.saveError).toMatch(/session has not started/i);
  });

  it('clears stored contact details when follow-up consent is declined', async () => {
    rpcMock.mockResolvedValueOnce({ data: [SESSION], error: null });
    const { result } = renderHook(() => useFeedbackSession());
    await act(async () => {
      await result.current.createSession('fast');
    });

    await act(async () => {
      await result.current.saveAnswer(10, 'contact_name', 'Jane');
      await result.current.saveAnswer(10, 'contact_email', 'jane@example.com');
    });
    rpcMock.mockClear();

    await act(async () => {
      await result.current.saveAnswer(10, 'follow_up_consent', false);
    });

    expect(result.current.answers[10]).toMatchObject({
      follow_up_consent: false,
      contact_name: '',
      contact_email: '',
    });
    const calls = rpcMock.mock.calls.map(call => call[1].p_question_key);
    expect(calls).toEqual(['follow_up_consent', 'contact_name', 'contact_email']);
    expect(rpcMock.mock.calls[1][1].p_answer).toEqual({ value: '' });
  });

  it('saves the summary and reports success', async () => {
    rpcMock.mockResolvedValueOnce({ data: [SESSION], error: null });
    const { result } = renderHook(() => useFeedbackSession());
    await act(async () => {
      await result.current.createSession('fast');
    });

    let ok: boolean | undefined;
    await act(async () => {
      ok = await result.current.saveSummary(REPORT);
    });

    expect(ok).toBe(true);
    expect(rpcMock).toHaveBeenLastCalledWith('complete_feedback_session', {
      p_session_id: 'sess-1',
      p_token: 'tok-1',
      p_top_bottlenecks: REPORT.topBottlenecks,
      p_knowledge_concentration: REPORT.knowledgeConcentration,
      p_must_have_integrations: REPORT.mustHaveIntegrations,
      p_vision_score: REPORT.visionScore,
      p_friction_score: REPORT.frictionScore,
      p_key_themes: REPORT.keyThemes,
    });
    expect(result.current.saveError).toBeNull();
    expect(result.current.saving).toBe(false);
  });

  it('returns false and sets saveError when summary save fails', async () => {
    rpcMock.mockResolvedValueOnce({ data: [SESSION], error: null });
    const { result } = renderHook(() => useFeedbackSession());
    await act(async () => {
      await result.current.createSession('fast');
    });
    rpcMock.mockResolvedValueOnce({ data: null, error: { message: 'fail' } });

    let ok: boolean | undefined;
    await act(async () => {
      ok = await result.current.saveSummary(REPORT);
    });

    expect(ok).toBe(false);
    expect(result.current.saveError).toMatch(/could not save your report/i);
  });

  it('retrySave re-sends all stored answers and the failed summary', async () => {
    rpcMock.mockResolvedValueOnce({ data: [SESSION], error: null });
    const { result } = renderHook(() => useFeedbackSession());
    await act(async () => {
      await result.current.createSession('fast');
    });
    await act(async () => {
      await result.current.saveAnswer(1, 'role', 'vpe');
      await result.current.saveAnswer(3, 'open_example', 'slow access');
    });
    rpcMock.mockResolvedValueOnce({ data: null, error: { message: 'fail' } });
    await act(async () => {
      await result.current.saveSummary(REPORT);
    });
    rpcMock.mockClear();
    rpcMock.mockResolvedValue({ data: null, error: null });

    await act(async () => {
      await result.current.retrySave();
    });

    const answerCalls = rpcMock.mock.calls.filter(call => call[0] === 'save_feedback_answer');
    expect(answerCalls).toHaveLength(2);
    expect(answerCalls[0][1]).toMatchObject({ p_chapter: 1, p_question_key: 'role', p_answer: { value: 'vpe' } });
    expect(answerCalls[1][1]).toMatchObject({ p_chapter: 3, p_question_key: 'open_example', p_answer: { value: 'slow access' } });
    expect(rpcMock.mock.calls.some(call => call[0] === 'complete_feedback_session')).toBe(true);
    expect(result.current.saveError).toBeNull();
  });

  it('restoreSession and clearSession reset state', async () => {
    const { result } = renderHook(() => useFeedbackSession());

    act(() => {
      result.current.restoreSession({ id: 's', token: 't', mode: 'deep' }, { 1: { role: 'cto' } });
    });
    expect(result.current.session).toEqual({ id: 's', token: 't', mode: 'deep' });
    expect(result.current.answers).toEqual({ 1: { role: 'cto' } });

    act(() => {
      result.current.clearSession();
    });
    expect(result.current.session).toBeNull();
    expect(result.current.answers).toEqual({});
  });
});
