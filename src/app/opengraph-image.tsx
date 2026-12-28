import { ImageResponse } from "next/og";

export const alt = "Feedbaq: run your whole shop from one app, with AI review decisions";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function Image() {
  const rows: [string, string, string][] = [["Escalate now", "#dc2626", "Allergic reaction. I want a refund."], ["Reply", "#d97706", "Booked for 9:00, seen at 10:30."], ["Thank", "#16a34a", "Best facial I have had."]];
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "center", padding: 80, background: "linear-gradient(135deg,#eef2ff,#f5f3ff)", color: "#0f172a" }}>
        <div style={{ display: "flex", fontSize: 40, fontWeight: 700, color: "#4f46e5" }}>feedbaq</div>
        <div style={{ display: "flex", fontSize: 62, fontWeight: 800, marginTop: 20, lineHeight: 1.05 }}>Run your whole shop from one app.</div>
        <div style={{ display: "flex", fontSize: 32, marginTop: 14, color: "#475569" }}>Sell. Run your team. AI decides what each review needs.</div>
        <div style={{ display: "flex", flexDirection: "column", marginTop: 44, gap: 14 }}>
          {rows.map(([d, c, t]) => (
            <div key={d} style={{ display: "flex", alignItems: "center", background: "white", borderRadius: 16, padding: "14px 22px", fontSize: 30, borderLeft: `10px solid ${c}` }}>
              <span style={{ display: "flex", color: c, fontWeight: 700, width: 220 }}>{d}</span><span style={{ display: "flex" }}>{t}</span>
            </div>
          ))}
        </div>
      </div>
    ),
    size,
  );
}
