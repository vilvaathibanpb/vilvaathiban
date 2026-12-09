import Head from "next/head";
import Link from "next/link";
import { Container } from "../../about";
import Header from "../../../components/Header";
import Footer from "../../../components/Footer";
import { Wrap, Eyebrow, Title, Lead, Section } from "../../../components/service";

// The iOS app links to this URL exactly; keep the path stable.
const URL = "https://www.vilvaathiban.com/apps/duo-instant/privacy";

const PrivacyPage = () => (
  <Container>
    <Head>
      <title>Privacy Policy — Foldie</title>
      <meta
        name="description"
        content="Privacy policy for Foldie on iPhone. Photos and prints stay on your device. The free version shows Google AdMob ads; a one-time purchase removes them."
      />
      <link rel="canonical" href={URL} />
      <meta name="robots" content="noindex, follow" />
    </Head>
    <Header />
    <Wrap>
      <Eyebrow>
        <Link href="/apps/duo-instant/support">Foldie</Link>
      </Eyebrow>
      <Title>Privacy Policy</Title>
      <Lead>Last updated: December 10, 2026</Lead>

      <Section>
        <p>
          This Privacy Policy describes how the iOS application <b>Foldie</b> (&quot;the App&quot;), developed
          by Vilva Athiban P B (&quot;we&quot;, &quot;us&quot;), handles your information. The short version:{" "}
          <b>your photos and prints never leave your phone.</b> We do not run servers, there is no account and no
          analytics. Since version 1.1 the App is free and shows occasional ads from Google AdMob, which a one-time
          purchase removes.
        </p>
      </Section>

      <Section>
        <h2>1. Camera</h2>
        <p>
          The App uses the <b>camera</b> only to take the photos you ask for. They are processed on your device and
          never uploaded.
        </p>
      </Section>

      <Section>
        <h2>2. Your photos and prints</h2>
        <p>
          The photos you take and the prints the App makes, including your captions, are stored only in the
          App&apos;s private storage on your device. They may be included in your device backups (iCloud or
          computer), which are governed by Apple and your own settings. Deleting a print in the App removes it;
          deleting the App removes everything it stored. When you share a print, a post, a story or a carousel,
          the App hands the finished images to the iOS share sheet; where they go next is your choice and is
          governed by the app you share to.
        </p>
      </Section>

      <Section>
        <h2>3. Photos library</h2>
        <p>
          The App asks for <b>add-only</b> access to your Photos library, and only when you tap Save, so it can save
          the finished print. Add-only access cannot read your existing library. When you choose a photo to print,
          the App uses Apple&apos;s system photo picker, which needs no library permission: the App receives only
          the photo you pick.
        </p>
      </Section>

      <Section>
        <h2>4. Advertising (Google AdMob)</h2>
        <p>
          The free version of the App shows a full-screen ad from time to time (never during your first three
          photos). Ads are served by <b>Google AdMob</b>, the only third-party service in the App. When an ad is
          loaded, which needs an internet connection, Google may process device information such as your IP
          address, device identifiers (including, with your permission, the advertising identifier), coarse
          location derived from your IP address, and ad interaction data. See{" "}
          <a href="https://policies.google.com/privacy" target="_blank" rel="noreferrer">
            Google&apos;s Privacy Policy
          </a>{" "}
          and{" "}
          <a href="https://support.google.com/admob/answer/6128543" target="_blank" rel="noreferrer">
            how AdMob uses data
          </a>
          . Ads never see your photos or prints.
        </p>
        <p>
          <b>Your choices:</b> iOS asks for App Tracking Transparency permission. If you decline, the advertising
          identifier is not shared and ads are non-personalized. In the European Economic Area, the UK and
          Switzerland, a consent form lets you choose whether ads may be personalized, and &quot;Privacy
          choices&quot; on the Go ad-free screen lets you change that later. When you are offline, no ads are
          loaded. Buying &quot;Foldie Ad-Free&quot; removes the ads, and with them all AdMob processing, for good.
        </p>
      </Section>

      <Section>
        <h2>5. In-app purchase</h2>
        <p>
          The optional &quot;Foldie Ad-Free&quot; purchase is handled entirely by Apple through the App Store. We
          receive no name, email address or payment details, only an anonymous confirmation that unlocks the
          purchase on your device. People who bought Foldie when it was a paid app keep it ad-free automatically.
        </p>
      </Section>

      <Section>
        <h2>6. Other permissions</h2>
        <p>
          The App does not use the microphone, your location or your contacts. <b>Tracking</b> is optional and only
          used for personalized ads if you allow it. Every permission can be declined or changed in iOS Settings,
          and the App keeps working.
        </p>
      </Section>

      <Section>
        <h2>7. Children</h2>
        <p>
          The App is not directed at children under 13, and we do not knowingly collect personal information from
          anyone, including children.
        </p>
      </Section>

      <Section>
        <h2>8. Your rights (GDPR)</h2>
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
        <h2>9. Changes</h2>
        <p>
          If a future version changes how the App handles data, this page will be updated and the date at the top
          revised before that version is released.
        </p>
      </Section>

      <Section>
        <h2>10. Contact</h2>
        <p>
          Questions about this policy: <a href="mailto:vilvaathiban@gmail.com">vilvaathiban@gmail.com</a>.
        </p>
      </Section>
    </Wrap>
    <Footer />
  </Container>
);

export default PrivacyPage;
