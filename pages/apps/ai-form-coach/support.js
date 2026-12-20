import Head from "next/head";
import Link from "next/link";
import { Container } from "../../about";
import Header from "../../../components/Header";
import Footer from "../../../components/Footer";
import { Wrap, Eyebrow, Title, Lead, Section, Faq } from "../../../components/service";

// The iOS app links to this URL exactly; keep the path stable.
const URL = "https://www.vilvaathiban.com/apps/ai-form-coach/support";
const SUPPORT_EMAIL = "vilvaathiban@gmail.com";

const QUESTIONS = [
  {
    q: "Is my workout video uploaded or saved?",
    a: "No. The camera video is analysed on your iPhone with Apple's Vision framework to find your body joints. It is never uploaded and never recorded to disk. There is no account and no servers of ours.",
  },
  {
    q: "Which camera view should I use?",
    a: "Each exercise can use the side, front or back view. Pick the one that lets the camera see the moving joints best; the app remembers your choice for each exercise.",
  },
  {
    q: "How do I turn the spoken cues off or make them less frequent?",
    a: "Open Settings in the app. You can turn cues on or off and change the sensitivity. Cues use Apple's on-device speech; the app does not use the microphone and records no audio.",
  },
  {
    q: "How do I share a set?",
    a: "At the end of a set, pick a card (skeleton, rep wave, photo or sticker) and tap Share to save it or send it through the iOS share sheet. The photo card uses one still of your best rep, kept in memory only and saved or shared only if you tap Share. Nothing is uploaded by the app.",
  },
  {
    q: "Why is there an ad before each set?",
    a: "The free version shows a Google AdMob ad before each set. The one-time Remove Ads purchase removes them for good. No subscription.",
  },
  {
    q: "How do I restore my Remove Ads purchase?",
    a: "Use Restore purchase in the app with the same Apple Account you bought it with. The purchase is handled by Apple.",
  },
  {
    q: "How do I change my ad privacy choices?",
    a: "Open the app's Settings and use the ad privacy choices. In the European Economic Area and the UK, this is where you change what you chose in Google's consent form. You can also change tracking in iOS Settings > Privacy & Security > Tracking; if tracking is off, ads are non-personalized.",
  },
  {
    q: "What is landmark recording?",
    a: "An optional tool in the debug panel. It exports body-joint coordinates, never video, to a JSON file, and only when you tap Export.",
  },
  {
    q: "The camera shows nothing. What now?",
    a: "Camera access is probably off. Open Settings > Privacy & Security > Camera and turn on AI Form Coach, then reopen the app.",
  },
  {
    q: "Is this medical advice?",
    a: "No. AI Form Coach gives form guidance, not medical advice. Stop if anything hurts.",
  },
];

const SupportPage = () => (
  <Container>
    <Head>
      <title>Support — AI Form Coach</title>
      <meta
        name="description"
        content="Help for AI Form Coach with Rep Counter: camera views, spoken cues, share cards, ads and the Remove Ads purchase, ad privacy choices, landmark recording and contact."
      />
      <link rel="canonical" href={URL} />
    </Head>
    <Header />
    <Wrap>
      <Eyebrow>AI Form Coach</Eyebrow>
      <Title>Support</Title>
      <Lead>
        Common questions first. If none of it helps, email{" "}
        <a href={`mailto:${SUPPORT_EMAIL}`}>{SUPPORT_EMAIL}</a> with your iPhone model and iOS version and you
        will get a reply.
      </Lead>

      <Section>
        <h2>How it works</h2>
        <p>
          Pick one of 200+ exercises, choose the side, front or back camera view and set your iPhone where it can
          see you. AI Form Coach finds your body joints on the device with Apple&apos;s Vision framework, counts
          your reps or times your hold, and speaks form cues in real time. At the end of the set you get a summary
          with a form score and can make an Instagram-ready share card: skeleton, rep wave, photo or sticker. The
          video is never uploaded or recorded. The app is free with an ad before each set; a one-time Remove Ads
          purchase removes them. No subscription, no account, 46 languages. Requires iOS 17 or later.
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
          welcome. See also the <Link href="/apps/ai-form-coach/privacy">privacy policy</Link> and the{" "}
          <Link href="/apps/ai-form-coach">app page</Link>.
        </p>
      </Section>
    </Wrap>
    <Footer />
  </Container>
);

export default SupportPage;
