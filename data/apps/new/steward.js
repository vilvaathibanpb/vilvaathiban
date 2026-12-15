// Steward: Battery Budget (iOS, not on the App Store yet). English-only landing page.
// No App Store id until the listing is created, so `iosPlanned` marks it as an
// iPhone app and the page shows "Coming soon to the App Store".
// No screenshots yet: `screenshots: []` hides the gallery.
// Never claim it saves or extends battery life: it budgets screen time, estimated from typical drain rates.
export default {
  slug: "steward",
  iconBase: "steward",
  name: "Steward",
  alternateNames: [
    "Steward: Battery Budget",
    "battery budget app",
    "battery budget for apps iphone",
    "app time limit by battery",
    "battery reserve app iphone",
  ],
  iosPlanned: true,
  live: false,
  enOnly: true,
  androidPlanned: false,
  freePill: "Free · Pro $4.99 once",
  pills: ["onDevice", "offline"],
  operatingSystem: "iOS 17 or later",
  datePublished: "2026-12-15",
  price: { amount: "0", label: "Free · Steward Pro $4.99 one-time" },
  color: "#D9B36C",
  category: "UtilitiesApplication",
  head: {
    title: "Battery Budget for iPhone Apps: Give Each App a Share — Steward",
    description:
      "Give your iPhone apps a share of the battery, like chats 20% and games 10%. Steward turns each share into minutes of use and Screen Time pauses the app when they run out, until your next full charge.",
    keywords:
      "battery budget app, limit app by battery, battery reserve iphone, keep battery for calls, app limits iphone, screen time app limits, pause apps at low battery, battery percentage app limit, iphone battery planner, one-time purchase no subscription",
    ogTitle: "Give your apps a share of the battery: Steward",
    ogDescription:
      "Chats 20%, games 10%. Steward turns each share into minutes and Screen Time pauses the app when they run out. Plus a battery reserve for the apps you need. Coming soon to iPhone.",
  },
  h1: "A battery budget for your iPhone apps",
  answer:
    "Steward lets you give apps a share of your battery, say chats 20% and games 10%. iOS does not let any app measure another app's battery use, so Steward turns each share into minutes of use from typical drain rates for that kind of app (games about 18% an hour, chat about 6%). When the minutes are spent, Apple's Screen Time pauses the app until your next full charge or for 24 hours, with one \"5 more minutes\" per budget. A battery reserve (15% by default) pauses everything except the essentials you choose until you plug in; phone calls are never blocked. Free for 2 budgets; Steward Pro is a one-time $4.99 purchase, no subscription.",
  quickFacts: [
    ["Price", "Free for 2 budgets. Steward Pro $4.99 one-time, no subscription"],
    ["How it limits", "Apple's Screen Time pauses an app when its minutes run out"],
    ["Battery reserve", "15% by default; Pro sets it from 5% to 40%"],
    ["Requires", "iPhone, iOS 17 or later"],
  ],
  screenshotsTitle: "Screenshots",
  screenshots: [],
  howTo: {
    title: "How to set a battery budget with Steward",
    intro: "Pick the apps, give them a share of the battery, and let Screen Time keep the count.",
    steps: [
      { name: "Allow Screen Time access", text: "Steward uses Apple's Screen Time to pause apps. The permission is granted on the phone and the data stays there." },
      { name: "Make a budget", text: "Choose apps or categories, say what kind they are (chat, social, video, games, music, browsing) and give them a share, like 20%." },
      { name: "See the minutes", text: "Steward turns the share into minutes of use from typical drain rates, for example 20% of chat at about 6% an hour is around 3 hours 20 minutes." },
      { name: "Use your phone", text: "When the minutes are spent, the app is paused with a Screen Time shield. You get one \"5 more minutes\" per budget each cycle." },
      { name: "Charge to refresh", text: "Budgets refresh by themselves at the next full charge, or after 24 hours. You can also start a new cycle by hand." },
    ],
  },
  featuresTitle: "What it does",
  features: [
    { icon: "🔋", title: "A share of the battery per app", text: "Give chats, games, video or any app group a percentage of the battery and see it as minutes of use." },
    { icon: "⏸️", title: "Screen Time does the pausing", text: "When a budget is spent, Apple's Screen Time shields the app until the next full charge or for 24 hours." },
    { icon: "⏱️", title: "One more five minutes", text: "Each budget gets one \"5 more minutes\" per cycle for the message you have to finish." },
    { icon: "🛟", title: "Battery reserve", text: "At 15% (your choice from 5% to 40% with Pro), every app except your essentials pauses until you plug in. Phone calls are never blocked." },
    { icon: "⚡", title: "Shortcuts automation", text: "An optional Shortcuts automation turns the reserve on the moment the battery drops, and Low Power Mode with it." },
    { icon: "🔄", title: "Refreshes at full charge", text: "Budgets start over by themselves when the phone is fully charged. A button starts a new cycle any time." },
    { icon: "🔒", title: "No account, no tracking", text: "No sign-up, no ads, no analytics. Which apps you pick and how long you use them stay on the iPhone." },
  ],
  intentsTitle: "Questions this app answers",
  intents: [
    {
      h: "Can I limit an iPhone app by how much battery it uses?",
      p: "Not directly: iOS does not let any app measure another app's battery use. Steward gets close by turning a battery share into minutes, using typical drain rates for each kind of app (chat about 6% an hour, social 11%, video 13%, games 18%, music 4%, browsing 8%, other 9%). When the minutes are used up, Screen Time pauses the app.",
    },
    {
      h: "How do I keep enough battery for calls and maps?",
      p: "Turn on the battery reserve. When the battery falls to the reserve level (15% by default), every app except the essentials you choose, like Maps or your banking app, is paused until the phone is plugged in. Phone calls are never blocked.",
    },
    {
      h: "Does it need a subscription?",
      p: "No. The free version has 2 budgets, a reserve fixed at 15% and up to 3 essentials. Steward Pro is a one-time $4.99 purchase that unlocks unlimited budgets, a reserve from 5% to 40% and unlimited essentials.",
    },
    {
      h: "Can Steward see which apps I use?",
      p: "No. The apps you pick and your usage are handled by Apple's Screen Time frameworks on the phone. Steward never sees app names or usage history off the device and cannot send them anywhere.",
    },
  ],
  compare: {
    title: "Steward vs Screen Time app limits and Low Power Mode",
    intro: "Screen Time limits count minutes per day. Low Power Mode trims background work. Steward plans your apps around the battery you have left.",
    columns: ["", "Steward", "Screen Time app limits", "Low Power Mode"],
    rows: [
      ["Limit set as a share of the battery", "✓", "✗ Minutes per day", "✗"],
      ["Refreshes at full charge", "✓", "✗ At midnight", "✗"],
      ["Pauses all but essentials at low battery", "✓", "✗", "✗"],
      ["Phone calls always allowed", "✓", "✓", "✓"],
      ["Price", "Free, Pro $4.99 once", "Built in", "Built in"],
    ],
  },
  faqs: [
    {
      q: "How much does Steward cost?",
      a: "Steward is free with 2 budgets, a battery reserve fixed at 15% and up to 3 essentials. Steward Pro is a one-time $4.99 purchase: unlimited budgets, a reserve from 5% to 40% and unlimited essentials. No subscription.",
    },
    {
      q: "Why minutes and not exact battery percentages?",
      a: "iOS does not let any app read how much battery another app uses. Steward estimates from typical drain rates per kind of app, so the minutes are a fair guide, not a measurement.",
    },
    {
      q: "Does Steward make my battery last longer?",
      a: "Steward does not change how your iPhone uses power. It helps you decide where your battery goes by pausing apps when their share is spent, and by keeping a reserve for the apps you need.",
    },
    {
      q: "What happens when a budget runs out?",
      a: "Screen Time pauses the apps in it with a shield until your next full charge or for 24 hours. Each budget has one \"5 more minutes\" per cycle.",
    },
    {
      q: "Will the reserve block phone calls?",
      a: "No. Phone calls are never blocked. Everything except the essentials you choose pauses until the phone is plugged in.",
    },
    {
      q: "Does it need an account or internet?",
      a: "No account and no internet connection. Settings are stored on the iPhone.",
    },
    {
      q: "Is there an Android version?",
      a: "No. Steward is iPhone-only.",
    },
  ],
  guides: [],
  related: [
    { name: "Foldie", href: "/apps/duo-instant", blurb: "An instant-film camera for iPhone, built for iPhone Duo. Prints develop in about 40 seconds." },
    { name: "Night Cam: Stars & Aurora", href: "/apps/night-cam", blurb: "Free aurora forecast for your area and an iPhone camera for the Moon, stars and northern lights." },
    { name: "Teleprompter: Camera Overlay", href: "/apps/teleprompter-camera-overlay", blurb: "A free iPhone teleprompter that floats your script over the camera and scrolls as you speak." },
  ],
  disclaimer:
    "Steward's minutes are estimates from typical drain rates; iOS does not let apps measure another app's battery use. Steward does not change how your iPhone uses power. iPhone and Screen Time are trademarks of Apple Inc. Steward is not affiliated with Apple.",
};
