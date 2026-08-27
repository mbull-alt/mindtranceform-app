import { useEffect, useState } from "react";
import { S, StarField, Logo } from "./App.jsx";
import { posthog } from "./lib/posthog";

// ─── PHQ-8 / GAD-7 — validated clinical screening instruments ────────────────
// Wired to mindtranceform-backend:
//   POST /clinical-assessments
//   GET  /clinical-assessments/status
//   GET  /progress (clinicalAssessmentTrend field)
// Item text/stem/answer scale/attribution all come from the backend
// (GET /clinical-assessments/status) so this file never hardcodes or
// rewords the instruments.
//
// PHQ-8 (not PHQ-9): item 9, the suicidal-ideation item, was removed from
// the app entirely per Discussions/code-prompts/phq8-conversion-crisis-card-item9-purge.md.
// There is no triggered safety card here anymore — crisis resources are a
// persistent, always-reachable page (see CrisisResourcesPage.jsx) rather
// than something shown only in response to a specific answer.

const MAX_SCORE = { phq8: 24, gad7: 21 };
const INSTRUMENT_LABEL = { phq8: "PHQ-8", gad7: "GAD-7" };
const INSTRUMENT_SUBLABEL = { phq8: "depression screening", gad7: "anxiety screening" };

// ─── Answer picker for one question ───────────────────────────────────────────
function AnswerOptions({ answerScale, value, onSelect }) {
  return (
    <div style={{ display: "grid", gap: "0.6rem" }} role="radiogroup">
      {answerScale.map((opt) => {
        const selected = value === opt.value;
        return (
          <div
            key={opt.value}
            role="radio"
            aria-checked={selected}
            tabIndex={0}
            onClick={() => onSelect(opt.value)}
            onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); onSelect(opt.value); } }}
            style={{
              display: "flex", alignItems: "center", gap: "0.85rem",
              background: selected ? "rgba(168,216,200,0.08)" : "rgba(255,255,255,0.06)",
              border: selected ? "0.5px solid #a8d8c8" : "0.5px solid rgba(255,255,255,0.1)",
              borderRadius: 12, padding: "0.85rem 1rem", cursor: "pointer", userSelect: "none",
            }}
          >
            <span style={{ fontSize: "0.92rem", color: "#e8e6f0" }}>{opt.label}</span>
            <span style={{
              marginLeft: "auto", width: 18, height: 18, borderRadius: "50%",
              border: selected ? "none" : "1.5px solid rgba(255,255,255,0.2)",
              background: selected ? "#a8d8c8" : "transparent",
              display: "flex", alignItems: "center", justifyContent: "center", fontSize: 10, color: "#07091a", flexShrink: 0,
            }}>{selected ? "✓" : ""}</span>
          </div>
        );
      })}
    </div>
  );
}

function computeInitialPhase(caStatus) {
  if (!caStatus) return "intro";
  const neitherTaken = !caStatus.phq8.hasTaken && !caStatus.gad7.hasTaken;
  if (neitherTaken) return "intro";
  if (caStatus.phq8.shouldOffer) return "phq8";
  if (caStatus.gad7.shouldOffer) return "gad7";
  return "done";
}

