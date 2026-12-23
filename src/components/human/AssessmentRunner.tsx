'use client';
// Interactive Behavioral Assessment & Exercise Runner.
// Walks through realistic multi-round scenarios, submits to /api/human/assessments,
// reveals calibrated behavioral dimension scores, tailored development drills, and tracks progress across attempts.
import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import type { AssessmentDef, AttemptSummary } from '@/lib/human/assessments.ts';
import { CounterRoll, ScrambleText, pushToast } from '@/components/MotionEffects.tsx';

interface DebriefItem {
  scenarioId: string;
  chosenId: string;
  rationale: string;
  maxScore: boolean;
}

interface ResultPayload {
  attempt: AttemptSummary;
  debrief: DebriefItem[];
  previousScore: number | null;
  delta: number | null;
  history: AttemptSummary[];
}

function getOrCreateSessionKey(): string {
  if (typeof window === 'undefined') return 'anon';
  try {
    const existing = window.localStorage.getItem('wim_asmt_session');
    if (existing && /^[a-zA-Z0-9_-]{8,48}$/.test(existing)) return existing;
    const next = `sess_${Math.random().toString(36).slice(2, 12)}${Date.now().toString(36)}`;
    window.localStorage.setItem('wim_asmt_session', next);
    return next;
  } catch {
    return 'anon';
  }
}

