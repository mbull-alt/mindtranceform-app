import { useEffect, useRef, useState } from "react";

// Per-account device limit (backend: lib/deviceLimit.js).
//
// The device ID lives in localStorage and goes to the backend as X-Device-Id.
// The backend also sets a device_id cookie as a fallback for webviews that
// lose localStorage, so calls that identify the device use credentials:
// "include". If there's no stored ID we send none, so the cookie (if any) is
// used and the backend returns the ID to store.

const DEVICE_KEY = "mt_device_id";
const DEVICE_ID_RE = /^[A-Za-z0-9-]{16,64}$/;

export function getDeviceId() {
  try {
    const id = localStorage.getItem(DEVICE_KEY);
    return id && DEVICE_ID_RE.test(id) ? id : null;
  } catch {
    return null;
  }
}

export function rememberDeviceId(id) {
  if (typeof id !== "string" || !DEVICE_ID_RE.test(id)) return;
  try { localStorage.setItem(DEVICE_KEY, id); } catch {}
}

// The backend allows credentials only for an allowlist of origins (server.js,
// CREDENTIAL_ORIGINS); everyone else gets "*", and a browser rejects a "*"
// response to a credentialed request. So ask for credentials (the cookie
// fallback) only on those origins. White-label domains and preview URLs rely
// on the X-Device-Id header alone. Keep this list in step with the backend's.
const CREDENTIAL_ORIGINS = [
  "https://app.mindtranceformapp.com",
  ...String(import.meta.env.VITE_CORS_CREDENTIAL_ORIGINS || "").split(","),
].map((o) => o.trim().replace(/\/+$/, "")).filter(Boolean);

export function deviceCredentials() {
  try {
    return CREDENTIAL_ORIGINS.includes(window.location.origin) ? "include" : "omit";
  } catch {
    return "omit";
  }
}

export function deviceHeaders() {
  const id = getDeviceId();
  return id ? { "X-Device-Id": id } : {};
}

function lastUsedText(iso) {
  if (!iso) return "Last used: unknown";
  const then = new Date(iso);
  const days = Math.floor((Date.now() - then.getTime()) / 86400000);
  if (days <= 0) return "Last used today";
  if (days === 1) return "Last used yesterday";
  if (days < 30) return `Last used ${days} days ago`;
  return `Last used ${then.toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" })}`;
}

async function removeDeviceRequest({ backendUrl, getToken, id }) {
  const token = await getToken();
  const res = await fetch(`${backendUrl}/account/devices/${encodeURIComponent(id)}`, {
    method: "DELETE",
    headers: { Authorization: `Bearer ${token}`, ...deviceHeaders() },
    credentials: deviceCredentials(),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.message || "Couldn't remove that device. Please try again.");
  return data;
}

const listStyle = { listStyle: "none", padding: 0, margin: "0 0 1rem" };
const rowStyle = {
  display: "flex", alignItems: "center", gap: "0.75rem",
  background: "rgba(255,255,255,0.04)", border: "0.5px solid rgba(255,255,255,0.1)",
  borderRadius: 12, padding: "0.85rem 1rem", marginBottom: "0.6rem",
};
const headingStyle = { fontSize: "1.3rem", fontWeight: 300, margin: "0 0 0.75rem", color: "#e8e6f0", outline: "none" };
const bodyStyle = { fontSize: "0.9rem", color: "#c8c5d8", lineHeight: 1.65, margin: "0 0 1.25rem" };
const smallStyle = { fontSize: "0.78rem", color: "#a9a6bd", lineHeight: 1.6 };

function DeviceList({ S, devices, busyId, onRemove, label }) {
  if (!devices.length) return <p style={smallStyle}>No other devices are signed in.</p>;
  return (
    <ul style={listStyle} aria-label={label}>
      {devices.map((d) => {
        const when = lastUsedText(d.last_seen_at);
        return (
          <li key={d.id} style={rowStyle}>
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ fontSize: "0.92rem", color: "#e8e6f0" }}>
                {d.label}{d.is_current ? " (this device)" : ""}
              </div>
              <div style={smallStyle}>
                {d.last_seen_at ? <time dateTime={d.last_seen_at}>{when}</time> : when}
              </div>
            </div>
            {d.is_current ? (
              <span style={smallStyle}>This device</span>
            ) : (
              <button
                type="button"
                style={{ ...S.btn, flex: "0 0 auto", padding: "0.55rem 0.9rem" }}
                onClick={() => onRemove(d)}
                disabled={!!busyId}
                aria-label={`Remove ${d.label}, ${when.toLowerCase()}`}
              >
                {busyId === d.id ? "Removing…" : "Remove"}
              </button>
            )}
          </li>
        );
      })}
    </ul>
  );
}