// ─── Assessment screen: intro → PHQ-8 → GAD-7 → done ─────────────────────────
// Baseline offered once (post-onboarding); re-offered per instrument every 14
// days via the caller's banner. Skippable at any point.
export function ClinicalAssessmentScreen({ content, caStatus, onSubmit, onDone, onSkip, footer, modal, initialDraft, onProgress }) {
  // initialDraft (if present) resumes an in-progress attempt saved before the tab
  // was backgrounded/reloaded — see the mt_session_state draft mechanism in App.jsx.
  // Only phase/qIndex/answers are resumable; a submission already in flight when the
  // tab died still has to be re-answered, which is an acceptable, rare edge case.
  const [phase, setPhase] = useState(() => initialDraft?.phase ?? computeInitialPhase(caStatus));
  const [qIndex, setQIndex] = useState(() => initialDraft?.qIndex ?? 0);
  const [phq8Answers, setPhq8Answers] = useState(() => initialDraft?.phq8Answers ?? {});
  const [gad7Answers, setGad7Answers] = useState(() => initialDraft?.gad7Answers ?? {});
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState("");
  const [lastResult, setLastResult] = useState(null); // { instrument, totalScore, severityBand } for the "done" screen

  const isBaseline = !caStatus?.phq8?.hasTaken && !caStatus?.gad7?.hasTaken;

  // Belt-and-braces defense against PostHog autocapture picking up assessment
  // question/answer text: `ph-no-capture` (below, on the card wrapper) excludes
  // this screen's DOM from $el_text collection, and disabling autocapture
  // entirely for the lifetime of this component means even a future refactor
  // that drops the class can't silently reopen the leak. Restored on unmount —
  // this screen is reached via view-state navigation, not a URL route, so
  // mount/unmount is the closest equivalent to "route enter/exit" here.
  useEffect(() => {
    posthog.set_config({ autocapture: false });
    return () => posthog.set_config({ autocapture: true });
  }, []);

  // Report in-progress draft state up to the parent on every change so it can be
  // persisted (mt_session_state) if the tab backgrounds mid-assessment. Nothing to
  // resume once we're back on the intro screen or finished.
  useEffect(() => {
    if (!onProgress) return;
    if (phase === "phq8" || phase === "gad7") {
      onProgress({ phase, qIndex, phq8Answers, gad7Answers });
    } else {
      onProgress(null);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, qIndex, phq8Answers, gad7Answers]);

  function advancePastPhq8() {
    if (caStatus?.gad7?.shouldOffer) {
      setPhase("gad7");
      setQIndex(0);
    } else {
      setPhase("done");
    }
  }

  async function submitInstrument(instrument, answers) {
    setSubmitting(true);
    setSubmitError("");
    try {
      const res = await onSubmit(instrument, answers);
      setLastResult({ instrument, totalScore: res.totalScore, severityBand: res.severityBand });
      if (instrument === "phq8") {
        advancePastPhq8();
      } else {
        setPhase("done");
      }
    } catch (e) {
      setSubmitError("Couldn't save your answers. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  function selectAnswer(instrument, qId, value) {
    const items = instrument === "phq8" ? content.phq8Items : content.gad7Items;
    const answers = instrument === "phq8" ? phq8Answers : gad7Answers;
    const setAnswers = instrument === "phq8" ? setPhq8Answers : setGad7Answers;
    const nextAnswers = { ...answers, [qId]: value };
    setAnswers(nextAnswers);

    if (qIndex < items.length - 1) {
      setQIndex((i) => i + 1);
    } else {
      submitInstrument(instrument, nextAnswers);
    }
  }

  function goBackQuestion() {
    if (qIndex > 0) setQIndex((i) => i - 1);
  }

  // ph-no-capture on the card wrapper excludes this entire screen — every
  // phase (intro/questions/done, including the severity-band result text) —
  // from PostHog autocapture's $el_text collection, regardless of what markup
  // gets added inside it later.
  const wrap = (children) => (
    <div style={S.root}>
      <StarField />
      <div style={S.wrap}>
        <Logo />
        <div style={S.card} className="ph-no-capture">{children}</div>
        {footer}
      </div>
      {modal}
    </div>
  );

  if (phase === "intro") {
    return wrap(
      <>
        <div style={{ fontSize: "1.3rem", fontWeight: 300, marginBottom: "0.75rem" }}>Track how you're doing</div>
        <div style={{ fontSize: "0.9rem", color: "#c8c5d8", lineHeight: 1.7, marginBottom: "1.5rem" }}>
          This app uses two standard, validated wellness questionnaires (PHQ-8 and GAD-7) so you can track how
          you're doing over time. Takes about 2 minutes. You can skip this.
        </div>
        <div style={S.row}>
          <button style={S.btn} onClick={onSkip}>Skip for now</button>
          <button
            style={{ ...S.btnPrimary, opacity: content.phq8Items?.length ? 1 : 0.5 }}
            disabled={!content.phq8Items?.length}
            onClick={() => { setPhase("phq8"); setQIndex(0); }}
          >Start →</button>
        </div>
        {!content.phq8Items?.length && (
          <div style={{ fontSize: "0.75rem", color: "#8a879e", textAlign: "center", marginTop: "0.75rem" }}>
            Couldn't load the questionnaire right now — please try again shortly.
          </div>
        )}
        <div style={{ fontSize: "0.68rem", color: "#8a879e", lineHeight: 1.6, marginTop: "1.5rem", textAlign: "center" }}>
          {content.attribution}
        </div>
      </>
    );
  }

  if (phase === "phq8" || phase === "gad7") {
    const instrument = phase;
    const items = instrument === "phq8" ? content.phq8Items : content.gad7Items;
    const answers = instrument === "phq8" ? phq8Answers : gad7Answers;
    const item = items[qIndex];

    if (!item) {
      return wrap(
        <>
          <div style={S.errorBox}>Couldn't load the questionnaire. Please go back and try again.</div>
          <button style={{ ...S.resetBtn, marginTop: "0.5rem" }} onClick={onSkip}>← Back to home</button>
        </>
      );
    }

    return wrap(
      <>
        <div style={S.progressBar}>
          <div style={{ ...S.progressFill, width: `${((qIndex + 1) / items.length) * 100}%` }} />
        </div>
        <div style={S.stepLabel}>{INSTRUMENT_LABEL[instrument]} — Question {qIndex + 1} of {items.length}</div>
        <div style={{ fontSize: "0.82rem", color: "#8a879e", marginBottom: "1rem" }}>{content.stem}</div>
        <div style={S.stepQ}>{item.text}</div>
        <AnswerOptions
          answerScale={content.answerScale}
          value={answers[item.id]}
          onSelect={(v) => !submitting && selectAnswer(instrument, item.id, v)}
        />
        {submitError && <div style={{ ...S.errorBox, marginTop: "1rem" }}>{submitError}</div>}
        <div style={S.row}>
          <button style={S.btn} onClick={qIndex === 0 ? onSkip : goBackQuestion} disabled={submitting}>
            {qIndex === 0 ? "Skip for now" : "← Back"}
          </button>
          {/* Explicit forward action on the last question after a failed save —
              don't rely on the user realizing that re-tapping the same answer retries. */}
          {submitError && qIndex === items.length - 1 && answers[item.id] !== undefined && (
            <button style={S.btnPrimary} onClick={() => submitInstrument(instrument, answers)} disabled={submitting}>
              Try again →
            </button>
          )}
        </div>
        {submitting && <div style={{ fontSize: "0.78rem", color: "#8a879e", textAlign: "center", marginTop: "0.75rem" }}>Saving…</div>}
        <div style={{ fontSize: "0.68rem", color: "#8a879e", lineHeight: 1.6, marginTop: "1.5rem", textAlign: "center" }}>
          {content.attribution}
        </div>
      </>
    );
  }

  // phase === "done"
  return wrap(
    <>
      <div style={{ fontSize: "1.3rem", fontWeight: 300, marginBottom: "0.75rem" }}>
        {isBaseline ? "Thanks — you're all set" : "Thanks for checking in"}
      </div>
      <div style={{ fontSize: "0.9rem", color: "#c8c5d8", lineHeight: 1.7, marginBottom: "1.5rem" }}>
        Your answers are saved. We'll check in again in a couple of weeks so you can see how things are trending.
      </div>
      {lastResult && (
        <div style={{ ...S.infoBox, marginBottom: "1.5rem" }}>
          <div style={{ fontSize: "0.85rem", color: "#e8e6f0" }}>
            {INSTRUMENT_LABEL[lastResult.instrument]} — your score this time: <span style={{ color: "#a8d8c8" }}>{lastResult.totalScore}</span>
          </div>
          <div style={{ fontSize: "0.75rem", color: "#8a879e", marginTop: "0.5rem", lineHeight: 1.5 }}>
            This is not a diagnosis. If your answers concern you, <a href="/crisis-resources" style={{ color: "#a8d8c8" }}>crisis resources are always available</a>.
          </div>
        </div>
      )}
      <div style={S.row}>
        <button style={S.btn} onClick={() => onDone("home")}>Back to home</button>
        <button style={S.btnPrimary} onClick={() => onDone("progress")}>View your progress →</button>
      </div>
    </>
  );
}

// ─── Lightweight dependency-free sparkline ────────────────────────────────────
function Sparkline({ points, max, color }) {
  if (!points.length) return null;
  const w = 280, h = 56, pad = 8;
  const xStep = points.length > 1 ? (w - pad * 2) / (points.length - 1) : 0;
  const y = (v) => h - pad - (v / max) * (h - pad * 2);
  const coords = points.map((v, i) => `${pad + i * xStep},${y(v)}`).join(" ");
  return (
    <svg width="100%" height={h} viewBox={`0 0 ${w} ${h}`} preserveAspectRatio="none" style={{ display: "block" }}>
      {points.length > 1 && <polyline points={coords} fill="none" stroke={color} strokeWidth="2" />}
      {points.map((v, i) => <circle key={i} cx={pad + i * xStep} cy={y(v)} r="3" fill={color} />)}
    </svg>
  );
}

function trendSentence(instrument, entries) {
  if (entries.length < 2) return null;
  const prev = entries[entries.length - 2].totalScore;
  const last = entries[entries.length - 1].totalScore;
  const label = INSTRUMENT_LABEL[instrument];
  if (last < prev) return `Your score this time: ${last} — lower than your last check-in (${prev}).`;
  if (last > prev) return `Your score this time: ${last} — higher than your last check-in (${prev}).`;
  return `Your score this time: ${last} — same as your last ${label} check-in.`;
}

function InstrumentTrendCard({ instrument, entries, onStartAssessment }) {
  if (!entries || entries.length === 0) {
    return (
      <div style={{ ...S.infoBox, marginBottom: "1.25rem" }}>
        <div style={{ color: "#e8e6f0", fontSize: "0.92rem", marginBottom: "0.4rem" }}>
          {INSTRUMENT_LABEL[instrument]} <span style={{ color: "#8a879e", fontSize: "0.75rem" }}>· {INSTRUMENT_SUBLABEL[instrument]}</span>
        </div>
        <div style={{ marginBottom: "0.85rem" }}>You haven't taken a {INSTRUMENT_LABEL[instrument]} check-in yet.</div>
        <button style={{ ...S.btnPrimary, padding: "0.55rem 1.1rem", fontSize: "0.82rem" }} onClick={onStartAssessment}>
          Take a 2-minute check-in →
        </button>
      </div>
    );
  }

  const latest = entries[entries.length - 1];
  const points = entries.map((e) => e.totalScore);
  const sentence = trendSentence(instrument, entries);

  return (
    <div style={{ ...S.card, marginBottom: "1.25rem", padding: "1.5rem" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", marginBottom: "0.75rem" }}>
        <div style={{ color: "#e8e6f0", fontSize: "0.92rem" }}>
          {INSTRUMENT_LABEL[instrument]} <span style={{ color: "#8a879e", fontSize: "0.75rem" }}>· {INSTRUMENT_SUBLABEL[instrument]}</span>
        </div>
        <div style={{ color: "#a8d8c8", fontSize: "0.8rem" }}>{latest.totalScore} / {MAX_SCORE[instrument]}</div>
      </div>
      <Sparkline points={points} max={MAX_SCORE[instrument]} color="#a8d8c8" />
      {sentence && <div style={{ fontSize: "0.8rem", color: "#8a879e", marginTop: "0.75rem", lineHeight: 1.6 }}>{sentence}</div>}
    </div>
  );
}

// ─── Progress screen ───────────────────────────────────────────────────────────
// Displays clinicalAssessmentTrend alongside the existing selfAssessmentTrend
// (read-only here — no self-assessment submission UI is added or modified).
export function ProgressScreen({ data, loading, onBack, onStartAssessment, footer, modal }) {
  return (
    <div style={S.root}>
      <StarField />
      <div style={S.wrap}>
        <Logo />
        <div style={S.card}>
          <div style={{ fontSize: "1.3rem", fontWeight: 300, marginBottom: "1.25rem" }}>Your Progress</div>

          {loading && (
            <div style={{ color: "#8a879e", textAlign: "center", padding: "2rem 0" }}>
              <div style={{ fontSize: "1.4rem", animation: "spin 1s linear infinite", display: "inline-block" }}>◌</div>
              <div style={{ marginTop: "0.5rem", fontSize: "0.85rem" }}>Loading your progress…</div>
            </div>
          )}

          {!loading && data && (
            <>
              <div style={{ display: "flex", gap: "0.75rem", marginBottom: "1.5rem" }}>
                <div style={{ flex: 1, background: "rgba(255,255,255,0.04)", border: "0.5px solid rgba(255,255,255,0.1)", borderRadius: 14, padding: "1rem", textAlign: "center" }}>
                  <div style={{ fontSize: "1.6rem", color: "#a8d8c8" }}>{data.currentStreak}</div>
                  <div style={{ fontSize: "0.7rem", color: "#8a879e", textTransform: "uppercase", letterSpacing: "0.1em" }}>Current streak</div>
                </div>
                <div style={{ flex: 1, background: "rgba(255,255,255,0.04)", border: "0.5px solid rgba(255,255,255,0.1)", borderRadius: 14, padding: "1rem", textAlign: "center" }}>
                  <div style={{ fontSize: "1.6rem", color: "#c9a8d8" }}>{data.totalSessions}</div>
                  <div style={{ fontSize: "0.7rem", color: "#8a879e", textTransform: "uppercase", letterSpacing: "0.1em" }}>Total sessions</div>
                </div>
              </div>

              <div style={{ fontSize: "0.7rem", letterSpacing: "0.2em", textTransform: "uppercase", color: "#8a879e", marginBottom: "0.85rem" }}>
                Wellness check-ins
              </div>
              <InstrumentTrendCard instrument="phq8" entries={data.clinicalAssessmentTrend?.phq8} onStartAssessment={onStartAssessment} />
              <InstrumentTrendCard instrument="gad7" entries={data.clinicalAssessmentTrend?.gad7} onStartAssessment={onStartAssessment} />
              {(data.clinicalAssessmentTrend?.phq8?.length > 0 || data.clinicalAssessmentTrend?.gad7?.length > 0) && (
                <div style={{ fontSize: "0.75rem", color: "#8a879e", marginBottom: "1.25rem", lineHeight: 1.5 }}>
                  These scores are not a diagnosis. If your answers concern you, <a href="/crisis-resources" style={{ color: "#a8d8c8" }}>crisis resources are always available</a>.
                </div>
              )}

              {data.selfAssessmentTrend && data.selfAssessmentTrend.length > 0 && (
                <div style={{ ...S.infoBox, marginTop: "0.25rem" }}>
                  <div style={{ color: "#e8e6f0", fontSize: "0.85rem", marginBottom: "0.4rem" }}>Wellness score trend</div>
                  {data.selfAssessmentTrend.length} entries recorded.
                </div>
              )}
            </>
          )}

          {!loading && !data && (
            <div style={{ color: "#8a879e", textAlign: "center", padding: "2rem 0" }}>Couldn't load your progress right now.</div>
          )}
        </div>
        <button style={S.resetBtn} onClick={onBack}>← Back to home</button>
        {footer}
      </div>
      {modal}
    </div>
  );
}
