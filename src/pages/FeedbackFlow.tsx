import { useState, useCallback, useEffect } from 'react';
import { ProgressBar } from '@/components/feedback/ProgressBar';
import { Chapter1Snapshot } from '@/components/feedback/chapters/Chapter1Snapshot';
import { Chapter2Reality } from '@/components/feedback/chapters/Chapter2Reality';
import { Chapter3Bottlenecks } from '@/components/feedback/chapters/Chapter3Bottlenecks';
import { Chapter4Knowledge } from '@/components/feedback/chapters/Chapter4Knowledge';
import { Chapter5Integrations } from '@/components/feedback/chapters/Chapter5Integrations';
import { Chapter6Services } from '@/components/feedback/chapters/Chapter6Services';
import { Chapter7Competitive } from '@/components/feedback/chapters/Chapter7Competitive';
import { Chapter8Vision } from '@/components/feedback/chapters/Chapter8Vision';
import { Chapter9Adoption } from '@/components/feedback/chapters/Chapter9Adoption';
import { Chapter10Closing } from '@/components/feedback/chapters/Chapter10Closing';
import { InsightReport } from '@/components/feedback/InsightReport';
import { useFeedbackSession } from '@/hooks/useFeedbackSession';
import { computeReport } from '@/lib/report';
import { loadDraft, saveDraft, clearDraft } from '@/lib/storage';
import type { FlowMode, InsightReport as InsightReportType } from '@/types/feedback';
import { CHAPTERS_FAST, CHAPTERS_DEEP } from '@/types/feedback';

const VISION_TEXT = `We're building an AI-powered platform that connects to a company's existing knowledge sources (docs, code repos, chats, wikis), automatically organizes and keeps that knowledge fresh, creates personalized onboarding experiences and learning paths for new engineers, and provides grounded AI assistance so new hires can ask questions and get accurate answers based on the company's own data.`;

type Stage = 'welcome' | 'mode' | 'flow' | 'report';

function WelcomeScreen({ onStart }: { onStart: () => void }) {
  return (
    <div className="min-h-screen flex flex-col items-center justify-center px-4 py-16 relative overflow-hidden">
      {/* Background orbs */}
      <div className="absolute top-1/4 left-1/4 w-96 h-96 bg-primary/5 rounded-full blur-3xl pointer-events-none" />
      <div className="absolute bottom-1/4 right-1/4 w-64 h-64 bg-accent/5 rounded-full blur-3xl pointer-events-none" />

      <div className="max-w-2xl w-full space-y-8 animate-slide-in-up">
        <div className="text-center space-y-3">
          <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full border border-primary/30 bg-primary/10 text-primary text-sm font-medium mb-2">
            🚀 Engineering Onboarding Research
          </div>
          <h1 className="text-4xl md:text-5xl font-heading font-bold text-foreground leading-tight">
            Onboarding Insights
          </h1>
          <p className="text-accent text-lg font-heading font-medium">Shaping the future of engineering ramp-up</p>
        </div>

        <div className="p-6 rounded-2xl border border-primary/20 bg-primary/5 relative overflow-hidden">
          <div className="absolute top-0 left-0 w-1 h-full gradient-progress" />
          <p className="text-muted-foreground leading-relaxed text-sm pl-3">
            {VISION_TEXT}
          </p>
        </div>

        <div className="p-6 rounded-2xl border border-border bg-card space-y-3">
          <p className="text-foreground leading-relaxed">
            We're in early stages building an AI-enhanced onboarding platform for engineering teams and would value your perspective. <span className="text-primary font-medium">This will take ~20 minutes.</span>
          </p>
          <p className="text-sm text-muted-foreground flex items-start gap-2">
            <span className="text-score-low" aria-hidden="true">🔒</span>
            <span>
              Your responses are stored securely and read only by the research team. Findings are reported only in aggregate. Please do not include names of people or customers in free-text answers.
            </span>
          </p>
        </div>

        <button
          type="button"
          onClick={onStart}
          className="w-full py-4 rounded-xl gradient-button text-primary-foreground font-heading font-bold text-lg shadow-glow-primary hover:shadow-glow-accent transition-all duration-300"
        >
          Get Started →
        </button>
      </div>
    </div>
  );
}

