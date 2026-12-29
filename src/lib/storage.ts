import type { AllAnswers, FlowMode, SessionData } from '@/types/feedback';

export type FlowStage = 'welcome' | 'mode' | 'flow' | 'report';

export interface FeedbackDraft {
  version: 1;
  session: SessionData | null;
  answers: AllAnswers;
  stage: FlowStage;
  currentChapter: number;
  mode: FlowMode;
}

export const DRAFT_STORAGE_KEY = 'rocketboardfeedback:draft';

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isMode(value: unknown): value is FlowMode {
  return value === 'fast' || value === 'deep';
}

function parseSession(value: unknown): SessionData | null | undefined {
  if (value === null) return null;
  if (!isRecord(value)) return undefined;
  if (typeof value.id !== 'string' || typeof value.token !== 'string' || !isMode(value.mode)) {
    return undefined;
  }
  return { id: value.id, token: value.token, mode: value.mode };
}

function parseStage(value: unknown): FlowStage | undefined {
  return value === 'welcome' || value === 'mode' || value === 'flow' || value === 'report'
    ? value
    : undefined;
}

export function loadDraft(): FeedbackDraft | null {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return null;
    const raw = window.localStorage.getItem(DRAFT_STORAGE_KEY);
    if (!raw) return null;
    const data: unknown = JSON.parse(raw);
    if (!isRecord(data) || data.version !== 1) return null;
    const session = parseSession(data.session);
    const stage = parseStage(data.stage);
    if (session === undefined || stage === undefined || !isMode(data.mode)) return null;
    if (!isRecord(data.answers)) return null;
    const currentChapter = typeof data.currentChapter === 'number' && Number.isInteger(data.currentChapter)
      ? data.currentChapter
      : 1;
    return {
      version: 1,
      session,
      answers: data.answers as AllAnswers,
      stage,
      currentChapter,
      mode: data.mode,
    };
  } catch {
    return null;
  }
}

export function saveDraft(draft: FeedbackDraft): void {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    window.localStorage.setItem(DRAFT_STORAGE_KEY, JSON.stringify(draft));
  } catch {
    // Storage may be full or blocked; in-memory state still works.
  }
}

export function clearDraft(): void {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    window.localStorage.removeItem(DRAFT_STORAGE_KEY);
  } catch {
    // Ignore storage errors.
  }
}
