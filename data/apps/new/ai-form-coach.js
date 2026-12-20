// AI Form Coach with Rep Counter (iOS, not on the App Store yet). English-only landing page.
// No App Store id until the listing is created, so `iosPlanned` marks it as an
// iPhone app and the page shows "Coming soon to the App Store".
// No screenshots yet: `screenshots: []` hides the gallery.
// Form guidance only, never medical advice. Video is analysed on the device and never uploaded or recorded.
export default {
  slug: "ai-form-coach",
  iconBase: "ai-form-coach",
  name: "AI Form Coach",
  alternateNames: [
    "AI Form Coach with Rep Counter",
    "rep counter app",
    "pushup counter",
    "squat counter",
    "AI form check",
    "form coach app",
    "exercise form correction app",
  ],
  iosPlanned: true,
  live: false,
  enOnly: true,
  androidPlanned: false,
  freePill: "Free · Remove Ads once",
  pills: ["onDevice"],
  operatingSystem: "iOS 17 or later",
  datePublished: "2026-12-20",
  price: { amount: "0", label: "Free with ads · one-time Remove Ads purchase" },
  color: "#7ED957",
  category: "HealthAndFitnessApplication",
  head: {
    title: "AI Form Coach & Rep Counter for iPhone: Spoken Form Cues — AI Form Coach",
    description:
      "A rep counter app that watches your form through the iPhone camera and speaks cues in real time. Pushup counter, squat counter and 200+ exercises, analysed on the device. Video is never uploaded.",
    keywords:
      "rep counter app, pushup counter, squat counter, AI form check, form coach app, exercise form correction app, workout rep counter iphone, form score, on-device pose detection",
    ogTitle: "AI Form Coach: a rep counter that talks you through your form",
    ogDescription:
      "Prop up your iPhone, start the set and hear form cues as you move. Counts reps, times holds, scores your form. Video stays on the device. Coming soon to iPhone.",
  },
  h1: "An AI form coach and rep counter for your iPhone",
  answer:
    "AI Form Coach watches you through the iPhone camera, counts your reps and speaks form cues while you move. It covers 200+ exercises, from pushups and squats to timed holds, with side, front or back camera views. The video is analysed on the device with Apple's Vision framework to find your body joints; it is never uploaded and never recorded. At the end of a set you get a summary with a form score and can make an Instagram-ready share card. Free with ads, or remove the ads with a one-time purchase; no subscription, no account.",
  quickFacts: [
    ["Price", "Free with ads. One-time Remove Ads purchase, no subscription"],
    ["Exercises", "200+, with rep counting or a hold timer"],
    ["Privacy", "Video is analysed on the device, never uploaded or recorded"],
    ["Languages", "46"],
    ["Requires", "iPhone, iOS 17 or later"],
  ],
  screenshotsTitle: "Screenshots",
  screenshots: [],
  howTo: {
    title: "How to check your form with AI Form Coach",
    intro: "Pick an exercise, set the phone down where it can see you, and start the set.",
    steps: [
      { name: "Pick an exercise", text: "Choose from 200+ exercises, like pushups or squats." },
      { name: "Choose the camera view", text: "Use the side, front or back view that suits the exercise. The app remembers your choice for each exercise." },
      { name: "Start the set", text: "Step into the frame. The app finds your body joints on the device, counts reps or times the hold, and speaks form cues as you go." },
      { name: "See the summary", text: "When the set ends you get a summary with your reps and a form score." },
      { name: "Share if you like", text: "Make a share card (skeleton, rep wave, photo or sticker) and share it through the iOS share sheet. Nothing is uploaded by the app." },
    ],
  },
  featuresTitle: "What it does",
  features: [
    { icon: "🗣️", title: "Spoken form cues in real time", text: "Hear what to fix while you move, using Apple's on-device speech. Turn cues off or change the sensitivity in Settings." },
    { icon: "🔢", title: "Rep counting and hold timer", text: "Counts reps for moves like pushups and squats, and times holds." },
    { icon: "🏋️", title: "200+ exercises", text: "Pick from more than 200 exercises and the camera view that suits each one: side, front or back." },
    { icon: "📊", title: "Set summary with form score", text: "Every set ends with a summary of your reps and a score for your form." },
    { icon: "📸", title: "Instagram-ready share cards", text: "Turn a set into a skeleton, rep wave, photo or sticker card and share it through the iOS share sheet." },
    { icon: "🔒", title: "Video stays on your iPhone", text: "Body joints are found on the device with Apple's Vision framework. Video is never uploaded or recorded. No account." },
    { icon: "🌍", title: "46 languages", text: "The app is available in 46 languages." },
  ],
  intentsTitle: "Questions this app answers",
  intents: [
    {
      h: "Is there an app that counts pushups and squats with the camera?",
      p: "Yes. Prop up your iPhone so it can see you and AI Form Coach counts each rep as you move, and times holds. It works for 200+ exercises.",
    },
    {
      h: "Can an app check my exercise form?",
      p: "AI Form Coach finds your body joints with Apple's Vision framework and speaks form cues during the set, then gives a form score at the end. It is form guidance, not medical advice: stop if anything hurts.",
    },
    {
      h: "Does the app upload or record my workout video?",
      p: "No. The camera video is analysed on the iPhone and never uploaded or recorded to disk. There is no account and no servers of ours.",
    },
    {
      h: "Is it free?",
      p: "Yes, with an ad before each set. A one-time Remove Ads purchase takes the ads away for good. There is no subscription.",
    },
  ],
  compare: {
    title: "AI Form Coach vs counting in your head and filming yourself",
    intro: "Counting in your head loses track mid-set. Filming yourself shows your form only after the set. AI Form Coach counts and talks you through it while you move.",
    columns: ["", "AI Form Coach", "Counting in your head", "Filming yourself"],
    rows: [
      ["Counts reps for you", "✓", "✗", "✗"],
      ["Form cues during the set", "✓ Spoken", "✗", "✗ Only afterwards"],
      ["Form score after the set", "✓", "✗", "✗"],
      ["Video saved on your phone", "✗ Never recorded", "✗", "✓"],
      ["Price", "Free with ads, Remove Ads once", "Free", "Free"],
    ],
  },
  faqs: [
    {
      q: "How much does AI Form Coach cost?",
      a: "It is free with an ad before each set. A one-time Remove Ads in-app purchase, handled by Apple, removes them. No subscription.",
    },
    {
      q: "Which exercises does it support?",
      a: "More than 200, with rep counting for moves like pushups and squats and a hold timer for timed holds. For each exercise you can pick the side, front or back camera view.",
    },
    {
      q: "Is my video uploaded?",
      a: "No. The app finds your body joints on the iPhone with Apple's Vision framework. Video is never uploaded and never recorded to disk.",
    },
    {
      q: "Does it use the microphone?",
      a: "No. Spoken cues use Apple's on-device speech, and no audio is recorded.",
    },
    {
      q: "Can I share my set?",
      a: "Yes. At the end of a set you can make a skeleton, rep wave, photo or sticker card and share it through the iOS share sheet. Nothing is uploaded by the app.",
    },
    {
      q: "Is it medical advice?",
      a: "No. AI Form Coach gives form guidance, not medical advice. Stop if anything hurts.",
    },
    {
      q: "Is there an Android version?",
      a: "No. AI Form Coach is iPhone-only.",
    },
  ],
  guides: [],
  related: [
    { name: "Foldie", href: "/apps/duo-instant", blurb: "An instant-film camera for iPhone, built for iPhone Duo. Prints develop in about 40 seconds." },
    { name: "Steward", href: "/apps/steward", blurb: "Give your iPhone apps a share of the battery, like chats 20% and games 10%." },
    { name: "Teleprompter: Camera Overlay", href: "/apps/teleprompter-camera-overlay", blurb: "A free iPhone teleprompter that floats your script over the camera and scrolls as you speak." },
  ],
  disclaimer:
    "AI Form Coach gives form guidance, not medical advice. Stop if anything hurts. iPhone is a trademark of Apple Inc. AI Form Coach is not affiliated with Apple.",
};