function ModeSelector({ onSelect }: { onSelect: (mode: FlowMode) => void }) {
  return (
    <div className="min-h-screen flex flex-col items-center justify-center px-4 py-16 relative overflow-hidden">
      <div className="absolute top-1/3 left-1/3 w-64 h-64 bg-primary/5 rounded-full blur-3xl pointer-events-none" />
      <div className="max-w-2xl w-full space-y-8 animate-slide-in-up">
        <div className="text-center space-y-2">
          <h2 className="text-3xl font-heading font-bold text-foreground">Choose your path</h2>
          <p className="text-muted-foreground">Both paths are equally valuable — pick what fits your schedule.</p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
          {/* Fast Track */}
          <button
            type="button"
            onClick={() => onSelect('fast')}
            className="group text-left p-6 rounded-2xl border border-border bg-card hover:border-accent/50 hover:shadow-glow-accent transition-all duration-300 space-y-4"
          >
            <div className="w-12 h-12 rounded-xl bg-accent/10 flex items-center justify-center text-2xl group-hover:scale-110 transition-transform">
              ⚡
            </div>
            <div>
              <h3 className="text-xl font-heading font-bold text-foreground group-hover:text-accent transition-colors">Fast Track</h3>
              <p className="text-accent text-sm font-medium mt-1">8–10 minutes</p>
            </div>
            <p className="text-sm text-muted-foreground leading-relaxed">
              Core high-signal questions. Covers the key bottlenecks, integrations, and vision reaction. Best if you're short on time.
            </p>
            <div className="flex flex-wrap gap-1">
              {['Snapshot', 'Bottlenecks', 'Knowledge', 'Vision', 'Closing'].map(t => (
                <span key={t} className="px-2 py-0.5 rounded-full bg-secondary text-xs text-muted-foreground">{t}</span>
              ))}
            </div>
            <div className="w-full py-2.5 rounded-xl border border-accent/40 bg-accent/10 text-accent text-sm font-heading font-semibold text-center group-hover:bg-accent/20 transition-colors">
              Choose Fast Track →
            </div>
          </button>

          {/* Deep Dive */}
          <button
            type="button"
            onClick={() => onSelect('deep')}
            className="group text-left p-6 rounded-2xl border border-primary/30 bg-primary/5 hover:border-primary/60 hover:shadow-glow-primary transition-all duration-300 space-y-4 relative"
          >
            <div className="absolute top-3 right-3 px-2 py-0.5 rounded-full bg-primary/20 text-primary text-xs font-medium border border-primary/30">
              Recommended
            </div>
            <div className="w-12 h-12 rounded-xl bg-primary/10 flex items-center justify-center text-2xl group-hover:scale-110 transition-transform">
              🔭
            </div>
            <div>
              <h3 className="text-xl font-heading font-bold text-foreground group-hover:text-primary transition-colors">Deep Dive</h3>
              <p className="text-primary text-sm font-medium mt-1">18–22 minutes</p>
            </div>
            <p className="text-sm text-muted-foreground leading-relaxed">
              Full detailed journey with branching questions, competitive landscape, and richer personalization based on your role.
            </p>
            <div className="flex flex-wrap gap-1">
              {['Snapshot', 'Reality', 'Bottlenecks', 'Knowledge', 'Integrations', 'Services', 'Competitive', 'Vision', 'Adoption', 'Closing'].map(t => (
                <span key={t} className="px-2 py-0.5 rounded-full bg-primary/10 text-xs text-primary/80">{t}</span>
              ))}
            </div>
            <div className="w-full py-2.5 rounded-xl gradient-button text-primary-foreground text-sm font-heading font-semibold text-center">
              Choose Deep Dive →
            </div>
          </button>
        </div>
      </div>
    </div>
  );
}

