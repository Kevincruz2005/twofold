import { ImageResponse } from "next/og";

export const alt = "Twofold: promise to match every gift, and it keeps itself";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

/** The share card for every page: the twin mark and the promise. */
export default function OpengraphImage() {
  return new ImageResponse(
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        flexDirection: "column",
        justifyContent: "center",
        padding: 80,
        background: "linear-gradient(135deg, #fbfaf9 55%, #f2ebe0)",
        color: "#343433",
        fontFamily: "sans-serif",
      }}
    >
      <div style={{ display: "flex", alignItems: "center", gap: 24 }}>
        <svg width="96" height="96" viewBox="0 0 32 32">
          <circle cx="12" cy="16" r="9" fill="#ffbe4c" stroke="#343433" strokeWidth="1.7" />
          <circle cx="20" cy="16" r="9" fill="#7dc4ff" fillOpacity="0.85" stroke="#343433" strokeWidth="1.7" />
        </svg>
        <div style={{ fontSize: 72, fontWeight: 700 }}>Twofold</div>
      </div>
      <div style={{ marginTop: 40, fontSize: 52, lineHeight: 1.2 }}>
        Promise to match every gift, and it keeps itself.
      </div>
      <div style={{ marginTop: 28, fontSize: 30, color: "#494440" }}>
        Gifts on Ethereum, Base and Unichain matched in seconds by Reactive Network. Nothing silently dropped.
      </div>
    </div>,
    size,
  );
}