// Full-screen gate. Types:
//   limit        — /auth/verify said device_limit_reached; pick one to remove.
//   revoked      — this device was removed; sign in again.
//   unregistered — a paid call didn't recognise this device; confirm it.
//   blocked      — any other refusal from /auth/verify, shown with its message.
export function DeviceGate({ S, gate, backendUrl, getToken, onRecheck, onSignIn, onSignOut }) {
  const headingRef = useRef(null);
  const [busyId, setBusyId] = useState(null);
  const [checking, setChecking] = useState(false);
  const [error, setError] = useState("");
  const [status, setStatus] = useState("");

  // Move focus to the heading whenever the screen changes, so keyboard and
  // screen-reader users land on the explanation, not on an empty page.
  useEffect(() => { headingRef.current?.focus(); }, [gate.type]);

  async function remove(device) {
    setBusyId(device.id);
    setError("");
    setStatus(`Removing ${device.label}…`);
    try {
      await removeDeviceRequest({ backendUrl, getToken, id: device.id });
      setStatus(`${device.label} removed. Checking this device…`);
      const outcome = await onRecheck();
      if (outcome !== "ok") setStatus("");
    } catch (e) {
      setError(e.message);
      setStatus("");
    } finally {
      setBusyId(null);
    }
  }

  async function recheck() {
    setChecking(true);
    setError("");
    const outcome = await onRecheck();
    setChecking(false);
    if (outcome === "error") setError("We couldn't confirm this device. Check your connection and try again.");
  }

  let title, body, content;
  if (gate.type === "limit") {
    const n = gate.limit || 3;
    title = "Too many devices";
    body = `Your account is signed in on ${n} ${n === 1 ? "device" : "devices"}. Remove one to use this device.`;
    content = (
      <>
        <DeviceList S={S} devices={gate.devices || []} busyId={busyId} onRemove={remove} label="Devices signed in to your account" />
        <p style={smallStyle}>
          A device you remove is signed out of Mind Tranceform. Devices you haven't used for 30 days drop off this list on their own.
        </p>
      </>
    );
  } else if (gate.type === "revoked") {
    title = "This device was removed from your account";
    body = "It was removed from the list of devices on your account. Sign in again to keep using Mind Tranceform here.";
    content = (
      <button type="button" style={{ ...S.btnPrimary, width: "100%" }} onClick={onSignIn}>Sign in</button>
    );
  } else if (gate.type === "unregistered") {
    title = "Confirm this device";
    body = "We need to confirm this device before you continue. Your saved sessions aren't affected.";
    content = (
      <button type="button" style={{ ...S.btnPrimary, width: "100%" }} onClick={recheck} disabled={checking}>
        {checking ? "Checking…" : "Continue"}
      </button>
    );
  } else {
    title = "We couldn't open your account on this device";
    body = gate.message || "Please try again, or email support@mindtranceformapp.com.";
    content = (
      <button type="button" style={{ ...S.btnPrimary, width: "100%" }} onClick={recheck} disabled={checking}>
        {checking ? "Checking…" : "Try again"}
      </button>
    );
  }

  return (
    <div style={S.root}>
      <main style={S.wrap} aria-labelledby="device-gate-title">
        <div style={{ ...S.card, marginTop: "3rem" }}>
          <h1 id="device-gate-title" ref={headingRef} tabIndex={-1} style={headingStyle}>{title}</h1>
          <p style={bodyStyle}>{body}</p>
          <div role="alert" style={error ? { ...S.errorBox } : { display: "none" }}>{error}</div>
          <div role="status" aria-live="polite" style={status ? smallStyle : { position: "absolute", left: -9999 }}>{status}</div>
          {content}
          {gate.type !== "revoked" && (
            <button
              type="button"
              onClick={onSignOut}
              style={{ ...S.btn, width: "100%", marginTop: "0.75rem", border: "none", textDecoration: "underline", color: "#a9a6bd" }}
            >
              Sign out instead
            </button>
          )}
        </div>
      </main>
    </div>
  );
}

// Account settings → "Your devices".
export function DevicesSection({ S, backendUrl, getToken }) {
  const headingRef = useRef(null);
  const [state, setState] = useState({ loading: true, devices: [], limit: 3, error: "" });
  const [busyId, setBusyId] = useState(null);
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");

  async function load() {
    try {
      const token = await getToken();
      const res = await fetch(`${backendUrl}/account/devices`, {
        headers: { Authorization: `Bearer ${token}`, ...deviceHeaders() },
        credentials: deviceCredentials(),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.message || "Couldn't load your devices.");
      setState({ loading: false, devices: data.devices || [], limit: data.limit || 3, error: "" });
    } catch (e) {
      setState((s) => ({ ...s, loading: false, error: e.message }));
    }
  }

  useEffect(() => { load(); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, []);

  async function remove(device) {
    setBusyId(device.id);
    setError("");
    setStatus("");
    try {
      await removeDeviceRequest({ backendUrl, getToken, id: device.id });
      setStatus(`${device.label} removed.`);
      await load();
      headingRef.current?.focus(); // the button that had focus is gone
    } catch (e) {
      setError(e.message);
    } finally {
      setBusyId(null);
    }
  }

  return (
    <section style={{ ...S.card, marginTop: "0.75rem" }} aria-labelledby="your-devices-title">
      <h2 id="your-devices-title" ref={headingRef} tabIndex={-1} style={{ fontSize: "1rem", fontWeight: 300, margin: "0 0 0.4rem", color: "#e8e6f0", outline: "none" }}>
        Your devices
      </h2>
      <p style={{ ...smallStyle, margin: "0 0 1rem" }}>
        Your account can be signed in on up to {state.limit} devices at once. Devices you haven't used for 30 days drop off on their own.
      </p>
      <div role="status" aria-live="polite" style={status ? { ...smallStyle, color: "#a8d8c8", marginBottom: "0.75rem" } : { position: "absolute", left: -9999 }}>{status}</div>
      <div role="alert" style={error || state.error ? { ...S.errorBox, fontSize: "0.82rem" } : { display: "none" }}>{error || state.error}</div>
      {state.loading
        ? <p style={smallStyle}>Loading devices…</p>
        : <DeviceList S={S} devices={state.devices} busyId={busyId} onRemove={remove} label="Devices signed in to your account" />}
    </section>
  );
}