export function AssessmentRunner({
  assessment,
  initialHistory,
  linkedCapabilities,
}: {
  assessment: AssessmentDef;
  initialHistory: AttemptSummary[];
  linkedCapabilities: { id: string; name: string }[];
}) {
  const startedAt = useRef<number>(Date.now());
  const [stage, setStage] = useState<'intro' | 'running' | 'result'>('intro');
  const [idx, setIdx] = useState(0);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState<ResultPayload | null>(null);
  const [history, setHistory] = useState<AttemptSummary[]>(initialHistory);

  useEffect(() => {
    const key = getOrCreateSessionKey();
    fetch(`/api/human/assessments?slug=${encodeURIComponent(assessment.slug)}&session=${encodeURIComponent(key)}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((d: { attempts?: AttemptSummary[] } | null) => {
        if (d?.attempts?.length) setHistory(d.attempts);
      })
      .catch(() => {});
  }, [assessment.slug]);

  const scenario = assessment.scenarios[idx];
  const progressPct = Math.round(((idx + (answers[scenario?.id ?? ''] ? 1 : 0)) / Math.max(1, assessment.scenarios.length)) * 100);

  function startFresh() {
    startedAt.current = Date.now();
    setAnswers({});
    setIdx(0);
    setResult(null);
    setError('');
    setStage('running');
  }

  function pickOption(scenarioId: string, optionId: string) {
    setAnswers((prev) => ({ ...prev, [scenarioId]: optionId }));
  }

  async function submitAll() {
    setBusy(true);
    setError('');
    const durationSeconds = Math.max(5, Math.round((Date.now() - startedAt.current) / 1000));
    try {
      const res = await fetch('/api/human/assessments', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          slug: assessment.slug,
          sessionKey: getOrCreateSessionKey(),
          answers,
          durationSeconds,
        }),
      });
      const data = (await res.json()) as ResultPayload & { error?: string };
      if (!res.ok || !data.attempt) {
        setError(data.error || 'Could not score your responses.');
        return;
      }
      setResult(data);
      setHistory(data.history ?? [data.attempt, ...history]);
      setStage('result');
      pushToast(`Assessment complete: ${data.attempt.score}/100 (${data.attempt.level})`, 'success');
    } catch {
      setError('Network error while submitting your responses.');
    } finally {
      setBusy(false);
    }
  }

  const allAnswered = assessment.scenarios.every((sc) => Boolean(answers[sc.id]));

  return (
    <div className="asmt-shell">
      {/* INTRO / OVERVIEW */}
      {stage === 'intro' && (
        <section className="asmt-card">
          <div className="asmt-overview-grid">
            <div>
              <h2>What this measures</h2>
              <p>{assessment.whatItMeasures}</p>
              <h3>How it works</h3>
              <p>{assessment.howItWorks}</p>
            </div>
            <div className="asmt-meta-box">
              <div className="asmt-meta-row">
                <span>Methodology</span>
                <strong>{assessment.methodology}</strong>
              </div>
              <div className="asmt-meta-row">
                <span>Instrument status</span>
                <strong className={assessment.validationStatus === 'validated' ? 'asmt-val' : 'asmt-exp'}>
                  {assessment.validationStatus === 'validated' ? 'Validated behavioral SJT' : 'Experimental lab exercise'}
                </strong>
              </div>
              <div className="asmt-meta-row">
                <span>Duration</span>
                <strong className="tnum">~{assessment.durationMinutes} minutes · {assessment.scenarios.length} rounds</strong>
              </div>
              <div className="asmt-meta-row">
                <span>Evidence tier</span>
                <strong>Observed behavioral choices</strong>
              </div>
            </div>
          </div>

          <div className="asmt-dims-preview">
            {assessment.dimensions.map((d) => (
              <div key={d.key} className="asmt-dim-chip">
                <strong>{d.label}</strong>
                <span>{d.description}</span>
              </div>
            ))}
          </div>

          <div className="asmt-start-bar">
            <button type="button" className="btn btn-orange" onClick={startFresh}>
              {history.length ? 'Retake behavioral exercise →' : 'Begin assessment →'}
            </button>
            {history.length > 0 && (
              <span className="asmt-prev-note tnum">
                Last score: <strong>{history[0].score}/100</strong> ({history[0].level}) · {history.length} attempt{history.length === 1 ? '' : 's'} recorded
              </span>
            )}
          </div>
        </section>
      )}

      {/* RUNNING SCENARIOS */}
      {stage === 'running' && scenario && (
        <section className="asmt-card">
          <div className="asmt-prog-head">
            <span className="tnum">
              Round {idx + 1} of {assessment.scenarios.length}
            </span>
            <span className="tnum">{progressPct}% complete</span>
          </div>
          <div className="m-liquid-load asmt-prog-bar" aria-hidden="true">
            <div className="asmt-prog-fill" style={{ width: `${Math.max(8, progressPct)}%` }} />
          </div>

          <div className="asmt-scenario-ctx">
            <span className="hx-eyebrow">Scenario {idx + 1}</span>
            <p>{scenario.context}</p>
            <h2>{scenario.prompt}</h2>
          </div>

          <div className="asmt-options" role="radiogroup" aria-label={scenario.prompt}>
            {scenario.options.map((opt, oIdx) => {
              const picked = answers[scenario.id] === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  role="radio"
                  aria-checked={picked}
                  className={`asmt-opt m-spot${picked ? ' is-picked' : ''}`}
                  onClick={() => pickOption(scenario.id, opt.id)}
                >
                  <span className="asmt-opt-key tnum">{String.fromCharCode(65 + oIdx)}</span>
                  <span className="asmt-opt-text">{opt.label}</span>
                </button>
              );
            })}
          </div>

          {error && <div className="pp-alert pp-alert-err">{error}</div>}

          <div className="asmt-nav-bar">
            <button
              type="button"
              className="btn btn-sm"
              disabled={idx === 0}
              onClick={() => setIdx((n) => Math.max(0, n - 1))}
            >
              ← Previous
            </button>
            {idx < assessment.scenarios.length - 1 ? (
              <button
                type="button"
                className="btn btn-ink"
                disabled={!answers[scenario.id]}
                onClick={() => setIdx((n) => Math.min(assessment.scenarios.length - 1, n + 1))}
              >
                Next round →
              </button>
            ) : (
              <button
                type="button"
                className={`btn btn-orange m-btn-prog${busy ? ' is-busy' : ''}`}
                disabled={!allAnswered || busy}
                onClick={submitAll}
              >
                <span className="m-btn-prog-label">{busy ? 'Scoring…' : 'Complete & view profile →'}</span>
              </button>
            )}
          </div>
        </section>
      )}

      {/* RESULT & DEVELOPMENT PROFILE */}
      {stage === 'result' && result && (
        <div className="pp-stack">
          <section className="asmt-card asmt-result-hero">
            <div>
              <span className="hx-eyebrow">
                Observed Behavioral Profile · {assessment.validationStatus === 'validated' ? 'Validated SJT' : 'Experimental Exercise'}
              </span>
              <h2 className="asmt-score-line tnum">
                <CounterRoll value={result.attempt.score} suffix="/100" />
                <span className="asmt-level">
                  <ScrambleText text={result.attempt.level} />
                </span>
              </h2>
              {result.delta !== null && (
                <p className="asmt-delta tnum">
                  {result.delta > 0
                    ? `+${result.delta} points vs. your previous attempt (${result.previousScore}/100).`
                    : result.delta < 0
                      ? `${result.delta} points vs. your previous attempt (${result.previousScore}/100).`
                      : `Matched your previous score (${result.previousScore}/100).`}
                </p>
              )}
              <p className="pp-muted">
                Recorded {result.attempt.durationSeconds}s · Saved to your capability development history.
              </p>
            </div>
            <div className="asmt-result-cta">
              <button type="button" className="btn" onClick={startFresh}>
                Practice again
              </button>
              <Link href="/assessments" className="btn btn-ink">
                More assessments →
              </Link>
            </div>
          </section>

          {/* Dimension Breakdown */}
          <section className="asmt-card">
            <h3>Behavioral dimension breakdown</h3>
            <div className="asmt-dim-bars">
              {assessment.dimensions.map((d) => {
                const pct = result.attempt.dimensionScores[d.key] ?? 0;
                return (
                  <div key={d.key} className="asmt-dim-row">
                    <div className="asmt-dim-head">
                      <strong>{d.label}</strong>
                      <span className="tnum">{pct}%</span>
                    </div>
                    <div className="asmt-bar-track">
                      <div className="asmt-bar-fill" style={{ width: `${pct}%` }} />
                    </div>
                    <p>{d.description}</p>
                  </div>
                );
              })}
            </div>
          </section>

          {/* Development Recommendations */}
          <section className="asmt-card">
            <h3>Targeted development drills</h3>
            <ul className="asmt-rec-list">
              {result.attempt.recommendations.map((rec, i) => (
                <li key={i}>{rec}</li>
              ))}
            </ul>
          </section>

          {/* Round-by-Round Debrief */}
          <section className="asmt-card">
            <h3>Scenario-by-scenario behavioral debrief</h3>
            <div className="asmt-debrief-list">
              {assessment.scenarios.map((sc, i) => {
                const d = result.debrief.find((x) => x.scenarioId === sc.id);
                const chosen = sc.options.find((o) => o.id === d?.chosenId);
                return (
                  <div key={sc.id} className="asmt-debrief-item">
                    <div className="asmt-debrief-top">
                      <strong>Round {i + 1}: {sc.prompt}</strong>
                      <span className={d?.maxScore ? 'asmt-val' : 'asmt-exp'}>
                        {d?.maxScore ? 'High-calibration response' : 'Growth opportunity'}
                      </span>
                    </div>
                    {chosen && <p className="asmt-chosen">Your choice: {chosen.label}</p>}
                    {d && <p className="asmt-rationale">{d.rationale}</p>}
                  </div>
                );
              })}
            </div>
          </section>
        </div>
      )}

      {/* Linked Capabilities & Roles + Attempt History */}
      <div className="asmt-bottom-grid">
        <section className="asmt-card">
          <h3>Linked human capabilities &amp; roles</h3>
          <div className="asmt-links-row">
            {linkedCapabilities.map((c) => (
              <Link key={c.id} href={`/human-jobs/capabilities/${c.id}`} className="pp-cap-link is-ess">
                {c.name}
              </Link>
            ))}
          </div>
          {assessment.relatedRoles.length > 0 && (
            <div className="asmt-roles-row">
              <span>Critical for:</span>{' '}
              {assessment.relatedRoles.map((role, i) => (
                <span key={role}>
                  {i > 0 && ' · '}
                  <Link href={`/human-jobs/roles?q=${encodeURIComponent(role)}`}>{role}</Link>
                </span>
              ))}
            </div>
          )}
        </section>

        <section className="asmt-card">
          <h3>Your progress history</h3>
          {history.length === 0 ? (
            <p className="pp-muted">
              Complete this assessment to log your baseline behavioral score and track gains over time.
            </p>
          ) : (
            <div className="asmt-hist-list tnum">
              {history.slice(0, 6).map((h, i) => (
                <div key={h.id} className="asmt-hist-row">
                  <span>Attempt #{history.length - i}</span>
                  <strong>{h.score}/100 · {h.level}</strong>
                  <span>{h.createdAt.slice(0, 10)}</span>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
