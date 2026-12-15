import Head from "next/head";
import Link from "next/link";
import { Container } from "../../about";
import Header from "../../../components/Header";
import Footer from "../../../components/Footer";
import { Wrap, Eyebrow, Title, Lead, Section } from "../../../components/service";

// The iOS app links to this URL exactly; keep the path stable.
const URL = "https://www.vilvaathiban.com/apps/steward/privacy";

const PrivacyPage = () => (
  <Container>
    <Head>
      <title>Privacy Policy — Steward</title>
      <meta
        name="description"
        content="Privacy policy for Steward on iPhone. No account, no ads, no analytics, no tracking. Screen Time data stays on your device and Steward collects no data."
      />
      <link rel="canonical" href={URL} />
      <meta name="robots" content="noindex, follow" />
    </Head>
    <Header />
    <Wrap>
      <Eyebrow>
        <Link href="/apps/steward/support">Steward</Link>
      </Eyebrow>
      <Title>Privacy Policy</Title>
      <Lead>Last updated: December 15, 2026</Lead>

      <Section>
        <p>
          This Privacy Policy describes how the iOS application <b>Steward</b> (&quot;the App&quot;), developed by
          Vilva Athiban P B (&quot;we&quot;, &quot;us&quot;), handles your information. The short version:{" "}
          <b>Steward collects no data.</b> We do not run servers, there is no account, no ads, no analytics and no
          tracking.
        </p>
      </Section>

      <Section>
        <h2>1. Screen Time and Family Controls</h2>
        <p>
          The App uses Apple&apos;s <b>Screen Time</b> (Family Controls, Managed Settings and Device Activity)
          frameworks to pause apps when a budget is spent or the battery reserve is on. The apps you choose and the
          usage thresholds are handled by Apple&apos;s frameworks and stay on your device. Apple gives the App only
          opaque tokens for the apps you pick, so Steward never sees app names or your usage history off the
          device and cannot send them anywhere.
        </p>
      </Section>

      <Section>
        <h2>2. Your settings</h2>
        <p>
          Your budgets, battery reserve level, essentials and the current cycle are stored only on your device, in
          the App&apos;s app group storage, so the App and its Screen Time extensions can read them. They may be
          included in your device backups (iCloud or computer), which are governed by Apple and your own settings.
          Deleting the App removes everything it stored.
        </p>
      </Section>

      <Section>
        <h2>3. Battery level</h2>
        <p>
          The App reads your iPhone&apos;s battery level and charging state on the device to refresh budgets at a
          full charge and to turn the reserve on and off. This information is not stored off the device or shared.
        </p>
      </Section>

      <Section>
        <h2>4. Notifications</h2>
        <p>
          The App uses <b>local notifications</b> only, for example to tell you a budget is nearly spent. They are
          scheduled on your device; nothing is sent through a server.
        </p>
      </Section>

      <Section>
        <h2>5. In-app purchase</h2>
        <p>
          The optional &quot;Steward Pro&quot; purchase is handled entirely by Apple through the App Store
          (StoreKit). We receive no name, email address or payment details, only an anonymous confirmation that
          unlocks the purchase on your device.
        </p>
      </Section>

      <Section>
        <h2>6. Shortcuts</h2>
        <p>
          If you set up the optional Shortcuts automation, it runs on your device through Apple&apos;s Shortcuts
          app. The App receives only the request to turn the reserve on or off.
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
          You can remove the App&apos;s Screen Time access at any time in Settings &gt; Screen Time &gt; Apps with
          Screen Time access.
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
