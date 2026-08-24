// Always-on crisis resources page. Replaces the old triggered PHQ-9 item-9
// safety card (removed — see Discussions/code-prompts/phq8-conversion-crisis-card-item9-purge.md).
//
// Deliberately static: no auth, no network calls, no data collection. Must
// render even if the backend is fully down — that's the whole point of it
// existing outside the assessment flow. Reachable unauthenticated via the
// "/crisis-resources" route registered in App.jsx's LEGAL_VIEWS_BY_PATH
// (same cold-load mechanism as /privacy, /terms, /clinical-disclaimer) and
// linked from the persistent app Footer.
//
// The "no one monitors your activity" line is a deliberate, load-bearing
// disclosure — it is the honest statement that there is no human in the
// loop here. Do not soften it.

const T = {
  page:    { fontFamily: "Georgia, serif", maxWidth: 860, margin: "0 auto", padding: "40px 24px 80px", color: "#1a1a1a", lineHeight: 1.7, background: "#fff", minHeight: "100vh" },
  h1:      { fontSize: "2em", borderBottom: "2px solid #07091a", paddingBottom: 12, marginBottom: 0 },
  meta:    { color: "#555", fontSize: "0.9em", marginBottom: "2em", marginTop: "0.5em" },
  h2:      { fontSize: "1.25em", marginTop: "2em", color: "#07091a" },
  p:       { margin: "0.75em 0" },
  a:       { color: "#6b21a8" },
  hi:      { background: "#f5f0ff", borderLeft: "4px solid #6b21a8", padding: "14px 18px", margin: "1.5em 0", borderRadius: "0 6px 6px 0" },
  warn:    { background: "#fff7ed", borderLeft: "4px solid #c2410c", padding: "14px 18px", margin: "1.5em 0", borderRadius: "0 6px 6px 0" },
  resource:{ background: "#f5f0ff", border: "1px solid rgba(107,33,168,0.15)", borderRadius: 10, padding: "16px 20px", margin: "1em 0" },
  resourceTitle: { fontSize: "1.05em", fontWeight: "bold", marginBottom: "0.3em" },
  resourceLinks: { display: "flex", flexWrap: "wrap", gap: "0.75em", marginTop: "0.5em" },
  linkBtn: { display: "inline-block", background: "#6b21a8", color: "#fff", textDecoration: "none", padding: "0.5em 1em", borderRadius: 8, fontSize: "0.9em" },
  backBtn: { background: "none", border: "none", color: "#6b21a8", cursor: "pointer", fontFamily: "inherit", fontSize: "0.95em", padding: "0 0 1.5rem", textDecoration: "underline" },
};

export function CrisisResourcesPage({ onBack }) {
  return (
    <div style={T.page}>
      {onBack && (
        <button style={T.backBtn} onClick={onBack}>← Back</button>
      )}

      <h1 style={T.h1}>Support &amp; Crisis Resources</h1>
      <p style={T.meta}>Available any time — no account or sign-in needed</p>

      <div style={T.hi}>
        If you're struggling, you don't have to go through it alone.
      </div>

      <div style={T.resource}>
        <div style={T.resourceTitle}>988 Suicide &amp; Crisis Lifeline</div>
        <div>Call or text 988, available 24/7.</div>
        <div style={T.resourceLinks}>
          <a style={T.linkBtn} href="tel:988">Call 988</a>
          <a style={T.linkBtn} href="sms:988">Text 988</a>
        </div>
      </div>

      <div style={T.resource}>
        <div style={T.resourceTitle}>Veterans Crisis Line</div>
        <div>Call 988 then press 1, or text 838255.</div>
        <div style={T.resourceLinks}>
          <a style={T.linkBtn} href="tel:988">Call 988 (then press 1)</a>
          <a style={T.linkBtn} href="sms:838255">Text 838255</a>
        </div>
      </div>

      <div style={T.resource}>
        <div style={T.resourceTitle}>Crisis Text Line</div>
        <div>Text HOME to 741741.</div>
        <div style={T.resourceLinks}>
          <a style={T.linkBtn} href="sms:741741">Text 741741</a>
        </div>
      </div>

      <p style={T.p}>
        Mind Tranceform is a self-guided wellness tool. It is not a crisis service, it is not a substitute for
        professional care, and no one at Mind Tranceform monitors your activity or responses in the app.
      </p>

      <div style={T.warn}>
        <strong>If you're in immediate danger, call 911 or go to your nearest emergency room.</strong>
      </div>
    </div>
  );
}
