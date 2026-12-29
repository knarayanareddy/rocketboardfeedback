import { describe, it, expect } from 'vitest';
import { computeReport } from './report';

describe('computeReport', () => {
  it('returns safe defaults for empty answers', () => {
    const report = computeReport({});
    expect(report.topBottlenecks).toEqual([]);
    expect(report.knowledgeConcentration).toEqual([]);
    expect(report.mustHaveIntegrations).toEqual([]);
    expect(report.visionScore).toBe(7);
    // avgImpact defaults to 5, no bottlenecks -> Math.round(5 * 0.6 * 10) / 10
    expect(report.frictionScore).toBe(3);
    expect(report.keyThemes.role).toBeUndefined();
    expect(report.keyThemes.companySize).toBeUndefined();
  });

  it('prefers ranked bottlenecks over selected ones', () => {
    const report = computeReport({
      3: {
        ranked_bottlenecks: ['stale_info', 'access_delays'],
        selected_bottlenecks: ['scattered_docs', 'tool_sprawl', 'stale_info', 'slow_first_pr'],
      },
    });
    expect(report.topBottlenecks).toEqual(['stale_info', 'access_delays']);
    // severity = 2 * 1.5 = 3; 5 * 0.6 + 3 * 0.4 = 4.2
    expect(report.frictionScore).toBe(4.2);
  });

  it('falls back to the first three selected bottlenecks when nothing is ranked', () => {
    const report = computeReport({
      3: {
        selected_bottlenecks: ['a', 'b', 'c', 'd'],
        impacts: { frustration: 10, time_to_productivity: 10 },
      },
    });
    expect(report.topBottlenecks).toEqual(['a', 'b', 'c']);
    // avgImpact = 10, severity = 4.5 -> 10*0.6 + 4.5*0.4 = 7.8
    expect(report.frictionScore).toBe(7.8);
  });

  it('caps the friction score at 10', () => {
    const report = computeReport({
      3: {
        impacts: { a: 10, b: 10 },
        ranked_bottlenecks: ['a', 'b', 'c', 'd', 'e', 'f', 'g'],
      },
    });
    expect(report.frictionScore).toBe(10);
  });

  it('uses stale knowledge sources first, else the first three selected sources', () => {
    expect(
      computeReport({
        4: {
          knowledge_sources: ['notion', 'slack'],
          source_freshness: { notion: 'fresh', slack: 'stale', github: 'stale' },
        },
      }).knowledgeConcentration
    ).toEqual(['slack', 'github']);

    expect(
      computeReport({
        4: { knowledge_sources: ['notion', 'slack', 'github', 'jira'] },
      }).knowledgeConcentration
    ).toEqual(['notion', 'slack', 'github']);
  });

  it('prefers ranked integrations and falls back to the first five selected', () => {
    expect(
      computeReport({
        5: {
          selected_integrations: ['github', 'slack', 'okta'],
          ranked_integrations: ['okta', 'github'],
        },
      }).mustHaveIntegrations
    ).toEqual(['okta', 'github']);

    expect(
      computeReport({
        5: { selected_integrations: ['a', 'b', 'c', 'd', 'e', 'f'] },
      }).mustHaveIntegrations
    ).toEqual(['a', 'b', 'c', 'd', 'e']);
  });

  it('uses the vision score when provided and maps key themes', () => {
    const report = computeReport({
      1: { role: 'vpe', company_size_eng: '45', work_mode: 'remote' },
      2: { productivity_metrics: ['first_pr'] },
      5: { selected_integrations: ['github'] },
      8: { vision_score: 4 },
    });
    expect(report.visionScore).toBe(4);
    expect(report.mustHaveIntegrations).toEqual(['github']);
    expect(report.keyThemes).toEqual({
      role: 'vpe',
      companySize: '45 engineers',
      workMode: 'remote',
      productivityMetrics: ['first_pr'],
    });
  });
});
