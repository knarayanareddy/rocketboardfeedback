import { useState, useCallback, useRef } from 'react';
import { supabase } from '@/integrations/supabase/client';
import type { Json } from '@/integrations/supabase/types';
import type { AllAnswers, FlowMode, InsightReport, SessionData } from '@/types/feedback';

const GENERIC_SAVE_ERROR = 'We could not save your answer. It is kept on this device and will be retried.';

export function useFeedbackSession() {
  const [session, setSession] = useState<SessionData | null>(null);
  const [answers, setAnswers] = useState<AllAnswers>({});
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  const sessionRef = useRef<SessionData | null>(null);
  const answersRef = useRef<AllAnswers>({});
  const failedSummaryRef = useRef<InsightReport | null>(null);

  const updateSessionState = useCallback((next: SessionData | null) => {
    sessionRef.current = next;
    setSession(next);
  }, []);

  const updateAnswersState = useCallback((updater: (prev: AllAnswers) => AllAnswers) => {
    setAnswers(prev => {
      const next = updater(prev);
      answersRef.current = next;
      return next;
    });
  }, []);

  const sendAnswer = useCallback(async (
    currentSession: SessionData,
    chapter: number,
    questionKey: string,
    value: unknown
  ): Promise<boolean> => {
    const { error } = await supabase.rpc('save_feedback_answer', {
      p_session_id: currentSession.id,
      p_token: currentSession.token,
      p_chapter: chapter,
      p_question_key: questionKey,
      p_answer: { value: (value ?? null) as Json },
    });
    return !error;
  }, []);

  const createSession = useCallback(async (mode: FlowMode): Promise<SessionData | null> => {
    setSaving(true);
    setSaveError(null);
    try {
      const { data, error } = await supabase.rpc('create_feedback_session', { p_mode: mode });
      if (error || !data || data.length === 0) {
        setSaveError('We could not start a survey session. Please try again.');
        return null;
      }
      const newSession: SessionData = {
        id: data[0].session_id,
        token: data[0].session_token,
        mode,
      };
      updateSessionState(newSession);
      return newSession;
    } catch {
      setSaveError('We could not start a survey session. Please try again.');
      return null;
    } finally {
      setSaving(false);
    }
  }, [updateSessionState]);

  const saveAnswer = useCallback(async (chapter: number, key: string, value: unknown): Promise<void> => {
    const currentSession = sessionRef.current;

    // Optimistic local update.
    updateAnswersState(prev => ({
      ...prev,
      [chapter]: {
        ...(prev[chapter] || {}),
        [key]: value,
      },
    }));

    if (!currentSession) {
      setSaveError('Your session has not started yet. Your answer is kept on this device only.');
      return;
    }

    const ok = await sendAnswer(currentSession, chapter, key, value);

    // When a respondent opts out of follow-up, remove stored contact details.
    if (chapter === 10 && key === 'follow_up_consent' && value === false) {
      const current = answersRef.current[10] || {};
      if (current.contact_name || current.contact_email) {
        updateAnswersState(prev => ({
          ...prev,
          10: { ...(prev[10] || {}), contact_name: '', contact_email: '' },
        }));
        const nameOk = await sendAnswer(currentSession, 10, 'contact_name', '');
        const emailOk = await sendAnswer(currentSession, 10, 'contact_email', '');
        if (!nameOk || !emailOk) {
          setSaveError(GENERIC_SAVE_ERROR);
          return;
        }
      }
    }

    if (!ok) {
      setSaveError(GENERIC_SAVE_ERROR);
    } else {
      setSaveError(null);
    }
  }, [sendAnswer, updateAnswersState]);

  const saveSummary = useCallback(async (report: InsightReport): Promise<boolean> => {
    const currentSession = sessionRef.current;
    if (!currentSession) {
      setSaveError('Your session has not started yet. Your report is shown on this device only.');
      return false;
    }
    setSaving(true);
    try {
      const { error } = await supabase.rpc('complete_feedback_session', {
        p_session_id: currentSession.id,
        p_token: currentSession.token,
        p_top_bottlenecks: report.topBottlenecks,
        p_knowledge_concentration: report.knowledgeConcentration,
        p_must_have_integrations: report.mustHaveIntegrations,
        p_vision_score: report.visionScore,
        p_friction_score: report.frictionScore,
        p_key_themes: {
          role: report.keyThemes.role ?? null,
          companySize: report.keyThemes.companySize ?? null,
          workMode: report.keyThemes.workMode ?? null,
          productivityMetrics: report.keyThemes.productivityMetrics ?? null,
        },
      });
      if (error) {
        failedSummaryRef.current = report;
        setSaveError('We could not save your report. Your answers are kept on this device.');
        return false;
      }
      failedSummaryRef.current = null;
      setSaveError(null);
      return true;
    } catch {
      failedSummaryRef.current = report;
      setSaveError('We could not save your report. Your answers are kept on this device.');
      return false;
    } finally {
      setSaving(false);
    }
  }, []);

  const retrySave = useCallback(async (): Promise<void> => {
    const currentSession = sessionRef.current;
    if (!currentSession) return;
    setSaveError(null);

    let allOk = true;
    const allAnswers = answersRef.current;
    const chapters = Object.keys(allAnswers)
      .map(Number)
      .filter(Number.isInteger)
      .sort((a, b) => a - b);

    for (const chapter of chapters) {
      const chapterAnswers = allAnswers[chapter] || {};
      for (const [key, value] of Object.entries(chapterAnswers)) {
        const ok = await sendAnswer(currentSession, chapter, key, value);
        if (!ok) allOk = false;
      }
    }

    if (allOk) {
      const failedSummary = failedSummaryRef.current;
      if (failedSummary) {
        await saveSummary(failedSummary);
        return;
      }
      setSaveError(null);
    } else {
      setSaveError(GENERIC_SAVE_ERROR);
    }
  }, [sendAnswer, saveSummary]);

  const restoreSession = useCallback((restoredSession: SessionData | null, restoredAnswers: AllAnswers) => {
    updateSessionState(restoredSession);
    answersRef.current = restoredAnswers;
    setAnswers(restoredAnswers);
    setSaveError(null);
    failedSummaryRef.current = null;
  }, [updateSessionState]);

  const clearSession = useCallback(() => {
    updateSessionState(null);
    answersRef.current = {};
    setAnswers({});
    setSaveError(null);
    failedSummaryRef.current = null;
  }, [updateSessionState]);

  return {
    session,
    answers,
    saving,
    saveError,
    createSession,
    saveAnswer,
    saveSummary,
    retrySave,
    restoreSession,
    clearSession,
  };
}
