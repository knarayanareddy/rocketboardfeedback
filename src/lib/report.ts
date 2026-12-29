import type { ChapterAnswers, InsightReport } from '@/types/feedback';

export function computeReport(answers: Record<number, ChapterAnswers>): InsightReport {
  const ch3 = answers[3] || {};
  const ch4 = answers[4] || {};
  const ch5 = answers[5] || {};
  const ch8 = answers[8] || {};
  const ch1 = answers[1] || {};
  const ch2 = answers[2] || {};

  const impacts = (ch3.impacts as Record<string, number>) || {};
  const impactValues = Object.values(impacts);
  const avgImpact = impactValues.length > 0
    ? impactValues.reduce((a, b) => a + b, 0) / impactValues.length
    : 5;

  const ranked = (ch3.ranked_bottlenecks as string[]) || [];
  const selected = (ch3.selected_bottlenecks as string[]) || [];
  const topBottlenecks = ranked.length > 0 ? ranked : selected.slice(0, 3);

  const bottleneckSeverity = topBottlenecks.length * 1.5;
  const frictionScore = Math.min(10, Math.round(((avgImpact * 0.6 + bottleneckSeverity * 0.4)) * 10) / 10);

  const sourceFreshness = (ch4.source_freshness as Record<string, string>) || {};
  const staleSources = Object.entries(sourceFreshness)
    .filter(([, v]) => v === 'stale')
    .map(([k]) => k);
  const knowledgeConcentration = staleSources.length > 0
    ? staleSources
    : ((ch4.knowledge_sources as string[]) || []).slice(0, 3);

  const mustHaveIntegrations = (ch5.ranked_integrations as string[])
    || ((ch5.selected_integrations as string[]) || []).slice(0, 5);
  const visionScore = (ch8.vision_score as number) || 7;

  return {
    topBottlenecks,
    knowledgeConcentration,
    mustHaveIntegrations,
    visionScore,
    frictionScore,
    keyThemes: {
      role: ch1.role as string | undefined,
      companySize: ch1.company_size_eng ? `${ch1.company_size_eng as string} engineers` : undefined,
      workMode: ch1.work_mode as string | undefined,
      productivityMetrics: ch2.productivity_metrics as string[] | undefined,
    },
  };
}