export default function FeedbackFlow() {
  const [stage, setStage] = useState<Stage>('welcome');
  const [mode, setMode] = useState<FlowMode>('fast');
  const [currentChapter, setCurrentChapter] = useState(1);
  const [report, setReport] = useState<InsightReportType | null>(null);
  const [startError, setStartError] = useState<string | null>(null);
  const [summarySaved, setSummarySaved] = useState(true);

  const { session, answers, saving, saveError, createSession, saveAnswer, saveSummary, retrySave, restoreSession } =
    useFeedbackSession();

  // Restore an in-progress draft on first load.
  useEffect(() => {
    const draft = loadDraft();
    if (draft && draft.session) {
      restoreSession(draft.session, draft.answers);
      setMode(draft.mode);
      setCurrentChapter(draft.currentChapter);
      setStage(draft.stage === 'report' ? 'flow' : draft.stage);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Keep the local draft in sync so a refresh does not lose progress.
  useEffect(() => {
    if (stage === 'welcome' || stage === 'report') return;
    saveDraft({ version: 1, session, answers, stage, currentChapter, mode });
  }, [session, answers, stage, currentChapter, mode]);

  const chapters = mode === 'deep' ? CHAPTERS_DEEP : CHAPTERS_FAST;

  const chapterAnswers = answers[currentChapter] || {};

  const handleChange = useCallback(async (key: string, value: unknown) => {
    await saveAnswer(currentChapter, key, value);
  }, [currentChapter, saveAnswer]);

  const handleModeSelect = async (selectedMode: FlowMode) => {
    setStartError(null);
    const selectedChapters = selectedMode === 'deep' ? CHAPTERS_DEEP : CHAPTERS_FAST;
    setMode(selectedMode);
    const newSession = await createSession(selectedMode);
    if (newSession) {
      setStage('flow');
      setCurrentChapter(selectedChapters[0]?.id || 1);
    } else {
      setStartError('We could not start a survey session because the server is not reachable. Please try again.');
    }
  };

  const handleNext = () => {
    const idx = chapters.findIndex(c => c.id === currentChapter);
    if (idx < chapters.length - 1) {
      setCurrentChapter(chapters[idx + 1].id);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const handlePrev = () => {
    const idx = chapters.findIndex(c => c.id === currentChapter);
    if (idx > 0) {
      setCurrentChapter(chapters[idx - 1].id);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const handleComplete = async () => {
    const computed = computeReport(answers);
    const saved = session ? await saveSummary(computed) : false;
    setSummarySaved(saved);
    if (saved) clearDraft();
    setReport(computed);
    setStage('report');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleRetry = async () => {
    if (stage === 'report') {
      const saved = await saveSummary(computeReport(answers));
      setSummarySaved(saved);
      if (saved) clearDraft();
      return;
    }
    await retrySave();
  };

  const isFirstChapter = chapters.findIndex(c => c.id === currentChapter) === 0;
  const isLastChapter = chapters.findIndex(c => c.id === currentChapter) === chapters.length - 1;

  if (stage === 'welcome') return <WelcomeScreen onStart={() => setStage('mode')} />;
  if (stage === 'mode') {
    return (
      <>
        {startError && (
          <div role="alert" className="fixed top-4 left-1/2 -translate-x-1/2 z-50 max-w-xl w-[calc(100%-2rem)] p-3 rounded-xl border border-destructive/40 bg-destructive/10 text-sm text-foreground">
            {startError}
          </div>
        )}
        <ModeSelector onSelect={handleModeSelect} />
      </>
    );
  }

  if (stage === 'report' && report) {
    return (
      <div className="min-h-screen px-4 py-20">
        <div className="max-w-3xl mx-auto space-y-6">
          {!summarySaved && (
            <div role="alert" className="p-3 rounded-xl border border-destructive/40 bg-destructive/10 text-sm text-foreground flex items-center justify-between gap-3">
              <span>We could not save your report summary to our server. Your progress is kept on this device.</span>
              <button
                type="button"
                onClick={handleRetry}
                className="px-3 py-1.5 rounded-lg border border-border bg-secondary text-xs font-medium hover:border-primary/30 transition-all"
              >
                Retry
              </button>
            </div>
          )}
          <InsightReport report={report} answers={answers} />
        </div>
      </div>
    );
  }

  const renderChapter = () => {
    const props = { answers: chapterAnswers, onChange: handleChange, mode };
    switch (currentChapter) {
      case 1: return <Chapter1Snapshot {...props} />;
      case 2: return <Chapter2Reality {...props} />;
      case 3: return <Chapter3Bottlenecks answers={chapterAnswers} onChange={handleChange} />;
      case 4: return <Chapter4Knowledge answers={chapterAnswers} onChange={handleChange} />;
      case 5: return <Chapter5Integrations answers={chapterAnswers} onChange={handleChange} />;
      case 6: return <Chapter6Services answers={chapterAnswers} onChange={handleChange} />;
      case 7: return <Chapter7Competitive answers={chapterAnswers} onChange={handleChange} />;
      case 8: return <Chapter8Vision answers={chapterAnswers} onChange={handleChange} />;
      case 9: return <Chapter9Adoption answers={chapterAnswers} onChange={handleChange} />;
      case 10: return <Chapter10Closing answers={chapterAnswers} onChange={handleChange} onComplete={handleComplete} saving={saving} />;
      default: return null;
    }
  };

  return (
    <div className="min-h-screen bg-background">
      <ProgressBar mode={mode} currentChapter={currentChapter} />

      <div className="max-w-3xl mx-auto px-4 pt-28 pb-24">
        {saveError && (
          <div role="alert" className="mb-6 p-3 rounded-xl border border-destructive/40 bg-destructive/10 text-sm text-foreground flex items-center justify-between gap-3">
            <span>We could not save your answers to our server. Your progress is kept on this device.</span>
            <button
              type="button"
              onClick={handleRetry}
              className="px-3 py-1.5 rounded-lg border border-border bg-secondary text-xs font-medium hover:border-primary/30 transition-all"
            >
              Retry
            </button>
          </div>
        )}

        {renderChapter()}

        {/* Navigation — skip for chapter 10 which has its own submit */}
        {!isLastChapter && (
          <div className="flex justify-between items-center pt-10 border-t border-border mt-10">
            <button
              type="button"
              onClick={handlePrev}
              disabled={isFirstChapter}
              className="px-5 py-2.5 rounded-xl border border-border bg-secondary text-foreground text-sm font-medium hover:border-primary/30 disabled:opacity-40 disabled:cursor-not-allowed transition-all"
            >
              ← Back
            </button>
            <span className="text-xs text-muted-foreground">
              Chapter {chapters.findIndex(c => c.id === currentChapter) + 1} of {chapters.length}
            </span>
            <button
              type="button"
              onClick={handleNext}
              className="px-6 py-2.5 rounded-xl gradient-button text-primary-foreground text-sm font-heading font-semibold shadow-glow-primary hover:shadow-glow-accent transition-all"
            >
              Continue →
            </button>
          </div>
        )}
        {isLastChapter && !isFirstChapter && (
          <div className="pt-4">
            <button
              type="button"
              onClick={handlePrev}
              className="px-5 py-2.5 rounded-xl border border-border bg-secondary text-foreground text-sm font-medium hover:border-primary/30 transition-all"
            >
              ← Back
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
