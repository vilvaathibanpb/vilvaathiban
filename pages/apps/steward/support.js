import Head from "next/head";
import Link from "next/link";
import { Container } from "../../about";
import Header from "../../../components/Header";
import Footer from "../../../components/Footer";
import { Wrap, Eyebrow, Title, Lead, Section, Faq } from "../../../components/service";

// The iOS app links to this URL exactly; keep the path stable.
const URL = "https://www.vilvaathiban.com/apps/steward/support";
const SUPPORT_EMAIL = "vilvaathiban@gmail.com";

const QUESTIONS = [
  {
    q: "Why are budgets estimates and not exact battery percentages?",
    a: "iOS does not let any app measure how much battery another app uses. Steward turns each share into minutes of use with typical drain rates per kind of app: chat about 6% an hour, social 11%, video 13%, games 18%, music 4%, browsing 8% and other 9%. Real drain depends on brightness, signal and what the app is doing, so treat the minutes as a fair guide, not a measurement. If a kind does not fit an app well, pick the closest one.",
  },
  {
    q: "How do I make the reserve react instantly with Shortcuts?",
    a: "Open the Shortcuts app and go to Automation > New Automation > Battery Level > Falls Below 15% > Run Immediately. Add the actions \"Set Low Power Mode: On\" and \"Turn On Reserve\" (from Steward). Then make a second automation: Charger > Is Connected > Run Immediately, with the action \"Turn Off Reserve\". If you changed the reserve level in Steward Pro, use that level instead of 15%. Steward's settings also have an Instant reserve guide for this. Without the automation the reserve still works, but it turns on only when Steward or its Screen Time extensions next check the battery, which can take a while.",
  },
  {
    q: "What is the battery reserve?",
    a: "When the battery falls to the reserve level (15% by default), every app except the essentials you choose pauses until the phone is plugged in. Phone calls are never blocked. The free version has a fixed 15% reserve and up to 3 essentials; Steward Pro sets the reserve from 5% to 40% with unlimited essentials.",
  },
  {
    q: "When do budgets refresh?",
    a: "Budgets refresh by themselves when the iPhone reaches a full charge. A paused app also opens again 24 hours after it was paused, even without a full charge. You can start a new cycle by hand at any time with the new cycle button. Each budget gets one \"5 more minutes\" per cycle.",
  },
  {
    q: "How do I restore my Steward Pro purchase?",
    a: "In Steward, open Settings and tap Restore purchase. Use the same Apple Account you bought it with. Steward Pro is a one-time $4.99 purchase, not a subscription.",
  },
  {
    q: "How do I remove Steward's Screen Time permission?",
    a: "Open Settings > Screen Time > Apps with Screen Time access and turn off Steward. Apps it paused open again. Deleting the app also removes the permission and everything it stored.",
  },
  {
    q: "An app is paused and I need it now. What can I do?",
    a: "Tap \"5 more minutes\" on the shield (once per budget per cycle), plug in the phone if the reserve is on, or start a new cycle in Steward. Phone calls are never blocked.",
  },
];

const SupportPage = () => (
  <Container>
    <Head>
      <title>Support — Steward</title>
      <meta
        name="description"
        content="Help for Steward: why budgets are estimates, setting up the battery reserve in Shortcuts, budget refresh, restoring Steward Pro, removing Screen Time access and contact."
      />
      <link rel="canonical" href={URL} />
    </Head>
    <Header />
    <Wrap>
      <Eyebrow>Steward</Eyebrow>
      <Title>Support</Title>
      <Lead>
        Common questions first. If none of it helps, email{" "}
        <a href={`mailto:${SUPPORT_EMAIL}`}>{SUPPORT_EMAIL}</a> with your iPhone model and iOS version and you
        will get a reply.
      </Lead>

      <Section>
        <h2>How it works</h2>
        <p>
          Give apps a share of your battery, for example chats 20% and games 10%. Steward turns each share into
          minutes of use from typical drain rates for that kind of app. When the minutes are spent, Apple&apos;s
          Screen Time pauses the app with a shield until your next full charge or for 24 hours, with one &quot;5
          more minutes&quot; per budget each cycle. The battery reserve (15% by default) pauses every app except
          your essentials until you plug in; phone calls are never blocked. Budgets refresh at full charge. The free
          version has 2 budgets, a 15% reserve and up to 3 essentials; Steward Pro is a one-time $4.99 purchase
          with unlimited budgets, a reserve from 5% to 40% and unlimited essentials. No subscription, no account.
          Requires iOS 17 or later.
        </p>
      </Section>

      <Section>
        <h2>Questions</h2>
        {QUESTIONS.map((f) => (
          <Faq key={f.q}>
            <h3>{f.q}</h3>
            <p>{f.a}</p>
          </Faq>
        ))}
      </Section>

      <Section>
        <h2>Contact</h2>
        <p>
          Email <a href={`mailto:${SUPPORT_EMAIL}`}>{SUPPORT_EMAIL}</a>. Bug reports and ideas are both
          welcome. See also the <Link href="/apps/steward/privacy">privacy policy</Link> and the{" "}
          <Link href="/apps/steward">app page</Link>.
        </p>
      </Section>
    </Wrap>
    <Footer />
  </Container>
);

export default SupportPage;
