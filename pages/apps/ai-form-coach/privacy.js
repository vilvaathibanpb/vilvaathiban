import Head from "next/head";
import Link from "next/link";
import { Container } from "../../about";
import Header from "../../../components/Header";
import Footer from "../../../components/Footer";
import { Wrap, Eyebrow, Title, Lead, Section } from "../../../components/service";

// The iOS app links to this URL exactly; keep the path stable.
const URL = "https://www.vilvaathiban.com/apps/ai-form-coach/privacy";

const PrivacyPage = () => (
  <Container>
    <Head>
      <title>Privacy Policy — AI Form Coach</title>
      <meta
        name="description"
        content="Privacy policy for AI Form Coach with Rep Counter on iPhone. Camera video is analysed on your device and never uploaded or recorded. The free version shows Google AdMob ads; a one-time purchase removes them."
      />
      <link rel="canonical" href={URL} />
      <meta name="robots" content="noindex, follow" />
    </Head>
    <Header />
    <Wrap>
      <Eyebrow>
        <Link href="/apps/ai-form-coach/support">AI Form Coach</Link>
      </Eyebrow>
      <Title>Privacy Policy</Title>
      <Lead>Last updated: December 20, 2026</Lead>

      <Section>
        <p>
          This Privacy Policy describes how the iOS application <b>AI Form Coach with Rep Counter</b> (&quot;the
          App&quot;), developed by Vilva Athiban P B (&quot;we&quot;, &quot;us&quot;), handles your information. The
          short version: <b>your camera video never leaves your phone and is never recorded.</b> We do not run
          servers, there is no account and no analytics of our own. The App is free and shows ads from Google
          AdMob, which a one-time purchase removes.
        </p>
      </Section>

      <Section>
        <h2>1. Camera</h2>
        <p>
          The App uses the <b>camera</b> to watch your exercise. The video is analysed on your device with
          Apple&apos;s Vision framework to find your body joints, which the App uses to count reps, time holds and
          give form cues. The video is <b>never uploaded</b> and <b>never recorded</b> to disk.
        </p>
      </Section>

      <Section>
        <h2>2. Settings on your device</h2>
        <p>
          Your settings, such as whether spoken cues are on, the cue sensitivity and the camera view you chose for
          each exercise, are stored only on your device. They may be included in your device backups (iCloud or
          computer), which are governed by Apple and your own settings. Deleting the App removes everything it
          stored.
        </p>
      </Section>

      <Section>
        <h2>3. Share cards</h2>
        <p>
          At the end of a set the App can make an image card of it. For the &quot;Photo&quot; card, one still photo
          of your best rep is kept <b>in memory only</b>; it is not written to storage, and it is saved or shared
          only if you tap Share. Sharing hands the finished card to the iOS share sheet; where it goes next is your
          choice and is governed by the app you share to. Nothing is uploaded by the App.
        </p>
      </Section>

      <Section>
        <h2>4. Landmark recording (optional)</h2>
        <p>
          The debug panel has an optional &quot;landmark recording&quot;. It exports body-joint coordinates, never
          video, to a JSON file, and only when you tap Export. Where that file goes is up to you.
        </p>
      </Section>

      <Section>
        <h2>5. Spoken cues</h2>
        <p>
          Form cues are spoken with Apple&apos;s on-device speech. The App does not use the microphone and no audio
          is recorded.
        </p>
      </Section>

      <Section>
        <h2>6. Advertising (Google AdMob)</h2>
        <p>
          The free version of the App shows a full-screen ad before each set. Ads are served by{" "}
          <b>Google AdMob</b>, the only third-party service in the App. When an ad is loaded, which needs an
          internet connection, Google may process device information such as your IP address, device identifiers
          (including, with your permission, the advertising identifier), coarse location derived from your IP
          address, and ad interaction data. See{" "}
          <a href="https://policies.google.com/privacy" target="_blank" rel="noreferrer">
            Google&apos;s Privacy Policy
          </a>{" "}
          and{" "}
          <a href="https://support.google.com/admob/answer/6128543" target="_blank" rel="noreferrer">
            how AdMob uses data
          </a>
          . Ads never see your camera video.
        </p>
        <p>
          <b>Your choices:</b> iOS asks for App Tracking Transparency permission. If you decline, the advertising
          identifier is not shared and ads are non-personalized. In the European Economic Area and the UK, Google&apos;s
          consent form lets you choose whether ads may be personalized, and the ad privacy choices in the App&apos;s
          Settings let you change that later. Buying &quot;Remove Ads&quot; removes the ads, and with them all AdMob
          processing, for good.
        </p>
      </Section>

      <Section>
        <h2>7. In-app purchase</h2>
        <p>
          The optional one-time &quot;Remove Ads&quot; purchase is handled entirely by Apple through the App Store.
          There is no subscription. We receive no name, email address or payment details, only an anonymous
          confirmation that unlocks the purchase on your device.
        </p>
      </Section>

      <Section>
        <h2>8. Other permissions</h2>
        <p>
          The App does not use the microphone, your location or your contacts. <b>Tracking</b> is optional and only
          used for personalized ads if you allow it. Every permission can be declined or changed in iOS Settings.
        </p>
      </Section>

      <Section>
        <h2>9. Health and safety</h2>
        <p>
          The App gives form guidance, not medical advice. Stop if anything hurts.
        </p>
      </Section>

      <Section>
        <h2>10. Children</h2>
        <p>
          The App is not directed at children under 13, and we do not knowingly collect personal information from
          anyone, including children.
        </p>
      </Section>

      <Section>
        <h2>11. Your rights (GDPR)</h2>
        <p>
          We do not collect or store your personal data, so there is nothing for us to access, correct or delete.
          For data Google processes for advertising, use the in-app privacy choices, the iOS tracking setting and{" "}
          <a href="https://myadcenter.google.com" target="_blank" rel="noreferrer">
            Google&apos;s My Ad Center
          </a>
          .
        </p>
      </Section>

      <Section>
        <h2>12. Changes</h2>
        <p>
          If a future version changes how the App handles data, this page will be updated and the date at the top
          revised before that version is released.
        </p>
      </Section>

      <Section>
        <h2>13. Contact</h2>
        <p>
          Questions about this policy: <a href="mailto:vilvaathiban@gmail.com">vilvaathiban@gmail.com</a>.
        </p>
      </Section>
    </Wrap>
    <Footer />
  </Container>
);

export default PrivacyPage;
