import { useGameStore } from "./state";

const overlay = {
  position: "fixed",
  inset: 0,
  background:
    "linear-gradient(180deg, #bde7ff 0%, #dff3ff 45%, #c8e8c0 100%)",
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  flexDirection: "column",
  zIndex: 40,
  color: "#4a2a10",
  fontFamily: "system-ui, -apple-system, Segoe UI, Roboto, sans-serif",
  textAlign: "center",
  padding: "clamp(12px, 4vw, 24px)",
  overflow: "hidden",
  boxSizing: "border-box",
};

const clouds = {
  position: "absolute",
  inset: 0,
  pointerEvents: "none",
  opacity: 0.7,
  backgroundImage:
    "radial-gradient(ellipse 220px 80px at 15% 22%, #ffffff 40%, transparent 70%), radial-gradient(ellipse 260px 90px at 85% 30%, #ffffff 40%, transparent 72%), radial-gradient(ellipse 180px 60px at 40% 12%, #ffffff 55%, transparent 75%)",
};

const card = {
  position: "relative",
  zIndex: 1,
  background: "rgba(255, 250, 235, 0.92)",
  border: "2px solid rgba(122, 83, 48, 0.35)",
  borderRadius: 20,
  padding: "clamp(20px, 5vw, 36px) clamp(18px, 5vw, 40px)",
  boxShadow: "0 24px 60px rgba(74, 42, 16, 0.18)",
  width: "100%",
  maxWidth: 620,
  boxSizing: "border-box",
  overflowWrap: "break-word",
};

const headline = {
  fontSize: "clamp(32px, 6vw, 56px)",
  fontWeight: 900,
  letterSpacing: 1.5,
  background: "linear-gradient(90deg, #e08a5c, #c94f3d, #6d538c)",
  WebkitBackgroundClip: "text",
  WebkitTextFillColor: "transparent",
  backgroundClip: "text",
  marginBottom: 6,
};

const sub = {
  fontSize: "clamp(13px, 1.8vw, 16px)",
  color: "#7a5330",
  letterSpacing: 2,
  fontWeight: 700,
  textTransform: "uppercase",
};

const tagline = {
  marginTop: 18,
  fontSize: 15,
  lineHeight: 1.65,
  color: "#4a2a10",
};

const button = {
  marginTop: 28,
  padding: "14px 36px",
  background: "linear-gradient(90deg, #ffb347, #e08a5c, #c94f3d)",
  color: "#fff",
  border: 0,
  borderRadius: 999,
  fontWeight: 800,
  fontSize: 16,
  letterSpacing: 2,
  cursor: "pointer",
  boxShadow: "0 6px 18px rgba(201, 79, 61, 0.35)",
};

const learn = {
  ...button,
  display: "inline-block",
  textDecoration: "none",
  letterSpacing: 0.3,
  fontSize: "clamp(16px, 4.4vw, 18px)",
  padding: "16px clamp(18px, 5vw, 34px)",
  whiteSpace: "nowrap",
};

const village = {
  ...button,
  marginTop: 14,
  background: "transparent",
  color: "#a83c2c",
  border: "2px solid #c94f3d",
  padding: "11px 30px",
  fontSize: 14,
  boxShadow: "none",
};

const fallback = {
  marginTop: 20,
  fontSize: 13,
  color: "#7a5330",
};

const fbLink = {
  color: "#c94f3d",
  textDecoration: "none",
  margin: "0 6px",
  fontWeight: 600,
};

const portrait = {
  width: 120,
  height: 120,
  borderRadius: "50%",
  objectFit: "cover",
  border: "4px solid #fff",
  boxShadow: "0 8px 20px rgba(74, 42, 16, 0.25)",
  marginBottom: 18,
};

export default function Intro() {
  const start = useGameStore((s) => s.start);
  return (
    <div style={overlay}>
      <div style={clouds} />
      <div style={card}>
        <img src="/vilva.png" alt="Vilva Athiban P B" style={portrait} />
        <div style={headline}>VILVA ATHIBAN</div>
        <div style={sub}>Staff AI Engineer · Shipping Agentic AI</div>
        <div style={tagline}>
          Welcome, traveler. I'm Vilva — a Staff AI Engineer shipping agentic AI
          systems, an international speaker with 50+ talks across 7 countries,
          and an educator who has mentored thousands of developers through
          workshops, blogs, and videos. Walk the little robot around my cozy
          village and each signpost opens a chapter of the journey.
        </div>
        <div>
          <a href="https://ai.vilvaathiban.com" style={learn}>
            Learn AI engineering free →
          </a>
        </div>
        <button style={village} onClick={start}>
          ▶ ENTER THE VILLAGE
        </button>
        <div style={fallback}>
          Prefer a classic site?
          <a href="/about" style={fbLink}>About</a>·
          <a href="/talks" style={fbLink}>Talks</a>·
          <a href="/blogs" style={fbLink}>Blogs</a>·
          <a href="/videos" style={fbLink}>Videos</a>·
          <a href="/projects" style={fbLink}>Projects</a>·
          <a href="/workshop" style={fbLink}>Workshops</a>·
          <a href="/reviews" style={fbLink}>Reviews</a>
        </div>
      </div>
    </div>
  );
}
