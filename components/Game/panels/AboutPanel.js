import { socials } from "../../../data/social";

const row = { display: "flex", gap: 24, alignItems: "flex-start", flexWrap: "wrap" };
const photo = {
  width: 180,
  height: 180,
  borderRadius: 16,
  objectFit: "cover",
  border: "2px solid rgba(106, 92, 255, 0.6)",
  flexShrink: 0,
};
const p = { lineHeight: 1.7, marginBottom: 14, fontSize: 15 };
const hl = { color: "#00e0ff", fontWeight: 700 };

const socialBtn = {
  display: "inline-flex",
  alignItems: "center",
  gap: 6,
  padding: "8px 14px",
  borderRadius: 20,
  background: "rgba(106, 92, 255, 0.15)",
  border: "1px solid rgba(106, 92, 255, 0.5)",
  color: "#e9e6ff",
  textDecoration: "none",
  fontSize: 13,
  fontWeight: 600,
};

export default function AboutPanel() {
  return (
    <div>
      <div style={row}>
        <img src="/vilva.png" alt="Vilva Athiban" style={photo} />
        <div style={{ flex: 1, minWidth: 260 }}>
          <p style={p}>
            Hi, I'm <span style={hl}>Vilva Athiban</span> — a{" "}
            <span style={hl}>Staff AI Engineer at Omio</span>, one of Europe's leading travel
            platforms, where I <span style={hl}>drove AI adoption across the organisation</span>{" "}
            and <span style={hl}>built its shared MCP services</span>. I single-handedly built
            the <span style={hl}>MCP-first backend of Omio.ai</span>, which thousands of people use every day.
          </p>
          <p style={p}>
            I work as both <span style={hl}>builder and coach</span>: I architect the shared
            MCPs, plugins and skills that give every team something safe to adopt — and I coach
            those teams on how to fold AI into their delivery process so it actually sticks. My
            work spans LLM orchestration, RAG, multi-agent systems, MCP and applied ML.
          </p>
          <p style={p}>
            I've been teaching developers since 2017 across JavaScript, Python and Agentic AI.
            My community has grown to <span style={hl}>20,000+ across platforms</span>, and I
            have delivered <span style={hl}>50+ talks across 7 countries</span>.
          </p>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 8, marginTop: 16 }}>
            {Object.keys(socials).map((k) => (
              <a key={k} href={socials[k]} target="_blank" rel="noopener noreferrer" style={socialBtn}>
                {k}
              </a>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
