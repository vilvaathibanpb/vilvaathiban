import styled from "styled-components";
import Link from "next/link";
import { socials } from "../../data/social";

const Wrap = styled.article`
  max-width: 760px;
  margin: 0 auto;
  padding: 80px 24px 120px;
  color: #111827;
  font-size: 18px;
  line-height: 1.75;

  @media (max-width: 768px) {
    padding: 48px 20px 80px;
    font-size: 16.5px;
  }
`;

const Eyebrow = styled.div`
  font-family: ui-sans-serif, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
  font-size: 12px;
  font-weight: 600;
  letter-spacing: 0.18em;
  color: #475569;
  text-transform: uppercase;
  margin-bottom: 18px;
`;

const Title = styled.h1`
  font-size: clamp(32px, 4.5vw, 48px);
  letter-spacing: -0.02em;
  color: #111827;
  font-weight: 700;
  margin-bottom: 32px;
  font-family: ui-serif, Georgia, serif;
`;

const Section = styled.section`
  margin-top: 40px;

  h2 {
    font-size: 20px;
    font-weight: 700;
    color: #111827;
    margin-bottom: 12px;
    letter-spacing: -0.01em;
  }

  p {
    margin: 0 0 16px;
  }

  p a {
    color: #111827;
    border-bottom: 1px solid #cbd5e1;
    transition: border-color 120ms ease;
  }
  p a:hover { border-color: #111827; }
`;

const Portrait = styled.img`
  width: 100%;
  max-width: 460px;
  border-radius: 8px;
  display: block;
  margin: 24px 0 36px;
`;

const Socials = styled.div`
  margin-top: 56px;
  padding-top: 28px;
  border-top: 1px solid #ececea;
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
  font-family: ui-sans-serif, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
`;

const SocialLink = styled.a`
  display: inline-block;
  font-size: 13px;
  font-weight: 500;
  color: #475569;
  padding: 8px 14px;
  border-radius: 999px;
  border: 1px solid #d6d6cf;
  cursor: pointer;
  text-transform: capitalize;
  transition: border-color 160ms ease, color 160ms ease;
  &:hover { border-color: #111827; color: #111827; }
`;

const About = () => {
  return (
    <Wrap>
      <Eyebrow>About</Eyebrow>
      <Title>Vilva Athiban P B</Title>
      <Portrait src="/vilva.png" alt="Vilva Athiban P B" />

      <Section>
        <p>
          I'm a Staff AI Engineer at Omio, one of Europe's leading travel platforms, where I <strong>drove AI adoption across the organisation</strong> and <strong>built the shared MCP services</strong> that teams — technical and non-technical — now use every day. I <strong>single-handedly built the MCP-first backend of Omio.ai</strong>, which thousands of people use every day. So my work has two sides: I build the AI infrastructure, and I coach the people and teams who adopt it.
        </p>
        <p>
          As an <strong>AI adoption manager and coach</strong>, I don't just ship tools and walk away — I help teams change how they actually work: which problems to point AI at, how to fold it into their delivery process, and how to build the habits that make it stick. On the infrastructure side, I architect the shared MCPs, plugins and skills that give everyone something safe and powerful to adopt in the first place.
        </p>
        <p>
          Before AI took the seat, I spent a decade building web and mobile products — JavaScript, React, GraphQL, TypeScript, Node — most recently leading UI and Core Platform work at Omio. That engineering background is what keeps both the infrastructure I build and the coaching I do grounded in real production constraints.
        </p>
      </Section>

      <Section>
        <h2>What I work on</h2>
        <p>
          On the build side: LLM orchestration, Retrieval-Augmented Generation, multi-agent workflows, MCP (Model Context Protocol) architecture, shared MCP services, prompt engineering, and applied ML. On the adoption side: coaching product, data and engineering teams at Omio on where AI creates the most value, folding it into their delivery process, and building the habits that make it stick. I collaborate across the org to find that value — then either build the infrastructure for it or coach the team through it.
        </p>
      </Section>

      <Section>
        <h2>Work with me</h2>
        <p>
          I take on a small number of company engagements, in the same two roles I play at Omio — <strong>builder</strong> and <strong>coach</strong>.
        </p>
        <p>
          As a <strong>builder</strong>, in one month I can <Link href="/services/mcp-architecture">implement an MCP architecture</Link> across your company — a swarm of in-house MCPs, plugins and skills that plug AI into your internal tools, so every team can use AI to the fullest. For example, customer service can see exactly what&apos;s wrong with a booking through an MCP wired to your logging tools, instead of waiting on the tech team.
        </p>
        <p>
          As a <strong>coach</strong>, I help tech organisations <Link href="/services/ai-engineering-efficiency">improve engineering and delivery efficiency with AI</Link> — driving adoption, streamlining the delivery process and changing how teams work so they ship faster without raising rework. See all <Link href="/services">services</Link>.
        </p>
      </Section>

      <Section>
        <h2>Teaching &amp; speaking</h2>
        <p>
          I've been teaching developers since 2017 across JavaScript, Python, and Agentic AI, and I've taught 1,000+ people. My community has grown to 20,000+ across platforms, and I've delivered 50+ talks across 7 countries. I also design and run <Link href="/workshop">hands-on workshops</Link> for engineers, product managers, and non-technical stakeholders who want to move from AI curiosity to practical application.
        </p>
        <p>
          Beyond that, I write for <a href="https://blog.logrocket.com/author/vilvaathibanpb/" target="_blank" rel="noopener noreferrer">LogRocket</a>, <a href={socials.medium} target="_blank" rel="noopener noreferrer">Medium</a>, and <a href={socials.devto} target="_blank" rel="noopener noreferrer">dev.to</a>. Recent pieces have been about Agentic AI, MCP, and how tools like Claude Code use React under the hood.
        </p>
      </Section>

      <Section>
        <h2>Outside of work</h2>
        <p>
          I'm originally from India, living in Berlin <svg viewBox="0 0 5 3" width="22" height="13" role="img" aria-label="Germany" style={{ display: "inline-block", verticalAlign: "-1px", borderRadius: 2 }}><path d="M0 0h5v1H0z" fill="#000" /><path d="M0 1h5v1H0z" fill="#d00" /><path d="M0 2h5v1H0z" fill="#ffce00" /></svg>. I paint when I need a break from screens, travel whenever I can, and spend plenty of time on movies and meals with friends.
        </p>
      </Section>

      <Section>
        <h2>The International Flower</h2>
        <p>
          One long-running side project: I collect a small amount of soil from every country and region I visit. When I cross the 25-country mark, I'll mix it all together and seed a flower plant in it — so the flower that blooms will have grown from soil gathered around the world. A tiny, slow-motion piece of travel made living.
        </p>
      </Section>

      <Socials>
        {Object.keys(socials).map((k) => (
          <SocialLink key={k} href={socials[k]} target="_blank" rel="noopener noreferrer">
            {k === "devto" ? "dev.to" : k}
          </SocialLink>
        ))}
      </Socials>
    </Wrap>
  );
};

export default About;
