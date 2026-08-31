// Support page — what the app does, how to get help, and pointers to the
// crisis-resources and privacy pages. Reachable unauthenticated via the
// "/support" route registered in App.jsx's LEGAL_VIEWS_BY_PATH (same
// cold-load mechanism as /privacy, /terms, /crisis-resources) and linked
// from the persistent app Footer.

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

export function SupportPage({ onBack }) {
  return (
    <div style={T.page}>
      {onBack && (
        <button style={T.backBtn} onClick={onBack}>← Back</button>
      )}

      <h1 style={T.h1}>Support</h1>
      <p style={T.meta}>Help with Mind Tranceform — no account or sign-in needed to read this page</p>

      <h2 style={T.h2}>What Mind Tranceform does</h2>
      <p style={T.p}>
        Mind Tranceform generates a personalized audio meditation or hypnosis session for you —
        written fresh from what you tell it, not pulled from a fixed recording library. Choose a
        focus (sleep, stress and anxiety, confidence, and more), a voice, a background sound, and
        a length, and it writes and narrates a session built around your own words.
      </p>
      <p style={T.p}>
        It's a self-guided wellness tool for relaxation and personal development. It is not
        medical, psychological, or therapeutic treatment, and it is not a substitute for
        professional care.
      </p>

      <h2 style={T.h2}>How to get help</h2>
      <p style={T.p}>
        For account issues, billing questions, a bug you've hit, or anything else about using the
        app, email <a style={T.a} href="mailto:support@mindtranceformapp.com">support@mindtranceformapp.com</a>.
        We respond to every message.
      </p>

      <div style={T.resource}>
        <div style={T.resourceTitle}>Email support</div>
        <div>support@mindtranceformapp.com</div>
        <div style={T.resourceLinks}>
          <a style={T.linkBtn} href="mailto:support@mindtranceformapp.com">Email us</a>
        </div>
      </div>

      <h2 style={T.h2}>If you're struggling</h2>
      <p style={T.p}>
        Mind Tranceform is not a crisis service and no one at Mind Tranceform monitors your
        activity or responses in the app. If you need support beyond what this app offers, crisis
        resources are always available — no account, subscription, or check-in needed.
      </p>
      <p style={T.p}>
        See the full <a style={T.a} href="/crisis-resources">Support &amp; Crisis Resources</a> page.
      </p>

      <div style={T.warn}>
        <strong>If you're in immediate danger, call 911 or go to your nearest emergency room.</strong>
      </div>

      <h2 style={T.h2}>Privacy</h2>
      <p style={T.p}>
        For how we handle your data, see the <a style={T.a} href="/privacy">Privacy Policy</a>.
      </p>
    </div>
  );
}
