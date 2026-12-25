// On-site blog posts, rendered at /blog and /blog/[slug].
//
// HOW TO ADD A POST (also used by automated runs):
// 1. Append an object to the `posts` array below with this shape:
//    {
//      slug: "kebab-case-url-slug",            // becomes /blog/<slug>
//      title: "Post title",
//      description: "1-2 sentence summary used for meta description / OG / cards",
//      datePublished: "YYYY-MM-DD",
//      readingMinutes: 7,
//      content: [                               // ordered sections
//        {
//          heading: "Section heading",          // omit on the first section for an intro
//          blocks: [
//            { type: "p", text: "Paragraph. Wrap inline code in `backticks`." },
//            { type: "list", items: ["Item one", "Item `two`"] },
//            { type: "code", language: "jsx", code: "const x = 1;" },
//          ],
//        },
//      ],
//    }
// 2. Add a <url> entry for https://www.vilvaathiban.com/blog/<slug> to public/sitemap.xml.
// No other changes are needed — /blog and /blog/[slug] pick posts up statically.

import { appPosts } from "./appPosts";
import { mcpGuides } from "./mcpGuides";

export const posts = [
  {
    slug: "react-19-form-actions",
    title:
      "React 19 Form Actions: useActionState, useFormStatus and useOptimistic Explained",
    description:
      "How React 19's Actions replace the useState/loading/error boilerplate in forms — a practical walkthrough of useActionState, useFormStatus and useOptimistic with real code.",
    datePublished: "2026-08-01",
    readingMinutes: 8,
    content: [
      {
        blocks: [
          {
            type: "p",
            text: "Forms are where React boilerplate has always piled up. Even a small newsletter signup usually grows three pieces of state — the input value, a `submitting` flag, an `error` message — plus a `handleSubmit` with a `try/catch/finally`, and often a stray `useEffect` to reset things afterwards. Every codebase I have worked in reinvents this pattern slightly differently, and every version has the same bugs: double submits, loading spinners that never stop, error states that survive a successful retry.",
          },
          {
            type: "p",
            text: "React 19 folds that whole pattern into the framework. Functions passed to a form's `action` prop become *Actions*: async functions whose pending, error and result states React tracks for you. Three hooks expose that tracking — `useActionState`, `useFormStatus` and `useOptimistic`. This post migrates a typical form to them, step by step, and finishes with an honest look at when you should *not* use them.",
          },
        ],
      },
      {
        heading: "The baseline: manual state everywhere",
        blocks: [
          {
            type: "p",
            text: "Here is the form most of us have written a hundred times — a feedback box that POSTs to an API:",
          },
          {
            type: "code",
            language: "jsx",
            code: `function Feedback() {
  const [message, setMessage] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState(null);

  async function handleSubmit(e) {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      await sendFeedback(message);
      setMessage("");
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={handleSubmit}>
      <textarea
        value={message}
        onChange={(e) => setMessage(e.target.value)}
      />
      <button disabled={submitting}>
        {submitting ? "Sending..." : "Send"}
      </button>
      {error && <p role="alert">{error}</p>}
    </form>
  );
}`,
          },
          {
            type: "p",
            text: "Nothing here is *wrong*, but notice how much of it is ceremony: three `useState` calls, a manual `preventDefault`, and a `finally` block whose only job is to un-stick the spinner. None of it is specific to this form — it is the same scaffolding every mutation needs.",
          },
        ],
      },
      {
        heading: "Step 1 — useActionState: the whole lifecycle in one hook",
        blocks: [
          {
            type: "p",
            text: "`useActionState` takes an action function and an initial state, and returns three things: the latest state your action returned, a wrapped action to pass to the form, and an `isPending` flag. The same form becomes:",
          },
          {
            type: "code",
            language: "jsx",
            code: `import { useActionState } from "react";

async function submitFeedback(prevState, formData) {
  const message = formData.get("message");
  if (!message || message.trim().length < 5) {
    return { error: "Please write at least a few words." };
  }
  try {
    await sendFeedback(message);
    return { error: null, success: true };
  } catch (err) {
    return { error: err.message };
  }
}

function Feedback() {
  const [state, formAction, isPending] = useActionState(
    submitFeedback,
    { error: null }
  );

  return (
    <form action={formAction}>
      <textarea name="message" />
      <button disabled={isPending}>
        {isPending ? "Sending..." : "Send"}
      </button>
      {state.error && <p role="alert">{state.error}</p>}
      {state.success && <p>Thanks for the feedback!</p>}
    </form>
  );
}`,
          },
          {
            type: "p",
            text: "Three details are worth calling out. First, the input is *uncontrolled*: it has a `name`, and React hands your action a real `FormData` object — no `value`/`onChange` pair, no state update on every keystroke. Second, the action's first argument is the *previous* state, which makes multi-step flows (wizards, retry counters) natural. Third, React resets the form's fields after a successful action dispatch, matching native browser behaviour.",
          },
          {
            type: "p",
            text: "Error handling stops being your problem to orchestrate. Whatever your action returns becomes the new `state` — a validation message, a success flag, field-level errors. There is no way to forget the `finally`, because there is no `finally`.",
          },
          {
            type: "p",
            text: "One habit worth building early: treat the returned state as a small, serialisable result object rather than dumping arbitrary data into it. `{ error, success, fieldErrors }` covers most forms, keeps the JSX conditions readable, and — if you later move the action to the server — survives the serialisation boundary without changes.",
          },
        ],
      },
      {
        heading: "Step 2 — useFormStatus: pending UI without prop drilling",
        blocks: [
          {
            type: "p",
            text: "Design systems hit an annoying problem with the version above: the submit button needs `isPending`, so every form has to thread that prop into the shared `<SubmitButton>`. `useFormStatus` (from `react-dom`) removes the threading — it reads the status of the nearest parent `<form>`, like a context provider you get for free:",
          },
          {
            type: "code",
            language: "jsx",
            code: `import { useFormStatus } from "react-dom";

function SubmitButton({ children }) {
  const { pending } = useFormStatus();
  return (
    <button type="submit" disabled={pending}>
      {pending ? "Sending..." : children}
    </button>
  );
}

// Works inside ANY form, with zero props:
<form action={formAction}>
  <textarea name="message" />
  <SubmitButton>Send</SubmitButton>
</form>`,
          },
          {
            type: "p",
            text: "The one gotcha: `useFormStatus` only works in a component rendered *inside* the `<form>`. Calling it in the same component that renders the form returns a non-pending status — it behaves like a consumer, not an observer. Build a small `SubmitButton` once, drop it into every form in the app, and delete a prop from all of them.",
          },
        ],
      },
      {
        heading: "Step 3 — useOptimistic: instant feedback for slow mutations",
        blocks: [
          {
            type: "p",
            text: "Some mutations should not feel asynchronous at all. When someone posts a comment, waiting 800 ms for the round trip before showing it makes the app feel broken. `useOptimistic` lets you render the expected result immediately, and React automatically reverts to the real state if the action fails or when it settles:",
          },
          {
            type: "code",
            language: "jsx",
            code: `import { useOptimistic, useRef } from "react";

function Comments({ comments, postComment }) {
  const formRef = useRef(null);
  const [optimisticComments, addOptimistic] = useOptimistic(
    comments,
    (current, newText) => [
      ...current,
      { id: "optimistic", text: newText, sending: true },
    ]
  );

  async function action(formData) {
    const text = formData.get("text");
    addOptimistic(text);
    formRef.current?.reset();
    await postComment(text); // server confirms; props update
  }

  return (
    <>
      <ul>
        {optimisticComments.map((c) => (
          <li key={c.id} style={{ opacity: c.sending ? 0.5 : 1 }}>
            {c.text}
          </li>
        ))}
      </ul>
      <form action={action} ref={formRef}>
        <input name="text" />
        <SubmitButton>Post</SubmitButton>
      </form>
    </>
  );
}`,
          },
          {
            type: "p",
            text: "The mental model matters here: `useOptimistic` is a *view* over your canonical state, valid only while an action is in flight. You never reconcile it by hand. When the action finishes and the real `comments` prop updates, the optimistic layer evaporates. If the request throws, React rolls the UI back to the last confirmed state — your error UI (from `useActionState`, naturally) takes it from there.",
          },
        ],
      },
      {
        heading: "Do you need a server framework for this?",
        blocks: [
          {
            type: "p",
            text: "A common misconception is that Actions only exist for Next.js-style Server Actions. They pair well — passing a server function to `action` gives you progressive enhancement, where the form can submit before JavaScript hydrates — but none of the hooks above require a server framework. An action is just an async function; everything in this post runs in a plain client-rendered React 19 app calling `fetch`.",
          },
          {
            type: "p",
            text: "Under the hood, Actions are built on transitions — dispatching one is essentially `useTransition` with form ergonomics. That is why `isPending` behaves exactly like a transition's pending flag, why the UI stays responsive while the action runs, and why multiple submissions queue sanely instead of racing each other. If you already understand transitions, you understand Actions.",
          },
          {
            type: "p",
            text: "That said, these hooks are not the answer to every form:",
          },
          {
            type: "list",
            items: [
              "**Live, per-keystroke validation** still wants controlled inputs or a library. Actions run on submit; they do not observe typing.",
              "**Complex multi-field forms** — dependent fields, arrays of inputs, dirty tracking — remain the territory of `react-hook-form` and friends, which have themselves added action support rather than being replaced by it.",
              "**Anything below React 19** (or React DOM for `useFormStatus`) cannot use these APIs — check your version before refactoring a shared component library.",
            ],
          },
        ],
      },
      {
        heading: "Takeaways",
        blocks: [
          {
            type: "list",
            items: [
              "Pass async functions to `<form action={...}>` and stop calling `preventDefault` for mutations.",
              "`useActionState` replaces the `useState` trio (value/loading/error) with one hook whose state is whatever your action returns.",
              "`useFormStatus` belongs in your design-system submit button — write it once, delete the `isPending` prop everywhere.",
              "`useOptimistic` is for mutations that should feel instant; it reverts automatically on failure, so you write no rollback code.",
              "Reach for form libraries when the *editing* is complex; reach for Actions when the *submission* is the complex part.",
            ],
          },
          {
            type: "p",
            text: "The through-line of React 19's form story is that submission state is now framework state. The less of it you own, the less of it you can get wrong.",
          },
        ],
      },
    ],
  },
  {
    slug: "javascript-iterator-helpers",
    title:
      "JavaScript Iterator Helpers: Lazy .map, .filter and .take Pipelines Without Intermediate Arrays",
    description:
      "Iterator helpers are now Baseline in every browser. A hands-on guide to .map, .filter, .take and .toArray — lazy pipelines with no intermediate arrays.",
    datePublished: "2026-08-02",
    readingMinutes: 7,
    content: [
      {
        blocks: [
          {
            type: "p",
            text: "Chained array methods are the most idiomatic thing in JavaScript — and one of the most quietly wasteful. Every `.map` and `.filter` in a chain allocates a brand-new array and walks the whole input, even if you only wanted the first three results. For years the fix was a manual `for` loop or a helper library like Lodash's lazy chains.",
          },
          {
            type: "p",
            text: "As of 2025, the fix is built into the language. *Iterator helpers* — part of ES2025 — put `.map`, `.filter`, `.take`, `.drop`, `.flatMap`, `.reduce` and friends directly on iterators, evaluated lazily, one element at a time. And since Safari 18.4 shipped in March 2025 they are **Baseline Newly Available**: every major browser plus Node.js 22+ supports them natively, no polyfill required. This post is a practical tour: what they are, where the laziness actually pays off, and the gotchas that bite people coming from array methods.",
          },
        ],
      },
      {
        heading: "The problem with chained array methods",
        blocks: [
          {
            type: "p",
            text: "Here is a chain most of us write weekly — grab the names of the first three active users:",
          },
          {
            type: "code",
            language: "js",
            code: `const firstThree = users
  .filter((u) => u.active)   // allocates array #1, walks all users
  .map((u) => u.name)        // allocates array #2, walks all matches
  .slice(0, 3);              // allocates array #3, throws the rest away`,
          },
          {
            type: "p",
            text: "With 50 users, nobody cares. With 50,000 rows from an API, or lines from a parsed file, you are allocating and walking three full collections to keep three items. The code *looks* like a pipeline, but it executes as three separate loops.",
          },
        ],
      },
      {
        heading: "The same pipeline, lazily",
        blocks: [
          {
            type: "p",
            text: "Iterator helpers live on iterator objects, not on arrays. To use them on an array you first ask for its iterator with `.values()`, then chain, then collect with `.toArray()`:",
          },
          {
            type: "code",
            language: "js",
            code: `const firstThree = users
  .values()                  // an iterator — no copy made
  .filter((u) => u.active)
  .map((u) => u.name)
  .take(3)
  .toArray();`,
          },
          {
            type: "p",
            text: "This reads almost identically but executes completely differently. Nothing runs until `.toArray()` starts pulling values. Each element then flows through the whole pipeline individually — filtered, mapped, counted by `.take` — and the moment three results exist, the source iterator is closed. No intermediate arrays, one pass, early exit for free.",
          },
          {
            type: "p",
            text: "You can prove the laziness with a counter:",
          },
          {
            type: "code",
            language: "js",
            code: `let calls = 0;

const result = bigArray
  .values()
  .map((n) => {
    calls++;
    return n * n;
  })
  .take(3)
  .toArray();

console.log(calls); // 3 — not bigArray.length`,
          },
          {
            type: "p",
            text: "The full helper set on `Iterator.prototype`: `map`, `filter`, `take`, `drop`, `flatMap` for transforming, and `reduce`, `toArray`, `forEach`, `some`, `every`, `find` for consuming. The consumers are eager — they drain the iterator (though `some`, `every` and `find` still stop early when they can). Callbacks receive `(value, index)` just like their array counterparts.",
          },
        ],
      },
      {
        heading: "Where it gets fun: generators and infinite sequences",
        blocks: [
          {
            type: "p",
            text: "Because generators are iterators, every generator you already have grew these methods overnight. That makes previously awkward patterns one-liners — including infinite sequences, which array methods cannot represent at all:",
          },
          {
            type: "code",
            language: "js",
            code: `function* naturals() {
  let n = 1;
  while (true) yield n++;
}

const firstFiveSquares = naturals()
  .map((n) => n * n)
  .take(5)
  .toArray(); // [1, 4, 9, 16, 25]`,
          },
          {
            type: "p",
            text: "An infinite loop, `.map` over it, and it terminates — because `.take(5)` stops pulling after five values. This is the mental model shift: array methods push every element through each stage; iterator helpers let the *end* of the pipeline pull only what it needs.",
          },
          {
            type: "p",
            text: "A more realistic use: streaming over a large log without materialising every line, match, and mapped result as separate arrays.",
          },
          {
            type: "code",
            language: "js",
            code: `function* lines(text) {
  let start = 0;
  while (start < text.length) {
    let end = text.indexOf("\\n", start);
    if (end === -1) end = text.length;
    yield text.slice(start, end);
    start = end + 1;
  }
}

const firstTenErrors = lines(logText)
  .filter((line) => line.includes("ERROR"))
  .map((line) => "[log] " + line.slice(0, 120))
  .take(10)
  .toArray();`,
          },
          {
            type: "p",
            text: "Ten matches found, iteration stops — even if the log has a million lines after them. And aggregation works without ever building an array at all:",
          },
          {
            type: "code",
            language: "js",
            code: `const totalPaid = orders
  .values()
  .filter((o) => o.status === "paid")
  .reduce((sum, o) => sum + o.amount, 0);`,
          },
        ],
      },
      {
        heading: "Iterator.from: adopting things that are not quite iterators",
        blocks: [
          {
            type: "p",
            text: "Plenty of iterable things do not inherit from `Iterator.prototype` — hand-written objects with a `next()` method, iterators from older libraries. The static `Iterator.from()` wraps any iterator *or* iterable and returns an object with the full helper set:",
          },
          {
            type: "code",
            language: "js",
            code: `const httpsLinks = Iterator.from(document.querySelectorAll("a"))
  .map((a) => a.href)
  .filter((href) => href.startsWith("https://"))
  .toArray();`,
          },
          {
            type: "p",
            text: "Maps and Sets need no wrapping — `map.entries()`, `map.keys()`, `set.values()` all return proper iterators, so you can filter a Map's entries without the old `[...map.entries()]` spread-then-filter dance.",
          },
        ],
      },
      {
        heading: "Gotchas coming from array methods",
        blocks: [
          {
            type: "p",
            text: "The helper names are deliberately familiar, which makes it easy to assume array semantics that do not hold. Four differences cause nearly all the surprises in practice:",
          },
          {
            type: "list",
            items: [
              "**Iterators are single-use.** Once consumed, they are done: calling `.toArray()` twice on the same chain yields the results once, then an empty array. Build the chain fresh (or from a fresh `.values()` call) each time you need it.",
              "**No `sort`, `reverse`, `includes` or `at`.** Anything that needs the whole collection or random access is deliberately absent — collect with `.toArray()` first, then use array methods.",
              "**Arrays are still fine.** For a few hundred elements, chained array methods are simpler to debug and effectively just as fast. Reach for iterator helpers when inputs are large, expensive to produce, or unbounded — not by default.",
              "**These are sync-only.** Async iterator helpers (for `for await` streams) are a separate proposal still moving through TC39 — for async sources today you still write the loop yourself.",
            ],
          },
        ],
      },
      {
        heading: "Takeaways",
        blocks: [
          {
            type: "list",
            items: [
              "Iterator helpers are Baseline: all modern browsers and Node.js 22+ ship them — you can use them in production code today.",
              "`array.values().filter(...).map(...).take(n).toArray()` gives you the familiar chain with one pass, no intermediate arrays, and early exit.",
              "Generators get the methods for free, which finally makes infinite and streaming sequences pleasant to work with.",
              "`Iterator.from()` upgrades third-party or hand-rolled iterators to the full helper API.",
              "Remember the two big differences from arrays: chains are lazy until consumed, and iterators are spent after one use.",
            ],
          },
          {
            type: "p",
            text: "The pattern to internalise is *pull, not push*: describe the pipeline, and let the consumer decide how much work actually happens. It is the cheapest performance win the language has handed us in years — it just looks like the code you were already writing.",
          },
        ],
      },
    ],
  },
  {
    slug: "javascript-temporal-api-practical-guide",
    title:
      "The Temporal API Is Finally Here: A Practical Guide to JavaScript's New Dates",
    description:
      "Temporal is now shipping in Chrome and Firefox. A hands-on tour of PlainDate, ZonedDateTime, Instant and Duration — with the recipes you actually need day to day.",
    datePublished: "2026-08-03",
    readingMinutes: 9,
    content: [
      {
        blocks: [
          {
            type: "p",
            text: "For as long as JavaScript has existed, `Date` has been its most reliably broken corner. Months are zero-indexed, everything is secretly mutable, parsing behavior varies between engines, and time zones are a guessing game. We have all shipped at least one off-by-one-day bug because of it — and then shipped a date library to apologize.",
          },
          {
            type: "p",
            text: "That era is finally ending. **Temporal**, the TC39 proposal that has been in the works for the better part of a decade, shipped in Firefox 139 and reached Chrome stable in version 144 earlier this year, with Safari's implementation underway in Technology Preview. It is a complete, immutable, time-zone-aware replacement for `Date` — built into the language, no library required. This post is a practical tour: the mental model, the recipes you will use weekly, and how to adopt it today without breaking older browsers.",
          },
        ],
      },
      {
        heading: "The mental model: pick the right type",
        blocks: [
          {
            type: "p",
            text: "The single biggest idea in Temporal is that \"a date\" is not one thing. `Date` forced every concept — a birthday, a meeting time, a timestamp — into one object that was always secretly a millisecond count in UTC. Temporal splits these into distinct immutable types, and once you pick the right one, most bugs become unrepresentable:",
          },
          {
            type: "list",
            items: [
              "`Temporal.PlainDate` — a calendar date with no time and no zone. Birthdays, invoices, deadlines.",
              "`Temporal.PlainTime` — a wall-clock time with no date. \"The shop opens at 09:00.\"",
              "`Temporal.PlainDateTime` — date plus wall time, still zone-free. \"The meeting is at 2pm on March 3rd\" before you know where.",
              "`Temporal.ZonedDateTime` — a real moment anchored to a time zone. Calendar events, flight departures.",
              "`Temporal.Instant` — an exact point on the global timeline. Log timestamps, `createdAt` fields.",
              "`Temporal.Duration` — a span of time. \"3 hours 20 minutes\", \"2 months\".",
            ],
          },
          {
            type: "p",
            text: "Rule of thumb: store `Instant`s, schedule with `ZonedDateTime`, and do business logic with `PlainDate`. If you find yourself reaching for `PlainDateTime`, ask whether you actually know the zone — you usually do.",
          },
        ],
      },
      {
        heading: "Everyday recipes",
        blocks: [
          {
            type: "p",
            text: "Here is the stuff you do every week, side by side with the old pain. Today's date, without the `new Date()` timezone roulette:",
          },
          {
            type: "code",
            language: "js",
            code: "const today = Temporal.Now.plainDateISO();\n// => 2026-08-03 (a PlainDate, in the user's zone)\n\nconst inBerlin = Temporal.Now.plainDateISO(\"Europe/Berlin\");\n// today's date in a specific zone, explicitly",
          },
          {
            type: "p",
            text: "Parsing is strict and predictable — ISO 8601 strings only, no more \"works in Chrome, NaN in Safari\":",
          },
          {
            type: "code",
            language: "js",
            code: "const date = Temporal.PlainDate.from(\"2026-08-03\");\nconst dt = Temporal.ZonedDateTime.from(\n  \"2026-08-03T09:30:00+02:00[Europe/Berlin]\"\n);\n\ndate.year;      // 2026\ndate.month;     // 8  <- one-indexed. August is 8. Rejoice.\ndate.dayOfWeek; // 1  <- ISO: Monday is 1, Sunday is 7",
          },
          {
            type: "p",
            text: "Arithmetic returns new objects — nothing mutates, and you never touch milliseconds math again:",
          },
          {
            type: "code",
            language: "js",
            code: "const due = today.add({ days: 14 });\nconst lastMonth = today.subtract({ months: 1 });\n\n// difference between two dates, in the unit you want\nconst days = today.until(due).days;            // 14\nconst age = birthday.until(today, {\n  largestUnit: \"years\",\n}); // => a Duration like P34Y6M12D",
          },
          {
            type: "p",
            text: "Comparison finally has a real API instead of subtracting objects and hoping:",
          },
          {
            type: "code",
            language: "js",
            code: "Temporal.PlainDate.compare(a, b); // -1, 0, or 1\nconst sorted = dates.sort(Temporal.PlainDate.compare);\na.equals(b); // true / false",
          },
        ],
      },
      {
        heading: "Time zones and DST, handled correctly by default",
        blocks: [
          {
            type: "p",
            text: "This is where Temporal earns its decade of design work. A `ZonedDateTime` knows its zone, so arithmetic respects daylight saving transitions instead of silently drifting an hour:",
          },
          {
            type: "code",
            language: "js",
            code: "const zdt = Temporal.ZonedDateTime.from(\n  \"2026-03-28T12:00:00+01:00[Europe/Berlin]\"\n);\n\n// add one day across the DST switch (clocks jump forward)\nzdt.add({ days: 1 }).toString();\n// => 2026-03-29T12:00:00+02:00[Europe/Berlin]\n// still noon on the wall clock - offset changed, not the hour\n\n// add 24 exact hours instead - a different question!\nzdt.add({ hours: 24 }).toString();\n// => 2026-03-29T13:00:00+02:00[Europe/Berlin]",
          },
          {
            type: "p",
            text: "Notice what happened: *a day* and *24 hours* are different things near a DST boundary, and Temporal lets you say which one you mean. This is exactly the class of bug that used to surface twice a year as \"the report is off by an hour, but only for European users, but only in March.\"",
          },
          {
            type: "p",
            text: "Converting between zones is explicit and lossless:",
          },
          {
            type: "code",
            language: "js",
            code: "const meeting = Temporal.ZonedDateTime.from(\n  \"2026-08-10T15:00:00+05:30[Asia/Kolkata]\"\n);\nmeeting.withTimeZone(\"America/New_York\").toString();\n// => 2026-08-10T05:30:00-04:00[America/New_York]",
          },
        ],
      },
      {
        heading: "Instants and timestamps",
        blocks: [
          {
            type: "p",
            text: "For machine time — logs, tokens, `createdAt` columns — use `Temporal.Instant`. It interoperates cleanly with everything you already have:",
          },
          {
            type: "code",
            language: "js",
            code: "const now = Temporal.Now.instant();\nnow.toString();            // 2026-08-03T11:20:31.442Z\nnow.epochMilliseconds;     // for APIs that want a number\n\n// from a legacy Date\nconst inst = legacyDate.toTemporalInstant();\n\n// render for a user, in their zone\ninst.toZonedDateTimeISO(\"Asia/Kolkata\").toPlainTime();",
          },
          {
            type: "p",
            text: "That `toTemporalInstant()` method on `Date.prototype` is the official bridge: incremental migration is a first-class use case, not an afterthought. New code can be fully Temporal while old modules keep handing you `Date`s.",
          },
        ],
      },
      {
        heading: "Using Temporal in production today",
        blocks: [
          {
            type: "p",
            text: "As of mid-2026 the support picture is: Firefox since 139, Chrome and Chromium-based browsers since 144, Safari in development (already visible in Technology Preview). Node has the proposal behind a flag in recent versions, and the `@js-temporal/polyfill` package covers everything else. That makes the pragmatic setup a feature-detected polyfill:",
          },
          {
            type: "code",
            language: "js",
            code: "// temporal.js - import this everywhere instead of the global\nimport { Temporal as Polyfill } from \"@js-temporal/polyfill\";\n\nexport const Temporal = globalThis.Temporal ?? Polyfill;",
          },
          {
            type: "p",
            text: "Browsers that ship Temporal natively pay zero bytes for the polyfill path once you code-split it, and everyone else gets identical behavior. When your browser support floor rises, you delete the file and change nothing else.",
          },
          {
            type: "list",
            items: [
              "Migrate the *boundaries* first: parse incoming strings into Temporal types immediately, and only convert to `Date` at the edge of libraries that require it.",
              "Replace date-fns/dayjs call sites opportunistically — most one-liners (add, diff, startOf-style logic) map directly onto Temporal methods.",
              "Keep using `Intl.DateTimeFormat` for display; every Temporal type plugs into `toLocaleString()` the way you would expect.",
            ],
          },
        ],
      },
      {
        heading: "When you still want a library (or plain old Date)",
        blocks: [
          {
            type: "p",
            text: "Temporal is deliberately low-level in places: there is no \"human friendly relative time\" formatter (that is `Intl.RelativeTimeFormat`'s job), no recurrence rules, and no calendar-week helpers beyond `weekOfYear`. Libraries will keep living above it, the way they now live above `Intl`. And if all a module does is stamp `Date.now()` into a log line, there is no prize for rewriting it.",
          },
          {
            type: "p",
            text: "But for everything that made dates in JavaScript miserable — parsing, zones, DST, immutability, arithmetic — the fix is now built into the platform. After nine years of proposal drafts, the boring answer is finally the right one: just use Temporal.",
          },
        ],
      },
    ],
  },
  {
    slug: "react-compiler-adoption-guide",
    title: "React Compiler in Practice: Adopting Automatic Memoization Without Surprises",
    description:
      "React Compiler auto-memoizes your components so you can delete most useMemo/useCallback calls. How it works, how to adopt it incrementally, and where it will not save you.",
    datePublished: "2026-08-04",
    readingMinutes: 8,
    content: [
      {
        blocks: [
          {
            type: "p",
            text: "For years, React performance work has meant sprinkling `useMemo`, `useCallback` and `React.memo` around the codebase and hoping you guessed the hot paths right. React Compiler — stable since its 1.0 release in October 2025 — changes the deal: it is a build-time compiler that analyzes your components and inserts fine-grained memoization automatically. You write plain React; the compiler writes the caching code you used to write by hand.",
          },
          {
            type: "p",
            text: "I have now migrated a couple of production apps to it, and the experience is mostly boring in the best way — but 'mostly' is doing some work in that sentence. This post covers how the compiler actually works, a low-risk adoption path, and the cases where it will not help you at all.",
          },
        ],
      },
      {
        heading: "What the compiler actually does",
        blocks: [
          {
            type: "p",
            text: "React Compiler is a Babel plugin that runs over your components and hooks at build time. It analyzes each function, works out which values each piece of JSX and each computation depends on, and rewrites the function so those pieces are cached and only recomputed when their inputs change. Conceptually it is as if every expression in your component got a perfectly-scoped `useMemo` — without you maintaining a single dependency array.",
          },
          {
            type: "p",
            text: "Take an ordinary component like this:",
          },
          {
            type: "code",
            language: "jsx",
            code: "function ProductList({ products, filter, onSelect }) {\n  const visible = products.filter(\n    (p) => p.category === filter\n  );\n\n  return (\n    <ul>\n      {visible.map((p) => (\n        <ProductRow\n          key={p.id}\n          product={p}\n          onSelect={() => onSelect(p.id)}\n        />\n      ))}\n    </ul>\n  );\n}",
          },
          {
            type: "p",
            text: "Without the compiler, every parent re-render re-runs the filter and recreates every arrow function, so every `ProductRow` re-renders even when nothing changed. The hand-written fix is a `useMemo` around `visible`, a `useCallback` per handler, and `React.memo` on the row — three APIs, three chances to get a dependency array wrong. The compiled version gets the same effect automatically: the filter result is reused while `products` and `filter` are stable, and rows stop re-rendering for unrelated state changes. Your source stays exactly as written above.",
          },
          {
            type: "p",
            text: "Two properties make this trustworthy. First, the compiler is conservative: if it cannot prove a memoization is safe — because a function mutates its inputs, or breaks the Rules of React in a way it can detect — it simply skips that component rather than guessing. Second, it only memoizes; it does not reorder your logic or change observable behavior. A component the compiler skips behaves exactly as it does today.",
          },
        ],
      },
      {
        heading: "Adopting it: an incremental path",
        blocks: [
          {
            type: "p",
            text: "The compiler ships as `babel-plugin-react-compiler`, with the lint rules that used to live in a separate package now part of `eslint-plugin-react-hooks`. It targets React 19 by default, and supports React 17 and 18 via a small runtime package and a compilation target option. A sane adoption sequence:",
          },
          {
            type: "list",
            items: [
              "Step 1 — lint first. Enable the compiler-aware lint rules before compiling anything. They flag the code the compiler cannot handle: mutations of props or state, side effects during render, conditional hook calls. Fixing these improves your codebase whether or not you ever ship the compiler.",
              "Step 2 — compile a slice. Use the plugin's directory or opt-in scoping to run the compiler on one feature folder. Verify the app in development — React DevTools badges compiled components with a small 'Memo' marker, so you can confirm it is actually active.",
              "Step 3 — measure something real. Pick an interaction you know is janky — typing in a filter input above a big list is a classic — and profile it before and after. You are looking for re-render counts collapsing on components whose props did not change.",
              "Step 4 — widen to the whole app, then start deleting. Once the compiler runs everywhere, most hand-written `useMemo`/`useCallback` wrappers are dead weight. Delete them gradually as you touch files; the compiler's version is usually more precise than the one you wrote.",
            ],
          },
          {
            type: "p",
            text: "The Babel setup itself is one line in your config — the only rule that matters is that the compiler plugin must run first, before other transforms:",
          },
          {
            type: "code",
            language: "js",
            code: "// babel.config.js\nmodule.exports = {\n  plugins: [\n    [\"babel-plugin-react-compiler\", { target: \"19\" }],\n    // ...other plugins after\n  ],\n};",
          },
          {
            type: "p",
            text: "Next.js, Vite (via the Babel-based React plugin), Remix and Expo all have documented integration points for it now; in Next.js it is a single flag in the config file.",
          },
        ],
      },
      {
        heading: "Where it will not save you",
        blocks: [
          {
            type: "p",
            text: "Automatic memoization eliminates a category of re-render waste. It does not make slow code fast, and a few real-world limits are worth knowing before you promise your team a free performance win:",
          },
          {
            type: "list",
            items: [
              "Genuinely expensive computations are still expensive. If a render does heavy work on a big dataset, the compiler ensures it re-runs less often — but the first run still costs what it costs. Move that work off the render path or into a worker; the compiler cannot.",
              "Unstable values from outside defeat caching. A context whose value is a fresh object every render, or a library hook that returns new references each call, invalidates everything downstream of it. The compiler memoizes within your components; it cannot fix an upstream API that never produces stable inputs.",
              "Rule-breaking code gets skipped, silently doing nothing. Components that mutate props, read refs during render, or rely on render side effects are left uncompiled. If your worst-performing component is also your least disciplined one, the compiler will politely decline to help it — the lint rules tell you why.",
              "It is not a substitute for architecture. Splitting a monolithic component, virtualizing a 5,000-row list, or moving state closer to where it is used still beats any memoization strategy, manual or automatic.",
            ],
          },
        ],
      },
      {
        heading: "Should you switch now?",
        blocks: [
          {
            type: "p",
            text: "For new projects the answer is a clear yes: start with the compiler on and the lint rules enforced, and simply never write `useMemo` boilerplate to begin with. For existing apps, the calculus depends on code health — the compiler rewards codebases that already follow the Rules of React and exposes the ones that do not. Run the lint rules, fix what they surface, then compile incrementally.",
          },
          {
            type: "p",
            text: "The strategic direction is hard to argue with. Manual memoization was always a workaround — performance bookkeeping that humans did badly and forgot to update. React Compiler moves that bookkeeping into the toolchain, where it can be exhaustive and correct. A year from now, a component wrapped in three layers of `useCallback` will read the way a hand-rolled class component reads today: a fossil from an era the tooling has outgrown.",
          },
        ],
      },
    ],
  },
  {
    slug: "popover-api-css-anchor-positioning",
    title:
      "Popover API + CSS Anchor Positioning: Tooltips and Dropdowns Without a Library",
    description:
      "Build accessible tooltips and dropdown menus with the native Popover API and CSS anchor positioning - no Floating UI required - and wire them into React 19.",
    datePublished: "2026-08-05",
    readingMinutes: 8,
    content: [
      {
        blocks: [
          {
            type: "p",
            text: "For most of the last decade, putting a tooltip next to a button meant installing a positioning library. Popper.js, then Floating UI, plus a `z-index` scheme, scroll listeners, resize observers and flip logic - all to answer one question: *where should this box go, and what happens when it hits the edge of the screen?* In 2026 the platform finally answers that question itself. The **Popover API** (Baseline since 2024) handles showing, hiding, stacking and light dismiss. **CSS anchor positioning**, which reached all three major engines through the Interop effort, handles placement and edge flipping. Together they replace a surprising amount of JavaScript.",
          },
          {
            type: "p",
            text: "This post builds a dropdown menu and a tooltip with zero positioning JavaScript, then shows how to use both from React 19, which ships first-class support for the popover attributes and events.",
          },
        ],
      },
      {
        heading: "The Popover API in sixty seconds",
        blocks: [
          {
            type: "p",
            text: "A popover is any element with the `popover` attribute. A button points at it with `popovertarget`, and the browser wires up the rest - no click handlers, no state:",
          },
          {
            type: "code",
            language: "html",
            code: '<button popovertarget="filters" id="filters-btn">\n  Filters\n</button>\n\n<div id="filters" popover>\n  <label><input type="checkbox" /> In stock only</label>\n  <label><input type="checkbox" /> On sale</label>\n</div>',
          },
          {
            type: "p",
            text: "That one attribute buys you a lot:",
          },
          {
            type: "list",
            items: [
              "**Top layer rendering.** The popover paints above everything, regardless of `z-index` or `overflow: hidden` ancestors. No portal needed.",
              "**Light dismiss.** The default `popover=\"auto\"` closes on Escape or on a click outside. `popover=\"manual\"` opts out for toast-like UI.",
              "**Toggle without JS.** The same button opens and closes it. `popovertargetaction=\"show\"` or `\"hide\"` pins the direction if you want separate buttons.",
              "**Styling hooks.** `:popover-open` matches while it is open, and `::backdrop` styles the layer behind it.",
            ],
          },
          {
            type: "p",
            text: "When you do need JavaScript, the element exposes `showPopover()`, `hidePopover()` and `togglePopover()`, and fires `beforetoggle` and `toggle` events whose `newState` property is either `\"open\"` or `\"closed\"`. That is the whole API surface.",
          },
        ],
      },
      {
        heading: "Anchoring it to the button",
        blocks: [
          {
            type: "p",
            text: "Out of the box a popover appears centered in the viewport - the UA stylesheet gives it `position: fixed; inset: 0; margin: auto`. Fine for a dialog-ish panel, wrong for a dropdown. CSS anchor positioning fixes that with two properties: the trigger declares an `anchor-name`, and the popover tethers to it with `position-anchor` plus a placement via `position-area`:",
          },
          {
            type: "code",
            language: "css",
            code: '#filters-btn {\n  anchor-name: --filters;\n}\n\n#filters {\n  position-anchor: --filters;\n  position-area: block-end span-inline-end;\n  /* reset the UA centering styles */\n  margin: 0;\n  inset: auto;\n  margin-block-start: 6px; /* gap below the button */\n}',
          },
          {
            type: "p",
            text: "`position-area` places the popover on an imaginary 3x3 grid around the anchor. `block-end` means the row below the button; `span-inline-end` aligns the popover with the button's start edge and lets it grow toward the end. For a classic centered tooltip you would use `position-area: block-start` together with `justify-self: anchor-center`.",
          },
          {
            type: "p",
            text: "Two more tools are worth knowing. The `anchor()` function gives coordinate-level control when the grid is not enough - for example `top: anchor(bottom)` pins the popover's top to the button's bottom. And `anchor-size()` lets a dropdown match its trigger's width, a classic select-menu requirement that used to need a ResizeObserver:",
          },
          {
            type: "code",
            language: "css",
            code: '#filters {\n  min-width: anchor-size(width);\n}',
          },
        ],
      },
      {
        heading: "Staying on screen: position-try-fallbacks",
        blocks: [
          {
            type: "p",
            text: "Flipping near the viewport edge is the reason positioning libraries exist. Declaratively, it is one line: list the fallback placements the browser may try when the preferred one overflows.",
          },
          {
            type: "code",
            language: "css",
            code: '#filters {\n  position-area: block-end span-inline-end;\n  position-try-fallbacks: flip-block, flip-inline,\n    flip-block flip-inline;\n}',
          },
          {
            type: "p",
            text: "If the menu would clip below the fold, the browser flips it above the button; if it would clip at the inline edge, it mirrors horizontally; the combined keyword covers corners. The browser re-evaluates on scroll and resize for free. For placements that need more than a mirror image - say, different offsets when flipped - define a named fallback with `@position-try`:",
          },
          {
            type: "code",
            language: "css",
            code: '@position-try --above {\n  position-area: block-start span-inline-end;\n  margin-block-start: 0;\n  margin-block-end: 6px;\n}\n\n#filters {\n  position-try-fallbacks: --above;\n}',
          },
        ],
      },
      {
        heading: "Wiring it into React 19",
        blocks: [
          {
            type: "p",
            text: "React 19 supports the popover attributes as regular props - `popover`, `popoverTarget`, `popoverTargetAction` - and exposes the toggle events as `onToggle` and `onBeforeToggle`. Because `anchor-name` must be unique per instance, generate it from `useId` (stripping the colons, which are not valid in CSS identifiers):",
          },
          {
            type: "code",
            language: "jsx",
            code: "import { useId } from 'react';\n\nfunction ActionsMenu({ label, onOpen, children }) {\n  const id = 'menu-' + useId().replace(/:/g, '');\n  const anchorName = '--' + id;\n\n  return (\n    <>\n      <button popoverTarget={id} style={{ anchorName }}>\n        {label}\n      </button>\n      <div\n        id={id}\n        popover=\"auto\"\n        className=\"menu\"\n        style={{ positionAnchor: anchorName }}\n        onToggle={(e) => {\n          if (e.newState === 'open' && onOpen) onOpen();\n        }}\n      >\n        {children}\n      </div>\n    </>\n  );\n}",
          },
          {
            type: "p",
            text: "Note what is *not* here: no `useState` for open/closed, no `createPortal`, no outside-click effect, no positioning hook. The `onToggle` handler receives the native `ToggleEvent`, so `e.newState` tells you which way it went - handy for lazy-loading menu contents or analytics. The inline `style` object works because supporting browsers expose the camelCased `anchorName` and `positionAnchor` properties on `CSSStyleDeclaration`.",
          },
          {
            type: "p",
            text: "The shared stylesheet stays tiny:",
          },
          {
            type: "code",
            language: "css",
            code: ".menu {\n  position-area: block-end span-inline-end;\n  position-try-fallbacks: flip-block;\n  margin: 0;\n  inset: auto;\n  margin-block-start: 4px;\n  border: 1px solid #d0d0d0;\n  border-radius: 8px;\n  padding: 4px;\n  box-shadow: 0 8px 24px rgba(0, 0, 0, 0.12);\n}",
          },
          {
            type: "p",
            text: "One forward-looking note: when a popover is opened via `popovertarget`, newer browsers treat the invoking button as an *implicit anchor*, which lets you drop the explicit names entirely. Support for that shorthand is still uneven, so explicit `anchor-name` remains the portable choice today.",
          },
        ],
      },
      {
        heading: "Progressive enhancement and feature detection",
        blocks: [
          {
            type: "p",
            text: "The two features degrade differently, and that matters for your rollout plan. The Popover API is Baseline 2024 and safe to rely on for evergreen-browser audiences; if you must reach older ones, the `@oddbird/popover-polyfill` package patches it, and you can detect support with a one-liner:",
          },
          {
            type: "code",
            language: "js",
            code: "const supportsPopover = 'popover' in HTMLElement.prototype;\nconst supportsAnchor = CSS.supports('anchor-name', '--a');",
          },
          {
            type: "p",
            text: "Anchor positioning is newer. The good news is that its failure mode is gentle: in a non-supporting browser the popover still opens, still light-dismisses, still sits in the top layer - it just appears centered in the viewport instead of attached to the button. For a filter panel that is often acceptable. Where it is not, scope the anchored layout inside `@supports` and provide a simpler fallback outside it:",
          },
          {
            type: "code",
            language: "css",
            code: "@supports not (anchor-name: --a) {\n  .menu {\n    /* fallback: centered panel with a dimmed backdrop */\n    margin: auto;\n    inset: 0;\n  }\n  .menu::backdrop {\n    background: rgba(0, 0, 0, 0.3);\n  }\n}",
          },
        ],
      },
      {
        heading: "When you still want Floating UI",
        blocks: [
          {
            type: "p",
            text: "This is not a funeral for positioning libraries - yet. Reach for Floating UI when you need any of the following:",
          },
          {
            type: "list",
            items: [
              "**Detached or virtual anchors**, like a context menu at the cursor's coordinates - CSS anchors must be real elements.",
              "**Guaranteed identical behavior in older browsers**, where the CSS fallback story above is not acceptable.",
              "**Middleware-style logic** - arrow elements that track the flip, size clamping with custom math, or placement decisions driven by app state.",
            ],
          },
          {
            type: "p",
            text: "For the everyday cases - tooltips, dropdown menus, select-like panels, hover cards - the platform now does the job with a handful of declarations. Ship the native version, keep the bundle bytes, and let the browser handle the geometry.",
          },
        ],
      },
    ],
  },
  {
    "slug": "migrate-create-react-app-to-vite",
    "title": "Migrating from Create React App to Vite: A Practical 2026 Guide",
    "description": "Create React App is dead and Vite is the default. A step-by-step migration guide: index.html, env vars, proxies, Jest to Vitest, and the gotchas nobody mentions.",
    "datePublished": "2026-08-06",
    "readingMinutes": 8,
    "content": [
      {
        "blocks": [
          {
            "type": "p",
            "text": "Create React App had a great run, but it is over. The project is officially sunsetted, the React docs no longer recommend it, and every month it falls further behind on dependencies you actually care about. Meanwhile Vite has become the default answer — dev servers that start in milliseconds, hot module replacement that feels instant, and a plugin ecosystem that is actively maintained."
          },
          {
            "type": "p",
            "text": "The good news: migrating a typical CRA app to Vite is a half-day job, not a rewrite. I have done this migration on several production apps now, and the steps are almost always the same — as are the four or five gotchas that eat people's afternoons. This guide walks the happy path first, then the gotchas."
          }
        ]
      },
      {
        "heading": "Step 1: Swap the dependencies",
        "blocks": [
          {
            "type": "p",
            "text": "Remove `react-scripts`, add Vite and the React plugin. If you use SWC elsewhere, `@vitejs/plugin-react-swc` is the faster option; the Babel-based `@vitejs/plugin-react` is the safe default if you rely on Babel plugins."
          },
          {
            "type": "code",
            "language": "bash",
            "code": "npm uninstall react-scripts\nnpm install --save-dev vite @vitejs/plugin-react"
          },
          {
            "type": "p",
            "text": "Then replace the scripts in `package.json`:"
          },
          {
            "type": "code",
            "language": "json",
            "code": "{\n  \"scripts\": {\n    \"dev\": \"vite\",\n    \"build\": \"vite build\",\n    \"preview\": \"vite preview\"\n  }\n}"
          }
        ]
      },
      {
        "heading": "Step 2: Move index.html and add vite.config.js",
        "blocks": [
          {
            "type": "p",
            "text": "Vite treats `index.html` as the entry point of your app, not a template. Move it from `public/index.html` to the project root, delete every `%PUBLIC_URL%` placeholder (plain absolute paths work), and add a script tag pointing at your entry module."
          },
          {
            "type": "code",
            "language": "html",
            "code": "<!doctype html>\n<html lang=\"en\">\n  <head>\n    <meta charset=\"utf-8\" />\n    <link rel=\"icon\" href=\"/favicon.ico\" />\n    <meta name=\"viewport\" content=\"width=device-width, initial-scale=1\" />\n    <title>My App</title>\n  </head>\n  <body>\n    <div id=\"root\"></div>\n    <script type=\"module\" src=\"/src/index.jsx\"></script>\n  </body>\n</html>"
          },
          {
            "type": "p",
            "text": "A minimal `vite.config.js` at the root completes the skeleton:"
          },
          {
            "type": "code",
            "language": "js",
            "code": "import { defineConfig } from \"vite\";\nimport react from \"@vitejs/plugin-react\";\n\nexport default defineConfig({\n  plugins: [react()],\n  server: {\n    port: 3000,\n    open: true,\n  },\n  build: {\n    outDir: \"build\",\n  },\n});"
          },
          {
            "type": "p",
            "text": "Setting `outDir` to `build` keeps your deploy pipeline untouched — CRA wrote to `build/`, and now Vite does too."
          }
        ]
      },
      {
        "heading": "Step 3: Environment variables",
        "blocks": [
          {
            "type": "p",
            "text": "This is the change most likely to break things silently. CRA exposed env vars prefixed with `REACT_APP_` on `process.env`. Vite exposes vars prefixed with `VITE_` on `import.meta.env`. Rename the variables in your `.env` files, then update every usage:"
          },
          {
            "type": "code",
            "language": "js",
            "code": "// Before (CRA)\nconst apiUrl = process.env.REACT_APP_API_URL;\n\n// After (Vite)\nconst apiUrl = import.meta.env.VITE_API_URL;"
          },
          {
            "type": "p",
            "text": "Also note the built-ins moved: `process.env.NODE_ENV` becomes `import.meta.env.MODE`, and the boolean shortcuts `import.meta.env.DEV` and `import.meta.env.PROD` replace the usual equality checks. A project-wide grep for `process.env` is the fastest way to be sure you caught everything — in a Vite app, client code should have zero references to it."
          }
        ]
      },
      {
        "heading": "Step 4: The JSX-in-.js gotcha",
        "blocks": [
          {
            "type": "p",
            "text": "CRA happily compiled JSX inside `.js` files. Vite, by default, only parses JSX in `.jsx` and `.tsx` files — so a legacy codebase full of JSX-bearing `.js` files fails immediately with a cryptic parse error. You have two options, and I strongly recommend the first: rename the files. It is a mechanical change, editors handle the import updates, and future tooling will thank you."
          },
          {
            "type": "code",
            "language": "bash",
            "code": "# Rename every .js file under src that contains JSX\ngrep -rlE \"<[A-Z][A-Za-z]*|<[a-z]+ \" src --include=\"*.js\" | while read f; do\n  git mv \"$f\" \"$(echo \"$f\" | sed s/\\\\.js$/.jsx/)\"\ndone"
          },
          {
            "type": "p",
            "text": "If a bulk rename is genuinely impossible right now, you can configure esbuild to treat `.js` as JSX via the `esbuild.loader` option in `vite.config.js` — but treat that as a temporary bridge, not a destination."
          }
        ]
      },
      {
        "heading": "Step 5: Dev-server proxy",
        "blocks": [
          {
            "type": "p",
            "text": "CRA's `proxy` field in `package.json` does nothing under Vite. The equivalent lives in the server config, and it is more capable — per-path rules, rewrites, and websocket support:"
          },
          {
            "type": "code",
            "language": "js",
            "code": "export default defineConfig({\n  plugins: [react()],\n  server: {\n    proxy: {\n      \"/api\": {\n        target: \"http://localhost:8080\",\n        changeOrigin: true,\n      },\n    },\n  },\n});"
          }
        ]
      },
      {
        "heading": "Step 6: Jest to Vitest",
        "blocks": [
          {
            "type": "p",
            "text": "You can keep Jest running alongside Vite, but you will maintain two toolchains forever. Vitest is API-compatible with the majority of Jest usage — `describe`, `it`, `expect`, module mocking — and reuses your Vite config, so imports and aliases behave identically in tests and app code."
          },
          {
            "type": "code",
            "language": "bash",
            "code": "npm install --save-dev vitest @testing-library/react jsdom"
          },
          {
            "type": "code",
            "language": "js",
            "code": "// vite.config.js additions\nexport default defineConfig({\n  plugins: [react()],\n  test: {\n    environment: \"jsdom\",\n    globals: true,\n    setupFiles: \"./src/setupTests.js\",\n  },\n});"
          },
          {
            "type": "p",
            "text": "With `globals: true`, most CRA test suites pass unmodified. The usual stragglers are tests that mock `process.env` (switch them to `import.meta.env` stubs) and snapshot files, which Vitest stores in a slightly different format the first run regenerates."
          }
        ]
      },
      {
        "heading": "The gotchas that eat afternoons",
        "blocks": [
          {
            "type": "list",
            "items": [
              "SVG imports: CRA's ReactComponent SVG import syntax is CRA-specific. Install `vite-plugin-svgr` to keep importing SVGs as components without touching every call site.",
              "Absolute imports: if `jsconfig.json` gave you imports rooted at `src`, mirror them with a `resolve.alias` entry in `vite.config.js` so both the bundler and your editor agree.",
              "Polyfills: Vite does not shim Node globals in the browser. If a dependency expects `global` or `Buffer`, you need an explicit polyfill plugin — or better, check whether the dependency has a modern replacement.",
              "Browserslist: Vite ignores it. Set the `build.target` option instead if you must support older browsers.",
              "index.html asset links: hashed asset filenames are injected automatically; remove any manual references to static JS or CSS bundles left over from older setups."
            ]
          }
        ]
      },
      {
        "heading": "Was it worth it?",
        "blocks": [
          {
            "type": "p",
            "text": "On the last production app I migrated — roughly 300 components — the dev server went from about 25 seconds to cold-start under CRA to well under a second with Vite, and HMR updates became effectively instantaneous. Production builds got faster too, though less dramatically. But the biggest win is quieter: you are back on a toolchain that is actively maintained, which means React 19 features, new browser targets, and security patches arrive as upgrades instead of workarounds."
          },
          {
            "type": "p",
            "text": "If you are staring at a CRA app in 2026, block out an afternoon, follow the steps above in order, and keep the first commit small: dependencies, index.html, config. Everything after that is find-and-replace with a test suite as your safety net. If React 19 features are your next stop after the migration, my guide to React 19 form actions is a good place to put the new toolchain to work."
          }
        ]
      }
    ]
  },
  {
    "slug": "javascript-using-declarations",
    "title": "JavaScript using Declarations: Deterministic Cleanup Without try/finally Pyramids",
    "description": "Explicit Resource Management brings using and await using to JavaScript. How Symbol.dispose, Symbol.asyncDispose and DisposableStack replace nested try/finally - with real code.",
    "datePublished": "2026-08-08",
    "readingMinutes": 8,
    "content": [
      {
        "blocks": [
          {
            "type": "p",
            "text": "Every JavaScript codebase that touches files, sockets, locks, or observers ends up with the same shape of bug: a resource gets acquired, something throws, and the cleanup never runs. The classical defense is `try/finally`, and it works - right up until you hold three resources at once and your function becomes a staircase of nested `finally` blocks."
          },
          {
            "type": "p",
            "text": "The Explicit Resource Management proposal - the `using` and `await using` declarations, backed by `Symbol.dispose` and `Symbol.asyncDispose` - fixes this at the language level, and it has now advanced through TC39 to the final stage and shipped in current V8-based runtimes. TypeScript has supported it since 5.2, so there is a good chance your toolchain already understands it. This post covers how it works, where it genuinely helps, and the sharp edges to know before you adopt it."
          }
        ]
      },
      {
        "heading": "The problem: cleanup is manual and easy to drop",
        "blocks": [
          {
            "type": "p",
            "text": "Here is the honest version of a function that opens a file handle and a stream in Node and cleans up properly:"
          },
          {
            "type": "code",
            "language": "js",
            "code": "async function processUpload(path) {\n  const handle = await fs.open(path);\n  try {\n    const stream = handle.createReadStream();\n    try {\n      await parse(stream);\n    } finally {\n      stream.destroy();\n    }\n  } finally {\n    await handle.close();\n  }\n}"
          },
          {
            "type": "p",
            "text": "Nothing here is wrong - it is just fragile. Each new resource adds a level of nesting, the acquisition and its cleanup drift further apart, and a refactor that adds an early `return` above the wrong line silently leaks. Linters cannot reliably save you, because they cannot know what counts as a resource."
          }
        ]
      },
      {
        "heading": "using: scope-bound cleanup",
        "blocks": [
          {
            "type": "p",
            "text": "A `using` declaration binds a value to the enclosing block, exactly like `const` - with one addition: when the block exits, for any reason, the runtime calls the value's `[Symbol.dispose]()` method. Normal completion, early `return`, `throw`, `break` - the cleanup runs on all of them, in the same deterministic way `finally` would."
          },
          {
            "type": "code",
            "language": "js",
            "code": "class TempDir {\n  constructor() {\n    this.path = fs.mkdtempSync(os.tmpdir() + \"/job-\");\n  }\n\n  [Symbol.dispose]() {\n    fs.rmSync(this.path, { recursive: true, force: true });\n  }\n}\n\nfunction runJob() {\n  using dir = new TempDir();\n  writeArtifacts(dir.path);\n  // dir is disposed here, even if writeArtifacts throws\n}"
          },
          {
            "type": "p",
            "text": "The mental model: **acquisition and cleanup are declared on the same line**. You can no longer forget the cleanup, because the cleanup is not a separate statement you write - it is a protocol the resource carries with it."
          },
          {
            "type": "p",
            "text": "Two rules follow from the `const`-like semantics. First, `using` bindings cannot be reassigned. Second, the declared value must be either `null`, `undefined`, or an object with a `[Symbol.dispose]` method - anything else throws a `TypeError` at declaration time, not at cleanup time. The `null`/`undefined` allowance is deliberate: it lets you write `using lock = maybeAcquire()` and skip cleanup when acquisition legitimately produced nothing."
          }
        ]
      },
      {
        "heading": "await using: async teardown",
        "blocks": [
          {
            "type": "p",
            "text": "Plenty of real teardown is asynchronous: closing a database connection, flushing a write stream, releasing a distributed lock. For those, `await using` calls `[Symbol.asyncDispose]()` and awaits the result before the block truly exits:"
          },
          {
            "type": "code",
            "language": "js",
            "code": "async function withConnection(url) {\n  await using conn = await connect(url);\n  // conn[Symbol.asyncDispose]() runs when this block exits,\n  // and is awaited before execution continues\n  return await conn.query(\"select 1\");\n}"
          },
          {
            "type": "p",
            "text": "Note the two `await`s do different jobs: the first awaits *acquisition* (an ordinary promise), while the `await` in `await using` is about *disposal*. An `await using` declaration is only legal where `await` itself is legal - async functions and module top level."
          }
        ]
      },
      {
        "heading": "It is not just files: DOM and observer cleanup",
        "blocks": [
          {
            "type": "p",
            "text": "The protocol is just a method name, so anything can opt in - including ad-hoc objects wrapping browser APIs that need `disconnect` or `removeEventListener` calls:"
          },
          {
            "type": "code",
            "language": "js",
            "code": "function trackResize(el, onChange) {\n  const observer = new ResizeObserver(onChange);\n  observer.observe(el);\n  return {\n    observer,\n    [Symbol.dispose]() {\n      observer.disconnect();\n    },\n  };\n}\n\nfunction measureOnce(el) {\n  using tracked = trackResize(el, sync);\n  readLayout(el);\n  // observer.disconnect() has run by the time we return\n}"
          },
          {
            "type": "p",
            "text": "This pattern - return an object that carries its own `[Symbol.dispose]` - is the idiomatic bridge for APIs that predate the proposal. Libraries are increasingly shipping it natively, and in Node, several built-ins (timers, file handles, readline interfaces and more) have been growing disposable support since Node 20, with fresh additions landing through the Node 22 and 24 lines."
          }
        ]
      },
      {
        "heading": "DisposableStack: dynamic and conditional resources",
        "blocks": [
          {
            "type": "p",
            "text": "`using` covers the static case - a fixed set of resources known at write time. When you acquire a variable number of resources, or need to hand a bundle of them across a function boundary, reach for `DisposableStack` (and its async twin `AsyncDisposableStack`):"
          },
          {
            "type": "code",
            "language": "js",
            "code": "function acquireAll(paths) {\n  using stack = new DisposableStack();\n  const handles = paths.map(function (p) {\n    return stack.use(openSync(p));\n  });\n  process(handles);\n  // every handle opened so far is closed on exit,\n  // in reverse order, even if one openSync throws halfway\n}"
          },
          {
            "type": "p",
            "text": "The stack itself is disposable, so a single `using stack` line guards everything pushed onto it. It also has `adopt` for values that do not implement the protocol (you supply the cleanup callback), `defer` for bare cleanup functions with no value, and `move` for transferring ownership out of the current scope - the escape hatch for constructors that acquire resources but want to hand them to the instance on success."
          }
        ]
      },
      {
        "heading": "Semantics worth memorizing",
        "blocks": [
          {
            "type": "list",
            "items": [
              "Disposal runs in **reverse declaration order** - last acquired, first released - matching how dependent resources are typically layered.",
              "Errors thrown *during disposal* do not vanish: if the body also threw, both are packaged into a `SuppressedError`, so the original failure is never silently replaced.",
              "Disposal is scope-based, not function-based: a `using` inside an `if` block or a bare `{ }` block disposes at that block's end, which makes tight resource windows trivial to express.",
              "`using` in a `for...of` loop body disposes at the end of **each iteration** - a common source of pleasant surprise in batch-processing code."
            ]
          },
          {
            "type": "code",
            "language": "js",
            "code": "{\n  using a = makeResource(\"a\");\n  using b = makeResource(\"b\");\n  // on block exit: b is disposed first, then a\n}"
          }
        ]
      },
      {
        "heading": "Support and adoption strategy",
        "blocks": [
          {
            "type": "p",
            "text": "As of mid-2026, `using` and `await using` are supported in current Chrome and Edge, in recent Firefox releases, and in Node from the 24 line onward (V8 shipped the feature to stable in 2025); Safari remains the browser to double-check before relying on native support. For anything older, TypeScript 5.2+ and Babel both transpile the syntax down to `try/finally` - you get the ergonomics today and native execution as targets catch up. Check your actual runtime matrix before shipping unpolyfilled syntax to browsers."
          },
          {
            "type": "p",
            "text": "My adoption advice mirrors what worked for [iterator helpers](/blog/javascript-iterator-helpers) and the [Temporal API](/blog/javascript-temporal-api-practical-guide): start in code you fully control. Wrap your two or three most leak-prone resources - the database handle, the temp directory, the file lock - in `Symbol.dispose`, convert their call sites to `using`, and leave the rest of the codebase alone. The wins concentrate exactly where the `try/finally` pyramids used to live."
          },
          {
            "type": "p",
            "text": "`using` will not change how you write a React component. It absolutely changes how you write scripts, servers, tests and tooling - the code where resources leak in the dark. Declare the cleanup on the acquisition line, and a whole category of bug stops being writable."
          }
        ]
      }
    ]
  },
  {
    "slug": "react-activity-component",
    "title": "React's Activity Component: Hide UI Without Losing State",
    "description": "A practical guide to React 19.2's Activity component: hide tabs, modals and routes without losing state, and pre-render the screens users visit next.",
    "datePublished": "2026-08-08",
    "readingMinutes": 8,
    "content": [
      {
        "blocks": [
          {
            "type": "p",
            "text": "Every React app has a version of this problem. A user fills half a form in one tab, clicks over to another tab to check something, comes back - and the form is empty. The component unmounted, so its state died with it. Historically you had three ways out: accept the data loss, hoist everything into a store or context, or hide the inactive tab with CSS and quietly accept that its effects never stop running."
          },
          {
            "type": "p",
            "text": "React 19.2 ships a first-class answer: the `<Activity>` component, imported straight from `react`. It lets you hide part of the tree while React preserves its state and DOM - and, crucially, unmounts its effects while it is hidden. In this post we will build a tab switcher that remembers everything, look closely at what happens to effects, and use hidden activities to pre-render screens the user is about to visit."
          }
        ]
      },
      {
        "heading": "The Two Bad Options Activity Replaces",
        "blocks": [
          {
            "type": "p",
            "text": "Before 19.2, hiding a subtree meant choosing between two flavors of wrong:"
          },
          {
            "type": "code",
            "language": "jsx",
            "code": "// Option A: conditional render - state is destroyed on every switch\n{tab === \"search\" ? <SearchTab /> : <HomeTab />}\n\n// Option B: CSS hiding - state survives, but the component stays fully live\n<div style={{ display: tab === \"search\" ? \"block\" : \"none\" }}>\n  <SearchTab />\n</div>"
          },
          {
            "type": "p",
            "text": "Option A is the default and it throws away everything: input values, scroll positions, expanded rows, in-flight `useState`. Option B keeps state, but the hidden component remains a fully active citizen of your app. Its subscriptions keep firing, its intervals keep ticking, its re-renders compete at full priority with the tab the user is actually looking at. Multiply that by four or five tabs and the hidden parts of your app can cost more than the visible one."
          }
        ]
      },
      {
        "heading": "What Activity Actually Does",
        "blocks": [
          {
            "type": "p",
            "text": "`<Activity>` wraps a subtree and takes a single `mode` prop with two values, `\"visible\"` and `\"hidden\"`:"
          },
          {
            "type": "code",
            "language": "jsx",
            "code": "import { Activity, useState } from \"react\";\n\nfunction App() {\n  const [tab, setTab] = useState(\"home\");\n\n  return (\n    <>\n      <TabBar active={tab} onChange={setTab} />\n\n      <Activity mode={tab === \"home\" ? \"visible\" : \"hidden\"}>\n        <HomeTab />\n      </Activity>\n      <Activity mode={tab === \"search\" ? \"visible\" : \"hidden\"}>\n        <SearchTab />\n      </Activity>\n    </>\n  );\n}"
          },
          {
            "type": "p",
            "text": "Notice the shape: both tabs are always in the JSX. You never conditionally render the `<Activity>` itself - you flip its `mode`. What each mode means:"
          },
          {
            "type": "list",
            "items": [
              "**visible** - children are shown, effects are mounted, updates render normally.",
              "**hidden** - children are visually hidden but stay in the DOM, component state is preserved, effects are *unmounted* (their cleanup functions run), and any updates inside the hidden tree are deferred until React has nothing more urgent to do."
            ]
          },
          {
            "type": "p",
            "text": "That last combination is the whole trick. You get the state preservation of CSS hiding with the resource discipline of unmounting - without either of their downsides."
          }
        ]
      },
      {
        "heading": "A Tab Switcher That Remembers Everything",
        "blocks": [
          {
            "type": "p",
            "text": "Here is a search tab with local state and a fetch effect. No store, no context, no lifting state up:"
          },
          {
            "type": "code",
            "language": "jsx",
            "code": "import { useEffect, useState } from \"react\";\n\nfunction SearchTab() {\n  const [query, setQuery] = useState(\"\");\n  const [results, setResults] = useState([]);\n\n  useEffect(() => {\n    if (!query) return;\n    const controller = new AbortController();\n    const url = \"/api/search?q=\" + encodeURIComponent(query);\n\n    fetch(url, { signal: controller.signal })\n      .then((res) => res.json())\n      .then(setResults)\n      .catch(() => {});\n\n    return () => controller.abort();\n  }, [query]);\n\n  return (\n    <div>\n      <input\n        value={query}\n        onChange={(e) => setQuery(e.target.value)}\n        placeholder=\"Search products\"\n      />\n      <ResultList results={results} />\n    </div>\n  );\n}"
          },
          {
            "type": "p",
            "text": "Wrapped in an `<Activity>` from the previous example, the behavior is exactly what users expect. Type a query, switch to Home, switch back: the input still holds the query, the results are still on screen, the scroll position is intact. When the tab was hidden, the effect's cleanup ran and aborted any in-flight request. When it became visible again, the effect re-ran and refetched with the preserved `query` - so the results are not just remembered, they are fresh."
          }
        ]
      },
      {
        "heading": "Effects Unmount When Hidden - And That Is the Point",
        "blocks": [
          {
            "type": "p",
            "text": "This is the part of the API people trip over, so it is worth staring at directly. Hiding an activity runs your effect cleanups, exactly as if the component had unmounted. Showing it again re-runs the effect setups. State, refs and DOM survive the whole round trip."
          },
          {
            "type": "code",
            "language": "jsx",
            "code": "function LivePrices() {\n  const [prices, setPrices] = useState({});\n\n  useEffect(() => {\n    console.log(\"subscribing\");\n    const socket = new WebSocket(\"wss://example.com/prices\");\n    socket.onmessage = (event) => {\n      setPrices(JSON.parse(event.data));\n    };\n    return () => {\n      console.log(\"unsubscribing\");\n      socket.close();\n    };\n  }, []);\n\n  return <PriceTable prices={prices} />;\n}"
          },
          {
            "type": "p",
            "text": "Put `LivePrices` in a hidden activity and the console shows *unsubscribing*: the socket closes, the browser stops doing work for a screen nobody can see. Reveal it and *subscribing* logs again, the socket reconnects, and - because `prices` was preserved - the table renders the last known data instantly while fresh data streams in. If your effects have symmetric setup and cleanup (which the `StrictMode` double-invoke has been pushing you towards for years), Activity rewards you for free."
          },
          {
            "type": "p",
            "text": "Two things to check in your own code before adopting it:"
          },
          {
            "type": "list",
            "items": [
              "Effects that fire one-shot side effects on mount - analytics page views, autofocus, `open` calls - will fire again every time the activity becomes visible. Guard them with a ref if once-ever really means once-ever.",
              "State updates that happen while a tree is hidden are processed at low priority. Do not build logic that depends on a hidden component re-rendering promptly."
            ]
          }
        ]
      },
      {
        "heading": "Pre-rendering the Screen the User Visits Next",
        "blocks": [
          {
            "type": "p",
            "text": "The second use case flips the feature around. Instead of hiding where the user *was*, you can pre-render where they are *going*. A hidden activity renders at lower priority than everything visible, so React fills it in when there is idle time:"
          },
          {
            "type": "code",
            "language": "jsx",
            "code": "function ProductPage({ productId, nextProductId }) {\n  return (\n    <>\n      <Activity mode=\"visible\">\n        <Product id={productId} />\n      </Activity>\n\n      {nextProductId != null && (\n        <Activity mode=\"hidden\">\n          <Product id={nextProductId} />\n        </Activity>\n      )}\n    </>\n  );\n}"
          },
          {
            "type": "p",
            "text": "When the user clicks through to the next product, the tree is already built - the navigation is a mode flip instead of a cold mount. One important caveat: because effects do not run while hidden, data fetching that lives in `useEffect` will *not* be warmed up by this pattern. Pre-rendering pays off for render-heavy trees, and for data layers that fetch during render through Suspense-enabled libraries. If all your fetching is effect-based, you are pre-building the skeleton, not the data."
          }
        ]
      },
      {
        "heading": "When to Reach for It - and When Not To",
        "blocks": [
          {
            "type": "p",
            "text": "Good fits are anywhere users bounce between stateful views:"
          },
          {
            "type": "list",
            "items": [
              "Tab bars and segmented controls where each tab has forms, filters or scroll state.",
              "Multi-step wizards where *Back* should restore the previous step exactly as the user left it.",
              "Master-detail layouts where closing a detail pane should not forget it.",
              "List-to-detail navigation where returning to the list should keep its scroll position and expanded state."
            ]
          },
          {
            "type": "p",
            "text": "The trade-off is memory. A hidden activity keeps its entire component tree and DOM alive, so wrapping an unbounded number of heavy screens is a leak with extra steps. Keep it to a handful of activities, and prefer hiding the small stateful core of a screen over hiding the whole page when you can."
          },
          {
            "type": "p",
            "text": "You need `react` and `react-dom` at 19.2 or later - `Activity` is a stable export there, no experimental channel required. Like the [form Actions that landed in 19](/blog/react-19-form-actions), it is one of those APIs that deletes code you have been writing forever: every hand-rolled keep-alive wrapper, every store field that exists only because unmounting forgets. Start with your most complained-about tab switcher, wrap each tab in an `<Activity>`, and check your effect cleanups. That is the entire migration."
          }
        ]
      }
    ]
  },
  {
    slug: "building-mcps-typescript-mcp-server-guide",
    title: "Building MCPs: A Practical Guide to Your First MCP Server in TypeScript",
    description:
      "Building MCPs demystified: what an MCP server actually is, how to write one in TypeScript with the official SDK, wire it into Claude, test it, and avoid the classic stdio mistakes.",
    datePublished: "2026-08-09",
    readingMinutes: 9,
    content: [
      {
        blocks: [
          {
            type: "p",
            text: "Every AI assistant conversation about your own systems ends the same way: the model would love to help, but it cannot see your database, your internal API, or your ticket queue. The Model Context Protocol (MCP) is the fix that stuck. It gives models a standard way to discover and call tools you expose - and it has quietly become the integration layer for Claude, IDE agents, and a fast-growing catalogue of servers.",
          },
          {
            type: "p",
            text: "This post is the guide I wish I had when I started building MCPs: what a server actually consists of, a complete working example in TypeScript, how to plug it into a client, and the handful of mistakes that cost every first-time author an afternoon.",
          },
        ],
      },
      {
        heading: "What an MCP server actually is",
        blocks: [
          {
            type: "p",
            text: "Strip away the hype and an MCP server is a small program that answers a fixed set of JSON-RPC messages. A client (Claude Code, Claude Desktop, an IDE, your own agent) connects to it over a transport, asks what can you do?, and gets back declared capabilities in three flavors:",
          },
          {
            type: "list",
            items: [
              "Tools - functions the model may call, each with a name, description, and a typed input schema. This is the workhorse: `search_orders`, `create_ticket`, `run_query`.",
              "Resources - read-only data the client can load as context: files, records, docs.",
              "Prompts - reusable prompt templates the server offers to the client.",
            ],
          },
          {
            type: "p",
            text: "The model never imports your code. It sees tool names, descriptions and schemas - and decides when to call them. Your descriptions are effectively UX copy for a robot: write them the way you would explain the tool to a new teammate, because that text is all the model has.",
          },
        ],
      },
      {
        heading: "Setting up the project",
        blocks: [
          {
            type: "p",
            text: "You need Node 18+ and two dependencies: the official SDK and zod for schemas.",
          },
          {
            type: "code",
            language: "bash",
            code: `mkdir orders-mcp && cd orders-mcp
npm init -y
npm install @modelcontextprotocol/sdk zod
npm install -D typescript tsx @types/node
npx tsc --init --target es2022 --module nodenext`,
          },
          {
            type: "p",
            text: "One package.json detail matters: MCP servers launched over stdio are plain executables, so add a build that produces a runnable file, and mark the project as ESM with a type field set to module.",
          },
        ],
      },
      {
        heading: "A complete server in sixty lines",
        blocks: [
          {
            type: "p",
            text: "Here is a real, runnable server exposing two tools over stdio. It pretends to wrap an orders API; swap the internals for your own fetch calls and it becomes a production integration.",
          },
          {
            type: "code",
            language: "ts",
            code: `// src/server.ts
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";

const server = new McpServer({
  name: "orders-mcp",
  version: "1.0.0",
});

const ORDERS = [
  { id: "ord_1", customer: "Meena", status: "shipped", total: 4200 },
  { id: "ord_2", customer: "Arjun", status: "pending", total: 1150 },
];

server.registerTool(
  "search_orders",
  {
    title: "Search orders",
    description:
      "Search customer orders by status. Returns id, customer, status and total for each match.",
    inputSchema: {
      status: z.enum(["pending", "shipped", "cancelled"]),
    },
  },
  async ({ status }) => {
    const hits = ORDERS.filter((o) => o.status === status);
    return {
      content: [{ type: "text", text: JSON.stringify(hits, null, 2) }],
    };
  }
);

server.registerTool(
  "get_order",
  {
    title: "Get one order",
    description: "Fetch a single order by its id, e.g. ord_1.",
    inputSchema: { id: z.string() },
  },
  async ({ id }) => {
    const order = ORDERS.find((o) => o.id === id);
    if (!order) {
      return {
        content: [{ type: "text", text: "No order with id " + id }],
        isError: true,
      };
    }
    return {
      content: [{ type: "text", text: JSON.stringify(order, null, 2) }],
    };
  }
);

const transport = new StdioServerTransport();
await server.connect(transport);
console.error("orders-mcp running on stdio");`,
          },
          {
            type: "p",
            text: "Three things to notice. Tool results are a content array, not a bare return value - text is the common case. Errors you want the model to see and recover from go back as normal results with `isError: true`, not as thrown exceptions. And the startup log goes to `console.error`, which brings us to the mistake everyone makes exactly once.",
          },
        ],
      },
      {
        heading: "The stdio rule: stdout belongs to the protocol",
        blocks: [
          {
            type: "p",
            text: "Over the stdio transport, your process talks JSON-RPC on stdout. That stream is sacred. A single stray `console.log` - yours, or a dependency's - injects garbage between protocol frames, and the client sees a server that connects and then mysteriously dies.",
          },
          {
            type: "list",
            items: [
              "Log to stderr with `console.error`; clients forward it to their debug logs.",
              "Audit dependencies that print banners or progress bars to stdout.",
              "If you must use a logging library, configure its destination explicitly.",
            ],
          },
        ],
      },
      {
        heading: "Wiring it into Claude Code and testing it",
        blocks: [
          {
            type: "p",
            text: "Clients launch stdio servers themselves - you register the command, not a URL. For Claude Code it is one line in a terminal:",
          },
          {
            type: "code",
            language: "bash",
            code: `claude mcp add orders -- npx tsx /absolute/path/to/src/server.ts`,
          },
          {
            type: "p",
            text: "For Claude Desktop, the equivalent JSON entry goes in its config file under mcpServers, with command and args fields. Restart the client and ask it something a tool can answer - list the pending orders - and watch it pick `search_orders` unprompted.",
          },
          {
            type: "p",
            text: "For debugging without a full client, the MCP Inspector gives you a web UI that connects to your server, lists its tools, and lets you invoke them by hand:",
          },
          {
            type: "code",
            language: "bash",
            code: `npx @modelcontextprotocol/inspector npx tsx src/server.ts`,
          },
        ],
      },
      {
        heading: "Design notes from the trenches",
        blocks: [
          {
            type: "p",
            text: "Getting a server running is a morning's work. Making one that a model uses well is the actual craft - the part of building MCPs where an architect's judgement earns its keep.",
          },
          {
            type: "list",
            items: [
              "Fewer, task-shaped tools beat an endpoint-per-tool mirror of your REST API. The model reasons better over `find_customer_orders` than over four chained CRUD calls.",
              "Schemas are guardrails: constrain with enums and descriptions so invalid calls are impossible rather than merely discouraged.",
              "Return compact, structured text. Ten thousand tokens of raw JSON per call will drown the model's context; filter and summarize server-side.",
              "Treat every tool as an attack surface: the model chooses the arguments, so validate and scope permissions exactly as you would for an untrusted caller.",
              "Version from day one - clients cache capabilities, and a renamed tool is a breaking change.",
            ],
          },
        ],
      },
      {
        heading: "Beyond stdio: serving MCPs over HTTP",
        blocks: [
          {
            type: "p",
            text: "Stdio is perfect for local, personal tools. The moment a server needs to be shared - one deployment, many users, real auth - you switch the transport to Streamable HTTP, the protocol's remote transport. The SDK ships a server class for it, your tool code stays identical, and the server becomes an ordinary web service you can put behind normal infrastructure. That symmetry is MCP's best property: the integration you prototype on your laptop over stdio is the same code you deploy for your whole team.",
          },
          {
            type: "p",
            text: "Start small: wrap one internal API you use daily, register it with two tools, and live with it for a week. You will learn more about tool design from watching a model actually use your server than from any spec - and once the first one clicks, you will find yourself building MCPs for everything.",
          },
        ],
      },
    ],
  },
  {
    slug: "mcp-architecture-explained",
    title:
      "MCP Architecture Explained: Hosts, Clients, Servers, and the 2026 Spec",
    description:
      "How the Model Context Protocol actually works — hosts, clients, servers, transports, and primitives — plus what the 2026 spec changes for anyone building MCPs.",
    datePublished: "2026-08-10",
    readingMinutes: 8,
    content: [
      {
        blocks: [
          {
            type: "p",
            text: "The Model Context Protocol has gone from an Anthropic announcement to the default way AI applications talk to external tools, with OpenAI, Google DeepMind and Microsoft all adopting it and official SDKs in TypeScript, Python, C#, Java and Swift. Most tutorials jump straight to writing a server. This post does the opposite: it explains the architecture — who talks to whom, over what, and why the protocol is shaped the way it is — because once the architecture clicks, every MCP API feels obvious instead of arbitrary.",
          },
          {
            type: "p",
            text: "If you want the hands-on companion, I have a full walkthrough of building a TypeScript MCP server on this blog; this article is the map that guide assumes.",
          },
        ],
      },
      {
        heading: "The three roles: host, client, server",
        blocks: [
          {
            type: "p",
            text: "MCP is a client-server protocol built on JSON-RPC 2.0, with three distinct roles that people constantly conflate:",
          },
          {
            type: "list",
            items: [
              "The **host** is the AI application the user actually touches — Claude Desktop, an IDE like Cursor, a chat product you built. The host owns the model loop, decides which servers to connect, and enforces permissions.",
              "The **client** lives inside the host. It speaks the protocol: one client maintains one stateful connection to exactly one server. A host that connects to five servers runs five clients.",
              "The **server** exposes capabilities — a database, a filesystem, an internal API — as structured primitives the model can use. Servers know nothing about the model; they answer protocol requests.",
            ],
          },
          {
            type: "p",
            text: "This separation is the protocol's core design bet. Servers stay simple because the hard problems — model prompting, tool-call orchestration, user consent — belong to the host. That is why a weekend-project MCP server can plug into any compliant host and just work.",
          },
        ],
      },
      {
        heading: "The primitives: what a server can offer",
        blocks: [
          {
            type: "p",
            text: "Everything a server exposes falls into three primitives, and choosing the right one is most of MCP design:",
          },
          {
            type: "list",
            items: [
              "**Tools** are model-controlled functions — the model decides to call them, with arguments, and gets results back. Anything with side effects or parameters belongs here.",
              "**Resources** are application-controlled data — documents, table schemas, file contents — identified by URI, meant to be read into context rather than executed.",
              "**Prompts** are user-controlled templates — reusable, parameterized instructions the user explicitly invokes, like slash commands.",
            ],
          },
          {
            type: "p",
            text: "The direction of control matters more than the data. A common design mistake is exposing everything as tools; if the model never needs to decide anything, a resource is cheaper and safer. The protocol also defines client-side primitives — sampling lets a server ask the host's model to complete something, roots tell servers which directories they may touch, and elicitation lets a server ask the user a structured question mid-operation.",
          },
        ],
      },
      {
        heading: "Transports: stdio and Streamable HTTP",
        blocks: [
          {
            type: "p",
            text: "The protocol layer is transport-agnostic JSON-RPC; two transports are standard. For local servers, the host spawns the server as a subprocess and exchanges messages over stdin and stdout — this is the stdio transport, and it is why local MCP configs are just a command line. For remote servers, the current standard is Streamable HTTP: a single endpoint accepting POSTed JSON-RPC messages, with optional server-sent events for streaming and server-initiated messages. It replaced the older HTTP-plus-SSE transport, which required a persistent event stream and made servers painful to scale.",
          },
          {
            type: "p",
            text: "A message crossing the wire is plain JSON-RPC. A tool invocation looks like this:",
          },
          {
            type: "code",
            language: "json",
            code: '{\n  "jsonrpc": "2.0",\n  "id": 42,\n  "method": "tools/call",\n  "params": {\n    "name": "search_flights",\n    "arguments": { "from": "BLR", "to": "BER" }\n  }\n}',
          },
          {
            type: "p",
            text: "Every connection starts with an initialize handshake where client and server exchange protocol versions and declare capabilities — a server that does not advertise tools will never receive a tools/call. Capability negotiation is what lets the protocol evolve without breaking older implementations.",
          },
        ],
      },
      {
        heading: "What the 2026 spec changes",
        blocks: [
          {
            type: "p",
            text: "The specification released as 2026-07-28 is the biggest revision since Streamable HTTP, and its headline theme is statelessness. Until now, servers had to maintain per-session state, which made scaling remote MCP servers behind load balancers awkward — a reconnect could land on a replica that had never seen your session. The new revision standardizes a stateless protocol core with defined session creation, resumption and migration, so restarts and scale-out become invisible to clients.",
          },
          {
            type: "list",
            items: [
              "**Stateless core** — remote servers can run as ordinary horizontally-scaled web services.",
              "**Multi round-trip requests** — a single logical operation can span several exchanges, enabling richer interactions like mid-tool elicitation without hacks.",
              "**Header-based routing and cacheable list results** — infrastructure like gateways and registries can route and cache without parsing message bodies.",
              "**A formal extensions framework** — vendors can ship optional capabilities without forking the spec.",
            ],
          },
          {
            type: "p",
            text: "If you built a server against the 2025 revisions, nothing breaks immediately — hosts negotiate versions — but the direction is clear: remote, stateless, and infrastructure-friendly is the future default, and stdio remains the local development path.",
          },
        ],
      },
      {
        heading: "How the pieces fit: one request, end to end",
        blocks: [
          {
            type: "p",
            text: "Trace a single user message through the stack and the architecture stops being abstract. The user asks the host a question. The host assembles context — including tool definitions previously fetched from each connected server via tools/list — and calls the model. The model responds with a tool call. The host routes it to the right client, the client sends tools/call over its transport, the server executes and returns content, and the host feeds that result back into the model loop, which produces the final answer. The model never talks to a server; the server never sees the conversation. Each role sees exactly what it needs and nothing more.",
          },
          {
            type: "p",
            text: "That narrowness is the architecture. MCP is not trying to be an agent framework — it is the boundary layer that lets any model-facing application and any capability-owning service meet at a well-defined seam. Understand the seam, and both sides of it become straightforward to build. When you are ready to build the server side, the TypeScript MCP server guide on this blog picks up exactly where this article ends.",
          },
        ],
      },
    ],
  },
  {
    slug: "react-viewtransition-activity-guide",
    title: "React ViewTransition and Activity: Smooth UI Transitions the React Way",
    description:
      "A practical guide to React's ViewTransition component and the Activity API: animated navigation, shared element transitions, and state-preserving hidden UI — with code.",
    datePublished: "2026-08-11",
    readingMinutes: 8,
    content: [
      {
        blocks: [
          {
            type: "p",
            text: "Animating between views has always been one of React's weak spots. The browser eventually solved its half of the problem with the View Transitions API — snapshot the old state, snapshot the new one, cross-fade between them — but wiring that imperative API into React's declarative rendering meant fighting the framework. You had to know exactly when React would commit, intercept it, and hope concurrent rendering did not pull the rug out.",
          },
          {
            type: "p",
            text: "React now has first-class answers: the experimental `<ViewTransition>` component, which coordinates browser view transitions with React's render cycle, and `<Activity>`, which lets you hide UI while preserving its state (and pre-render UI the user has not visited yet). Activity shipped as stable in React 19.2; ViewTransition is still experimental, but it has been testable in the canary channel long enough to get a real feel for it. Together they cover the two hardest parts of app-like UI: moving between views smoothly, and not losing state when you do.",
          },
        ],
      },
      {
        heading: "The problem ViewTransition solves",
        blocks: [
          {
            type: "p",
            text: "The browser's View Transitions API is fundamentally a before/after mechanism: you call `document.startViewTransition(callback)`, the browser screenshots the current page, runs your DOM update, screenshots the result, and animates between the two. The catch in React apps is the callback — React updates the DOM on its own schedule, asynchronously, possibly in interruptible chunks. Calling the browser API by hand around a `setState` is a race you eventually lose.",
          },
          {
            type: "p",
            text: "`<ViewTransition>` removes the race by making React the one who calls the browser. You wrap the part of the tree that should animate, and React triggers the browser transition at the right moment in its own commit — but only for updates it considers transitions:",
          },
          {
            type: "list",
            items: [
              "State updates wrapped in `startTransition`",
              "Updates driven by `useDeferredValue`",
              "A `<Suspense>` boundary swapping fallback for content",
            ],
          },
          {
            type: "p",
            text: "That list is the mental model shift: animation is opt-in per update, not per element. Urgent updates (typing, clicking a checkbox) stay instant; transitions (navigation, filtering, tab switches) animate.",
          },
        ],
      },
      {
        heading: "A minimal animated navigation",
        blocks: [
          {
            type: "p",
            text: "Here is the smallest useful example — a two-page app where switching pages cross-fades:",
          },
          {
            type: "code",
            language: "jsx",
            code: "import { unstable_ViewTransition as ViewTransition, useState, startTransition } from \"react\";\n\nfunction App() {\n  const [page, setPage] = useState(\"home\");\n\n  function navigate(next) {\n    // Only transition-wrapped updates animate\n    startTransition(() => setPage(next));\n  }\n\n  return (\n    <ViewTransition>\n      <div className=\"app\">\n        {page === \"home\" ? <Home onOpen={navigate} /> : <Detail onBack={navigate} />}\n      </div>\n    </ViewTransition>\n  );\n}",
          },
          {
            type: "p",
            text: "Remove the `startTransition` and the update still works — it just snaps instantly. That degradation story also covers old browsers: if the View Transitions API is missing, React skips the animation and applies the update normally. You are layering polish on top of a working app, which is exactly how progressive enhancement should feel.",
          },
        ],
      },
      {
        heading: "Shared element transitions",
        blocks: [
          {
            type: "p",
            text: "The feature that makes people gasp in demos is the shared element transition: a thumbnail in a list appears to fly into place as the hero image on a detail page. In React this falls out of a single prop. Give a `<ViewTransition>` a `name`, and when one tree removes a named element while the next tree adds one with the same name, React pairs them and the browser morphs one into the other:",
          },
          {
            type: "code",
            language: "jsx",
            code: "function ListItem({ video }) {\n  return (\n    <ViewTransition name={\"video-\" + video.id}>\n      <img className=\"thumb\" src={video.thumbUrl} alt={video.title} />\n    </ViewTransition>\n  );\n}\n\nfunction DetailHero({ video }) {\n  return (\n    <ViewTransition name={\"video-\" + video.id}>\n      <img className=\"hero\" src={video.fullUrl} alt={video.title} />\n    </ViewTransition>\n  );\n}",
          },
          {
            type: "p",
            text: "Names must be unique on the page at any moment, so derive them from stable ids. For list-to-detail flows this replaces entire animation libraries: no measuring rects, no portals, no FLIP arithmetic.",
          },
        ],
      },
      {
        heading: "Customizing the animation",
        blocks: [
          {
            type: "p",
            text: "By default you get the browser's cross-fade. Two levers change that. First, CSS: view transitions expose pseudo-elements you can target with normal keyframes, and `<ViewTransition>` accepts a `default` prop naming a CSS class whose transition styles apply. Second, `addTransitionType` lets you tag an update with a semantic label — say navigation-forward versus navigation-back — and vary the animation per type:",
          },
          {
            type: "code",
            language: "jsx",
            code: "import { unstable_addTransitionType as addTransitionType } from \"react\";\n\nfunction goBack() {\n  startTransition(() => {\n    addTransitionType(\"nav-back\");\n    setPage(\"home\");\n  });\n}",
          },
          {
            type: "p",
            text: "Combined with a couple of CSS rules keyed off the type, you get the slide-left/slide-right pattern of native mobile navigation in a few dozen lines total.",
          },
        ],
      },
      {
        heading: "Activity: hide UI without killing it",
        blocks: [
          {
            type: "p",
            text: "The second half of the story is what happens to the view you navigated away from. Unmount it and you lose everything — scroll position, half-typed form fields, loaded data. Keep it mounted with `display: none` and you pay for its effects, subscriptions, and timers forever. `<Activity>`, stable since React 19.2, is the missing third option:",
          },
          {
            type: "code",
            language: "jsx",
            code: "import { Activity } from \"react\";\n\nfunction Tabs({ active }) {\n  return (\n    <>\n      <Activity mode={active === \"feed\" ? \"visible\" : \"hidden\"}>\n        <Feed />\n      </Activity>\n      <Activity mode={active === \"profile\" ? \"visible\" : \"hidden\"}>\n        <Profile />\n      </Activity>\n    </>\n  );\n}",
          },
          {
            type: "p",
            text: "A hidden Activity keeps its component state — that half-typed comment survives — but React unmounts its effects, so subscriptions and timers stop running while the tree is offscreen. Flip it back to visible and state is exactly where the user left it, effects re-fire, and the UI appears instantly because the DOM was already there. Hidden activities also render at lower priority, which makes them a cheap way to pre-render the tab a user is likely to open next.",
          },
          {
            type: "p",
            text: "One consequence worth internalizing: your effects must be resilient to unmounting and remounting while state persists. If you have been following the advice React has given since Strict Mode started double-firing effects in development, you are already fine — Activity is the payoff for writing effects with proper cleanup all along.",
          },
        ],
      },
      {
        heading: "Using them together",
        blocks: [
          {
            type: "p",
            text: "The two APIs compose naturally: Activity decides what exists, ViewTransition decides how the change looks. A tab bar where switching tabs slides content while every tab keeps its scroll position is the canonical pairing — wrap each `<Activity>` in a `<ViewTransition>`, drive the active tab with `startTransition`, and both concerns are handled in a screenful of code.",
          },
        ],
      },
      {
        heading: "Should you use them today?",
        blocks: [
          {
            type: "list",
            items: [
              "`<Activity>`: yes. It is stable, the use cases (tabs, wizards, back navigation, pre-rendering) are everywhere, and adopting it is usually a local refactor.",
              "`<ViewTransition>`: in production, only if you can tolerate an experimental API — it lives behind an `unstable_` prefix for a reason and details may still shift. In side projects and app shells you control end-to-end, it is already delightful.",
              "Either way, structure updates with `startTransition` and `useDeferredValue` now — that work improves responsiveness today and is the exact contract ViewTransition hooks into later.",
            ],
          },
          {
            type: "p",
            text: "React spent years telling us how rendering works and leaving how it looks while changing to userland. These two components close most of that gap — and if you have read my earlier posts on React 19 form actions or the React Compiler, the theme is familiar: the framework keeps absorbing the code we used to hand-roll, and the hand-rolled versions were never as good.",
          },
        ],
      },
    ],
  },
  {
    slug: "javascript-signals-tc39-practical-guide",
    title: "JavaScript Signals: A Practical Guide to the TC39 Proposal",
    description:
      "What the TC39 Signals proposal actually gives you: Signal.State, Signal.Computed, and Watchers explained with runnable code, framework context, and honest caveats.",
    datePublished: "2026-08-12",
    readingMinutes: 8,
    content: [
      {
        blocks: [
          {
            type: "p",
            text: "Every major framework has spent the last few years converging on the same idea from different directions. Vue has `ref`, Solid has `createSignal`, Preact ships `@preact/signals`, Angular rebuilt its change detection around `signal()`. Different APIs, same primitive underneath: a value that knows who depends on it, and dependents that update automatically when it changes.",
          },
          {
            type: "p",
            text: "The TC39 Signals proposal is an attempt to move that shared primitive into JavaScript itself, so that reactive state — the part of your app that is pure logic — stops being welded to whichever framework renders it. Framework authors from Angular, Vue, Solid, Preact and others have been collaborating on the design, and an official polyfill exists today. This post walks through what the proposal actually contains, with code you can run now, and closes with the caveats you should know before using it anywhere serious.",
          },
        ],
      },
      {
        heading: "The core API: State and Computed",
        blocks: [
          {
            type: "p",
            text: "The proposal centres on two building blocks. `Signal.State` holds a writable value. `Signal.Computed` derives a value from other signals — and tracks its dependencies automatically, just by running.",
          },
          {
            type: "code",
            language: "js",
            code: "import { Signal } from 'signal-polyfill';\n\nconst counter = new Signal.State(0);\nconst isEven = new Signal.Computed(\n  () => (counter.get() & 1) === 0\n);\nconst parity = new Signal.Computed(\n  () => (isEven.get() ? 'even' : 'odd')\n);\n\nconsole.log(parity.get()); // 'even'\ncounter.set(counter.get() + 1);\nconsole.log(parity.get()); // 'odd'",
          },
          {
            type: "p",
            text: "Notice what is missing: no dependency arrays, no subscribe calls, no teardown. When `parity` runs, it reads `isEven`, which reads `counter` — and that chain of reads *is* the dependency graph. Change `counter`, and both computeds know they are stale. This is the same auto-tracking trick Vue and Solid users have enjoyed for years, and it eliminates the entire class of forgot-to-update-the-dependency-array bugs React developers know too well.",
          },
        ],
      },
      {
        heading: "Signals are lazy — and that matters",
        blocks: [
          {
            type: "p",
            text: "A crucial design decision: computed signals are *pull-based*. Setting `counter` above does not immediately re-run anything. The computation happens only when someone calls `.get()` — and only if a dependency actually changed since last time (results are cached and invalidated, not eagerly recomputed).",
          },
          {
            type: "list",
            items: [
              "Update storms disappear: setting ten states triggers zero recomputations until something reads a computed.",
              "Diamond dependencies resolve cleanly: if two computeds depend on the same state and a third depends on both, it recomputes once, not twice, and never sees an inconsistent glitch state.",
              "Unused branches cost nothing: a computed nobody reads never runs at all.",
            ],
          },
          {
            type: "p",
            text: "Laziness is also why signals compose so well with rendering: a UI framework can batch reads at paint time and skip every intermediate value your state passed through between frames.",
          },
        ],
      },
      {
        heading: "Watchers: the effect layer (for framework authors)",
        blocks: [
          {
            type: "p",
            text: "If computeds never run until read, how do you build an `effect()` that reacts to changes? The proposal deliberately does *not* ship a user-facing effect API. Instead it provides a low-level primitive, `Signal.subtle.Watcher`, that frameworks build effects on top of. The `subtle` namespace is a hint borrowed from `crypto.subtle`: this layer is easy to misuse, and most application code should never touch it.",
          },
          {
            type: "code",
            language: "js",
            code: "import { Signal } from 'signal-polyfill';\n\nlet needsFlush = false;\nconst watcher = new Signal.subtle.Watcher(() => {\n  if (!needsFlush) {\n    needsFlush = true;\n    queueMicrotask(() => {\n      needsFlush = false;\n      for (const s of watcher.getPending()) s.get();\n      watcher.watch(); // re-arm for the next change\n    });\n  }\n});\n\nfunction effect(fn) {\n  const c = new Signal.Computed(() => fn());\n  watcher.watch(c);\n  c.get(); // run once to establish dependencies\n  return () => watcher.unwatch(c);\n}\n\nconst name = new Signal.State('world');\nconst dispose = effect(\n  () => console.log('hello, ' + name.get())\n);\nname.set('signals'); // logs asynchronously: hello, signals",
          },
          {
            type: "p",
            text: "The watcher's callback fires synchronously when a watched signal *might* have changed, but it is forbidden from reading or writing signals itself — you schedule work (here via `queueMicrotask`) and pull values later. That constraint looks annoying and is actually the point: it forces batching, which is what keeps large signal graphs fast and glitch-free.",
          },
        ],
      },
      {
        heading: "Where React fits into this",
        blocks: [
          {
            type: "p",
            text: "React is the notable non-adopter: the React team has been clear that signals do not match React's render model, and there is no plan to expose them as a React primitive. React's own answer to fine-grained update skipping is the compiler — which I covered in my React Compiler adoption guide — plus derived-state patterns inside the existing hooks model.",
          },
          {
            type: "p",
            text: "That does not make standard signals irrelevant to React developers. Shared business logic — a cart, a form engine, a sync layer — written against the standard signal API becomes portable: renderable in React through a small adapter (subscribing a component to signal changes via `useSyncExternalStore`), and natively in Angular, Vue, Solid or Preact when those align their internals with the standard. Write the logic once; let each framework decide how to repaint.",
          },
        ],
      },
      {
        heading: "Honest caveats before you adopt",
        blocks: [
          {
            type: "list",
            items: [
              "It is still a proposal, not a shipped language feature. The API surface has been iterated on in public and may change again before it reaches browsers — treat the polyfill as a preview, not a foundation.",
              "No user-facing effect API means every app needs a helper like the one above, or a small library that provides one. That gap is intentional but easy to trip over.",
              "The polyfill is production-quality code but a moving target; pin your version and read release notes when bumping.",
              "If you live entirely inside one framework today, its native signals (or React's compiler-optimised hooks) remain the pragmatic choice. The standard pays off at the boundaries: shared packages, framework migrations, and logic you want to outlive your current stack.",
            ],
          },
          {
            type: "p",
            text: "My take: the interesting thing about the Signals proposal is not the API — Vue and Solid users will find it almost boring — but the politics. Rival frameworks agreeing on a common reactive core is the ecosystem quietly admitting that state does not belong to the view layer. Learn the primitive now in a side project; the mental model transfers everywhere, whatever happens to the spec text.",
          },
        ],
      },
    ],
  },
  {
    slug: "javascript-set-methods-union-intersection-difference",
    title:
      "JavaScript Set Methods: union, intersection, difference and Friends, Explained",
    description:
      "JavaScript finally has real set operations: union, intersection, difference, symmetricDifference and the subset checks. How each works, the set-like rules, and where they beat array tricks.",
    datePublished: "2026-08-14",
    readingMinutes: 8,
    content: [
      {
        blocks: [
          {
            type: "p",
            text: "For most of JavaScript's life, `Set` was a strangely half-finished tool. It gave us uniqueness and fast `has()` lookups, but the moment you wanted an actual set operation — the union of two sets, the items they share, the items in one but not the other — you were back to spreading into arrays and chaining `filter`. Every codebase grew the same three helper functions, and every one of them quietly ran in quadratic time when someone passed arrays instead of sets.",
          },
          {
            type: "p",
            text: "That era is over. The set methods proposal reached ES2025, and the seven new methods — `union`, `intersection`, `difference`, `symmetricDifference`, `isSubsetOf`, `isSupersetOf` and `isDisjointFrom` — are Baseline available: shipped in Chrome 122, Firefox 127 and Safari 17, and available in Node.js 22. This post walks through what each one does, the slightly surprising rules about what you can pass to them, and the places they genuinely simplify real code.",
          },
        ],
      },
      {
        heading: "The four operations that return a new Set",
        blocks: [
          {
            type: "p",
            text: "The first four methods are the classic Venn-diagram operations. Each returns a new `Set` and leaves both inputs untouched:",
          },
          {
            type: "code",
            language: "js",
            code: "const frontend = new Set([\"alice\", \"bala\", \"chen\", \"divya\"]);\nconst oncall = new Set([\"chen\", \"divya\", \"emil\"]);\n\nfrontend.union(oncall);\n// Set { \"alice\", \"bala\", \"chen\", \"divya\", \"emil\" }\n\nfrontend.intersection(oncall);\n// Set { \"chen\", \"divya\" }\n\nfrontend.difference(oncall);\n// Set { \"alice\", \"bala\" }  (in frontend, not oncall)\n\nfrontend.symmetricDifference(oncall);\n// Set { \"alice\", \"bala\", \"emil\" }  (in exactly one of the two)",
          },
          {
            type: "p",
            text: "Two details worth internalizing. First, `difference` is directional: `a.difference(b)` keeps what is unique to `a`, so swapping the receiver changes the answer. Second, `symmetricDifference` is the one people forget exists — it answers \"what changed between these two snapshots\" in a single call, which previously took two filters and a concat.",
          },
          {
            type: "p",
            text: "Order is preserved in a predictable way: the result iterates in the insertion order of the receiver set first, then (for `union` and `symmetricDifference`) the extra items from the argument in its order. Equality is the usual SameValueZero rule sets always used — objects compare by reference, `NaN` equals `NaN`.",
          },
        ],
      },
      {
        heading: "The three boolean checks",
        blocks: [
          {
            type: "p",
            text: "The remaining three methods answer questions you previously wrote as `every` loops:",
          },
          {
            type: "code",
            language: "js",
            code: "const required = new Set([\"read\", \"write\"]);\nconst granted = new Set([\"read\", \"write\", \"admin\"]);\n\nrequired.isSubsetOf(granted);   // true  - every required perm is granted\ngranted.isSupersetOf(required); // true  - same check, other direction\n\nconst weekend = new Set([\"sat\", \"sun\"]);\nconst workdays = new Set([\"mon\", \"tue\", \"wed\"]);\nweekend.isDisjointFrom(workdays); // true - no overlap at all",
          },
          {
            type: "p",
            text: "`isSubsetOf` reads exactly like the permission checks, feature-flag gates and validation rules it replaces. `isDisjointFrom` is the sleeper hit: \"do these two groups share nothing\" is a common invariant — conflicting CSS class groups, mutually exclusive config options, reserved versus user-chosen names — and expressing it directly makes the intent auditable at a glance. Note the edge cases follow real set theory: an empty set is a subset of everything and disjoint from everything, including itself.",
          },
        ],
      },
      {
        heading: "The set-like rule: what you can actually pass in",
        blocks: [
          {
            type: "p",
            text: "Here is the part that surprises people in code review. The argument to these methods does not need to be a `Set` — but it cannot be a plain array either. The spec requires a **set-like**: an object with a numeric `size` property, a `has()` method and a `keys()` method. Passing an array throws a `TypeError`, because arrays have `length` rather than `size` and no `has`.",
          },
          {
            type: "code",
            language: "js",
            code: "const ids = new Set([1, 2, 3]);\n\nids.union([3, 4]);            // TypeError: not set-like\nids.union(new Set([3, 4]));   // Set { 1, 2, 3, 4 }\n\n// Maps are set-like over their keys - this just works:\nconst prices = new Map([[\"apple\", 120], [\"mango\", 90]]);\nnew Set([\"apple\", \"banana\"]).intersection(prices);\n// Set { \"apple\" }",
          },
          {
            type: "p",
            text: "Why so strict? Performance. Because the method can trust `has()` to be a fast membership check, `intersection` can iterate the smaller of the two collections and probe the larger, giving sub-linear behavior that the old spread-and-filter idiom could never achieve. The array restriction is the API nudging you toward the right data structure: if the data is conceptually a set, keep it in a `Set`, and the conversion cost at the boundary is paid once instead of on every operation.",
          },
          {
            type: "p",
            text: "The set-like rule also means you can hand-roll lazy or virtual collections — an object that answers `has()` from a database index, say — and pass it straight into `difference` without materializing it. That is a genuinely new capability, not just sugar.",
          },
        ],
      },
      {
        heading: "Real-world before and after",
        blocks: [
          {
            type: "p",
            text: "A pattern straight from a React codebase: deciding which tag filters to show as \"active but unavailable\" after the result list narrows. The old version is the kind of code that works and still reads badly:",
          },
          {
            type: "code",
            language: "js",
            code: "// Before: array juggling, O(n * m)\nconst unavailable = selectedTags.filter(\n  (t) => !visibleTags.some((v) => v === t)\n);\n\n// After: one directional difference, intent on the surface\nconst unavailable = selectedTags.difference(visibleTags);",
          },
          {
            type: "p",
            text: "And the diff-two-snapshots pattern, which shows up in cache invalidation, subscription management and sync engines alike:",
          },
          {
            type: "code",
            language: "js",
            code: "const prev = new Set(prevDoc.linkedIds);\nconst next = new Set(nextDoc.linkedIds);\n\nconst added = next.difference(prev);\nconst removed = prev.difference(next);\nconst untouched = next.intersection(prev);\n\nif (!added.isDisjointFrom(archivedIds)) {\n  warn(\"linking to archived documents\");\n}",
          },
          {
            type: "p",
            text: "Every line of that maps one-to-one onto how you would describe the logic out loud, which is the whole point. The array equivalents buried the intent under mechanics.",
          },
        ],
      },
      {
        heading: "Performance notes and one honest caveat",
        blocks: [
          {
            type: "p",
            text: "Engines implement these natively, and the practical wins are real: membership probes instead of nested scans, and `intersection` iterating the smaller side. For the common case — two sets of a few hundred to a few hundred thousand items — they comfortably beat the array idioms, and they allocate less garbage than spread-based versions.",
          },
          {
            type: "list",
            items: [
              "Converting an array to a `Set` costs one pass. If you do multiple operations against the same data, convert once and keep the `Set` around.",
              "These methods return new sets rather than mutating - chaining `a.union(b).difference(c)` allocates an intermediate. Fine almost always; worth knowing in hot paths.",
              "There is no `addAll` or in-place variant. If you genuinely need mutation, a plain `for...of` loop with `add()` is still the tool.",
              "For very old targets (Node 20, Safari 16 and below) you still need a polyfill - core-js covers the whole proposal.",
            ],
          },
          {
            type: "p",
            text: "The honest caveat: these are value-identity sets. Two objects with identical contents are still different members, so `difference` on sets of objects compares references, not shapes. For keyed diffing of objects, a `Map` keyed by id — combined with set operations on the id sets, as in the snapshot example above — remains the right pattern.",
          },
        ],
      },
      {
        heading: "Takeaways",
        blocks: [
          {
            type: "list",
            items: [
              "Seven methods, two families: four constructors of new sets (`union`, `intersection`, `difference`, `symmetricDifference`) and three boolean checks (`isSubsetOf`, `isSupersetOf`, `isDisjointFrom`).",
              "Arguments must be set-like (`size`, `has`, `keys`) - arrays throw, Maps work, custom lazy collections are possible.",
              "`difference` is directional; `symmetricDifference` is the built-in \"what changed\" operation.",
              "Baseline since mid-2024 (Chrome 122, Firefox 127, Safari 17, Node 22) - safe to use in new code today.",
              "Reach for them anywhere you wrote spread-plus-filter set logic; keep `Map` for keyed object diffing.",
            ],
          },
        ],
      },
    ],
  },
  {
    slug: "javascript-using-keyword-explicit-resource-management",
    title:
      "JavaScript's using Keyword: Explicit Resource Management, Explained with Real Code",
    description:
      "ES2026's using and await using declarations auto-dispose resources when a scope exits. How Symbol.dispose, DisposableStack and async disposal work in practice.",
    datePublished: "2026-08-15",
    readingMinutes: 8,
    content: [
      {
        blocks: [
          {
            type: "p",
            text: "Every JavaScript codebase has a graveyard of forgotten cleanup: file handles that never close, event listeners that outlive their element, database connections returned to the pool only on the happy path. The language finally has a first-class answer. Explicit Resource Management — the `using` and `await using` declarations — was approved as part of ES2026, and it does for cleanup what `try/finally` always promised but never made ergonomic.",
          },
          {
            type: "p",
            text: "If you have written C#'s `using` or Python's `with`, the idea will feel familiar. A value declared with `using` gets its `[Symbol.dispose]()` method called automatically when the enclosing scope exits — normally, via `return`, or via a thrown exception. No more nested `finally` pyramids, no more cleanup that only runs when nothing goes wrong.",
          },
        ],
      },
      {
        heading: "The problem using solves",
        blocks: [
          {
            type: "p",
            text: "Here is the code we have all written. Two resources, correct cleanup in reverse order, and error handling that does not leak — it takes surprising effort to get right:",
          },
          {
            type: "code",
            language: "js",
            code: "function processFile(path) {\n  const file = openFile(path);\n  try {\n    const lock = acquireLock(file);\n    try {\n      return parse(file.read());\n    } finally {\n      lock.release();\n    }\n  } finally {\n    file.close();\n  }\n}",
          },
          {
            type: "p",
            text: "With explicit resource management, the same guarantees fit in three lines. Resources are disposed in reverse declaration order — the lock releases before the file closes, exactly like the nested version:",
          },
          {
            type: "code",
            language: "js",
            code: "function processFile(path) {\n  using file = openFile(path);\n  using lock = acquireLock(file);\n  return parse(file.read());\n}",
          },
          {
            type: "p",
            text: "When `processFile` returns — or throws anywhere in the middle — both disposers run. If a disposer itself throws while another error is in flight, the errors are combined into a `SuppressedError`, so nothing is silently swallowed.",
          },
        ],
      },
      {
        heading: "Making your own disposables with Symbol.dispose",
        blocks: [
          {
            type: "p",
            text: "A disposable is any object with a `[Symbol.dispose]()` method. That is the whole contract. Wrapping an existing API takes a few lines:",
          },
          {
            type: "code",
            language: "js",
            code: "function openConnection(url) {\n  const conn = pool.acquire(url);\n  return {\n    query: (sql) => conn.query(sql),\n    [Symbol.dispose]() {\n      pool.release(conn);\n    },\n  };\n}\n\nfunction getUserCount() {\n  using db = openConnection(DB_URL);\n  return db.query(\"SELECT COUNT(*) FROM users\");\n} // pool.release runs here, success or failure",
          },
          {
            type: "p",
            text: "Timers and listeners — the classic sources of leaks in long-lived apps — become one-liner factories:",
          },
          {
            type: "code",
            language: "js",
            code: "function onEvent(target, type, handler) {\n  target.addEventListener(type, handler);\n  return {\n    [Symbol.dispose]: () => target.removeEventListener(type, handler),\n  };\n}\n\nfunction trackResizes() {\n  using listener = onEvent(window, \"resize\", reportSize);\n  // ... do work ...\n} // listener removed automatically",
          },
        ],
      },
      {
        heading: "await using for async resources",
        blocks: [
          {
            type: "p",
            text: "Plenty of real cleanup is asynchronous: flushing a write stream, closing a socket gracefully, committing or rolling back a transaction. For those, objects implement `[Symbol.asyncDispose]()` and you declare them with `await using` inside an async function:",
          },
          {
            type: "code",
            language: "js",
            code: "async function transfer(fromId, toId, amount) {\n  await using tx = await db.beginTransaction();\n  await tx.debit(fromId, amount);\n  await tx.credit(toId, amount);\n  tx.commit();\n} // asyncDispose awaits rollback-if-uncommitted here",
          },
          {
            type: "p",
            text: "The `await` in `await using` is a signal to readers: scope exit may suspend while disposal settles. If the transaction object never had `commit` called, its `[Symbol.asyncDispose]()` can roll back — the failure path writes itself.",
          },
        ],
      },
      {
        heading: "DisposableStack: cleanup as a value",
        blocks: [
          {
            type: "p",
            text: "Sometimes scope-based disposal is not enough — you assemble resources in one place and release them somewhere else, or you adopt APIs that only expose a plain close function. The proposal ships two helper classes for exactly this: `DisposableStack` and its async twin `AsyncDisposableStack`.",
          },
          {
            type: "code",
            language: "js",
            code: "function createSession() {\n  using stack = new DisposableStack();\n  const socket = stack.use(openSocket());      // disposable\n  const timer = stack.adopt(\n    setInterval(ping, 30000),\n    (id) => clearInterval(id)                  // plain value + cleanup fn\n  );\n  stack.defer(() => log(\"session closed\"));   // arbitrary callback\n\n  // hand ownership out of this scope:\n  const owned = stack.move();\n  return { socket, [Symbol.dispose]: () => owned.dispose() };\n}",
          },
          {
            type: "p",
            text: "`use` registers a disposable, `adopt` wraps a non-disposable value with a cleanup function, `defer` queues a callback, and `move` transfers everything to a new stack so the original scope no longer owns it. If anything throws halfway through setup, the stack disposes what was already registered — construction becomes transactional for free.",
          },
        ],
      },
      {
        heading: "Where you can use it today",
        blocks: [
          {
            type: "p",
            text: "As of mid-2026 this is not a future feature — it is shipping across the stack:",
          },
          {
            type: "list",
            items: [
              "ECMAScript: Explicit Resource Management is part of ES2026, approved in June 2026.",
              "Node.js: native support from Node 24 (V8 13.6). Node 18.18+ and 20.4+ expose `Symbol.dispose` and `Symbol.asyncDispose`, but do not parse the `using` syntax.",
              "Browsers: Chrome and Edge since around version 134, Safari since 18.3, and recent Firefox releases.",
              "TypeScript: syntax support since 5.2, and it down-compiles `using` for older targets — so most TS codebases can adopt it regardless of runtime.",
              "Node's own APIs are adopting the contract too — for example, timers and several handles now expose `Symbol.dispose`-based cleanup.",
            ],
          },
          {
            type: "p",
            text: "The pragmatic adoption path: if you are on TypeScript 5.2+, start using `using` now and let the compiler handle older targets. If you ship untranspiled JavaScript, gate on Node 24+ or the browser versions above.",
          },
        ],
      },
      {
        heading: "Habits worth changing",
        blocks: [
          {
            type: "p",
            text: "A few closing rules of thumb from converting real code. First, `using` shines at function scope — resist wrapping huge blocks; declare the resource as close to its use as possible, and remember that a bare block gives you a smaller disposal scope for free. Second, return values, not resources: if a function must hand a live resource to its caller, make the return value itself disposable (the `DisposableStack.move` pattern above) so ownership is explicit. Third, do not reach for `using` when a callback API already scopes the lifetime for you — there is no prize for rewriting `array.map`.",
          },
          {
            type: "p",
            text: "Cleanup code is where bugs hide because it is the code nobody reads. Moving it into the declaration — one keyword at the point a resource is born — is the kind of small language change that quietly deletes whole categories of leaks. If you write anything that opens, locks, subscribes or connects, `using` is worth adopting this year, not eventually.",
          },
        ],
      },
    ],
  },
  {
    slug: "react-server-components-practical-mental-model",
    title:
      "React Server Components in 2026: A Practical Mental Model (Finally)",
    description:
      "React Server Components are now the default for new projects — but the mental model still trips people up. What actually runs where, what 'use client' really marks, and where to draw the boundary.",
    datePublished: "2026-08-16",
    readingMinutes: 8,
    content: [
      {
        blocks: [
          {
            type: "p",
            text: "React Server Components have crossed the line from conference topic to default: new Next.js projects get them out of the box, other frameworks have shipped their own takes, and a large share of new React code now runs on a server first. Yet in code reviews I still see the same confusions I saw two years ago — `use client` sprinkled like seasoning, data fetched in effects three levels below a server component that could have fetched it, and whole apps opted out of the model because one library complained.",
          },
          {
            type: "p",
            text: "Most of that pain comes from one missing piece: a correct mental model. RSC is not server-side rendering with new branding, and it is not an all-or-nothing architecture. This post is the explanation I wish someone had given me — what actually runs where, what the `use client` directive really marks, and a practical rule for where the boundary belongs.",
          },
        ],
      },
      {
        heading: "The one-sentence model",
        blocks: [
          {
            type: "p",
            text: "A **server component** is a component whose code *never ships to the browser*. It runs on the server (at request time or build time), its output — not its code — is serialized into a compact description of UI, and the browser receives that description plus the JavaScript for only the interactive islands. That is the entire trick: RSC is a *bundle-splitting architecture* disguised as a rendering feature.",
          },
          {
            type: "p",
            text: "Contrast that with classic SSR, which renders HTML on the server *and then ships the full component code anyway* so the client can hydrate it. With RSC, a thousand-line markdown renderer used in a server component costs the browser zero bytes of JavaScript. The heavier your rendering logic, the bigger the win.",
          },
        ],
      },
      {
        heading: "Data fetching without the useEffect dance",
        blocks: [
          {
            type: "p",
            text: "Server components can be `async` functions. That single fact deletes the loading-state choreography an entire generation of React developers learned by heart:",
          },
          {
            type: "code",
            language: "jsx",
            code: `// app/orders/page.jsx — a server component (no directive needed)
import { db } from "../lib/db";
import OrderRow from "./OrderRow";

export default async function OrdersPage() {
  // Runs on the server. Direct DB access. No API route needed.
  const orders = await db.orders.findRecent(50);

  return (
    <table>
      <tbody>
        {orders.map((o) => (
          <OrderRow key={o.id} order={o} />
        ))}
      </tbody>
    </table>
  );
}`,
          },
          {
            type: "p",
            text: "No `useEffect`, no `useState` for loading flags, no client-side waterfall, no API endpoint whose only job was to feed this one page. The component awaits its data, renders once with data present, and streams to the browser. Secrets stay on the server too — this component can read environment variables and query the database directly, because its code never leaves the building.",
          },
        ],
      },
      {
        heading: "What 'use client' actually marks",
        blocks: [
          {
            type: "p",
            text: "The most common misreading is that `use client` marks a component that *renders in the browser*. It really marks an **entry point into the client bundle** — a door between the two worlds. Everything a client component imports comes along with it into the bundle, which is why one careless directive at the top of a layout can drag half your app back to the client.",
          },
          {
            type: "code",
            language: "jsx",
            code: `// AddToCartButton.jsx — needs state and events, so it is client code
"use client";

import { useState } from "react";

export default function AddToCartButton({ productId }) {
  const [pending, setPending] = useState(false);

  async function add() {
    setPending(true);
    await fetch("/api/cart", {
      method: "POST",
      body: JSON.stringify({ productId }),
    });
    setPending(false);
  }

  return (
    <button onClick={add} disabled={pending}>
      {pending ? "Adding..." : "Add to cart"}
    </button>
  );
}`,
          },
          {
            type: "p",
            text: "Rules of thumb that fall out of this: put `use client` on the *smallest leaf that needs it*, never on a page or layout \"just in case\"; and remember that a server component can render client components freely, but a client component can only receive server-rendered UI through props like `children` — it cannot import a server component directly.",
          },
        ],
      },
      {
        heading: "The composition pattern that makes it click",
        blocks: [
          {
            type: "p",
            text: "That last rule sounds restrictive until you see the pattern that resolves it. Interactive shells accept server content as children:",
          },
          {
            type: "code",
            language: "jsx",
            code: `// Tabs.jsx — client shell: owns which tab is active
"use client";

import { useState } from "react";

export default function Tabs({ labels, children }) {
  const [active, setActive] = useState(0);
  return (
    <div>
      <div role="tablist">
        {labels.map((label, i) => (
          <button key={label} onClick={() => setActive(i)}>
            {label}
          </button>
        ))}
      </div>
      {children[active]}
    </div>
  );
}

// page.jsx — server component composes server content INTO the client shell
import Tabs from "./Tabs";
import SalesReport from "./SalesReport"; // async server component
import TrafficReport from "./TrafficReport"; // async server component

export default function Dashboard() {
  return (
    <Tabs labels={["Sales", "Traffic"]}>
      <SalesReport />
      <TrafficReport />
    </Tabs>
  );
}`,
          },
          {
            type: "p",
            text: "The tab state lives in the browser; the heavy report rendering stays on the server. The client component never *imports* the server components — it just receives their already-rendered output. Once this pattern is in your muscle memory, ninety percent of \"but my whole tree needs to be client!\" objections dissolve.",
          },
        ],
      },
      {
        heading: "What RSC is not",
        blocks: [
          {
            type: "list",
            items: [
              "**It is not SSR.** SSR produces HTML for a faster first paint, then hydrates with the full bundle. RSC removes code from the bundle entirely. The two compose — server components can be SSR'd — but they solve different problems.",
              "**It is not free.** You take on a server (or a build step that acts like one), streaming infrastructure, and a stricter import discipline. Serialization at the boundary is real: props crossing from server to client must be serializable — no functions, no class instances, no Dates pretending to be strings.",
              "**It is not mandatory.** A Vite SPA with TanStack Query remains a perfectly good architecture in 2026, especially for dashboard-style apps behind a login where bundle size matters less than interaction density. RSC earns its complexity on content-heavy, data-backed, publicly-served surfaces.",
            ],
          },
        ],
      },
      {
        heading: "Should you adopt it this year?",
        blocks: [
          {
            type: "p",
            text: "If you start a new Next.js project, you already have — the App Router makes server components the default, and the practical question is only where to place your `use client` boundaries. My advice after two years of writing and reviewing RSC code: default to server, push interactivity to leaves, use the children pattern before reaching for context, and treat every `use client` in a pull request as something that deserves one sentence of justification.",
          },
          {
            type: "p",
            text: "For existing SPAs, migrate a surface, not the app — the marketing pages, the docs, the read-heavy views. That is where the bundle savings are dramatic and the interactivity demands are lowest. And if you have been putting off understanding the model because the discourse was exhausting: fair. But the model itself is small. Code that renders stays on the server; code that *responds* ships to the browser; children are the bridge. Everything else is detail.",
          },
        ],
      },
    ],
  },
  {
    slug: "abortcontroller-abortsignal-practical-guide",
    title:
      "AbortController in Practice: Cancel Fetch, Add Timeouts, and Auto-Clean Event Listeners",
    description:
      "A practical guide to AbortController and AbortSignal — cancelling fetch requests, AbortSignal.timeout and AbortSignal.any, React useEffect cleanup, and one-line event listener removal.",
    datePublished: "2026-08-17",
    readingMinutes: 8,
    content: [
      {
        blocks: [
          {
            type: "p",
            text: "Every frontend codebase eventually grows the same three bugs: a fetch whose response arrives after the user navigated away and clobbers fresh state, a request that hangs forever because the server never answered, and a pile of event listeners that outlive the component that added them. All three have the same modern fix: `AbortController` and its quiet companion `AbortSignal`.",
          },
          {
            type: "p",
            text: "AbortController has been in every browser since 2019, but the ecosystem around it has grown considerably since — `AbortSignal.timeout()`, `AbortSignal.any()`, and signal support in `addEventListener` turn it from a fetch-only tool into a general cancellation primitive. This post walks through the patterns I actually use in production, from the basics to the ones that replace whole cleanup libraries.",
          },
        ],
      },
      {
        heading: "The 30-second refresher",
        blocks: [
          {
            type: "p",
            text: "An `AbortController` gives you two things: a `signal` you hand to async APIs, and an `abort()` method that flips that signal. Anything listening to the signal gets told to stop:",
          },
          {
            type: "code",
            language: "js",
            code: `const controller = new AbortController();

fetch("/api/search?q=react", { signal: controller.signal })
  .then((res) => res.json())
  .then(renderResults)
  .catch((err) => {
    if (err.name === "AbortError") return; // cancelled on purpose
    showError(err);
  });

// later — user typed another character, cancel the stale request
controller.abort();`,
          },
          {
            type: "p",
            text: "Two details people miss. First, an aborted fetch rejects with a `DOMException` named `AbortError` — you almost always want to swallow it, because a cancelled request is not a failure. Second, a controller is single-use: once aborted, it stays aborted. A new request needs a new controller.",
          },
        ],
      },
      {
        heading: "Timeouts without setTimeout: AbortSignal.timeout()",
        blocks: [
          {
            type: "p",
            text: "The classic fetch-with-timeout recipe wired a `setTimeout` to a controller and remembered to clear it. The platform does this for you now:",
          },
          {
            type: "code",
            language: "js",
            code: `async function getUser(id) {
  const res = await fetch("/api/users/" + id, {
    signal: AbortSignal.timeout(8000), // give up after 8s
  });
  if (!res.ok) throw new Error("HTTP " + res.status);
  return res.json();
}`,
          },
          {
            type: "p",
            text: "One nuance: a timed-out request rejects with a `TimeoutError`, not an `AbortError`. If you branch on error names, handle both. `AbortSignal.timeout()` is supported in all evergreen browsers and in Node 18+, so it is safe to reach for by default.",
          },
        ],
      },
      {
        heading: "User cancellation AND a timeout: AbortSignal.any()",
        blocks: [
          {
            type: "p",
            text: "Real requests often need two cancellation reasons at once: the user navigated away, or the request took too long. `AbortSignal.any()` merges signals the way `Promise.race` merges promises — whichever aborts first wins:",
          },
          {
            type: "code",
            language: "js",
            code: `function search(query, userSignal) {
  const signal = AbortSignal.any([
    userSignal,                 // caller can cancel
    AbortSignal.timeout(5000),  // and we enforce a deadline
  ]);
  return fetch("/api/search?q=" + encodeURIComponent(query), { signal });
}`,
          },
          {
            type: "p",
            text: "Before `AbortSignal.any()` you had to wire listeners between controllers by hand. If you still support older runtimes, that fallback is a dozen lines — but as of 2026, `any()` is available across modern browsers and Node 20+.",
          },
        ],
      },
      {
        heading: "React: cancelling stale effects properly",
        blocks: [
          {
            type: "p",
            text: "The canonical `useEffect` data-fetching bug is a race: the component re-renders with a new prop, two requests are in flight, and the older one resolves last, overwriting good state. An `AbortController` per effect run fixes it cleanly:",
          },
          {
            type: "code",
            language: "jsx",
            code: `function Profile({ userId }) {
  const [user, setUser] = useState(null);

  useEffect(() => {
    const controller = new AbortController();

    fetch("/api/users/" + userId, { signal: controller.signal })
      .then((res) => res.json())
      .then(setUser)
      .catch((err) => {
        if (err.name !== "AbortError") console.error(err);
      });

    return () => controller.abort(); // cancel on unmount OR userId change
  }, [userId]);

  return user ? <Card user={user} /> : <Skeleton />;
}`,
          },
          {
            type: "p",
            text: "The cleanup function runs both on unmount and before the effect re-runs, so stale requests are aborted at exactly the right moments with no `isMounted` flags. Libraries like React Query do this internally — but when you fetch by hand, this is the pattern.",
          },
        ],
      },
      {
        heading: "The underrated one: event listeners with a signal",
        blocks: [
          {
            type: "p",
            text: "`addEventListener` accepts a `signal` option, and aborting it removes the listener. This collapses the add-and-remember-to-remove dance into one line of cleanup — especially valuable when you attach many listeners:",
          },
          {
            type: "code",
            language: "js",
            code: `function enableDragging(el) {
  const controller = new AbortController();
  const { signal } = controller;

  el.addEventListener("pointerdown", onDown, { signal });
  window.addEventListener("pointermove", onMove, { signal });
  window.addEventListener("pointerup", onUp, { signal });
  window.addEventListener("keydown", onEscape, { signal });

  return () => controller.abort(); // removes ALL four listeners
}`,
          },
          {
            type: "p",
            text: "No stored handler references, no mismatched `removeEventListener` calls, no leaks when you forget one. In a React effect, returning that single `abort` call cleans up every listener the effect added.",
          },
        ],
      },
      {
        heading: "Making your own functions abortable",
        blocks: [
          {
            type: "p",
            text: "Cancellation is a contract, not magic — your own async utilities can honour signals too. The convention: accept an options object with a `signal`, check it at the start, and listen for it during long waits:",
          },
          {
            type: "code",
            language: "js",
            code: `function sleep(ms, { signal } = {}) {
  return new Promise((resolve, reject) => {
    signal?.throwIfAborted();

    const t = setTimeout(resolve, ms);
    signal?.addEventListener(
      "abort",
      () => {
        clearTimeout(t);
        reject(signal.reason);
      },
      { once: true },
    );
  });
}

// usage: a polling loop that stops the moment the caller aborts
async function poll(url, { signal }) {
  while (true) {
    const res = await fetch(url, { signal });
    if (res.ok) return res.json();
    await sleep(2000, { signal });
  }
}`,
          },
          {
            type: "p",
            text: "`throwIfAborted()` handles the already-cancelled case, and `signal.reason` propagates whatever the aborter passed to `abort(reason)` — so a timeout, a navigation, or a manual cancel all flow through your code the same way.",
          },
        ],
      },
      {
        heading: "Gotchas worth knowing",
        blocks: [
          {
            type: "list",
            items: [
              "A fetch abort cancels the response body stream too — if you already have the `Response` and are reading it, aborting rejects the in-progress `res.json()` as well.",
              "Aborting does not un-send the request. The server may still process it; abort only stops your code from waiting. Idempotency still matters.",
              "Do not share one controller across unrelated requests unless you want them cancelled together — group deliberately.",
              "In tests, `AbortSignal.abort()` (the static, pre-aborted signal) is handy for asserting your functions respect cancellation immediately.",
              "Node supports the same APIs — `fetch`, `setTimeout` from `timers/promises`, and streams all take signals — so these patterns transfer to server code unchanged.",
            ],
          },
          {
            type: "p",
            text: "Cancellation used to be the messy corner of JavaScript async code. With `AbortController` as the shared primitive across fetch, events, streams and your own utilities, it is now one consistent pattern — learn it once, use it everywhere.",
          },
        ],
      },
    ],
  },
  {
    slug: "navigation-api-practical-guide",
    title: "The Navigation API Is Baseline: A Practical Guide to Replacing History Hacks",
    description:
      "The Navigation API now works in Chrome, Edge, Firefox and Safari. How navigation.navigate, intercept() and entries() replace History API hacks in real SPAs — with code.",
    datePublished: "2026-08-18",
    readingMinutes: 8,
    content: [
      {
        blocks: [
          {
            type: "p",
            text: "For fifteen years, client-side routing has been built on an API that was never designed for it. The History API gives you `pushState`, `popstate`, and a shrug: it cannot tell you when a navigation is about to happen, cannot distinguish back from forward, cannot intercept a link click, and stores its state in a place that is awkward to read back. Every SPA router — React Router, Vue Router, all of them — is a pile of clever workarounds on top of that shrug.",
          },
          {
            type: "p",
            text: "The Navigation API is the platform's do-over, and as of early 2026 it finally matters for real projects: with Firefox 147 and Safari 26.2 shipping support, it reached Baseline Newly Available in January — meaning every current major browser has it. This guide walks through the API the way you would actually adopt it: intercepting navigations, reading history entries, driving traversal, and the caveats that still matter.",
          },
        ],
      },
      {
        heading: "The mental model: one navigation object, all navigations",
        blocks: [
          {
            type: "p",
            text: "Everything hangs off a new global, `window.navigation`. Where the History API only fired `popstate` for back/forward, `navigation` sees every same-origin navigation in the window: link clicks, form submissions, `location.href` assignments, back/forward gestures, and calls to its own methods. Each one fires a `navigate` event before anything happens — which is the superpower the History API never had.",
          },
          {
            type: "code",
            language: "js",
            code: `navigation.addEventListener("navigate", (event) => {
  // Fires for EVERY same-origin navigation in this window:
  // link clicks, form posts, location.href = ..., back/forward.
  console.log(event.destination.url, event.navigationType);
});`,
          },
          {
            type: "p",
            text: "The event tells you where the navigation is going (`event.destination`), what kind it is (`push`, `replace`, `traverse` or `reload`), whether the user was involved (`userInitiated`), and whether your code is allowed to take over (`canIntercept`).",
          },
        ],
      },
      {
        heading: "intercept(): the router primitive",
        blocks: [
          {
            type: "p",
            text: "Calling `event.intercept()` converts any navigation into a same-document navigation that you fulfil yourself. The URL updates immediately, and you hand the browser a handler promise that represents your rendering work:",
          },
          {
            type: "code",
            language: "js",
            code: `navigation.addEventListener("navigate", (event) => {
  // Let the browser handle what we shouldn't touch.
  if (!event.canIntercept || event.hashChange ||
      event.downloadRequest !== null) {
    return;
  }

  const url = new URL(event.destination.url);

  if (url.pathname.startsWith("/articles/")) {
    event.intercept({
      async handler() {
        renderSpinner();
        const data = await fetchArticle(url.pathname);
        renderArticle(data);
      },
    });
  }
});`,
          },
          {
            type: "p",
            text: "Notice what is absent: no `event.preventDefault()` on every anchor, no delegated click listeners checking for modifier keys, no manual `pushState` call, no custom link component. A plain `<a href>` works, middle-click and cmd-click keep their native behaviour automatically, and the browser knows the page is loading — spinners in the tab, `navigation.currentEntry` and accessibility announcements all behave correctly because the browser, not your router, owns the navigation.",
          },
          {
            type: "p",
            text: "The handler promise also gives you lifecycle for free. While it is pending, the browser shows its loading indicator; when it resolves, the `navigatesuccess` event fires; if it rejects, `navigateerror` fires. Centralised error handling for every route transition is a two-line listener instead of per-route try/catch.",
          },
        ],
      },
      {
        heading: "Scroll and focus: the details routers always get wrong",
        blocks: [
          {
            type: "p",
            text: "Hand-rolled routers notoriously break scroll restoration and keyboard focus. The API bakes both in. `intercept()` accepts a `scroll` option — `\"after-transition\"` (default) restores or resets scroll when your handler settles, `\"manual\"` lets you call `event.scroll()` at the exact moment your content is ready:",
          },
          {
            type: "code",
            language: "js",
            code: `event.intercept({
  scroll: "manual",
  async handler() {
    const data = await fetchArticle(url.pathname);
    renderArticle(data);
    event.scroll(); // now that content exists, restore/reset scroll
    await loadComments(); // keep loading after scroll is settled
  },
});`,
          },
          {
            type: "p",
            text: "Focus works the same way via `focusReset: \"after-transition\"` (move focus to the body or `autofocus` element, as a real page load would) or `\"manual\"` when you want to place focus yourself — the accessible default without writing any focus-management code.",
          },
        ],
      },
      {
        heading: "entries(): history you can finally read",
        blocks: [
          {
            type: "p",
            text: "The second half of the API replaces `history.state` guesswork with an inspectable list. `navigation.entries()` returns the session history entries for your origin that this window can traverse to, each with a stable `key`, an `id`, a `url`, and per-entry state via `getState()`:",
          },
          {
            type: "code",
            language: "js",
            code: `const entries = navigation.entries();
const current = navigation.currentEntry;

console.log(current.index, "of", entries.length - 1);

// Per-entry state, structured-clone friendly:
navigation.updateCurrentEntry({
  state: { scrollpos: window.scrollY, selectedTab: "reviews" },
});
const state = navigation.currentEntry.getState();`,
          },
          {
            type: "p",
            text: "Because entries have stable keys, jumping is explicit instead of arithmetic. No more counting how many `history.go(-n)` steps to unwind a modal:",
          },
          {
            type: "code",
            language: "js",
            code: `// Remember where the user was before opening a flow:
const returnKey = navigation.currentEntry.key;

// ...several pushes later, exit the flow in one hop:
navigation.traverseTo(returnKey);`,
          },
          {
            type: "p",
            text: "`navigation.navigate(url)`, `navigation.back()`, `navigation.forward()` and `navigation.reload()` round out the methods — each returns promises that settle when the navigation commits and finishes, so imperative navigation is finally awaitable.",
          },
        ],
      },
      {
        heading: "A tiny but complete SPA router",
        blocks: [
          {
            type: "p",
            text: "Here is the whole pattern together — a genuinely working micro-router in under forty lines, with loading states, error handling, and correct scroll/focus behaviour:",
          },
          {
            type: "code",
            language: "js",
            code: `const routes = {
  "/": renderHome,
  "/pricing": renderPricing,
  "/articles/:slug": renderArticle,
};

function matchRoute(pathname) {
  for (const [pattern, render] of Object.entries(routes)) {
    const rx = new RegExp(
      "^" + pattern.replace(/:[^/]+/g, "([^/]+)") + "$"
    );
    const m = pathname.match(rx);
    if (m) return { render, params: m.slice(1) };
  }
  return null;
}

navigation.addEventListener("navigate", (event) => {
  if (!event.canIntercept || event.hashChange ||
      event.downloadRequest !== null) return;

  const url = new URL(event.destination.url);
  const match = matchRoute(url.pathname);
  if (!match) return; // full page load for unknown routes

  event.intercept({
    async handler() {
      document.body.dataset.loading = "true";
      try {
        await match.render(...match.params);
      } finally {
        delete document.body.dataset.loading;
      }
    },
  });
});

navigation.addEventListener("navigateerror", () => {
  renderErrorPage();
});`,
          },
        ],
      },
      {
        heading: "Caveats before you ship it",
        blocks: [
          {
            type: "list",
            items: [
              "Baseline Newly Available means every current browser, not every user's browser. For public sites, feature-detect with `if (\"navigation\" in window)` and keep a History-API fallback for older Safari and Firefox versions for a while yet.",
              "Safari 26.2 supports the core API but not yet `precommitHandler` — the newer mechanism for deferring the URL change until your handler commits. Treat the URL as updating immediately everywhere and you will be portable.",
              "The API is window-scoped, not tab-scoped: iframes get their own `navigation`, and you cannot observe cross-origin navigations. That is by design and unlikely to change.",
              "`entries()` only exposes same-origin contiguous history — you cannot see or traverse to the other sites a user visited, which is why `traverseTo()` takes keys rather than arbitrary URLs.",
              "Framework routers are adopting the API incrementally under the hood; if you are on React Router or similar, you mostly benefit automatically. Reaching for the raw API makes sense for custom shells, embedded widgets, and the places where a full router is overkill.",
            ],
          },
          {
            type: "p",
            text: "The History API is not going anywhere — the two coexist and stay in sync. But new interception code has no reason to start from `popstate` in 2026. The platform finally has a routing primitive designed for the job, it works everywhere current, and it deletes some of the most fragile code in any SPA. That is about as good as web platform news gets.",
          },
        ],
      },
    ],
  },
  {
    slug: "react-use-hook-promises-context",
    title: "React's use() Hook: Reading Promises and Context the New Way",
    description:
      "React 19's use() reads promises and context right in render — even conditionally. How it works with Suspense and Server Components, plus the caching gotcha.",
    datePublished: "2026-08-19",
    readingMinutes: 8,
    content: [
      {
        blocks: [
          {
            type: "p",
            text: "React 19 shipped an API with the shortest name in the framework and some of the most misunderstood semantics: `use()`. It reads a *resource* — a promise or a context — from inside render, and unlike every hook you know, it is allowed inside conditions and loops. That one exception is not an oversight; it is the whole design.",
          },
          {
            type: "p",
            text: "Used well, `use()` deletes a lot of `useEffect`-plus-`useState` data plumbing and makes Suspense feel like a language feature. Used carelessly, it produces a component that suspends forever while looking perfectly innocent. This guide covers both halves: the patterns worth adopting today, and the one gotcha that bites almost everyone once.",
          },
        ],
      },
      {
        heading: "What use() actually is",
        blocks: [
          {
            type: "p",
            text: "`use(resource)` takes either a promise or a context object and returns its value. Two rules define it: it must be called during render (a component or a custom hook — not in event handlers, not in effects), and within render it may be called *conditionally*. That second rule is exactly what `useContext` and friends forbid, and it exists because `use()` does not occupy a slot in the hook list — React resolves it against the resource you pass, not against call order.",
          },
          {
            type: "p",
            text: "When the resource is a pending promise, the component *suspends*: React pauses that subtree, shows the nearest `<Suspense>` fallback, and replays the render when the promise settles. A rejected promise surfaces at the nearest error boundary. In other words, `use()` is the missing bridge between plain promises and the Suspense machinery React has had for years.",
          },
        ],
      },
      {
        heading: "Reading context — finally, conditionally",
        blocks: [
          {
            type: "p",
            text: "The context half is the easy win. `use(Context)` behaves like `useContext(Context)` except you can call it after early returns and inside branches:",
          },
          {
            type: "code",
            language: "jsx",
            code: "import { use } from \"react\";\n\nfunction StatusDot({ live }) {\n  // Early return BEFORE reading context — illegal with useContext,\n  // perfectly fine with use().\n  if (!live) {\n    return null;\n  }\n  const theme = use(ThemeContext);\n  return <span className={theme.dotClass} />;\n}",
          },
          {
            type: "p",
            text: "No more hoisting a context read above a guard clause just to satisfy the rules of hooks, and no more reading context in components that skip it on 90% of renders. For unconditional reads, `useContext` still works and there is no urgency to migrate — new code simply has one less rule to remember.",
          },
        ],
      },
      {
        heading: "Reading promises: the Server Component handshake",
        blocks: [
          {
            type: "p",
            text: "The promise half shines in one specific shape: a Server Component *starts* a fetch and passes the unawaited promise down; a Client Component *unwraps* it with `use()`. The server does not block on the slow data, the client streams it in, and Suspense handles the waiting state:",
          },
          {
            type: "code",
            language: "jsx",
            code: "// page.jsx — Server Component (no \"use client\")\nimport { Suspense } from \"react\";\nimport { Comments } from \"./comments\";\n\nexport default function PostPage({ postId }) {\n  // Kick off the fetch, do NOT await it here.\n  const commentsPromise = fetchComments(postId);\n\n  return (\n    <article>\n      <PostBody postId={postId} />\n      <Suspense fallback={<CommentsSkeleton />}>\n        <Comments commentsPromise={commentsPromise} />\n      </Suspense>\n    </article>\n  );\n}",
          },
          {
            type: "code",
            language: "jsx",
            code: "// comments.jsx — Client Component\n\"use client\";\nimport { use } from \"react\";\n\nexport function Comments({ commentsPromise }) {\n  // Suspends until the promise resolves; Suspense shows the skeleton.\n  const comments = use(commentsPromise);\n\n  return (\n    <ul>\n      {comments.map((c) => (\n        <li key={c.id}>{c.text}</li>\n      ))}\n    </ul>\n  );\n}",
          },
          {
            type: "p",
            text: "Compare that with the classic client-only version: a `useEffect`, two `useState`s, a loading flag, an ignore-stale-response guard. All of it disappears, and the page body renders immediately while comments stream in behind the skeleton.",
          },
          {
            type: "p",
            text: "If you work in Next.js, you have already met this pattern in the framework itself: since Next 15, `params` and `searchParams` are promises, and the documented way for a client page to read them is `use(params)`. The framework is telling you what it expects idiomatic data flow to look like.",
          },
        ],
      },
      {
        heading: "The gotcha: never create the promise in render",
        blocks: [
          {
            type: "p",
            text: "Here is the mistake everyone makes exactly once. Since `use()` accepts a promise, why not fetch right there?",
          },
          {
            type: "code",
            language: "jsx",
            code: "// BROKEN — do not do this\nfunction Profile({ userId }) {\n  const user = use(fetchUser(userId));\n  return <h1>{user.name}</h1>;\n}",
          },
          {
            type: "p",
            text: "Render calls `fetchUser`, which returns a *new* promise. The component suspends. When the promise resolves, React re-renders — and the re-render calls `fetchUser` again, producing another brand-new pending promise. Suspend, resolve, re-render, repeat: an infinite loading state (and in dev, React warns about an uncached promise). `use()` does not memoize anything for you — it needs to see the *same* promise across renders.",
          },
          {
            type: "p",
            text: "The fix is always some form of caching the promise outside render. The Server Component handshake above is one fix (the promise is created once, on the server). On the pure client, keep a cache keyed by your input:",
          },
          {
            type: "code",
            language: "jsx",
            code: "// A tiny promise cache — module scope, survives re-renders\nconst userCache = new Map();\n\nfunction getUser(userId) {\n  if (!userCache.has(userId)) {\n    userCache.set(userId, fetchUser(userId));\n  }\n  return userCache.get(userId);\n}\n\nfunction Profile({ userId }) {\n  const user = use(getUser(userId)); // same promise every render\n  return <h1>{user.name}</h1>;\n}",
          },
          {
            type: "p",
            text: "That Map is deliberately primitive — no invalidation, no deduping across users, no revalidation. The moment you find yourself extending it, you have rediscovered why data libraries exist.",
          },
        ],
      },
      {
        heading: "Errors: rejected promises meet error boundaries",
        blocks: [
          {
            type: "p",
            text: "When a promise passed to `use()` rejects, the error propagates like a thrown render error: the nearest error boundary catches it. So the full production pattern is a Suspense boundary for the pending state and an error boundary for the failure state, wrapped around the same subtree. If you would rather render a fallback value than an error page, catch on the promise before it reaches `use()` — hand the component a promise that resolves to a default.",
          },
        ],
      },
      {
        heading: "What use() does not replace",
        blocks: [
          {
            type: "list",
            items: [
              "React Query / SWR: caching, revalidation, mutations, optimistic updates — `use()` is a reading primitive, not a data layer. The libraries are themselves adopting `use()` under the hood.",
              "`useEffect` for genuine side effects: subscriptions, analytics, imperative APIs. `use()` reads values; it does not run effects.",
              "Form state: submissions belong to actions and `useActionState` — covered in our React 19 form actions guide.",
              "Event-handler data fetching: `use()` cannot be called there. Fetch in the handler, store the promise in state, read it with `use()` on the next render.",
            ],
          },
          {
            type: "p",
            text: "A reasonable adoption rule for 2026: reach for `use()` when a Server Component can start the fetch and a Client Component needs the value, when you need a conditional context read, or when a framework hands you a promise. Keep your data library for everything with a cache lifetime. The two coexist happily — `use()` is the low-level verb the rest of the ecosystem is being rebuilt on.",
          },
        ],
      },
    ],
  },
  {
    slug: "es2026-array-fromasync-promise-try-regexp-escape",
    title:
      "Array.fromAsync, Promise.try and RegExp.escape: Three ES2026 Features Worth Using Today",
    description:
      "A practical guide to the most useful ES2026 additions — Array.fromAsync for collecting async iterables, Promise.try for unifying sync/async calls, and RegExp.escape for safe dynamic regexes.",
    datePublished: "2026-08-20",
    readingMinutes: 7,
    content: [
      {
        blocks: [
          {
            type: "p",
            text: "Most JavaScript language updates ship one headline feature and a pile of trivia. ES2026 is the opposite: no single blockbuster, but three small utilities — `Array.fromAsync`, `Promise.try` and `RegExp.escape` — that each delete a helper function you have probably written by hand at some point. This post is a practical tour of all three: what they replace, where they shine, and the edge cases worth knowing before you rely on them.",
          },
        ],
      },
      {
        heading: "Array.fromAsync: collect an async iterable without the loop",
        blocks: [
          {
            type: "p",
            text: "`Array.from` has been the workhorse for turning array-likes and iterables into real arrays since ES2015 — but it is strictly synchronous. The moment your data source is an async iterator (paginated APIs, streams, async generators), you fall back to the same ceremony every time: create an empty array, `for await` over the source, push each item.",
          },
          {
            type: "code",
            language: "js",
            code: "// The pattern we have all written a hundred times\nasync function collect(source) {\n  const items = [];\n  for await (const item of source) {\n    items.push(item);\n  }\n  return items;\n}",
          },
          {
            type: "p",
            text: "`Array.fromAsync` is exactly that function, built into the language:",
          },
          {
            type: "code",
            language: "js",
            code: "async function* fetchPages() {\n  let url = \"/api/items?page=1\";\n  while (url) {\n    const res = await fetch(url);\n    const data = await res.json();\n    yield* data.items;\n    url = data.nextPage;\n  }\n}\n\nconst allItems = await Array.fromAsync(fetchPages());",
          },
          {
            type: "p",
            text: "It mirrors `Array.from` closely: it accepts async iterables, plain iterables, and array-likes, and it takes an optional mapping function as the second argument. Two details matter in practice. First, the mapping function may itself be async — each returned promise is awaited before the value lands in the array. Second, items are awaited sequentially, one at a time. That makes `Array.fromAsync` the right tool for ordered consumption of a stream, and the wrong tool for firing off requests in parallel — for parallelism you still want `Promise.all`:",
          },
          {
            type: "code",
            language: "js",
            code: "// Sequential: each fetch waits for the previous one\nconst users = await Array.fromAsync(ids, (id) => fetchUser(id));\n\n// Parallel: all fetches start immediately\nconst usersFast = await Promise.all(ids.map((id) => fetchUser(id)));",
          },
        ],
      },
      {
        heading: "Promise.try: one entry point for sync and async functions",
        blocks: [
          {
            type: "p",
            text: "Suppose you accept a callback that might be synchronous, might be asynchronous, and might throw synchronously. Wrapping it safely has always been awkward. `Promise.resolve(fn())` looks right but is subtly wrong: if `fn` throws synchronously, the exception escapes before `Promise.resolve` ever runs, so your `.catch` never sees it.",
          },
          {
            type: "code",
            language: "js",
            code: "// Buggy: a synchronous throw in fn() is NOT caught\nPromise.resolve(fn()).catch(handleError);\n\n// The old workaround: an immediately-run async wrapper\n(async () => fn())().catch(handleError);",
          },
          {
            type: "p",
            text: "`Promise.try(fn)` closes the gap. It calls `fn` immediately and synchronously; if `fn` returns a value you get a fulfilled promise, if it returns a promise you get that promise's outcome, and if it throws you get a rejected promise. Every failure mode flows into one channel:",
          },
          {
            type: "code",
            language: "js",
            code: "function runStep(step) {\n  return Promise.try(step)\n    .then((result) => log(\"ok\", result))\n    .catch((err) => log(\"failed\", err));\n}\n\nrunStep(() => JSON.parse(rawInput));   // sync, may throw\nrunStep(() => fetch(\"/api/health\"));  // async\nrunStep(() => 42);                      // plain value",
          },
          {
            type: "p",
            text: "The immediate-execution detail is the point: unlike wrapping in `setTimeout` or an `async` IIFE that defers to the microtask queue, `Promise.try` runs the synchronous part of `fn` right away, preserving ordering guarantees while still normalising the result. It also passes extra arguments through — `Promise.try(fn, a, b)` calls `fn(a, b)` — which avoids allocating a closure in hot paths. If you maintain plugin systems, middleware runners, or anything that executes user-supplied callbacks, this is the cleanest contract available.",
          },
        ],
      },
      {
        heading: "RegExp.escape: the utility everyone hand-rolled, finally standard",
        blocks: [
          {
            type: "p",
            text: "Building a regular expression from user input has been a known footgun forever: any character like `.`, `+`, `(` or `?` in the input changes the pattern's meaning, and in the worst case opens the door to pathological backtracking. Every codebase grew its own `escapeRegExp` helper — famously recommended by MDN itself — with subtly different character sets.",
          },
          {
            type: "code",
            language: "js",
            code: "// Before: the hand-rolled helper in every utils file\nfunction escapeRegExp(str) {\n  return str.replace(/[.*+?^$()|[\\]\\\\{}]/g, \"\\\\$&\");\n}\n\n// After: built in\nconst query = \"price (USD)?\";\nconst re = new RegExp(RegExp.escape(query), \"i\");\n\"What is the price (USD)?\".search(re); // matches literally",
          },
          {
            type: "p",
            text: "`RegExp.escape` returns a string in which every syntax character is escaped so the input matches literally. The standard version is more thorough than most homegrown helpers — it also escapes characters that only matter in edge positions, so the result is safe to concatenate into any part of a pattern. Typical uses: highlight-search-term features, converting user glob input, building dynamic word filters. One niche caveat: it escapes aggressively enough that the output is meant for pattern construction, not for display.",
          },
          {
            type: "p",
            text: "One habit worth keeping even with `RegExp.escape`: if you are matching a plain substring with no flags or boundaries, `String.prototype.includes` is still simpler and faster. Reach for the regex only when you need case-insensitivity, boundaries, or alternation.",
          },
        ],
      },
      {
        heading: "Support and adoption strategy",
        blocks: [
          {
            type: "p",
            text: "Where these stand as of August 2026:",
          },
          {
            type: "list",
            items: [
              "`Array.fromAsync` has the widest support of the three — all evergreen browsers and Node.js 22+.",
              "`Promise.try` and `RegExp.escape` are newer: current evergreen browsers and recent Node releases (Node 24 line) ship both. Check your minimum supported runtime before dropping the fallback.",
              "All three are trivially polyfillable — core-js covers them, and each can also be inlined as a five-line fallback if you avoid polyfill dependencies.",
            ],
          },
          {
            type: "p",
            text: "Adoption advice: these are drop-in replacements for helpers you likely already have, so the migration is mechanical — swap the implementation inside your existing `collect`, `tryFn` and `escapeRegExp` utilities first, keep the call sites, and delete the wrappers once your runtime floor allows it. If you enjoyed this kind of incremental-language-win tour, the same philosophy applies to my earlier posts on `iterator helpers` and the new `Set` methods — ES2026 continues exactly that trend: less boilerplate, fewer utils files, no new mental model required.",
          },
        ],
      },
    ],
  },
  {
    slug: "json-modules-import-attributes",
    title: "JSON Modules and Import Attributes: Import JSON Without fetch or a Bundler",
    description: "JSON modules are Baseline: import JSON directly with the ES2025 with { type: 'json' } syntax in every modern browser, Node 22+ and Deno — and when fetch still wins.",
    datePublished: "2026-08-22",
    readingMinutes: 7,
    content: [
      {
        blocks: [
          {
            type: "p",
            text: "For fifteen years, reading a JSON file from JavaScript meant one of two workarounds: a **fetch() call** with its async ceremony, or a bundler quietly doing magic at build time. As of this year the platform finally does it natively: **JSON module scripts are Baseline**, supported in current Chrome, Edge, Firefox and Safari, plus Node.js 22+ and Deno — no configuration, no plugin.",
          },
          {
            type: "p",
            text: "The syntax is one line, and the mechanism behind it — **import attributes**, standardised in ES2025 — is worth understanding because it is also the foundation for CSS module scripts and whatever the platform teaches modules to load next.",
          },
          {
            type: "code",
            language: "js",
            code: "import config from './config.json' with { type: 'json' };\n\nconsole.log(config.apiBaseUrl);",
          },
        ],
      },
      {
        heading: "Why the Extra with { type: 'json' } Is Mandatory",
        blocks: [
          {
            type: "p",
            text: "Your first instinct might be to ask why the import statement alone is not enough — the file ends in .json, after all. The answer is security. A plain import executes its target as a script. If your server were ever tricked into serving that path with a JavaScript MIME type — or an attacker controlled the file — a plain import would run it. The attribute makes your intent part of the syntax: the runtime fetches the file as JSON and fails loudly if what arrives is not application/json. Nothing executes on a mismatch.",
          },
          {
            type: "p",
            text: "That is also why this is an attribute rather than a filename convention: the check happens in the module loader, before evaluation, not after.",
          },
        ],
      },
      {
        heading: "The Rules JSON Modules Play By",
        blocks: [
          {
            type: "list",
            items: [
              "**Default export only.** The parsed JSON arrives as the default export. Named imports like `import { version } from ...` do not work — destructure after importing instead.",
              "**Parsed once, shared everywhere.** Like any ES module, a JSON module is fetched and parsed a single time and cached. Every importer shares one object, so treat it as read-only — a mutation in one corner of the app is visible everywhere.",
              "**Static and dynamic both work.** The attribute syntax fits dynamic import() too, which is where it becomes genuinely useful for lazy-loading data.",
              "**assert is dead.** If you saw `import ... assert { type: 'json' }` in older articles, that was the deprecated experimental syntax. Use `with`.",
            ],
          },
          {
            type: "code",
            language: "js",
            code: "const module = await import('./locales/ta.json', {\n  with: { type: 'json' }\n});\n\nconsole.log(module.default.greeting);",
          },
        ],
      },
      {
        heading: "Three Places JSON Modules Beat fetch()",
        blocks: [
          {
            type: "p",
            text: "This is not just aesthetics. The module system gives you things fetch() never did:",
          },
          {
            type: "list",
            items: [
              "**Config and locale files.** A locale bundle pulled in with dynamic import() is cached, deduplicated and versioned along with your code — no cache-busting query strings, no stale translations.",
              "**No async plumbing at startup.** A static JSON import is resolved before your module body runs. Your app config is simply there — no top-level await, no loading state for something that was never really dynamic.",
              "**Bundler-free tooling.** Small scripts, internal dashboards and Node CLIs can read package.json or fixture data without fs.readFile boilerplate and a JSON.parse call.",
            ],
          },
          {
            type: "code",
            language: "js",
            code: "import pkg from './package.json' with { type: 'json' };\n\nconsole.log('Running ' + pkg.name + ' v' + pkg.version);",
          },
        ],
      },
      {
        heading: "Where fetch() Is Still the Right Call",
        blocks: [
          {
            type: "list",
            items: [
              "The data is truly dynamic — API responses, user content, anything that changes between requests.",
              "You need request control — headers, credentials, retries, an AbortSignal.",
              "The payload is huge and optional. A module import is all-or-nothing at load time, while fetch() can stream and can be cancelled.",
            ],
          },
          {
            type: "p",
            text: "The mental model that sticks: **import is for data that ships with your app; fetch is for data that lives outside it.**",
          },
        ],
      },
      {
        heading: "Support and Safe Adoption",
        blocks: [
          {
            type: "p",
            text: "JSON module scripts reached Baseline Newly available this year: current Chrome, Edge, Firefox and Safari support them, as do Node.js 22 and later and Deno. For anything older, recent versions of the major bundlers — Vite, webpack, esbuild, Rollup — parse the with syntax and simply inline the JSON at build time, so the same source degrades gracefully.",
          },
          {
            type: "p",
            text: "TypeScript understands import attributes in recent versions as well, with module set to a modern target, so the syntax type-checks without ceremony.",
          },
          {
            type: "p",
            text: "Baseline features are the good kind of boring: one less workaround to teach, one less dependency to justify. The next time you reach for fetch() to read a static file that ships with your app, remember the platform now has a one-liner for it.",
          },
        ],
      },
    ],
  },
  {
    slug: 'array-fromasync-complete-guide',
    title: 'Array.fromAsync: The Complete Guide to Collecting Async Iterables',
    description:
      'A practical Array.fromAsync guide: how it works, how it differs from Promise.all and for await, mapping with async functions, pagination, and the gotchas.',
    datePublished: '2026-09-08',
    readingMinutes: 8,
    content: [
      {
        blocks: [
          {
            type: 'p',
            text:
              'For years, turning an async iterable into a plain array meant writing the same four lines: make an empty array, loop with **for await**, push each value, return the array. `Array.fromAsync()` collapses that ritual into a one-liner. It reached Baseline availability across all major engines and landed in the ES2026 spec, so you can now use it in production without a polyfill in evergreen browsers and current Node.js runtimes.',
          },
          {
            type: 'p',
            text:
              'I touched on it briefly in my [ES2026 roundup](/blog/es2026-array-fromasync-promise-try-regexp-escape), but Array.fromAsync deserves a full guide: it has more surface area than it first appears, and a couple of behaviors that regularly surprise people. This is everything I know about it after using it in real code.',
          },
        ],
      },
      {
        heading: 'The Basics: What Array.fromAsync Does',
        blocks: [
          {
            type: 'p',
            text:
              'Array.fromAsync is the asynchronous sibling of `Array.from`. It accepts an async iterable (or a sync iterable, or an array-like) and returns a **promise of an array**. Every value the source yields is awaited before it lands in the result.',
          },
          {
            type: 'code',
            language: 'javascript',
            code:
              'async function* generateNumbers() {\n  yield 1;\n  yield 2;\n  yield 3;\n}\n\nconst numbers = await Array.fromAsync(generateNumbers());\nconsole.log(numbers); // [1, 2, 3]',
          },
          {
            type: 'p',
            text:
              'The old way needed a manual accumulator. Same result, more ceremony, one more variable name to invent:',
          },
          {
            type: 'code',
            language: 'javascript',
            code:
              'const numbers = [];\nfor await (const n of generateNumbers()) {\n  numbers.push(n);\n}',
          },
        ],
      },
      {
        heading: 'Array.fromAsync vs Promise.all: Not the Same Thing',
        blocks: [
          {
            type: 'p',
            text:
              'The most common confusion. Both can turn a collection of promises into an array of values, but they schedule work very differently:',
          },
          {
            type: 'list',
            items: [
              '**Promise.all runs concurrently.** It takes promises that already exist — meaning the work has already started — and waits for all of them together.',
              '**Array.fromAsync awaits sequentially.** It pulls one value at a time from the iterable and awaits each before asking for the next. Later work does not begin until earlier work finishes.',
            ],
          },
          {
            type: 'code',
            language: 'javascript',
            code:
              'const tasks = [fetchUser(1), fetchUser(2), fetchUser(3)];\n\n// Concurrent: total time is roughly the slowest single fetch\nconst a = await Promise.all(tasks);\n\n// Sequential awaiting of an async source, one item at a time\nconst b = await Array.fromAsync(userStream());',
          },
          {
            type: 'p',
            text:
              'Neither is better; they answer different questions. Reach for `Promise.all` when you hold an array of independent promises and want maximum concurrency. Reach for `Array.fromAsync` when the source itself is asynchronous — a stream, a paginated API, an async generator — and produces values over time at its own pace. Passing an array of promises to Array.fromAsync works, but it awaits them one by one in order, which is usually not what you want for independent requests.',
          },
        ],
      },
      {
        heading: 'The mapFn Argument Accepts Async Functions',
        blocks: [
          {
            type: 'p',
            text:
              'Like Array.from, the second argument is a mapping function receiving the value and its index — but here the mapping function may itself be async, and its result is awaited before moving on:',
          },
          {
            type: 'code',
            language: 'javascript',
            code:
              'const ids = [101, 102, 103];\n\nconst users = await Array.fromAsync(ids, async (id) => {\n  const res = await fetch(\'/api/users/\' + id);\n  return res.json();\n});',
          },
          {
            type: 'p',
            text:
              'Note what this implies: the three fetches above run **sequentially**, not in parallel. That is sometimes exactly what you want — polite crawling, rate-limited APIs, order-dependent writes — and sometimes a performance bug. If you want the parallel version, map to promises first and use Promise.all.',
          },
        ],
      },
      {
        heading: 'The Killer Use Case: Draining Paginated APIs',
        blocks: [
          {
            type: 'p',
            text:
              'Where Array.fromAsync genuinely shines is paired with an async generator that hides pagination. The generator encapsulates the cursor logic; fromAsync flattens the whole thing into an array:',
          },
          {
            type: 'code',
            language: 'javascript',
            code:
              'async function* allIssues(repo) {\n  let page = 1;\n  while (true) {\n    const res = await fetch(repo + \'/issues?page=\' + page);\n    const items = await res.json();\n    if (items.length === 0) return;\n    yield* items;\n    page += 1;\n  }\n}\n\nconst issues = await Array.fromAsync(allIssues(apiUrl));',
          },
          {
            type: 'p',
            text:
              'The same pattern drains any async source: rows from a database cursor, entries from a ReadableStream, chunks from a file reader, messages from a queue until it closes. If it implements the async iteration protocol, fromAsync can collect it.',
          },
        ],
      },
      {
        heading: 'Gotchas Worth Knowing',
        blocks: [
          {
            type: 'list',
            items: [
              '**It buffers everything.** By definition you get the whole array at the end. For infinite or huge streams, keep the for await loop (or process in batches) — fromAsync on an endless generator simply never resolves.',
              '**First rejection wins.** If the iterable throws or a value rejects mid-way, the returned promise rejects and values collected so far are discarded. There is no partial result, so wrap it in try/catch when sources are flaky.',
              '**Sync iterables of promises are awaited too.** Handy: an ordinary array mixing plain values and promises comes out fully resolved.',
              '**It works on array-likes.** Anything with a length and indexed properties is accepted, mirroring Array.from — useful for legacy DOM-ish objects in async pipelines.',
            ],
          },
        ],
      },
      {
        heading: 'When to Use What: A Cheat Sheet',
        blocks: [
          {
            type: 'list',
            items: [
              'Async generator or stream, want an array: **Array.fromAsync(source)**.',
              'Array of independent promises, want speed: **Promise.all(promises)**.',
              'Async source, but transform each item first: **Array.fromAsync(source, asyncMapFn)** — remembering it is sequential.',
              'Infinite or memory-heavy source: plain **for await**, process as you go.',
              'Need early exit on a condition: **for await** with break — fromAsync always drains to the end.',
            ],
          },
          {
            type: 'p',
            text:
              'Array.fromAsync is one of those small additions — like the [iterator helpers](/blog/javascript-iterator-helpers) and the [new Set methods](/blog/javascript-set-methods-union-intersection-difference) — that removes a private helper function from every codebase you touch. The four-line accumulator loop served us well. It will not be missed.',
          },
        ],
      },
    ],
  },
  {
    slug: "import-defer-lazy-module-evaluation",
    title:
      "import defer: Lazy Module Evaluation in JavaScript and TypeScript 5.9",
    description:
      "How the TC39 import defer proposal delays module evaluation until first use — the semantics, what TypeScript 5.9 does with it, runtime support in Deno and Bun, and where it actually helps startup time.",
    datePublished: "2026-09-09",
    readingMinutes: 8,
    content: [
      {
        blocks: [
          {
            type: "p",
            text: "Every static import in your entry file runs code. Not just loads it — runs it. Import a heavy charting module on line 3 and its top-level initialization executes before your app renders anything, whether or not the user ever opens a chart. The classic fix is dynamic `import()`, but that turns clean synchronous code into async plumbing and pushes awaits into places that never wanted them.",
          },
          {
            type: "p",
            text: "`import defer` is TC39's answer: keep the static import syntax, keep synchronous access, but postpone the expensive part — evaluation — until the moment the module is first used. TypeScript 5.9 ships the syntax, Deno and Bun run it natively today, and Chrome has it behind a flag. Here is how it works and when to reach for it.",
          },
        ],
      },
      {
        heading: "The problem: eager evaluation at startup",
        blocks: [
          {
            type: "p",
            text: "When a module graph loads, JavaScript evaluates every module in it, depth-first, before your entry file's first statement runs. Evaluation means executing all top-level code: building lookup tables, instantiating classes, running side effects. For big dependency trees this is a real, measurable chunk of startup time — and much of it is spent initializing modules for features the user may never touch in this session.",
          },
          {
            type: "code",
            language: "js",
            code: "// analytics.js\nconsole.log(\"analytics init\"); // runs at startup, always\nexport function track(event) { /* ... */ }\n\n// main.js\nimport { track } from \"./analytics.js\";\n// \"analytics init\" has already printed before this line",
          },
          {
            type: "p",
            text: "Dynamic `import()` avoids this, but it is async by design. Sometimes that is exactly right — code-splitting a route, for instance. But for a synchronous utility that is only needed on some code paths, wrapping every call site in `await` is a heavy price for lazy loading.",
          },
        ],
      },
      {
        heading: "What import defer does",
        blocks: [
          {
            type: "p",
            text: "The syntax accepts only a namespace import, and the semantics are precise: the module and its dependencies are still **loaded and parsed** eagerly, but **evaluation** is skipped. The first time you read a property off the deferred namespace, the module (and any of its not-yet-evaluated dependencies) evaluates synchronously, right then.",
          },
          {
            type: "code",
            language: "js",
            code: "import defer * as analytics from \"./analytics.js\";\n\n// nothing has evaluated yet - no \"analytics init\" log\n\nbutton.addEventListener(\"click\", () => {\n  // first property access triggers evaluation, synchronously\n  analytics.track(\"clicked\");\n});",
          },
          {
            type: "list",
            items: [
              "Only `import defer * as ns` is allowed. Named imports like `import defer { track }` are a syntax error — a named binding would have to be readable immediately, which defeats deferral.",
              "Loading is still eager, so errors like a missing file surface at startup, not at first use. Only the execution cost moves.",
              "Evaluation triggers on first property access — including `Object.keys(ns)` or spreading — not on merely holding the namespace object.",
              "Modules that use top-level await cannot be deferred synchronously, so any async subtree is evaluated eagerly; only the synchronous parts wait.",
            ],
          },
        ],
      },
      {
        heading: "TypeScript 5.9: syntax in, transform out",
        blocks: [
          {
            type: "p",
            text: "TypeScript 5.9 added support for `import defer`, with an important caveat: the compiler type-checks it but never downlevels it. There is no emitted helper that fakes deferral — the syntax passes through untouched, so it only works when your runtime or bundler actually implements the semantics. That means module targets of esnext or preserve, and a toolchain that understands the syntax end to end.",
          },
          {
            type: "code",
            language: "ts",
            code: "// tsconfig.json (relevant bits)\n{\n  \"compilerOptions\": {\n    \"module\": \"preserve\",\n    \"target\": \"esnext\"\n  }\n}\n\n// feature.ts\nimport defer * as heavy from \"./heavy-parser.js\";\n\nexport function parseIfNeeded(input: string) {\n  if (!input.startsWith(\"@\")) return null;\n  return heavy.parse(input); // evaluated here, first time only\n}",
          },
          {
            type: "p",
            text: "This mirrors how TypeScript handled other late-stage proposals like `using` declarations: the type system arrives first, the runtime story is delegated to the platforms.",
          },
        ],
      },
      {
        heading: "Where you can run it today",
        blocks: [
          {
            type: "list",
            items: [
              "Deno and Bun ship `import defer` natively — you can use it in server code right now.",
              "Chrome implements it behind a flag; no browser has it on by default yet.",
              "Babel has a transform plugin, and bundler support is arriving unevenly — check your bundler's release notes before adopting it in app code.",
              "The proposal itself (proposal-defer-import-eval) sits at the final stages of TC39 with its design effectively complete, so the semantics above are stable enough to learn.",
            ],
          },
        ],
      },
      {
        heading: "When to use it (and when not to)",
        blocks: [
          {
            type: "p",
            text: "`import defer` shines for synchronous, occasionally-used dependencies with expensive initialization: parsers, formatters, validation engines, SDK clients, anything that builds big tables at module scope. CLI tools and servers see the clearest wins, since startup latency is pure overhead there and the runtimes already support the syntax.",
          },
          {
            type: "p",
            text: "It is the wrong tool when you want to avoid downloading code — deferral skips evaluation, not fetching, so route-level code splitting still belongs to dynamic `import()`. Be careful with modules whose side effects are the point (polyfills, global registrations): deferring those changes program behavior, not just timing. And if a deferred module throws during evaluation, that error now surfaces at first property access, deep inside your app, instead of at startup — worth a deliberate try/catch at the access boundary.",
          },
          {
            type: "p",
            text: "If lazy evaluation is becoming a theme in your codebase, this pairs nicely with the resource-management patterns from the `using` keyword and the streaming patterns in `Array.fromAsync` — different corners of the same idea: pay for work exactly when, and only when, it is needed.",
          },
        ],
      },
    ],
  },
  {
    slug: "hire-an-ai-engineer-mcp-specialist-and-ai-trainer",
    title:
      "Work With Me: AI Engineering, MCP Architecture, AI Enablement and Training",
    description:
      "I build MCP architectures, ship agentic AI in production, and train teams to actually use it. Here is exactly what I do, how engagements run, and how to hire me or book training.",
    datePublished: "2026-09-10",
    readingMinutes: 8,
    content: [
      {
        blocks: [
          {
            type: "p",
            text: "Most companies I talk to are not short on AI ambition. They are short on the layer between the model and their own systems. They have licences for Claude or Copilot, a few teams running experiments, a proof of concept that impressed everyone in a demo — and almost nothing that a support agent, an ops lead or a product manager uses on a Tuesday afternoon to get real work done.",
          },
          {
            type: "p",
            text: "That gap is what I work on. I am **Vilva Athiban P B**, a Staff AI Engineer at Omio. I single-handedly built the MCP-first backend of Omio.ai, I ship agentic AI in production, and I have taught more than **20,000 developers** across **50+ talks in 7 countries**. This post is the honest version of what I do, who it is for, and how to start — whether you want to *hire* me for an engagement or get your team *trained*.",
          },
        ],
      },
      {
        heading: "The four things I actually get hired for",
        blocks: [
          {
            type: "p",
            text: "Different companies use different words — AI engineer, MCP specialist, AI enablement lead, corporate AI trainer — but the work falls into four buckets.",
          },
          {
            type: "list",
            items: [
              "**MCP architecture.** Not one server and a handshake — a swarm of in-house MCPs, plugins and skills that plug AI into your internal tools, with auth, role-based access and audit logging built in from day one. Delivered in [one month](/services/mcp-architecture), fixed-scope and fixed-price after a discovery call.",
              "**AI engineering and delivery efficiency.** Embedding AI across the software delivery lifecycle so teams ship faster without raising rework — measured against your DORA and developer-experience metrics, not vibes. Details on [that engagement here](/services/ai-engineering-efficiency).",
              "**EU AI Act technical controls.** The engineering half of compliance: logging and traceability, human oversight, transparency and content labelling, evals, and Annex IV documentation tooling — built into your systems, run under your legal team's direction. The [deadline is 2 August 2026](/services/eu-ai-act).",
              "**Training and enablement.** Workshops and hands-on programmes that leave your engineers able to build MCPs, agents and AI-assisted workflows themselves, instead of depending on a vendor forever.",
            ],
          },
        ],
      },
      {
        heading: "Why MCP is the piece most teams are missing",
        blocks: [
          {
            type: "p",
            text: "The Model Context Protocol is a standard way for an AI client — Claude, an IDE, an internal agent — to discover and call tools, read resources and follow prompts exposed by a server you control. In plain terms: it is how you stop pasting context into a chat box and start letting the model talk to your logging stack, your CRM, your warehouse, your ticketing system.",
          },
          {
            type: "p",
            text: "The reason it matters commercially is not elegance, it is **queue removal**. Consider the single most common example I show in discovery calls: a customer service agent has a broken booking. Today they raise a ticket, an engineer eventually greps the logs, and the customer waits. With an MCP wired to your observability tools and scoped to what support is allowed to see, the agent asks the AI and gets the exact failed step and likely root cause in seconds. Now multiply that across ops, product, sales and data.",
          },
          {
            type: "p",
            text: "Prototyping one MCP server is genuinely easy — a weekend, if you are comfortable in TypeScript. I have written the [practical build guide](/blog/building-mcps-typescript-mcp-server-guide) and the [architecture explainer](/blog/mcp-architecture-explained) for exactly that reason. What is hard, and what companies actually pay for, is the governed multi-team version: dozens of servers, non-technical users, live production data, and an audit trail that survives a security review.",
          },
        ],
      },
      {
        heading: "How I work",
        blocks: [
          {
            type: "p",
            text: "A few things are consistent across every engagement, and they are worth stating up front because they filter out bad fits early.",
          },
          {
            type: "list",
            items: [
              "**Fixed scope, fixed price, fixed date.** After a short discovery call you get a number and a deliverables list. No open-ended day-rate drift.",
              "**Your codebase, your infrastructure.** I build inside your systems with your stack and your review process. There is no black box to renew a licence for.",
              "**Handover is a deliverable, not an afterthought.** Every engagement ends with your team able to extend the pattern without me. Documented, demoed, and usually taught in a workshop as part of the work.",
              "**Non-technical teams are first-class users.** The biggest efficiency gains I have measured are rarely in engineering. They are in support, ops and product finally self-serving instead of queuing behind the tech team.",
              "**Security is designed in, not bolted on.** Authentication and authorization, role-based access, audit logging, data isolation, schema validation, failure recovery, plus evals and monitoring so you can trust what agents do on live data.",
            ],
          },
        ],
      },
      {
        heading: "If you want training rather than a build",
        blocks: [
          {
            type: "p",
            text: "Plenty of teams do not need me to build anything — they need their own engineers to stop guessing. Training engagements run as focused, hands-on sessions rather than slide decks, and the most requested ones right now are:",
          },
          {
            type: "list",
            items: [
              "**Building MCP servers in TypeScript** — tools, resources, prompts, transports, auth, testing, and the failure modes nobody warns you about.",
              "**Agentic AI patterns in production** — orchestration, tool design, evals, guardrails, cost control and observability.",
              "**AI in the delivery lifecycle** — how to get real velocity from AI-assisted development without shipping rework.",
              "**AI for non-technical teams** — enabling support, ops and product to use internal AI tooling safely and confidently.",
            ],
          },
          {
            type: "p",
            text: "Formats range from a half-day team session to a multi-week programme, remote or on-site. Past [talks](/talks) and [workshops](/workshop) give a sense of how I teach: practical, code-first, and aimed at people who have to ship on Monday.",
          },
        ],
      },
      {
        heading: "Who this is a good fit for",
        blocks: [
          {
            type: "list",
            items: [
              "Companies with real internal systems — logs, APIs, databases, CRMs, warehouses — and AI that cannot currently reach any of them.",
              "Engineering organisations where AI adoption stalled after the pilot, and leadership wants measurable delivery improvement rather than another tool.",
              "Teams facing the EU AI Act deadline who have the legal analysis but not the technical controls.",
              "Companies that want capability transferred to their own engineers, not a permanent dependency.",
            ],
          },
          {
            type: "p",
            text: "It is a poor fit if you want a chatbot on a marketing site, an unbounded staff-augmentation contract, or someone to sign off on compliance claims — I build the technical controls, your legal and compliance team owns the position.",
          },
        ],
      },
      {
        heading: "How to start",
        blocks: [
          {
            type: "p",
            text: "One [30-minute call](https://cal.com/vilva-athiban/30min) is enough to tell whether there is a project here. Bring the systems you wish your AI could reach and the team that is currently queuing for answers; you will leave with a scoped recommendation either way, and I will say so plainly if the answer is that you do not need me yet.",
          },
          {
            type: "p",
            text: "You can also browse the [full list of services](/services), read the [technical writing](/blog) to see how I think, or reach me directly if you would rather start with an email than a calendar link. For training enquiries, mention team size, current experience level and whether you want remote or on-site — that is usually enough for me to come back with a concrete format and price.",
          },
        ],
      },
    ],
  },
  {
    "slug": "import-json-in-nodejs",
    "title": "Importing JSON in Node.js: require, Import Attributes, and TypeScript",
    "description": "How to import JSON in Node.js in 2026 - require vs import attributes vs fs.readFile, why `with { type: 'json' }` is mandatory, and how to make TypeScript agree with you.",
    "datePublished": "2026-09-11",
    "readingMinutes": 8,
    "content": [
      {
        "blocks": [
          {
            "type": "p",
            "text": "Importing a JSON file used to be the single most boring line in a Node codebase. You wrote `const config = require('./config.json')` and got on with your life. Then ESM arrived, that line stopped working, and a task with no conceptual content at all became something you have to look up."
          },
          {
            "type": "p",
            "text": "The good news is that it has settled. As of Node 22 and later, there is a proper, stable, standards-based way to import JSON in ES modules, and it is a one-liner. The bad news is that the one-liner has a mandatory piece of syntax nobody remembers, TypeScript needs convincing separately, and there is a real trade-off nobody mentions about whether you should be importing JSON at all."
          }
        ]
      },
      {
        "heading": "The short answer",
        "blocks": [
          {
            "type": "p",
            "text": "In an ES module, on Node 22 or newer:"
          },
          {
            "type": "code",
            "language": "js",
            "code": "import config from './config.json' with { type: 'json' }\n\nconsole.log(config.name)"
          },
          {
            "type": "p",
            "text": "That is it. The `with { type: 'json' }` part is called an import attribute, it is not optional, and leaving it off produces an error rather than a warning. Import attributes reached TC39 stage 4 and were marked stable in Node - they are no longer behind an experimental flag."
          },
          {
            "type": "p",
            "text": "One detail that surprises people: a JSON module only ever exposes a default export. There are no named exports, even though the file is full of top-level keys."
          },
          {
            "type": "code",
            "language": "js",
            "code": "// works\nimport pkg from './package.json' with { type: 'json' }\nconsole.log(pkg.version)\n\n// does NOT work - SyntaxError\n// import { version } from './package.json' with { type: 'json' }"
          }
        ]
      },
      {
        "heading": "Why the attribute is mandatory",
        "blocks": [
          {
            "type": "p",
            "text": "This looks like bureaucracy until you know what it is defending against. Without the attribute, the runtime would have to decide how to interpret a module based on its file extension or, worse, on the content type a server sent back. That is a security problem: a server could serve something that looks like JSON on one request and JavaScript on the next, and the importing code would have executed it."
          },
          {
            "type": "p",
            "text": "By making the expected type part of the import statement itself, the check moves to the consumer. You declare what you are expecting; if the module is not that, the import fails rather than silently executing. The same mechanism is what powers CSS module imports in browsers."
          },
          {
            "type": "p",
            "text": "This is also why the syntax changed once during standardisation - you may still find older articles and Stack Overflow answers using `assert { type: 'json' }` instead of `with`. The `assert` keyword was the earlier proposal spelling and is deprecated. Use `with`."
          }
        ]
      },
      {
        "heading": "Dynamic import, and the case for it",
        "blocks": [
          {
            "type": "p",
            "text": "The dynamic form takes the attributes in an options object, and note the doubled `with` - one for the option name, one for the attribute bag:"
          },
          {
            "type": "code",
            "language": "js",
            "code": "const data = await import('./data.json', { with: { type: 'json' } })\nconsole.log(data.default.items.length)"
          },
          {
            "type": "p",
            "text": "The extra `.default` catches everyone at least once. A dynamic import resolves to the module namespace object, not to the default export, so the payload is one level deeper than with a static import."
          },
          {
            "type": "p",
            "text": "Dynamic import is the right tool when the path is computed at runtime - loading a locale file, a theme, a plugin manifest. If the path is a literal, prefer the static form: it is analysable by bundlers and it fails at load time rather than halfway through a request."
          }
        ]
      },
      {
        "heading": "CommonJS is still fine",
        "blocks": [
          {
            "type": "p",
            "text": "If your file is CommonJS, nothing has changed and nothing needs to. `require` of a `.json` file has worked since forever, returns the parsed object directly, and caches it."
          },
          {
            "type": "code",
            "language": "js",
            "code": "const config = require('./config.json')"
          },
          {
            "type": "p",
            "text": "There is no reason to migrate a working CommonJS file to ESM purely to modernise a JSON import. The upgrade pressure should come from somewhere else - top-level await, or a dependency that ships ESM only."
          }
        ]
      },
      {
        "heading": "The TypeScript half of the problem",
        "blocks": [
          {
            "type": "p",
            "text": "A large share of searches for `import type json` are really people whose runtime is happy and whose compiler is not. TypeScript has its own gate: the `resolveJsonModule` compiler option. With it off, TypeScript does not consider a `.json` file to be a module at all and will tell you it cannot find one."
          },
          {
            "type": "code",
            "language": "json",
            "code": "{\n  \"compilerOptions\": {\n    \"resolveJsonModule\": true,\n    \"module\": \"nodenext\",\n    \"moduleResolution\": \"nodenext\"\n  }\n}"
          },
          {
            "type": "p",
            "text": "With `resolveJsonModule` enabled, TypeScript reads the JSON file at compile time and infers a structural type from its literal contents. That is genuinely useful - you get autocompletion on the keys for free - but it has a sharp edge worth knowing about."
          },
          {
            "type": "p",
            "text": "The inferred type describes the file as it exists on your machine right now. If the JSON is configuration that varies between environments, or a fixture that someone will edit, your types are quietly asserting facts about data you do not control. An optional field that happens to be present in the committed file will be typed as required."
          },
          {
            "type": "p",
            "text": "Where that matters, do not import the JSON as a typed module. Read it, parse it, and validate it against a schema at the boundary - the resulting type is one you actually wrote down and can defend."
          }
        ]
      },
      {
        "heading": "When not to import JSON at all",
        "blocks": [
          {
            "type": "p",
            "text": "This is the part most guides skip. `import` is not always the right way to get JSON into your program, and the difference is not stylistic."
          },
          {
            "type": "list",
            "items": [
              "**An imported JSON module is frozen at load time.** It is parsed once and cached for the life of the process. If the file changes on disk, your program will not notice. For anything you expect to be edited while running, use `fs.readFile` and parse it yourself.",
              "**It is loaded eagerly and kept in memory.** A large fixture imported at the top of a module is parsed on startup whether or not any request needs it. For big files, lazy-load them.",
              "**The path is resolved like a module, not like a file.** It is relative to the importing file, not to the process working directory - which is usually what you want, but it means you cannot point it at a user-supplied path.",
              "**Secrets do not belong in it.** An imported config file is bundled and shipped by most build tools. Environment variables exist for a reason."
            ]
          },
          {
            "type": "p",
            "text": "The honest rule: import JSON when it is static data that ships with your code, and read it from the filesystem when it is state that lives independently of your code. Most bugs in this area come from treating the second case as the first."
          }
        ]
      },
      {
        "heading": "Reading it the boring way",
        "blocks": [
          {
            "type": "p",
            "text": "For completeness, the version that has no caveats at all and works on every Node version anyone still runs:"
          },
          {
            "type": "code",
            "language": "js",
            "code": "import { readFile } from 'node:fs/promises'\n\nconst raw = await readFile(new URL('./config.json', import.meta.url), 'utf8')\nconst config = JSON.parse(raw)"
          },
          {
            "type": "p",
            "text": "Using `new URL` with `import.meta.url` keeps the path relative to the module rather than to the working directory, which is the ESM equivalent of the old dirname trick. It is three lines instead of one, and in exchange you get fresh data on every read and a parse error you can catch."
          }
        ]
      },
      {
        "heading": "Picking one",
        "blocks": [
          {
            "type": "p",
            "text": "Static import with `with { type: 'json' }` for package version strings, locale bundles, static lookup tables - anything that is genuinely part of the build. `fs.readFile` plus a schema check for configuration, user data, or anything that can change under you. `require` if you are in CommonJS and it already works."
          },
          {
            "type": "p",
            "text": "The syntax was the annoying part and it is now settled. The interesting question was always the one underneath it: is this file code, or is it data? Answer that first and the right mechanism follows."
          }
        ]
      }
    ]
  },
  {
    slug: "tc39-type-annotations-types-as-comments-status",
    title: "TC39 Type Annotations: What 'Types as Comments' Actually Proposes, and Where It Stands",
    description:
      "The proposal to put type syntax in JavaScript is still Stage 1 — while Node quietly shipped type stripping anyway. What is in scope, what is not, and what to do today.",
    datePublished: "2026-09-12",
    readingMinutes: 9,
    content: [
      {
        blocks: [
          {
            type: "p",
            text: "Every few months a post goes around claiming that JavaScript is about to get types. It is usually wrong in an interesting way: the claim is not that TypeScript is being standardised, and the proposal it points at has moved considerably less than the surrounding ecosystem has.",
          },
          {
            type: "p",
            text: "The **Type Annotations** proposal — often called *types as comments* — has been at **Stage 1** since 2022. Meanwhile Node.js went ahead and shipped the practical half of the idea anyway. That gap between the standards track and the runtime reality is the genuinely useful thing to understand here, because it changes how you should write TypeScript today.",
          },
        ],
      },
      {
        heading: "What the proposal actually says",
        blocks: [
          {
            type: "p",
            text: "The core idea is deliberately small. JavaScript engines would learn to *parse* type annotation syntax and then completely ignore it. Not check it, not evaluate it, not expose it at runtime — treat it exactly like a comment.",
          },
          {
            type: "code",
            language: "ts",
            code: "// Under the proposal, this is valid JavaScript.\n// The engine parses the annotations and discards them.\n\nlet x: string;\n\nfunction equals(a: number, b: number): boolean {\n  return a === b;\n}\n\ninterface Person {\n  name: string;\n  age: number;\n}\n\ntype CoolBool = boolean;",
          },
          {
            type: "p",
            text: "Nothing in there has runtime semantics. Assigning a number to x would not throw. The interface body is skipped entirely. The goal is stated plainly in the proposal: let developers run programs written in TypeScript, Flow and similar supersets without transpilation, provided they stay inside a reasonably large subset.",
          },
          {
            type: "p",
            text: "That framing matters. This is not a type system for JavaScript. TC39 explicitly declined that, on the reasoning that a standardised checker would make improved type analysis a breaking change for end users rather than for developers, and that type system innovation would then become close to impossible.",
          },
        ],
      },
      {
        heading: "The status everyone gets wrong",
        blocks: [
          {
            type: "p",
            text: "Stage 1. Not Stage 3, not \"shipping in ES2027\". Stage 1 means the committee has agreed the problem is worth exploring, and very little more than that.",
          },
          {
            type: "p",
            text: "The proposal README itself carries a warning that it has not been updated regularly, and points readers at TC39 meeting notes from 2022 and 2023 for the current state. The champions include Daniel Rosenwasser from the TypeScript team, Romulo Cintra, and Rob Palmer — so this is not a fringe effort. It is simply a genuinely hard one that has not found its next step.",
          },
          {
            type: "p",
            text: "If you want a comparison for how the pipeline normally looks when something is actually close, look at the features that shipped in ES2026 — iterator helpers, explicit resource management with [the using keyword](/blog/javascript-using-keyword-explicit-resource-management), and the rest. Those spent years at Stage 3 with implementations landing in engines. Type annotations has none of that.",
          },
        ],
      },
      {
        heading: "What is deliberately left out",
        blocks: [
          {
            type: "p",
            text: "The proposal draws a hard line: anything that *generates code* is out of scope, because the whole model is erasure. That excludes three TypeScript features people use constantly.",
          },
          {
            type: "code",
            language: "ts",
            code: "// All three of these are OUT of scope --\n// they emit real JavaScript, so they cannot be comments.\n\nenum Direction {\n  Up,\n  Down,\n}\n\nnamespace Utils {\n  export const x = 1;\n}\n\nclass Point {\n  // parameter properties: this assigns this.x\n  constructor(private x: number) {}\n}",
          },
          {
            type: "p",
            text: "JSX is also excluded, on the grounds that it is orthogonal to static typing and expands into meaningful JavaScript rather than being erased. A few things sit in an explicitly undecided bucket — ambient declare declarations, overload signatures, and class modifiers such as public, readonly and abstract.",
          },
          {
            type: "p",
            text: "Crucially, the proposal is clear that existing TypeScript codebases would not need to change. TypeScript would continue to exist alongside a narrower standard syntax. You would simply gain the *option* of restricting yourself to the subset that runs without a build step.",
          },
        ],
      },
      {
        heading: "The hard problem: where does a type end?",
        blocks: [
          {
            type: "p",
            text: "The reason this has not advanced is not politics. It is grammar. To skip a type, the engine has to know where the type stops, without understanding what the type means — and type systems keep inventing new syntax.",
          },
          {
            type: "p",
            text: "Matching brackets get you a long way. Anything inside a balanced pair can be skipped wholesale. Beyond that it gets genuinely difficult, and one case is a clean illustration:",
          },
          {
            type: "code",
            language: "ts",
            code: "// Ambiguous: is this a generic call, or two comparisons?\nadd<number>(4, 5);\n\n// Parsed as JavaScript today, it is:\n//   (add < number) > (4, 5)\n\n// One sketched option in the proposal is a prefix sigil:\nadd::<number>(4, 5);\nnew Point::<bigint>(4n, 5n);",
          },
          {
            type: "p",
            text: "The double-colon form is presented as an example rather than a decision, but it shows the shape of the trade-off. Making type syntax standard means either breaking existing valid JavaScript or asking TypeScript users to write something new. Neither is free, and that tension is roughly where the proposal has been sitting.",
          },
        ],
      },
      {
        heading: "Meanwhile, the runtimes solved it anyway",
        blocks: [
          {
            type: "p",
            text: "Here is the part that actually affects your week. While the standard stalled, Node.js shipped **type stripping** — it can run a .ts file directly by erasing the annotations, using an internal stripper rather than a full TypeScript compiler. It started behind a flag and has since become the default behaviour in current versions.",
          },
          {
            type: "code",
            language: "bash",
            code: "# Current Node: just run it.\nnode ./server.ts\n\n# Older versions needed the flag explicitly:\nnode --experimental-strip-types ./server.ts",
          },
          {
            type: "p",
            text: "The catch is exactly the catch the TC39 proposal predicted. Stripping can only remove things; it cannot generate code. So enums, namespaces and parameter properties — the same three features listed above — do not work. You get an error rather than silent weirdness, which is the right call, but it means a large TypeScript codebase will not simply run.",
          },
          {
            type: "p",
            text: "TypeScript added a compiler flag precisely for this, so you can find out at type-check time instead of at runtime:",
          },
          {
            type: "code",
            language: "json",
            code: "{\n  \"compilerOptions\": {\n    \"erasableSyntaxOnly\": true,\n    \"verbatimModuleSyntax\": true\n  }\n}",
          },
          {
            type: "p",
            text: "With erasableSyntaxOnly on, the compiler rejects any syntax that would need emitting. Turn it on in a new project and you are effectively writing the TC39 subset, whether or not the proposal ever advances.",
          },
        ],
      },
      {
        heading: "The import type detail worth knowing",
        blocks: [
          {
            type: "p",
            text: "One piece of this has a runtime consequence that surprises people, and it is worth internalising because it bites in both the stripping and the standards world.",
          },
          {
            type: "code",
            language: "ts",
            code: "// Fully erased. The module is never loaded.\nimport type { SourceFile } from './parser';\n\n// NOT erased. The import statement remains,\n// so './parser' is still evaluated at runtime.\nimport { type SourceFile } from './parser';",
          },
          {
            type: "p",
            text: "A statement-level import type disappears entirely. Inline type specifiers only mark individual bindings as type-only — the import itself is retained, and any side effects in that module still run. If you rely on tree-shaking or care about module evaluation order, that distinction is not cosmetic. It pairs directly with [import defer and lazy module evaluation](/blog/import-defer-lazy-module-evaluation), which is the other half of controlling when a module's body actually executes.",
          },
        ],
      },
      {
        heading: "What to do today",
        blocks: [
          {
            type: "p",
            text: "Treat the proposal as a direction of travel rather than a roadmap item. Practically:",
          },
          {
            type: "list",
            items: [
              "Turn on erasableSyntaxOnly in new projects. It costs nothing and keeps the no-build-step option open.",
              "Replace enums with union types or a const object plus a derived type. This is the single highest-value change and it is good practice independently.",
              "Drop parameter properties. Assigning fields explicitly in the constructor is two extra lines and removes a whole category of tooling friction.",
              "Prefer statement-level import type when you want the module gone entirely, and know that the inline form does not do that.",
              "Do not restructure anything on the assumption that this reaches Stage 4. Four years at Stage 1 is a real signal.",
            ],
          },
        ],
      },
      {
        heading: "Does the proposal still matter?",
        blocks: [
          {
            type: "p",
            text: "Less than it did, and that is arguably a success rather than a failure. The stated motivation was to remove the mandatory build step for type-annotated code. Node achieved that unilaterally, and other runtimes have done similar. The pressure that made the proposal urgent has largely been released.",
          },
          {
            type: "p",
            text: "What a standard would still buy is agreement. Right now every runtime and bundler implements its own approximately-compatible stripper, with its own edge cases, which is precisely the fragmentation TC39 processes exist to prevent. A specified grammar would turn a pile of conventions into one shared rule.",
          },
          {
            type: "p",
            text: "But the honest reading of the current state is this: the ecosystem routed around the standard, and the standard has not yet caught up. If you write in the erasable subset now, you are compatible with both outcomes — which is a comfortable place to be, and it costs you almost nothing.",
          },
        ],
      },
    ],
  },
  {
    slug: "javascript-deep-copy-structuredclone-vs-json",
    title: "Deep Copying in JavaScript: structuredClone, JSON Round-Tripping, and What Each One Quietly Breaks",
    description: "structuredClone is in every modern browser and Node 17+. Here is exactly what it copies, what it throws on, and why JSON.parse(JSON.stringify(x)) silently corrupts data.",
    datePublished: "2026-09-13",
    readingMinutes: 8,
    content: [
      {
        blocks: [
          {
            type: "p",
            text: "Deep copying is one of those problems that looks solved from a distance and turns out to be a stack of trade-offs up close. For years the community answer was `JSON.parse(JSON.stringify(value))` — one line, no dependency, works on the object in front of you. It also silently destroys several common data types, and the destruction is quiet enough that you usually discover it in production.",
          },
          {
            type: "p",
            text: "The platform now ships a real answer. **structuredClone** is a global function available in every modern browser and in Node.js 17 and later, and it implements the structured clone algorithm — the same machinery the platform already used to send data to a Web Worker or into IndexedDB.",
          },
          {
            type: "code",
            language: "js",
            code: "const original = {\n  when: new Date(),\n  tags: new Set(['a', 'b']),\n  lookup: new Map([[1, 'one']]),\n};\n\nconst copy = structuredClone(original);\n\ncopy.when instanceof Date;  // true\ncopy.tags instanceof Set;   // true\ncopy.tags === original.tags; // false — a real copy",
          },
          {
            type: "p",
            text: "That single example already shows three types the JSON round-trip gets wrong. It is worth going through the whole list properly, because the choice between these two approaches is not about elegance — it is about which failures you can live with.",
          },
        ],
      },
      {
        heading: "What JSON Round-Tripping Actually Does to Your Data",
        blocks: [
          {
            type: "p",
            text: "`JSON.parse(JSON.stringify(value))` is a serialisation round trip through a format that has six types. Anything outside those six has to be approximated or dropped, and JSON.stringify does this without complaint.",
          },
          {
            type: "list",
            items: [
              "**Dates become strings.** `new Date()` serialises to an ISO string and parses back as a string. Every subsequent `.getTime()` throws.",
              "**Map and Set become empty objects.** Neither has enumerable own properties, so both serialise to `{}` and the contents are gone.",
              "**undefined disappears.** Object properties holding `undefined` are omitted entirely; in arrays they become `null`, which changes the length semantics.",
              "**Functions and Symbols are dropped**, the same way as undefined.",
              "**NaN and Infinity become null.** JSON has no representation for them.",
              "**BigInt throws.** This is the one failure JSON.stringify is loud about.",
              "**Class instances lose their prototype**, arriving as plain objects with no methods.",
              "**Circular references throw** a TypeError.",
            ],
          },
          {
            type: "p",
            text: "Only the last two are noisy. The first six are silent, which is what makes the pattern genuinely dangerous — the bug surfaces far from the copy, usually as a method call on something that is no longer the type you think it is.",
          },
        ],
      },
      {
        heading: "What structuredClone Handles",
        blocks: [
          {
            type: "p",
            text: "The structured clone algorithm covers a substantially wider set of types, and — importantly — it handles graphs rather than trees.",
          },
          {
            type: "list",
            items: [
              "Primitives, including **BigInt**, plus `undefined`, `NaN` and `Infinity` preserved correctly.",
              "Plain objects and arrays, including sparse arrays.",
              "**Date**, **RegExp**, **Map**, **Set**, and **Error** objects.",
              "**ArrayBuffer**, typed arrays and **DataView**.",
              "**Blob**, **File** and **FileList** in browsers.",
              "**Circular and shared references** — an object referenced twice in the source is the same object twice in the copy, not two copies.",
            ],
          },
          {
            type: "p",
            text: "That last point is the one people underestimate. If your source graph has two properties pointing at the same node, structuredClone preserves that identity. A hand-rolled recursive copy almost never does, and neither does JSON.",
          },
          {
            type: "code",
            language: "js",
            code: "const shared = { id: 1 };\nconst graph = { left: shared, right: shared };\ngraph.self = graph; // circular\n\nconst copy = structuredClone(graph);\n\ncopy.left === copy.right; // true — identity preserved\ncopy.self === copy;       // true — cycle preserved\ncopy.left === shared;     // false — genuinely a copy",
          },
        ],
      },
      {
        heading: "What structuredClone Refuses to Do",
        blocks: [
          {
            type: "p",
            text: "structuredClone is not a universal deep copy, and the places it stops are deliberate. When it cannot clone something, it throws a **DataCloneError** rather than guessing — which is exactly the behaviour you want, and the opposite of the JSON approach.",
          },
          {
            type: "list",
            items: [
              "**Functions throw.** There is no meaningful way to serialise a closure, so it does not try.",
              "**Symbols throw**, both as values and as keys.",
              "**DOM nodes throw** (with the exception of a few specifically cloneable interfaces).",
              "**Prototypes are not preserved.** A class instance clones into a plain object with the same own properties. The data survives; the methods do not.",
              "**Property descriptors are not preserved.** Getters and setters are invoked and their current values copied as plain data. Non-enumerable and non-writable flags are lost.",
            ],
          },
          {
            type: "p",
            text: "The prototype rule is the one that catches people migrating away from a library like lodash's cloneDeep, which does walk prototypes. If you are copying class instances and expect `copy instanceof Thing` to hold, structuredClone is the wrong tool and you need a `clone()` method on the class instead.",
          },
          {
            type: "code",
            language: "js",
            code: "class Point {\n  constructor(x, y) { this.x = x; this.y = y; }\n  get length() { return Math.hypot(this.x, this.y); }\n}\n\nconst p = new Point(3, 4);\nconst c = structuredClone(p);\n\nc.x;                  // 3 — data survives\nc instanceof Point;   // false\nc.length;             // 5, but frozen as plain data, not a getter",
          },
        ],
      },
      {
        heading: "Choosing Between Them",
        blocks: [
          {
            type: "p",
            text: "A short decision procedure that covers nearly every real case:",
          },
          {
            type: "list",
            items: [
              "Copying data you control that contains only JSON types, and you want it fast? Either works; JSON is fine and marginally quicker on small plain objects.",
              "Copying anything containing Dates, Maps, Sets, typed arrays, or cycles? **structuredClone**, always.",
              "Copying class instances and needing methods afterwards? Neither — write an explicit clone method.",
              "Copying something that might contain a function and you want to know about it? **structuredClone**, because it throws instead of silently deleting.",
              "Needing to copy in a hot loop over very large plain objects? Measure. structuredClone crosses into the platform and is not always the faster option.",
            ],
          },
          {
            type: "p",
            text: "The performance point deserves a caveat: the numbers move between engines and between versions, and they depend heavily on shape and size. Both approaches are slower than not copying. The fastest deep copy remains the one you avoid by not mutating the original.",
          },
        ],
      },
      {
        heading: "The Structural Alternative: Stop Copying",
        blocks: [
          {
            type: "p",
            text: "Most deep copies in application code exist to defend against mutation — you hand an object to something and you do not trust it to leave the object alone. That is a real problem, but copying is an expensive answer to it.",
          },
          {
            type: "p",
            text: "`Object.freeze` costs nothing at copy time and turns a silent mutation into a loud one in strict mode. For nested data, a shallow freeze at each level as you build it is usually enough, because the mutation you are defending against is almost always one level deep.",
          },
          {
            type: "p",
            text: "And where the object genuinely needs to be handed to a different execution context — a Worker, IndexedDB, `postMessage` — you do not need to call structuredClone at all. Those boundaries run the structured clone algorithm for you, with the same rules and the same DataCloneError. Calling structuredClone first just does the work twice.",
          },
        ],
      },
      {
        heading: "The Short Version",
        blocks: [
          {
            type: "p",
            text: "Use **structuredClone** as the default. It is a global, it needs no import, it handles the types your data actually contains, it preserves reference identity, and when it cannot do the job it says so instead of handing you quietly corrupted data.",
          },
          {
            type: "p",
            text: "Reach past it only for class instances with methods, or when profiling has actually told you the copy is the bottleneck. And reach for `JSON.parse(JSON.stringify(x))` essentially never — its only genuine advantage is that it works on objects containing functions by deleting them, which is not an advantage.",
          },
        ],
      },
    ],
  },
  {
    slug: "es2026-error-iserror-map-getorinsert-uint8array-base64",
    title:
      "Five Small ES2026 APIs That Delete Utility Code You Have Been Writing for Years",
    description:
      "Error.isError, Map.getOrInsert, Uint8Array base64 and hex, Math.sumPrecise and Iterator.concat \u2014 the unglamorous half of ES2026, and the helper functions each one retires.",
    datePublished: "2026-09-14",
    readingMinutes: 9,
    content: [
      {
        blocks: [
          {
            type: "p",
            text: "Every ECMAScript edition has two halves. There is the half that gets the conference talks \u2014 this year that was Array.fromAsync, Promise.try and explicit resource management \u2014 and there is the half that quietly deletes forty lines from your shared utils file and never gets mentioned again.",
          },
          {
            type: "p",
            text: "ECMAScript 2026 was approved by Ecma International on 30 June 2026, and its second half is unusually good. Five additions, none of them syntax, all of them replacing a workaround that most codebases have written at least once: Error.isError, the getOrInsert family on Map and WeakMap, base64 and hex methods on Uint8Array, Math.sumPrecise, and Iterator.concat from the iterator sequencing proposal.",
          },
          {
            type: "p",
            text: "Here is what each one actually replaces, and where each one still has a sharp edge.",
          },
        ],
      },
      {
        heading: "Error.isError, and why instanceof was never enough",
        blocks: [
          {
            type: "p",
            text: "Checking whether a value is an Error is one of those problems that looks solved until you hit a realm boundary. An error thrown inside an iframe, a worker, or a Node vm context fails an instanceof Error check in the parent realm, because it is an instance of a different Error constructor entirely.",
          },
          {
            type: "p",
            text: "The workaround everyone converged on was a Object.prototype.toString brand check, which is both ugly and wrong \u2014 it can be spoofed with Symbol.toStringTag:",
          },
          {
            type: "code",
            language: "js",
            code: "// the old workaround\nconst looksLikeError = (v) =>\n  Object.prototype.toString.call(v) === '[object Error]'\n\n// which this defeats\nconst liar = { [Symbol.toStringTag]: 'Error' }\nlooksLikeError(liar) // true. it is not an error.",
          },
          {
            type: "code",
            language: "js",
            code: "// ES2026\nError.isError(new Error('boom'))        // true\nError.isError(new TypeError('boom'))    // true\nError.isError(liar)                     // false\nError.isError({ message: 'boom' })      // false",
          },
          {
            type: "p",
            text: "Error.isError inspects the internal slot that only genuine error objects have, so it is realm-independent and cannot be faked. If you maintain a library that normalises thrown values \u2014 a logger, an error reporter, a retry wrapper \u2014 this is the one to adopt first, because the old check was silently wrong in exactly the environments where errors matter most.",
          },
          {
            type: "p",
            text: "One thing it does not do: it is a check for error objects, not for thrown values. Code can throw a string, a number, or undefined, and Error.isError will correctly say false for all of them. Your normalisation layer still needs an else branch.",
          },
        ],
      },
      {
        heading: "Map.getOrInsert, and the end of the double lookup",
        blocks: [
          {
            type: "p",
            text: "The grouping pattern is probably the single most-written snippet in JavaScript. You want a Map of arrays, and every insert needs the same three lines:",
          },
          {
            type: "code",
            language: "js",
            code: "// before\nfor (const user of users) {\n  if (!byCity.has(user.city)) byCity.set(user.city, [])\n  byCity.get(user.city).push(user)\n}",
          },
          {
            type: "p",
            text: "That is two hash lookups on the miss path and two on the hit path, plus a conditional you have to read every time. ES2026 adds getOrInsert and getOrInsertComputed to both Map.prototype and WeakMap.prototype:",
          },
          {
            type: "code",
            language: "js",
            code: "// after\nfor (const user of users) {\n  byCity.getOrInsert(user.city, []).push(user)\n}",
          },
          {
            type: "p",
            text: "There is a trap in that line, and it is worth being explicit about it. getOrInsert takes a value, and that value is evaluated on every iteration whether or not it gets used. For an empty array literal that is cheap and harmless. For anything expensive \u2014 a fresh database connection, a compiled regex, a parsed config \u2014 you want the lazy variant instead:",
          },
          {
            type: "code",
            language: "js",
            code: "// eager: makeClient() runs on every call, even on a hit\nclients.getOrInsert(region, makeClient(region))\n\n// lazy: the callback runs only when the key is missing\nclients.getOrInsertComputed(region, () => makeClient(region))",
          },
          {
            type: "p",
            text: "The rule of thumb: literal defaults use getOrInsert, constructed defaults use getOrInsertComputed. Both return the stored value, so they chain cleanly, and both work on WeakMap, which is where the memoisation use case lives.",
          },
        ],
      },
      {
        heading: "Uint8Array to and from base64, without the round trip through strings",
        blocks: [
          {
            type: "p",
            text: "Encoding binary data as base64 in JavaScript has been embarrassing for as long as JavaScript has had binary data. The browser route goes through btoa, which only accepts a string of code units below 256, so you first have to build a binary string one byte at a time:",
          },
          {
            type: "code",
            language: "js",
            code: "// the old browser dance\nconst toBase64 = (bytes) => {\n  let binary = ''\n  for (const byte of bytes) binary += String.fromCharCode(byte)\n  return btoa(binary)\n}",
          },
          {
            type: "p",
            text: "That allocates a string roughly the size of your data, blows the call stack if you try to shortcut it with apply on a large array, and has no counterpart in the other direction that is any nicer. Node users reached for Buffer instead, which is not portable. ES2026 puts the methods where they belong:",
          },
          {
            type: "code",
            language: "js",
            code: "const bytes = new Uint8Array([72, 101, 108, 108, 111])\n\nbytes.toBase64()   // 'SGVsbG8='\nbytes.toHex()      // '48656c6c6f'\n\nUint8Array.fromBase64('SGVsbG8=')   // Uint8Array(5)\nUint8Array.fromHex('48656c6c6f')    // Uint8Array(5)",
          },
          {
            type: "p",
            text: "There is an options bag for the URL-safe alphabet, which is what you want for anything that travels in a query string or a JWT segment:",
          },
          {
            type: "code",
            language: "js",
            code: "bytes.toBase64({ alphabet: 'base64url' })\nUint8Array.fromBase64(token, { alphabet: 'base64url' })",
          },
          {
            type: "p",
            text: "This is the one in the list with the most uneven support history \u2014 it reached stage 4 in July 2025 and landed in the non-V8 engines well before V8, so check current support for your target runtimes rather than assuming. It is also the easiest to polyfill safely, since the semantics are fully specified and there is no syntax involved.",
          },
        ],
      },
      {
        heading: "Math.sumPrecise, for when floating point embarrasses you",
        blocks: [
          {
            type: "p",
            text: "Everyone knows the 0.1 plus 0.2 example. What people underestimate is how fast the error compounds once you are summing a long array, and how order-dependent the result becomes:",
          },
          {
            type: "code",
            language: "js",
            code: "const xs = [1e20, 0.1, -1e20]\n\nxs.reduce((a, b) => a + b, 0)   // 0\nMath.sumPrecise(xs)             // 0.1",
          },
          {
            type: "p",
            text: "The reduce loses the 0.1 entirely, because adding it to 1e20 cannot be represented and the value is simply discarded before the subtraction brings the magnitude back down. Math.sumPrecise takes an iterable and computes the correctly-rounded sum, so the answer does not depend on the order of the input.",
          },
          {
            type: "p",
            text: "Where this matters in ordinary application code: summing a column of currency amounts, aggregating measurements of wildly different magnitudes, or anything where a user is going to compare your total against one computed elsewhere. Where it does not matter: adding up three numbers, or anything you were going to round to two decimal places anyway. It is slower than a naive loop by construction, so reach for it when correctness is the point.",
          },
          {
            type: "p",
            text: "Note that it takes an iterable rather than being a variadic function, so it is Math.sumPrecise(array), not Math.sumPrecise(...array) \u2014 which is a feature, since the spread version would hit the argument-count limit on large arrays.",
          },
        ],
      },
      {
        heading: "Iterator.concat, the missing piece of iterator helpers",
        blocks: [
          {
            type: "p",
            text: "Iterator helpers shipped a set of lazy operations \u2014 map, filter, take, drop, flatMap \u2014 and most people noticed the gap immediately: there was no lazy way to run several iterators one after another. You could spread them all into an array, which defeats the laziness, or write a generator, which is three lines of ceremony for something that should be an expression.",
          },
          {
            type: "code",
            language: "js",
            code: "// before\nfunction* chain(...its) {\n  for (const it of its) yield* it\n}\n\n// after\nIterator.concat(recentLogs(), archivedLogs(), remoteLogs())\n  .filter((l) => l.level === 'error')\n  .take(20)\n  .toArray()",
          },
          {
            type: "p",
            text: "The laziness is the entire point here. In that example, archivedLogs and remoteLogs are never touched if the first twenty errors all come from recentLogs \u2014 which is exactly the behaviour you want when the later sources are expensive. If you are new to the helper methods, the [iterator helpers guide](/blog/javascript-iterator-helpers) covers the rest of the surface.",
          },
        ],
      },
      {
        heading: "What to adopt now, and what to wait on",
        blocks: [
          {
            type: "p",
            text: "These five are not equally ready, and treating them as one batch is how you end up shipping a runtime error to an older browser. A rough ordering:",
          },
          {
            type: "list",
            items: [
              "Error.isError \u2014 adopt immediately in library code, behind a tiny fallback if you support old targets. The correctness win over instanceof is real.",
              "getOrInsert and getOrInsertComputed \u2014 trivially polyfillable, and the readability gain is immediate. Just keep the eager-versus-lazy distinction straight.",
              "Uint8Array base64 and hex \u2014 high value, most uneven support. Feature-detect, or pull in a polyfill that matches the spec options bag.",
              "Math.sumPrecise \u2014 adopt where accuracy is load-bearing, ignore everywhere else. It is not a general replacement for reduce.",
              "Iterator.concat \u2014 the newest of the group, so check your runtime baseline before leaning on it.",
            ],
          },
          {
            type: "p",
            text: "None of these change how JavaScript reads, which is why they do not make the highlight reels. They just remove five small opportunities to be subtly wrong, and a codebase is mostly made of those.",
          },
          {
            type: "p",
            text: "If you want the louder half of the same release, the write-up on [Array.fromAsync, Promise.try and RegExp.escape](/blog/es2026-array-fromasync-promise-try-regexp-escape) covers it, and [explicit resource management with the using keyword](/blog/javascript-using-keyword-explicit-resource-management) is the one that actually changes how you write cleanup code.",
          },
        ],
      },
    ],
  },
  {
    slug: "javascript-object-groupby-map-groupby-guide",
    title: "Object.groupBy and Map.groupBy: Grouping Arrays Without reduce()",
    description: "ES2024 gave JavaScript native array grouping. How Object.groupBy and Map.groupBy work, the null-prototype and key-coercion details, and when reduce is still the right call.",
    datePublished: "2026-09-15",
    readingMinutes: 8,
    content: [
      {
        blocks: [
          {
            type: "p",
            text: "Grouping a list by some property is one of the most common things anyone does with an array, and until recently JavaScript had no built-in way to do it. Everyone wrote the same **reduce** by hand, got it slightly wrong the first time, and eventually pulled in lodash just for *groupBy*.",
          },
          {
            type: "p",
            text: "ES2024 added **Object.groupBy** and **Map.groupBy**, and they reached Baseline in March 2024. Both are boring in the best way - they do exactly the obvious thing. But there are three details that will bite you if you skip the spec, so this goes through them.",
          },
        ],
      },
      {
        heading: "The reduce you have written a hundred times",
        blocks: [
          {
            type: "p",
            text: "Here is the pattern, for reference. Given a list of tasks, group them by status:",
          },
          {
            type: "code",
            language: "javascript",
            code: "const tasks = [\n  { id: 1, status: 'done', owner: 'ana' },\n  { id: 2, status: 'open', owner: 'ben' },\n  { id: 3, status: 'done', owner: 'ana' },\n];\n\nconst byStatus = tasks.reduce((acc, task) => {\n  (acc[task.status] ||= []).push(task);\n  return acc;\n}, {});",
          },
          {
            type: "p",
            text: "It works. It is also four lines of ceremony around one idea, it mutates an accumulator, and the *||=* trick is the bit people get wrong.",
          },
        ],
      },
      {
        heading: "Object.groupBy",
        blocks: [
          {
            type: "p",
            text: "The replacement is a static method that takes the iterable first and the key-selecting callback second:",
          },
          {
            type: "code",
            language: "javascript",
            code: "const byStatus = Object.groupBy(tasks, (task) => task.status);\n\n// {\n//   done: [{ id: 1, ... }, { id: 3, ... }],\n//   open: [{ id: 2, ... }],\n// }",
          },
          {
            type: "p",
            text: "Note that it is **Object.groupBy(items, fn)** and not *items.groupBy(fn)*. That was deliberate. An earlier version of this proposal did add *Array.prototype.group*, and it had to be pulled because adding a *group* property to every array broke real websites - notably older versions of Sencha Ext JS, which relied on the name being absent. Moving the method to a static on Object and Map sidestepped the whole problem.",
          },
          {
            type: "p",
            text: "The callback also receives the index as a second argument, which is occasionally useful:",
          },
          {
            type: "code",
            language: "javascript",
            code: "const halves = Object.groupBy(items, (item, index) =>\n  index < items.length / 2 ? 'first' : 'second'\n);",
          },
        ],
      },
      {
        heading: "Detail one: the result has a null prototype",
        blocks: [
          {
            type: "p",
            text: "This is the detail that surprises people. **Object.groupBy returns an object with a null prototype**, not a plain object literal. That means it has no inherited methods at all:",
          },
          {
            type: "code",
            language: "javascript",
            code: "const groups = Object.groupBy(tasks, (t) => t.status);\n\nObject.getPrototypeOf(groups); // null\ngroups.hasOwnProperty('done'); // TypeError: not a function\ngroups.toString(); // TypeError: not a function",
          },
          {
            type: "p",
            text: "This is a feature rather than an oversight. Because there is no prototype chain, a group key of *toString* or *constructor* or *__proto__* is just an ordinary key and cannot collide with anything inherited. The hand-rolled reduce version has a genuine bug here - grouping user-supplied data by a field whose value happens to be *__proto__* does something you did not intend.",
          },
          {
            type: "p",
            text: "In practice you rarely notice, because reading properties, spreading, *Object.keys*, *Object.entries* and *for...in* all work normally. But if you pass the result somewhere that calls a method on it, use **Object.hasOwn(groups, key)** instead of *groups.hasOwnProperty(key)*, and be aware that *structuredClone* and some deep-equality helpers treat null-prototype objects differently.",
          },
        ],
      },
      {
        heading: "Detail two: keys are coerced to strings",
        blocks: [
          {
            type: "p",
            text: "Object keys can only be strings or symbols, so whatever your callback returns gets coerced. Most of the time this is invisible. Occasionally it collapses groups you wanted kept apart:",
          },
          {
            type: "code",
            language: "javascript",
            code: "const values = [1, '1', true, 'true', null, undefined];\n\nObject.groupBy(values, (v) => v);\n// keys: '1', 'true', 'null', 'undefined'\n// the number 1 and the string '1' land in the SAME group",
          },
          {
            type: "p",
            text: "If your grouping key is a number, a boolean, a Date, or an object, that coercion is a real risk. Which is what the second method is for.",
          },
        ],
      },
      {
        heading: "Map.groupBy, for keys that are not strings",
        blocks: [
          {
            type: "p",
            text: "**Map.groupBy** is identical in shape but returns a **Map**, so keys keep their type and are compared with SameValueZero - the same rule Map itself uses.",
          },
          {
            type: "code",
            language: "javascript",
            code: "const byTeam = Map.groupBy(people, (person) => person.team);\n// keys are the actual team objects, not '[object Object]'\n\nbyTeam.get(engineering); // works by reference\n\nconst byYear = Map.groupBy(orders, (order) => order.placedAt.getFullYear());\nbyYear.get(2026); // number key, not '2026'",
          },
          {
            type: "p",
            text: "Use **Map.groupBy** when the key is an object, a number you will look up by number, or anything where *String(key)* would lose information. Use **Object.groupBy** when the key is genuinely a string and you want something that spreads, serialises to JSON, and destructures naturally.",
          },
          {
            type: "p",
            text: "One thing worth remembering: grouping by an object reference only works if you have the same reference. Two structurally identical objects are different Map keys. If you are grouping by a value object, key on a stable primitive instead - an id, or a string you build yourself.",
          },
        ],
      },
      {
        heading: "Detail three: order is insertion order, and empty groups do not exist",
        blocks: [
          {
            type: "p",
            text: "Groups appear in the order their first member was encountered, not sorted. And a group with no members simply is not in the result - there is no way to pre-declare the set of keys you expect.",
          },
          {
            type: "p",
            text: "That second point catches people building UI. If you are rendering a column per status and one status has no items today, the key is absent and your loop silently renders three columns instead of four. Seed the shape yourself when the set of keys is known:",
          },
          {
            type: "code",
            language: "javascript",
            code: "const STATUSES = ['open', 'in-progress', 'done'];\nconst grouped = Object.groupBy(tasks, (t) => t.status);\n\nconst columns = STATUSES.map((status) => ({\n  status,\n  tasks: grouped[status] ?? [],\n}));",
          },
        ],
      },
      {
        heading: "Where you can use it",
        blocks: [
          {
            type: "p",
            text: "Both methods are Baseline since March 2024, which means they work across current browsers and are safe for most production targets now:",
          },
          {
            type: "list",
            items: [
              "Chrome and Edge 117+",
              "Firefox 119+",
              "Safari 17.4+",
              "Node.js 21+",
              "Deno 1.38+ and Bun 1.1+",
            ],
          },
          {
            type: "p",
            text: "The practical constraint is usually your Node floor rather than your browser floor. Node 20 is the version that trips teams up - it is still widely deployed and does not have either method. Check before you ship server code that assumes them, because the failure mode is a *TypeError* at runtime rather than anything your bundler will warn you about.",
          },
        ],
      },
      {
        heading: "When reduce is still the right answer",
        blocks: [
          {
            type: "p",
            text: "These methods do one thing: partition a list into buckets. They deliberately do not aggregate, and that limit matters more often than you would expect.",
          },
          {
            type: "p",
            text: "If what you actually want is a count per key, a sum per key, or a single representative per key, **groupBy builds intermediate arrays you are about to throw away**. For a few hundred items that is irrelevant. For a hot path over a large list it is real work:",
          },
          {
            type: "code",
            language: "javascript",
            code: "// wasteful: builds arrays, then discards them\nconst counts = Object.fromEntries(\n  Object.entries(Object.groupBy(rows, (r) => r.type))\n    .map(([k, v]) => [k, v.length])\n);\n\n// direct\nconst counts2 = rows.reduce((acc, r) => {\n  acc[r.type] = (acc[r.type] ?? 0) + 1;\n  return acc;\n}, {});",
          },
          {
            type: "p",
            text: "Nested grouping is the other gap. There is no built-in way to group by two keys, so you end up mapping over the first result and grouping again - readable, but no longer obviously nicer than doing it by hand.",
          },
          {
            type: "p",
            text: "The honest summary: reach for **Object.groupBy** when you want the buckets themselves, which is most of the time, and keep **reduce** for the cases where the buckets are only a means to a number. If you are already using the other recent additions to the language, the [iterator helpers](/blog/javascript-iterator-helpers) compose well with grouping, and the [Set methods](/blog/javascript-set-methods-union-intersection-difference) landed in the same wave of quality-of-life work.",
          },
        ],
      },
    ],
  },
  {
    slug: "javascript-decorators-stage-3-practical-guide",
    title: "JavaScript Decorators in 2026: The Stage 3 API, and Why Your Old Ones Still Work",
    description:
      "Standard decorators shipped in TypeScript 5.0 with a completely different API from experimentalDecorators. What changed, what you lose, and whether to migrate.",
    datePublished: "2026-09-17",
    readingMinutes: 9,
    content: [
      {
        blocks: [
          {
            type: "p",
            text: "Decorators have been Stage 3 at TC39 since 2022, which makes them one of the longest-running near-misses in the language. In the meantime almost everyone has been using them anyway - through Angular, NestJS, MobX, TypeORM and a dozen other frameworks - via a TypeScript flag called `experimentalDecorators`.",
          },
          {
            type: "p",
            text: "The catch is that the thing behind that flag is **not the same feature**. It is a Stage 2 draft from years ago, with a different API, different capabilities, and no path to the standard beyond a rewrite. TypeScript 5.0 shipped the real Stage 3 implementation alongside it, and the two cannot be mixed.",
          },
          {
            type: "p",
            text: "So if you write TypeScript, you now have two decorator systems, one flag that switches between them, and a legitimate question about which to use. Here is the practical answer.",
          },
        ],
      },
      {
        heading: "The flag decides which language you are writing",
        blocks: [
          {
            type: "p",
            text: "This is the single most important thing to internalise, and it trips people up constantly because the syntax is identical.",
          },
          {
            type: "p",
            text: "With `experimentalDecorators: true` in your tsconfig, the compiler emits the legacy form. Without it - and that is the default in TypeScript 5 and later - it emits the standard Stage 3 form. The `@` syntax at the call site looks the same either way. What changes is the signature of the function being called, which means a decorator written for one mode silently does the wrong thing in the other, or fails to compile.",
          },
          {
            type: "p",
            text: "There is no gradual migration inside a single compilation unit. The flag is per-project, so a project either speaks legacy or standard.",
          },
        ],
      },
      {
        heading: "The API, concretely",
        blocks: [
          {
            type: "p",
            text: "Legacy decorators receive positional arguments describing the thing being decorated - roughly `target`, `propertyKey` and a property descriptor, varying by what you attached them to.",
          },
          {
            type: "p",
            text: "Standard decorators take exactly two arguments, always: the **value** being decorated, and a **context object** describing it.",
          },
          {
            type: "code",
            language: "javascript",
            code: "function logged(value, context) {\n  if (context.kind !== 'method') return value;\n\n  return function (...args) {\n    console.log('calling', context.name, 'with', args);\n    const result = value.call(this, ...args);\n    console.log('returned', result);\n    return result;\n  };\n}\n\nclass Repo {\n  @logged\n  find(id) {\n    return { id };\n  }\n}\n\nnew Repo().find(7);",
          },
          {
            type: "p",
            text: "The shape is much easier to reason about. A method decorator receives the method and returns a replacement. A getter decorator receives the getter and returns a replacement. The return value replaces the thing, and if you return nothing, the original stands.",
          },
          {
            type: "p",
            text: "The context object carries what you need to be generic:",
          },
          {
            type: "list",
            items: [
              "`context.kind` - one of `class`, `method`, `getter`, `setter`, `field`, `accessor`. This is how one decorator handles several placements.",
              "`context.name` - the member name, or a symbol.",
              "`context.static` and `context.private` - booleans, which used to be awkward to determine.",
              "`context.access` - an object with `get` and `set` functions that work even on private members, which is genuinely new capability.",
              "`context.addInitializer(fn)` - registers a function to run at construction, the standard way to do per-instance setup.",
            ],
          },
        ],
      },
      {
        heading: "Field decorators work differently, and it matters",
        blocks: [
          {
            type: "p",
            text: "A field has no value at decoration time, so a field decorator receives `undefined` and returns an **initializer function**. That function is called with the field's initial value and returns the value the field will actually hold.",
          },
          {
            type: "code",
            language: "javascript",
            code: "function clamp(min, max) {\n  return function (_value, context) {\n    if (context.kind !== 'field') {\n      throw new Error('@clamp only applies to fields');\n    }\n    return function (initial) {\n      return Math.min(max, Math.max(min, initial));\n    };\n  };\n}\n\nclass Volume {\n  @clamp(0, 100) level = 250;\n}\n\nconsole.log(new Volume().level);",
          },
          {
            type: "p",
            text: "Note that this runs once, at initialisation. If you want to clamp on every assignment, a field decorator is the wrong tool - you want `accessor`.",
          },
        ],
      },
      {
        heading: "The accessor keyword is the piece people miss",
        blocks: [
          {
            type: "p",
            text: "Standard decorators introduced a companion feature: the `accessor` keyword, which turns a class field into an auto-generated getter/setter pair over a private backing slot. Decorating it gives you a hook on every read and write.",
          },
          {
            type: "code",
            language: "javascript",
            code: "function tracked(value, context) {\n  return {\n    get() {\n      return value.get.call(this);\n    },\n    set(next) {\n      console.log(String(context.name), 'changed to', next);\n      value.set.call(this, next);\n    },\n    init(initial) {\n      return initial;\n    },\n  };\n}\n\nclass Model {\n  @tracked accessor title = 'untitled';\n}\n\nconst m = new Model();\nm.title = 'draft';",
          },
          {
            type: "p",
            text: "This is the intended replacement for a large category of legacy decorator tricks - observable properties, validation on write, change tracking - that previously required rewriting a field into a getter/setter by hand. Reactivity libraries are the obvious consumer, and it composes naturally with the [signals proposal](/blog/javascript-signals-tc39-practical-guide) if that lands.",
          },
        ],
      },
      {
        heading: "What you lose by moving to standard decorators",
        blocks: [
          {
            type: "p",
            text: "This is the section that decides most migrations, and it is worth being blunt about.",
          },
          {
            type: "list",
            items: [
              "**Parameter decorators do not exist.** The standard proposal does not include them. If your codebase uses constructor-parameter injection - which is the entire dependency injection story in NestJS and Angular - there is no direct equivalent.",
              "**`emitDecoratorMetadata` is legacy-only.** The standard emits no `design:type`, `design:paramtypes` or `design:returntype` metadata. Any library that reads parameter types at runtime to wire things up depends on this.",
              "**A decorator cannot change the kind of a member.** You cannot turn a field into a method or a method into an accessor. Legacy decorators were looser here, and a few libraries relied on it.",
            ],
          },
          {
            type: "p",
            text: "Together these explain why the legacy flag has not gone anywhere. Frameworks built on runtime type metadata cannot simply switch, and the standard is not going to grow those features quickly, because reflecting parameter types is a TypeScript capability rather than a JavaScript one.",
          },
        ],
      },
      {
        heading: "What you gain",
        blocks: [
          {
            type: "list",
            items: [
              "**It is the actual language.** Once engines ship it natively, decorators stop being a compile-time transform. Your build output stops containing a helper shim.",
              "**Private member access.** `context.access` lets a decorator read and write `#private` fields, which the legacy API could not do at all.",
              "**A single coherent signature.** One shape for every placement, with `kind` to discriminate, instead of memorising which arguments arrive for which target.",
              "**Portability.** A standard decorator is plain JavaScript. It does not require TypeScript, a specific tsconfig, or Babel plugin ordering to behave correctly.",
            ],
          },
        ],
      },
      {
        heading: "So which should you use?",
        blocks: [
          {
            type: "p",
            text: "The guidance is less exciting than a clean answer, but it holds up:",
          },
          {
            type: "list",
            items: [
              "**New project, no framework demanding otherwise** - use the standard. Do not set `experimentalDecorators`. You are writing JavaScript that will keep working.",
              "**Existing NestJS, Angular or TypeORM codebase** - stay on legacy. The flag is supported, the metadata story works, and migrating is a rewrite of your DI layer for no user-visible benefit. This is not technical debt; it is the only option the framework offers.",
              "**Writing a library that others consume** - standard, and say so clearly in the README. Consumers on legacy cannot use your decorators, and they will find out at runtime otherwise.",
              "**Mixed monorepo** - the flag is per-tsconfig, so packages can differ. What cannot differ is a single package, and a decorator crossing that boundary will not work.",
            ],
          },
        ],
      },
      {
        heading: "The honest state of things",
        blocks: [
          {
            type: "p",
            text: "Decorators are still Stage 3 after four years, and the reasons are not trivial - class field initialisation order and the separate metadata proposal have both been genuinely hard. Native engine support is not something you can currently assume, so in practice you are still compiling them.",
          },
          {
            type: "p",
            text: "What has changed is the destination. Before TypeScript 5.0, everyone using decorators was using a draft that was never going to be standardised. Now there is a real target, and new code can be written against it. That is worth something even while the transform is still in your build.",
          },
          {
            type: "p",
            text: "If you are working through the recent additions to the language more broadly, the [`using` keyword](/blog/javascript-using-keyword-explicit-resource-management) is the other Stage 3 feature that changes how classes are written, and [ES2026's shipped set](/blog/es2026-array-fromasync-promise-try-regexp-escape) covers what has already landed rather than what is still pending.",
          },
        ],
      },
    ],
  },
  {
    slug: "abortsignal-timeout-any-request-timeouts",
    title:
      "AbortSignal.timeout() and AbortSignal.any(): Request Timeouts Without the setTimeout Dance",
    description:
      "Stop hand-rolling AbortController timeouts. How AbortSignal.timeout() and AbortSignal.any() work, how to tell a timeout from a user cancel, and what to watch for in Node.",
    datePublished: "2026-09-21",
    readingMinutes: 8,
    content: [
      {
        blocks: [
          {
            type: "p",
            text: "Almost every codebase has this function in it somewhere. Someone needed a fetch with a timeout, discovered that `fetch` does not have one, found `AbortController`, and wrote the obvious thing:",
          },
          {
            type: "code",
            language: "js",
            code: "async function fetchWithTimeout(url, ms) {\n  const controller = new AbortController()\n  const timer = setTimeout(() => controller.abort(), ms)\n  try {\n    return await fetch(url, { signal: controller.signal })\n  } finally {\n    clearTimeout(timer)\n  }\n}",
          },
          {
            type: "p",
            text: "It works. It is also four moving parts to express one idea, it leaks a timer if you forget the `finally`, and the error it throws is indistinguishable from a user pressing cancel. All three of those have had a platform fix for a while now, and a surprising number of codebases have not picked it up.",
          },
        ],
      },
      {
        heading: "AbortSignal.timeout() is the whole thing",
        blocks: [
          {
            type: "p",
            text: "`AbortSignal.timeout(ms)` is a static method that hands you a signal which aborts itself after `ms` milliseconds. No controller, no timer variable, no cleanup.",
          },
          {
            type: "code",
            language: "js",
            code: "const res = await fetch(url, { signal: AbortSignal.timeout(5000) })",
          },
          {
            type: "p",
            text: "That is the entire replacement for the function above. It has been available in Node since **17.3**, and it is supported across current browsers.",
          },
          {
            type: "p",
            text: "Two details make it better than the hand-rolled version rather than merely shorter. First, there is no timer for you to leak: the signal owns its own timer and the platform cleans it up. In Node specifically, that timer does not hold the event loop open, so a script whose only pending work is an unfired timeout signal still exits cleanly. Second, and more usefully, it aborts with a different error.",
          },
        ],
      },
      {
        heading: "TimeoutError vs AbortError: the part people miss",
        blocks: [
          {
            type: "p",
            text: "When you call `controller.abort()` yourself, the rejection is a `DOMException` whose `name` is `\"AbortError\"`. When a timeout signal fires, the name is `\"TimeoutError\"`. That distinction is free, and it is the difference between a useful error path and a useless one.",
          },
          {
            type: "code",
            language: "js",
            code: "try {\n  const res = await fetch(url, { signal: AbortSignal.timeout(5000) })\n  return await res.json()\n} catch (err) {\n  if (err.name === 'TimeoutError') {\n    // the server was too slow - retry, or degrade\n    return null\n  }\n  if (err.name === 'AbortError') {\n    // the user navigated away - say nothing, do nothing\n    return null\n  }\n  throw err\n}",
          },
          {
            type: "p",
            text: "In the hand-rolled version both cases arrive as `AbortError`, which is why so many apps show a *Something went wrong* toast to users who simply clicked the back button. If you take one thing from this post, take this: stop swallowing every abort identically.",
          },
        ],
      },
      {
        heading: "AbortSignal.any() composes signals",
        blocks: [
          {
            type: "p",
            text: "Real requests usually have more than one reason to stop. A timeout, *and* a cancel button, *and* a React effect cleanup when the component unmounts. Before `AbortSignal.any()` you either nested controllers or wired `abort` listeners by hand.",
          },
          {
            type: "p",
            text: "`AbortSignal.any(iterable)` takes any iterable of signals and returns one signal that aborts as soon as the first of them does. The `reason` on the combined signal is the reason of whichever signal won, so the `err.name` check above still works unchanged.",
          },
          {
            type: "code",
            language: "js",
            code: "function load(url, userSignal) {\n  const signal = AbortSignal.any([\n    userSignal,\n    AbortSignal.timeout(10_000),\n  ])\n  return fetch(url, { signal })\n}",
          },
          {
            type: "p",
            text: "It became newly available across browsers in **Baseline 2024**, and landed in Node **20**. In React that gives you a clean effect:",
          },
          {
            type: "code",
            language: "jsx",
            code: "useEffect(() => {\n  const controller = new AbortController()\n  const signal = AbortSignal.any([\n    controller.signal,\n    AbortSignal.timeout(8000),\n  ])\n\n  fetch('/api/items', { signal })\n    .then((r) => r.json())\n    .then(setItems)\n    .catch((err) => {\n      if (err.name === 'TimeoutError') setError('The server took too long.')\n      // AbortError here means unmount - deliberately ignored\n    })\n\n  return () => controller.abort()\n}, [])",
          },
        ],
      },
      {
        heading: "The sharp edges",
        blocks: [
          {
            type: "p",
            text: "Three things are worth knowing before you put `AbortSignal.any()` on a hot path.",
          },
          {
            type: "list",
            items: [
              "**There is no way to unsubscribe.** A combined signal cannot be detached from its inputs. Aborting the combined signal does not abort the inputs or cancel their timeouts either - the composition is one-directional.",
              "**Listeners still need removing.** The spec links combined signals to their sources through weak references, but a non-aborted combined signal is kept alive while it has source signals and registered `abort` listeners. If you attach your own listener to a combined signal, remove it when the operation finishes, exactly as you would for any other signal.",
              "**Creating one per request in a tight loop is real work.** For a handful of concurrent requests this is irrelevant. For thousands, hoist the long-lived signals and only build the per-request timeout.",
            ],
          },
          {
            type: "p",
            text: "There is also one genuine reason to keep the old pattern: if you need to *extend* or *reset* the deadline while the request is in flight - a heartbeat-style idle timeout rather than a total-duration timeout - `AbortSignal.timeout()` cannot help you. Its clock starts when the signal is created and cannot be restarted. That is a case for a controller and a timer you own.",
          },
        ],
      },
      {
        heading: "It is not only for fetch",
        blocks: [
          {
            type: "p",
            text: "Both methods return a plain `AbortSignal`, so anything that accepts one accepts these. In the browser that includes `addEventListener` - passing a signal in the options object removes the listener when the signal aborts, which is the tidiest way to clean up a group of listeners at once.",
          },
          {
            type: "code",
            language: "js",
            code: "const signal = AbortSignal.timeout(30_000)\nwindow.addEventListener('scroll', onScroll, { signal })\nwindow.addEventListener('resize', onResize, { signal })\n// both listeners detach automatically after 30 seconds",
          },
          {
            type: "p",
            text: "In Node, most of the async APIs that can be cancelled take a `signal` option too - `fs/promises` reads, `readline`, `child_process`, stream helpers, timers promises. The same signal can gate all of them.",
          },
        ],
      },
      {
        heading: "What to change today",
        blocks: [
          {
            type: "list",
            items: [
              "Grep for `new AbortController()` followed by a `setTimeout`. Nearly all of those are one-line replacements.",
              "Grep for `err.name === 'AbortError'` and check whether the branch is really meant to catch timeouts too. Split it.",
              "Where a request has more than one cancellation source, compose with `AbortSignal.any()` instead of threading controllers through call signatures.",
              "Keep a hand-rolled controller only where you need to move the deadline after the fact.",
            ],
          },
          {
            type: "p",
            text: "If you want the broader picture of how signals, reasons and `throwIfAborted()` fit together, the [practical guide to AbortController and AbortSignal](/blog/abortcontroller-abortsignal-practical-guide) covers the fundamentals this post builds on.",
          },
        ],
      },
    ],
  },
  {
    slug: "javascript-compare-sets-equality-subset-superset",
    title:
      "Comparing Two Sets in JavaScript: Equality, Subset, Superset and Disjoint",
    description:
      "JavaScript has isSubsetOf, isSupersetOf and isDisjointFrom but no equals. How to test set equality correctly, what set-like means, and the gotchas that bite.",
    datePublished: "2026-09-21",
    readingMinutes: 8,
    content: [
      {
        blocks: [
          {
            type: "p",
            text: "The 2024 Set methods gave JavaScript real set algebra: `union`, `intersection`, `difference` and `symmetricDifference` produce new sets, and `isSubsetOf`, `isSupersetOf` and `isDisjointFrom` answer yes-or-no questions about the relationship between two sets. They have been Baseline since June 2024 and are available in every current browser engine and in Node 22 and later.",
          },
          {
            type: "p",
            text: "There is one obvious question the proposal deliberately did not answer: are these two sets *equal*? There is no `Set.prototype.equals`. This post covers how to answer it correctly, the three comparison predicates that do exist, and the handful of things about these methods that surprise people the first time.",
          },
        ],
      },
      {
        heading: "The three comparison methods you do have",
        blocks: [
          {
            type: "p",
            text: "All three return a boolean and none of them mutates anything.",
          },
          {
            type: "code",
            language: "js",
            code: "const a = new Set([1, 2, 3]);\nconst b = new Set([1, 2, 3, 4, 5]);\nconst c = new Set([9, 10]);\n\na.isSubsetOf(b);     // true  - every member of a is in b\nb.isSupersetOf(a);   // true  - the same relation, read the other way\na.isDisjointFrom(c); // true  - they share nothing\na.isDisjointFrom(b); // false - they share 1, 2 and 3",
          },
          {
            type: "p",
            text: "Two properties of these worth internalising, because they are the source of most confusion:",
          },
          {
            type: "list",
            items: [
              "**Subset is not strict.** A set is a subset of itself. `a.isSubsetOf(a)` is `true`. There is no built-in strict-subset check - you compose one, which we will do below.",
              "**The empty set is a subset of everything** and is disjoint from everything, including itself. `new Set().isDisjointFrom(new Set())` is `true`. This is mathematically correct and it will still surprise you in a test at some point.",
            ],
          },
        ],
      },
      {
        heading: "Set equality: two correct ways",
        blocks: [
          {
            type: "p",
            text: "Two sets are equal when each is a subset of the other. That is the definition, and it is also a perfectly good implementation:",
          },
          {
            type: "code",
            language: "js",
            code: "const setsEqual = (a, b) => a.isSubsetOf(b) && b.isSubsetOf(a);",
          },
          {
            type: "p",
            text: "It is correct and it reads like the maths. It is also doing more work than it needs to, because each call walks a whole set. The faster version uses the fact that for two sets, equal size plus one-way containment is enough:",
          },
          {
            type: "code",
            language: "js",
            code: "const setsEqual = (a, b) => a.size === b.size && a.isSubsetOf(b);",
          },
          {
            type: "p",
            text: "The size check is an O(1) early exit that rejects most unequal pairs immediately, and when the sizes do match, a one-way subset test is sufficient. This is the version to reach for.",
          },
          {
            type: "p",
            text: "If you are stuck on an older runtime without the Set methods, the hand-rolled equivalent is short:",
          },
          {
            type: "code",
            language: "js",
            code: "const setsEqual = (a, b) => {\n  if (a.size !== b.size) return false;\n  for (const value of a) {\n    if (!b.has(value)) return false;\n  }\n  return true;\n};",
          },
        ],
      },
      {
        heading: "Strict subset and strict superset",
        blocks: [
          {
            type: "p",
            text: "Strict (or proper) subset means every member of `a` is in `b` **and** `b` has something `a` does not. Compose it from the size:",
          },
          {
            type: "code",
            language: "js",
            code: "const isStrictSubset = (a, b) => a.size < b.size && a.isSubsetOf(b);\nconst isStrictSuperset = (a, b) => a.size > b.size && a.isSupersetOf(b);\n\nconst x = new Set([1, 2]);\nconst y = new Set([1, 2, 3]);\n\nisStrictSubset(x, y); // true\nisStrictSubset(x, x); // false",
          },
        ],
      },
      {
        heading: "The argument has to be set-like, not merely iterable",
        blocks: [
          {
            type: "p",
            text: "This is the single most common runtime error with these methods, and it is easy to get wrong because it reads like it should work:",
          },
          {
            type: "code",
            language: "js",
            code: "const a = new Set([1, 2, 3]);\n\na.isSubsetOf([1, 2, 3, 4]);\n// TypeError: object is not set-like",
          },
          {
            type: "p",
            text: "Every one of the new methods requires a **set-like** argument: an object with a numeric `size` property, a callable `has` method, and a callable `keys` method that returns an iterator. An array has none of those. A plain iterable has none of those.",
          },
          {
            type: "p",
            text: "So arrays need wrapping, and the wrap is cheap enough not to think about:",
          },
          {
            type: "code",
            language: "js",
            code: "a.isSubsetOf(new Set([1, 2, 3, 4])); // true",
          },
          {
            type: "p",
            text: "The pleasant consequence of the set-like contract is that a `Map` satisfies it - `size`, `has` and `keys` are all there - so you can compare a Set against a Map's keys directly without materialising them:",
          },
          {
            type: "code",
            language: "js",
            code: "const required = new Set([\"id\", \"email\"]);\nconst record = new Map([\n  [\"id\", 7],\n  [\"email\", \"a@b.c\"],\n  [\"name\", \"Ada\"],\n]);\n\nrequired.isSubsetOf(record); // true - compares against record's keys",
          },
          {
            type: "p",
            text: "Any object you write yourself with those three members works too, which is the intended extension point for custom collection types.",
          },
        ],
      },
      {
        heading: "How values are compared",
        blocks: [
          {
            type: "p",
            text: "Set membership uses SameValueZero, the same algorithm `Set` and `Map` have always used. Practically:",
          },
          {
            type: "list",
            items: [
              "`NaN` equals `NaN`, so a set containing `NaN` behaves sanely.",
              "`0` and `-0` are the same member.",
              "Everything else is strict equality, which means **objects compare by identity**.",
            ],
          },
          {
            type: "p",
            text: "That last point is the one that quietly ruins comparisons of sets of objects:",
          },
          {
            type: "code",
            language: "js",
            code: "const a = new Set([{ id: 1 }]);\nconst b = new Set([{ id: 1 }]);\n\nsetsEqual(a, b); // false - two distinct object references",
          },
          {
            type: "p",
            text: "There is no built-in structural comparison, and adding one is not a small ask - you would need a canonical key per value. The pragmatic approach is to compare sets of primitive keys and keep the objects in a `Map` beside them:",
          },
          {
            type: "code",
            language: "js",
            code: "const byId = new Map(users.map((u) => [u.id, u]));\nconst incoming = new Set(payload.map((u) => u.id));\nconst existing = new Set(byId.keys());\n\nconst added = incoming.difference(existing);\nconst removed = existing.difference(incoming);\nconst unchanged = incoming.intersection(existing);",
          },
          {
            type: "p",
            text: "That diff-by-id shape is by far the most common real use of these methods, and it sidesteps identity comparison entirely.",
          },
        ],
      },
      {
        heading: "One asymmetry worth knowing",
        blocks: [
          {
            type: "p",
            text: "`union`, `intersection` and the rest return a new `Set` whose insertion order follows the receiver first, then the argument. That matters if you iterate the result, and it means `a.union(b)` and `b.union(a)` contain the same members in a different order. Set equality, being order-independent, is unaffected - but `JSON.stringify([...a])` comparisons are not, which is one more reason not to use stringification as an equality test.",
          },
        ],
      },
      {
        heading: "The short version",
        blocks: [
          {
            type: "list",
            items: [
              "Equality: `a.size === b.size && a.isSubsetOf(b)`. There is no built-in `equals`.",
              "Strict subset: `a.size < b.size && a.isSubsetOf(b)`.",
              "Arguments must be set-like (`size`, `has`, `keys`) - arrays throw, `Map` works.",
              "Membership is SameValueZero, so objects compare by reference. Diff by id instead.",
              "Baseline since June 2024; Node 22+.",
            ],
          },
          {
            type: "p",
            text: "If you want the producing half of this - union, intersection, difference and symmetricDifference with the performance notes - that is in the [guide to the JavaScript Set methods](/blog/javascript-set-methods-union-intersection-difference).",
          },
        ],
      },
    ],
  },
  {
    slug: "promise-withresolvers-practical-guide",
    title: "Promise.withResolvers(): The Escape Hatch for Promises You Resolve Later",
    description:
      "Promise.withResolvers() is now widely available. A practical guide to what it replaces, where it genuinely helps, and the two places it will quietly hurt you.",
    datePublished: "2026-09-22",
    readingMinutes: 9,
    content: [
      {
        blocks: [
          {
            type: "p",
            text: "There is a pattern almost every JavaScript codebase has a version of: you need a promise now, but the thing that settles it happens somewhere else entirely — an event listener, a message handler, a callback from a library you do not control.",
          },
          {
            type: "p",
            text: "For years the only way to write that was the *deferred* trick: declare two variables, construct a promise, and reach into the executor to smuggle `resolve` and `reject` back out. `Promise.withResolvers()` is the standard version of that trick, and as of September 2026 it has crossed into *widely available* on the Baseline scale — supported since Chrome 119, Edge 119, Firefox 121 and Safari 17.4.",
          },
        ],
      },
      {
        heading: "The pattern it replaces",
        blocks: [
          {
            type: "p",
            text: "Here is the shape you have almost certainly written:",
          },
          {
            type: "code",
            language: "javascript",
            code: "let resolve;\nlet reject;\n\nconst promise = new Promise((res, rej) => {\n  resolve = res;\n  reject = rej;\n});\n\n// ...somewhere far away\nsocket.addEventListener('message', (e) => resolve(e.data));",
          },
          {
            type: "p",
            text: "It works, but it is genuinely awkward. The two variables are declared with `let` because they must be, so they are mutable forever. They are typed as possibly-undefined in TypeScript even though you know the executor runs synchronously. And the whole thing takes six lines to express one idea.",
          },
          {
            type: "p",
            text: "The replacement is one line:",
          },
          {
            type: "code",
            language: "javascript",
            code: "const { promise, resolve, reject } = Promise.withResolvers();\n\nsocket.addEventListener('message', (e) => resolve(e.data));",
          },
          {
            type: "p",
            text: "Three `const` bindings, no mutation, no undefined-until-proven-otherwise. `Promise.withResolvers()` returns a plain object with exactly those three properties. That is the entire API.",
          },
        ],
      },
      {
        heading: "Where it actually earns its place",
        blocks: [
          {
            type: "p",
            text: "The method is small enough that the interesting question is not how it works but when reaching for it is the right call. Four cases come up repeatedly.",
          },
          {
            type: "p",
            text: "**Bridging an event-based API to async/await.** Anything where the resolution arrives through a listener rather than a return value — WebSockets, `postMessage`, a legacy library that takes a callback.",
          },
          {
            type: "code",
            language: "javascript",
            code: "function waitForWorkerReady(worker) {\n  const { promise, resolve, reject } = Promise.withResolvers();\n\n  worker.addEventListener('message', function onMessage(e) {\n    if (e.data?.type === 'ready') {\n      worker.removeEventListener('message', onMessage);\n      resolve(e.data.payload);\n    }\n  }, { once: false });\n\n  worker.addEventListener('error', reject, { once: true });\n\n  return promise;\n}",
          },
          {
            type: "p",
            text: "**A queue of pending requests keyed by id.** This is where it shines most, because the resolver has to survive in a data structure until a matching response arrives — exactly the case the old deferred pattern handled worst.",
          },
          {
            type: "code",
            language: "javascript",
            code: "const pending = new Map();\n\nexport function request(method, params) {\n  const id = crypto.randomUUID();\n  const { promise, resolve, reject } = Promise.withResolvers();\n\n  pending.set(id, { resolve, reject });\n  socket.send(JSON.stringify({ id, method, params }));\n\n  return promise;\n}\n\nsocket.addEventListener('message', (e) => {\n  const msg = JSON.parse(e.data);\n  const entry = pending.get(msg.id);\n  if (!entry) return;\n\n  pending.delete(msg.id);\n  if (msg.error) entry.reject(new Error(msg.error));\n  else entry.resolve(msg.result);\n});",
          },
          {
            type: "p",
            text: "**A one-shot latch.** Something that many callers await and one caller opens — a config load, an auth handshake, a feature-flag fetch.",
          },
          {
            type: "code",
            language: "javascript",
            code: "const ready = Promise.withResolvers();\n\nexport const whenReady = () => ready.promise;\nexport const markReady = (value) => ready.resolve(value);",
          },
          {
            type: "p",
            text: "Note that calling `resolve` a second time is a harmless no-op — a promise settles once and ignores everything after — so a latch built this way is naturally idempotent without any guard of your own.",
          },
          {
            type: "p",
            text: "**Tests that need to control timing.** Being able to hold a promise open, assert on the loading state, and then resolve it on your own schedule is far cleaner than racing a timer.",
          },
        ],
      },
      {
        heading: "Two places it will quietly hurt you",
        blocks: [
          {
            type: "p",
            text: "This is the part most introductions skip, and both problems come from the same root cause: the promise and the code that settles it are no longer in the same place.",
          },
          {
            type: "p",
            text: "**Unhandled rejections get harder to trace.** With `new Promise(executor)`, a throw inside the executor automatically rejects the promise. With `withResolvers()` there is no executor, so a throw in your surrounding code does *not* reject anything — it propagates normally and leaves the promise pending forever. Any caller awaiting it hangs silently, with no error, no timeout and no stack trace pointing at the cause.",
          },
          {
            type: "code",
            language: "javascript",
            code: "// The bug: setup throws, the promise is never settled,\n// and every awaiting caller hangs forever.\nfunction connect() {\n  const { promise, resolve, reject } = Promise.withResolvers();\n\n  const socket = openSocket();   // throws\n  socket.onopen = () => resolve(socket);\n\n  return promise;\n}\n\n// The fix: settle it yourself.\nfunction connectSafely() {\n  const { promise, resolve, reject } = Promise.withResolvers();\n\n  try {\n    const socket = openSocket();\n    socket.onopen = () => resolve(socket);\n    socket.onerror = () => reject(new Error('socket failed'));\n  } catch (err) {\n    reject(err);\n  }\n\n  return promise;\n}",
          },
          {
            type: "p",
            text: "**Nobody owns the timeout.** A deferred promise has no inherent lifetime. In the request-queue example above, if a response never arrives, that entry sits in the `Map` forever and the caller waits forever. The old executor pattern had the same flaw, but the ergonomics of `withResolvers()` make the pattern attractive enough that you will use it in more places — so the leak shows up in more places too.",
          },
          {
            type: "p",
            text: "The fix is to give every deferred promise an owner and a deadline. `AbortSignal.timeout()` pairs with this well:",
          },
          {
            type: "code",
            language: "javascript",
            code: "function requestWithTimeout(method, params, ms = 10000) {\n  const { promise, resolve, reject } = Promise.withResolvers();\n  const id = crypto.randomUUID();\n  const signal = AbortSignal.timeout(ms);\n\n  signal.addEventListener('abort', () => {\n    pending.delete(id);\n    reject(signal.reason);\n  }, { once: true });\n\n  pending.set(id, { resolve, reject });\n  socket.send(JSON.stringify({ id, method, params }));\n\n  return promise;\n}",
          },
          {
            type: "p",
            text: "I wrote about the signal side of this separately in the guides on [AbortController and AbortSignal](/blog/abortcontroller-abortsignal-practical-guide) and [AbortSignal.timeout and AbortSignal.any](/blog/abortsignal-timeout-any-request-timeouts).",
          },
        ],
      },
      {
        heading: "When not to use it",
        blocks: [
          {
            type: "p",
            text: "The honest trade-off: `Promise.withResolvers()` makes a pattern more pleasant to write, and that pattern is one you should mostly be avoiding.",
          },
          {
            type: "p",
            text: "If the async work is already promise-shaped, `new Promise()` with a real executor is *better*, not worse — it keeps creation and settlement in one lexically scoped place, and it converts throws into rejections for free. If you are wrapping a callback API in a function that returns immediately, the executor form is still the right answer:",
          },
          {
            type: "code",
            language: "javascript",
            code: "// Still the better shape — don't 'upgrade' this.\nconst readFile = (path) =>\n  new Promise((resolve, reject) => {\n    fs.readFile(path, (err, data) => (err ? reject(err) : resolve(data)));\n  });",
          },
          {
            type: "p",
            text: "`withResolvers()` is for the genuinely harder case where the resolver must outlive the function that created it. Used there it is a clear improvement. Used as a blanket replacement for `new Promise()`, it scatters your settlement logic across a file and throws away the automatic error handling the executor gave you.",
          },
        ],
      },
      {
        heading: "Support and fallback",
        blocks: [
          {
            type: "p",
            text: "Baseline-wise it went newly available in March 2024 and reached widely available in September 2026, which means it is now safe in ordinary browser code without a polyfill for most audiences. Node has supported it since v22.",
          },
          {
            type: "p",
            text: "If you still need to support something older, the polyfill is four lines and needs no feature detection beyond the existence check:",
          },
          {
            type: "code",
            language: "javascript",
            code: "if (typeof Promise.withResolvers !== 'function') {\n  Promise.withResolvers = function withResolvers() {\n    let resolve, reject;\n    const promise = new this((res, rej) => {\n      resolve = res;\n      reject = rej;\n    });\n    return { promise, resolve, reject };\n  };\n}",
          },
          {
            type: "p",
            text: "Note the `new this(...)` rather than `new Promise(...)` — that is what the spec does, and it keeps the method working on Promise subclasses.",
          },
        ],
      },
      {
        heading: "The short version",
        blocks: [
          {
            type: "p",
            text: "Use `Promise.withResolvers()` when the thing that settles the promise lives somewhere the executor cannot reach — an event listener, a message router, a map of pending requests. Keep `new Promise()` when it can.",
          },
          {
            type: "p",
            text: "And whenever you reach for it, write down two things at the same time: what rejects this, and what times it out. The method removes the boilerplate; it does not remove the responsibility that the boilerplate was hiding.",
          },
        ],
      },
    ],
  },
  {
    slug: "import-text-modules-javascript",
    title: "Import Text: Loading Text Files as Modules in JavaScript",
    description:
      "The TC39 import-text proposal reached Stage 3. What it does, how it differs from JSON modules and bundler loaders, and why it is a smaller feature than it looks.",
    datePublished: "2026-09-23",
    readingMinutes: 8,
    content: [
      {
        blocks: [
          {
            type: "p",
            text: "Every JavaScript project eventually accumulates a folder of text that is not code. SQL queries. GraphQL documents. Shader source. Prompt templates. Email bodies. License headers. None of it is JavaScript, all of it needs to end up in a JavaScript string, and the ways we currently get it there are all slightly unsatisfying.",
          },
          {
            type: "p",
            text: "The **import text** proposal, which advanced to Stage 3 in 2026, gives the language a standard answer. It is a small feature with an outsized effect on a very specific kind of daily friction, and it is worth understanding precisely because it is easy to overestimate what it does.",
          },
        ],
      },
      {
        heading: "What we do today, and why each option annoys us",
        blocks: [
          {
            type: "p",
            text: "There are roughly four existing approaches, and each one trades away something you would rather keep.",
          },
          {
            type: "list",
            items: [
              "**Inline template literals.** Zero tooling, but you lose syntax highlighting, formatting, and any chance of a linter understanding the embedded language. A 200-line SQL query inside a `.js` file is nobody's idea of maintainable.",
              "**Bundler loaders.** Webpack's `raw-loader`, Vite's `?raw` suffix, esbuild's `text` loader. They work well, but they are bundler-specific syntax inside your source files, which means the same file cannot be run by Node or a different bundler without changes.",
              "**Runtime file reads.** `readFileSync` gets you the string, but it is synchronous I/O at module scope, it needs path resolution relative to the module, and it does not work in a browser at all.",
              "**A build step that generates JS.** Reliable, and the worst developer experience of the four: an extra pipeline stage between editing a file and seeing the change.",
            ],
          },
          {
            type: "p",
            text: "What all four have in common is that the language itself has no opinion. Each ecosystem invented its own convention, and the conventions do not travel.",
          },
        ],
      },
      {
        heading: "What import text actually does",
        blocks: [
          {
            type: "p",
            text: "It builds on import attributes, the same mechanism that powers JSON modules. You declare the type of the thing you are importing, and the host gives you back a module whose default export is a string.",
          },
          {
            type: "code",
            language: "javascript",
            code: 'import query from "./queries/active-users.sql" with { type: "text" };\n\nconsole.log(typeof query); // "string"',
          },
          {
            type: "p",
            text: "And the dynamic form, which is the one you are more likely to reach for in practice, since text assets are frequently optional or lazily needed:",
          },
          {
            type: "code",
            language: "javascript",
            code: 'const { default: template } = await import("./templates/welcome.txt", {\n  with: { type: "text" },\n});',
          },
          {
            type: "p",
            text: "That is essentially the whole feature. The file contents become a string, decoded as UTF-8, exposed as the default export. There are no named exports, no parsing, no interpretation of the content whatsoever.",
          },
        ],
      },
      {
        heading: "Why the attribute is mandatory",
        blocks: [
          {
            type: "p",
            text: "The `with { type: \"text\" }` clause is not optional syntax sugar, and the reason is the same security argument that shaped JSON modules.",
          },
          {
            type: "p",
            text: "Without it, the interpretation of an imported file would depend on the server's `Content-Type` response header. A server that started returning `text/javascript` for something you expected to be inert text would turn a data import into code execution. Requiring the importer to state the expected type up front means the check runs on your side: if the host cannot honour the declared type, the import fails rather than quietly doing something else.",
          },
          {
            type: "p",
            text: "This is the same design I covered when writing about [JSON modules and import attributes](/blog/json-modules-import-attributes) — the attribute is a caller-side assertion, not a hint.",
          },
        ],
      },
      {
        heading: "The part people get wrong: this is not a replacement for loaders",
        blocks: [
          {
            type: "p",
            text: "It is tempting to read this as \"bundler text loaders are now obsolete\". They are not, and the gap is worth being precise about.",
          },
          {
            type: "p",
            text: "A bundler loader is a transformation pipeline. It can minify the text, strip comments, run a preprocessor, inline other files, or emit the content as a separate asset with a hashed URL. Import text does none of that. It hands you bytes decoded as UTF-8 and stops.",
          },
          {
            type: "p",
            text: "What it genuinely replaces is the *trivial* case — the one where you were reaching for `?raw` purely to get a string, with no transformation. That is a large share of real usage, but not all of it. If your loader configuration does anything beyond reading the file, it stays.",
          },
        ],
      },
      {
        heading: "Encoding and the edge cases worth knowing",
        blocks: [
          {
            type: "p",
            text: "A few practical details that will save you a confusing afternoon.",
          },
          {
            type: "list",
            items: [
              "The content is decoded as **UTF-8**. There is no encoding option. A Latin-1 file will import, and it will be wrong.",
              "Binary files are not a use case. If the bytes are not valid UTF-8 you get replacement characters, not an error you can act on.",
              "There is exactly one export, the default. You cannot destructure named exports out of a text module, because there is nothing to name.",
              "Module caching applies as it does everywhere else — importing the same text file from ten modules reads it once.",
              "Line endings come through as they are in the file. If you check in CRLF and your assertions expect LF, that is now a runtime concern rather than a build-time one.",
            ],
          },
        ],
      },
      {
        heading: "Where it fits with the rest of the module story",
        blocks: [
          {
            type: "p",
            text: "Import text is the third piece of a pattern that has been assembling for a few years. Import attributes gave us a way to declare intent. JSON modules used that to make structured data importable. Import text does the same for unstructured data. The same machinery is what makes [deferred module evaluation](/blog/import-defer-lazy-module-evaluation) composable with these — you can defer a module that pulls in a large text asset and pay the cost only when it is first touched.",
          },
          {
            type: "p",
            text: "The direction is clear enough: the module system is slowly absorbing the jobs that build tooling took on because the language had nothing to say. That does not eliminate build tooling, but it does shrink the surface area where every project has to make its own choices.",
          },
        ],
      },
      {
        heading: "Should you use it yet?",
        blocks: [
          {
            type: "p",
            text: "Stage 3 means the specification is considered complete and implementations are expected, not that it is available everywhere today. Check your target runtimes before adopting it in production, and remember that bundlers may need to understand the syntax even if the runtime does.",
          },
          {
            type: "p",
            text: "Where it is worth planning for: anywhere you currently have bundler-specific import syntax purely to load a string. Migrating that to `with { type: \"text\" }` makes the file portable across runtimes and bundlers, which is the actual win here — not saving a character, but removing a build-tool dependency from your source code.",
          },
          {
            type: "p",
            text: "Where it is not worth chasing: if your text loading already works and is confined to one bundler you have no intention of leaving, this changes nothing for you. It is a standardisation win, not a capability win, and there is no shame in waiting for it to become boring.",
          },
        ],
      },
    ],
  },
  {
    slug: "css-scope-practical-guide",
    title: "CSS @scope Is Baseline: A Practical Guide for React Developers",
    description:
      "@scope became Baseline in March 2026. What it actually solves, how scoping roots and limits work, the donut problem, and whether it replaces CSS Modules in a React app.",
    datePublished: "2026-09-30",
    readingMinutes: 10,
    content: [
      {
        blocks: [
          {
            type: "p",
            text: "Scoping CSS to a component has been a solved problem in React for a decade \u2014 just not by CSS. We solved it with build tooling: CSS Modules hashing class names, styled-components generating them at runtime, Tailwind sidestepping the question entirely by never writing component CSS in the first place.",
          },
          {
            type: "p",
            text: "As of March 2026, CSS can do it natively. `@scope` reached Baseline newly-available status when Firefox 146 shipped support, joining Chrome, Edge and Safari. That makes it worth a serious look rather than a bookmark.",
          },
          {
            type: "p",
            text: "This is a practical walkthrough: what the syntax does, the one genuinely novel capability it has that no preprocessor could give you, the proximity rule that will surprise you, and an honest answer to whether you should replace CSS Modules with it in a React codebase.",
          },
        ],
      },
      {
        heading: "The basic form",
        blocks: [
          {
            type: "p",
            text: "`@scope` takes a scoping root \u2014 a selector identifying the element where the styles begin to apply \u2014 and everything inside the block matches only within that subtree.",
          },
          {
            type: "code",
            language: "css",
            code: "@scope (.card) {\n  img {\n    border-radius: 8px;\n    aspect-ratio: 16 / 9;\n  }\n\n  h2 {\n    font-size: 1.25rem;\n    margin-block: 0 0.5rem;\n  }\n}",
          },
          {
            type: "p",
            text: "Those bare `img` and `h2` selectors only match inside a `.card`. No prefix, no class on the child, no BEM. If you have ever written `.card__title` purely so the rule would not leak, this is the feature that deletes that naming convention.",
          },
          {
            type: "p",
            text: "Inside a scope, `:scope` refers to the root element itself, and a leading `&` works the way nesting taught you to expect:",
          },
          {
            type: "code",
            language: "css",
            code: "@scope (.card) {\n  :scope {\n    display: grid;\n    gap: 0.75rem;\n    padding: 1rem;\n  }\n\n  & > footer {\n    border-top: 1px solid canvastext;\n  }\n}",
          },
        ],
      },
      {
        heading: "The part that is genuinely new: scoping limits",
        blocks: [
          {
            type: "p",
            text: "The second argument is where `@scope` does something no preprocessor ever could. A scoping limit defines where the scope stops \u2014 creating a shaped region rather than a whole subtree.",
          },
          {
            type: "code",
            language: "css",
            code: "@scope (.article) to (.comments) {\n  a {\n    color: rebeccapurple;\n    text-underline-offset: 2px;\n  }\n}",
          },
          {
            type: "p",
            text: "Links inside `.article` are styled. Links inside `.comments`, which is nested within the article, are not. The scope applies from the root down and switches off at the limit boundary.",
          },
          {
            type: "p",
            text: "This is the so-called donut scope, and it is worth dwelling on because it solves a problem that was previously genuinely awkward. Think of any component that renders content it does not own \u2014 a layout wrapping a CMS body, a comment thread inside an article, a slot rendering arbitrary children, a third-party embed. The old solution was a defensive cascade of `:not()` selectors or a reset class, both of which were fragile in different ways.",
          },
          {
            type: "code",
            language: "css",
            code: "/* Style the shell, leave user content alone */\n@scope (.editor-chrome) to (.user-content) {\n  button {\n    font: inherit;\n    padding: 0.4rem 0.8rem;\n  }\n}",
          },
          {
            type: "p",
            text: "One caveat that catches people: the limit is exclusive of its own subtree but the limit element is itself outside the scope. You cannot style `.comments` from inside that block \u2014 only its ancestors up to the root.",
          },
        ],
      },
      {
        heading: "Proximity: the new tiebreaker in the cascade",
        blocks: [
          {
            type: "p",
            text: "This is the behaviour most likely to surprise you, because it changes a rule you have relied on for years. When two scoped rules have identical specificity, the winner is the one whose scoping root is *closer* in the DOM to the matched element \u2014 not the one that comes later in the stylesheet.",
          },
          {
            type: "code",
            language: "css",
            code: "@scope (.theme-light) {\n  p { color: #111; }\n}\n\n@scope (.theme-dark) {\n  p { color: #eee; }\n}",
          },
          {
            type: "p",
            text: "With a `.theme-dark` nested inside a `.theme-light`, paragraphs inside the dark region come out light-on-dark, even though `.theme-light` could equally have matched and the source order does not favour it. Proximity is checked after specificity and before source order.",
          },
          {
            type: "p",
            text: "In practice this is usually what you want \u2014 the nearest enclosing context wins, which is how component authors think anyway. But it is a real addition to the cascade, and if you debug CSS by counting specificity and scanning source order, add a third question to your list.",
          },
        ],
      },
      {
        heading: "Using it in React",
        blocks: [
          {
            type: "p",
            text: "The interesting property for React is that `@scope` works with a plain style element inside your component, which means the scoping root can be the component instance rather than a class you have to invent.",
          },
          {
            type: "code",
            language: "jsx",
            code: "function Card({ title, children }) {\n  return (\n    <div className=\"card\">\n      <style>{cardCss}</style>\n      <h2>{title}</h2>\n      <div className=\"card-body\">{children}</div>\n    </div>\n  );\n}",
          },
          {
            type: "p",
            text: "There is a neater trick: an implicit scope. Omit the root selector entirely and the scope root becomes the parent of the style element itself.",
          },
          {
            type: "code",
            language: "css",
            code: "@scope {\n  :scope {\n    display: grid;\n    gap: 0.5rem;\n  }\n\n  h2 {\n    font-size: 1.25rem;\n  }\n}",
          },
          {
            type: "p",
            text: "Dropped into a component, that stylesheet scopes itself to wherever it lands \u2014 no class name, no hash, no build step. It is the closest CSS has come to the ergonomics of scoped styles in a single-file component.",
          },
          {
            type: "p",
            text: "Before you reach for it everywhere, though, note the cost: a style element per rendered instance is a lot of duplicated CSS if you render two hundred cards, and React will not deduplicate it for you. Implicit scope is excellent for one-off layout regions and page shells. It is the wrong tool for a list item.",
          },
        ],
      },
      {
        heading: "Should it replace CSS Modules?",
        blocks: [
          {
            type: "p",
            text: "Mostly no, and it is worth being clear about why rather than joining the it-replaces-your-build-tool enthusiasm.",
          },
          {
            type: "list",
            items: [
              "CSS Modules guarantee isolation at build time. `@scope` isolates by DOM position at runtime. If a child component happens to render an `img` inside your `.card`, your scoped `img` rule styles it \u2014 the scope contains descendants, not just your own markup. That is leakage of a different shape, not the absence of leakage.",
              "CSS Modules give you dead-code elimination and a compile error when you reference a class that does not exist. `@scope` gives you neither.",
              "Specificity behaviour differs in a way that matters: the scoping root does not add specificity to the inner selectors, so a bare `img` inside a scope still has specificity 0-0-1 and loses to any single class elsewhere. People expect scoping to strengthen a rule. It does not.",
            ],
          },
          {
            type: "p",
            text: "Where `@scope` genuinely wins is the set of problems CSS Modules never addressed: styling markup you do not control, carving a hole in your own styles for injected content, and theming by proximity. Those are real and previously painful.",
          },
          {
            type: "p",
            text: "So the useful framing is additive rather than replacing. Keep CSS Modules or Tailwind for component styling in a build-tooled React app. Reach for `@scope` when you need a donut, when you are styling CMS or third-party output, or when you want a stylesheet that travels with a fragment of markup and cannot rely on a build step at all.",
          },
        ],
      },
      {
        heading: "The support caveat that still applies",
        blocks: [
          {
            type: "p",
            text: "Baseline newly-available means current stable versions of every major browser support it. It does not mean every browser your users have. A meaningful share of real traffic runs on versions that predate March 2026, and there is no polyfill worth using because the cascade behaviour cannot be faithfully reproduced.",
          },
          {
            type: "p",
            text: "The good news is that `@scope` degrades cleanly in one direction and badly in another. If the scoped rules are enhancements \u2014 spacing, colour, radius \u2014 an unsupporting browser drops the whole block and gets unstyled-but-functional output. If you rely on a scoping *limit* to prevent styles applying somewhere, an unsupporting browser drops the block entirely rather than applying it too widely, which is the safe failure. But if you rely on proximity to resolve a theme conflict, older browsers fall back to source order and you get the wrong theme.",
          },
          {
            type: "p",
            text: "Feature-detect with `@supports at-rule(@scope)` where the difference is load-bearing, and treat proximity-dependent theming as the one pattern to hold back on for another year.",
          },
        ],
      },
      {
        heading: "Worth learning now",
        blocks: [
          {
            type: "p",
            text: "`@scope` is not the feature that deletes your build step, whatever the headlines said in March. It is something more specific and more durable: the first native answer to the question of where a style stops applying, including the case where the thing you want to exclude is nested inside the thing you want to style.",
          },
          {
            type: "p",
            text: "That case used to require either a naming convention you enforced by hand or a selector you were slightly afraid of. Now it is two selectors and an at-rule. Like the [Popover API and CSS anchor positioning](/blog/popover-api-css-anchor-positioning), it is a piece of the platform quietly absorbing a job we had been doing in JavaScript and tooling \u2014 and the sooner you know its shape, the sooner you stop reaching for the old workaround out of habit.",
          },
        ],
      },
    ],
  },
  {
    slug: "abortsignal-timeout-is-not-a-function-fix",
    title:
      "Fixing \"AbortSignal.timeout is not a function\" (and AbortSignal.any): Causes, Checks and Fallbacks",
    description:
      "Why AbortSignal.timeout and AbortSignal.any throw \"is not a function\" in old runtimes, Jest/jsdom and TypeScript - and how to diagnose and fix each case.",
    datePublished: "2026-10-01",
    readingMinutes: 7,
    content: [
      {
        blocks: [
          {
            type: "p",
            text: "You copy the modern one-liner for a request timeout, run it, and get this instead of a response:",
          },
          {
            type: "code",
            language: "text",
            code: "TypeError: AbortSignal.timeout is not a function\nTypeError: AbortSignal.any is not a function",
          },
          {
            type: "p",
            text: "The code is not wrong. `AbortSignal.timeout()` and `AbortSignal.any()` are both standard, and both are covered in [AbortSignal.timeout() and AbortSignal.any(): request timeouts without the setTimeout dance](/blog/abortsignal-timeout-any-request-timeouts). The error means the `AbortSignal` your code is actually talking to is older than the one you wrote against. This post is about finding out *which* one that is, and what to do about it.",
          },
        ],
      },
      {
        heading: "Where each method shipped",
        blocks: [
          {
            type: "p",
            text: "The two methods arrived years apart, which is why it is common to have one and not the other. These are the first versions with support, per MDN's compatibility data:",
          },
          {
            type: "list",
            items: [
              "**AbortSignal.timeout()** - Chrome and Edge 103, Firefox 100, Safari 16, Node.js 17.3 (backported to 16.14).",
              "**AbortSignal.any()** - Chrome and Edge 116, Firefox 124, Safari 17.4, Node.js 20.3 (backported to 18.17).",
            ],
          },
          {
            type: "p",
            text: "So the classic case for `any is not a function` is Node 18 before 18.17, or an iPhone that has not updated past iOS 17.3. For `timeout is not a function` it is Node 16 before 16.14, or a browser from before mid-2022.",
          },
          {
            type: "p",
            text: "One subtle extra: Chrome and Edge 103 to 123 do have `AbortSignal.timeout()`, but abort with an `AbortError` instead of a `TimeoutError`. If your code checks `err.name === 'TimeoutError'` and users on those versions never hit that branch, that is why.",
          },
        ],
      },
      {
        heading: "The usual suspects",
        blocks: [
          {
            type: "list",
            items: [
              "**An old Node on the server or in CI.** Your laptop runs Node 22, the Docker base image or CI runner pins Node 16 or an early 18. Same code, different `AbortSignal`.",
              "**Jest's jsdom environment.** With `testEnvironment: 'jsdom'`, tests use jsdom's `AbortSignal`, not Node's - even if Node itself is new. jsdom added `timeout()` in 22.1.0 and `any()` in 26.0.0. Jest 29's `jest-environment-jsdom` depends on jsdom 20, which has neither; Jest 30's depends on jsdom 26, which has both. This is the most common cause of tests failing while the app works.",
              "**React Native.** Hermes and the React Native globals do not track the browser platform closely. Depending on your version, either method may be missing. Feature-detect rather than assume.",
              "**Older Electron.** The renderer has the `AbortSignal` of its bundled Chromium, the main process has the one of its bundled Node. Check `process.versions.chrome` and `process.versions.node`, not the Electron version number.",
              "**Long-tail browsers.** Embedded webviews, kiosks and devices stuck on an old OS version are where the real users with this error live.",
            ],
          },
        ],
      },
      {
        heading: "Not the same bug: \"Property 'timeout' does not exist on type\"",
        blocks: [
          {
            type: "p",
            text: "If the error comes from the compiler rather than at runtime, it is a typings problem, not a missing feature:",
          },
          {
            type: "code",
            language: "text",
            code: "error TS2339: Property 'timeout' does not exist on type\n  '{ new (): AbortSignal; prototype: AbortSignal; abort(reason?: any): AbortSignal; }'.",
          },
          {
            type: "p",
            text: "TypeScript is reading an old declaration of `AbortSignal` - from an old TypeScript's `lib.dom.d.ts`, or an old `@types/node`. Upgrade TypeScript and `@types/node`, and make sure the right libs are included. For browser code, `DOM` must be in `lib`:",
          },
          {
            type: "code",
            language: "json",
            code: "{\n  \"compilerOptions\": {\n    \"target\": \"ES2022\",\n    \"lib\": [\"ES2022\", \"DOM\", \"DOM.Iterable\"]\n  }\n}",
          },
          {
            type: "p",
            text: "For Node-only projects, keep `@types/node` matched to the Node major you run. The reverse trap matters too: new typings will happily compile `AbortSignal.any()` for a runtime that does not have it. Types describe the API, not your deployment.",
          },
        ],
      },
      {
        heading: "Diagnose in thirty seconds",
        blocks: [
          {
            type: "p",
            text: "Print what you actually have, in the environment that fails - the test file, the server entry point, the page:",
          },
          {
            type: "code",
            language: "js",
            code: "console.log('timeout:', typeof AbortSignal.timeout)\nconsole.log('any:', typeof AbortSignal.any)\nif (typeof process !== 'undefined' && process.versions) {\n  console.log('node:', process.version, 'chrome:', process.versions.chrome)\n} else {\n  console.log('ua:', navigator.userAgent)\n}",
          },
          {
            type: "p",
            text: "If Node is new but `timeout` is `undefined`, you are inside a test environment that replaced the global. If the version itself is old, the fix is an upgrade.",
          },
        ],
      },
      {
        heading: "Fix 1: upgrade the runtime",
        blocks: [
          {
            type: "p",
            text: "This is the right fix whenever you control the runtime. Every Node release line that is still supported has both methods, so bump the `node` version in your Dockerfile, CI config, `.nvmrc` and `engines` field together. For Jest, either upgrade to Jest 30 with its matching `jest-environment-jsdom`, or run tests that do not touch the DOM in the Node environment:",
          },
          {
            type: "code",
            language: "js",
            code: "/**\n * @jest-environment node\n */\n\ntest('times out slow requests', async () => {\n  // AbortSignal here is Node's, not jsdom's\n})",
          },
          {
            type: "p",
            text: "Vitest uses whatever `jsdom` version is installed in your project, so upgrading that package directly is usually enough.",
          },
        ],
      },
      {
        heading: "Fix 2: a small feature-detected fallback",
        blocks: [
          {
            type: "p",
            text: "When you cannot control the runtime - a browser, a phone, a customer's server - wrap the call. Use the native method when it exists and fall back to `AbortController` plus `setTimeout` when it does not. Abort with a `DOMException` named `TimeoutError`, so the rest of your code can tell a timeout from a cancel exactly as it would with the real thing:",
          },
          {
            type: "code",
            language: "js",
            code: "export function timeoutSignal(ms) {\n  if (typeof AbortSignal.timeout === 'function') {\n    return AbortSignal.timeout(ms)\n  }\n  const controller = new AbortController()\n  const timer = setTimeout(() => {\n    controller.abort(new DOMException('The operation timed out.', 'TimeoutError'))\n  }, ms)\n  // Node: do not keep the process alive just for this timer\n  if (timer && typeof timer.unref === 'function') timer.unref()\n  return controller.signal\n}",
          },
          {
            type: "p",
            text: "In runtimes so old that `abort()` ignores its argument (before Chrome 98, Firefox 97, Safari 15.4, Node 16.14), you will get a plain `AbortError` whatever you pass - handle both names if you support those.",
          },
          {
            type: "p",
            text: "**Clear the timer when you can.** The native timeout needs no cleanup, but a fallback timer keeps running after the request finishes. If the operation is long-lived or you create many signals, return a cleanup function alongside the signal and call it in a `finally`:",
          },
          {
            type: "code",
            language: "js",
            code: "export function timeoutWithClear(ms) {\n  const controller = new AbortController()\n  const timer = setTimeout(() => {\n    controller.abort(new DOMException('The operation timed out.', 'TimeoutError'))\n  }, ms)\n  return { signal: controller.signal, clear: () => clearTimeout(timer) }\n}\n\nconst t = timeoutWithClear(5000)\ntry {\n  const res = await fetch(url, { signal: t.signal })\n} finally {\n  t.clear()\n}",
          },
          {
            type: "p",
            text: "The fallback for `any()` follows the same idea: one controller, an `abort` listener on each input, and the winning signal's `reason` passed through.",
          },
          {
            type: "code",
            language: "js",
            code: "export function anySignal(signals) {\n  if (typeof AbortSignal.any === 'function') {\n    return AbortSignal.any(signals)\n  }\n  const list = Array.from(signals)\n  const controller = new AbortController()\n\n  for (const s of list) {\n    if (s.aborted) {\n      controller.abort(s.reason)\n      return controller.signal\n    }\n  }\n\n  function onAbort(event) {\n    cleanup()\n    controller.abort(event.target.reason)\n  }\n  function cleanup() {\n    for (const s of list) s.removeEventListener('abort', onAbort)\n  }\n\n  for (const s of list) s.addEventListener('abort', onAbort)\n  return controller.signal\n}",
          },
          {
            type: "p",
            text: "The honest limitation: if none of the inputs ever aborts, the listeners stay attached. The native method uses weak references so a combined signal can be collected; this one cannot. That is fine per request, but do not combine a forever-living signal (an app-wide shutdown signal, say) with thousands of short ones through the fallback.",
          },
        ],
      },
      {
        heading: "Polyfill or wrapper?",
        blocks: [
          {
            type: "p",
            text: "You can assign these functions onto `AbortSignal` as a polyfill so existing code just works. In an application you own, that is reasonable - load it once, before anything else, and only define the method when it is missing. In a library, do not patch globals; export a wrapper like the ones above so you never fight the host app's own polyfill.",
          },
          {
            type: "p",
            text: "And remember a polyfill only fixes the method. It cannot make an old `fetch` implementation honor a signal it never supported, and it will not change what Chrome 103 to 123 throws from its own native timeout.",
          },
        ],
      },
      {
        heading: "Checklist",
        blocks: [
          {
            type: "list",
            items: [
              "Compiler error? Fix `lib` and upgrade TypeScript / `@types/node`.",
              "Runtime error in tests only? It is jsdom - upgrade it, or use the Node test environment for that file.",
              "Runtime error on a server? Check `process.version` and upgrade Node.",
              "Runtime error for some users? Ship the feature-detected wrapper, and branch on both `TimeoutError` and `AbortError`.",
            ],
          },
          {
            type: "p",
            text: "For how signals, reasons and `throwIfAborted()` fit together beyond timeouts, see the [practical guide to AbortController and AbortSignal](/blog/abortcontroller-abortsignal-practical-guide).",
          },
        ],
      },
    ],
  },
  {
    "slug": "react-viewtransition-stable-react-19-3-upgrade-guide",
    "title": "React ViewTransition Is Stable in 19.3: Dropping unstable_, the Final API, and the Rules That Trip People Up",
    "description": "React 19.3 makes ViewTransition a stable export. How to drop unstable_, the final props, addTransitionType, Suspense integration and the rules that silently disable animations.",
    "datePublished": "2026-10-02",
    "readingMinutes": 9,
    "content": [
      {
        "blocks": [
          {
            "type": "p",
            "text": "React 19.3 shipped on 9 September 2026 and it finally promotes `<ViewTransition>` from the experimental channel to a stable export of `react`. If you followed the earlier [React ViewTransition and Activity guide](/blog/react-viewtransition-activity-guide) on this site, you were importing `unstable_ViewTransition` from a canary build and accepting that details might change. They did change a little, and the surrounding rules got clearer. This post is the upgrade guide: what to rename, what the final API looks like, and the handful of rules that decide whether your animation runs at all."
          },
          {
            "type": "p",
            "text": "It assumes you know roughly what the browser View Transitions API does (snapshot old state, snapshot new state, animate between the two). If you do not, the earlier guide covers that in its first section."
          }
        ]
      },
      {
        "heading": "Step 1: upgrade and drop the unstable_ prefix",
        "blocks": [
          {
            "type": "p",
            "text": "Install `react@19.3` and `react-dom@19.3`. The experimental names were `unstable_ViewTransition` and `unstable_addTransitionType`; the stable ones are simply `ViewTransition` and `addTransitionType`, both exported from `react`. If you aliased the imports the way the React Labs posts suggested, the change is one line per file:"
          },
          {
            "type": "code",
            "language": "jsx",
            "code": "// Before (experimental / canary channel)\nimport {\n  unstable_ViewTransition as ViewTransition,\n  unstable_addTransitionType as addTransitionType,\n} from \"react\";\n\n// After (React 19.3)\nimport { ViewTransition, addTransitionType } from \"react\";"
          },
          {
            "type": "p",
            "text": "You no longer need the `experimental` or `canary` dist tags for this feature. The 19.3 release also fixes two crashes that experimental users ran into, one in Mobile Safari and one when `<ViewTransition>` wrapped a `SuspenseList`, so if you had worked around either of those you can remove the workaround after upgrading."
          },
          {
            "type": "p",
            "text": "Two things did **not** become stable alongside it: there is still no React Native support (the component is DOM-only for now), and there is no polyfill. In a browser without the View Transitions API the component simply renders its children with no animation, which is the right fallback for most apps."
          }
        ]
      },
      {
        "heading": "The final API in one screen",
        "blocks": [
          {
            "type": "p",
            "text": "The component takes a `name`, five animation props, four event callbacks and `children`. Every animation prop accepts the same four shapes: `\"auto\"` (the browser's default cross-fade), `\"none\"` (no animation for that trigger), a class name string, or an object mapping transition types to class names."
          },
          {
            "type": "code",
            "language": "jsx",
            "code": "<ViewTransition\n  name=\"hero\"            // only for shared element transitions\n  enter=\"fade-in\"         // this ViewTransition was added\n  exit=\"fade-out\"         // it was removed\n  update=\"auto\"           // its content or layout changed\n  share=\"auto\"            // same name unmounted here, mounted elsewhere\n  default=\"none\"          // fallback for any trigger not listed\n  onEnter={(instance, types) => {}}\n  onExit={(instance, types) => {}}\n  onUpdate={(instance, types) => {}}\n  onShare={(instance, types) => {}}\n>\n  <Page />\n</ViewTransition>"
          },
          {
            "type": "p",
            "text": "React decides which trigger applies by diffing the tree inside a transition: a `<ViewTransition>` that appears is an **enter**, one that disappears is an **exit**, one whose children mutate (or whose siblings resize it) is an **update**, and a named one that unmounts in one place while mounting in another is a **share**. You never call the browser API yourself."
          },
          {
            "type": "p",
            "text": "Under the hood React assigns a `view-transition-name` to the nearest DOM node (an auto-generated one unless you pass `name`) and sets the class names you gave it as `view-transition-class` on that node. That is why the class strings are plain CSS classes you style through the view-transition pseudo-elements, not through the element itself:"
          },
          {
            "type": "code",
            "language": "css",
            "code": "::view-transition-old(.fade-out) {\n  animation: 180ms ease-in both vt-fade-out;\n}\n::view-transition-new(.fade-in) {\n  animation: 220ms ease-out both vt-fade-in;\n}\n@keyframes vt-fade-out { to { opacity: 0; } }\n@keyframes vt-fade-in { from { opacity: 0; } }"
          },
          {
            "type": "p",
            "text": "`::view-transition-group(.cls)` and `::view-transition-image-pair(.cls)` work the same way when you need to animate the container rather than the two snapshots."
          }
        ]
      },
      {
        "heading": "Rule 1: nothing animates outside a transition",
        "blocks": [
          {
            "type": "p",
            "text": "This is the rule that catches almost everyone on first use. `<ViewTransition>` only activates for updates React already treats as transitions: state set inside `startTransition`, a `<Suspense>` boundary revealing content, and updates driven by `useDeferredValue`. A plain `setState` in a click handler re-renders synchronously and the component does nothing, by design, because a synchronous update must not be delayed by an animation."
          },
          {
            "type": "code",
            "language": "jsx",
            "code": "function Gallery() {\n  const [open, setOpen] = useState(false);\n\n  function toggle() {\n    // setOpen(o => !o);            <- renders, but never animates\n    startTransition(() => setOpen((o) => !o)); // animates\n  }\n\n  return (\n    <>\n      <button onClick={toggle}>Toggle</button>\n      {open && (\n        <ViewTransition enter=\"fade-in\" exit=\"fade-out\">\n          <Panel />\n        </ViewTransition>\n      )}\n    </>\n  );\n}"
          },
          {
            "type": "p",
            "text": "If you use a router, check that it starts navigations inside a transition. React Router and Next.js app router both do; a hand-rolled `useState`-based router needs the `startTransition` wrapper added by you."
          }
        ]
      },
      {
        "heading": "Rule 2: the ViewTransition has to sit directly on the DOM node",
        "blocks": [
          {
            "type": "p",
            "text": "The docs state it bluntly: a `<ViewTransition>` only activates enter and exit if it is placed *before* any DOM nodes. When a component mounts inside a transition, the thing being inserted is its outermost DOM node. If that node is a plain `<li>` and the boundary sits inside it, the `<li>` appears instantly and the inner boundary never sees an enter. The same applies in reverse for exit. Put the boundary at the top of the component, with no element of your own above it:"
          },
          {
            "type": "code",
            "language": "jsx",
            "code": "// Works: nothing sits above the boundary.\nfunction Card({ item }) {\n  return (\n    <ViewTransition enter=\"auto\" exit=\"auto\" default=\"none\">\n      <article className=\"card\">{item.title}</article>\n    </ViewTransition>\n  );\n}\n\n// Broken for enter/exit: the <li> is above the boundary,\n// so the row pops in and out with no animation.\nfunction Row({ item }) {\n  return (\n    <li>\n      <ViewTransition enter=\"auto\" exit=\"auto\" default=\"none\">\n        <Card item={item} />\n      </ViewTransition>\n    </li>\n  );\n}"
          },
          {
            "type": "p",
            "text": "React applies `view-transition-name` to the nearest DOM node (or nodes) inside the boundary, and it does so lazily, only when that boundary is about to take part in an animation, so you will not see the inline style in DevTools at rest. Note the `default=\"none\"` in the examples: once `default` is `\"none\"`, every trigger you did not list explicitly is switched off, which is the cleanest way to say \"animate enter and exit, leave updates alone\"."
          }
        ]
      },
      {
        "heading": "addTransitionType: one component, different animations per cause",
        "blocks": [
          {
            "type": "p",
            "text": "The object form of the animation props is what makes a single `<ViewTransition>` slide left for \"next\" and right for \"previous\". You tag the transition at the call site with `addTransitionType`, inside `startTransition`, and the matching key in the object is used. `\"default\"` is the fallback when none of the keys match."
          },
          {
            "type": "code",
            "language": "jsx",
            "code": "import { startTransition, addTransitionType, ViewTransition } from \"react\";\n\nfunction Slides({ slides }) {\n  const [index, setIndex] = useState(0);\n\n  function go(direction) {\n    startTransition(() => {\n      addTransitionType(direction); // \"next\" or \"previous\"\n      setIndex((i) => i + (direction === \"next\" ? 1 : -1));\n    });\n  }\n\n  return (\n    <ViewTransition\n      enter={{ next: \"from-right\", previous: \"from-left\", default: \"auto\" }}\n      exit={{ next: \"to-left\", previous: \"to-right\", default: \"auto\" }}\n    >\n      <Slide key={index} slide={slides[index]} />\n    </ViewTransition>\n  );\n}"
          },
          {
            "type": "p",
            "text": "New in the stable version, and worth knowing: React also forwards every transition type to the browser as a view transition type. That means you can scope CSS with `:active-view-transition-type(next)` on the root when a whole page should behave differently during a forward navigation, instead of threading class names through every boundary."
          },
          {
            "type": "p",
            "text": "The callbacks receive the same `types` array as their second argument, which is how you branch inside imperative animations:"
          },
          {
            "type": "code",
            "language": "jsx",
            "code": "<ViewTransition\n  onEnter={(instance, types) => {\n    const duration = types.includes(\"fast\") ? 120 : 400;\n    const anim = instance.new.animate(\n      [{ transform: \"scale(0.96)\", opacity: 0 }, { transform: \"none\", opacity: 1 }],\n      { duration, easing: \"ease-out\" }\n    );\n    return () => anim.cancel(); // cleanup when the transition ends or is interrupted\n  }}\n>\n  <Dialog />\n</ViewTransition>"
          },
          {
            "type": "p",
            "text": "`instance` exposes the pseudo-elements (`old`, `new`, `group`, `imagePair`) plus the resolved `name`, so you can hand them straight to the Web Animations API. Only one callback fires per transition for a given boundary, and `onShare` wins over `onEnter`/`onExit` when both would apply."
          }
        ]
      },
      {
        "heading": "Suspense integration, and the 500 ms you did not know about",
        "blocks": [
          {
            "type": "p",
            "text": "Wrapping a `<Suspense>` boundary in a `<ViewTransition update=\"auto\" default=\"none\">` gives you an animated reveal from fallback to content without any extra state. When the data resolves, React treats the swap as an **update** of the boundary and runs the update animation."
          },
          {
            "type": "code",
            "language": "jsx",
            "code": "<ViewTransition update=\"auto\" default=\"none\">\n  <Suspense fallback={<Skeleton />}>\n    <Profile id={id} />\n  </Suspense>\n</ViewTransition>"
          },
          {
            "type": "p",
            "text": "There is a detail here that explains some \"why is my transition slow\" reports. Before taking the new snapshot, React waits for images and fonts inside the boundary to load, up to about 500 ms, so the animation does not land on a half-rendered frame and flicker. That is usually what you want. If your content includes a slow hero image, either give it explicit dimensions so layout is final before it loads, or exclude it from the boundary."
          }
        ]
      },
      {
        "heading": "Caveats that are still your job",
        "blocks": [
          {
            "type": "list",
            "items": [
              "**Reduced motion is not handled for you.** React does not check `prefers-reduced-motion`. Add a global rule such as `@media (prefers-reduced-motion: reduce) { ::view-transition-old(*), ::view-transition-new(*) { animation: none !important; } }` or you will ship motion to people who asked for none.",
              "**Shared names must be unique at any moment.** Two mounted `<ViewTransition name=\"item\">` boundaries are an error; derive names from stable ids (`\"item-\" + id`).",
              "**List reorders need keys on the boundary.** Put `key={item.id}` on the `<ViewTransition>` (or the element it wraps) so React can pair old and new positions. Items outside the viewport are not animated.",
              "**Back-button navigations may skip the animation.** Transitions started from a legacy `popstate` event are not animated. If your router still listens to `popstate`, the [Navigation API guide](/blog/navigation-api-practical-guide) explains the modern replacement that makes back/forward animate too.",
              "**Browser support is the browser's, not React's.** Same-document view transitions are in Chrome and Edge since 111, Safari since 18, and Firefox since 144 (October 2025). Older browsers get an instant swap, which is fine, but do not design flows that only make sense with the animation."
            ]
          }
        ]
      },
      {
        "heading": "Should you migrate existing animation code?",
        "blocks": [
          {
            "type": "p",
            "text": "If you use an animation library purely for enter/exit of routes, panels and list items, `<ViewTransition>` can replace it with less code and no JavaScript on the main thread during the animation. If you rely on physics-based gestures, interruptible springs or animations driven by scroll position, keep the library; view transitions are snapshot cross-fades with CSS keyframes on top, and they cannot follow a finger mid-gesture (React's gesture-driven swipe transitions are still experimental and not part of 19.3)."
          },
          {
            "type": "p",
            "text": "A sensible migration order: routes first (biggest visual win, lowest risk), then modal and drawer enter/exit, then shared-element thumbnails to detail pages, and only then lists. At each step verify the four things above: the update is in a transition, the boundary wraps the DOM node directly, names are unique, and reduced motion is respected."
          },
          {
            "type": "p",
            "text": "The rest of React 19.3 is worth a look while you are upgrading: Fragment refs are stable (a ref on `<Fragment>` gives you a `FragmentInstance` with `focus`, `addEventListener`, `observeUsing` and `scrollIntoView` across the fragment's children), `use(browser())` from `react-dom` is a first-class way to opt a component out of server rendering, and Server Components can now render a `<Context>` provider directly. None of those change how `<ViewTransition>` works, but the Fragment ref in particular pairs nicely with it when you need to measure a group of animated siblings."
          }
        ]
      }
    ]
  },
  {
    slug: "react-useeffect-cleanup-function-guide",
    title: "React useEffect Cleanup: When It Runs, Why It Runs Twice, and the Patterns That Actually Need It",
    description:
      "A practical guide to the React useEffect cleanup function: when cleanup runs, why StrictMode runs effects twice, cancelling fetches with AbortController, timers, subscriptions, and React 19 ref cleanup.",
    datePublished: "2026-10-03",
    readingMinutes: 9,
    content: [
      {
        blocks: [
          {
            type: "p",
            text: "The cleanup function is the half of `useEffect` most tutorials skip, and it is the half that decides whether your component leaks, double-subscribes, or sets state after it has unmounted. The mental model is small once you see it: an effect is not \"run this on mount\"; it is \"synchronise this external thing with these values, and here is how to undo it\". The cleanup is the undo. Everything else in this post follows from that.",
          },
          {
            type: "p",
            text: "This guide covers exactly when cleanup runs, why development mode runs your effect twice and what that is testing, and the five cleanup patterns you will write over and over: fetch cancellation, timers, subscriptions, DOM listeners and, new in React 19, cleanup for ref callbacks.",
          },
        ],
      },
      {
        heading: "When the cleanup function runs",
        blocks: [
          {
            type: "p",
            text: "React calls the function you return from an effect in exactly two situations: **before the effect runs again** because one of its dependencies changed, and **when the component unmounts**. That is the whole rule. It does not run on every render, and it does not run \"on unmount only\" unless the dependency array is empty, in which case the re-run case never happens.",
          },
          {
            type: "code",
            language: "jsx",
            code: `function Room({ roomId }) {\n  useEffect(() => {\n    const connection = createConnection(roomId);\n    connection.connect();\n    return () => {\n      connection.disconnect(); // runs before the next connect, and on unmount\n    };\n  }, [roomId]);\n}`,
          },
          {
            type: "p",
            text: "Change `roomId` from \"general\" to \"travel\" and the order is: cleanup for \"general\" (disconnect), then the effect for \"travel\" (connect). The cleanup closes over the values from *its own* render, which is why it disconnects the right room without you storing anything in a ref. If you find yourself wanting the \"latest\" value inside a cleanup, that is usually a sign the dependency array is lying about what the effect uses.",
          },
        ],
      },
      {
        heading: "Why StrictMode runs effects twice",
        blocks: [
          {
            type: "p",
            text: "In development, with `<StrictMode>` on, React mounts your component, runs its effects, immediately runs the cleanups, then runs the effects again. People experience this as \"my fetch fires twice\" and reach for a `useRef` flag to suppress the second call. That fixes the symptom and hides the bug StrictMode is pointing at.",
          },
          {
            type: "p",
            text: "The double run is a simulation of something that happens in production all the time: an effect being torn down and set up again, for example when a dependency changes or when React preserves state across a navigation and remounts the tree. If your effect cannot survive cleanup-then-setup without visible side effects, it is not idempotent, and the real fix is a cleanup that fully reverses the setup. The `Room` example above passes this test for free: connect, disconnect, connect leaves one open connection. A version with no `disconnect()` leaves two.",
          },
          {
            type: "list",
            items: [
              "StrictMode double-invocation only happens in development builds. Production runs effects once.",
              "It applies to `useEffect`, `useLayoutEffect` and `useInsertionEffect`, and since React 19 to ref callbacks with cleanup as well.",
              "If the double run causes a visible problem, fix the cleanup rather than detecting the second call. A `didRun` ref is the wrong tool almost every time.",
            ],
          },
        ],
      },
      {
        heading: "Pattern 1: cancelling a fetch",
        blocks: [
          {
            type: "p",
            text: "The classic bug: the user types \"re\", then \"rea\", then \"react\"; three requests go out; the slowest one resolves last and overwrites the right results with the wrong ones. The cleanup is where you cancel the request that is no longer wanted, and `AbortController` is the right tool because it stops the network call rather than just ignoring the result.",
          },
          {
            type: "code",
            language: "jsx",
            code: `function Search({ query }) {\n  const [results, setResults] = useState([]);\n  const [error, setError] = useState(null);\n\n  useEffect(() => {\n    if (!query) return;\n    const controller = new AbortController();\n\n    fetch("/api/search?q=" + encodeURIComponent(query), {\n      signal: controller.signal,\n    })\n      .then((res) => res.json())\n      .then(setResults)\n      .catch((err) => {\n        if (err.name !== "AbortError") setError(err);\n      });\n\n    return () => controller.abort();\n  }, [query]);\n}`,
          },
          {
            type: "p",
            text: "Two details matter. First, filter out `AbortError` in the catch, or every keystroke will flash an error state. Second, because the aborted promise rejects *before* the next effect's fetch resolves, you never see a stale `setResults`, so you do not need an `ignore` flag on top. If you cannot abort the underlying call (a library that does not accept a signal), the fallback is the flag pattern: `let ignore = false` in the effect, `ignore = true` in the cleanup, and check it before setting state. For a full tour of signals, timeouts and `AbortSignal.any()`, see the [practical guide to AbortController and AbortSignal](/blog/abortcontroller-abortsignal-practical-guide).",
          },
        ],
      },
      {
        heading: "Pattern 2: timers and intervals",
        blocks: [
          {
            type: "p",
            text: "A `setInterval` without a matching `clearInterval` keeps ticking after unmount, holding the component's closure alive and, in the worst case, calling `setState` on a component that is gone. The cleanup is one line, but the subtle part is what the interval callback sees.",
          },
          {
            type: "code",
            language: "jsx",
            code: `function Countdown({ seconds, onDone }) {\n  const [left, setLeft] = useState(seconds);\n\n  useEffect(() => {\n    setLeft(seconds);\n    const id = setInterval(() => {\n      setLeft((n) => {\n        if (n <= 1) {\n          clearInterval(id);\n          onDone();\n          return 0;\n        }\n        return n - 1;\n      });\n    }, 1000);\n    return () => clearInterval(id);\n  }, [seconds, onDone]);\n\n  return <span>{left}</span>;\n}`,
          },
          {
            type: "p",
            text: "Use the functional `setLeft((n) => ...)` form so the interval does not need `left` as a dependency; otherwise every tick would re-create the interval, which is a cleanup-and-setup churn that works but wastes time and makes timing drift. Note that `onDone` is in the dependency array: if the parent passes a new function every render, the timer restarts every render. Wrap it in `useCallback` at the call site, or accept the restart consciously.",
          },
        ],
      },
      {
        heading: "Pattern 3: subscriptions and event listeners",
        blocks: [
          {
            type: "p",
            text: "Anything with `subscribe`, `on`, or `addEventListener` needs the matching `unsubscribe`, `off`, or `removeEventListener`. The trap is passing a different function reference to the remove call than you passed to the add call, which silently removes nothing.",
          },
          {
            type: "code",
            language: "jsx",
            code: `useEffect(() => {\n  function onResize() {\n    setWidth(window.innerWidth);\n  }\n  window.addEventListener("resize", onResize);\n  return () => window.removeEventListener("resize", onResize);\n}, []);`,
          },
          {
            type: "p",
            text: "Define the handler inside the effect so add and remove share the same reference. A modern alternative that avoids the whole problem: pass an `AbortSignal` to `addEventListener` and abort it in cleanup, which removes every listener attached with that signal in one call.",
          },
          {
            type: "code",
            language: "jsx",
            code: `useEffect(() => {\n  const controller = new AbortController();\n  const { signal } = controller;\n  window.addEventListener("resize", () => setWidth(window.innerWidth), { signal });\n  window.addEventListener("scroll", () => setY(window.scrollY), { signal });\n  return () => controller.abort();\n}, []);`,
          },
          {
            type: "p",
            text: "For external stores with a subscribe/getSnapshot shape, `useSyncExternalStore` is a better fit than an effect; it handles the subscription and cleanup for you and avoids tearing during concurrent rendering.",
          },
        ],
      },
      {
        heading: "Pattern 4: cleanup that must be async",
        blocks: [
          {
            type: "p",
            text: "The cleanup function must be synchronous: React does not await it. If tearing down requires an async call, such as telling a server you have left a room, fire it and forget it, and make sure nothing after the `await` touches component state.",
          },
          {
            type: "code",
            language: "jsx",
            code: `useEffect(() => {\n  const session = joinSession(id);\n  return () => {\n    // Fire and forget; do not setState after this point.\n    leaveSession(session).catch(reportError);\n  };\n}, [id]);`,
          },
          {
            type: "p",
            text: "Equally, the effect function itself cannot be `async`, because an async function returns a promise and React would try to call the promise as a cleanup. Declare an inner async function and call it, or use promise chaining as in the fetch example.",
          },
        ],
      },
      {
        heading: "Pattern 5: ref callback cleanup (React 19)",
        blocks: [
          {
            type: "p",
            text: "Before React 19, a ref callback was called with the node on attach and with `null` on detach, and you had to branch on `null` to undo whatever you set up. React 19 lets a ref callback return a cleanup function, exactly like an effect, which makes DOM-level setup such as observers much cleaner.",
          },
          {
            type: "code",
            language: "jsx",
            code: `function LazyImage({ src }) {\n  const [visible, setVisible] = useState(false);\n\n  const ref = (node) => {\n    if (!node) return;\n    const observer = new IntersectionObserver(([entry]) => {\n      if (entry.isIntersecting) setVisible(true);\n    });\n    observer.observe(node);\n    return () => observer.disconnect();\n  };\n\n  return <img ref={ref} src={visible ? src : undefined} alt="" />;\n}`,
          },
          {
            type: "p",
            text: "When a ref callback returns a cleanup, React no longer calls it with `null` on detach; it calls the cleanup instead. If you mix the two styles in one codebase, keep the `null` check for the old ones and the returned function for the new ones, and do not rely on both in the same callback.",
          },
        ],
      },
      {
        heading: "Mistakes that look like cleanup bugs but are not",
        blocks: [
          {
            type: "list",
            items: [
              "**Resetting state in cleanup.** Calling `setState` in a cleanup during unmount does nothing useful and, during a dependency change, causes an extra render. Reset state in the effect body, or key the component so it remounts.",
              "**Cleanup that depends on a stale closure.** If the cleanup needs a value the effect did not list as a dependency, the effect is already wrong. Fix the dependencies first.",
              "**Using cleanup as a \"did unmount\" hook for data that lives elsewhere.** Saving a draft on unmount works until the tab closes or the route is replaced without unmounting. For data persistence, write on change, not on unmount.",
              "**Effects that only exist to call cleanup.** If the setup is a no-op and all the work is in the return, you probably wanted an event handler, not an effect.",
            ],
          },
        ],
      },
      {
        heading: "A checklist",
        blocks: [
          {
            type: "list",
            items: [
              "Every `subscribe`, `addEventListener`, `setInterval`, `observe`, `connect` or `fetch` in an effect has an exact inverse in the cleanup.",
              "The component survives StrictMode's setup-cleanup-setup with no visible difference.",
              "Fetches are aborted, not just ignored, and `AbortError` is filtered.",
              "Cleanup is synchronous and never sets state.",
              "Dependencies list everything the effect reads, so the cleanup closes over the right values.",
            ],
          },
          {
            type: "p",
            text: "If you are doing async work in effects mainly to load data, React's `use()` with Suspense is often a better shape than an effect plus cleanup; the [guide to the React use hook](/blog/react-use-hook-promises-context) covers when that applies. For everything that synchronises a component with the outside world, the cleanup function is still the tool, and getting it right is mostly a matter of asking one question of every effect: what is the undo?",
          },
        ],
      },
    ],
  },
  {
    slug: "react-useeffectevent-practical-guide",
    title: "React useEffectEvent: The Practical Guide to Effects That Read Fresh Props Without Re-Running",
    description:
      "How useEffectEvent (stable since React 19.2) separates event-like logic from Effect dependencies: the stale-closure problem it solves, the three linter rules, real patterns for sockets, timers and listeners, and when useCallback or a ref is still the better tool.",
    datePublished: "2026-10-04",
    readingMinutes: 9,
    content: [
      {
        blocks: [
          {
            type: "p",
            text: "Every React developer has written this Effect: connect to something when a value changes, and inside the connection callback read some *other* prop that should not cause a reconnect. The dependency linter wants both values in the array. Putting both in means a theme toggle tears down a WebSocket. Leaving one out means the callback reads a stale value forever. For years the answers were a ref dance or an eslint-disable comment. `useEffectEvent`, which shipped as a stable Hook in React 19.2 (October 2025) and is current in 19.3, is the official answer. This guide covers what it does, the rules the linter now enforces, the patterns it is designed for, and the cases where it is the wrong tool.",
          },
        ],
      },
      {
        heading: "The problem: reactive values versus event logic",
        blocks: [
          {
            type: "p",
            text: "An Effect synchronises a component with something outside React: a socket, a subscription, a timer, a DOM listener. Its dependency array lists the values that, when changed, should re-run the synchronisation. The trouble is that Effects usually also contain a second kind of code, logic that *responds* to something happening and merely wants to read the latest state when it does. That second kind of code has no business re-running the whole Effect.",
          },
          {
            type: "code",
            language: "jsx",
            code: "function ChatRoom({ roomId, theme }) {\n  useEffect(() => {\n    const connection = createConnection(serverUrl, roomId);\n    connection.on('connected', () => {\n      showNotification('Connected!', theme); // reads theme\n    });\n    connection.connect();\n    return () => connection.disconnect();\n  }, [roomId, theme]); // theme change reconnects the room\n}",
          },
          {
            type: "p",
            text: "`roomId` is reactive in the true sense: a new room means a new connection. `theme` is only read when the connected event fires. Listing it as a dependency is technically honest and practically wrong; the user flips dark mode and gets disconnected. Removing it from the array makes the linter complain and, worse, means the notification uses whatever theme was current when the Effect last ran. This is the stale closure problem in its purest form.",
          },
        ],
      },
      {
        heading: "What useEffectEvent does",
        blocks: [
          {
            type: "p",
            text: "`useEffectEvent(callback)` returns a function with the same signature as `callback` that always sees the latest committed props and state, exactly like a DOM event handler does, and that is deliberately *not* reactive: you do not put it in a dependency array, and calling it never triggers a re-run.",
          },
          {
            type: "code",
            language: "jsx",
            code: "import { useEffect, useEffectEvent } from 'react';\n\nfunction ChatRoom({ roomId, theme }) {\n  const onConnected = useEffectEvent(() => {\n    showNotification('Connected!', theme); // always the current theme\n  });\n\n  useEffect(() => {\n    const connection = createConnection(serverUrl, roomId);\n    connection.on('connected', () => {\n      onConnected();\n    });\n    connection.connect();\n    return () => connection.disconnect();\n  }, [roomId]); // only the truly reactive value\n}",
          },
          {
            type: "p",
            text: "The mental model the React team uses is worth adopting: an Effect Event is a piece of event-handler logic that happens to be triggered from inside an Effect rather than from a user interaction. It reads the latest values because events always should, and it is excluded from dependencies because handlers never were dependencies in the first place.",
          },
        ],
      },
      {
        heading: "The three rules the linter enforces",
        blocks: [
          {
            type: "p",
            text: "With `eslint-plugin-react-hooks` v6 or later (the version that moved to flat config alongside 19.2), the rules are mechanical and you will hit all three in the first week.",
          },
          {
            type: "list",
            items: [
              "**Do not put an Effect Event in a dependency array.** Its identity intentionally changes on every render, so listing it would re-run the Effect every time. The linter reports it as \"must not be included in the dependency array\".",
              "**Only call it from Effects** (`useEffect`, `useLayoutEffect`, `useInsertionEffect`) or from other Effect Events in the same component. Calling it during render, or from an `onClick`, is an error (\"can only be called from Effects\" / \"can't be called during rendering\"). If you want a function for a click handler, you want a plain function or `useCallback`, not this.",
              "**Do not pass it to other components or Hooks.** It is local to the component or custom Hook that declared it. If a child needs the behaviour, declare the Effect Event in the child, or pass the underlying data down and let the child create its own.",
            ],
          },
          {
            type: "p",
            text: "Those restrictions are the point. A function that always reads fresh values but has unstable identity would be a footgun if you could pass it around; keeping it inside the Effect that calls it is what makes it safe.",
          },
        ],
      },
      {
        heading: "Pattern 1: intervals and timers that read current state",
        blocks: [
          {
            type: "p",
            text: "The classic `setInterval` counter bug, where the callback captures the initial `count` and increments from zero forever, disappears without clearing and recreating the interval on every tick.",
          },
          {
            type: "code",
            language: "jsx",
            code: "function Counter({ increment }) {\n  const [count, setCount] = useState(0);\n\n  const onTick = useEffectEvent(() => {\n    setCount(count + increment); // latest count and increment\n  });\n\n  useEffect(() => {\n    const id = setInterval(() => onTick(), 1000);\n    return () => clearInterval(id);\n  }, []); // the interval is created once\n\n  return <h1>{count}</h1>;\n}",
          },
          {
            type: "p",
            text: "Before 19.2 you would either have used the functional updater form (fine for `count`, useless for `increment`) or stored `increment` in a ref and updated the ref in another Effect. The ref pattern still works; it is just three pieces of code expressing one idea.",
          },
        ],
      },
      {
        heading: "Pattern 2: a global listener that should attach once",
        blocks: [
          {
            type: "code",
            language: "jsx",
            code: "function Canvas({ canMove }) {\n  const [position, setPosition] = useState({ x: 0, y: 0 });\n\n  const onMove = useEffectEvent((e) => {\n    if (canMove) setPosition({ x: e.clientX, y: e.clientY });\n  });\n\n  useEffect(() => {\n    window.addEventListener('pointermove', onMove);\n    return () => window.removeEventListener('pointermove', onMove);\n  }, []);\n\n  // ...\n}",
          },
          {
            type: "p",
            text: "Toggling `canMove` no longer removes and re-adds the window listener. Note the subtlety: you pass `onMove` itself to `addEventListener`, and because the Effect runs once, the same wrapper is removed on cleanup. This is the one place where the unstable identity could bite you: if the Effect *did* re-run, it would remove the wrapper it added, which is correct, because the new run adds a new one. The pattern is safe; just do not try to remove an Effect Event from a different Effect than the one that added it. The [useEffect cleanup guide](/blog/react-useeffect-cleanup-function-guide) covers the general rule of pairing every subscribe with its own unsubscribe.",
          },
        ],
      },
      {
        heading: "Pattern 3: custom Hooks that accept a callback",
        blocks: [
          {
            type: "p",
            text: "Any `useInterval`, `useEventListener` or `useOnVisibilityChange` style Hook used to force callers to memoise their callback or risk re-subscribing on every render. Wrapping the incoming callback in an Effect Event removes that burden entirely.",
          },
          {
            type: "code",
            language: "jsx",
            code: "function useInterval(callback, delay) {\n  const onTick = useEffectEvent(callback);\n\n  useEffect(() => {\n    if (delay === null) return;\n    const id = setInterval(() => onTick(), delay);\n    return () => clearInterval(id);\n  }, [delay]);\n}\n\n// Caller: no useCallback needed\nuseInterval(() => setSeconds(seconds + 1), running ? 1000 : null);",
          },
          {
            type: "p",
            text: "This is probably the highest-leverage use in a codebase: a handful of shared Hooks get simpler, and dozens of call sites lose their `useCallback` wrappers.",
          },
        ],
      },
      {
        heading: "When NOT to use useEffectEvent",
        blocks: [
          {
            type: "list",
            items: [
              "**To silence the linter about a real dependency.** If the Effect genuinely should re-run when a value changes, wrapping the read in an Effect Event hides a bug. The docs' example is logging a page visit: wrap `pageUrl` in an Effect Event and you log only the first page. Ask \"should a change to this value re-synchronise?\" If yes, it is a dependency, not an event.",
              "**For click handlers and other user events.** Those already see fresh values. A plain function, or `useCallback` when a memoised child needs a stable prop, is the right tool.",
              "**When a child component needs the function.** Effect Events cannot cross component boundaries. Pass data, or `useCallback`, or lift the Effect.",
              "**To read values during render.** It throws conceptually and the linter stops you. Derived values belong in render or `useMemo`.",
              "**On React below 19.2.** The API was experimental (`experimental_useEffectEvent`) for a long time; if your project is pinned to 18 or 19.0/19.1, the ref-plus-Effect pattern is still the portable answer.",
            ],
          },
        ],
      },
      {
        heading: "useEffectEvent vs useCallback vs a ref",
        blocks: [
          {
            type: "list",
            items: [
              "**useCallback**: stable identity, stale values unless you list them. Use it for props to memoised children and for handlers that must not change between renders.",
              "**A ref updated in an Effect**: fresh values, stable identity, manual bookkeeping. Still the right answer when you must hand a stable function to a third-party library that caches it, or when you need to read the latest value from somewhere that is neither an Effect nor an event.",
              "**useEffectEvent**: fresh values, unstable identity, local to one component, callable only from Effects. Use it for the response half of an Effect: the \"when this fires, do that with current state\" code.",
            ],
          },
          {
            type: "p",
            text: "A good rule from auditing real codebases: if an Effect has a dependency you would be tempted to disable the linter for, that value probably belongs in an Effect Event. If an Effect has a dependency that is a function from the parent, the parent probably wanted `useCallback`, or the function should not be a dependency at all because only its latest version matters, which again points to an Effect Event on the receiving side.",
          },
        ],
      },
      {
        heading: "Migration notes",
        blocks: [
          {
            type: "list",
            items: [
              "Upgrade `eslint-plugin-react-hooks` to v6+ at the same time as React 19.2+, otherwise the old `exhaustive-deps` rule will try to add your Effect Events to dependency arrays and fight you.",
              "Search the codebase for `eslint-disable-next-line react-hooks/exhaustive-deps`. Each one is a candidate; most become an Effect Event, a few turn out to be genuine missing dependencies that were hiding bugs.",
              "Search for refs named `latestXRef` or `callbackRef` that are assigned in an Effect and read in a timer or listener. Those are hand-rolled Effect Events and can usually be deleted.",
              "If you were on the experimental build, `experimental_useEffectEvent` is now just `useEffectEvent` from `react`; the semantics did not change.",
            ],
          },
          {
            type: "p",
            text: "The Hook is small, and that is its virtue. It does not change how Effects work; it gives the second half of almost every Effect a name, a home, and a linter that keeps it honest. If you are also adopting the other 19.2 and 19.3 additions, the [ViewTransition and Activity guide](/blog/react-viewtransition-activity-guide) covers the rendering side of the same release.",
          },
        ],
      },
    ],
  },
  {
    slug: "structuredclone-is-not-defined-fix",
    title:
      "ReferenceError: structuredClone is not defined — The Fix for Node, Jest (jsdom), TypeScript and Old Browsers",
    description:
      "Why structuredClone is not defined in your environment, which Node and browser versions ship it, the Jest + jsdom trap and three ways out of it, the TypeScript lib setting, and a safe feature-detected fallback.",
    datePublished: "2026-10-05",
    readingMinutes: 7,
    content: [
      {
        blocks: [
          {
            type: "p",
            text:
              "`structuredClone()` is the deep-copy function the platform finally gave us: it handles nested objects, `Date`, `Map`, `Set`, typed arrays and circular references, and it does not go through JSON. So it is jarring when a project that works in the browser throws `ReferenceError: structuredClone is not defined` the moment it runs under Node or inside a Jest test. This post is the short diagnosis and the fixes, in the order you should try them. If you want the background on what the function does and when to prefer it over the JSON trick, that is in [structuredClone vs JSON deep copy](/blog/javascript-deep-copy-structuredclone-vs-json).",
          },
        ],
      },
      {
        heading: "Where structuredClone exists, and where it does not",
        blocks: [
          {
            type: "p",
            text:
              "The function is a global, not an import, so the error means the JavaScript runtime executing your code does not define it. Support is now wide, but the cut-off dates are recent enough that older environments are still common in CI images and test setups.",
          },
          {
            type: "list",
            items: [
              "**Node.js:** added in **17.0.0** (October 2021). Node 16 and earlier do not have it. Every Node line that is still supported in 2026 has it.",
              "**Browsers:** Chrome and Edge **98**, Firefox **94**, Safari **15.4** (March 2022). Anything older, including Safari 15.0–15.3 on iOS 15, throws.",
              "**Deno and Bun:** both ship it as a global.",
              "**jsdom** (which Jest's `jsdom` environment uses): does **not** implement it, and because the test environment replaces Node's globals with jsdom's window, Node's own implementation is hidden too. This is the single most common source of the error in 2026.",
              "**Workers and edge runtimes:** Cloudflare Workers, Vercel Edge and Deno Deploy all have it; very old service-worker builds in Safari may not.",
            ],
          },
          {
            type: "p",
            text:
              "So before changing any code, run `node -v`. If it prints 16 or lower, the fix is an upgrade, not a polyfill. If it prints 18 or higher and the error only appears in tests, skip to the Jest section.",
          },
        ],
      },
      {
        heading: "Fix 1: upgrade Node (the real fix)",
        blocks: [
          {
            type: "p",
            text:
              "Node 16 reached end of life in September 2023 and Node 18 in April 2025, so if either is what your CI runs, `structuredClone` is the least of its problems. Pin the version in `.nvmrc` or `package.json` so the whole team and the pipeline agree:",
          },
          {
            type: "code",
            language: "json",
            code: "{\n  \"engines\": { \"node\": \">=20\" }\n}",
          },
          {
            type: "p",
            text:
              "With `nvm use 20` locally and `node-version: 20` in your GitHub Actions `setup-node` step, the error disappears without touching application code. Check Docker base images too: `node:16-alpine` is still surprisingly common in old Dockerfiles.",
          },
        ],
      },
      {
        heading: "Fix 2: Jest with jsdom — the trap and three ways out",
        blocks: [
          {
            type: "p",
            text:
              "This is the case that catches people on current Node. Your app runs fine, `node -v` says 22, and yet `jest` fails with `structuredClone is not defined`. The reason: `testEnvironment: \"jsdom\"` runs each test file inside a jsdom window, and jsdom's global object does not include `structuredClone` (or `fetch`, `TextEncoder` and a few other Node globals). Node has the function; your test just cannot see it. Three fixes, from least to most invasive.",
          },
          {
            type: "p",
            text:
              "**Option A: use the Node environment for tests that do not touch the DOM.** Most unit tests of pure logic do not need jsdom at all. Switch them with a docblock at the top of the file, or set the default to `node` and opt DOM tests in:",
          },
          {
            type: "code",
            language: "js",
            code: "/**\n * @jest-environment node\n */\ntest('deep copy keeps Dates', () => {\n  const a = { when: new Date(0) };\n  const b = structuredClone(a);\n  expect(b.when).toBeInstanceOf(Date);\n  expect(b.when).not.toBe(a.when);\n});",
          },
          {
            type: "p",
            text:
              "**Option B: expose Node's implementation in a setup file.** Add a file to `setupFiles` (not `setupFilesAfterEach`; it must run before the environment is used) that copies the real function onto the jsdom global when it is missing:",
          },
          {
            type: "code",
            language: "js",
            code: "// jest.setup.js\nif (typeof globalThis.structuredClone !== 'function') {\n  // jsdom hides Node's global, but Node's v8 serializer is still reachable\n  // and uses the same structured-clone algorithm (Dates, Maps, Sets, cycles).\n  const v8 = require('node:v8');\n  globalThis.structuredClone = (value) => v8.deserialize(v8.serialize(value));\n}",
          },
          {
            type: "p",
            text:
              "In practice the cleanest form of this is a custom environment that extends `jest-environment-jsdom` and assigns `this.global.structuredClone = structuredClone` in its constructor, because inside the environment class you still have access to Node's real global. If you would rather not maintain that, the MSW team publishes **jest-fixed-jsdom**, a drop-in `testEnvironment` that does exactly this for `structuredClone`, `fetch`, `TextEncoder` and friends:",
          },
          {
            type: "code",
            language: "js",
            code: "// jest.config.js\nmodule.exports = {\n  testEnvironment: 'jest-fixed-jsdom',\n};",
          },
          {
            type: "p",
            text:
              "**Option C: move to Vitest.** Vitest's `jsdom` and `happy-dom` environments keep Node's globals available, so `structuredClone` works out of the box. That is a bigger change than a setup file, but if you are already on Vite it removes a whole category of these errors.",
          },
          {
            type: "p",
            text:
              "Which one? A is the right default for logic tests. B (or `jest-fixed-jsdom`) is the right fix for component tests that need the DOM. Do not reach for a JSON-based polyfill in tests unless you are sure the values have no `Date`, `Map` or cycles, because then the tests pass against a copy that does not behave like production.",
          },
        ],
      },
      {
        heading: "Fix 3: TypeScript says it does not exist, even though it runs",
        blocks: [
          {
            type: "p",
            text:
              "A different symptom with the same name: the code runs, but `tsc` reports `Cannot find name 'structuredClone'`. That is a type-definition problem, not a runtime one. The global is declared in TypeScript's `lib.dom.d.ts` and, for Node, in `@types/node` 17 or later. Check two things:",
          },
          {
            type: "list",
            items: [
              "`compilerOptions.lib` includes `\"DOM\"` (for browser code) or `\"ES2022\"` plus an up-to-date `@types/node` (for Node code). If you narrowed `lib` to `[\"ES2020\"]` to keep DOM types out of a server project, add `@types/node` 18+ and the name resolves.",
              "The TypeScript version is 4.7 or later; earlier `lib.dom` files predate the function.",
            ],
          },
          {
            type: "code",
            language: "json",
            code: "{\n  \"compilerOptions\": {\n    \"target\": \"ES2022\",\n    \"lib\": [\"ES2022\", \"DOM\"],\n    \"types\": [\"node\"]\n  }\n}",
          },
        ],
      },
      {
        heading: "Fix 4: a feature-detected fallback for old browsers",
        blocks: [
          {
            type: "p",
            text:
              "If you ship to browsers you do not control and your analytics still show Safari 15.0–15.3 or an embedded WebView stuck on an old Chromium, you need a runtime fallback. Two reasonable options: `core-js` (`import 'core-js/actual/structured-clone'`) which gives a spec-faithful implementation, or the small, dependency-free **@ungap/structured-clone**. Either way, only load it when needed, and keep the global name so the rest of the code is untouched:",
          },
          {
            type: "code",
            language: "js",
            code: "// polyfills.js — import once, at the top of your entry file\nif (typeof globalThis.structuredClone !== 'function') {\n  const { default: clone } = await import('@ungap/structured-clone');\n  globalThis.structuredClone = clone;\n}",
          },
          {
            type: "p",
            text:
              "The trade-off is honest to state: a polyfilled `structuredClone` is slower than the native one and cannot transfer `ArrayBuffer`s, and the JSON-based shortcut that some tutorials recommend silently turns `Date` into strings, drops `undefined` properties and throws on circular references. If a fallback is only there for a sliver of traffic, a correct polyfill is worth the extra kilobytes.",
          },
        ],
      },
      {
        heading: "Related errors that look the same",
        blocks: [
          {
            type: "list",
            items: [
              "**`DataCloneError: ... could not be cloned`** — `structuredClone` exists but you passed it something it cannot copy: a function, a DOM node, a class instance with methods you expected to survive, or a `Symbol`. Strip or serialise those fields first.",
              "**`structuredClone is not a function`** — something in your bundle assigned to the global name (an old polyfill that exported an object, or a variable called `structuredClone` shadowing the global in that scope).",
              "**Works in `node`, fails in `ts-node`/`tsx`** — usually the TypeScript `lib` issue above, or a tool pinned to an old Node binary via a `.tool-versions` file.",
            ],
          },
        ],
      },
      {
        heading: "Checklist",
        blocks: [
          {
            type: "list",
            items: [
              "`node -v` is 18 or higher everywhere: local, CI, Docker.",
              "Jest: logic tests run in the `node` environment; DOM tests use a setup file, a custom environment or `jest-fixed-jsdom`.",
              "TypeScript: `lib` includes `DOM` or `@types/node` 18+ is installed.",
              "Browser targets older than Safari 15.4 / Chrome 98: feature-detect and load a real polyfill, not `JSON.parse(JSON.stringify())`.",
            ],
          },
          {
            type: "p",
            text:
              "The same pattern, a modern global missing from an older runtime or hidden by a test environment, is behind a family of errors, and the diagnosis is always the same: find out which JavaScript engine is actually running the line that failed. If your next one is `AbortSignal.timeout is not a function`, the [AbortSignal fix guide](/blog/abortsignal-timeout-is-not-a-function-fix) follows the same route.",
          },
        ],
      },
    ],
  },
  {
    slug: "javascript-tosorted-toreversed-tospliced-with-immutable-array-methods",
    title:
      "toSorted, toReversed, toSpliced and with(): JavaScript's Non-Mutating Array Methods, When to Use Them, and the Traps",
    description:
      "A practical guide to ES2023's change-array-by-copy methods: toSorted vs sort, toReversed, toSpliced vs splice, Array.prototype.with, browser and Node support, the TypeScript lib setting, typed arrays, and when a copy is the wrong tool.",
    datePublished: "2026-10-06",
    readingMinutes: 8,
    content: [
      {
        blocks: [
          {
            type: "p",
            text:
              "For most of JavaScript's life, sorting an array meant mutating it. `array.sort()` reorders the array in place and returns the same reference, which is why half the React bugs involving lists come down to someone sorting state directly and wondering why nothing re-rendered. ES2023 added four methods that fix this at the language level: `toSorted()`, `toReversed()`, `toSpliced()` and `with()`. Each returns a new array and leaves the original untouched. This post covers what they do, how they differ from their mutating twins, where they are supported, and the handful of cases where reaching for them is a mistake.",
          },
        ],
      },
      {
        heading: "The problem these methods solve",
        blocks: [
          {
            type: "p",
            text:
              "Before 2023, the idiomatic way to sort without mutating was to copy first: `[...items].sort(compare)` or `items.slice().sort(compare)`. It works, but it is easy to forget, it reads as noise, and it hides the intent. The same applied to `reverse()` and `splice()`, both of which mutate. The **change array by copy** proposal, which reached stage 4 and shipped in ES2023, added non-mutating counterparts with a `to` prefix, plus `with()` for the common case of replacing a single element.",
          },
          {
            type: "code",
            language: "javascript",
            code: "const scores = [42, 7, 19];\n\n// Old habit: sort() mutates and returns the same array\nconst sorted = scores.sort((a, b) => a - b);\nconsole.log(scores === sorted); // true, and scores is now [7, 19, 42]\n\n// New: toSorted() returns a fresh array\nconst original = [42, 7, 19];\nconst copy = original.toSorted((a, b) => a - b);\nconsole.log(original); // [42, 7, 19]\nconsole.log(copy);     // [7, 19, 42]",
          },
        ],
      },
      {
        heading: "toSorted(): sort without side effects",
        blocks: [
          {
            type: "p",
            text:
              "`toSorted(compareFn)` takes the same optional comparator as `sort()` and uses the same algorithm, so the ordering rules are identical: without a comparator, elements are converted to strings and compared by UTF-16 code units, which is why `[10, 9, 1].toSorted()` gives `[1, 10, 9]`. Always pass a comparator for numbers. The sort is stable, as `sort()` has been since ES2019.",
          },
          {
            type: "p",
            text:
              "One subtle difference: `toSorted()` treats holes in sparse arrays as `undefined` and the result is always a dense array. `sort()` preserves holes by moving them to the end. In practice almost nobody relies on holes, but it is the one case where the two methods can produce arrays of different shape.",
          },
          {
            type: "code",
            language: "javascript",
            code: "const users = [\n  { name: 'Mira', age: 31 },\n  { name: 'Theo', age: 24 },\n  { name: 'Ava', age: 31 },\n];\n\n// Stable: Mira stays before Ava because they tie on age\nconst byAge = users.toSorted((a, b) => a.age - b.age);\n// [Theo, Mira, Ava]\n\n// Locale-aware string sort, still non-mutating\nconst byName = users.toSorted((a, b) => a.name.localeCompare(b.name));",
          },
        ],
      },
      {
        heading: "toReversed(): the easy one",
        blocks: [
          {
            type: "p",
            text:
              "`toReversed()` takes no arguments and returns a reversed copy. It is exactly `[...arr].reverse()` with a clearer name. The place it shines is in a chain: `messages.toReversed().slice(0, 10)` reads as a pipeline, where the spread version makes you stop and work out which operation mutated what.",
          },
          {
            type: "code",
            language: "javascript",
            code: "const log = ['boot', 'connect', 'sync', 'idle'];\nconst newestFirst = log.toReversed();\n// ['idle', 'sync', 'connect', 'boot']; log is unchanged",
          },
        ],
      },
      {
        heading: "toSpliced(): splice that returns the array you actually want",
        blocks: [
          {
            type: "p",
            text:
              "`splice()` has always been awkward: it mutates the array **and** returns the removed elements, so you get the thing you usually do not want back. `toSpliced(start, deleteCount, ...items)` takes the same arguments but returns the new array with the change applied, and never touches the original. It is the right tool for insert, remove and replace in one call.",
          },
          {
            type: "code",
            language: "javascript",
            code: "const tabs = ['home', 'search', 'profile'];\n\n// Remove one\nconst withoutSearch = tabs.toSpliced(1, 1);\n// ['home', 'profile']\n\n// Insert without deleting\nconst withSettings = tabs.toSpliced(2, 0, 'settings');\n// ['home', 'search', 'settings', 'profile']\n\n// Replace two with one\nconst merged = tabs.toSpliced(0, 2, 'main');\n// ['main', 'profile']\n\nconsole.log(tabs); // ['home', 'search', 'profile']",
          },
          {
            type: "p",
            text:
              "Negative `start` values count from the end, as with `splice()`. Omitting `deleteCount` removes everything from `start` onward. Like `toSorted()`, the result is always dense: holes in the source become `undefined`.",
          },
        ],
      },
      {
        heading: "with(): replace a single element by index",
        blocks: [
          {
            type: "p",
            text:
              "`with(index, value)` returns a copy with the element at `index` replaced. It accepts negative indexes (`-1` is the last element), which the bracket assignment `arr[i] = v` never did. The important behavioural difference is that `with()` **throws a RangeError** if the index is out of bounds, where `arr[99] = v` would silently grow the array and leave holes. That strictness is a feature: an out-of-range write is almost always a bug.",
          },
          {
            type: "code",
            language: "javascript",
            code: "const row = [1, 2, 3];\n\nconst updated = row.with(1, 20);   // [1, 20, 3]\nconst last = row.with(-1, 30);      // [1, 2, 30]\n\ntry {\n  row.with(3, 4);\n} catch (e) {\n  console.log(e instanceof RangeError); // true\n}",
          },
          {
            type: "p",
            text:
              "In a React reducer this replaces the familiar `state.map((item, i) => i === index ? next : item)` with a single expression, and it is faster, because `map()` has to call your callback for every element while `with()` just copies and overwrites one slot.",
          },
        ],
      },
      {
        heading: "React state updates, before and after",
        blocks: [
          {
            type: "p",
            text:
              "The practical payoff is in state management, where mutation is the bug that bites most often. Here is the same todo reducer written both ways.",
          },
          {
            type: "code",
            language: "javascript",
            code: "// Before: copy-then-mutate, easy to get subtly wrong\nfunction reducer(state, action) {\n  switch (action.type) {\n    case 'toggle': {\n      const next = [...state];\n      next[action.index] = { ...next[action.index], done: !next[action.index].done };\n      return next;\n    }\n    case 'remove':\n      return state.filter((_, i) => i !== action.index);\n    case 'sortByTitle':\n      return [...state].sort((a, b) => a.title.localeCompare(b.title));\n  }\n}\n\n// After: each case is one expression and nothing can mutate state\nfunction reducer(state, action) {\n  switch (action.type) {\n    case 'toggle':\n      return state.with(action.index, { ...state[action.index], done: !state[action.index].done });\n    case 'remove':\n      return state.toSpliced(action.index, 1);\n    case 'sortByTitle':\n      return state.toSorted((a, b) => a.title.localeCompare(b.title));\n  }\n}",
          },
        ],
      },
      {
        heading: "Browser, Node and TypeScript support",
        blocks: [
          {
            type: "p",
            text:
              "All four methods shipped together. They are available in Chrome and Edge 110, Firefox 115, Safari 16 and Node.js 20, and in every current runtime since. If you still support older Safari or an LTS Node line before 20, you need a polyfill; core-js includes them. There is no partial support to worry about: a runtime either has all four or none.",
          },
          {
            type: "p",
            text:
              "TypeScript knows about them from version 5.2, but only if your `lib` setting includes `ES2023` or later (or `ESNext`). A project pinned to `\"lib\": [\"ES2020\", \"DOM\"]` will report that `toSorted` does not exist on `number[]` even though the runtime supports it. Update the `lib` array or the `target` and the error disappears. This is the same class of problem as the `structuredClone is not defined` errors we covered in [that post](/blog/structuredclone-is-not-defined-fix): the code is fine, the type definitions are behind.",
          },
          {
            type: "code",
            language: "json",
            code: "{\n  \"compilerOptions\": {\n    \"target\": \"ES2023\",\n    \"lib\": [\"ES2023\", \"DOM\"]\n  }\n}",
          },
          {
            type: "p",
            text:
              "Typed arrays got the same treatment: `Int32Array`, `Float64Array` and friends have `toSorted()`, `toReversed()` and `with()`. They do not have `toSpliced()`, because typed arrays are fixed-length and splicing would change the length.",
          },
        ],
      },
      {
        heading: "When a copy is the wrong tool",
        blocks: [
          {
            type: "p",
            text:
              "Every one of these methods allocates a new array of the full length. That is the point, and for arrays of a few hundred or a few thousand items the cost is irrelevant. It stops being irrelevant in three situations.",
          },
          {
            type: "list",
            items: [
              "**Large arrays in a hot loop.** Calling `toSpliced()` to remove one element from a 100,000-item array inside a per-frame update copies 100,000 elements every frame. If you own the array and nobody else holds a reference, `splice()` in place is the right call.",
              "**Repeated edits.** Building up a result with twenty successive `with()` calls creates twenty intermediate arrays. Copy once, mutate the copy, and return it.",
              "**You wanted the removed elements.** `toSpliced()` returns the new array, not what was cut out. If the deleted items are what you need, `splice()` on a copy, or `slice()` the range first.",
            ],
          },
          {
            type: "p",
            text:
              "The rule of thumb: use the `to` methods at boundaries, where an array is shared, stored in state, or passed to code you do not control, and use the mutating methods inside functions that own a local array. The same thinking applies to the deep-copy choices in our [structuredClone vs JSON guide](/blog/javascript-deep-copy-structuredclone-vs-json).",
          },
        ],
      },
      {
        heading: "Quick reference",
        blocks: [
          {
            type: "list",
            items: [
              "`arr.toSorted(compareFn?)` - sorted copy; same comparator rules as `sort()`; result is dense.",
              "`arr.toReversed()` - reversed copy.",
              "`arr.toSpliced(start, deleteCount?, ...items)` - copy with elements removed and/or inserted; returns the new array, not the removed items.",
              "`arr.with(index, value)` - copy with one element replaced; negative index allowed; RangeError when out of bounds.",
              "Support: Chrome/Edge 110, Firefox 115, Safari 16, Node 20; TypeScript 5.2 with lib ES2023.",
            ],
          },
          {
            type: "p",
            text:
              "If you have been writing `[...arr].sort()` out of habit, these four methods are the cleanup you can do today with zero risk, and they pair naturally with the other recent additions we have covered, such as [Object.groupBy](/blog/javascript-object-groupby-map-groupby-guide) and the [iterator helpers](/blog/javascript-iterator-helpers), to make array code read like a description of the result rather than a sequence of mutations.",
          },
        ],
      },
    ],
  },
  {
    slug: "urlpattern-api-practical-guide",
    title:
      "URLPattern: The Built-In Way to Match and Parse URLs in JavaScript (Browsers and Node)",
    description:
      "A practical guide to the URLPattern API: pattern syntax (:id, wildcards, regex groups, modifiers), test() vs exec(), baseURL rules, ignoreCase, a client-side router in 30 lines, service-worker routing, Node 24 global support, Baseline status and the gotchas.",
    datePublished: "2026-10-08",
    readingMinutes: 9,
    content: [
      {
        blocks: [
          {
            type: "p",
            text:
              "Every router, every service worker and most middleware eventually contains the same hand-rolled code: split a pathname on slashes, compare segments, pull out an ID, and hope nobody passes a trailing slash. The URLPattern API is the platform's answer. It gives you a `URLPattern` object that matches URLs the way `RegExp` matches strings, using the `:id` and `*` syntax you already know from Express and Next.js, and it returns the named groups as a plain object. It shipped in Chrome 95 in 2021, reached Firefox 142 and Safari 26 in 2025, became Baseline Newly available in September 2025, and has been a global in Node.js since version 24. This post covers the syntax, the two methods, the base-URL rules that trip people up, and three real uses.",
          },
        ],
      },
      {
        heading: "The basics: test() and exec()",
        blocks: [
          {
            type: "p",
            text:
              "A pattern is built from either a full URL string or an object with one entry per URL component. The simplest useful case is a pathname with a named group:",
          },
          {
            type: "code",
            language: "javascript",
            code:
              "const pattern = new URLPattern({ pathname: '/books/:id' });\n\npattern.test('https://example.com/books/123');  // true\npattern.test('https://example.com/books');      // false\n\nconst match = pattern.exec('https://example.com/books/123');\nmatch.pathname.groups.id;   // '123'\nmatch.pathname.input;       // '/books/123'",
          },
          {
            type: "p",
            text:
              "`test()` returns a boolean. `exec()` returns `null` on no match, otherwise an object with one entry per component (`protocol`, `username`, `password`, `hostname`, `port`, `pathname`, `search`, `hash`), each carrying the `input` that was matched and a `groups` object of captures. Components you do not specify in the pattern default to the wildcard `*`, so the pattern above matches that path on any host, any protocol, with any query string.",
          },
          {
            type: "p",
            text:
              "You can also pass a URL-like object to `test()` and `exec()` instead of a string, which is handy when you only have a pathname: `pattern.exec({ pathname: '/books/123' })` works and does not require a host at all.",
          },
        ],
      },
      {
        heading: "The pattern syntax, in one table's worth of examples",
        blocks: [
          {
            type: "p",
            text:
              "The syntax follows the path-to-regexp library, so it will look familiar if you have used Express 4 or earlier. The important forms:",
          },
          {
            type: "code",
            language: "javascript",
            code:
              "// Named group: matches one segment\nnew URLPattern({ pathname: '/users/:id' });\n\n// Named group with a regex constraint: digits only\nnew URLPattern({ pathname: '/users/:id(\\\\d+)' });\n\n// Unnamed regex group: available as groups[0]\nnew URLPattern({ pathname: '/(foo|bar)' });\n\n// Wildcard: zero or more of any character, greedy\nnew URLPattern({ pathname: '/assets/*' });\n\n// Modifiers on groups: optional, one-or-more, zero-or-more\nnew URLPattern({ pathname: '/books/:id?' });   // /books or /books/1\nnew URLPattern({ pathname: '/files/:path+' }); // one or more segments\nnew URLPattern({ pathname: '/files/:path*' }); // zero or more segments\n\n// Braces group fixed text so a modifier can apply to it\nnew URLPattern({ pathname: '/book{s}?' });     // /book or /books\nnew URLPattern({ pathname: '/docs{/}?' });     // with or without trailing slash\n\n// Hostname patterns work the same way\nnew URLPattern({ hostname: '{:subdomain.}*example.com' });",
          },
          {
            type: "p",
            text:
              "Two details matter in practice. First, in a pathname pattern a group that follows a `/` gets that slash as an automatic prefix, which is why `/books/:id?` matches `/books` rather than `/books/`. If you want the literal behaviour, wrap the group in braces: `/books/{:id}?` requires the slash. Second, trailing slashes are not matched by default; `/books` and `/books/` are different patterns, and the `{/}?` idiom above is the standard way to accept both.",
          },
          {
            type: "p",
            text:
              "Regex groups support lookahead and lookbehind, but the pattern string is parsed before the regex is compiled, so parentheses inside character classes must be escaped: write `([\\\\(\\\\)])`, not `[()]`. If a pattern contains any regex group at all, its `hasRegExpGroups` property is `true`; some engines take a slower path for those, so prefer named groups and wildcards unless you need a constraint.",
          },
        ],
      },
      {
        heading: "Base URLs and the inheritance rule",
        blocks: [
          {
            type: "p",
            text:
              "The constructor accepts a second argument, a base URL, and the object form accepts a `baseURL` property. This is where most confusion comes from. A base URL does not simply fill in missing parts; it fills in the parts that are *less specific* than the most specific part you supplied, in the order protocol, hostname, port, pathname, search, hash.",
          },
          {
            type: "code",
            language: "javascript",
            code:
              "const p = new URLPattern('/foo/*', 'https://example.com');\np.protocol;  // 'https'   (inherited)\np.hostname;  // 'example.com' (inherited)\np.pathname;  // '/foo/*'\np.search;    // '*'       (not inherited: more specific than pathname)\n\n// Without a base, everything unspecified is a wildcard\nconst q = new URLPattern({ pathname: '/foo/*' });\nq.hostname;  // '*'",
          },
          {
            type: "p",
            text:
              "So `new URLPattern('/foo/*', 'https://example.com')` is pinned to that host, while `new URLPattern({ pathname: '/foo/*' })` matches the path anywhere. Pick deliberately: a router inside a single-origin app wants the second form; a service worker that must not intercept third-party requests wants the first. The same base-URL argument can also be passed to `test()` and `exec()`, so `pattern.test('/foo/bar', 'https://example.com/baz')` resolves the relative input before matching.",
          },
        ],
      },
      {
        heading: "Case sensitivity",
        blocks: [
          {
            type: "p",
            text:
              "Matching is case-sensitive by default, which is correct for pathnames on most servers but surprising for people coming from Windows-style routing. The options object as the second argument switches it:",
          },
          {
            type: "code",
            language: "javascript",
            code:
              "const p = new URLPattern('https://example.com/2026/oct/*', { ignoreCase: true });\np.test('https://example.com/2026/Oct/notes');  // true",
          },
          {
            type: "p",
            text:
              "Note the second argument is either a base-URL string or an options object, not both; if you need a base URL and `ignoreCase`, use the object form with a `baseURL` property and pass the options as the second argument.",
          },
        ],
      },
      {
        heading: "Use 1: a client-side router in thirty lines",
        blocks: [
          {
            type: "p",
            text:
              "The obvious use is replacing a routing library in small apps. Each route is a pattern plus a handler; on navigation you find the first pattern that matches and hand it the groups. Combined with the Navigation API this is a complete single-page router with no dependencies.",
          },
          {
            type: "code",
            language: "javascript",
            code:
              "const routes = [\n  { pattern: new URLPattern({ pathname: '/' }),           render: Home },\n  { pattern: new URLPattern({ pathname: '/posts/:slug' }), render: Post },\n  { pattern: new URLPattern({ pathname: '/tags/:tag+' }),  render: Tag },\n];\n\nfunction resolve(url) {\n  for (const route of routes) {\n    const match = route.pattern.exec(url);\n    if (match) return route.render(match.pathname.groups);\n  }\n  return NotFound();\n}\n\n// With the Navigation API (Chromium today; falls back to location in others)\nnavigation?.addEventListener('navigate', (event) => {\n  if (!event.canIntercept || event.hashChange) return;\n  event.intercept({ handler: () => resolve(event.destination.url) });\n});\n\nresolve(location.href);",
          },
          {
            type: "p",
            text:
              "Order matters, exactly as it does in Express: put specific routes before wildcards. Because `exec()` returns the groups already split out, the handlers never touch the raw path. If you have not met the Navigation API, the [practical guide to it](/blog/navigation-api-practical-guide) covers the interception model used above.",
          },
        ],
      },
      {
        heading: "Use 2: routing inside a service worker",
        blocks: [
          {
            type: "p",
            text:
              "Service workers were the original motivation for the API. A fetch handler that decides caching strategy by URL is usually a wall of `url.pathname.startsWith(...)`; patterns make the intent readable and let you pin the origin so you never cache someone else's responses by accident.",
          },
          {
            type: "code",
            language: "javascript",
            code:
              "const images = new URLPattern({ pathname: '/images/*.(png|jpg|webp)', baseURL: self.location.origin });\nconst api    = new URLPattern({ pathname: '/api/:version/*', baseURL: self.location.origin });\n\nself.addEventListener('fetch', (event) => {\n  const url = event.request.url;\n  if (images.test(url)) {\n    event.respondWith(cacheFirst(event.request));\n  } else if (api.test(url)) {\n    const { version } = api.exec(url).pathname.groups;\n    event.respondWith(networkFirst(event.request, version));\n  }\n});",
          },
          {
            type: "p",
            text:
              "Alternation is a regex group, `(png|jpg|webp)`, not a brace list; braces only group text so a modifier can apply to it. That is the kind of detail that is easy to get subtly wrong, so keep a small test file of URLs that should and should not match and run it in CI.",
          },
        ],
      },
      {
        heading: "Use 3: Node.js servers and edge functions",
        blocks: [
          {
            type: "p",
            text:
              "Node.js 24 exposes `URLPattern` on the global object with no import, and the same class is available in Deno, Bun and Cloudflare Workers. That makes it a reasonable zero-dependency router for small HTTP services and for edge middleware, where every kilobyte of bundle is paid on each cold start.",
          },
          {
            type: "code",
            language: "javascript",
            code:
              "import { createServer } from 'node:http';\n\nconst userById = new URLPattern({ pathname: '/users/:id(\\\\d+)' });\n\ncreateServer((req, res) => {\n  const url = new URL(req.url, 'http://localhost');\n  const m = userById.exec(url);\n  if (m && req.method === 'GET') {\n    res.end(JSON.stringify({ id: Number(m.pathname.groups.id) }));\n    return;\n  }\n  res.statusCode = 404;\n  res.end();\n}).listen(3000);",
          },
          {
            type: "p",
            text:
              "On Node 22 and earlier the class is not global; the `urlpattern-polyfill` package provides it and is what most frameworks that support older runtimes ship.",
          },
        ],
      },
      {
        heading: "Support and polyfill",
        blocks: [
          {
            type: "list",
            items: [
              "Chrome and Edge 95 and later, including inside workers and service workers.",
              "Firefox 142 and later (August 2025).",
              "Safari 26 and later (September 2025). The feature is Baseline 2025, Newly available, which means it works in current browsers but not in the two-to-three-year-old ones a cautious team still supports.",
              "Node.js 24 and later as a global; Deno, Bun and Cloudflare Workers also provide it.",
              "Elsewhere, the `urlpattern-polyfill` package implements the WHATWG spec and can be loaded conditionally with `if (!('URLPattern' in globalThis))`.",
            ],
          },
        ],
      },
      {
        heading: "Gotchas worth knowing before you ship",
        blocks: [
          {
            type: "list",
            items: [
              "A pathname pattern must start with `/`; a pattern of `books/:id` will not match anything, silently.",
              "Unspecified components are wildcards, not empty. A pattern with only `pathname` matches on every host. Set `hostname` or use a base URL when that matters, especially in service workers.",
              "`search` and `hash` are matched too. If you leave them out they are `*`, which is what you want; if you set `search: ''` the pattern only matches URLs with no query string.",
              "Wildcards are greedy. `/a/*/b` on `/a/x/b/y/b` captures `x/b/y`.",
              "Group values come back URL-encoded as they appeared in the input; decode with `decodeURIComponent` if you are going to display them.",
              "Constructing patterns is comparatively expensive. Build them once at module load, not inside the request handler.",
              "TypeScript: recent versions of the DOM lib and of `@types/node` declare `URLPattern`; if your toolchain does not know the type, the polyfill package ships its own declarations and `declare global` is a one-line fix.",
            ],
          },
        ],
      },
      {
        heading: "When not to use it",
        blocks: [
          {
            type: "p",
            text:
              "URLPattern is a matcher, not a router. It does not do route ranking, nested layouts, data loading, prefetching or history management; if you need those, a framework router is still the right call, and several of them use `URLPattern` internally anyway. It is also not a replacement for the `URL` class: parse with `URL`, match with `URLPattern`. And if your matching is a single `startsWith`, keep the `startsWith`; the API earns its place when there are several routes with parameters, which is exactly when hand-written parsing starts to grow bugs.",
          },
          {
            type: "p",
            text:
              "For the other side of the same problem, building a URL rather than reading one, `URL` and `URLSearchParams` remain the tools; and if you are doing this inside an abortable fetch pipeline, the [AbortController guide](/blog/abortcontroller-abortsignal-practical-guide) pairs naturally with pattern-based routing in workers.",
          },
        ],
      },
    ],
  },
  {
    slug: "aborterror-signal-is-aborted-without-reason-fix",
    title: "\"AbortError: signal is aborted without reason\" — What It Means and How to Fix It (fetch, React, Next.js)",
    description:
      "The AbortError 'signal is aborted without reason' comes from calling abort() with no reason. Where it shows up (fetch cleanup, React Strict Mode, Next.js, axios), how to silence it correctly, and how to pass a real reason.",
    datePublished: "2026-10-09",
    readingMinutes: 7,
    content: [
      {
        blocks: [
          {
            type: "p",
            text: "If you have an uncaught `AbortError: signal is aborted without reason` in your console, you are looking at one of the most misread errors in frontend JavaScript. It is not a bug in fetch, it is rarely a network problem, and in most apps it is not even an error in the sense of something going wrong. It is the browser telling you, in slightly clumsy words, that **somebody called `controller.abort()` and did not say why**. This post explains exactly what the message means, the four places it usually comes from, and how to fix each one properly instead of wrapping everything in an empty `catch`.",
          },
        ],
      },
      {
        heading: "Where the message comes from",
        blocks: [
          {
            type: "p",
            text: "Every `AbortController` has a `signal`, and every signal has a `reason` property. When you call `abort()` with no argument, the browser fills `signal.reason` with a default `DOMException` whose name is `AbortError` and whose message is `signal is aborted without reason`. Any promise that was listening to that signal, most commonly a `fetch()`, rejects with that same exception. Chrome and Edge produce the exact text above; Firefox and Safari word it slightly differently (Safari says `Fetch is aborted` for fetch, for example), but the mechanism is identical.",
          },
          {
            type: "code",
            language: "js",
            code: "const controller = new AbortController();\n\nfetch('/api/data', { signal: controller.signal })\n  .catch((err) => {\n    console.log(err.name);    // 'AbortError'\n    console.log(err.message); // 'signal is aborted without reason'\n  });\n\ncontroller.abort(); // no argument -> default reason",
          },
          {
            type: "p",
            text: "So the message is literally descriptive. The signal was aborted, and no reason was supplied. The fix is almost never to prevent the abort. The abort is usually correct: a component unmounted, the user navigated away, a newer request superseded an older one. The fix is to handle the rejection as the expected outcome it is, and, where it helps, to abort with a reason so the message tells you something useful.",
          },
        ],
      },
      {
        heading: "Cause 1: a fetch cleanup in useEffect (and React Strict Mode)",
        blocks: [
          {
            type: "p",
            text: "The classic source is the recommended data-fetching pattern in React: create a controller in `useEffect`, pass its signal to `fetch`, and abort in the cleanup. That is good code. The error appears because in development, React 18 and 19 run every effect twice under Strict Mode: mount, unmount, mount again. The first cleanup aborts the first fetch, which rejects, and if the rejection is not caught it is logged as an uncaught error.",
          },
          {
            type: "code",
            language: "jsx",
            code: "useEffect(() => {\n  const controller = new AbortController();\n\n  fetch('/api/user', { signal: controller.signal })\n    .then((r) => r.json())\n    .then(setUser)\n    .catch((err) => {\n      if (err.name === 'AbortError') return; // expected: effect cleaned up\n      setError(err);\n    });\n\n  return () => controller.abort();\n}, []);",
          },
          {
            type: "p",
            text: "Two details matter. Check `err.name === 'AbortError'`, not the message text, because the message differs between browsers and can change. And return early rather than swallowing all errors: the empty `catch(() => {})` you will find in many answers hides the real failures (a 500, a JSON parse error) along with the harmless abort. If you have read our guide to the [useEffect cleanup function](/blog/react-useeffect-cleanup-function-guide), this is the fetch-specific version of the same idea: cleanup should cancel work, and cancelled work should be treated as cancelled, not as broken.",
          },
        ],
      },
      {
        heading: "Cause 2: aborting a previous request when a new one starts",
        blocks: [
          {
            type: "p",
            text: "Search boxes and filters often keep one controller in a ref and abort it whenever a new keystroke triggers a fresh request. Every superseded request then rejects with `signal is aborted without reason`. Again the abort is right; the noise is the problem. Give the abort a reason so the log tells you which path produced it, and branch on `signal.aborted` after the await rather than relying on the error alone.",
          },
          {
            type: "code",
            language: "js",
            code: "let current = null;\n\nasync function search(query) {\n  current?.abort(new DOMException('Superseded by a newer query', 'AbortError'));\n  const controller = new AbortController();\n  current = controller;\n\n  try {\n    const res = await fetch('/api/search?q=' + encodeURIComponent(query), {\n      signal: controller.signal,\n    });\n    if (controller.signal.aborted) return; // a newer search started meanwhile\n    render(await res.json());\n  } catch (err) {\n    if (controller.signal.aborted) return; // expected\n    throw err;\n  }\n}",
          },
          {
            type: "p",
            text: "Passing a `DOMException` with the name `AbortError` keeps the error compatible with any code that checks `err.name`. You can pass anything as the reason, a string or an `Error`, but then `fetch` rejects with that value instead of an `AbortError`, which breaks the usual checks. For a timeout, use the built-in `AbortSignal.timeout(ms)` instead; it rejects with a `TimeoutError`, which is a different name and a different meaning. We cover that in [AbortSignal.timeout and AbortSignal.any](/blog/abortsignal-timeout-any-request-timeouts).",
          },
        ],
      },
      {
        heading: "Cause 3: Next.js, routers and frameworks aborting for you",
        blocks: [
          {
            type: "p",
            text: "Frameworks abort requests on your behalf more often than you would think. In the Next.js App Router, a navigation during a pending Server Action or a `fetch` in a client component can abort the in-flight request; React Router's loaders pass a `request.signal` that is aborted when the user navigates away before the loader finishes; TanStack Query and SWR cancel superseded queries. In each case the library is doing the right thing, and the error surfaces because application code awaited the result without expecting cancellation.",
          },
          {
            type: "p",
            text: "The fix is the same discipline: treat `AbortError` as a normal control-flow outcome. In a React Router loader, pass `request.signal` down to your own fetch and let the abort propagate; do not catch it, because the router expects the loader to reject. In data-fetching libraries, use the cancellation hooks they provide (TanStack Query hands you a `signal` in the query function) rather than creating your own controller that the library does not know about. If you see the error only in development and never in production builds, it is almost certainly Strict Mode double-invocation from Cause 1, and your production users are not seeing it.",
          },
        ],
      },
      {
        heading: "Cause 4: axios and other libraries that wrap fetch",
        blocks: [
          {
            type: "p",
            text: "axios accepts the same `signal` option and surfaces an abort as a `CanceledError` whose `code` is `ERR_CANCELED`; depending on the adapter the underlying message can still be `signal is aborted without reason`. Check with `axios.isCancel(err)` instead of inspecting names. Libraries that build on fetch, such as `ky` and `ofetch`, generally rethrow the original `AbortError` unchanged, so the `err.name` check works. Node.js 18 and later use the same undici-based fetch and the same default message, so a Node script that aborts a request without a reason prints the identical line; the browser is not special here.",
          },
        ],
      },
      {
        heading: "A small helper that makes this disappear",
        blocks: [
          {
            type: "p",
            text: "Once you accept that aborts are expected, most codebases end up with a two-line predicate and use it everywhere instead of re-deriving the rule in each catch block. Add the `TimeoutError` name if you also use `AbortSignal.timeout` and want timeouts handled separately from user-driven cancellation.",
          },
          {
            type: "code",
            language: "ts",
            code: "export function isAbortError(err: unknown): boolean {\n  return (\n    (err instanceof DOMException && err.name === 'AbortError') ||\n    (typeof err === 'object' && err !== null && (err as { name?: string }).name === 'AbortError')\n  );\n}\n\n// usage\ntry {\n  const data = await load(signal);\n  setState(data);\n} catch (err) {\n  if (isAbortError(err)) return; // cancelled on purpose\n  reportError(err);\n}",
          },
          {
            type: "p",
            text: "If you also want the abort to carry a reason you can read later, `signal.throwIfAborted()` is handy inside long async functions: it throws `signal.reason` immediately if the signal is already aborted, which lets you bail out between steps without waiting for the next fetch to fail. Our broader [AbortController and AbortSignal guide](/blog/abortcontroller-abortsignal-practical-guide) covers that and the other members of the API.",
          },
        ],
      },
      {
        heading: "What not to do",
        blocks: [
          {
            type: "list",
            items: [
              "Do not remove the cleanup abort to make the message go away. You will trade a harmless log line for state updates on unmounted components and stale responses overwriting fresh ones.",
              "Do not disable React Strict Mode to hide it. Strict Mode is showing you a real production scenario (fast navigation) in slow motion.",
              "Do not match on the message string. It differs between Chrome, Firefox, Safari and Node, and it changes when you start passing reasons.",
              "Do not swallow every error in the same catch. Filter `AbortError` out, and let everything else reach your error reporting.",
            ],
          },
          {
            type: "p",
            text: "Handled this way, `signal is aborted without reason` stops being an error you see at all. The abort still happens, exactly when it should; your code simply knows it asked for it.",
          },
        ],
      },
    ],
  },
  {
    slug: "run-typescript-in-nodejs-natively-type-stripping-guide",
    title: "Run TypeScript in Node.js Without a Build Step: Type Stripping Explained (Node 22, 24 and 26)",
    description:
      "Node.js now runs .ts files directly by stripping types. Which versions support it, what syntax is not allowed, the tsconfig to pair with it, the gotchas with imports and enums, and when you still need tsx or a bundler.",
    datePublished: "2026-10-10",
    readingMinutes: 8,
    content: [
      {
        blocks: [
          {
            type: "p",
            text: "For years, running a TypeScript file in Node meant choosing a loader: ts-node, tsx, a bundler, or a watch task that compiled to JavaScript first. That is no longer the default experience. Node.js can now execute a .ts file directly by *stripping* the types and running what is left, with no configuration and no dependency. It is fast because it does almost nothing: inline type annotations are replaced with whitespace, so even line and column numbers stay correct without source maps.",
          },
          {
            type: "p",
            text: "The catch is in that word *almost*. Type stripping handles the TypeScript that can be erased and refuses the TypeScript that would need to be compiled. This guide covers which Node versions support it, what is and is not allowed, the tsconfig settings that keep you inside the lines, and the cases where you still want a real tool. Everything here is taken from the current Node.js documentation on the TypeScript module.",
          },
        ],
      },
      {
        heading: "Which Node.js versions run TypeScript natively",
        blocks: [
          {
            type: "p",
            text: "The feature arrived in stages, and the version you have decides whether you need a flag:",
          },
          {
            type: "list",
            items: [
              "**Node 22.6.0**: type stripping added behind a flag.",
              "**Node 22.7.0**: an `--experimental-transform-types` flag added for the non-erasable syntax (enums, namespaces with code).",
              "**Node 23.6.0 and 22.18.0**: type stripping enabled by default. You can run `node app.ts` with no flag.",
              "**Node 24.3.0 and 22.18.0**: the experimental warning is no longer printed.",
              "**Node 25.2.0 and 24.12.0**: type stripping is marked stable.",
              "**Node 26.0.0**: `--experimental-transform-types` is removed. Only erasable syntax is supported by Node itself.",
            ],
          },
          {
            type: "p",
            text: "So on any current LTS line (22.18+, 24.x) and on 26, the following just works, and the flag to turn the behaviour *off* is `--no-strip-types`:",
          },
          {
            type: "code",
            language: "bash",
            code: `# no flag, no dependency
node src/server.ts

# disable type stripping (for example to prove a file is plain JS)
node --no-strip-types src/server.ts`,
          },
        ],
      },
      {
        heading: "What \"erasable\" means in practice",
        blocks: [
          {
            type: "p",
            text: "Node only removes type syntax; it never generates new JavaScript. Anything that exists at runtime in TypeScript but not in JavaScript cannot be stripped and raises `ERR_UNSUPPORTED_TYPESCRIPT_SYNTAX`. The documented list:",
          },
          {
            type: "list",
            items: [
              "`enum` declarations (both regular and `const enum`). Use a plain object with `as const` instead.",
              "`namespace` blocks that contain runtime code. A namespace that only exports types is fine.",
              "Parameter properties in constructors (`constructor(private x: number)`). Declare the field and assign it explicitly.",
              "`import x = require(...)` style import aliases.",
              "Decorators. They are a TC39 Stage 3 proposal that Node does not transform, so they are a parser error, not a stripped type.",
              "`paths` from tsconfig. Node does not read tsconfig at all; use package.json subpath imports starting with `#` instead.",
              "`.tsx` files. JSX is not supported by the stripper.",
            ],
          },
          {
            type: "code",
            language: "ts",
            code: `// fine: type-only namespace is erased
namespace Shapes {
  export type Point = { x: number; y: number };
}

// error: ERR_UNSUPPORTED_TYPESCRIPT_SYNTAX
namespace Counter {
  export let count = 1;
}

// error: enums need a transform
enum Color { Red, Green }

// fine: same idea, plain JavaScript
const Color = { Red: 0, Green: 1 } as const;
type Color = (typeof Color)[keyof typeof Color];`,
          },
          {
            type: "p",
            text: "TypeScript 5.8 added a compiler option that enforces exactly this rule at type-check time: `erasableSyntaxOnly`. Turn it on and `tsc` will flag an enum or a parameter property before Node ever sees it.",
          },
        ],
      },
      {
        heading: "The tsconfig that matches Node's behaviour",
        blocks: [
          {
            type: "p",
            text: "Node ignores tsconfig.json entirely, but your editor and `tsc` do not, so the goal is a config that reports the same things Node will reject. The Node documentation recommends TypeScript 5.8 or newer with this set:",
          },
          {
            type: "code",
            language: "json",
            code: `{
  "compilerOptions": {
    "noEmit": true,
    "target": "esnext",
    "module": "nodenext",
    "rewriteRelativeImportExtensions": true,
    "erasableSyntaxOnly": true,
    "verbatimModuleSyntax": true
  }
}`,
          },
          {
            type: "list",
            items: [
              "`noEmit` is optional. Keep it if Node is the only thing that runs the files (scripts, servers). Drop it if you also publish compiled JavaScript.",
              "`module: nodenext` makes `tsc` apply the same ESM and CommonJS rules Node applies, including mandatory file extensions.",
              "`verbatimModuleSyntax` forces you to write `import type` for types, which Node needs (see below).",
              "`rewriteRelativeImportExtensions` lets `tsc` rewrite `./file.ts` to `./file.js` when you *do* emit, so one import style serves both worlds.",
              "`erasableSyntaxOnly` is the guard rail for everything in the previous section.",
            ],
          },
        ],
      },
      {
        heading: "Imports: extensions are mandatory and types must say so",
        blocks: [
          {
            type: "p",
            text: "Two rules trip up almost everyone moving from a bundler. First, Node resolves TypeScript files the same way it resolves JavaScript: no extension guessing. `import './file'` is not supported; you must write `import './file.ts'`, and the same applies to `require('./file.ts')` in CommonJS files.",
          },
          {
            type: "p",
            text: "Second, Node cannot tell whether an imported name is a type or a value, because it does not type-check. If you import a type without the `type` keyword, Node treats it as a value import, looks for an export that does not exist at runtime, and fails. Always mark types:",
          },
          {
            type: "code",
            language: "ts",
            code: `// wrong at runtime: Node looks for a value export called User
import { User, loadUser } from "./users.ts";

// right
import { loadUser, type User } from "./users.ts";
// or
import type { User } from "./users.ts";
import { loadUser } from "./users.ts";`,
          },
          {
            type: "p",
            text: "Module system detection follows the usual rules: a `.ts` file is ESM when the nearest package.json has `\"type\": \"module\"`, `.mts` is always ESM, `.cts` is always CommonJS, and Node does not convert between them. If you have never thought about this before, our guide to [importing JSON in Node.js](/blog/import-json-in-nodejs) walks through the same ESM versus CommonJS split from a different angle.",
          },
        ],
      },
      {
        heading: "What you do not get",
        blocks: [
          {
            type: "list",
            items: [
              "**No type checking.** Node strips types; it never validates them. Run `tsc --noEmit` in CI or your editor, or the first wrong type reaches production silently.",
              "**No tsconfig.** Path aliases, `target` downlevelling, `experimentalDecorators`: none of it applies. If your code depends on those, it depends on a compiler.",
              "**No source maps,** and no need for them: because types become whitespace, stack traces already point at the right lines.",
              "**No TypeScript inside node_modules.** Node refuses to strip types from dependencies; packages must ship JavaScript (and ideally `.d.ts` files).",
              "**No REPL support.** `--eval` and stdin work (set the module system with `--input-type`), but the interactive REPL, `--check` and `inspect` do not accept TypeScript syntax.",
            ],
          },
        ],
      },
      {
        heading: "When to reach for tsx or a bundler anyway",
        blocks: [
          {
            type: "p",
            text: "Native stripping is the right default for scripts, CLIs, small servers and anything you control end to end. It is not a drop-in replacement for every setup. Reach for a tool when:",
          },
          {
            type: "list",
            items: [
              "Your codebase uses enums, parameter properties or decorators (NestJS and TypeORM projects, for example) and migrating them is not on the table.",
              "You rely on tsconfig `paths` and cannot switch to `#` subpath imports.",
              "You need `.tsx`, or you ship to browsers and need bundling, minification or tree-shaking.",
              "You want the REPL or `node inspect` to understand TypeScript.",
            ],
          },
          {
            type: "p",
            text: "The Node docs themselves point to `tsx` as the escape hatch, and it composes with Node's own loader API rather than replacing it:",
          },
          {
            type: "code",
            language: "bash",
            code: `npm install --save-dev tsx
npx tsx your-file.ts
# or keep node as the entry point and register tsx as a loader
node --import=tsx your-file.ts`,
          },
        ],
      },
      {
        heading: "A migration checklist for an existing project",
        blocks: [
          {
            type: "list",
            items: [
              "Upgrade to Node 22.18+, 24 or 26 and TypeScript 5.8+.",
              "Add `erasableSyntaxOnly` and `verbatimModuleSyntax` to tsconfig and run `tsc --noEmit`. Every error it reports is something Node would also reject or misread.",
              "Replace enums with `as const` objects, parameter properties with explicit fields, and `paths` with `#` subpath imports in package.json.",
              "Add `.ts` extensions to every relative import. A codemod or a careful search-and-replace handles most of it.",
              "Change your start script to `node src/index.ts` and delete the loader from `devDependencies` if nothing else needs it.",
              "Keep `tsc --noEmit` in CI. Type stripping made the build step optional; it did not make the type checker optional.",
            ],
          },
          {
            type: "p",
            text: "Done this way, the project keeps full TypeScript tooling in the editor while the runtime path becomes `node file.ts`: no compile step, no loader, nothing to configure, and stack traces that point at the file you actually wrote. Pair it with the newer language features we have covered, such as [import defer](/blog/import-defer-lazy-module-evaluation) and [import attributes for JSON modules](/blog/json-modules-import-attributes), and a modern Node project needs remarkably little build machinery at all.",
          },
        ],
      },
    ],
  },
  {
    slug: "crypto-randomuuid-is-not-a-function-fix",
    title: "crypto.randomUUID is not a function: Why It Happens (HTTP, Old Node, Safari) and How to Fix It",
    description:
      "crypto.randomUUID() only exists in secure contexts and newer runtimes. The four causes of 'crypto.randomUUID is not a function', how to tell which one you have, and a safe fallback that does not silently produce weak IDs.",
    datePublished: "2026-10-13",
    readingMinutes: 7,
    content: [
      {
        blocks: [
          {
            type: "p",
            text: "`crypto.randomUUID()` is the nicest way to get a UUID in JavaScript: one call, no dependency, cryptographically random, built into every modern browser and into Node. Which makes it all the more annoying when the console says `TypeError: crypto.randomUUID is not a function` on a machine where it worked yesterday. The function has not gone anywhere. You are calling it in a place where it is not exposed, and there are exactly four such places. This post walks through them in the order you should check, then gives a fallback that is safe rather than merely quiet.",
          },
        ],
      },
      {
        heading: "What crypto.randomUUID actually is",
        blocks: [
          {
            type: "p",
            text: "`randomUUID()` is a method on the Web Crypto `Crypto` interface, reachable in browsers as `crypto.randomUUID()` (or `self.crypto.randomUUID()` in a worker). It returns a 36-character string containing a version 4 UUID, for example `36b8f84d-df4e-4d49-b662-bcde71a8764f`, generated from a cryptographically strong random source. It has been available across all major browsers since March 2022 and is marked Baseline widely available on MDN. Node.js has had `randomUUID()` on its `crypto` module since v14.17, and since Node 19 the Web Crypto `crypto` object is also a global, so the browser-style call works unchanged.",
          },
          {
            type: "p",
            text: "Two properties explain almost every error report. First, in browsers the method is only exposed in a **secure context**: MDN's wording is that the feature \"is available only in secure contexts (HTTPS), in some or all supporting browsers\". Second, the global object it hangs off is not the same thing everywhere: in older Node versions `crypto` is a module you import, not a global, and in some environments a local variable named `crypto` shadows the real one.",
          },
        ],
      },
      {
        heading: "Cause 1: the page is not a secure context (plain HTTP)",
        blocks: [
          {
            type: "p",
            text: "This is the one that bites in the wild. Your app works on `https://app.example.com` and on `http://localhost:3000`, then somebody opens it on `http://192.168.1.20:3000` from their phone, or on `http://staging.internal`, and `crypto.randomUUID is not a function` appears. `localhost` and `127.0.0.1` count as secure contexts; any other plain-HTTP origin does not, and in a non-secure context the method is simply absent from the `crypto` object. `crypto.getRandomValues()` is still there, which is the clue: if `typeof crypto.getRandomValues === 'function'` but `typeof crypto.randomUUID === 'undefined'`, you are almost certainly on HTTP.",
          },
          {
            type: "code",
            language: "js",
            code: "console.log(window.isSecureContext);          // false on http://192.168.1.20:3000\nconsole.log(typeof crypto.getRandomValues);   // 'function' everywhere\nconsole.log(typeof crypto.randomUUID);        // 'undefined' here, 'function' on https",
          },
          {
            type: "p",
            text: "The real fix is to serve the page over HTTPS, which you want for a dozen other reasons (service workers, clipboard, geolocation and most new APIs are gated the same way). For a LAN dev server, tools such as mkcert give you a locally trusted certificate in a minute, and Vite and Next both accept it. If you cannot change the origin, use the fallback at the end of this post.",
          },
        ],
      },
      {
        heading: "Cause 2: an old browser or WebView",
        blocks: [
          {
            type: "p",
            text: "Support arrived in Chrome and Edge 92, Firefox 95 and Safari 15.4. That last one matters: Safari 15.4 shipped in March 2022, so an iPhone or iPad stuck on iOS 15.3 or earlier, or an older macOS Safari, throws this error on an HTTPS page too. The same goes for embedded WebViews in older apps, smart TVs, kiosks and some corporate browser builds. Check `navigator.userAgent` in your error reporting; if every occurrence comes from one old engine, this is your cause, and a feature-detected fallback is the only option.",
          },
        ],
      },
      {
        heading: "Cause 3: Node.js without the global crypto",
        blocks: [
          {
            type: "p",
            text: "In Node the function exists from v14.17.0 onwards, but only on the `crypto` module. The global `crypto` object that mirrors the browser's Web Crypto arrived in Node 19 (it was behind the `--experimental-global-webcrypto` flag in 17.6 to 18). So on Node 16 or 18, browser-style code throws, while an explicit import works fine:",
          },
          {
            type: "code",
            language: "js",
            code: "// Fails on Node 16/18: `crypto` here is the module, or not defined at all\ncrypto.randomUUID();\n\n// Works on Node >= 14.17 and in every later version\nimport { randomUUID } from 'node:crypto';\nconst id = randomUUID();\n\n// Also works, and is the same object the browser exposes, on Node >= 19\nglobalThis.crypto.randomUUID();",
          },
          {
            type: "p",
            text: "A common variant is `ReferenceError: crypto is not defined` rather than `is not a function`: that is Node 16 or earlier with no import. Either way, `node --version` tells you where you stand, and if you still ship to Node 18 the explicit `node:crypto` import is the portable choice. If this sounds like a cousin of the `structuredClone is not defined` error, it is: same family of \"browser globals that Node adopted one version at a time\", and the same remedy; see [structuredClone is not defined: fix](/blog/structuredclone-is-not-defined-fix).",
          },
        ],
      },
      {
        heading: "Cause 4: something is shadowing crypto",
        blocks: [
          {
            type: "p",
            text: "The last cause is self-inflicted. A file does `import crypto from 'crypto-js'`, or declares `const crypto = require('./lib/crypto')`, or a bundler polyfills `crypto` with an old browserify shim that predates `randomUUID`. Now `crypto` refers to something that has `AES` and `SHA256` but no `randomUUID`, and the error message is identical to the other three. Search the failing module for `crypto` declarations and imports, and in a browser check `crypto === window.crypto` in the scope that fails. Webpack 4 projects and older React Native setups are the usual suspects for the polyfill version.",
          },
        ],
      },
      {
        heading: "A fallback that fails safe",
        blocks: [
          {
            type: "p",
            text: "Most snippets that circulate for this error fall back to `Math.random()`. That gives you a string that looks like a UUID but is not cryptographically random, which is fine for a React key and dangerous for a session token, a password-reset link or anything an attacker benefits from predicting. A better fallback uses `crypto.getRandomValues()`, which is exposed in non-secure contexts and in every browser that matters, and only reaches for `Math.random()` when you explicitly allow it:",
          },
          {
            type: "code",
            language: "js",
            code: "export function uuid({ allowWeak = false } = {}) {\n  const c = globalThis.crypto;\n  if (c && typeof c.randomUUID === 'function') return c.randomUUID();\n\n  if (c && typeof c.getRandomValues === 'function') {\n    const b = c.getRandomValues(new Uint8Array(16));\n    b[6] = (b[6] & 0x0f) | 0x40; // version 4\n    b[8] = (b[8] & 0x3f) | 0x80; // RFC 4122 variant\n    const h = [...b].map((x) => x.toString(16).padStart(2, '0')).join('');\n    return h.slice(0, 8) + '-' + h.slice(8, 12) + '-' + h.slice(12, 16) + '-' + h.slice(16, 20) + '-' + h.slice(20);\n  }\n\n  if (!allowWeak) {\n    throw new Error('No cryptographically secure random source available');\n  }\n  // Only for non-security IDs (list keys, log correlation) on ancient engines\n  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (ch) => {\n    const r = (Math.random() * 16) | 0;\n    return (ch === 'x' ? r : (r & 0x3) | 0x8).toString(16);\n  });\n}",
          },
          {
            type: "p",
            text: "The two bit-twiddling lines set the version nibble to 4 and the variant bits to `10`, which is what makes the result a valid v4 UUID rather than 32 random hex digits with dashes. In Node, replace the first line with an import from `node:crypto` if you need to support versions before 19. The uuid package on npm does the same detection for you and is the right answer if you already depend on it; the point of the snippet is that you do not need a dependency to get this right.",
          },
        ],
      },
      {
        heading: "Which cause do I have? A 30-second checklist",
        blocks: [
          {
            type: "list",
            items: [
              "Open the console on the failing page and run `window.isSecureContext`. `false` means cause 1: serve over HTTPS or use the fallback.",
              "Still `true`? Check the browser version. Safari below 15.4, Chrome below 92, Firefox below 95 or an old WebView means cause 2.",
              "Running in Node? `node --version` below 19 and browser-style `crypto.randomUUID()` means cause 3: import from `node:crypto`.",
              "Everything looks modern? `grep -rn \"crypto\" src/` for imports and variables that shadow the global: cause 4.",
              "In all four cases, feature-detect with `typeof crypto?.randomUUID === 'function'` rather than catching the TypeError after the fact.",
            ],
          },
          {
            type: "p",
            text: "If you are hitting this in the middle of a fetch timeout or cancellation flow, where request IDs are usually minted, the related guides on [AbortSignal.timeout and AbortSignal.any](/blog/abortsignal-timeout-any-request-timeouts) and the matching [AbortSignal.timeout is not a function fix](/blog/abortsignal-timeout-is-not-a-function-fix) cover the same \"modern API, old runtime\" pattern from the other side.",
          },
        ],
      },
    ],
  },
  {
    slug: "nodejs-26-lts-october-2026-which-node-version-to-use-new-release-schedule",
    title: "Node.js 26 Becomes LTS on 28 October 2026: Which Node Version to Use Now, and How the New Yearly Release Schedule Works",
    description:
      "Node.js 26 enters Active LTS on 28 October 2026, Node 24 moves to maintenance, Node 22 is on its way out, and Node 27 starts a new one-release-a-year cycle with alpha builds. What to run in production, what to upgrade, and when.",
    datePublished: "2026-10-16",
    readingMinutes: 8,
    content: [
      {
        blocks: [
          {
            type: "p",
            text: "If you ask a search engine for the current Node.js LTS version you get a different answer depending on which cached page it found, and in late October 2026 the answer changes again. Node.js 26 is scheduled to become the Active LTS line on **28 October 2026**, Node 24 moves to Maintenance LTS at the same time, Node 22 is already in maintenance with six months left, and Node 27 will be the first release under a new annual schedule that drops the odd/even distinction entirely. This post lays out what each line is, what you should be running, and what the schedule change means for your upgrade cadence.",
          },
        ],
      },
      {
        heading: "The state of the release lines in October 2026",
        blocks: [
          {
            type: "p",
            text: "Node.js has three kinds of release line. **Current** is the newest major, where new features land first. **Active LTS** gets new features that are stable enough to backport, plus bug and security fixes, and is what the project recommends for production. **Maintenance LTS** gets critical bug fixes and security patches only. Each even-numbered major historically spends about six months as Current, then roughly a year as Active LTS and a further 18 months in maintenance, for 30 months of LTS and three years of total life.",
          },
          {
            type: "p",
            text: "Here is where the lines stand, per the Node.js release schedule as of mid-October 2026 (dates are the project's planned ones and can shift by a few days):",
          },
          {
            type: "list",
            items: [
              "**Node 22 (Jod):** released April 2024, Active LTS since October 2024, Maintenance since 21 October 2025, **end of life 30 April 2027**. Six months of security patches left.",
              "**Node 24 (Krypton):** released May 2025, Active LTS since 28 October 2025, **moves to Maintenance on 20 October 2026**, end of life 30 April 2028. The latest 24.x at the time of writing is 24.22.0.",
              "**Node 26:** released 5 May 2026, Current today (26.12.0 at the time of writing), **Active LTS from 28 October 2026**, Maintenance from 20 October 2027, end of life 30 April 2029.",
              "**Node 25:** the last odd-numbered release. It reached end of life on 31 March 2026 and should not be in use anywhere.",
              "**Node 27:** not released yet. Under the new schedule it starts as an alpha in October 2026 and ships as 27.0.0 in April 2027.",
            ],
          },
        ],
      },
      {
        heading: "Which Node version should you use?",
        blocks: [
          {
            type: "p",
            text: "The rule the project itself gives is simple: production applications should run an Active LTS or Maintenance LTS release, never Current. Applying that in late October 2026:",
          },
          {
            type: "list",
            items: [
              "**New projects and anything you deploy regularly:** Node 26. From 28 October it is the Active LTS line, it has the longest runway (security fixes to April 2029), and it is what the ecosystem's CI matrices will target first from now on.",
              "**Existing services on Node 24:** no rush, but plan. Node 24 keeps getting critical fixes until April 2028, so it is safe to stay on for a while. Treat the 20 October maintenance switch as the trigger to schedule the 24 to 26 upgrade in the next quarter or two, before the library ecosystem starts dropping 24 from its support ranges.",
              "**Anything still on Node 22:** upgrade now. You have until 30 April 2027, and the path from 22 straight to 26 skips a line, which is normal and supported; test it, because two majors of native-addon ABI and V8 changes are involved.",
              "**Node 25 or anything older than 22:** these receive no security fixes. Move them.",
            ],
          },
          {
            type: "p",
            text: "Pin the major, not the patch. In `package.json` an `engines` field like `\"node\": \">=24 <27\"` documents what you support; in CI, test against 24 and 26 for the next six months and drop 24 when your dependencies do. If you use a version manager, `fnm use 26`, `nvm install 26 --default` or `volta pin node@26` makes the switch local to the project. Docker images should use the `node:26` tag (or `node:26-slim` / `node:26-alpine`) rather than `node:latest`, which will jump to 27 next April whether you are ready or not.",
          },
        ],
      },
      {
        heading: "What you get by moving to 26",
        blocks: [
          {
            type: "p",
            text: "Each LTS brings a V8 that is at most about six months old at release, so moving from 24 to 26 picks up roughly a year of JavaScript engine changes, plus whatever landed in Node itself over the Current phase. Rather than list release notes that will be stale by the time you read this, check two things before upgrading: the `CHANGELOG` for the 26.x line on GitHub, and your native dependencies. Anything that compiles a C++ addon (sharp, bcrypt, better-sqlite3, node-canvas and friends) needs a prebuilt binary or a rebuild for the new ABI, and that is where upgrades actually fail. Pure-JavaScript dependencies almost never care.",
          },
          {
            type: "p",
            text: "Two features from recent lines are worth knowing about if you have been on 22 for a while, because they change how you write scripts: Node runs TypeScript files directly by stripping the types (covered in our [guide to native TypeScript in Node](/blog/run-typescript-in-nodejs-natively-type-stripping-guide)), and `import` attributes let you [import JSON modules](/blog/import-json-in-nodejs) without a loader. Both are stable in 24 and 26.",
          },
        ],
      },
      {
        heading: "The schedule change: one release a year from Node 27",
        blocks: [
          {
            type: "p",
            text: "For ten years, since the io.js merger, Node has shipped two majors a year: an even one in April that becomes LTS in October, and an odd one in October that never does. The odd releases existed as a testing ground for breaking changes. The project's data showed what most of us suspected: odd-numbered releases saw minimal adoption, the odd/even split confused newcomers, and many organisations only ever upgrade LTS to LTS. Maintaining security releases across four or five active lines at once, mostly with volunteer time, had become hard to sustain.",
          },
          {
            type: "p",
            text: "So, as of October 2026, the schedule becomes: **one major release per year, in April, promoted to LTS in October, and every release becomes LTS.** The odd-numbered test release is replaced by a six-month **alpha** phase. Version numbers now line up with the year of first Current release: 27.0.0 in 2027, 28.0.0 in 2028, and so on. The phases for each major are:",
          },
          {
            type: "list",
            items: [
              "**Alpha, 6 months (October to March):** early testing, semver-major changes allowed, versions like `27.0.0-alpha.1`. Signed, tagged and run through CITGM, but explicitly not for production.",
              "**Current, 6 months (April to October):** stabilisation, as today.",
              "**LTS, 30 months:** long-term support with security fixes, as today.",
              "**Total: 36 months** from first Current release to end of life, the same as the current LTS lifetime.",
            ],
          },
          {
            type: "p",
            text: "What does not change: the April/October rhythm, the 30-month LTS window, the overlap between consecutive LTS lines that lets you migrate, the testing and security process, and the promise that the newest release carries a V8 no more than about six months old. Node 26 is the last release under the old model; Node 27's alpha begins in October 2026, 27.0.0 ships in April 2027, becomes LTS in October 2027 and reaches end of life in April 2030.",
          },
        ],
      },
      {
        heading: "What the change means in practice",
        blocks: [
          {
            type: "p",
            text: "For application teams, the upgrade cadence becomes genuinely predictable: one new LTS every October, each supported for 30 months, so you can skip at most one and still be on a supported line. The 'should we try the odd release' conversation disappears, because there is no odd release. If you upgrade every October you are always on the newest LTS; if you upgrade every other October you are always on a maintenance line with a year of life left, which is the minimum you should accept.",
          },
          {
            type: "p",
            text: "For library authors the change is bigger. The alpha phase is where breaking changes now surface, and the project is asking maintainers to add alpha builds to CI as early as possible, because a bug that only shows up when 27.0.0 ships is a bug that reaches users. A matrix like `[24, 26, 27-alpha]` with the alpha job marked `continue-on-error` is the pragmatic version: you see breakage early without blocking releases on a prerelease. The authoritative schedule lives in `schedule.json` in the nodejs/Release repository, and the project says the forward dates may still be amended.",
          },
        ],
      },
      {
        heading: "A checklist for the 24-to-26 upgrade",
        blocks: [
          {
            type: "list",
            items: [
              "Run your test suite on 26 in CI before changing anything else. Most apps pass unchanged.",
              "Rebuild or update native addons; check each one's release notes for Node 26 support.",
              "Update the `engines` field and the Docker base image tag together, in one PR, so nothing drifts.",
              "Search your code for `process.version` checks and anything that parses the Node version string; those are the usual silent breakages.",
              "Deploy to one instance or one region first and watch memory and startup time for a day; V8 changes occasionally shift both.",
              "Put a calendar note on 20 October 2027 (26 to maintenance) and 28 October 2027 (27 becomes LTS). The new schedule makes those dates stable enough to plan around a year out.",
            ],
          },
          {
            type: "p",
            text: "The short version: Node 26 is the version to be on from 28 October 2026, Node 24 is fine for a while but now on the clock, Node 22 has six months, and from next year there is exactly one new Node per year, every one of them LTS.",
          },
        ],
      },
    ],
  },
  {
    slug: "scheduler-yield-break-up-long-tasks-inp-guide",
    title: "scheduler.yield(): How to Break Up Long Tasks Without Losing Your Place, and What to Do in Safari",
    description:
      "scheduler.yield() lets a long JavaScript task hand control back to the browser and resume ahead of other queued work. How it differs from setTimeout(0), how priority and abort signals are inherited from postTask, a chunking pattern for loops, the feature-detect fallback for Safari, and where it helps INP.",
    datePublished: "2026-10-17",
    readingMinutes: 8,
    content: [
      {
        blocks: [
          {
            type: "p",
            text: "A long task is any piece of main-thread work that runs for more than 50 milliseconds. While it runs, the browser cannot paint, cannot handle a click, and cannot scroll. Interaction to Next Paint (INP), the Core Web Vital that replaced First Input Delay, is largely a measurement of how often users hit one of those windows. The classic fix is to break the work into chunks and yield between them, and for years the only way to yield was `setTimeout(fn, 0)`, which has a nasty property: everything else that was already queued runs before your continuation does. `scheduler.yield()` is the browser API designed to fix that. This post covers what it does, how to use it in loops and event handlers, how it interacts with `scheduler.postTask()`, and how to write code that still works in Safari, which has not shipped it.",
          },
        ],
      },
      {
        heading: "What scheduler.yield() does",
        blocks: [
          {
            type: "p",
            text: "`scheduler.yield()` returns a promise. Awaiting it pauses the current task, lets the browser run anything pending (input handlers, rendering, other tasks), and then resumes your code in a new task. The promise resolves with `undefined`, or rejects with the abort reason if the surrounding `postTask()` task was aborted. The feature is exposed on `globalThis.scheduler`, in window and worker contexts.",
          },
          {
            type: "code",
            language: "javascript",
            code: "async function processAll(items) {\n  for (const item of items) {\n    process(item);          // a few ms of work\n    await scheduler.yield(); // let input and rendering run\n  }\n}",
          },
          {
            type: "p",
            text: "The important difference from `setTimeout` is where the continuation lands in the queue. A `setTimeout(0)` callback goes to the back of the task queue, behind any tasks that were queued while you were working, so a page with a busy event loop can leave your half-finished job waiting for a long time. A `scheduler.yield()` continuation goes into a boosted queue for its priority level: it runs before ordinary tasks of the same priority, after anything of higher priority. In practice the browser prefers to finish the task that yielded over starting new ones, which is exactly what you want when you are in the middle of something.",
          },
        ],
      },
      {
        heading: "Why setTimeout(0) is the wrong tool",
        blocks: [
          {
            type: "p",
            text: "Consider a click handler that updates the UI immediately and then does a heavier computation. With `setTimeout`, the pattern is: paint the spinner, schedule the computation, and hope nothing else gets in between. On a quiet page that works. On a page with analytics beacons, third-party scripts and a framework's own scheduling, the computation can land behind a pile of unrelated callbacks and the spinner spins for longer than the computation would have taken.",
          },
          {
            type: "code",
            language: "javascript",
            code: "button.addEventListener('click', async () => {\n  showSpinner();             // paints on the next frame\n  await scheduler.yield();   // continuation is prioritised\n  const result = heavyWork();\n  render(result);\n});",
          },
          {
            type: "p",
            text: "With `scheduler.yield()` the spinner still paints, input still gets handled, but `heavyWork()` runs as the next thing at user-visible priority rather than after whatever else happened to be waiting. Chrome's own description of the behaviour is that the continuation of a task is prioritised over starting new tasks.",
          },
        ],
      },
      {
        heading: "Priority and abort signals are inherited from postTask",
        blocks: [
          {
            type: "p",
            text: "On its own, `scheduler.yield()` continues at `user-visible` priority, the default. Inside a `scheduler.postTask()` callback it inherits that task's priority, including a priority that was changed dynamically with a `TaskController`. That makes it the natural partner for background work: post a task at `background` priority, yield inside it whenever you like, and every continuation stays in the background queue, behind user-visible work.",
          },
          {
            type: "code",
            language: "javascript",
            code: "async function indexDocuments(docs) {\n  for (const doc of docs) {\n    addToIndex(doc);\n    await scheduler.yield(); // inherits 'background'\n  }\n}\n\nscheduler.postTask(() => indexDocuments(allDocs), {\n  priority: 'background',\n});",
          },
          {
            type: "p",
            text: "Abort works the same way. A `yield()` cannot be aborted directly, but when it runs inside a `postTask()` task that has a signal, aborting the task also rejects any pending yield inside it, with the abort reason. That gives you a clean way to cancel a chunked job halfway through: the loop is suspended at an `await`, the signal fires, the `await` throws, and your `try/finally` cleans up.",
          },
          {
            type: "code",
            language: "javascript",
            code: "const controller = new TaskController({ priority: 'background' });\n\nscheduler.postTask(async () => {\n  try {\n    for (const chunk of chunks) {\n      work(chunk);\n      await scheduler.yield(); // throws if controller.abort() ran\n    }\n  } finally {\n    cleanup();\n  }\n}, { signal: controller.signal });\n\n// later, e.g. when the user navigates away\ncontroller.abort('navigation');",
          },
          {
            type: "p",
            text: "If you have used `AbortSignal.timeout()` or `AbortSignal.any()` for fetch cancellation, this is the same mental model applied to CPU work; the [AbortController guide](/blog/abortcontroller-abortsignal-practical-guide) covers the signal side in more depth.",
          },
        ],
      },
      {
        heading: "A chunking helper that does not yield too often",
        blocks: [
          {
            type: "p",
            text: "Yielding after every item is the simplest pattern and usually fine, but each yield costs a task boundary, so for very cheap per-item work a time budget is better: do work until you have used, say, 30 ms, then yield once. That keeps the number of tasks small while guaranteeing none of them crosses the long-task threshold.",
          },
          {
            type: "code",
            language: "javascript",
            code: "async function forEachYielding(items, fn, budgetMs = 30) {\n  let deadline = performance.now() + budgetMs;\n  for (const item of items) {\n    fn(item);\n    if (performance.now() >= deadline) {\n      await yieldToMain();\n      deadline = performance.now() + budgetMs;\n    }\n  }\n}",
          },
          {
            type: "p",
            text: "`yieldToMain()` here is a small wrapper rather than a direct call to `scheduler.yield()`, and the next section explains why.",
          },
        ],
      },
      {
        heading: "Browser support and the Safari fallback",
        blocks: [
          {
            type: "p",
            text: "As of October 2026, `scheduler.yield()` is in Chrome and Edge from version 129, Firefox from 142, Opera from 115 and Samsung Internet from 28. Safari has not shipped it in any release up to 27.2, so the feature is not Baseline and sits at roughly three quarters of global page views. That means every call needs a feature check and a fallback, and the fallback should be `setTimeout`, accepting that you lose the prioritised continuation in Safari. The alternative is a `MessageChannel` trick, which yields faster than `setTimeout` (no clamping) but, like `setTimeout`, has no priority semantics.",
          },
          {
            type: "code",
            language: "javascript",
            code: "function yieldToMain() {\n  if (globalThis.scheduler && typeof scheduler.yield === 'function') {\n    return scheduler.yield();\n  }\n  return new Promise((resolve) => setTimeout(resolve, 0));\n}",
          },
          {
            type: "p",
            text: "Two things to keep in mind with the fallback. First, `setTimeout(0)` inside a `postTask()` background task does not inherit the background priority; the continuation becomes an ordinary macrotask. Second, if you are using TypeScript, the `scheduler` global is not in the default DOM lib; the `wicg-task-scheduling` type definitions package adds it, or you can declare it yourself. There is also a `scheduler-polyfill` package on npm which gives you `postTask()` and `yield()` in older browsers, with the caveat from Chrome's documentation that the polyfilled `yield()` does not support priority inheritance.",
          },
        ],
      },
      {
        heading: "Where yielding helps INP, and where it does not",
        blocks: [
          {
            type: "p",
            text: "INP measures the time from an interaction to the next paint after it. Yielding helps when the slow part is work that does not need to happen before that paint: filtering a large list after a keystroke, re-indexing, serialising state, analytics, anything the user is not literally waiting to see. Update the DOM with whatever the user needs to see first, yield, and do the rest.",
          },
          {
            type: "list",
            items: [
              "**Do yield** between independent chunks of a loop, after giving immediate visual feedback, and before non-urgent follow-up work such as logging or prefetching.",
              "**Do not yield** in the middle of a DOM mutation sequence the user will see half-finished, or inside code that must complete before the browser paints (for example a measurement followed by a layout change that depends on it).",
              "**Measure first.** The Long Animation Frames API and the Performance panel in DevTools show which handler is long; yielding in the wrong place adds task boundaries without moving the metric.",
              "**Prefer a worker for pure computation.** Yielding keeps the main thread responsive but the work still happens on it. If the job does not touch the DOM, a Web Worker removes it from the main thread entirely; `scheduler.yield()` is also available inside workers if the worker itself needs to stay responsive to messages.",
            ],
          },
        ],
      },
      {
        heading: "Putting it together in React",
        blocks: [
          {
            type: "p",
            text: "React has its own scheduler and its own notion of priority (`startTransition`, `useDeferredValue`), and inside render you should use those rather than yielding manually. Where `scheduler.yield()` earns its keep is in the imperative work around React: a large JSON parse in an effect, a client-side search index build, an export routine that walks thousands of records. Run those with the chunking helper above, feed results back into state in batches, and the UI stays interactive while the job finishes.",
          },
          {
            type: "code",
            language: "javascript",
            code: "useEffect(() => {\n  let cancelled = false;\n  (async () => {\n    const index = createIndex();\n    await forEachYielding(records, (r) => index.add(r));\n    if (!cancelled) setIndex(index);\n  })();\n  return () => { cancelled = true; };\n}, [records]);",
          },
          {
            type: "p",
            text: "If the effect above looks familiar, the cancelled flag is the same pattern described in the [useEffect cleanup guide](/blog/react-useeffect-cleanup-function-guide); the only new part is that the loop now hands control back to the browser every 30 ms instead of blocking until it is done.",
          },
        ],
      },
      {
        heading: "Summary",
        blocks: [
          {
            type: "list",
            items: [
              "`await scheduler.yield()` pauses a task and resumes it ahead of other queued work at the same priority; `setTimeout(0)` resumes it behind them.",
              "Inside `scheduler.postTask()`, yield inherits the task's priority and abort signal, so background jobs stay in the background and can be cancelled cleanly.",
              "Yield on a time budget (around 30 ms) rather than after every item when per-item work is cheap.",
              "Feature-detect and fall back to `setTimeout`: Chrome, Edge, Firefox, Opera and Samsung Internet support it; Safari does not as of 27.2.",
              "Yield after the paint the user is waiting for, not before it, and move pure computation to a worker where you can.",
            ],
          },
        ],
      },
    ],
  },
  {
    slug: "promise-withresolvers-is-not-a-function-fix",
    title: "Promise.withResolvers is not a function: Why It Happens in Node 20, Older Safari and Jest, and Four Ways to Fix It",
    description:
      "TypeError: Promise.withResolvers is not a function means the runtime predates ES2024: Node 20 and below, Safari before 17.4, Chrome before 119, Firefox before 121, or a Jest/jsdom environment. The exact versions that support it, a two-line fallback, the core-js and es-shims polyfills, and how to make TypeScript stop complaining.",
    datePublished: "2026-10-18",
    readingMinutes: 6,
    content: [
      {
        blocks: [
          {
            type: "p",
            text: "You copied the modern deferred pattern, it worked in Chrome and in Node 22 on your laptop, and then CI or a user's browser threw `TypeError: Promise.withResolvers is not a function`. Nothing is wrong with your code. `Promise.withResolvers()` is an ES2024 addition, and the runtime that threw simply does not have it. This post lists exactly which versions do, shows the one-line check that tells you whether you are on one, and gives four fixes ranked from least to most invasive. If you want the full tour of what the method is for, the [Promise.withResolvers practical guide](/blog/promise-withresolvers-practical-guide) has it; this post is only about the error.",
          },
        ],
      },
      {
        heading: "What Promise.withResolvers does, in one paragraph",
        blocks: [
          {
            type: "p",
            text: "It returns an object with three properties: a new `promise`, and the `resolve` and `reject` functions that settle it. That is the deferred pattern, the thing every codebase used to hand-roll with a constructor callback and two outer variables, and it is useful whenever the code that creates a promise is not the code that will settle it: event bridges, request queues, a worker message you are waiting for, a test waiting for a callback.",
          },
          {
            type: "code",
            language: "javascript",
            code: "const { promise, resolve, reject } = Promise.withResolvers();\n\nsocket.once('open', resolve);\nsocket.once('error', reject);\n\nawait promise;",
          },
        ],
      },
      {
        heading: "Which runtimes have it",
        blocks: [
          {
            type: "p",
            text: "Support arrived in a tight window around the turn of 2024, which is why the error is so common on anything pinned a year or two back. MDN marks the feature Baseline widely available, with cross-browser support dating from March 2024.",
          },
          {
            type: "list",
            items: [
              "**Chrome and Edge 119** (November 2023) and Opera 105.",
              "**Firefox 121** (December 2023).",
              "**Safari 17.4** on macOS and iOS (March 2024). Safari 16 and 17.0 to 17.3 throw.",
              "**Node.js 22** (April 2024). Node 20, which reached end of life in April 2026 but is still widely deployed, does not have it; neither does Node 18.",
              "**Deno 1.38** and later.",
              "**Samsung Internet 23**.",
            ],
          },
          {
            type: "p",
            text: "The two cases that catch most teams are Node 20 in CI or in a serverless runtime that has not been bumped, and Safari on an iPhone or iPad that has not updated past 17.3. A third, less obvious one is Jest: if your tests run under `jest-environment-jsdom`, the `Promise` global inside the test environment can be the one from an older jsdom bundle rather than Node's, and `withResolvers` is missing even though your Node version has it.",
          },
        ],
      },
      {
        heading: "Confirm the diagnosis",
        blocks: [
          {
            type: "p",
            text: "Before changing anything, prove that it is a missing method and not a shadowed `Promise`. In the environment that fails, run:",
          },
          {
            type: "code",
            language: "javascript",
            code: "console.log(typeof Promise.withResolvers); // 'function' or 'undefined'\nconsole.log(process?.versions?.node ?? navigator.userAgent);",
          },
          {
            type: "p",
            text: "If the first line prints `undefined` and the version is older than the list above, you have the plain case. If the version is new enough and it still prints `undefined`, something in the environment has replaced the global `Promise`: a promise library, a polyfill bundle, or a test environment. The fix for that is to find the replacement, not to add another one on top.",
          },
        ],
      },
      {
        heading: "Fix 1: upgrade the runtime",
        blocks: [
          {
            type: "p",
            text: "If the failing environment is one you control, the cleanest fix is to stop running old engines. Node 20 reached end of life in April 2026 and no longer receives security fixes; moving CI and your serverless runtime to Node 22 or [Node 26](/blog/nodejs-26-lts-october-2026-which-node-version-to-use-new-release-schedule) removes this error and a dozen others. Check `.nvmrc`, `engines` in `package.json`, the `node` image tag in your Dockerfile and the runtime setting of your hosting provider; they are often out of step with each other.",
          },
        ],
      },
      {
        heading: "Fix 2: a two-line local fallback",
        blocks: [
          {
            type: "p",
            text: "If the failing environment is a user's browser, you cannot upgrade it. For a single call site, the quickest fix is a tiny helper that uses the native method when it exists and the classic constructor pattern when it does not. It has no dependencies and is easy to delete once your support matrix moves on.",
          },
          {
            type: "code",
            language: "javascript",
            code: "function withResolvers() {\n  if (typeof Promise.withResolvers === 'function') {\n    return Promise.withResolvers();\n  }\n  let resolve, reject;\n  const promise = new Promise((res, rej) => {\n    resolve = res;\n    reject = rej;\n  });\n  return { promise, resolve, reject };\n}\n\nconst { promise, resolve } = withResolvers();",
          },
          {
            type: "p",
            text: "This is the right answer for libraries, too. A library should never patch globals in its consumers' environment; a private helper keeps the behaviour identical everywhere and keeps the library honest about its own support range.",
          },
        ],
      },
      {
        heading: "Fix 3: polyfill the global once",
        blocks: [
          {
            type: "p",
            text: "If `Promise.withResolvers` is called in many places, or by a dependency you do not control, polyfill the global at the entry point of the application. Two maintained options exist. `core-js` ships it as `core-js/actual/promise/with-resolvers`, and the es-shims project publishes a standalone `promise.withresolvers` package with a `shim()` function that installs it only when missing.",
          },
          {
            type: "code",
            language: "javascript",
            code: "// Option A: core-js, at the very top of your entry file\nimport 'core-js/actual/promise/with-resolvers';\n\n// Option B: es-shims\nimport shim from 'promise.withresolvers/shim';\nshim();",
          },
          {
            type: "p",
            text: "Both must run before any module that uses the method, which in an ES module graph means putting the import first in the entry file, because imports are hoisted and evaluated in order. If you use Babel with `@babel/preset-env` and `useBuiltIns: 'usage'` plus a `browserslist` that includes Safari 17.3 or Node 20, the core-js injection happens automatically.",
          },
        ],
      },
      {
        heading: "Fix 4: the Jest case",
        blocks: [
          {
            type: "p",
            text: "When the error appears only in tests, check which environment the failing test file uses. With `testEnvironment: 'node'` you get Node's own `Promise`, which has the method on Node 22+. With `jsdom`, the simplest fix is a setup file that copies the native implementation across, or installs the fallback from Fix 2, before tests run:",
          },
          {
            type: "code",
            language: "javascript",
            code: "// jest.setup.js (listed in setupFiles)\nif (typeof Promise.withResolvers !== 'function') {\n  Promise.withResolvers = function () {\n    let resolve, reject;\n    const promise = new this((res, rej) => {\n      resolve = res;\n      reject = rej;\n    });\n    return { promise, resolve, reject };\n  };\n}",
          },
          {
            type: "p",
            text: "Upgrading `jest-environment-jsdom` and `jsdom` to current versions also resolves it in most setups, because newer jsdom no longer replaces the `Promise` global.",
          },
        ],
      },
      {
        heading: "Making TypeScript stop complaining",
        blocks: [
          {
            type: "p",
            text: "A related symptom is a compile error rather than a runtime one: `Property 'withResolvers' does not exist on type 'PromiseConstructor'`. That means your `lib` setting predates the feature. The declaration lives in `lib.es2024.promise.d.ts`, so set `\"lib\": [\"ES2024\", \"DOM\"]` (or `\"target\": \"ES2024\"` or newer, which pulls in the matching lib) in `tsconfig.json`. If you have to keep an older `target` for output reasons, keep the newer `lib` and let the polyfill or fallback handle the runtime; the type definition and the runtime support are independent settings.",
          },
        ],
      },
      {
        heading: "Which fix to pick",
        blocks: [
          {
            type: "list",
            items: [
              "Your own CI, server or serverless runtime: upgrade Node (Fix 1).",
              "A library or a single call site in app code: the local fallback (Fix 2).",
              "Many call sites or a dependency that calls it: polyfill the global once at the entry point (Fix 3).",
              "Only failing under Jest: the setup-file shim, or upgrade jsdom (Fix 4).",
              "Red squiggles but it runs fine: bump `lib` in tsconfig.",
            ],
          },
          {
            type: "p",
            text: "This error belongs to the same family as [AbortSignal.timeout is not a function](/blog/abortsignal-timeout-is-not-a-function-fix), [structuredClone is not defined](/blog/structuredclone-is-not-defined-fix) and [crypto.randomUUID is not a function](/blog/crypto-randomuuid-is-not-a-function-fix): a modern built-in, an engine that is one release too old, and a fix that is almost always either an upgrade or a five-line fallback. The method itself is worth keeping; the deferred pattern is clearer with it, and every current engine has it.",
          },
        ],
      },
    ],
  },
  {
    slug: "tosorted-is-not-a-function-fix",
    title: "toSorted is not a function: Why It Fails in Node 18, Older Safari, Jest and Some Build Targets, and Five Ways to Fix It",
    description:
      "TypeError: arr.toSorted is not a function means the runtime predates the ES2023 copying array methods: Node 18 and below, Safari before 16, Chrome before 110, Firefox before 115, or a jsdom-based Jest. How to tell which one you hit, the one-line fallback, core-js and TypeScript lib fixes, and when to just use slice().sort().",
    datePublished: "2026-10-20",
    readingMinutes: 6,
    content: [
      {
        blocks: [
          {
            type: "p",
            text: "You reached for the immutable sort that every modern tutorial recommends, `items.toSorted((a, b) => a.price - b.price)`, it worked in your browser and on your laptop, and then CI, a serverless function or a customer on an older iPhone threw `TypeError: items.toSorted is not a function`. The method is real, it is standard, and the error is still correct: the JavaScript engine running that code does not have it.",
          },
          {
            type: "p",
            text: "This post is the companion to our guide to [toSorted, toReversed, toSpliced and with](/blog/javascript-tosorted-toreversed-tospliced-with-immutable-array-methods). That one explains what the methods do. This one is only about the error: where it comes from, how to find out which runtime produced it, and the fixes in order of how little they change.",
          },
        ],
      },
      {
        heading: "What the error means",
        blocks: [
          {
            type: "p",
            text: "`Array.prototype.toSorted` was added to the language by the ES2023 change-array-by-copy proposal, together with `toReversed`, `toSpliced` and `with`. Any engine that predates its implementation has no such property on array prototypes, so `items.toSorted` evaluates to `undefined`, and calling `undefined` throws the familiar *is not a function* TypeError. It is the same failure shape as [`Promise.withResolvers is not a function`](/blog/promise-withresolvers-is-not-a-function-fix) and [`AbortSignal.timeout is not a function`](/blog/abortsignal-timeout-is-not-a-function-fix): new built-in, old runtime.",
          },
          {
            type: "p",
            text: "The minimum versions that ship it are Chrome and Edge 110, Firefox 115, Safari 16 (and iOS 16), Node.js 20 and Deno 1.31 or later. MDN marks the method as Baseline widely available since July 2023. That sounds old enough to be safe, and for the majority of users it is, but the long tail is exactly where this error lives.",
          },
        ],
      },
      {
        heading: "Which runtime you are actually hitting",
        blocks: [
          {
            type: "p",
            text: "Before changing code, find out what threw. The usual suspects, roughly in order of how often they turn up in bug reports:",
          },
          {
            type: "list",
            items: [
              "**Node.js 18 or earlier** on a server, a CI runner, a Lambda or Cloud Function, or a Docker base image that pins an old LTS. Node 18 reached end of life in April 2025 but is still everywhere. Run `node -p process.version` in the failing environment, not on your laptop.",
              "**Safari 15 and iPadOS or iOS 15**, which Apple still supports on older devices. Your crash reporter's user-agent breakdown will show it.",
              "**Jest with jsdom**. Older `jest-environment-jsdom` versions run your tests in a jsdom window whose `Array` comes from a separate realm, and some combinations lack the ES2023 methods even when the underlying Node has them. The error then appears only under `npm test`.",
              "**A JavaScript engine embedded in something else**: an older Hermes build in React Native, a webview on an old Android TV, a scripting engine inside a desktop app, or an edge runtime that lags V8.",
              "**A bundler or TypeScript target that is fine, but a polyfill set that is not.** Transpiling syntax does not add built-ins; `target: es2015` does not make `toSorted` exist on an engine that lacks it.",
            ],
          },
          {
            type: "p",
            text: "If you cannot get at the environment directly, a one-line probe in the code path tells you: log `typeof [].toSorted` next to `navigator.userAgent` or `process.version` once, ship it, and read the logs.",
          },
        ],
      },
      {
        heading: "Fix 1: use slice().sort() in that spot",
        blocks: [
          {
            type: "p",
            text: "The smallest change is to not use the new method where it fails. `toSorted` is, for arrays, exactly equivalent to copying and then sorting in place, so the pre-2023 idiom still does the job and runs everywhere:",
          },
          {
            type: "code",
            language: "javascript",
            code: "// Before\nconst byPrice = items.toSorted((a, b) => a.price - b.price);\n\n// After: same result, works on every runtime\nconst byPrice = items.slice().sort((a, b) => a.price - b.price);\n// or\nconst byPrice = [...items].sort((a, b) => a.price - b.price);",
          },
          {
            type: "p",
            text: "The two differences worth knowing: `slice()` on a sparse array preserves the holes and `sort` then moves them to the end, whereas `toSorted` turns holes into `undefined` first; and `toSorted` always returns a plain `Array` even when called on a subclass, while `slice` returns an instance of the subclass. Neither matters for ordinary data, but if you had a reason to care about them, that is the reason to prefer the next fix.",
          },
        ],
      },
      {
        heading: "Fix 2: a polyfill, guarded",
        blocks: [
          {
            type: "p",
            text: "If `toSorted` appears in many places, or in a dependency you do not control, add the method to the prototype once, at the start of your entry point, only when it is missing. This keeps the native implementation where it exists.",
          },
          {
            type: "code",
            language: "javascript",
            code: "// polyfills.js, imported first\nif (typeof Array.prototype.toSorted !== 'function') {\n  Object.defineProperty(Array.prototype, 'toSorted', {\n    value: function toSorted(compareFn) {\n      if (compareFn !== undefined && typeof compareFn !== 'function') {\n        throw new TypeError('The comparison function must be either a function or undefined');\n      }\n      return Array.from(this).sort(compareFn);\n    },\n    writable: true,\n    configurable: true,\n  });\n}",
          },
          {
            type: "p",
            text: "`Array.from(this)` rather than `this.slice()` matters: it converts holes to `undefined` and always produces a plain array, which matches the spec. Define it with `Object.defineProperty` so the property is non-enumerable and does not show up in `for...in` loops over arrays in old code. If you also use `toReversed`, `toSpliced` and `with`, polyfill the whole set in the same file so you do not rediscover this bug one method at a time.",
          },
        ],
      },
      {
        heading: "Fix 3: core-js, if you already ship it",
        blocks: [
          {
            type: "p",
            text: "Projects that use Babel's `preset-env` with `useBuiltIns: 'usage'` and `corejs: 3`, or that import core-js directly, can get the standards-tracked polyfill instead of a hand-written one. The change-array-by-copy methods have been in core-js 3 since the proposal reached stage 3 in 2022, so any current 3.x release covers them; check the installed version before assuming an old lockfile does:",
          },
          {
            type: "code",
            language: "javascript",
            code: "// Explicit import, once, in the entry file\nimport 'core-js/actual/array/to-sorted';\nimport 'core-js/actual/array/to-reversed';\nimport 'core-js/actual/array/to-spliced';\nimport 'core-js/actual/array/with';",
          },
          {
            type: "p",
            text: "Do not add core-js just for this; a four-line guarded polyfill is lighter than a new dependency. But if the polyfill pipeline is already there, letting it handle the method keeps your fix consistent with everything else it covers.",
          },
        ],
      },
      {
        heading: "Fix 4: upgrade the runtime",
        blocks: [
          {
            type: "p",
            text: "On the server this is the right fix rather than a workaround. Node 18 and Node 20 are both out of support (Node 20 reached end of life in April 2026), Node 22 and 24 are the current LTS lines, with [Node 26 becoming Active LTS in late October 2026](/blog/nodejs-26-lts-october-2026-which-node-version-to-use-new-release-schedule). Bump the `engines` field, the `.nvmrc` or `.node-version` file, the Dockerfile base image and the CI matrix together, because the error usually comes from the one place you forgot. For serverless, check the provider's runtime list: a function pinned to `nodejs18.x` will keep throwing no matter what your `package.json` says.",
          },
          {
            type: "p",
            text: "In the browser you cannot upgrade the user, so this fix only applies to the environments you own. Check your analytics for the actual share of Safari 15 and below before deciding whether a polyfill is worth it; for many consumer sites in 2026 it is well under one percent, but for an app used on older hospital iPads or school devices it may not be.",
          },
        ],
      },
      {
        heading: "Fix 5: Jest and jsdom",
        blocks: [
          {
            type: "p",
            text: "If the method is only missing under `npm test`, the problem is the test environment, not production. Upgrade `jest-environment-jsdom` and `jsdom` to current versions, which pick up the host Node's built-ins, and make sure Jest itself runs on Node 20 or later. If upgrading is not an option right now, load the guarded polyfill from Fix 2 through `setupFiles` in the Jest config so it runs inside the test realm before any test module is imported:",
          },
          {
            type: "code",
            language: "javascript",
            code: "// jest.config.js\nmodule.exports = {\n  testEnvironment: 'jsdom',\n  setupFiles: ['<rootDir>/test/polyfills.js'],\n};",
          },
          {
            type: "p",
            text: "Putting it in `setupFilesAfterEach` or inside a test file is too late for modules that call `toSorted` at import time.",
          },
        ],
      },
      {
        heading: "TypeScript says it does not exist, but it runs fine",
        blocks: [
          {
            type: "p",
            text: "The mirror-image problem is a compile error, `Property 'toSorted' does not exist on type 'number[]'`, with no runtime error at all. That is the TypeScript `lib` setting, not the engine. The copying methods are declared in `lib.es2023.array.d.ts`, so set `\"lib\": [\"es2023\", \"dom\"]` or `\"target\": \"es2023\"` (or newer) in `tsconfig.json`. If you must keep an older target for output reasons, add the newer lib explicitly; `target` and `lib` are independent. Remember that fixing the types does not add the method at runtime, so pair this with one of the fixes above if any of your runtimes is old.",
          },
        ],
      },
      {
        heading: "Which fix to pick",
        blocks: [
          {
            type: "list",
            items: [
              "One or two call sites, no polyfill pipeline: Fix 1, `slice().sort()`.",
              "Many call sites or a dependency uses it: Fix 2, the guarded polyfill, loaded first.",
              "Already on Babel plus core-js 3.26 or later: Fix 3.",
              "The failing runtime is one you control (server, CI, Docker, serverless): Fix 4, and do it anyway.",
              "Only fails in tests: Fix 5.",
              "Compile error, not a runtime error: the `lib` setting.",
            ],
          },
          {
            type: "p",
            text: "And whichever you choose, add the probe. One log line recording `typeof [].toSorted` alongside the runtime version turns the next report of this error from a mystery into a two-minute fix.",
          },
        ],
      },
    ],
  },
  {
    slug: "object-groupby-is-not-a-function-fix",
    title: "Object.groupBy is not a function: Why It Fails in Node 20, Safari 17.3, Older Chrome and Some TypeScript Setups, and Five Ways to Fix It",
    description:
      "TypeError: Object.groupBy is not a function means the runtime predates ES2024 grouping: Node 20 and below, Safari before 17.4, Chrome before 117, Firefox before 119. How to tell which one you hit, the reduce fallback, core-js and es-shims polyfills, the TypeScript lib fix, and when Map.groupBy is the better call.",
    datePublished: "2026-10-21",
    readingMinutes: 6,
    content: [
      {
        blocks: [
          {
            type: "p",
            text: "You wrote the grouping the way every recent article recommends, `Object.groupBy(orders, (o) => o.status)`, it worked in Chrome and on your laptop, and then a Lambda on Node 20, a Jest run on an older CI image, or a customer on an iPhone that has not been updated threw `TypeError: Object.groupBy is not a function`. The method is real and standard. The error is also correct: the JavaScript engine running that code does not have it.",
          },
          {
            type: "p",
            text: "This is the companion to our [guide to Object.groupBy and Map.groupBy](/blog/javascript-object-groupby-map-groupby-guide), in the same spirit as the fix posts for [toSorted](/blog/tosorted-is-not-a-function-fix) and [AbortSignal.timeout](/blog/abortsignal-timeout-is-not-a-function-fix): first work out which environment is missing it, then pick the smallest fix that matches how long you need to support that environment.",
          },
        ],
      },
      {
        heading: "What the error actually means",
        blocks: [
          {
            type: "p",
            text: "`Object.groupBy` and `Map.groupBy` are the ES2024 grouping functions. They were originally proposed as `Array.prototype.group` and `groupToMap`, but that shape broke existing websites that had added their own `group` method to arrays, so the proposal was reshaped into two static functions. Engines shipped the static versions in late 2023 and early 2024: Chrome and Edge 117, Firefox 119, Safari 17.4, and Node.js 21. Anything older evaluates `Object.groupBy` to `undefined`, and calling `undefined` is the TypeError you are looking at.",
          },
          {
            type: "p",
            text: "The important detail for debugging is that the error is about the engine, not about your bundler. Babel and TypeScript lower syntax, not built-ins: a `tsc` target of `es2020` will happily emit `Object.groupBy(...)` unchanged, and the lower-target output still fails on an old engine. If you need the function on an old engine, something has to add it at runtime.",
          },
        ],
      },
      {
        heading: "Step 1: find out which environment is missing it",
        blocks: [
          {
            type: "p",
            text: "The usual suspects, in rough order of how often they show up in bug reports:",
          },
          {
            type: "list",
            items: [
              "**Node.js 20 or older.** Node 20 ships V8 11.3, which predates grouping. Node 21 was the first release with it, and Node 22 and 24 are the LTS lines where it is safe to rely on. Serverless runtimes, Docker base images and `.nvmrc` files pinned to 18 or 20 are the most common cause. Run `node -e \"console.log(typeof Object.groupBy)\"` in the environment that fails, not on your laptop.",
              "**Safari 17.3 and older, including iOS 17.3.** Safari added grouping in 17.4 (March 2024). Users on older iPhones who have not updated, and embedded WKWebView contexts in older apps, still hit this.",
              "**Chrome 116 and older, Firefox 118 and older.** Rare for consumer browsers now, but common in kiosk devices, smart TVs and corporate machines on an extended-support channel.",
              "**An old Jest or Vitest environment.** The test runner uses the Node version it runs on; a jsdom environment does not remove `Object.groupBy` (it is an engine built-in, not a browser API), so if tests fail it is almost always the Node version of the CI image.",
              "**TypeScript saying `Property 'groupBy' does not exist on type 'ObjectConstructor'`.** This is a type error, not a runtime one, and it means your `lib` setting predates the typings. The fix is in step 4.",
            ],
          },
          {
            type: "p",
            text: "If you are not sure which, add a one-line guard at startup that logs the result of `typeof Object.groupBy` alongside the user agent or Node version. Ten minutes of logging usually beats an afternoon of guessing.",
          },
        ],
      },
      {
        heading: "Fix 1: upgrade the runtime (the right fix for servers)",
        blocks: [
          {
            type: "p",
            text: "For anything you control, this is the fix. Node 20 reached end of life in April 2026, so a server or function still on it has a bigger problem than a missing method. Move to Node 22 or Node 24, both of which have `Object.groupBy`, and the error disappears with no code change. If you are mid-upgrade, our post on [which Node version to use in October 2026](/blog/nodejs-26-lts-october-2026-which-node-version-to-use-new-release-schedule) covers the release lines.",
          },
          {
            type: "code",
            language: "bash",
            code: "# .nvmrc / .node-version\n24\n\n# Dockerfile\nFROM node:24-alpine\n\n# package.json\n\"engines\": { \"node\": \">=22\" }",
          },
        ],
      },
      {
        heading: "Fix 2: a one-function fallback (the smallest change)",
        blocks: [
          {
            type: "p",
            text: "If you only group in a couple of places and need to support an old engine for a while, write the grouping once with `reduce` and use that helper everywhere. This is the zero-dependency option, and it is what `Object.groupBy` does under the hood anyway.",
          },
          {
            type: "code",
            language: "javascript",
            code: "export function groupBy(items, keyFn) {\n  const out = Object.create(null);\n  let i = 0;\n  for (const item of items) {\n    const key = keyFn(item, i++);\n    (out[key] ??= []).push(item);\n  }\n  return out;\n}\n\nconst byStatus = groupBy(orders, (o) => o.status);",
          },
          {
            type: "p",
            text: "Two details are worth copying from the spec. The result uses `Object.create(null)` so that a group called `constructor` or `toString` does not collide with inherited properties; the real `Object.groupBy` returns a null-prototype object for the same reason. And the callback receives the index as a second argument, which the standard version also does. If you later remove the helper and switch to the built-in, nothing else has to change.",
          },
        ],
      },
      {
        heading: "Fix 3: a polyfill that adds the real method",
        blocks: [
          {
            type: "p",
            text: "When the call sites are spread across a codebase, or a dependency is calling `Object.groupBy` and you cannot edit it, add the method itself. Two maintained options exist. core-js has it in its stable set, and the es-shims package `object.groupby` is a spec-compliant standalone shim.",
          },
          {
            type: "code",
            language: "javascript",
            code: "// Option A: core-js, once, at the top of your entry file\nimport \"core-js/actual/object/group-by\";\nimport \"core-js/actual/map/group-by\";\n\n// Option B: es-shims\nimport shimObjectGroupBy from \"object.groupby/shim\";\nshimObjectGroupBy();",
          },
          {
            type: "p",
            text: "If you already use Babel with `@babel/preset-env` and `useBuiltIns: \"usage\"` plus a `browserslist`, the core-js import is added for you wherever `Object.groupBy` appears, and dropped again when your browserslist no longer includes an engine that needs it. That is the most maintainable setup for a front-end bundle, because the polyfill retires itself.",
          },
          {
            type: "p",
            text: "The trade-off: a polyfill patches the global `Object`, and a bare import that runs before every other module is easy to forget in a second entry point, a worker, or a test setup file. If the error only appears in a Web Worker or a service worker, that is almost always the reason.",
          },
        ],
      },
      {
        heading: "Fix 4: the TypeScript lib setting",
        blocks: [
          {
            type: "p",
            text: "If the runtime is fine but `tsc` complains, the typings are the problem. TypeScript added `Object.groupBy` and `Map.groupBy` in 5.4; depending on your version they live under the `esnext` lib or the `es2024` lib. Set `lib` explicitly rather than relying on the default that `target` implies:",
          },
          {
            type: "code",
            language: "json",
            code: "{\n  \"compilerOptions\": {\n    \"target\": \"es2022\",\n    \"lib\": [\"es2024\", \"dom\"]\n  }\n}",
          },
          {
            type: "p",
            text: "On TypeScript 5.4 or 5.5, use `\"esnext\"` instead of `\"es2024\"` if the compiler does not recognise the newer lib name. Note that changing `lib` tells the type checker the method exists; it does not make it exist at runtime, so pair this with one of the fixes above if any supported engine still lacks it.",
          },
        ],
      },
      {
        heading: "Fix 5: use Map.groupBy, or neither",
        blocks: [
          {
            type: "p",
            text: "`Map.groupBy` arrived in the same engines at the same time, so it is not a workaround for availability. It is the better choice when your keys are not strings: grouping by a date object, by a user record, or by a boolean without it being coerced to the string `\"true\"`. If you are rewriting call sites anyway, it is worth asking which one you wanted.",
          },
          {
            type: "p",
            text: "And sometimes the honest answer is that you did not need grouping at all. A single pass that counts, sums or picks the first item per key is often clearer as a plain loop with a `Map`, and it does not allocate an array per group. Grouping is a great fit when you will iterate the groups afterwards; it is overkill when you only wanted a count.",
          },
        ],
      },
      {
        heading: "Which fix to pick",
        blocks: [
          {
            type: "list",
            items: [
              "**Your own server, function or CLI:** upgrade Node. Nothing else is worth the maintenance.",
              "**A library you publish:** do not polyfill globals on behalf of your users. Use the `reduce` helper internally, or declare the engine requirement in `engines` and your docs.",
              "**A front-end app with a browserslist:** core-js via Babel's `usage` mode, so the polyfill disappears when your support matrix moves on.",
              "**One or two call sites and an old engine you cannot change this quarter:** the helper function, with a comment pointing at this post so someone deletes it later.",
              "**Only the type checker complains:** fix `lib` and move on.",
            ],
          },
          {
            type: "p",
            text: "The pattern behind every `X is not a function` error on a standard method is the same: the code is fine, the engine is old, and the fix is to either move the engine forward or carry the method with you until you can. `Object.groupBy` is a particularly easy one to carry, because the whole function fits in eight lines.",
          },
        ],
      },
    ],
  },
  {
    slug: "set-union-is-not-a-function-fix",
    title: "set.union is not a function: Why the New JavaScript Set Methods Fail in Node 20, Older Browsers and Some TypeScript Setups, and How to Fix It",
    description:
      "TypeError: set.union is not a function (or intersection, difference, isSubsetOf) means the engine predates the ES2025 Set methods: Node 20 and below, Chrome before 122, Firefox before 127, Safari before 17. How to check, the one-line fallbacks, the core-js polyfill, and the TypeScript lib fix.",
    datePublished: "2026-10-22",
    readingMinutes: 6,
    content: [
      {
        blocks: [
          {
            type: "p",
            text: "You replaced a clumsy spread-and-filter with `a.union(b)` or `allowed.isSubsetOf(granted)`, the tests passed on your laptop, and then a CI job on Node 20, an older Safari, or a Jest run with a jsdom environment threw `TypeError: a.union is not a function`. The code is correct; the engine is old. This post explains exactly which engines are missing the methods, how to tell which one you hit, and the four ways to fix it, from a one-line fallback to a proper polyfill.",
          },
          {
            type: "p",
            text: "It is the companion to our [guide to the Set methods](/blog/javascript-set-methods-union-intersection-difference) and to [comparing sets for equality and subsets](/blog/javascript-compare-sets-equality-subset-superset), and it follows the same shape as the fix posts for [Object.groupBy](/blog/object-groupby-is-not-a-function-fix), [toSorted](/blog/tosorted-is-not-a-function-fix) and [Promise.withResolvers](/blog/promise-withresolvers-is-not-a-function-fix).",
          },
        ],
      },
      {
        heading: "What the error actually means",
        blocks: [
          {
            type: "p",
            text: "ES2025 added seven methods to `Set.prototype`: `union`, `intersection`, `difference`, `symmetricDifference`, `isSubsetOf`, `isSupersetOf` and `isDisjointFrom`. They shipped in Chrome and Edge 122, Safari 17, Firefox 127 and Node.js 22, and became Baseline newly available in June 2024 when Firefox caught up. Any engine older than that has a perfectly good `Set` with no `union` on it, so the property lookup returns `undefined` and calling `undefined` produces `TypeError: a.union is not a function`.",
          },
          {
            type: "p",
            text: "Two details matter for debugging. First, the error names whichever method you called first, so you may see `intersection is not a function` or `isSubsetOf is not a function` for the same root cause. Second, bundlers do not help here. Babel, esbuild, SWC and TypeScript transform syntax, not built-in methods: a `target` of `es2020` happily emits `a.union(b)` unchanged and leaves the runtime to fail. Only a polyfill or a newer engine fixes it.",
          },
        ],
      },
      {
        heading: "Step 1: find out which environment is missing it",
        blocks: [
          {
            type: "p",
            text: "The usual suspects, roughly in the order they show up in bug reports:",
          },
          {
            type: "list",
            items: [
              "**Node.js 20 or earlier.** Lambda, Cloud Functions, Docker images pinned to `node:20`, and Jest workers all run whatever Node the host has. Node 20 is still common in 2026 even though it has left active support. Run `node -e \"console.log(process.version, typeof new Set().union)\"` on the failing machine.",
              "**Safari 16 and earlier, Chrome before 122, Firefox before 127.** The browsers are mostly updated by now, but corporate fleets and older iPads are not. Check your error-reporting tool for the user agent on the failing event.",
              "**Jest with the jsdom environment on an old Node.** jsdom does not add built-ins; the Node version underneath decides. The fix is the same as for Node.",
              "**React Native and Hermes.** Hermes gained the Set methods relatively late; check the release notes of the Hermes version your React Native pins rather than assuming.",
              "**Only the type checker complains.** If the code runs but `tsc` says `Property 'union' does not exist on type 'Set<string>'`, that is a `lib` setting, covered below, not a runtime problem.",
            ],
          },
          {
            type: "code",
            language: "javascript",
            code: "// Feature test you can run anywhere\nconst hasSetMethods = typeof Set.prototype.union === 'function';\nconsole.log(hasSetMethods ? 'native Set methods' : 'missing: polyfill or fallback needed');",
          },
        ],
      },
      {
        heading: "Fix 1: move the engine forward",
        blocks: [
          {
            type: "p",
            text: "If you control the runtime, this is the right fix and the only one that removes code instead of adding it. Node 22 and Node 24 both have the methods, and [Node 26 is the current LTS line](/blog/nodejs-26-lts-october-2026-which-node-version-to-use-new-release-schedule). Bump the `engines` field in `package.json`, the base image, the `.nvmrc` and the CI matrix together, so the next person who hits the error gets a clear message instead of a stack trace.",
          },
          {
            type: "code",
            language: "json",
            code: "{\n  \"engines\": { \"node\": \">=22\" }\n}",
          },
          {
            type: "p",
            text: "For browsers, check what your analytics say about Safari 16 and Chrome 121 traffic. If it rounds to zero, update your browserslist and move on; if it does not, you need one of the next three fixes.",
          },
        ],
      },
      {
        heading: "Fix 2: the one-line fallbacks",
        blocks: [
          {
            type: "p",
            text: "Every Set method has a short equivalent using spread and filter. They are slower on large sets because they create intermediate arrays, but for a few hundred elements nobody will notice, and they work in every engine that has `Set` at all.",
          },
          {
            type: "code",
            language: "javascript",
            code: "const union = (a, b) => new Set([...a, ...b]);\nconst intersection = (a, b) => new Set([...a].filter((x) => b.has(x)));\nconst difference = (a, b) => new Set([...a].filter((x) => !b.has(x)));\nconst symmetricDifference = (a, b) =>\n  new Set([...[...a].filter((x) => !b.has(x)), ...[...b].filter((x) => !a.has(x))]);\nconst isSubsetOf = (a, b) => [...a].every((x) => b.has(x));\nconst isSupersetOf = (a, b) => isSubsetOf(b, a);\nconst isDisjointFrom = (a, b) => ![...a].some((x) => b.has(x));",
          },
          {
            type: "p",
            text: "Use these when the engine is old and you cannot change it this quarter, or when you only have one or two call sites. Put them in a small `sets.js` helper, export them, and leave a comment pointing at the engine version that makes them deletable.",
          },
        ],
      },
      {
        heading: "Fix 3: a real polyfill with core-js",
        blocks: [
          {
            type: "p",
            text: "If the methods are used across a codebase, or you want the native call sites to stay as they are, install core-js and import the Set polyfills once at the entry point. core-js installs the methods on `Set.prototype` only when they are missing, so modern engines keep their native, faster implementation.",
          },
          {
            type: "code",
            language: "javascript",
            code: "// npm install core-js\n// At the very top of your entry file:\nimport 'core-js/actual/set';\n\n// Or only the methods you use:\nimport 'core-js/actual/set/union';\nimport 'core-js/actual/set/is-subset-of';",
          },
          {
            type: "p",
            text: "In a Babel-based front-end build, `@babel/preset-env` with `useBuiltIns: 'usage'` and `corejs: 3` will inject exactly these imports where the methods are called, based on your browserslist, and will stop injecting them automatically once your support matrix moves past Firefox 127. That is the most maintainable option for a browser app with a real support policy.",
          },
          {
            type: "p",
            text: "One caveat: the native methods are strict about what they accept. The argument must be set-like, meaning it has a numeric `size`, a `has` method and a `keys` method; a plain array is rejected with its own `TypeError`. The spread fallbacks above silently accept arrays. If you polyfill, keep passing real Sets so behaviour does not change when the polyfill is removed.",
          },
        ],
      },
      {
        heading: "Fix 4: the TypeScript lib setting",
        blocks: [
          {
            type: "p",
            text: "If the runtime is fine but the compiler reports `Property 'union' does not exist on type 'Set<number>'`, the types for the Set methods are not in your `lib`. TypeScript 5.5 added them under `esnext.collection`, which the `esnext` lib includes. Either move `lib` to `esnext`, or add the collection lib explicitly without changing what you emit:",
          },
          {
            type: "code",
            language: "json",
            code: "{\n  \"compilerOptions\": {\n    \"target\": \"es2022\",\n    \"lib\": [\"es2022\", \"dom\", \"esnext.collection\"]\n  }\n}",
          },
          {
            type: "p",
            text: "Remember that fixing the types does nothing for an old runtime; if both are old, you need Fix 1 or Fix 3 as well. The reverse mistake is also common: adding `esnext.collection` makes the compiler happy on a project that still deploys to Node 20, and the error moves from your editor to production.",
          },
        ],
      },
      {
        heading: "Which fix to choose",
        blocks: [
          {
            type: "list",
            items: [
              "**A service you deploy yourself:** upgrade Node and pin `engines`. Nothing else to maintain.",
              "**A library published to npm:** avoid the methods in your own source, or use the spread helpers internally, and declare the engine requirement in `engines` and the README. Do not ship core-js inside a library.",
              "**A front-end app with a browserslist:** core-js through Babel's `usage` mode, so the polyfill disappears on its own.",
              "**One or two call sites, old engine, no time:** the helper functions, with a comment that says when to delete them.",
              "**Only the type checker complains:** add `esnext.collection` to `lib` and move on.",
            ],
          },
          {
            type: "p",
            text: "The Set methods are among the nicest additions to the language in years, and they are safe to use in any environment from mid-2024 onwards. When `set.union is not a function` appears, it is almost always a single old runtime in the chain, and the right response is to find it, name it in your docs, and either move it forward or carry the method with you until you can.",
          },
        ],
      },
    ],
  },
  {
    slug: "react-19-3-whats-new-viewtransition-fragment-refs-browser-trusted-types",
    title: "React 19.3: What's New and What to Change — Stable ViewTransition, Fragment Refs, browser(), Trusted Types and Independent Transitions",
    description:
      "React 19.3 shipped on 9 September 2026. A practical tour of the release: <ViewTransition> and Fragment refs now stable, addTransitionType, the new browser() opt-out from server rendering, Trusted Types support, rendering Context directly from Server Components, independent transitions, and an upgrade checklist.",
    datePublished: "2026-10-23",
    readingMinutes: 9,
    content: [
      {
        blocks: [
          {
            type: "p",
            text: "React 19.3 was published on 9 September 2026, eleven months after 19.2. It is a minor release in the semver sense, with no breaking changes listed, but it is the release in which two of the longest-running experimental APIs, `<ViewTransition>` and Fragment refs, became stable, and it adds a handful of smaller things that change how you write real components: a `browser()` function for opting a component out of server rendering, Trusted Types support for strict CSP sites, the ability to render a Context directly from a Server Component, and a scheduler change that stops one slow transition from blocking unrelated ones.",
          },
          {
            type: "p",
            text: "This post walks through each of them with the code you would actually write, then ends with a short upgrade checklist. If you used `<ViewTransition>` while it was experimental, our earlier [guide to ViewTransition and Activity](/blog/react-viewtransition-activity-guide) still applies; the section below focuses on what changed when it went stable and how it pairs with the new transition types.",
          },
        ],
      },
      {
        heading: "ViewTransition is stable",
        blocks: [
          {
            type: "p",
            text: "`<ViewTransition>` wraps part of your tree and animates it, using the browser's View Transition API, when the wrapped content enters, exits, moves or resizes. The important rule has not changed from the experimental version: **only updates marked as transitions animate**. A state update inside `startTransition`, a `<Suspense>` boundary revealing content, or a `useDeferredValue` update will trigger the animation; an ordinary urgent update will not.",
          },
          {
            type: "code",
            language: "jsx",
            code: "import { ViewTransition, startTransition, useState } from 'react';\n\nfunction Panel() {\n  const [open, setOpen] = useState(false);\n  return (\n    <>\n      <button onClick={() => startTransition(() => setOpen((o) => !o))}>\n        Toggle\n      </button>\n      {open && (\n        <ViewTransition>\n          <Details />\n        </ViewTransition>\n      )}\n    </>\n  );\n}",
          },
          {
            type: "p",
            text: "React chooses the animation from the change it sees in the tree: **enter** when the `<ViewTransition>` is added, **exit** when it is removed, **update** when its children change, and **share** when a named `<ViewTransition>` is removed in one place and added in another, which gives you the shared-element effect between two screens. The default is a cross-fade. You customise it with a View Transition class and plain CSS, or imperatively through the `onEnter`, `onExit`, `onShare` and `onUpdate` event props, which hand you the Web Animations API.",
          },
          {
            type: "p",
            text: "Two Suspense details are worth knowing. Wrapping a `<Suspense>` boundary in `<ViewTransition>` animates the fallback-to-content swap. For cached content that resolves instantly, the React team recommends `<ViewTransition update=\"auto\" default=\"none\">`, so the fallback appears immediately and only the real update animates. And wrapping an `<img>` or a font `<style>` inside a `<ViewTransition>` makes Suspense wait for those resources, which removes the flicker of a transition finishing before its image loads. ViewTransition currently works in the DOM only; React Native support is in progress.",
          },
        ],
      },
      {
        heading: "addTransitionType: the same state change, different animations",
        blocks: [
          {
            type: "p",
            text: "A carousel goes forward and backward with the same `setIndex` call, but you want it to slide from the right in one case and from the left in the other. `addTransitionType` records the cause of a transition so the `<ViewTransition>` can pick the animation by name.",
          },
          {
            type: "code",
            language: "jsx",
            code: "import { ViewTransition, addTransitionType, startTransition } from 'react';\n\nfunction next() {\n  startTransition(() => {\n    addTransitionType('next');\n    setCurrentSlide((c) => c + 1);\n  });\n}\n\nfunction previous() {\n  startTransition(() => {\n    addTransitionType('previous');\n    setCurrentSlide((c) => c - 1);\n  });\n}\n\n<ViewTransition\n  enter={{ next: 'from-right', previous: 'from-left' }}\n  exit={{ next: 'to-left', previous: 'to-right' }}\n>\n  <Slide key={currentSlide} />\n</ViewTransition>",
          },
          {
            type: "p",
            text: "The `enter` and `exit` props take an object keyed by transition type and map each to a class name you define in CSS. React also adds each transition type to the browser's view transition as a type, so you can scope styles with the `:active-view-transition-type(next)` pseudo-class if you prefer to keep the logic in the stylesheet.",
          },
        ],
      },
      {
        heading: "Fragment refs are stable",
        blocks: [
          {
            type: "p",
            text: "Until now, doing anything DOM-level with a group of siblings meant wrapping them in a `<div>` you did not want. In 19.3 a ref on `<Fragment>` gives you a `FragmentInstance`, an object that acts on the fragment's DOM children without adding an element.",
          },
          {
            type: "code",
            language: "jsx",
            code: "import { Fragment, useEffect, useRef } from 'react';\n\nfunction Headings({ posts }) {\n  const ref = useRef(null);\n  useEffect(() => {\n    const instance = ref.current;\n    const onClick = (e) => console.log('clicked', e.target);\n    instance.addEventListener('click', onClick);\n    return () => instance.removeEventListener('click', onClick);\n  }, []);\n  return (\n    <Fragment ref={ref}>\n      {posts.map((post) => (\n        <h2 key={post.id}>{post.title}</h2>\n      ))}\n    </Fragment>\n  );\n}",
          },
          {
            type: "p",
            text: "The instance exposes `addEventListener`, `removeEventListener` and `dispatchEvent`, which apply to the first-level children; `focus`, `focusLast` and `blur`, which search nested children depth-first; `observeUsing` and `unobserveUsing` for an `IntersectionObserver` or `ResizeObserver`; and `getClientRects`, `getRootNode`, `compareDocumentPosition` and `scrollIntoView` for measuring and scrolling. The practical wins are focus management in lists, lazy-loading groups of items with one observer, and attaching listeners in a component library without dictating a wrapper element.",
          },
        ],
      },
      {
        heading: "browser(): opt a component out of server rendering",
        blocks: [
          {
            type: "p",
            text: "The new `browser()` export from `react-dom` is a tidy replacement for the `useEffect`-plus-`mounted` flag that every SSR app grows for components that only make sense in a browser: anything reading `window`, `localStorage`, media queries or a third-party widget.",
          },
          {
            type: "code",
            language: "jsx",
            code: "import { use } from 'react';\nimport { browser } from 'react-dom';\n\nfunction LocalClock() {\n  use(browser());\n  // From here on, this code only ever runs in the browser.\n  const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;\n  return <span>{new Date().toLocaleTimeString()} ({tz})</span>;\n}",
          },
          {
            type: "p",
            text: "On the server, `use(browser())` suspends, so the nearest `<Suspense>` fallback is what ends up in the HTML; on the client it does not suspend at all. Because `use` may be called conditionally, you can make the opt-out depend on a prop, and it composes into custom hooks: a data hook can call `use(browser())` only when `initialData` is missing, so pages with server-provided data render fully on the server and pages without it defer to the client. This is a cleaner pattern than the hydration-mismatch workarounds most codebases carry today.",
          },
        ],
      },
      {
        heading: "Trusted Types support",
        blocks: [
          {
            type: "p",
            text: "If your site enforces `Content-Security-Policy: require-trusted-types-for 'script'`, React previously got in the way: it coerced values to strings (`'' + value`) before injecting them into the DOM, which turned a `TrustedHTML` object back into an untrusted string and tripped the policy. In 19.3 React no longer does that coercion, so `TrustedHTML`, `TrustedScript` and `TrustedScriptURL` objects pass through to the DOM and the browser validates them against your policies. If you have been maintaining a patched `dangerouslySetInnerHTML` wrapper for this reason, you can retire it.",
          },
        ],
      },
      {
        heading: "Rendering Context directly from a Server Component",
        blocks: [
          {
            type: "p",
            text: "A Server Component can now render a Context imported from a `'use client'` module without going through a wrapper Provider component, using the React 19 style of rendering the Context itself as the provider.",
          },
          {
            type: "code",
            language: "jsx",
            code: "// user-context.js\n'use client';\nimport { createContext } from 'react';\nexport const UserContext = createContext(null);\n\n// layout.js (a Server Component)\nimport { UserContext } from './user-context';\n\nexport async function Layout({ children }) {\n  const currentUser = await getCurrentUser();\n  return <UserContext value={currentUser}>{children}</UserContext>;\n}",
          },
          {
            type: "p",
            text: "This removes a small but ubiquitous file from Next.js and other RSC apps: the `Providers.jsx` client component whose only job was to wrap children in a Provider. If you want the mental model behind the server/client split, our [practical guide to React Server Components](/blog/react-server-components-practical-mental-model) covers it.",
          },
        ],
      },
      {
        heading: "Independent transitions and other notable changes",
        blocks: [
          {
            type: "p",
            text: "The most consequential line in the changelog is also the quietest: transitions now render independently, so a slow transition no longer blocks unrelated ones. Before 19.3, several pending transitions were merged into one render, which meant a heavy filter update could delay an unrelated tab switch that had also been marked as a transition. Now each gets its own render. You do not change any code to benefit, but if you had been avoiding `startTransition` for small interactions because of this, you can stop avoiding it.",
          },
          {
            type: "list",
            items: [
              "Strict Mode now double-invokes Effects during hydration, matching its behaviour on the client, so hydration-only effect bugs show up in development.",
              "A development warning fires when `use` is called incorrectly inside a condition.",
              "`useActionState` error messages say \"action state\" instead of \"form state\".",
              "New DOM events `onFullscreenChange` and `onFullscreenError`; the SVG `maskType` property; `fetchPriority` on module resources; `credentialless` recognised as a boolean attribute on iframes.",
              "`onReset` now fires after React resets a form following a Server Action, and the `submitter` is included in `submit` events.",
              "Resize-event updates are batched until the next frame.",
              "React Server Components transport `Error.cause` and `AggregateError.errors` to the client, and `<Activity>` is supported in Flight.",
              "Bug fixes include `useDeferredValue` getting stuck on an old value, `useSyncExternalStore` missing mutations while an `<Activity>` was hidden, `useEffectEvent` reading stale values inside `forwardRef` and `memo`, and several `<ViewTransition>` crashes (Mobile Safari, `SuspenseList`).",
            ],
          },
        ],
      },
      {
        heading: "Upgrade checklist",
        blocks: [
          {
            type: "list",
            items: [
              "Update `react` and `react-dom` together to `^19.3.0`; there are no listed breaking changes from 19.2.",
              "If you imported `unstable_ViewTransition` or `unstable_addTransitionType`, switch to the stable `ViewTransition` and `addTransitionType` exports from `react`.",
              "Replace `mounted` flags and `typeof window` guards with `use(browser())` where the component truly cannot render on the server, and keep a `<Suspense>` boundary above it so the HTML has a fallback.",
              "Delete Provider-only client wrapper components and render the Context directly from your Server Component.",
              "If you enforce Trusted Types, remove string-coercion workarounds and test that your policies are now consulted.",
              "Run your test suite under Strict Mode: the new double-invocation of Effects during hydration may surface effects that assumed a single run.",
              "If you deliberately avoided `startTransition` for small updates because of head-of-line blocking, reconsider now that transitions render independently.",
            ],
          },
          {
            type: "p",
            text: "Read with the rest of the React 19 line, 19.3 completes the picture that 19.0 started: Actions and `use` for data, Server Components for the server/client split, and now first-class animation and group-level DOM access without wrapper elements. The upgrade is small; the number of workarounds you can delete afterwards is not.",
          },
        ],
      },
    ],
  },
  {
    slug: "fetch-is-aborted-meaning-fix",
    title: "'Fetch Is Aborted': What the Error Means, Every Place It Comes From, and How to Fix Each One",
    description:
      "'Fetch is aborted', 'The user aborted a request', 'The operation was aborted' and Node's 'This operation was aborted' are the same thing: an AbortSignal passed to fetch fired. What each runtime calls it, the seven places the abort comes from (effect cleanup, AbortController timeout, AbortSignal.any, search-as-you-type, navigation, reused controllers, body reads), and the fix for each.",
    datePublished: "2026-10-25",
    readingMinutes: 7,
    content: [
      {
        blocks: [
          {
            type: "p",
            text: "If you are searching for **fetch is aborted meaning**, you have probably seen one of these in a console or an error tracker: `DOMException: The user aborted a request.`, `The operation was aborted.`, `Fetch is aborted`, `AbortError: This operation was aborted`, or `TypeError: fetch failed` with an `AbortError` buried in its `cause`. They look like five different problems. They are one problem, reported in five dialects: a `fetch()` call was given an `AbortSignal`, and that signal was aborted before the response finished.",
          },
          {
            type: "p",
            text: "This post lists the exact messages per runtime so you can match yours, explains the single mechanism behind them, walks through the seven places an abort usually comes from, and gives the fix for each. Most of the time the abort is correct behaviour that you merely need to stop reporting; occasionally it is a real bug, and the two cases need different code.",
          },
        ],
      },
      {
        heading: "The same error in five runtimes",
        blocks: [
          {
            type: "list",
            items: [
              "**Chrome and Edge:** `DOMException: The user aborted a request.` when you call `abort()` with no argument. Newer Chromium versions phrase it as `signal is aborted without reason`; our [separate post on that wording](/blog/aborterror-signal-is-aborted-without-reason-fix) covers it.",
              "**Firefox:** `DOMException: The operation was aborted.`",
              "**Safari:** `AbortError: Fetch is aborted`, which is where the phrase in the search query comes from.",
              "**Node.js (undici, the built-in fetch):** `AbortError: This operation was aborted` when the signal fires before headers arrive; if it fires while the body is streaming you can instead see `TypeError: fetch failed` or `terminated`, with the abort error as `err.cause`.",
              "**Any runtime, when the signal came from `AbortSignal.timeout()`:** `DOMException: The operation was aborted due to timeout` (or `signal timed out`), with `err.name === 'TimeoutError'` rather than `AbortError`.",
            ],
          },
          {
            type: "p",
            text: "The message text is not stable across versions and you should never branch on it. Branch on `err.name`, and when you need more detail, on `signal.reason`.",
          },
          {
            type: "code",
            language: "js",
            code: "try {\n  const res = await fetch(url, { signal });\n  return await res.json();\n} catch (err) {\n  if (err.name === 'AbortError') {\n    // someone called controller.abort(): user navigated, typed again, unmounted...\n    return null;\n  }\n  if (err.name === 'TimeoutError') {\n    // AbortSignal.timeout(ms) fired: the server was slow\n    throw new Error('Request timed out', { cause: err });\n  }\n  throw err; // network failure, CORS, JSON parse error\n}",
          },
        ],
      },
      {
        heading: "The one mechanism behind every version",
        blocks: [
          {
            type: "p",
            text: "`fetch()` accepts a `signal` option. An `AbortSignal` is a tiny object with an `aborted` boolean, a `reason`, and an `abort` event. When whatever owns the signal aborts it, fetch stops the request, closes the connection, and rejects the pending promise (and any pending body read) with the error above. There are only four things that can abort a signal: a call to `controller.abort()` on the `AbortController` that created it, a timer from `AbortSignal.timeout(ms)`, any member of an `AbortSignal.any([...])` combination firing, or the environment itself tearing down the page or worker. Every 'fetch is aborted' you will ever debug reduces to finding which of those four happened and whether it should have.",
          },
          {
            type: "p",
            text: "If you want the full API with all its options, the [AbortController and AbortSignal guide](/blog/abortcontroller-abortsignal-practical-guide) is the reference; the rest of this post is the diagnostic.",
          },
        ],
      },
      {
        heading: "Cause 1: a React effect cleanup aborted it",
        blocks: [
          {
            type: "p",
            text: "The most common source in a React app. You start a fetch in `useEffect`, return a cleanup that calls `abort()`, and the component unmounts, or its dependencies change, before the response lands. In development, React Strict Mode mounts, unmounts and remounts every component once, so the first fetch is *always* aborted and the console fills with AbortErrors on every page load.",
          },
          {
            type: "code",
            language: "jsx",
            code: "useEffect(() => {\n  const controller = new AbortController();\n  fetch('/api/user/' + id, { signal: controller.signal })\n    .then((r) => r.json())\n    .then(setUser)\n    .catch((err) => {\n      if (err.name !== 'AbortError') setError(err);\n    });\n  return () => controller.abort();\n}, [id]);",
          },
          {
            type: "p",
            text: "This is working as designed. The cleanup is the whole point of the pattern, because it stops a stale response for the previous `id` from overwriting the state for the new one; the [useEffect cleanup guide](/blog/react-useeffect-cleanup-function-guide) goes through why. The fix is the `catch` above: swallow `AbortError`, surface everything else. If your fetch result is cached and shared (React Query, SWR, a custom cache), do not abort in cleanup at all, because the next subscriber wants that response.",
          },
        ],
      },
      {
        heading: "Cause 2: a timeout fired",
        blocks: [
          {
            type: "p",
            text: "Either you wrote `setTimeout(() => controller.abort(), 8000)` or you used `AbortSignal.timeout(8000)`. The first produces a plain `AbortError`, indistinguishable from a user cancel; the second produces a `TimeoutError`, which is the reason to prefer it. A timeout is the one abort you usually *do* want to show the user and perhaps retry.",
          },
          {
            type: "code",
            language: "js",
            code: "async function getJson(url, { timeoutMs = 8000, retries = 2 } = {}) {\n  for (let attempt = 0; ; attempt++) {\n    try {\n      const res = await fetch(url, { signal: AbortSignal.timeout(timeoutMs) });\n      if (!res.ok) throw new Error('HTTP ' + res.status);\n      return await res.json();\n    } catch (err) {\n      const retryable = err.name === 'TimeoutError' && attempt < retries;\n      if (!retryable) throw err;\n    }\n  }\n}",
          },
          {
            type: "p",
            text: "Retry on `TimeoutError`, never on `AbortError`: a user who cancelled did not ask you to try again. If `AbortSignal.timeout` is undefined in your environment, see [the fix for that](/blog/abortsignal-timeout-is-not-a-function-fix); the [request-timeouts post](/blog/abortsignal-timeout-any-request-timeouts) has the patterns for combining a timeout with other signals.",
          },
        ],
      },
      {
        heading: "Cause 3: one of several combined signals fired",
        blocks: [
          {
            type: "p",
            text: "`AbortSignal.any([userSignal, AbortSignal.timeout(5000)])` returns a signal that aborts when *either* input does, and its `reason` is copied from whichever fired first. That is how you tell them apart after the fact.",
          },
          {
            type: "code",
            language: "js",
            code: "const signal = AbortSignal.any([controller.signal, AbortSignal.timeout(5000)]);\nfetch(url, { signal }).catch((err) => {\n  console.log(err.name, signal.reason?.name);\n  // 'AbortError'  'AbortError'   -> the user cancelled\n  // 'TimeoutError' 'TimeoutError' -> the 5 s timer fired\n});",
          },
        ],
      },
      {
        heading: "Cause 4: search-as-you-type cancelled the previous request",
        blocks: [
          {
            type: "p",
            text: "Autocomplete code aborts the in-flight request every time the user types another character, so only the latest query's response is used. Each keystroke therefore produces one aborted fetch. That is correct and desirable; the only bug is reporting it. Keep the controller in a ref or a closure, abort the old one, create a **new** controller for each request, and ignore `AbortError` in the handler.",
          },
          {
            type: "code",
            language: "js",
            code: "let current = null;\n\nasync function search(q) {\n  current?.abort('superseded');\n  current = new AbortController();\n  try {\n    const res = await fetch('/api/search?q=' + encodeURIComponent(q), {\n      signal: current.signal,\n    });\n    render(await res.json());\n  } catch (err) {\n    if (err.name !== 'AbortError') showError(err);\n  }\n}",
          },
        ],
      },
      {
        heading: "Cause 5: the page navigated away",
        blocks: [
          {
            type: "p",
            text: "When a tab navigates, reloads or closes, the browser cancels in-flight requests; a worker being terminated does the same. Error trackers that hook `unhandledrejection` then record a burst of AbortErrors that no user ever saw. Filter them out in the tracker. If the request that matters is the *last* one, an analytics ping or a 'save draft' on unload, use `fetch(url, { keepalive: true })` or `navigator.sendBeacon()`, both of which are allowed to outlive the page; an ordinary fetch in `beforeunload` is exactly the request that gets aborted.",
          },
        ],
      },
      {
        heading: "Cause 6: a controller was reused after aborting",
        blocks: [
          {
            type: "p",
            text: "An `AbortController` is single-use. Once `abort()` has been called, `signal.aborted` stays `true` forever, and any new `fetch` given that signal rejects **immediately**, before a single byte is sent. The symptom is 'the first request works, every later one fails instantly with AbortError', typically because the controller lives in module scope or in a class field instead of being created per request. Calling `abort()` twice is harmless; starting a new request on an already-aborted signal is the bug. Create the controller where you start the request, not where you define the function.",
          },
        ],
      },
      {
        heading: "Cause 7: the body was read after the abort",
        blocks: [
          {
            type: "p",
            text: "`fetch()` resolves as soon as headers arrive. If the signal aborts while you are still consuming the body, the rejection comes from `res.json()`, `res.text()` or `reader.read()` rather than from `fetch` itself, which is why the stack trace points at a line that 'cannot' fail. In Node the wrapper is often `TypeError: fetch failed` or `terminated`; look at `err.cause`. The fix is the same `try/catch` around the body read, and for streamed responses, treating a rejected `read()` as end-of-stream when the abort was intentional.",
          },
          {
            type: "code",
            language: "ts",
            code: "function isAbort(err: unknown): boolean {\n  const e = err as { name?: string; cause?: { name?: string } };\n  return e?.name === 'AbortError' || e?.cause?.name === 'AbortError';\n}",
          },
        ],
      },
      {
        heading: "A checklist for the fix",
        blocks: [
          {
            type: "list",
            items: [
              "Branch on `err.name` (`AbortError` vs `TimeoutError`), never on the message text.",
              "Decide per call site whether the abort is expected. Cleanup, typeahead and navigation aborts are expected: catch and drop them. Timeouts are not: show them, and retry only those.",
              "Create a fresh `AbortController` for every request; never keep one in module scope.",
              "Do not abort in effect cleanup when the result goes into a shared cache.",
              "Pass a reason: `controller.abort(new Error('user cancelled'))` or `abort('superseded')`. It shows up as `signal.reason` and in the rejection, and it makes logs readable.",
              "In Node, check `err.cause` as well, because undici wraps body-phase aborts.",
              "In error trackers, drop AbortErrors raised during `pagehide` or `unhandledrejection` on navigation; they are noise.",
            ],
          },
          {
            type: "p",
            text: "'Fetch is aborted' is not a network error and not a server error. It is your own code, or the browser on your behalf, saying 'stop'. Once each call site knows whether that stop was intended, the error either disappears from your logs or turns into the timeout handling you should have had anyway.",
          },
        ],
      },
    ],
  },
  {
    slug: "urlpattern-is-not-defined-fix",
    title: "'URLPattern Is Not Defined': Why It Happens in Node, Jest, Safari and Firefox, and How to Fix It (Polyfill, Globals, TypeScript)",
    description:
      "ReferenceError: URLPattern is not defined means the runtime has no URLPattern global: Node below 24 (node:url export in 23.8), Jest/jsdom, Safari before 26, Firefox before 142. The exact messages, where URLPattern exists in October 2026, the urlpattern-polyfill, feature detection, and the TypeScript 'Cannot find name' fix.",
    datePublished: "2026-10-28",
    readingMinutes: 7,
    content: [
      {
        blocks: [
          {
            type: "p",
            text: "If you copied a routing snippet from MDN and got `ReferenceError: URLPattern is not defined`, the code is fine. The runtime simply does not have a `URLPattern` global yet, or has it only behind an import. This is the same family of error as `structuredClone is not defined` and `AbortSignal.timeout is not a function`: a web API that reached browsers and server runtimes at different times, hit by code that assumed it was everywhere.",
          },
          {
            type: "p",
            text: "This post is the error-and-fix companion to the [URLPattern practical guide](/blog/urlpattern-api-practical-guide), which covers the matching syntax itself. Here you get the exact messages per runtime, a support table that is accurate as of October 2026, the `urlpattern-polyfill` package and when to load it, feature detection that does not break TypeScript, and the Node, Jest and TypeScript cases one by one.",
          },
        ],
      },
      {
        heading: "The same error, four spellings",
        blocks: [
          {
            type: "p",
            text: "The message depends on who is complaining. Match yours to the row and jump to the fix.",
          },
          {
            type: "list",
            items: [
              "`ReferenceError: URLPattern is not defined` — Node.js 22 or earlier, Node 23 before 23.8, and Jest or Vitest running in a `node` or `jsdom` environment. The global does not exist.",
              "`ReferenceError: Can't find variable: URLPattern` — Safari before version 26 (macOS and iOS), including WKWebView-based browsers on older iOS.",
              "`ReferenceError: URLPattern is not defined` in Firefox before 142. Same wording as Node, different cause.",
              "`error TS2304: Cannot find name 'URLPattern'` — not a runtime error at all. TypeScript has no declaration for the global in the `lib` you selected, even if the code would run.",
            ],
          },
        ],
      },
      {
        heading: "Where URLPattern exists in October 2026",
        blocks: [
          {
            type: "p",
            text: "Browsers first. Chrome and Edge have shipped `URLPattern` since version 95 (October 2021), Opera since 81, Samsung Internet since 17. Firefox added it in 142 (August 2025), and Safari in 26 on macOS and iOS (September 2025). MDN marks the API **Baseline 2025, newly available**, with the note that it works across the latest browsers since September 2025 and might not work in older devices or browsers. Can I Use puts global support at about 92% of page views, which means the missing 8% is almost entirely iPhones and Macs that have not updated to Safari 26 and Firefox ESR installs.",
          },
          {
            type: "p",
            text: "Server runtimes are where most of the confusion comes from, because the change happened in two steps. Node.js 23.8.0 added an implementation (backed by the Ada URL library) that is **exported from `node:url`**, not global: `import { URLPattern } from 'node:url'`. Node.js 24.0.0 then exposed it on the global object (PR #56950, a semver-major change), so from Node 24 onwards the browser code works unchanged. Node 22, which many teams still run, has neither. Note that even in Node 24 the class is still marked Stability 1, experimental, in the `node:url` docs. Deno and Cloudflare Workers have had `URLPattern` as a global for years. Bun added it in 1.3.4 (December 2025), sharing WebKit's implementation.",
          },
          {
            type: "list",
            items: [
              "Chrome/Edge 95+, Opera 81+, Samsung Internet 17+: global.",
              "Firefox 142+ (August 2025): global.",
              "Safari 26+ on macOS and iOS (September 2025): global. Safari 18.x and earlier: missing.",
              "Node 24+: global. Node 23.8 to 23.x: `import { URLPattern } from 'node:url'`. Node 22 and earlier: missing.",
              "Deno and Cloudflare Workers: global. Bun 1.3.4+: global.",
              "Jest/Vitest: whatever the Node version provides; jsdom does not add it.",
            ],
          },
        ],
      },
      {
        heading: "Fix 1: upgrade Node to 24 (or import it from node:url on 23.8)",
        blocks: [
          {
            type: "p",
            text: "If the error is in a server, a script or a test runner, check the version first with `node --version`. On Node 24 and later `URLPattern` is already global and the error means something else is going on (usually a test environment, see Fix 3). Node 24 entered Maintenance LTS on 20 October 2026 and Node 26 became Active LTS on 28 October, so either is a supported target and moving off 22 is the boring, correct fix (our [Node 26 LTS post](/blog/nodejs-26-lts-october-2026-which-node-version-to-use-new-release-schedule) has the schedule).",
          },
          {
            type: "p",
            text: "On Node 23.8 to 23.x you can import the class instead of waiting for a global, and that import also works on 24 and later, which makes it a safe way to write code that must run on both:",
          },
          {
            type: "code",
            language: "js",
            code: "import { URLPattern } from 'node:url';\n\nconst pattern = new URLPattern({ pathname: '/users/:id' });\nconst match = pattern.exec('https://example.com/users/42');\nconsole.log(match?.pathname.groups.id); // '42'",
          },
          {
            type: "p",
            text: "The import fails with `SyntaxError: The requested module 'node:url' does not provide an export named 'URLPattern'` on Node 22, which is at least an explicit failure at startup rather than a surprise on the first request.",
          },
        ],
      },
      {
        heading: "Fix 2: install urlpattern-polyfill and load it conditionally",
        blocks: [
          {
            type: "p",
            text: "For Node 22, older Safari and Firefox, or any bundle that has to run where you cannot control the browser, use the `urlpattern-polyfill` package (version 6.x as of this writing, with built-in TypeScript declarations). It only installs a global when none exists, so loading it on a modern runtime costs an import and nothing else. The package README recommends the conditional form:",
          },
          {
            type: "code",
            language: "js",
            code: "if (!globalThis.URLPattern) {\n  await import('urlpattern-polyfill');\n}\n\nconst pattern = new URLPattern({ pathname: '/docs/:page' });",
          },
          {
            type: "p",
            text: "The dynamic import keeps the polyfill out of the critical path on browsers that do not need it, which is most of them. If you prefer a plain side-effect import at the top of the entry file, `import 'urlpattern-polyfill'` does the same thing unconditionally; it still checks for an existing implementation before installing. In CommonJS it is `const { URLPattern } = require('urlpattern-polyfill')`, and you can assign to `globalThis.URLPattern` yourself if other modules expect the global.",
          },
          {
            type: "p",
            text: "Two things to know. First, the polyfill is a JavaScript implementation of the pattern parser; it is correct but not as fast as the native Ada-based one in Node 24, so a hot routing path on an old Node is a reason to upgrade rather than polyfill. Second, the conditional `if (!globalThis.URLPattern)` can trip TypeScript (`Property 'URLPattern' does not exist on type 'typeof globalThis'`) when your `lib` lacks the declaration; the README suggests a `// @ts-ignore` on that line, or you can cast with `(globalThis as any).URLPattern`.",
          },
        ],
      },
      {
        heading: "Fix 3: Jest and Vitest",
        blocks: [
          {
            type: "p",
            text: "Tests fail with `URLPattern is not defined` for one of two reasons. Either the CI runner uses an older Node than your laptop (check the `node-version` in the workflow and `engines` in package.json), or the test environment is `jsdom`, which implements the DOM but does not add newer web globals like `URLPattern`, `structuredClone` or `AbortSignal.timeout`. In both cases the cleanest fix is a setup file that loads the polyfill before the tests:",
          },
          {
            type: "code",
            language: "js",
            code: "// jest.setup.js or vitest.setup.ts\nimport 'urlpattern-polyfill';\n\n// jest.config.js\nmodule.exports = {\n  testEnvironment: 'node',\n  setupFiles: ['<rootDir>/jest.setup.js'],\n};",
          },
          {
            type: "p",
            text: "If you run Node 24 locally but jsdom in Jest, you can alternatively copy the real global into the jsdom window in a custom environment, but the polyfill in a setup file is one line and works on every Node version your contributors have.",
          },
        ],
      },
      {
        heading: "Fix 4: TypeScript says it does not exist, even though it runs",
        blocks: [
          {
            type: "p",
            text: "`TS2304: Cannot find name 'URLPattern'` is a declarations problem. TypeScript generates its DOM library from browser compatibility data and gates new APIs on their support status, so whether `URLPattern` is in `lib.dom.d.ts` depends on your TypeScript version; check with a one-line `const p: URLPattern = new URLPattern()` in a scratch file. Three ways to get the types, in order of preference:",
          },
          {
            type: "list",
            items: [
              "Upgrade TypeScript and keep `\"lib\": [\"dom\", \"esnext\"]` (or `\"dom.iterable\"` as needed). If the type is there, you are done.",
              "On Node 24 projects, make sure `@types/node` matches your Node major (`npm i -D @types/node@24`); the Node types declare the global and the `node:url` export.",
              "If you installed `urlpattern-polyfill`, its own declarations cover the class; import the types from the package (`import type { URLPattern } from 'urlpattern-polyfill'`) or add it to `types` in tsconfig.",
            ],
          },
          {
            type: "p",
            text: "Do not paper over it with `declare const URLPattern: any`. You lose the typed `exec()` result, which is the whole point of the API, and the declaration silently hides the runtime problem on platforms where the global really is missing.",
          },
        ],
      },
      {
        heading: "Feature detection that stays honest",
        blocks: [
          {
            type: "p",
            text: "Code that ships to browsers you do not control should check before constructing, and fall back to something that works everywhere. For a single route pattern a `RegExp` is a perfectly good fallback; for a whole router it is the polyfill.",
          },
          {
            type: "code",
            language: "js",
            code: "function matchUserId(url) {\n  if (typeof URLPattern === 'function') {\n    const p = new URLPattern({ pathname: '/users/:id' });\n    return p.exec(url)?.pathname.groups.id ?? null;\n  }\n  const m = new URL(url).pathname.match(/^\\/users\\/([^/]+)$/);\n  return m ? decodeURIComponent(m[1]) : null;\n}",
          },
          {
            type: "p",
            text: "`typeof URLPattern === 'function'` is the safe test because reading an undeclared global throws a ReferenceError, while `typeof` on an undeclared identifier returns `'undefined'` without throwing. `'URLPattern' in globalThis` also works, and is the form that reads best inside a conditional import.",
          },
        ],
      },
      {
        heading: "When not to polyfill",
        blocks: [
          {
            type: "list",
            items: [
              "A Node-only service: upgrade to Node 24 instead. The native implementation is faster and the polyfill is one more dependency to audit.",
              "A Chrome-extension, Electron or Capacitor app where you control the engine version: the global is there; the error points at a build or test configuration problem.",
              "Cloudflare Workers, Deno, Bun 1.3.4+: already global, polyfilling only adds bytes.",
              "A one-off pattern: a RegExp on `new URL(url).pathname` is smaller than the polyfill and has no compatibility story at all.",
            ],
          },
        ],
      },
      {
        heading: "Checklist",
        blocks: [
          {
            type: "list",
            items: [
              "Read the message: `is not defined` or `Can't find variable` is runtime; `TS2304` is types.",
              "Node: `node --version`. 24+ has the global, 23.8+ has the `node:url` export, 22 has nothing.",
              "Browsers: Chrome/Edge 95+, Firefox 142+, Safari 26+. Older Safari is the usual culprit in production error logs.",
              "Jest/Vitest: load `urlpattern-polyfill` in a setup file, or match the CI Node version.",
              "Shipping to the web: conditional `await import('urlpattern-polyfill')`, or a RegExp fallback for a single route.",
              "TypeScript: newer TS or matching `@types/node`; the polyfill ships its own declarations.",
            ],
          },
          {
            type: "p",
            text: "Once the global is there, the interesting part begins; the [practical guide](/blog/urlpattern-api-practical-guide) walks through the pattern syntax, named groups, wildcards and the `ignoreCase` option.",
          },
        ],
      },
    ],
  },
  {
    slug: "useeffectevent-react-18-not-available-alternatives-polyfill",
    title: "useEffectEvent in React 18: It Is Not There. What to Use Instead (Latest-Ref Pattern, the use-effect-event Ponyfill, or Upgrading to 19.2)",
    description:
      "useEffectEvent does not exist in React 18: it shipped as stable in React 19.2 (October 2025). What the error looks like, the latest-ref pattern that stands in for it, the use-effect-event ponyfill, why useCallback is not the same thing, and a decision table for which to pick.",
    datePublished: "2026-11-03",
    readingMinutes: 8,
    content: [
      {
        blocks: [
          {
            type: "p",
            text: "You read about `useEffectEvent`, typed `import { useEffectEvent } from 'react'` into a React 18 project, and got `undefined is not a function` or a TypeScript error saying the module has no exported member. Nothing is wrong with your bundler. React 18 simply does not ship the hook. It spent two years as an experimental API and became a stable export only in **React 19.2**, released on 1 October 2025.",
          },
          {
            type: "p",
            text: "This post is for the React 18 codebase that still wants the pattern today: what `useEffectEvent` actually guarantees, the hand-written stand-in that most teams already use without naming it, the `use-effect-event` ponyfill, why `useCallback` is the wrong substitute, and when it is cheaper to just upgrade. If you are already on 19.2 or later, the [useEffectEvent practical guide](/blog/react-useeffectevent-practical-guide) covers the built-in hook in depth.",
          },
        ],
      },
      {
        heading: "What the error looks like in React 18",
        blocks: [
          {
            type: "p",
            text: "The symptom depends on the toolchain, and all four spellings mean the same thing: the `react` package you installed has no `useEffectEvent` export.",
          },
          {
            type: "list",
            items: [
              "`TypeError: (0 , react__WEBPACK_IMPORTED_MODULE_0__.useEffectEvent) is not a function` from webpack, or `TypeError: useEffectEvent is not a function` from Vite, at the first render of the component.",
              "`Module '\"react\"' has no exported member 'useEffectEvent'. ts(2305)` from TypeScript, because `@types/react` for 18 does not declare it.",
              "`React.useEffectEvent is undefined` when you access it through the default import.",
              "No error at all, but the lint rule `react-hooks/exhaustive-deps` insists your hand-rolled event function must be a dependency. That is the older plugin not knowing what an Effect Event is, covered below.",
            ],
          },
          {
            type: "p",
            text: "Check the installed version rather than the one you remember installing: `npm ls react` or `node -p \"require('react/package.json').version\"`. Anything below 19.2.0 does not have the stable hook. The `experimental` channel of 18 and 19.0/19.1 had `experimental_useEffectEvent`, which is not something to depend on in production.",
          },
        ],
      },
      {
        heading: "What useEffectEvent promises, so the stand-in can match it",
        blocks: [
          {
            type: "p",
            text: "The React docs describe an Effect Event as a function you declare next to an Effect that always sees the latest props and state, is not a dependency of the Effect, and may only be called from inside Effects or other Effect Events, never during render and never passed to other components or hooks. Its identity deliberately changes on every render, which is why it must not go into a dependency array. The canonical example is a chat room that should reconnect when `roomId` changes but not when the notification `theme` changes:",
          },
          {
            type: "code",
            language: "jsx",
            code: "// React 19.2+\nimport { useEffect, useEffectEvent } from 'react';\n\nfunction ChatRoom({ roomId, theme }) {\n  const onConnected = useEffectEvent(() => {\n    showNotification('Connected!', theme);\n  });\n\n  useEffect(() => {\n    const connection = createConnection(serverUrl, roomId);\n    connection.on('connected', () => onConnected());\n    connection.connect();\n    return () => connection.disconnect();\n  }, [roomId]); // theme is read inside the event, so it is not a dependency\n}",
          },
          {
            type: "p",
            text: "Two guarantees matter for any replacement. First, the function reads the values from the **most recent committed render**, not from the render the Effect was created in. Second, calling it does not retrigger the Effect. Anything that satisfies both is a faithful stand-in; anything that satisfies only one is a bug waiting for a slow network.",
          },
        ],
      },
      {
        heading: "Option 1: the latest-ref pattern (no dependency, works in React 16.8+)",
        blocks: [
          {
            type: "p",
            text: "Store the newest callback in a ref during commit, and return a stable wrapper that calls whatever is in the ref. The commit step uses `useLayoutEffect` (or `useInsertionEffect` on 18+) so the ref is updated before any other Effect in the same commit can fire the event.",
          },
          {
            type: "code",
            language: "tsx",
            code: "import { useRef, useInsertionEffect, useCallback } from 'react';\n\nexport function useEvent<A extends unknown[], R>(fn: (...args: A) => R) {\n  const ref = useRef(fn);\n\n  // Runs before useLayoutEffect and useEffect in the same commit.\n  useInsertionEffect(() => {\n    ref.current = fn;\n  });\n\n  // Stable identity for the life of the component.\n  return useCallback((...args: A): R => ref.current(...args), []);\n}",
          },
          {
            type: "p",
            text: "Usage is identical to the real hook, and the dependency array stays honest:",
          },
          {
            type: "code",
            language: "jsx",
            code: "function ChatRoom({ roomId, theme }) {\n  const onConnected = useEvent(() => {\n    showNotification('Connected!', theme);\n  });\n\n  useEffect(() => {\n    const connection = createConnection(serverUrl, roomId);\n    connection.on('connected', () => onConnected());\n    connection.connect();\n    return () => connection.disconnect();\n  }, [roomId]);\n}",
          },
          {
            type: "p",
            text: "The pattern has sharp edges that the real hook enforces with a linter and you have to enforce by discipline. Never call the returned function **during render**: the ref still holds the previous render's closure at that point, so you would read stale state. Do not pass it as a prop to a memoised child and expect that child to re-render when the captured values change, because its identity never changes by design. And be careful inside an Effect **cleanup**: cleanup runs with the ref already pointing at the next render's function, which is usually what you want for a 'latest' event but is not what the closure in the cleanup saw when it was created. If the cleanup must use the value from its own render, capture it in a local variable inside the Effect instead. The [useEffect cleanup guide](/blog/react-useeffect-cleanup-function-guide) walks through that ordering.",
          },
          {
            type: "p",
            text: "Why `useInsertionEffect` rather than a plain assignment during render? Assigning `ref.current = fn` in the render body breaks under concurrent rendering: a render that is later thrown away would still have overwritten the ref. Committing it in an effect phase keeps the ref in step with what is actually on screen. On React 16.8 and 17, where `useInsertionEffect` does not exist, use `useLayoutEffect` for the same job.",
          },
        ],
      },
      {
        heading: "Option 2: the use-effect-event ponyfill",
        blocks: [
          {
            type: "p",
            text: "If you would rather not maintain the hook yourself, the `use-effect-event` package on npm (maintained in the sanity-io GitHub organisation, version 2.x at the time of writing) describes itself as a ponyfill of the experimental `React.useEffectEvent` hook, with the same API: `useEffectEvent(fn)` returns a function you call from inside `useEffect` and leave out of the dependency array. Its README says the implementation is based on Bluesky's `useNonReactiveCallback` hook and warns, in its own words, that the hook is 'not a silver bullet'. It links to React's documented limits of Effect Events, which apply unchanged.",
          },
          {
            type: "p",
            text: "A ponyfill, unlike a polyfill, does not patch `React.useEffectEvent` onto the global `react` module. You import it from the package, which means the day you upgrade to 19.2 you can swap the import line for the real one and delete the dependency. Pick a package over a hand-rolled hook when several teams share the codebase and you want one audited implementation rather than six slightly different `useEvent` files.",
          },
        ],
      },
      {
        heading: "Why useCallback is not the answer (useEffectEvent vs useCallback)",
        blocks: [
          {
            type: "p",
            text: "The most common wrong fix is `const onConnected = useCallback(() => showNotification('Connected!', theme), [theme])`. It gives you a memoised function, but its identity changes whenever `theme` changes, and the lint rule will correctly demand it in the Effect's dependency array. The moment you add it, changing the theme reconnects the chat room again, which is exactly the behaviour you were trying to avoid. Leave it out of the array and you are back to a stale closure: the Effect keeps calling the version of `onConnected` from the render in which it was created, with the old theme baked in.",
          },
          {
            type: "p",
            text: "The two hooks solve different problems. `useCallback` is for **identity stability** so that children and dependency arrays do not churn. An Effect Event is for **reading fresh values from inside a long-lived Effect** without making those values reasons to re-run it. If the function is passed to a child component or used as a dependency anywhere, `useCallback` is the right tool and `useEffectEvent` is forbidden by the lint rule. If it is only ever called from inside an Effect, you want the event.",
          },
        ],
      },
      {
        heading: "Keeping the lint rule honest",
        blocks: [
          {
            type: "p",
            text: "`eslint-plugin-react-hooks` only understands the real `useEffectEvent`. The React 19.2 release notes say to upgrade to `eslint-plugin-react-hooks@latest` so the linter stops trying to insert Effect Events into dependency arrays; version 6 of the plugin also switched its `recommended` preset to flat config, with `recommended-legacy` kept for the old `.eslintrc` format. The `use-effect-event` README points at the `experimental` tag of the plugin for the same reason. With a hand-written `useEvent`, the stable plugin sees an ordinary function and will ask for it as a dependency. Adding it is harmless, because its identity never changes, so the Effect will not re-run; some teams prefer that over an `eslint-disable` comment. Whichever you choose, write it down in the hook's JSDoc so the next person does not 'fix' it.",
          },
        ],
      },
      {
        heading: "Decision table",
        blocks: [
          {
            type: "list",
            items: [
              "**React 19.2 or later:** use the built-in `useEffectEvent` and the current `eslint-plugin-react-hooks`. Nothing else to install.",
              "**React 19.0 or 19.1:** the stable export is not there either. Treat it like React 18, or move to 19.2, which is a minor bump within the same major.",
              "**React 18, one or two call sites:** the latest-ref `useEvent` above, with `useInsertionEffect`, plus a comment explaining the render and cleanup rules.",
              "**React 18, shared across a large codebase:** the `use-effect-event` ponyfill, so that there is one implementation to review and one import to replace on upgrade.",
              "**React 16.8 or 17:** the same latest-ref pattern with `useLayoutEffect` in place of `useInsertionEffect`.",
              "**The function is passed to a child or used in a dependency array:** none of the above. That is a `useCallback` problem.",
            ],
          },
          {
            type: "p",
            text: "If you are weighing the upgrade, the migration from 18 to 19 is the expensive part (the removal of legacy root APIs, `ref` as a prop, the new JSX transform requirement), and 19.2 adds nothing to that cost on top of 19.0. Teams that are already on 19.x and only lack this hook have no reason to keep a ponyfill around.",
          },
        ],
      },
      {
        heading: "A test that catches the stale-closure bug",
        blocks: [
          {
            type: "p",
            text: "Whichever stand-in you adopt, one test protects it: render the component, change a prop that the event reads but the Effect does not depend on, fire the event, and assert that the handler saw the new value while the Effect's setup ran exactly once.",
          },
          {
            type: "code",
            language: "tsx",
            code: "import { render } from '@testing-library/react';\n\ntest('event sees latest prop without re-running the effect', () => {\n  const setup = jest.fn();\n  const seen: string[] = [];\n  let fire = () => {};\n\n  function Demo({ label }: { label: string }) {\n    const onTick = useEvent(() => { seen.push(label); });\n    useEffect(() => {\n      setup();\n      fire = onTick;\n    }, []);\n    return null;\n  }\n\n  const { rerender } = render(<Demo label=\"a\" />);\n  rerender(<Demo label=\"b\" />);\n  fire();\n\n  expect(seen).toEqual(['b']);\n  expect(setup).toHaveBeenCalledTimes(1);\n});",
          },
          {
            type: "p",
            text: "If that test passes against your hook today, it will pass unchanged against `useEffectEvent` after the upgrade, which is the whole point of matching the semantics now rather than inventing a looser version.",
          },
        ],
      },
    ],
  },
  {
    slug: "nextjs-november-2026-security-release-cve-advisories-upgrade-16-4-5-15-5-29",
    title: "Next.js November 2026 Security Release: Seven Advisories, Who Is Affected, and How to Upgrade to 16.4.5 or 15.5.29",
    description:
      "Next.js 16.4.5 and 15.5.29 fix seven advisories, led by a high-severity cross-tenant use cache leak. What each one says, a five-minute audit and the upgrade commands.",
    datePublished: "2026-11-05",
    readingMinutes: 7,
    content: [
      {
        blocks: [
          {
            type: "p",
            text: "On 3 November 2026 the Next.js team published its [November 2026 security release](https://nextjs.org/blog/november-2026-security-release), written by Jamiboy Mohammad and Sebastian Silbermann, a week after an [upcoming security release](https://nextjs.org/blog/upcoming-nextjs-security-release-november-2026) notice. The patched versions are **16.4.5** (Active LTS) and **15.5.29** (Maintenance LTS). Seven advisories are fixed: one high, six medium.",
          },
          {
            type: "p",
            text: "The short version: if you run Next.js 15.x or 16.x, upgrade. If you have **Cache Components** enabled and use `use cache`, upgrade today, because the high-severity issue can serve one tenant's cached content to another. If you self-host with `next start` behind a reverse proxy, two more of the seven are aimed at you. Below: what each advisory says, a five-minute audit, and the upgrade commands.",
          },
        ],
      },
      {
        heading: "The seven advisories, grouped by what they touch",
        blocks: [
          {
            type: "p",
            text: "Grouped by subsystem so you can skip the ones that cannot reach you. Each GitHub advisory lives at `https://github.com/vercel/next.js/security/advisories/<id>`.",
          },
          {
            type: "p",
            text: "**Cache Components and `use cache` (three advisories plus the shell poisoning one)**",
          },
          {
            type: "list",
            items: [
              "**Cross-tenant cache disclosure when combining `unstable_cache` and `use cache`** ([GHSA-mfr8-8qww-v76h](https://github.com/vercel/next.js/security/advisories/GHSA-mfr8-8qww-v76h), **high**). Apps with Cache Components enabled can disclose cached content across root-parameter values when the same public `use cache` function is called both directly and from inside `unstable_cache`, and that function reads a root parameter such as a tenant identifier. During a cold cache fill, a concurrent call through `unstable_cache` can receive another request's result without its root parameters being checked; the wrong result can then be stored and served to later callers with the same arguments until it is revalidated or evicted.",
              "**Cross-root-parameter disclosure in nested `use cache` functions** ([GHSA-vc7v-qv4w-wrv8](https://github.com/vercel/next.js/security/advisories/GHSA-vc7v-qv4w-wrv8), medium). Nested public `use cache` functions can serve content generated for one root-parameter value to requests for another: an inner cached function reads a root parameter and returns an early value alongside a slower async value, the outer function finishes without waiting, and the outer entry is stored before the inner function's root-parameter dependencies are recorded. Tenant-, site- or locale-specific content can leak. The attacker does not inject content here; they read what another tenant generated.",
              "**Cross-user cache disclosure and poisoning through binary `use cache` arguments** ([GHSA-rhh4-g77r-r9qj](https://github.com/vercel/next.js/security/advisories/GHSA-rhh4-g77r-r9qj), medium). Distinct binary arguments passed to a `use cache` function can produce the same cache identity. If the app uses those arguments to distinguish users, a caller can receive another user's cached result, or have their own served to someone else. It does not allow arbitrary access to unrelated cache entries.",
              "**Shared shell cache poisoning in self-hosted applications** (medium, no GHSA id given in the release post). Self-hosted apps running `next start` with Cache Components enabled and Partial Prefetching disabled or unset can have a shared page shell poisoned by an unauthenticated crafted URL, giving incorrect server-rendered content or persistent 404s. The route shape is specific: a prerenderable dynamic parameter requested with a value not generated at build time, at least two deeper parameters never prerendered, a blocking fallback shell, and a layout reading the shallower deeper parameter inside a Suspense boundary. Build-generated values and Partial Prefetching enabled were not affected in the reported tests.",
            ],
          },
          {
            type: "p",
            text: "**Self-hosting and reverse proxies**",
          },
          {
            type: "list",
            items: [
              "**Cross-client response injection and disclosure through stale compressed response framing** ([GHSA-pc58-hwjq-p385](https://github.com/vercel/next.js/security/advisories/GHSA-pc58-hwjq-p385), medium). Self-hosted apps that return an attacker-controlled fetched `Response` unchanged can forward decompressed body bytes while keeping the original compressed response's framing headers. Behind an HTTP/1.1 reverse proxy that queues pipelined requests on a shared backend connection, responses can then be assigned to the wrong clients. It requires that proxy behaviour.",
            ],
          },
          {
            type: "p",
            text: "**Edge runtime cookies**",
          },
          {
            type: "list",
            items: [
              "**Exposure of cookie values through an internal response header in Edge routes** ([GHSA-f3mh-rxg3-f5g2](https://github.com/vercel/next.js/security/advisories/GHSA-f3mh-rxg3-f5g2), medium). App Router Edge Route Handlers and Pages Router Edge API routes that set cookies with `NextResponse.cookies.set()` can expose the serialised cookie in the internal `x-middleware-set-cookie` response header, which same-origin JavaScript can read, so values marked HttpOnly are exposed anyway. It needs attacker-controlled JavaScript on the same origin, so it is not an independent XSS; it makes an existing one worse. Node.js Route Handlers and routes using `cookies().set()` were not affected.",
            ],
          },
          {
            type: "p",
            text: "**Image Optimization**",
          },
          {
            type: "list",
            items: [
              "**SVG rejection bypass in Image Optimization** ([GHSA-7qx7-33qx-rqx2](https://github.com/vercel/next.js/security/advisories/GHSA-7qx7-33qx-rqx2), medium). An attacker-controlled image from a permitted source can be misclassified as AVIF and bypass `images.dangerouslyAllowSVG: false`, after which the optimisation backend can decode the bytes as SVG. The image-source allowlist still applies and a native image backend capable of decoding SVG is required. The release post describes the impact as increased exposure to SVG parser resource exhaustion or decoder bugs, not a demonstrated XSS or RCE.",
            ],
          },
        ],
      },
      {
        heading: "Are you affected? A five-minute audit",
        blocks: [
          {
            type: "p",
            text: "Start with the version you actually run, not the one in `package.json`; monorepos routinely pin a second copy.",
          },
          {
            type: "code",
            language: "bash",
            code: "npm ls next\n# or, for the version the running app resolves to\nnode -p \"require('next/package.json').version\"",
          },
          {
            type: "p",
            text: "Below 16.4.5 on the 16 line or 15.5.29 on the 15 line is unpatched. Then find out which advisories can reach you. Four greps cover the seven:",
          },
          {
            type: "code",
            language: "bash",
            code: "# 1. Cache Components users: do you mix use cache and unstable_cache?\ngrep -rnE 'use cache|unstable_cache' app src lib 2>/dev/null\ngrep -rn 'cacheComponents' next.config.* 2>/dev/null\n\n# 2. Edge routes that set cookies via NextResponse\ngrep -rnE \"runtime *= *'edge'\" app pages src 2>/dev/null\ngrep -rn 'cookies.set' app pages src 2>/dev/null\n\n# 3. Image Optimization: is SVG explicitly off, and how wide is the allowlist?\ngrep -rnE 'dangerouslyAllowSVG|remotePatterns|domains' next.config.* 2>/dev/null\n\n# 4. Route handlers that return a fetched Response as-is\ngrep -rnE 'return (await )?fetch\\(' app pages src 2>/dev/null",
          },
          {
            type: "list",
            items: [
              "Both `use cache` and `unstable_cache` in a Cache Components app, where the cached function reads a tenant, site or locale root parameter: the high-severity advisory applies. Nested `use cache` calls and binary cache arguments pull in the second and third.",
              "Edge routes that call `NextResponse.cookies.set()`: the cookie header advisory applies. `cookies().set()` and Node.js routes do not.",
              "A broad `remotePatterns` list: the SVG bypass is reachable from any allowed host an attacker can upload to.",
              "A handler that does `return fetch(upstream)` with a user-influenced URL, deployed with `next start` behind an HTTP/1.1 proxy: the response framing advisory is yours.",
            ],
          },
        ],
      },
      {
        heading: "How to upgrade",
        blocks: [
          {
            type: "p",
            text: "The release post gives two commands, reproduced here exactly as published:",
          },
          {
            type: "code",
            language: "bash",
            code: "npm install next@15.5.29  # for 15.5\nnpm install next@16.4.5   # for 16.5",
          },
          {
            type: "p",
            text: "The second comment says `16.5`; it refers to the 16.x line, where 16.4.5 is the current patched version. For other package managers:",
          },
          {
            type: "code",
            language: "bash",
            code: "# Next.js 16 (Active LTS)\npnpm add next@16.4.5\nyarn add next@16.4.5\nbun add next@16.4.5\n\n# Next.js 15 (Maintenance LTS)\npnpm add next@15.5.29\nyarn add next@15.5.29\nbun add next@15.5.29",
          },
          {
            type: "p",
            text: "Both are patch releases, so no code changes are expected. After installing, run `npm ls next` again and check the lockfile diff moves exactly one `next` entry; if a second copy remains at an old version, something else (a UI kit, an auth adapter, a workspace package) is pinning it and needs its own bump. This patch does not change the React requirement, so a parallel [React 19.3](/blog/react-19-3-whats-new-viewtransition-fragment-refs-browser-trusted-types) upgrade can stay on its own branch.",
          },
          {
            type: "p",
            text: "Teams on 14.x or earlier are not on a supported line and did not get a patch; the practical path is to 15.5 first, then onwards. While you are reviewing runtimes anyway, the [Node.js 26 LTS post](/blog/nodejs-26-lts-october-2026-which-node-version-to-use-new-release-schedule) covers which Node version to deploy on this quarter.",
          },
        ],
      },
      {
        heading: "If you cannot upgrade today",
        blocks: [
          {
            type: "p",
            text: "The release post lists no official workarounds, and nothing below is one. These are code and configuration choices that follow from the advisory descriptions and reduce exposure until the patch is deployed:",
          },
          {
            type: "list",
            items: [
              "Stop calling the same public `use cache` function both directly and from inside `unstable_cache`. Pick one caching layer per function.",
              "Do not key `use cache` functions on binary arguments to tell users apart; pass a string identifier.",
              "Do not return a fetched `Response` unchanged from a route handler; read the body and build a fresh `Response` so the framing headers are yours.",
              "Do not set session cookies from Edge routes via `NextResponse.cookies.set()`; move the route to Node.js or use `cookies().set()`.",
              "Keep `images.dangerouslyAllowSVG` false and shrink `remotePatterns` to hosts whose uploads you control. The allowlist still applies where the SVG check is bypassed.",
            ],
          },
        ],
      },
      {
        heading: "Vercel-hosted vs self-hosted",
        blocks: [
          {
            type: "p",
            text: "Two of the seven are explicitly scoped to self-hosted deployments: shell cache poisoning requires `next start`, and the response framing issue requires a specific HTTP/1.1 reverse proxy behaviour. The SVG bypass depends on which native image backend decodes the bytes. The three `use cache` advisories and the Edge cookie one depend on your code, not your host, so a Vercel deployment is affected if the pattern is present. The release post does not say any hosting provider is automatically protected; treat the upgrade as mandatory everywhere and use the hosting distinction only to order the rollout, self-hosters with Cache Components first.",
          },
        ],
      },
      {
        heading: "Reporting, and the one-line summary",
        blocks: [
          {
            type: "p",
            text: "Vercel runs an Open Source Bug Bounty on HackerOne at [hackerone.com/vercel](https://hackerone.com/vercel) and takes questions about this release at security@vercel.com. The one-line summary: `npm install next@16.4.5` or `npm install next@15.5.29`, redeploy, then read the three `use cache` advisories if Cache Components is on. For those users the right day to do it is today.",
          },
        ],
      },
    ],
  },
  {
    slug: "typescript-7-1-beta-whats-new-source-phase-imports-target-es2026-content-mappers-preview-api",
    title: "TypeScript 7.1 Beta: What's New (Source Phase Imports, --target es2026, Content Mappers, the Preview API) and How to Try It",
    description:
      "TypeScript 7.1 beta: source phase imports, --target es2026, import attributes in ambient modules, content mappers and the preview API, plus how to install it.",
    datePublished: "2026-11-06",
    readingMinutes: 9,
    content: [
      {
        blocks: [
          {
            type: "p",
            text: "TypeScript 7.0, released in August 2026, was the first stable release built on the TypeScript 7 native compiler, the Go port many people first met as `tsgo` in the `@typescript/native-preview` package announced in March 2025, which passed 8.5 million weekly downloads before 7.0 shipped. Microsoft's own numbers for 7.0 were an 11.9× faster full build of VS Code (125.7 s down to 10.6 s), about 18% less memory, and typically 8× to 12× on full builds elsewhere. It also turned the 6.0 deprecations into hard errors and made `strict` and `esnext` the defaults.",
          },
          {
            type: "p",
            text: "What 7.0 did not ship was a stable programmatic API. That is why typescript-eslint, the Vue, Svelte, Astro, MDX and Angular tooling, and the webpack loaders were still waiting on the old compiler. The [TypeScript 7.1 beta](https://devblogs.microsoft.com/typescript/announcing-typescript-7-1-beta), announced by Daniel Rosenwasser on 20 October 2026, is the release that starts closing that gap, alongside a handful of language and lib additions. This is a practical walkthrough: install it, try each feature, and decide whether to adopt it now.",
          },
        ],
      },
      {
        heading: "Install the beta next to your current TypeScript",
        blocks: [
          {
            type: "p",
            text: "The beta is published under the `beta` tag of the regular `typescript` package. Nightlies are back on that package too, under `next`.",
          },
          {
            type: "code",
            language: "bash",
            code: "npm install -D typescript@beta\nnpx tsc -v",
          },
          {
            type: "p",
            text: "If a tool in your chain still needs the 6.0 API, keep `@typescript/typescript6` installed alongside. It provides a `tsc6` binary and the 6.0 API side by side with 7.x, so a project can type-check with the native compiler while a loader or lint rule keeps talking to the old one. The recommended migration path has not changed: adopt 6.0 first, fix its deprecation warnings, then move to 7.x.",
          },
        ],
      },
      {
        heading: "Source phase imports",
        blocks: [
          {
            type: "p",
            text: "Source phase imports let you import a module's *source* rather than its evaluated namespace, with `import source mod from \"./x.wasm\"`. Only the default import form exists. The result is typed as `AbstractModuleSource`, a new global in `lib.esnext.d.ts`; for WebAssembly it is a `WebAssembly.Module` you can hand straight to `WebAssembly.instantiate`.",
          },
          {
            type: "code",
            language: "ts",
            code: "import source mathModule from \"./math.wasm\";\n\nconst { instance } = await WebAssembly.instantiate(mathModule, {\n  env: { log: (n: number) => console.log(n) },\n});\n\nconst add = instance.exports.add as (a: number, b: number) => number;\nconsole.log(add(2, 3));\n\n// Dynamic form\nconst again = await import.source(\"./math.wasm\");",
          },
          {
            type: "p",
            text: "Requirements: `--module esnext`, `nodenext` or `preserve`, and `esnext` in `--lib` or as the `--target`. Identity is preserved, so importing the same source twice gives the same object. The work landed in PR #63915 by Oleksandr Tarasiuk. Wasm source imports already work in recent Node.js versions; JS source imports are typed but cannot do much yet, because the runtime side of that proposal is still catching up. If lazy loading rather than source access is what you want, [`import defer`](/blog/import-defer-lazy-module-evaluation) is the other new import form, and the two solve different problems.",
          },
        ],
      },
      {
        heading: "--target es2026: what you can finally type without lib hacks",
        blocks: [
          {
            type: "p",
            text: "`--target es2026` and `--lib es2026` are stable in 7.1. The lib picks up `Math.sumPrecise`, `Iterator.concat`, `JSON.rawJSON`, `Error.isError`, `Array.fromAsync`, `Map` and `WeakMap` `getOrInsert` / `getOrInsertComputed`, and the `Uint8Array` base64 and hex methods. If you have been carrying a local `.d.ts` to declare any of these, delete it after upgrading.",
          },
          {
            type: "code",
            language: "ts",
            code: "const counts = new Map<string, number>();\nfor (const word of [\"a\", \"b\", \"a\"]) {\n  counts.set(word, counts.getOrInsert(word, 0) + 1);\n}\n\nconst rows = await Array.fromAsync(readLinesAsync(\"data.txt\"));",
          },
          {
            type: "p",
            text: "The methods themselves are covered in the [Array.fromAsync guide](/blog/array-fromasync-complete-guide) and the [ES2026 Error.isError, Map.getOrInsert and Uint8Array base64 post](/blog/es2026-error-iserror-map-getorinsert-uint8array-base64). Beyond ES2026, `--lib esnext` adds types for proposals still in flight: `Promise.allKeyed`, `Promise.allSettledKeyed`, `Iterator.zip`, `Iterator.zipKeyed`, and `Iterator.prototype.chunks`, `.join` and `.includes`. The target only affects types and downlevelling; the runtime still has to support the method.",
          },
        ],
      },
      {
        heading: "Import attributes in ambient module declarations",
        blocks: [
          {
            type: "p",
            text: "Wildcard ambient declarations can now carry an import attribute, so you can describe what `import sheet from \"./x.css\" with { type: \"css\" }` resolves to. The built-in libs do not ship these declarations; you write them yourself:",
          },
          {
            type: "code",
            language: "ts",
            code: "declare module \"*.css\" with { type: \"css\" } {\n  const sheet: CSSStyleSheet;\n  export default sheet;\n}\n\ndeclare module \"*.txt\" with { type: \"text\" } {\n  const text: string;\n  export default text;\n}\n\ndeclare module \"*.bin\" with { type: \"bytes\" } {\n  const data: Uint8Array;\n  export default data;\n}",
          },
          {
            type: "p",
            text: "Importing one of those specifiers without the required attribute is now an error, which catches the case where a bundler would otherwise hand you a string when you expected a stylesheet. The attributes are not checked against anything on disk; they only select the declaration. This is PR #63931.",
          },
        ],
      },
      {
        heading: "The preview API (typescript/sync)",
        blocks: [
          {
            type: "p",
            text: "The headline for tool authors. 7.1 adds preview entry points: `typescript/sync` (a synchronous client exposing options, the type checker and programs), `typescript/async`, `typescript/fs` (request-scoped full and layered filesystems), `typescript/ast` (node types, `SyntaxKind`, `ScriptTarget`), `typescript/ast/is` (type guards) and `typescript/ast/factory` (the `create*` and `update*` functions). A minimal check-and-emit looks like this:",
          },
          {
            type: "code",
            language: "ts",
            code: "import { API } from \"typescript/sync\";\n\nusing api = new API();\nconst parsed = api.parseCommandLine([\"--strict\", \"src/index.ts\"]);\nusing program = api.createProgram(parsed);\n\nfor (const diagnostic of program.getSemanticDiagnostics()) {\n  console.log(diagnostic.messageText);\n}\n\nprogram.emit();\n// or: const output = program.emitToString();",
          },
          {
            type: "p",
            text: "The announcement's own example follows the same shape (`import { API } from \"typescript/sync\"`, `using api = new API()`, `api.parseCommandLine`, `api.createProgram`, then `program.emit()`), and it collects diagnostics from four program methods: `getGlobalDiagnostics()`, `getProgramDiagnostics()`, `getSyntacticDiagnostics()` and `getSemanticDiagnostics()`, formatted with `formatDiagnosticsWithColorAndContext`. The sketch above only reads the semantic ones; add the other three for a full `tsc`-style report. Both `API` and `Program` are `Disposable`, so `using` works, and `api.close()` / `program.dispose()` are the explicit forms. Incremental use goes through snapshots: `api.createSnapshot`, then `snapshot.update()` with `fileNotifications` and `ensurePrograms`. For in-memory testing there are `createFileSystem`, `createFileSystemWithLib`, `createFileSystemLayer` and `removedPaths`.",
          },
          {
            type: "p",
            text: "The honest caveats: it is a preview, it does not read `tsconfig.json` and has no `--project` equivalent yet, so you pass options and root files yourself, and there is no built-in watching. It is enough to prototype a lint rule or a loader against, not enough to replace the 6.0 API in production tooling this month.",
          },
        ],
      },
      {
        heading: "Content mappers",
        blocks: [
          {
            type: "p",
            text: "Content mappers are how non-TS files (a `.vue` single-file component, an `.mdx` page, a CSS module) get type-checked by the native compiler without the compiler knowing each format. A mapper is an executable registered in `tsconfig.json` that turns a file's content into TypeScript the checker can read:",
          },
          {
            type: "code",
            language: "json",
            code: "{\n  \"compilerOptions\": { \"strict\": true },\n  \"contentMappers\": [\n    {\n      \"package\": \"@vue/content-mapper\",\n      \"extensions\": [\".vue\"],\n      \"options\": { \"target\": 3.5 }\n    }\n  ]\n}",
          },
          {
            type: "p",
            text: "Mappers run for every matching file in the program. Because they are executables, the CLI requires an explicit `tsc --runExternalCode`, and VS Code requires workspace trust plus a per-mapper permission behind the `js/ts.contentMappers.enabled` setting. Prototypes exist for Astro, CSS Modules, Ember, MDX, Svelte and Vue, plus a sample HTML mapper. Note that `@vue/content-mapper` in the example above is the package name used in the announcement and is not on npm yet; check the current listing before copying it into a real config.",
          },
        ],
      },
      {
        heading: "Performance: 7.0 vs 7.1 beta",
        blocks: [
          {
            type: "p",
            text: "The announcement's `--noEmit` numbers with 4 checker threads, 7.0 against the 7.1 beta:",
          },
          {
            type: "list",
            items: [
              "**bluesky:** 4.48 s → 3.89 s (1.2×), memory −15.8%.",
              "**mui-docs:** 22.2 s → 11.9 s (1.9×), memory −49.6%.",
              "**sentry:** 19.6 s → 15.1 s (1.3×).",
              "**t3code-server:** 26.5 s → 19.1 s (1.4×).",
              "**vscode:** 21.6 s → 17.7 s (1.2×).",
            ],
          },
          {
            type: "p",
            text: "The parallelism flags from 7.0 still apply: `--checkers` and `--builders` set the thread counts, and `--singleThreaded` turns it all off for debugging or constrained CI runners. If you are also moving to running TypeScript directly in Node, the [type-stripping guide](/blog/run-typescript-in-nodejs-natively-type-stripping-guide) covers where `tsc` still belongs in that setup.",
          },
        ],
      },
      {
        heading: "Breaking change: distributive conditional types",
        blocks: [
          {
            type: "p",
            text: "One behaviour change can turn code that compiled on 7.0 into an error. Inside a distributed branch of a conditional type, the type parameter is now treated as a narrower, separate type (issue #63708, fixed in PR #64237). Recursive helpers written like this are the usual casualty:",
          },
          {
            type: "code",
            language: "ts",
            code: "// May now error: inside the branch, A is a narrower type and the\n// A extends B constraint no longer holds the way it did before.\ntype Show<A extends B, B> = A extends B ? never : Show<A, B>;",
          },
          {
            type: "p",
            text: "The fixes the team suggests are to drop constraints that were not doing real work, or to add a conditional check inside the branch before recursing. Separately, changes to how the DOM lib is generated may shift some type checks (#63702). No deprecations or removals are listed for 7.1.",
          },
        ],
      },
      {
        heading: "Should you upgrade now? (When not to)",
        blocks: [
          {
            type: "p",
            text: "Try it locally today; be careful about CI. Specific reasons to wait:",
          },
          {
            type: "list",
            items: [
              "**Your build depends on the compiler API.** webpack loaders, typescript-eslint type-aware rules and framework language tooling are still waiting on API stabilisation. The preview API exists for them to build against, not for you to assume they have.",
              "**You pin versions in CI.** A beta moves; the RC and final may change behaviour again, and a lockfile pinned to a beta is a bug report waiting to happen.",
              "**You hit the conditional-type change.** Type-level libraries with heavy distributive recursion should run the beta in a branch and read the errors before committing to it.",
              "**You need the old API anyway.** Keep `@typescript/typescript6` installed for tooling that requires it; that is what it is for.",
            ],
          },
          {
            type: "p",
            text: "If none of those apply, a straightforward app on 7.0 gains lib types, faster checks and the source phase syntax for very little risk.",
          },
        ],
      },
      {
        heading: "What's next",
        blocks: [
          {
            type: "p",
            text: "The release candidate is expected about a month after the beta, with the final release shortly after. The API will stay preview-labelled until the team says otherwise, so treat `typescript/sync` and its siblings as something to prototype against and report issues on, and keep the 6.0 compatibility package around until your tooling says it no longer needs it.",
          },
        ],
      },
    ],
  },
  {
    slug: "promise-try-is-not-a-function-fix",
    title: "Promise.try is not a function: The Fix, a 4-Line Polyfill, and Which Node and Browser Versions Have It",
    description:
      "TypeError: Promise.try is not a function means the runtime predates ES2025. Exact Node, Chrome, Safari and Firefox versions, a 4-line polyfill, TS lib.",
    datePublished: "2026-11-07",
    readingMinutes: 7,
    content: [
      {
        blocks: [
          {
            type: "p",
            text: "The one-line cause: `Promise.try` is an ES2025 addition that shipped in Chrome 128, Safari 18.2, Firefox 134 and Node.js 23. Any runtime older than that has no such method on the `Promise` constructor, so the call throws `TypeError: Promise.try is not a function`. Your code is fine; it is running somewhere it cannot run.",
          },
          {
            type: "p",
            text: "The usual way this surfaces is indirect. A dependency updates and starts using `Promise.try`, your CI image is still Node 22, or a tester's iPhone is on iOS 18.1, and the stack trace points into `node_modules`. This post gives you the environment table to work out which case you are in, the polyfill if you cannot upgrade, the TypeScript setting, and the honest answer to whether you should be using it at all. It follows the same pattern as the [Promise.withResolvers fix](/blog/promise-withresolvers-is-not-a-function-fix), and the two often fail together on the same old runtime.",
          },
        ],
      },
      {
        heading: "What Promise.try does",
        blocks: [
          {
            type: "p",
            text: "`Promise.try(fn)` calls `fn` **synchronously** and wraps whatever happens in a promise. If `fn` returns a plain value, the returned promise is already fulfilled. If `fn` throws, the returned promise is already rejected. If `fn` returns a promise, the result adopts it. Extra arguments after the function are passed through, so `Promise.try(fn, a, b)` is `Promise.try(() => fn(a, b))` without the closure; that argument form came in with the standardised version and is not in Bluebird's old `Promise.try`, which calls the function with no arguments.",
          },
          {
            type: "code",
            language: "js",
            code: "function maybeAsync(x) {\n  if (x < 0) throw new RangeError('negative');\n  return x > 10 ? fetch('/api/' + x) : x * 2;\n}\n\nPromise.try(maybeAsync, 4).then(console.log);      // 8\nPromise.try(maybeAsync, -1).catch(console.error);  // RangeError, as a rejection\nPromise.try(maybeAsync, 42).then((r) => r.json()); // adopts the fetch promise",
          },
          {
            type: "p",
            text: "The point is uniform error handling for a function that may or may not be async: thrown errors and rejections both end up in the same `.catch`. The TC39 proposal (stage 4, spec drafted by Jordan Harband) defines it to match `new Promise((resolve) => resolve(fn()))`, which is the idiom people wrote by hand for a decade.",
          },
        ],
      },
      {
        heading: "Decision table: which environments have it",
        blocks: [
          {
            type: "p",
            text: "First supporting versions, from the web-features explorer (which draws on the same browser-compat data as MDN) plus the Node.js release archive. The Node line is the one that catches most people.",
          },
          {
            type: "list",
            items: [
              "**Chrome and Edge 128** (August 2024) and later: yes. Chrome 128 is V8 12.8.",
              "**Safari and iOS Safari 18.2** (December 2024) and later: yes. Safari 18.0 and 18.1 do not have it, so an iPhone that has not taken the 18.2 update throws.",
              "**Firefox 134** (January 2025) and later: yes. Firefox was the last engine, which is why Baseline Newly available dates from 7 January 2025.",
              "**Node.js 23** (V8 12.9, October 2024) and later: yes. **Node 24 LTS** ships V8 13.6, so every current LTS line has it.",
              "**Node.js 22 LTS** (V8 12.4) and **Node 20** (V8 11.3): no. On Node 22.23.4, `typeof Promise.try` is `undefined`.",
              "**Deno, Bun, Cloudflare Workers, React Native:** feature-test with the one-liner below rather than trusting a table; engine versions move independently of the brand name.",
            ],
          },
          {
            type: "p",
            text: "Two things follow from the table. If the failing environment is one you control (your own Node server, your own CI), the fix is to upgrade, and the [which Node version to use after Node 26](/blog/nodejs-26-lts-october-2026-which-node-version-to-use-new-release-schedule) post covers that choice. If it is one you do not control (visitors' browsers, a customer running your CLI on Node 22), you polyfill. Note also that Baseline *Newly* available is not Baseline *Widely* available; the web-features explorer projects the widely-available date as July 2027, so a public website should keep a polyfill until then.",
          },
        ],
      },
      {
        heading: "The 4-line polyfill",
        blocks: [
          {
            type: "code",
            language: "js",
            code: "if (typeof Promise.try !== 'function') {\n  Promise.try = function (fn, ...args) {\n    return new Promise((resolve) => resolve(fn.apply(undefined, args)));\n  };\n}",
          },
          {
            type: "p",
            text: "Why `new Promise((resolve) => resolve(fn()))` captures a synchronous throw: the `Promise` constructor runs the executor immediately, inside its own try/catch, and any exception thrown by the executor rejects the new promise. So `fn()` throwing never escapes as an exception; it becomes a rejection. And because `resolve` adopts thenables, `fn()` returning a promise makes the outer promise follow it. That is exactly the behaviour the proposal specifies, which is why the polyfill is this short. The one gap versus the real thing is subclass bookkeeping (`this` as a Promise subclass), which almost nobody needs.",
          },
          {
            type: "p",
            text: "Put it where it runs before anything that uses `Promise.try`: the first line of your entry file, a `--import` preload in Node, or a tiny script tag ahead of the bundle. If you would rather not maintain it, two verified packages do the same job:",
          },
          {
            type: "code",
            language: "js",
            code: "// core-js (pattern: core-js(-pure)/es|stable|actual|full/promise/try)\nimport 'core-js/actual/promise/try';\n\n// es-shims package by the proposal author\nimport promiseTry from 'promise.try';\npromiseTry.shim(); // no-op if a compliant native Promise.try exists",
          },
          {
            type: "p",
            text: "If Babel already injects core-js for you with `useBuiltIns: 'usage'`, pin a recent minor (`corejs: '3.50'` is the style the core-js README recommends) and it will add this module on its own when it sees the call.",
          },
        ],
      },
      {
        heading: "Detect it at runtime",
        blocks: [
          {
            type: "p",
            text: "For a quick check on a machine or in a browser console, and for a feature-test in code that wants to degrade rather than polyfill:",
          },
          {
            type: "code",
            language: "js",
            code: "// shell\n// node -p \"typeof Promise.try\"\n\n// in code\nconst hasPromiseTry = typeof Promise.try === 'function';\n\nconst attempt = hasPromiseTry\n  ? (fn, ...args) => Promise.try(fn, ...args)\n  : (fn, ...args) => new Promise((resolve) => resolve(fn(...args)));",
          },
        ],
      },
      {
        heading: "TypeScript: Property 'try' does not exist on type 'PromiseConstructor'",
        blocks: [
          {
            type: "p",
            text: "The compile-time twin of the runtime error. Which `lib` entry you need depends on the compiler version, and I checked both packages rather than guessing. TypeScript 5.9 declares `Promise.try` only in `lib.esnext.promise.d.ts`, so you need `esnext` in `lib`. TypeScript 6.0 moved it into a new `lib.es2025.promise.d.ts`, so `es2025` (or `target: \"es2025\"`) is enough from 6.0 on.",
          },
          {
            type: "code",
            language: "ts",
            code: "// tsconfig.json\n{\n  \"compilerOptions\": {\n    // TypeScript 5.x:\n    \"lib\": [\"esnext\", \"dom\"],\n    // TypeScript 6.0 and later:\n    // \"lib\": [\"es2025\", \"dom\"],\n    \"target\": \"es2022\"\n  }\n}",
          },
          {
            type: "p",
            text: "The declaration is `try<T, U extends unknown[]>(callbackFn: (...args: U) => T | PromiseLike<T>, ...args: U): Promise<Awaited<T>>`, which is why the argument-passing form is fully typed. Changing `lib` only changes the types; it does not make an old runtime grow the method. If you ship to Node 22 you still need the polyfill from above.",
          },
        ],
      },
      {
        heading: "Promise.try vs Promise.resolve().then(fn) vs an async IIFE",
        blocks: [
          {
            type: "p",
            text: "These three get suggested as equivalents and they are not. `Promise.resolve().then(fn)` also turns throws into rejections, but it runs `fn` on a later microtask, which the proposal README calls out as needlessly asynchronous. If `fn` takes a lock, starts a request, or logs, that now happens after the current synchronous code finishes. `(async () => fn())()` runs `fn` synchronously up to its first `await` and converts throws into rejections, so it is the closest pre-ES2025 equivalent and works on anything since ES2017, but it allocates a wrapper and does not pass arguments. Order of output:",
          },
          {
            type: "code",
            language: "js",
            code: "console.log('a');\nPromise.resolve().then(() => console.log('then'));\nPromise.try(() => console.log('try'));\n(async () => console.log('async'))();\nconsole.log('b');\n\n// a\n// try\n// async\n// b\n// then",
          },
          {
            type: "p",
            text: "So the swap-in replacement when you cannot use `Promise.try` is the async IIFE or the `new Promise` idiom, not `.then`. The [Promise.withResolvers practical guide](/blog/promise-withresolvers-practical-guide) walks through the other new promise helper that pairs well with this one.",
          },
        ],
      },
      {
        heading: "Should you even use it? (When not to bother)",
        blocks: [
          {
            type: "list",
            items: [
              "**You control the runtime.** Upgrade. Node 24 LTS and every current browser have it; a polyfill for your own server is maintenance you do not need.",
              "**You are inside an `async` function already.** Use `try/catch/finally`; the web.dev Baseline write-up says the same. `Promise.try` is for the boundary where you are handed a function you did not write.",
              "**You publish a library.** Either write the `new Promise` idiom yourself or document the requirement; do not make every consumer install a polyfill for one call. That is the same courtesy argument as for `Object.groupBy` and `Array.prototype.toSorted`.",
              "**You serve the public web.** Use it, but keep the polyfill until mid-2027 when it crosses into Baseline Widely available. Safari 18.0 and 18.1 are still out there.",
            ],
          },
          {
            type: "p",
            text: "Where it does earn its place: plugin systems, middleware chains, task queues, anywhere a caller-supplied function may be sync or async and you want one error path. The rest of the ES2025 and ES2026 promise and iterator additions, including `Array.fromAsync` and `RegExp.escape`, are in the [ES2026 Array.fromAsync, Promise.try and RegExp.escape post](/blog/es2026-array-fromasync-promise-try-regexp-escape).",
          },
        ],
      },
    ],
  },
  {
    slug: "nodejs-november-2026-security-releases-november-11-what-we-know-26-24-22-how-to-prepare",
    title: "Node.js November 2026 Security Releases Land Wednesday, November 11: What We Know About 26.x, 24.x and 22.x, and How to Prepare",
    description:
      "Node.js security releases for 26.x, 24.x and 22.x land on or after 11 November 2026, highest severity HIGH. What is known, what October fixed, how to prepare.",
    datePublished: "2026-11-09",
    readingMinutes: 7,
    content: [
      {
        blocks: [
          {
            type: "p",
            text: "On 3 November the Node.js project published its pre-announcement for the [November 2026 security releases](https://nodejs.org/en/blog/vulnerability/november-2026-security-releases): new versions of the **26.x, 24.x and 22.x** release lines will ship on or shortly after **Wednesday, 11 November 2026**, and the highest severity issue fixed is rated **HIGH** in each of the three lines. No CVE identifiers, no time of day, no component names; that is all the page says, and that is normal.",
          },
          {
            type: "p",
            text: "If you run Node in production or CI, Monday and Tuesday are for getting ready, so that Wednesday is not spent finding out which Node version the Dockerfile actually pulls. Here is what is known, what October fixed, a preparation checklist with runnable snippets, and how to read the advisory when it lands.",
          },
        ],
      },
      {
        heading: "What the pre-announcement does and does not tell you",
        blocks: [
          {
            type: "p",
            text: "Node.js security releases follow a fixed pattern. About a week ahead the project posts a pre-announcement naming the date, the lines that will receive a fix, and the highest severity per line; nothing else is disclosed until the binaries are out. On release day the same page is updated with the full list: each CVE, its severity, the affected lines, and any bundled dependency updates.",
          },
          {
            type: "list",
            items: [
              "**Known now:** the date (on or shortly after 11 November), the lines (26.x, 24.x, 22.x), and that each line gets at least one HIGH fix.",
              "**Not known until release day:** how many CVEs, which subsystems (TLS, HTTP, zlib, DNS, the permission model), whether OpenSSL or undici is bumped, and the exact version numbers.",
              "**Not promised:** a time of day; on or shortly after also means it can slip a day.",
              "**Always true:** End-of-Life versions are always affected when a security release occurs.",
            ],
          },
          {
            type: "p",
            text: "To have release-day details pushed to you, join the **nodejs-sec** Google Group: announcement-only, one message per pre-announcement and one per release.",
          },
        ],
      },
      {
        heading: "Which release lines get a fix: 26.x, 24.x, 22.x. And what if you are on 20 or 18?",
        blocks: [
          {
            type: "p",
            text: "The three lines named are the three currently supported. nodejs.org lists **v26.13.0** as the latest LTS and v27.0.0-alpha as the latest alpha; 26 became LTS in October under the reworked schedule, which the [Node 26 LTS and which version to use](/blog/nodejs-26-lts-october-2026-which-node-version-to-use-new-release-schedule) post walks through. Node 20 (Iron) and Node 18 (Hydrogen) are both marked EOL on the [previous releases page](https://nodejs.org/en/about/previous-releases), so they receive no patch on Wednesday even though the bugs almost certainly exist in them too.",
          },
          {
            type: "p",
            text: "If you are still on 20 or 18, Wednesday is a hard deadline: pick a target using the LTS post above, run the test suite on it this week, and ship the upgrade alongside the patch.",
          },
        ],
      },
      {
        heading: "What the October 21 release fixed: a preview of the kind of bugs to expect",
        blocks: [
          {
            type: "p",
            text: "The previous round, the [October 2026 security releases](https://nodejs.org/en/blog/vulnerability/october-2026-security-releases) of 21 October, produced v22.23.4, v24.22.1 and v26.12.1 and fixed ten CVEs: 4 High, 3 Medium, 3 Low. It also bundled updates for c-ares, the CA certificate store (after the eMudhra intermediate CA compromise), OpenSSL on 24.x and 22.x, SQLite on 22.x, and undici. The High items show what a HIGH rating means in Node:",
          },
          {
            type: "list",
            items: [
              "**CVE-2026-111497:** the Brotli decoder in `node:zlib` could write past an internal buffer on malformed input, which the advisory says can lead to a crash, memory disclosure or remote code execution. Any service decompressing untrusted Brotli data was exposed.",
              "**CVE-2026-105483** and **CVE-2026-106069:** two TLS certificate hostname bypasses, one when the IP is written in fullwidth digits (26.x and 24.x; a regression from the CVE-2026-48618 fix) and one when the host string loosely resolves to an IP, such as an IPv4 literal with leading zeros.",
              "**CVE-2026-105482:** `dns.resolve` truncated names containing a NUL character, an incomplete fix of CVE-2026-48930.",
            ],
          },
          {
            type: "p",
            text: "Among the Medium items, `crypto.randomUUID()` and `randomInt()` entropy caches were frozen into startup snapshots and single-executable applications, so every process repeated the same values (CVE-2026-106074). If you hit `crypto.randomUUID is not a function` while auditing your `crypto` usage, that is an older, unrelated problem covered in the [randomUUID fix](/blog/crypto-randomuuid-is-not-a-function-fix). Two of the four High fixes were follow-ups to earlier fixes: patching once is not the same as being done.",
          },
        ],
      },
      {
        heading: "How to prepare before Wednesday",
        blocks: [
          {
            type: "p",
            text: "The goal is that on release day the only decision left is whether to deploy, not where Node is installed. Work through these in order.",
          },
          {
            type: "p",
            text: "**1. Know exactly what you run, everywhere.** `node -v` on each server, in each container image, and on each CI runner. Version managers list what is installed:",
          },
          {
            type: "code",
            language: "sh",
            code: "node -v\nnvm ls          # nvm\nfnm list        # fnm\nvolta list node # volta\n\n# inside a running container\ndocker exec my-api node -v",
          },
          {
            type: "p",
            text: "**2. Check what pins your version.** `engines` in `package.json`, `.nvmrc` and `.node-version` drift apart. A range like `>=22` in `engines` is fine; an exact `22.23.4` in `.nvmrc` keeps CI on the vulnerable build until someone edits it. Decide now who bumps them on Wednesday.",
          },
          {
            type: "code",
            language: "sh",
            code: "node -p \"require('./package.json').engines\"\ncat .nvmrc .node-version 2>/dev/null",
          },
          {
            type: "p",
            text: "**3. Look at the Dockerfile base image.** `FROM node:26-alpine` is a floating tag: the next build that pulls fresh gets the patched image once Docker Hub publishes it. A digest pin such as `node:26-alpine@sha256:...` does not move until you update it. Either way, rebuild with `docker build --pull` so a cached base layer does not keep the old binary alive.",
          },
          {
            type: "p",
            text: "**4. Remember that `npm audit` does not cover the runtime.** It scans packages, not the Node binary or the OpenSSL inside it. The reliable check is comparing the running version with the latest release of its line, which this script does using the official release index:",
          },
          {
            type: "code",
            language: "js",
            code: "// check-node.mjs: exit 1 if this process is behind the latest release of its major\nconst res = await fetch('https://nodejs.org/dist/index.json');\nconst releases = await res.json(); // newest first, one entry per release\n\nconst current = process.version;        // e.g. v26.12.1\nconst major = current.split('.')[0];    // e.g. v26\nconst latest = releases.find((r) => r.version.startsWith(major + '.'));\n\nif (!latest) {\n  console.log('No releases found for ' + major);\n  process.exit(2);\n}\nif (latest.version === current) {\n  console.log('Up to date: ' + current + (latest.lts ? ' (LTS ' + latest.lts + ')' : ''));\n} else {\n  console.log('Running ' + current + ', latest ' + major + ' is ' + latest.version + ' released ' + latest.date);\n  process.exit(1);\n}",
          },
          {
            type: "p",
            text: "Run it with `node check-node.mjs` (top-level `await` needs `.mjs` or `\"type\": \"module\"`). In a daily CI job, Wednesday's release will fail the job on its own.",
          },
          {
            type: "p",
            text: "**5. Test on every line you ship.** Run the suite on 22, 24 and 26 now, so a Wednesday failure is clearly the patch and not a version you never tried. In GitHub Actions that is a `matrix` with `node: [22, 24, 26]` for `actions/setup-node`; locally:",
          },
          {
            type: "code",
            language: "sh",
            code: "for v in 22 24 26; do\n  nvm install \"$v\" >/dev/null && nvm use \"$v\" >/dev/null && npm test || exit 1\ndone",
          },
          {
            type: "p",
            text: "**6. Schedule it.** Book thirty minutes on Wednesday afternoon and Thursday morning for the bump. If your framework ships its own security releases, as Next.js did in its [November 2026 security release](/blog/nextjs-november-2026-security-release-cve-advisories-upgrade-16-4-5-15-5-29), check whether it also raises its minimum Node version.",
          },
        ],
      },
      {
        heading: "On release day: how to read the advisory",
        blocks: [
          {
            type: "p",
            text: "The pre-announcement page is edited in place into the full advisory. Read it in this order:",
          },
          {
            type: "list",
            items: [
              "**The version numbers.** One per line, like October's v22.23.4 / v24.22.1 / v26.12.1. Those are what `node -v` should print when you are done.",
              "**The CVE table.** Scan for the modules your code touches: `tls`/`https` to arbitrary hosts, `http` servers, `zlib`, `dns`, `fs` under the permission model, `crypto`.",
              "**Dependency updates.** OpenSSL, undici, c-ares, SQLite and the CA store are listed separately. An OpenSSL bump can matter even if no Node CVE touches your code.",
              "**The affected-lines column.** A fix listed for 26.x only, like two of October's Low items, needs no action on a 22.x fleet.",
            ],
          },
        ],
      },
      {
        heading: "Do you have to patch the same day?",
        blocks: [
          {
            type: "p",
            text: "Honestly, it depends on exposure. A HIGH in the Brotli decoder matters on the day for a public server that decompresses request bodies or fetches compressed responses from arbitrary origins; far less for a build tool that only inflates archives you produced. A TLS hostname bypass matters when your process opens TLS connections to hosts chosen by user input; a fixed set of internal services is lower risk. Permission-model fixes only matter if you run with `--permission`.",
          },
          {
            type: "p",
            text: "A reasonable default: internet-facing services within a day or two; internal services and CI within the week; laptops at the next `nvm install`. Write the rule down before Wednesday, while nobody is reading an advisory.",
          },
        ],
      },
      {
        heading: "Short FAQ",
        blocks: [
          {
            type: "list",
            items: [
              "**Will Node 20 get a fix?** No. Node 20 and 18 are End-of-Life, and the project states that EOL versions are always affected. Upgrade to 22, 24 or 26.",
              "**Does `npm update` fix this?** No. The vulnerabilities are in the Node binary, not in packages. You need a new Node build from nodejs.org, your version manager, or a rebuilt base image.",
              "**What time will it land?** The project does not say. Watch nodejs-sec or the advisory page from Wednesday morning US time, and allow for it slipping a day.",
            ],
          },
        ],
      },
    ],
  },
  {
    slug: "array-fromasync-is-not-a-function-fix",
    title:
      "Array.fromAsync is not a function: why it happens and how to fix it (Node, browsers, TypeScript)",
    description:
      "TypeError: Array.fromAsync is not a function means your runtime predates Array.fromAsync (Node 22, Chrome 121, Firefox 115, Safari 16.4). How to check, upgrade, polyfill with core-js or a 10-line fallback, and fix the TypeScript lib error.",
    datePublished: "2026-11-10",
    readingMinutes: 7,
    content: [
      {
        blocks: [
          {
            type: "p",
            text: "You wrote `await Array.fromAsync(stream)`, it worked on your laptop, and then CI or a user's browser threw `TypeError: Array.fromAsync is not a function`. The cause is always the same: the JavaScript engine running your code is older than the feature. `Array.fromAsync` is a built-in, not syntax, so no bundler or transpiler setting will make it appear. You either run it on an engine that has it, or you add it yourself.",
          },
          {
            type: "p",
            text: "This post is the short, practical fix, in the same format as the [Promise.withResolvers](/blog/promise-withresolvers-is-not-a-function-fix) and [Object.groupBy](/blog/object-groupby-is-not-a-function-fix) fixes. For the method itself (edge cases, error handling, performance) see the [complete Array.fromAsync guide](/blog/array-fromasync-complete-guide).",
          },
        ],
      },
      {
        heading: "What the error looks like",
        blocks: [
          {
            type: "p",
            text: "The same problem shows up under a few different names depending on where you hit it:",
          },
          {
            type: "list",
            items: [
              "**Node:** `TypeError: Array.fromAsync is not a function`, typically on Node 18 or Node 20. Both lines are End-of-Life now, but they are still common in Docker base images and old CI configs.",
              "**Jest:** the same `TypeError`, with or without `jest-environment-jsdom`. Jest runs on whatever Node is installed on the machine, so a jsdom or Babel setup does not add the method; the Node version does. Check `node -v` on the runner, not just locally.",
              "**Browsers:** `TypeError: Array.fromAsync is not a function` in the console on Safari before 16.4, Chrome and Edge before 121, Firefox before 115. On Safari the message may read `Array.fromAsync is not a function. (In 'Array.fromAsync(...)', 'Array.fromAsync' is undefined)`.",
              "**TypeScript:** `error TS2339: Property 'fromAsync' does not exist on type 'ArrayConstructor'`. This is a compile-time version of the same issue: your `lib` setting does not include the declaration. It is fixed in `tsconfig.json`, not by upgrading Node.",
            ],
          },
        ],
      },
      {
        heading: "Where Array.fromAsync is available",
        blocks: [
          {
            type: "p",
            text: "`Array.fromAsync` was a TC39 proposal for years before it reached Stage 4 at the May 2025 plenary; it is listed among the finished proposals for ECMAScript 2026. Engines shipped it earlier than the standard did. From MDN's compatibility data and caniuse:",
          },
          {
            type: "list",
            items: [
              "**Chrome 121** and **Edge 121** (January 2024), **Opera 107**, **Samsung Internet 25**.",
              "**Firefox 115**.",
              "**Safari 16.4** on macOS and iOS.",
              "**Node.js 22.0.0** (April 2024, V8 12.4). The [Node 22 release announcement](https://nodejs.org/en/blog/announcements/v22-release-announce) lists it explicitly alongside Set methods and iterator helpers. Node 20 and 18 never got it.",
              "**Deno 1.38** and **Bun 1.0**, according to MDN's browser-compat-data.",
            ],
          },
          {
            type: "p",
            text: "So the rule of thumb: any runtime from 2024 onwards has it; anything older does not.",
          },
        ],
      },
      {
        heading: "Step 1: confirm which runtime is throwing",
        blocks: [
          {
            type: "p",
            text: "Before changing anything, find out what is actually executing the code. In Node, print the version and V8 version; in any environment, feature-detect:",
          },
          {
            type: "code",
            language: "bash",
            code: "node -v\n# v20.19.5  -> too old, no Array.fromAsync\n# v22.x / v24.x / v26.x -> has it\n\nnode -p \"process.versions.v8\"\nnode -p \"typeof Array.fromAsync\"\n# 'function' on 22+, 'undefined' on 20 and below",
          },
          {
            type: "p",
            text: "If `node -v` is fine locally but the error happens in CI or production, the mismatch is almost always a `.nvmrc`, an `engines` field, a `FROM node:20` line in a Dockerfile or a `setup-node` step pinned to an old major. Fix the pin, not the code.",
          },
        ],
      },
      {
        heading: "Fix 1: upgrade the runtime (preferred)",
        blocks: [
          {
            type: "p",
            text: "If you control the runtime, upgrade. As of November 2026 the supported Node lines are **22, 24 and 26**, all LTS; Node 26 entered LTS in October, as covered in [which Node version to use after Node 26 LTS](/blog/nodejs-26-lts-october-2026-which-node-version-to-use-new-release-schedule). Node 20 and 18 are End-of-Life and will not get security fixes, so moving off them solves more than this one error. Any of the three supported lines has `Array.fromAsync`.",
          },
          {
            type: "p",
            text: "In practice that is `nvm install 24 && nvm use 24` (or `fnm`/`volta`), updating `.nvmrc` to match, changing `FROM node:20-alpine` to `FROM node:24-alpine` in the Dockerfile, and setting `\"engines\": { \"node\": \">=22\" }` in `package.json` so the next person gets a warning instead of a mystery. For browsers you cannot upgrade for your users, so check your analytics. If Safari 15 or Chrome 120 still make up a share you care about, go to Fix 2.",
          },
        ],
      },
      {
        heading: "Fix 2: polyfill it",
        blocks: [
          {
            type: "p",
            text: "Two maintained options. **core-js** patches the global `Array` so existing code keeps calling `Array.fromAsync`; import the single module once at your entry point, before anything that uses it:",
          },
          {
            type: "code",
            language: "js",
            code: "// entry.js: install the global, then use it anywhere\nimport 'core-js/actual/array/from-async';\n\nconst rows = await Array.fromAsync(asyncRows());",
          },
          {
            type: "p",
            text: "core-js also exposes it as `core-js/stable/array/from-async`, and `core-js-pure/actual/array/from-async` if you want a function import without touching globals. If you use `@babel/preset-env` with `useBuiltIns: 'usage'` and a `targets` list that includes old browsers, Babel injects this import for you; otherwise add it by hand.",
          },
          {
            type: "p",
            text: "The second option is the standalone **array-from-async** package on npm (BSD-3-Clause, maintained by the proposal's author and ljharb). It does not patch `Array`; it exports a function with the same `(items, mapFn, thisArg)` signature, so you call `fromAsync(...)` instead of `Array.fromAsync(...)`. That is the right choice for a library, where modifying globals is bad manners.",
          },
          {
            type: "p",
            text: "One thing that does not work: Babel's `preset-env` or TypeScript's `target` on their own. Those rewrite syntax (`async`/`await`, optional chaining, class fields). `Array.fromAsync` is a method on a global object; transpilers leave it alone and the error survives the build.",
          },
        ],
      },
      {
        heading: "Fix 3: a 10-line fallback with for await",
        blocks: [
          {
            type: "p",
            text: "If you would rather not add a dependency, the core behaviour is small. `for await` already handles both async iterables and sync iterables of promises, which covers almost every real call:",
          },
          {
            type: "code",
            language: "js",
            code: "async function arrayFromAsync(items, mapFn, thisArg) {\n  const out = [];\n  let i = 0;\n  for await (const item of items) {\n    out.push(mapFn ? await mapFn.call(thisArg, item, i) : item);\n    i++;\n  }\n  return out;\n}\n\nif (typeof Array.fromAsync !== 'function') {\n  Array.fromAsync = arrayFromAsync;\n}",
          },
          {
            type: "p",
            text: "This fallback skips the spec's array-like branch (objects with a `length` but no iterator), and it will not pass test262. For a stream, an async generator, or an array of promises it behaves the same as the real thing: values are awaited one at a time, in order. Use it on the old runtime only; the `typeof` guard means engines that have the native version keep it.",
          },
        ],
      },
      {
        heading: "Fix 4: the TypeScript error (TS2339)",
        blocks: [
          {
            type: "p",
            text: "`Property 'fromAsync' does not exist on type 'ArrayConstructor'` means the compiler's lib files do not declare the method. In TypeScript 7.0.2, the current release, `fromAsync` lives in `lib.esnext.array.d.ts`; there is no `es2026` lib yet (the numbered libs stop at `es2025`), so you need `esnext` or the specific `esnext.array` entry:",
          },
          {
            type: "code",
            language: "ts",
            code: "// tsconfig.json\n{\n  \"compilerOptions\": {\n    \"target\": \"es2022\",\n    \"lib\": [\"es2025\", \"esnext.array\", \"dom\"]\n    // or simply: \"lib\": [\"esnext\", \"dom\"]\n  }\n}",
          },
          {
            type: "p",
            text: "Two reminders. Setting `lib` only teaches the type checker that the method exists; it does not make it exist at runtime, so pair it with one of the fixes above if you still target old engines. And the declaration is typed as `Promise<T[]>`, so if you forget `await` you get a promise, not an array, and the next line fails with something like `rows.map is not a function`.",
          },
        ],
      },
      {
        heading: "A quick refresher: what Array.fromAsync does",
        blocks: [
          {
            type: "p",
            text: "`Array.fromAsync(items, mapFn?, thisArg?)` is the async twin of `Array.from`. It accepts an async iterable, a sync iterable, or an array-like, and returns a promise that resolves to an array. Values yielded by a sync iterable are awaited before being added; if you pass a `mapFn`, its return value is awaited too. The obvious use is draining an async source without writing the loop yourself:",
          },
          {
            type: "code",
            language: "js",
            code: "// 1. async iterable -> array\nasync function* pages(url) {\n  let next = url;\n  while (next) {\n    const res = await fetch(next);\n    const body = await res.json();\n    yield body.items;\n    next = body.nextUrl;\n  }\n}\nconst allPages = await Array.fromAsync(pages('/api/users'));\n\n// 2. with a mapping function (its result is awaited)\nconst users = await Array.fromAsync(ids, async (id) => {\n  const res = await fetch('/api/users/' + id);\n  return res.json();\n});",
          },
          {
            type: "p",
            text: "The second example is where people get surprised. `Array.fromAsync` awaits each value **sequentially**: it does not request the next element until the current one has settled. `Promise.all(ids.map(fetchUser))` starts every request at once and waits for all of them. MDN's own timing demo shows the difference clearly (roughly 500 ms versus 100 ms for five 100 ms tasks). So reach for `Array.fromAsync` when you are consuming an async iterator, or when you deliberately want one-at-a-time ordering such as rate-limited calls; reach for `Promise.all` when you already have the inputs and want parallelism. Also note that with an async iterable that yields promises, the yielded promises are passed through as-is unless your `mapFn` awaits them.",
          },
        ],
      },
      {
        heading: "Summary",
        blocks: [
          {
            type: "list",
            items: [
              "`Array.fromAsync is not a function` means the engine is older than Chrome/Edge 121, Firefox 115, Safari 16.4 or Node 22.",
              "Check with `node -v` and `typeof Array.fromAsync === 'function'`, and look for pins in `.nvmrc`, `engines`, Dockerfiles and CI.",
              "Best fix: Node 22, 24 or 26, all LTS; 18 and 20 are End-of-Life.",
              "Otherwise: `import 'core-js/actual/array/from-async'`, the `array-from-async` package, or the `for await` fallback above.",
              "TypeScript TS2339: add `esnext` (or `esnext.array`) to `lib`. Transpiling the `target` does not help, because this is a built-in, not syntax.",
            ],
          },
        ],
      },
    ],
  },
  {
    slug: "nodejs-security-release-november-11-2026-is-out-26-13-1-24-22-3-22-23-5-sixteen-cves-what-to-upgrade",
    title:
      "Node.js November 11, 2026 Security Release Is Out: 26.13.1, 24.22.3 and 22.23.5 Fix 16 CVEs (7 High). What to Upgrade and Why",
    description:
      "Node.js 26.13.1, 24.22.3 and 22.23.5 are out, fixing 16 CVEs, 7 high (HTTP/2, HTTPS, TLS). Who is exposed, how to upgrade, what to do if you can't yet.",
    datePublished: "2026-11-12",
    readingMinutes: 8,
    content: [
      {
        blocks: [
          {
            type: "p",
            text: "The Node.js security release announced for November 11 has landed. [The earlier post](/blog/nodejs-november-2026-security-releases-november-11-what-we-know) covered what was known in advance; this one covers what actually shipped, which of the 16 CVEs matter for a typical server, and how to get patched before the weekend. Short version: if you run Node 26, 24 or 22, upgrade to **26.13.1**, **24.22.3** or **22.23.5**. If you run an `http2` server or an HTTPS server on any of those lines, do it today rather than next sprint.",
          },
        ],
      },
      {
        heading: "What shipped on November 11, 2026",
        blocks: [
          {
            type: "p",
            text: "The Node.js project published [Wednesday, November 11, 2026 Security Releases](https://nodejs.org/en/blog/vulnerability/november-2026-security-releases) with updates for the three supported lines. The highest severity is **high** on every line, and as the announcement reminds, End-of-Life versions are always affected when a security release occurs: Node 20 and 18 have the same bugs with no fix coming.",
          },
          {
            type: "list",
            items: [
              "**Node.js 26.13.1**, the current LTS line ([release notes](https://nodejs.org/en/blog/release/v26.13.1)); 26.13.0 was the LTS release of October 28.",
              "**Node.js 24.22.3**, also LTS ([release notes](https://nodejs.org/en/blog/release/v24.22.3)).",
              "**Node.js 22.23.5**, the maintenance line ([release notes](https://nodejs.org/en/blog/release/v22.23.5)).",
            ],
          },
          {
            type: "p",
            text: "Dependency bumps: **llhttp** on 22.x, 24.x and 26.x, **undici** on 24.x and 26.x, **sqlite** on 22.x and 24.x. Node 27 exists only as an alpha and is not part of this release. In total the three releases patch 16 CVEs: 7 high, 6 medium and 3 low.",
          },
        ],
      },
      {
        heading: "The 7 high-severity CVEs in plain language",
        blocks: [
          {
            type: "p",
            text: "All seven high-severity issues sit in the HTTP/2, HTTPS and TLS server code, and most need nothing more than an unauthenticated client that can reach your port. Grouped by theme:",
          },
          {
            type: "list",
            items: [
              "**HTTP/2 server crashes and memory leaks (CVE-2026-123863, CVE-2026-123865).** The first is a reachable assertion in HTTP/2 session teardown: any client can abort the server, over TLS or cleartext, if the handler responds before the request body has ended on an otherwise default `http2` server. A variant of CVE-2024-27983; affects 24.x and 26.x. The second: an HTTP/2 session never cleans up if a protocol error happens during shutdown, which the attacker can start remotely with GOAWAY(NO_ERROR), leaving memory and file descriptors permanently leaked and sockets stuck in CLOSE_WAIT. The incomplete-fix case of CVE-2026-48937; affects all three lines.",
              "**HTTP/2 use-after-free on stream teardown (CVE-2026-123866, CVE-2026-123874).** If a stream is torn down while a write is still backpressured, for example after a peer RST_STREAM or a per-stream timeout, freed or unrelated heap memory can be written to the socket. On 26.x and 24.x this is remotely drivable once the window-size change from 26.9.0 and 24.22.0 is present. The second issue is the `respondWithFile()` version: a stream reset during a pending write lets an unauthenticated client corrupt server memory when files are served with `respondWithFile()` or `respondWithFD()`. Affects 24.x and 26.x.",
              "**HTTPS re-entrancy memory disclosure (CVE-2026-123864).** A zero-length TLS write re-enters `llhttp_execute()` and the server copies its own heap into the request body. An unauthenticated client can read memory belonging to other connections, including TLS private keys and other users' requests. It requires a handler that calls `res.flushHeaders()` before the request body ends and later calls `res.end()` with a non-empty chunk. Cleartext `node:http` is not affected; HTTPS on 22.x, 24.x and 26.x is.",
              "**TLS server crash via deferred handshake callbacks (CVE-2026-126051).** When a TLS server uses `SNICallback`, `OCSPRequest`, `newSession` or `resumeSession` hooks, or `server.addContext()`, a crafted client hello followed by FIN makes the process raise an uncaught exception instead of emitting `'error'`. Affects 24.x and 26.x.",
              "**TLS 1.2 renegotiation client-certificate bypass (CVE-2026-123872).** A client can renegotiate and change the servername unilaterally, which bypasses per-hostname client-certificate policies. If you rely on different mTLS rules per hostname on one server, this is the one to read twice. Affects all three lines.",
            ],
          },
        ],
      },
      {
        heading: "The 6 medium-severity CVEs",
        blocks: [
          {
            type: "list",
            items: [
              "**CVE-2026-123828**: HTTP/2 heap-buffer-overflow in `session.altsvc()` when an attacker-controlled `:authority` with a long origin is passed in (one-byte overflow). 24.x, 26.x.",
              "**CVE-2026-123867**: CA-only SNI contexts (`server.addContext(host, { ca })` with no server certificate in that context) fail open to the default CA, bypassing per-host mTLS authorization. All lines.",
              "**CVE-2026-123868**: HTTP/2 inbound data queued on an undrained stream is charged to no session budget, so `maxSessionMemory` neither bounds it nor refuses new streams; roughly 10 wire bytes per one-byte data frame versus about 114 bytes retained. 24.x, 26.x.",
              "**CVE-2026-123871**: proxy credentials disclosed in `ERR_PROXY_INVALID_CONFIG` error messages, four error paths missed by the CVE-2026-48615 fix. All lines.",
              "**CVE-2026-123877**: certificate validation bypass in `https.Agent` via cross-policy TLS session reuse; a request that omits `ca` and one that passes `ca: []` share the same session-cache key, so a resumed TLS 1.3 session carries the broader authentication forward. All lines. Snippet below.",
              "**CVE-2026-123875**: cancelling one `respondWithFile()` download crashes the server (NULL dereference in StreamPipe). All lines.",
            ],
          },
        ],
      },
      {
        heading: "The 3 low-severity CVEs",
        blocks: [
          {
            type: "p",
            text: "Two of the three are Permission Model issues, relevant only if you run with `--permission`: CVE-2026-123829 lets recursive `fs.watch` leak the names (not contents) of denied descendants on macOS and Windows when an exact read grant is in place, and CVE-2026-106071 is a wildcard over-grant where, for example, `--allow-fs-read=/etc/passwd.*` also allows reading `/etc/passwd` when the wildcard sits directly under the root of the permission tree. The third, CVE-2026-123862, is a zlib edge case: a pending `params()` plus `destroy()` throws an uncatchable `ERR_INTERNAL_ASSERTION`, but only if `deflate.params()` is called while streaming to a peer, which is uncommon. All three affect 22.x, 24.x and 26.x.",
          },
        ],
      },
      {
        heading: "Who is actually exposed",
        blocks: [
          {
            type: "p",
            text: "The groups that should treat this as urgent rather than routine:",
          },
          {
            type: "list",
            items: [
              "**Anyone running a `node:http2` server** that is reachable from the internet. Seven of the sixteen CVEs are HTTP/2, and several need only a default server and an unauthenticated client.",
              "**HTTPS servers using the `flushHeaders()` pattern**: send headers early, finish the body later. Server-sent events, long-polling and streaming responses often do exactly this, and the memory disclosure can expose private keys.",
              "**TLS servers with SNI, OCSP or session hooks, or per-host mTLS** via `addContext()`. Multi-tenant gateways and anything that picks a certificate per hostname fall in here, both for the crash and for the two client-cert bypasses.",
              "**`https.Agent` users mixing `ca` settings** on one Agent, for example a service that talks to an internal API with a private CA and to public APIs with the default store.",
              "**`--permission` users**, for the two low-severity bypasses.",
            ],
          },
        ],
      },
      {
        heading: "How to upgrade",
        blocks: [
          {
            type: "p",
            text: "Pin to the exact patched version with whatever manages Node on your machines and in CI:",
          },
          {
            type: "code",
            language: "bash",
            code: "# nvm\nnvm install 26.13.1 && nvm use 26.13.1\n\n# fnm\nfnm install 26.13.1 && fnm use 26.13.1\n\n# volta\nvolta install node@26.13.1\n\n# Dockerfile: pin the patch version, not the major\nFROM node:26.13.1-alpine\n\n# on 24.x or 22.x use 24.22.3 / 22.23.5 instead",
          },
          {
            type: "p",
            text: "Check that the Docker tag exists before pushing the change; official images follow the release. Then verify what is actually running, in every environment:",
          },
          {
            type: "code",
            language: "bash",
            code: "node -v\n# v26.13.1, v24.22.3 or v22.23.5  -> patched\n# any other 26.x / 24.x / 22.x    -> upgrade\n# v20.x or v18.x                   -> End-of-Life, no fix is coming",
          },
          {
            type: "p",
            text: "Two things trip people up. `npm audit` only looks at `node_modules`; it knows nothing about the runtime, so a clean audit says nothing about these CVEs. And Node 20 and 18 are End-of-Life and get nothing from this release; if you are still on 20, the fix is a major upgrade, and the [Node 26 LTS post](/blog/nodejs-26-lts-october-2026-which-node-version-to-use-new-release-schedule) walks through which line to pick.",
          },
          {
            type: "p",
            text: "The `https.Agent` issue (CVE-2026-123877) is fixed by the upgrade, but the pattern behind it is worth recognising in your own code:",
          },
          {
            type: "code",
            language: "js",
            code: "const https = require(\"https\");\nconst agent = new https.Agent({ keepAlive: true });\n\n// Request A: no ca option, default trust store\nhttps.get({ host: \"api.example.com\", agent }, onResponse);\n\n// Request B: ca: [] on the same Agent\nhttps.get({ host: \"api.example.com\", agent, ca: [] }, onResponse);\n\n// Before 26.13.1 / 24.22.3 / 22.23.5 both got the same\n// session-cache key, so a resumed TLS 1.3 session from A\n// could satisfy B. Safer on any version: one Agent per\n// CA policy, never mixed on a shared keep-alive Agent.",
          },
        ],
      },
      {
        heading: "If you cannot upgrade today",
        blocks: [
          {
            type: "p",
            text: "None of the following replaces the patch, but each reduces the surface until you can ship it:",
          },
          {
            type: "list",
            items: [
              "**Put HTTP/2 behind a terminating proxy.** If nginx, Envoy, a cloud load balancer or similar speaks HTTP/2 to the client and HTTP/1.1 to Node, the HTTP/2 session code in Node is no longer reachable from outside.",
              "**Terminate TLS outside Node** for the same reason: the HTTPS re-entrancy bug, the handshake-callback crash and the renegotiation bypass all live in Node's TLS and HTTPS layers.",
              "**Prefer TLS 1.3 and avoid relying on TLS 1.2 renegotiation.** Node's `tls` options let you set a minimum protocol version; if your clients support it, requiring TLS 1.3 takes the renegotiation bypass off the table. Check your client population first.",
              "**Watch for leaks.** Rising file-descriptor counts and sockets in CLOSE_WAIT on an HTTP/2 server are the symptom of CVE-2026-123865.",
            ],
          },
          {
            type: "p",
            text: "While you are in the server code, check that outbound requests have timeouts too; see [AbortSignal.timeout and AbortSignal.any for request timeouts](/blog/abortsignal-timeout-any-request-timeouts).",
          },
        ],
      },
      {
        heading: "FAQ",
        blocks: [
          {
            type: "list",
            items: [
              "**Is Node 26 LTS?** Yes. Node 26 entered LTS in October 2026 and 26.13.1 is the November 11 security update. As of November 2026 the supported lines are 26 (LTS), 24 (LTS) and 22 (maintenance).",
              "**Do I need to change any code?** No. All sixteen fixes are in the runtime. Upgrade, restart, check `node -v`.",
              "**Did Node 27 get a release?** No. Node 27 exists only as an alpha and is not part of this security release.",
              "**I am on Node 20. What now?** Node 20 is End-of-Life: affected, unpatched. Plan the jump to 22, 24 or 26; the Node 26 LTS post linked above compares them.",
              "**Where is the authoritative list?** The [Node.js security releases announcement](https://nodejs.org/en/blog/vulnerability/november-2026-security-releases) and the [Node.js security policy](https://nodejs.org/en/security/).",
            ],
          },
        ],
      },
    ],
  },
  {
    slug: "temporal-is-not-defined-fix",
    title:
      "Temporal is not defined: why the Temporal API is missing in your browser or Node version and how to fix it (polyfill, feature detection, Node 26)",
    description:
      "Fix ReferenceError: Temporal is not defined. Temporal API browser support (Chrome 144+, Firefox 139+, Node 26, not stable Safari), polyfill, feature detection.",
    datePublished: "2026-11-13",
    readingMinutes: 7,
    content: [
      {
        blocks: [
          {
            type: "p",
            text: "You call `Temporal.Now.plainDateISO()` and the console answers **ReferenceError: Temporal is not defined**. Or TypeScript stops you earlier with **Cannot find name 'Temporal'**. Both mean the runtime you are on, or the types you compile against, do not know the Temporal API. As of November 2026 that is an everyday situation: Temporal is on by default in current Chrome, Firefox and Node 26, and absent from every stable Safari and from the Node 24 and 22 lines. This is the fix-it post, in the same pattern as [structuredClone is not defined](/blog/structuredclone-is-not-defined-fix), [Object.groupBy is not a function](/blog/object-groupby-is-not-a-function-fix) and [Set.prototype.union is not a function](/blog/set-union-is-not-a-function-fix): where Temporal exists, where it does not, and four ways to make the error go away.",
          },
        ],
      },
      {
        heading: "The error and where it appears",
        blocks: [
          {
            type: "p",
            text: "`Temporal` is meant to be a global, like `Date` or `Intl`. A runtime without it has no binding by that name, so the first property access throws a plain `ReferenceError`. You will meet it in four places:",
          },
          {
            type: "list",
            items: [
              "**Safari and iOS Safari**, including, in practice, every other browser on an iPhone, since they use the same WebKit engine. Most teams hit this one first, via a bug report.",
              "**Older Chrome, Edge and Firefox**: anything before the versions listed below.",
              "**Node 24 and Node 22**, which is where it bites in CI: code that runs on your laptop's Node 26 fails in a pipeline pinned to `node:22`.",
              "**TypeScript**, as `Cannot find name 'Temporal'`. A declarations problem, not a runtime one: it can appear even when the runtime has Temporal (Fix 4).",
            ],
          },
        ],
      },
      {
        heading: "What Temporal is, in two paragraphs",
        blocks: [
          {
            type: "p",
            text: "Temporal is the modern date-and-time API for JavaScript: immutable types such as `Temporal.PlainDate`, `Temporal.ZonedDateTime`, `Temporal.Duration` and `Temporal.Instant`, each modelling one thing properly instead of forcing everything through the single mutable `Date`. A calendar date without a time is a `PlainDate`; a wall-clock moment in a named time zone is a `ZonedDateTime`; a point on the global timeline is an `Instant`. Time zones and calendars are first-class.",
          },
          {
            type: "p",
            text: "The upshot is that the classic `Date` bugs (off-by-one days around DST, zero-based months, local-versus-UTC confusion) are hard to write with Temporal. The [practical guide to the Temporal API](/blog/javascript-temporal-api-practical-guide) covers the types and patterns; this post is only about getting it to exist.",
          },
        ],
      },
      {
        heading: "Temporal API browser support: where it is available (November 2026)",
        blocks: [
          {
            type: "p",
            text: "From the [caniuse feature data for Temporal](https://caniuse.com/temporal) as read on 13 November 2026, full support without a flag is:",
          },
          {
            type: "list",
            items: [
              "**Chrome 144 and later**, through the current Chrome 160; **Chrome for Android 157** (current).",
              "**Edge 144 and later** and **Opera 131 and later**.",
              "**Firefox 139 and later.** caniuse notes it was in Nightly behind the `javascript.options.experimental.temporal` flag, enabled by default since 137.",
              "**Node.js 26.** The [Node 26.0.0 release post](https://nodejs.org/en/blog/release/v26.0.0) states: \"The Temporal API is now enabled by default in Node.js 26.\" The same release moved V8 to 14.6 (part of Chromium 146). Node 26 has been LTS since October 2026.",
            ],
          },
          {
            type: "p",
            text: "Safari is the gap. caniuse lists only **Safari Technology Preview**; no stable Safari release supports Temporal, iOS Safari up to 27.2 is marked as no support, and so is Samsung Internet 31. That is why caniuse gives Temporal a Baseline status of \"limited\", and why the [MDN Temporal reference](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Temporal) says: \"This feature is not Baseline because it does not work in some of the most widely-used browsers.\"",
          },
        ],
      },
      {
        heading: "Where it is not: Node 24, Node 22, Safari, older browsers",
        blocks: [
          {
            type: "list",
            items: [
              "**Node 24.22.3 and Node 22.23.5**, the other supported lines as of the [November 11 security release](/blog/nodejs-security-release-november-11-2026-is-out-26-13-1-24-22-3-22-23-5-sixteen-cves-what-to-upgrade). The Node 26 post says nothing about back-porting Temporal, so treat it as not available by default there. A `--harmony-temporal` V8 flag may exist on some builds; check `node --v8-options` on your own binary, and do not rely on a flag in production.",
              "**Stable Safari on macOS and iOS**, and therefore every browser on an iPhone or iPad.",
              "**Chrome before 144, Edge before 144, Opera before 131, Firefox before 139**, and WebViews that lag behind the system browser.",
            ],
          },
          {
            type: "p",
            text: "Not sure what a machine runs? This is the whole diagnosis:",
          },
          {
            type: "code",
            language: "bash",
            code: "node -v\nnode -e \"console.log(typeof Temporal)\"\n# object    -> Temporal is available (Node 26)\n# undefined -> not available on this Node (24, 22 or older)",
          },
        ],
      },
      {
        heading: "Fix 1: upgrade the runtime (Temporal in Node 26)",
        blocks: [
          {
            type: "p",
            text: "If the failing code runs on a server or in CI, the cleanest fix is Node 26, the current LTS line. Pin **26.13.1**, the November 11 security update; the [Node 26 LTS post](/blog/nodejs-26-lts-october-2026-which-node-version-to-use-new-release-schedule) covers what else changed and the new release schedule.",
          },
          {
            type: "list",
            items: [
              "nvm: `nvm install 26.13.1 && nvm use 26.13.1`",
              "fnm: `fnm install 26.13.1 && fnm use 26.13.1`",
              "Docker: `FROM node:26.13.1-alpine`, pinning the patch version, and the matching `node-version` in CI and `engines.node` in `package.json` so a stray Node 22 runner fails loudly.",
            ],
          },
          {
            type: "p",
            text: "Then run the `typeof Temporal` check above. Upgrading Node does nothing for browser code; for that you need Fix 2 or Fix 3.",
          },
        ],
      },
      {
        heading: "Fix 2: a Temporal polyfill, loaded only when needed",
        blocks: [
          {
            type: "p",
            text: "Two polyfills are widely used: **@js-temporal/polyfill**, the proposal's reference implementation, and **temporal-polyfill** from the FullCalendar team. Both expose a `Temporal` object with the native API. Importing one everywhere works but ships it to Chrome and Firefox users who do not need it. Better: load it only when the global is missing:",
          },
          {
            type: "code",
            language: "js",
            code: "// temporal-setup.js: run once, before any code that uses Temporal\nif (typeof Temporal === \"undefined\") {\n  const mod = await import(\"@js-temporal/polyfill\");\n  globalThis.Temporal = mod.Temporal;\n}\n\n// anywhere else, use the global exactly as in Node 26 or Chrome\nconst today = Temporal.Now.plainDateISO();",
          },
          {
            type: "p",
            text: "The `typeof` check is the safe test for a global that may not exist; `if (Temporal)` would itself throw. The dynamic `import()` lets bundlers put the polyfill in a chunk that Safari fetches and Chrome never does. Make sure this module runs before anything that touches `Temporal`. On Node 24 or 22 the same pattern is a reasonable stopgap.",
          },
        ],
      },
      {
        heading: "Fix 3: feature-detect and fall back to Date or Intl for the one thing you need",
        blocks: [
          {
            type: "p",
            text: "If all you wanted from Temporal was one calculation, a polyfill is a heavy answer. Detect the global and fall back to `Date` for that case. Counting whole days to a deadline is the typical example, and where `Date` gets DST wrong if you subtract local times, so the fallback compares UTC midnights:",
          },
          {
            type: "code",
            language: "js",
            code: "function daysUntil(isoDate) {\n  if (typeof Temporal !== \"undefined\") {\n    const today = Temporal.Now.plainDateISO();\n    return today.until(Temporal.PlainDate.from(isoDate)).days;\n  }\n  // Fallback: compare UTC midnights so DST cannot shift the count\n  const [y, m, d] = isoDate.split(\"-\").map(Number);\n  const now = new Date();\n  const target = Date.UTC(y, m - 1, d);\n  const today = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());\n  return Math.round((target - today) / 86400000);\n}",
          },
          {
            type: "p",
            text: "For formatting, `Intl.DateTimeFormat` exists everywhere Temporal does not; what it cannot do is the arithmetic. Keep the fallback small and next to the Temporal branch, and delete it the day your support matrix allows.",
          },
        ],
      },
      {
        heading: "Fix 4: TypeScript says Cannot find name 'Temporal'",
        blocks: [
          {
            type: "p",
            text: "TypeScript ships Temporal types in its newest lib files; if your TypeScript version lacks them, or `lib` in `tsconfig.json` targets an older ES version, the global is simply not declared. In order of preference: upgrade TypeScript and check `lib`; install the polyfill package, whose `.d.ts` files declare the types; or add a small ambient declaration that puts those types on `globalThis`. Do not silence it with `// @ts-ignore`: the compiler is telling you what a Safari user will tell you later.",
          },
        ],
      },
      {
        heading: "When NOT to adopt Temporal yet",
        blocks: [
          {
            type: "list",
            items: [
              "**A public web app with Safari or iPhone users**, which is most of them. Until stable Safari ships Temporal, every Apple visitor pays for the polyfill or gets the error. If dates are a small part of the app, `Date` plus `Intl` remains the pragmatic choice.",
              "**Bundle-sensitive pages.** Temporal is a large API and a complete polyfill reflects that. We are deliberately not quoting a size; it depends on package, version and bundler, so measure your own build.",
              "**Libraries.** Requiring a Temporal global pushes the polyfill decision onto every consumer. Accept Temporal objects as input, but do not call `Temporal.*` unconditionally.",
              "**Servers pinned to Node 24 or 22** with the upgrade weeks away: waiting beats adding a dependency you will remove.",
            ],
          },
        ],
      },
      {
        heading: "Quick decision table",
        blocks: [
          {
            type: "list",
            items: [
              "**Node 26 server or CLI, no browser code** -> use Temporal natively; nothing to do.",
              "**Node 24 or 22 server** -> upgrade to 26.13.1 (Fix 1); polyfill only as a stopgap (Fix 2).",
              "**Internal web app, Chrome/Edge/Firefox only, versions enforced** -> native Temporal plus a `typeof` guard that logs.",
              "**Public web app** -> conditional polyfill (Fix 2) if you use Temporal broadly; `Date`/`Intl` fallback (Fix 3) if you use it for one thing.",
              "**TypeScript error only, runtime fine** -> Fix 4; leave the runtime alone.",
              "**Unsure what is running** -> `typeof Temporal` in the console, on the server or in the browser.",
            ],
          },
        ],
      },
      {
        heading: "FAQ",
        blocks: [
          {
            type: "list",
            items: [
              "**Is Temporal supported in Safari?** Not in any stable release as of the November 2026 caniuse data. Only Safari Technology Preview has it, and iOS Safari up to 27.2 is listed as unsupported. Plan for a polyfill or a fallback on Apple devices.",
              "**Does Node 24 have Temporal?** Not by default. The Node 26.0.0 release post is the one that announces it; run `node -e \"console.log(typeof Temporal)\"` on your own binary to confirm. The supported lines as of November 2026 are 26.13.1 (LTS), 24.22.3 and 22.23.5.",
              "**Which Temporal polyfill should I pick?** Either @js-temporal/polyfill (the reference polyfill) or temporal-polyfill; they expose the same API. Compare the built size in your own bundler rather than trusting numbers from any blog post.",
              "**Is Temporal Baseline?** No. caniuse marks it \"limited\" and MDN says it is not Baseline because it does not work in some of the most widely-used browsers. That changes when stable Safari ships it.",
            ],
          },
        ],
      },
    ],
  },
  {
    slug: "how-to-add-an-mcp-server-to-claude-code-claude-mcp-add-mcp-json-scopes-http-stdio-troubleshooting",
    title:
      "How to add an MCP server to Claude Code: claude mcp add, .mcp.json, scopes, HTTP vs stdio, and the fixes when it doesn't connect",
    description:
      "Claude Code MCP server setup: claude mcp add for HTTP and stdio, local/project/user scopes, .mcp.json by hand, /mcp auth, and fixes when it will not connect.",
    datePublished: "2026-11-14",
    readingMinutes: 6,
    content: [
      {
        blocks: [
          {
            type: "p",
            text: "You have found an MCP server you want Claude Code to use, and the instructions were written for another client, or stop at a URL. This is the user-side guide: `claude mcp add`, the three scopes, `.mcp.json` by hand, and what to check when `/mcp` shows a cross instead of a tick. Every command and flag comes from the official [Connect Claude Code to tools via MCP](https://code.claude.com/docs/en/mcp) page as read on 14 November 2026. To build a server rather than connect one, see the [TypeScript MCP server guide](/blog/building-mcps-typescript-mcp-server-guide).",
          },
        ],
      },
      {
        heading: "What an MCP server gives Claude Code",
        blocks: [
          {
            type: "p",
            text: "Claude Code connects to external tools and data sources through the Model Context Protocol, an open standard for AI-tool integrations. A connected server gives Claude tools it can call directly, so instead of you pasting a ticket or a stack trace into the chat, Claude reads it from the system and acts on it. The docs' examples: implement the feature in a JIRA issue and open a PR on GitHub, check Sentry for a feature's usage, query a PostgreSQL database. A server can also act as a channel that pushes chat messages or webhook events into your session while you are away.",
          },
          {
            type: "p",
            text: "Under the hood a server answers JSON-RPC and advertises tools, resources and prompts; the [MCP architecture explainer](/blog/mcp-architecture-explained) covers that side. As a user you make three decisions: transport, scope and, for remote servers, authentication. The docs' rule for when to bother: connect a server when you find yourself copying data into chat from another tool.",
          },
        ],
      },
      {
        heading: "HTTP, SSE or stdio: which transport to pick",
        blocks: [
          {
            type: "list",
            items: [
              "**HTTP** is the recommended transport for remote servers and, per the docs, the most widely supported for cloud services. It supports OAuth and the `--transport` flag.",
              "**SSE** is deprecated. Add an SSE-only service with the same `--transport http` command: Claude Code tries HTTP first and switches to SSE when the server does not accept it (v2.1.265 or later). `--transport sse` forces it.",
              "**stdio** runs the server as a local process started by a command such as `npx -y some-server`, for tools that need direct system access or custom scripts. Claude Code sets `CLAUDE_PROJECT_DIR` in the server's environment.",
            ],
          },
          {
            type: "p",
            text: "The choice is usually made for you: a URL means remote, so HTTP; a launch command (`npx`, `uvx`, a binary) means stdio.",
          },
        ],
      },
      {
        heading: "claude mcp add: HTTP and stdio syntax",
        blocks: [
          {
            type: "code",
            language: "bash",
            code: "# HTTP: basic syntax, the docs' Notion example, a Bearer token\nclaude mcp add --transport http <name> <url>\nclaude mcp add --transport http notion https://mcp.notion.com/mcp\nclaude mcp add --transport http secure-api https://api.example.com/mcp \\\n  --header \"Authorization: Bearer your-token\"",
          },
          {
            type: "code",
            language: "bash",
            code: "# stdio: basic syntax, then the docs' Airtable example\nclaude mcp add [options] <name> -- <command> [args...]\nclaude mcp add --env AIRTABLE_API_KEY=YOUR_KEY --transport stdio airtable \\\n  -- npx -y airtable-mcp-server",
          },
          {
            type: "p",
            text: "Short forms: `-t`, `-H`, `-e`. For stdio the `--` matters: it separates Claude Code's options from the command that runs the server, so a server flag like `--port 8080` is not read as Claude Code's. If the server name comes directly after `--env`, the CLI reads it as another `KEY=value` pair and rejects it, so put `--transport stdio` between them. A successful add prints `Added ...`, meaning the configuration was written, not that it connects; credentials are not validated.",
          },
        ],
      },
      {
        heading: "The three scopes: local, project, user",
        blocks: [
          {
            type: "list",
            items: [
              "**local** (default, `--scope local` or `-s local`): the current project only, private to you, stored in `~/.claude.json` under that project's path. For experiments and credentials you do not want in version control. Note that it lives in your home directory, not in `.claude/settings.local.json`.",
              "**project**: shared with the team through `.mcp.json` at the project root, which you commit. `claude mcp add --transport http shared-server --scope project https://example.com/mcp` creates or updates the file.",
              "**user**: all your projects, private to you, also in `~/.claude.json`. Add with `--scope user`.",
            ],
          },
          {
            type: "p",
            text: "If one name exists in several places, Claude Code connects once, using the highest-precedence definition: local, then project, then user, then plugin servers, then claude.ai connectors. The whole entry wins; fields are not merged.",
          },
        ],
      },
      {
        heading: "Writing .mcp.json by hand",
        blocks: [
          {
            type: "p",
            text: "The project-scope file is plain JSON under an `mcpServers` key. The docs' example, plus a stdio entry:",
          },
          {
            type: "code",
            language: "json",
            code: "{\n  \"mcpServers\": {\n    \"shared-server\": {\n      \"type\": \"http\",\n      \"url\": \"https://example.com/mcp\"\n    },\n    \"example\": {\n      \"command\": \"npx\",\n      \"args\": [\"-y\", \"@example/mcp-server\"]\n    }\n  }\n}",
          },
          {
            type: "list",
            items: [
              "**A remote entry needs a `type`.** A `url` with no `type` is read as stdio and skipped, with the message `MCP server \"<name>\" has a \"url\" but no \"type\"; add \"type\": \"http\" (or \"sse\" / \"ws\") to this entry`. `streamable-http` is accepted as an alias for `http`.",
              "**Environment variables expand** in `command`, `args`, `env`, `url` and `headers` as `${VAR}` or `${VAR:-default}`. The docs' example is a header of `Bearer ${API_KEY}`: the team shares the file, each machine supplies its key. An unset variable without a default still loads, with a warning. Claude Code's own credentials, such as `ANTHROPIC_API_KEY`, deliberately read as empty in a remote server's `url` and `headers`.",
              "**Names** use letters, numbers, hyphens and underscores; `workspace`, `claude-in-chrome`, `computer-use`, `Claude Preview` and `Claude Browser` are reserved. A per-server `\"timeout\"` in milliseconds bounds each tool call.",
            ],
          },
          {
            type: "p",
            text: "Instructions written for Claude Desktop usually give an `mcpServers` block. The documented route is to pass the object inside `mcpServers`, not the wrapper, to `claude mcp add-json <name> '...'`, or to paste the entry into `.mcp.json` yourself.",
          },
        ],
      },
      {
        heading: "claude mcp list, get, remove, and /mcp",
        blocks: [
          {
            type: "code",
            language: "bash",
            code: "claude mcp list            # every server with a health status\nclaude mcp get notion      # one server's details, with an Issue: line\nclaude mcp remove notion   # add --scope <scope> if it exists in several\nclaude mcp login notion    # OAuth from the shell; --no-browser over SSH",
          },
          {
            type: "p",
            text: "`claude mcp list` prints `✔ Connected`, `! Needs authentication` or `✘ Failed to connect` with the HTTP status appended. Inside a session, `/mcp` shows the same servers with tool counts and a per-server menu: **Reconnect**, **Disable**, **Clear authentication**. It is also where OAuth 2.0 happens: run `/mcp`, pick the server, finish in the browser; if the redirect fails, paste the full callback URL into the prompt. Tokens are stored and refreshed automatically. Removing a remote server deletes its stored tokens without revoking them, so run `claude mcp logout <name>` first if you want that. For a one-off run that should see only specific servers, pass them with `--mcp-config` and add `--strict-mcp-config`, which skips the ones configured in places such as `.mcp.json`.",
          },
        ],
      },
      {
        heading: "When it does not connect: common failures and fixes",
        blocks: [
          {
            type: "list",
            items: [
              "**Not in the list at all.** Scope and directory: a local-scoped server is tied to the path you added it from, so run `claude mcp list` there.",
              "**`⏸ Pending approval (run claude to approve)`.** A project `.mcp.json` server needs approval in an interactive session: run `claude` in the folder, accept the workspace trust dialog, approve it. `claude mcp reset-project-choices` clears earlier answers; a `disabledMcpjsonServers` entry in settings rejects the server everywhere.",
              "**`✘ Failed to connect` with 401 or 403.** With a configured `Authorization` header, Claude Code reports a failure rather than offering OAuth: fix the token or remove the header. If the header uses a `${VAR}`, check it is not a name that reads as empty.",
              "**`! Needs authentication`.** Sign in from `/mcp` or with `claude mcp login <name>`; a `claude -p` run has no `/mcp` panel.",
              "**Environment variables.** `claude mcp list` warns about a missing variable and about hidden whitespace in `command`, `url`, `args`, `env` or `headers`, usually a token pasted with a trailing newline.",
              "**Slow startup.** `MCP_TIMEOUT` sets the startup timeout in milliseconds, for example `MCP_TIMEOUT=10000 claude` for ten seconds. Tool calls are bounded by the per-server `timeout` or `MCP_TOOL_TIMEOUT`.",
              "**Output cut off.** Claude Code warns at 10,000 tokens of tool output and limits it to 25,000 by default; `MAX_MCP_OUTPUT_TOKENS=50000` raises the limit.",
            ],
          },
        ],
      },
      {
        heading: "Security, and what project scope shares",
        blocks: [
          {
            type: "p",
            text: "The docs open with a warning: verify you trust each server before connecting it, because servers that fetch external content can expose you to prompt injection. Project scope raises the stakes: whatever you commit in `.mcp.json` runs for every teammate who approves it, and `claude -p` runs load it without the approval prompt. Keep secrets out of the file with `${VAR}` references and keep experiments in local scope.",
          },
        ],
      },
      {
        heading: "When NOT to add an MCP server",
        blocks: [
          {
            type: "p",
            text: "A server is not free: each one adds tools Claude has to know about, and the counts in `/mcp` show how many. If the job is a command-line tool Claude can already run through Bash, a server often adds a layer without adding ability. Add one when the data sits behind an API with no good CLI, when OAuth is the only sensible way in, or when you want events pushed into the session. Otherwise connect the one server you use daily and leave the rest in local scope until they earn a place.",
          },
        ],
      },
      {
        heading: "FAQ",
        blocks: [
          {
            type: "list",
            items: [
              "**Where is .mcp.json?** In the project root, holding project-scoped servers only. Local- and user-scoped servers live in `~/.claude.json` in your home directory.",
              "**How do I add an MCP server for all projects?** User scope: `claude mcp add --transport http <name> --scope user <url>`. It stays private to you.",
              "**Why does Claude Code not see my MCP server?** Wrong scope or directory, a project server still at Pending approval, a remote entry with a `url` but no `type`, or a failed connection; `claude mcp get <name>` shows the detail on its `Issue:` line.",
              "**How do I remove one?** `claude mcp remove <name>`, with `--scope <scope>` if it exists in several. To pause instead, toggle it off in `/mcp`.",
              "**Can I use the same servers as Claude Desktop?** Yes, same protocol. Pass the object inside the `mcpServers` block to `claude mcp add-json`, adding a `type` to any entry with a `url`.",
            ],
          },
        ],
      },
    ],
  },
  {
    slug: "iterator-map-is-not-a-function-fix",
    title:
      "TypeError: .map is not a function on an iterator (map.keys().map, values().map, entries().filter): why it happens and the fix",
    description:
      "map.keys().map is not a function means the runtime has no iterator helpers. Spread first, use Node 22+ or Baseline 2025 browsers, or polyfill with core-js.",
    datePublished: "2026-11-16",
    readingMinutes: 7,
    content: [
      {
        blocks: [
          {
            type: "p",
            text: "The one-line cause: `map.keys()`, `map.values()`, `map.entries()`, `set.values()` and every generator call return an **iterator**, not an array. An iterator only has `.map`, `.filter`, `.take` and the rest where the runtime ships the ES2025 iterator helpers. On a runtime without them, `map.keys().map(fn)` throws `TypeError: map.keys(...).map is not a function`. Your code is valid; it is running somewhere that predates it.",
          },
          {
            type: "p",
            text: "This is a fix post in the same series as the [Promise.try fix](/blog/promise-try-is-not-a-function-fix) and the [toSorted fix](/blog/tosorted-is-not-a-function-fix): the exact messages, the `Object.entries` confusion, three fixes, a feature test, the TypeScript setting, and when not to switch at all. The helpers themselves are covered in the [iterator helpers guide](/blog/javascript-iterator-helpers), and this post does not repeat it.",
          },
        ],
      },
      {
        heading: "The exact error messages",
        blocks: [
          {
            type: "list",
            items: [
              "`TypeError: map.keys(...).map is not a function`: a helper called straight on what `Map.prototype.keys()` returned. The same shape appears for `.values(...)` and `.entries(...)` on a Map or a Set.",
              "`TypeError: iterator.map is not a function` or `TypeError: it.filter is not a function`: the same thing on a variable that holds an iterator, most often a generator object or the result of `array.values()`.",
              "`TypeError: xs.values(...).take is not a function`: `take`, `drop`, `flatMap`, `toArray`, `reduce`, `forEach`, `some`, `every` and `find` fail identically on the same runtime. `map` is simply the one people hit first.",
            ],
          },
          {
            type: "p",
            text: "V8 puts the receiver expression in the message, so the text tells you what you called the method on. If it ends in `.keys()`, `.values()` or `.entries()` on a Map or Set, or is a generator call, you are in this post. If it ends in `Object.entries(...)`, you are not, and the next section explains why.",
          },
        ],
      },
      {
        heading: "The main confusion: Object.entries returns an array, Map.prototype.entries returns an iterator",
        blocks: [
          {
            type: "p",
            text: "Two methods share a name and return different kinds of thing. `Object.entries(obj)` returns a plain **array** of `[key, value]` pairs, so `.map`, `.filter` and `.find` on it have always worked. `Map.prototype.entries()` returns an **iterator**: a single-use object that hands out pairs one at a time through `next()`. Same for `Map.prototype.keys()`, `Map.prototype.values()`, `Set.prototype.values()`, `Array.prototype.values()` and generator objects.",
          },
          {
            type: "code",
            language: "js",
            code: "const obj = { a: 1, b: 2 };\nObject.entries(obj).map(([k, v]) => k + v); // works everywhere: it is an Array\n\nconst m = new Map([['a', 1], ['b', 2]]);\nm.entries().map(([k, v]) => k + v);         // needs iterator helpers\n\nArray.isArray(Object.entries(obj)); // true\nArray.isArray(m.entries());         // false",
          },
          {
            type: "p",
            text: "So a `.filter is not a function` after `Object.entries(...)` is **not** this error. That array has had `.filter` since ES5; if it fails there, something else is going on, such as a shadowed `Object` or a variable overwritten along the way. The confusion runs the other way too: `Map.groupBy` returns a Map, so grouping with it and then calling `.entries().map(...)` lands you here. The [Object.groupBy and Map.groupBy guide](/blog/javascript-object-groupby-map-groupby-guide) has the shape of each result.",
          },
        ],
      },
      {
        heading: "Why [...map.keys()].map() always worked and map.keys().map() did not",
        blocks: [
          {
            type: "p",
            text: "Spread and `Array.from` drain the iterator into a new array, and arrays have had `.map` for as long as most of us have written JavaScript. `map.keys().map(fn)` asks the iterator object itself for a `map` method. Until ES2025, the shared prototype that every built-in iterator inherits from had nothing useful on it, so the lookup found `undefined` and the call threw. Iterator helpers added `map`, `filter`, `take`, `drop`, `flatMap`, `reduce`, `toArray`, `forEach`, `some`, `every` and `find` to `Iterator.prototype`, and every built-in iterator picked them up at once. The error is not about Map; it is about the age of the engine.",
          },
        ],
      },
      {
        heading: "Runtime support: Baseline 2025 in browsers, Node.js 22 and later",
        blocks: [
          {
            type: "p",
            text: "MDN's page for [Iterator.prototype.map()](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Iterator/map) marks it \"Baseline 2025 — since March 2025, this feature works across the latest devices and browser versions\", which means the latest versions of Chrome, Edge, Firefox and Safari all have it. Older devices and browsers may not, and a public website still sees those.",
          },
          {
            type: "p",
            text: "On the server, iterator helpers arrived in Node.js 22 (V8 12.4); on Node 20 and earlier you get this error. That is the case that catches most people: the code works on a laptop, then fails in a CI image, a serverless runtime or a Docker base still on 20. Check the machine that threw with `node -e \"console.log(typeof Iterator.prototype.map)\"`: `function` means the helpers are there and the problem is elsewhere; `undefined` or a `ReferenceError` for `Iterator` means an old engine. The [which Node version to use](/blog/nodejs-26-lts-october-2026-which-node-version-to-use-new-release-schedule) post covers the upgrade choice.",
          },
          {
            type: "code",
            language: "js",
            code: "// shell\n// node -e \"console.log(typeof Iterator.prototype.map)\"\n\n// in code: feature-detect before relying on the helpers\nconst hasIteratorHelpers =\n  typeof Iterator !== 'undefined' &&\n  typeof Iterator.prototype.map === 'function';",
          },
        ],
      },
      {
        heading: "Fix 1: spread or Array.from first (works everywhere)",
        blocks: [
          {
            type: "code",
            language: "js",
            code: "// before: throws on Node 20 and in older browsers\nconst upper = users.keys().map((k) => k.toUpperCase());\n\n// after: an Array, so .map has always existed\nconst upper = [...users.keys()].map((k) => k.toUpperCase());\n\n// same thing in one pass: Array.from maps while it copies\nconst upper = Array.from(users.keys(), (k) => k.toUpperCase());",
          },
          {
            type: "p",
            text: "This is the fix to ship today if you do not control the runtime. The cost is one intermediate array, which for a Map of a few thousand entries is not something you will measure. `Array.from` with a mapping function avoids even the second pass.",
          },
        ],
      },
      {
        heading: "Fix 2: use the helpers where the runtime has them",
        blocks: [
          {
            type: "p",
            text: "If the failing environment is yours, move it to Node.js 22 or later, or target Baseline 2025 browsers, and keep the chain. It is lazy: nothing runs until something consumes it, so end with `.toArray()` when you need an array, or with `reduce`, `find`, `some`, `every` or `forEach` when you do not. Where the code might still meet an old engine, add the feature test above and fall back to spread.",
          },
        ],
      },
      {
        heading: "Fix 3: polyfill",
        blocks: [
          {
            type: "p",
            text: "core-js provides a polyfill for the whole helper set, and MDN's page also points at the es-shims version. The polyfill installs the methods on `Iterator.prototype`, so built-in iterators and generators pick them up just as they do natively. Load it once, before any module that uses the methods: the first line of the entry file, or a preload.",
          },
          {
            type: "code",
            language: "js",
            code: "// core-js: the whole Iterator namespace (map, filter, take, toArray, Iterator.from, ...)\nimport 'core-js/actual/iterator';",
          },
        ],
      },
      {
        heading: "TypeScript: Property 'map' does not exist on the iterator type",
        blocks: [
          {
            type: "p",
            text: "The compile-time twin of the runtime error. In recent TypeScript versions, the lib for iterator helpers is `esnext.iterator`; include it in `lib` if the methods are missing from the types. A broad `esnext` entry pulls it in as well. As always, changing `lib` changes only the types; an old Node still needs Fix 1 or Fix 3.",
          },
          {
            type: "code",
            language: "ts",
            code: "// tsconfig.json\n{\n  \"compilerOptions\": {\n    \"lib\": [\"es2022\", \"dom\", \"esnext.iterator\"]\n  }\n}",
          },
        ],
      },
      {
        heading: "Generators and custom iterators: who gets the helpers",
        blocks: [
          {
            type: "p",
            text: "Any object that inherits from `Iterator.prototype` has the helpers: Map, Set and array iterators, string iterators, and every generator object. Two things do not. A hand-rolled `{ next() {} }` object satisfies the iterator protocol but inherits from `Object.prototype`; MDN calls it an iterator but not a *proper* one, and it has no `.map`. And something merely *iterable* (an array, a `NodeList`) is not an iterator at all and has no helpers until you ask for its iterator with `.values()`. `Iterator.from()` covers both: it wraps an iterator or an iterable and returns an object with the full helper set.",
          },
          {
            type: "code",
            language: "js",
            code: "const handRolled = {\n  i: 0,\n  next() {\n    return { value: this.i++, done: this.i > 3 };\n  },\n};\n\n// handRolled.map(...)  -> TypeError: not inherited from Iterator.prototype\nIterator.from(handRolled).map((n) => n * 10).toArray(); // [0, 10, 20]\n\n// a generator needs no wrapping\nfunction* count() { yield 1; yield 2; yield 3; }\ncount().filter((n) => n % 2).toArray(); // [1, 3]",
          },
        ],
      },
      {
        heading: "When NOT to switch to iterator helpers",
        blocks: [
          {
            type: "p",
            text: "If you need an array at the end anyway (to sort it, index into it, render a list, serialise it) then spread first and use array methods. A lazy chain that ends in `.toArray()` allocates the same final array with more moving parts, and it is single-use. The helpers earn their place when the input is large or expensive to produce, when `take` can stop a sequence early, or when the result never needs to exist as an array: a `reduce` over a Map's values, a `find` over a generator. One lazy-specific trap: a `.map` callback with side effects runs nothing until something consumes the chain.",
          },
        ],
      },
      {
        heading: "FAQ",
        blocks: [
          {
            type: "list",
            items: [
              "**Why does `Object.entries(obj).map` work but `map.entries().map` not?** `Object.entries` returns an array, which has always had `.map`. `Map.prototype.entries()` returns an iterator, which only has `.map` on a runtime with ES2025 iterator helpers.",
              "**Which Node version has iterator helpers?** Node.js 22 (V8 12.4) and later. Node 20 and earlier throw this error. Confirm on the machine with `node -e \"console.log(typeof Iterator.prototype.map)\"`.",
              "**Is `Iterator.prototype.map` the same as `Array.prototype.map`?** No. The array version is eager: it walks the whole input and returns a new array. The iterator version is lazy: it returns another iterator and transforms one element each time something asks for the next value, and the result can be consumed only once.",
              "**How do I polyfill it?** `import 'core-js/actual/iterator'` before anything that uses the helpers. If you would rather not add a polyfill, spread into an array and use array methods.",
              "**Does `Iterator.from` help?** It helps when the object is a hand-rolled iterator or a plain iterable: `Iterator.from(thing)` returns a proper iterator with the helpers. It does not help on an engine without iterator helpers, because `Iterator.from` is part of the same feature and will be missing too.",
            ],
          },
        ],
      },
    ],
  },

  {
    slug: "nodejs-27-alpha-is-out-27-0-0-alpha-0-1-1-whats-in-it-how-to-try-it-and-why-you-should-stay-on-node-26-lts",
    title:
      "Node.js 27 Alpha Is Out: What 27.0.0-alpha.0.1.1 Contains, How to Try It, and Why You Should Stay on Node 26 LTS",
    description:
      "Node.js 27 alpha builds 27.0.0-alpha.0.1.0 and alpha.0.1.1 are out: what changed, how to install one for testing, CI setup, and why Node 26 LTS stays the one to run.",
    datePublished: "2026-11-17",
    readingMinutes: 7,
    content: [
      {
        blocks: [
          {
            type: "p",
            text: "When we wrote about [Node.js 26 becoming LTS and the new yearly release schedule](/blog/nodejs-26-lts-october-2026-which-node-version-to-use-new-release-schedule) in October, the line for Node 27 read \"not released yet\". That has changed. The nodejs.org previous-releases page now lists **v27** with status **Alpha**, first released 29 October 2026 and last updated 16 November 2026, and two alpha builds have shipped with release notes: **27.0.0-alpha.0.1.0** on 12 November and **27.0.0-alpha.0.1.1** on 16 November, both prepared by Antoine du Hamel. The site labels 27 \"Latest Alpha\" next to v26.13.1 as \"Latest LTS\". This post covers what is in the two builds, what the alpha phase is for, how to install one for testing, what to do in CI, and why the answer to \"which Node should I run\" is still 26.",
          },
        ],
      },
      {
        heading: "What shipped in 27.0.0-alpha.0.1.0 (12 November 2026)",
        blocks: [
          {
            type: "p",
            text: "The first alpha with public release notes lists around 194 commits. The notable changes are all marked SEMVER-MINOR; none of them is SEMVER-MAJOR, which is worth noticing: the alpha phase exists so that breaking changes can land early, but the first build is mostly additive.",
          },
          {
            type: "list",
            items: [
              "**child_process:** add **subprocess.timedOut** (#66639). A child process that was killed because its **timeout** option expired can now say so, instead of leaving you to infer it from the exit signal.",
              "**crypto:** make X.509 inspection guards explicit (#67245), and add X.509 generation with CSR support (#67245). This covers generating certificates and certificate signing requests from Node itself rather than shelling out to an external tool.",
              "**dns:** coalesce identical concurrent **lookup()** requests (#62599). Several simultaneous lookups for the same name now share one resolution.",
              "**http:** batch body spans per parser execute (#67187), an internal change to how request bodies are handed from the parser to JavaScript.",
              "**sea:** generate a compile cache for the VFS modules (#66768), for single-executable applications.",
              "**worker:** preload streams into the startup snapshot (#66311), a change on the worker startup path.",
            ],
          },
        ],
      },
      {
        heading: "What changed in 27.0.0-alpha.0.1.1 (16 November 2026)",
        blocks: [
          {
            type: "p",
            text: "Four days later the second alpha followed. Its single notable change is **tools: notarize bin/node in the darwin tarballs** (#67143), which means the macOS tarball binaries are notarized, so Gatekeeper should stop complaining when you run one unpacked from a download rather than installed from the pkg. The rest of the build is housekeeping: **build: enable PIE on Linux** (#67386), a dependency bump to **nghttp3 1.19.0**, several V8 backports, documentation fixes (sqlite number and BigInt binding, X509Certificate invalid validity times, package exports fallback arrays, the value of **this** in TLS callbacks) and test deflakes.",
          },
          {
            type: "p",
            text: "Note the version string: 27.0.0-alpha.0.1.0 became 27.0.0-alpha.0.1.1. The alpha suffix increments per alpha build; the project has not documented what each digit of the suffix stands for, so do not read a scheme into it. Treat the whole string as the tag you pass to your installer.",
          },
        ],
      },
      {
        heading: "What \"alpha\" means now that Node has one release a year",
        blocks: [
          {
            type: "p",
            text: "The October post explained the annual schedule in full, so here is only the sentence that matters, in the project's own words from the releases page: \"Starting with Node.js 27, the release cycle will be annual and every major version will move to LTS status after its six-month Current phase (and six additional months of Alpha phase).\" In other words, the alpha replaces the odd-numbered release that used to serve as a testing ground. It is signed and tagged like any other build, but it is a prerelease: semver-major changes may land in it at any point until 27.0.0 ships as Current.",
          },
          {
            type: "p",
            text: "The same page spells out the consequence: \"Production applications should only use Active LTS or Maintenance LTS releases.\" The alpha is neither. It is for library maintainers, framework authors, people who run CITGM-style suites against the ecosystem, and anyone who wants to know before April whether their code survives the next major.",
          },
        ],
      },
      {
        heading: "How to install the alpha for testing",
        blocks: [
          {
            type: "p",
            text: "The builds are published under **https://nodejs.org/dist/v27.0.0-alpha.0.1.1/** and the API docs at **https://nodejs.org/docs/v27.0.0-alpha.0.1.1/api/**. At the time of writing the directory holds Windows x64 and ARM64 installers (msi), a macOS pkg and a darwin-arm64 tarball (the macOS Intel build is marked \"coming soon\"), Linux tarballs for x64, arm64, ppc64le and s390x, an AIX build and the source archive.",
          },
          {
            type: "p",
            text: "The least surprising route is the tarball: download the one for your platform, unpack it somewhere outside your PATH, and call its **bin/node** directly or put it first in PATH in one shell. That way nothing on the machine changes for other projects. Version managers can be quicker if they resolve prerelease tags:",
          },
          {
            type: "code",
            language: "bash",
            code: "# Works if your version manager resolves prerelease tags;\n# if it does not, fall back to the tarball above.\nnvm install 27.0.0-alpha.0.1.1\nfnm install 27.0.0-alpha.0.1.1\n\n# Verify what you are running before you test anything\nnode --version\n# v27.0.0-alpha.0.1.1",
          },
          {
            type: "p",
            text: "Whichever way you install it, keep it out of your default shell. A stray **nvm alias default** pointing at an alpha is how a prerelease ends up in a deploy.",
          },
        ],
      },
      {
        heading: "A first look at subprocess.timedOut",
        blocks: [
          {
            type: "p",
            text: "Of the notable changes, the one most people will touch is the child_process addition. Until now, when you passed **timeout** to a spawn call and the limit hit, you had to deduce the cause from the kill signal. The alpha adds a **timedOut** flag. The snippet below is illustrative and based on the alpha release notes; check the alpha docs for the exact shape before relying on it, because prerelease APIs can still change.",
          },
          {
            type: "code",
            language: "javascript",
            code: "// Illustrative; from the 27.0.0-alpha release notes. Verify against the alpha docs.\nconst { spawnSync } = require('node:child_process');\n\nconst result = spawnSync(process.execPath, ['-e', 'setTimeout(() => {}, 10000)'], {\n  timeout: 1000,\n});\n\nif (result.timedOut) {\n  console.log('child was killed because the 1 s timeout expired');\n} else {\n  console.log('child exited with status', result.status);\n}",
          },
        ],
      },
      {
        heading: "What to do in CI: an allowed-to-fail row",
        blocks: [
          {
            type: "p",
            text: "If you maintain a library, the useful thing to do this week is to add the alpha to your test matrix in a way that cannot block a release. In GitHub Actions that is a separate job with **continue-on-error** set, or a matrix entry you exclude from required checks. The example below keeps 24 and 26 as the gating jobs and runs 27 as a signal only. Whether **actions/setup-node** resolves the prerelease tag is something to check on your runner; if it does not, replace the setup step with a step that downloads and unpacks the tarball.",
          },
          {
            type: "code",
            language: "yaml",
            code: "jobs:\n  test:\n    runs-on: ubuntu-latest\n    strategy:\n      fail-fast: false\n      matrix:\n        node: [24, 26]\n    steps:\n      - uses: actions/checkout@v4\n      - uses: actions/setup-node@v4\n        with:\n          node-version: 26\n      - run: npm ci\n      - run: npm test\n\n  test-node-27-alpha:\n    runs-on: ubuntu-latest\n    continue-on-error: true\n    steps:\n      - uses: actions/checkout@v4\n      - uses: actions/setup-node@v4\n        with:\n          node-version: 27.0.0-alpha.0.1.1\n      - run: npm ci\n      - run: npm test",
          },
          {
            type: "p",
            text: "Pin the exact alpha tag rather than \"27\", so a new alpha build does not silently change what the job tests. Bump it by hand when a new build appears and the previous one was green. A red alpha job is information, not an emergency: file an issue upstream if the breakage is in Node, or fix your code if the breakage is yours.",
          },
        ],
      },
      {
        heading: "Why you should stay on Node 26 LTS",
        blocks: [
          {
            type: "p",
            text: "Node 26 (codename Lithium) is the Active LTS line: first released 5 May 2026, last updated 10 November 2026, and the version the ecosystem's CI matrices target first. It is where security fixes land first for production users: the 11 November security releases shipped as 26.13.1, 24.22.3 and 22.23.5, covered in [our post on that release](/blog/nodejs-security-release-november-11-2026-is-out-26-13-1-24-22-3-22-23-5-sixteen-cves-what-to-upgrade). An alpha build gets no such promise; it gets whatever the next alpha build contains.",
          },
          {
            type: "list",
            items: [
              "**Production services:** Node 26 LTS. Node 24 (Krypton) and Node 22 (Jod) are still LTS lines and still receive fixes, but 26 has the longest runway.",
              "**Anything on Node 25:** that line reached end of life on 31 March 2026. Move to 26.",
              "**Library and framework maintainers:** 26 for releases, 27 alpha in an allowed-to-fail CI job.",
              "**Curious developers:** try the alpha in a tarball or a throwaway container, never as your default.",
            ],
          },
          {
            type: "p",
            text: "The reason is not that the alpha is unstable in any dramatic way; both builds so far are small and mostly additive. The reason is the contract. An LTS line gets critical bugs fixed for a total of 30 months. An alpha gets replaced. Running it in production means signing up to re-test on every build between now and April.",
          },
        ],
      },
      {
        heading: "What to watch next",
        blocks: [
          {
            type: "p",
            text: "Two things will tell you how the alpha phase is going. First, the SEMVER-MAJOR column in future alpha release notes: so far it is empty, and the point of the alpha is to fill it early rather than in April. Second, the macOS Intel build, which is still \"coming soon\" in the 27.0.0-alpha.0.1.1 directory; once it appears the platform set is complete. We will update this series when the next alpha lands with a breaking change worth planning around. Until then: Node 26 to run, Node 27 alpha to test, nothing else to do.",
          },
        ],
      },
    ],
  },
  {
    slug: "nodejs-26-14-0-lts-whats-new-fs-mkstemp-subprocess-timedout-test-runner-mockreturnvalue-crc32c-faster-abortsignal",
    title:
      "Node.js 26.14.0 LTS Is Out: What's New (fs.mkstemp, subprocess.timedOut, Test Runner mockReturnValue, zlib.crc32c, a Faster AbortSignal) and Whether to Upgrade",
    description:
      "Node.js 26.14.0 LTS (30 Nov 2026): fs.mkstemp, subprocess.timedOut, test runner mockReturnValue, zlib.crc32c, faster AbortSignal, and whether to upgrade.",
    datePublished: "2026-12-05",
    readingMinutes: 7,
    content: [
      {
        blocks: [
          {
            type: "p",
            text: "Node 26 LTS got its first feature minor since the November security release. **Node.js 26.14.0 'Lithium' (LTS)** was published on 30 November 2026, prepared by Antoine du Hamel (@aduh95), and the nodejs.org releases page lists it as \"Latest LTS\" next to **v27.0.0-alpha.0.2.0** as \"Latest Alpha\". The same day brought **Node.js 24.23.0 'Krypton' (LTS)** for the maintenance line. This post covers what shipped in 26.14.0, with short code samples for the additions you are most likely to touch, what 24.23.0 and the 27 alpha contain, and whether to upgrade.",
          },
          {
            type: "p",
            text: "If you landed here searching for **node 26.13.1**: that was the 11 November security release, covered in [our post on the sixteen CVEs](/blog/nodejs-security-release-november-11-2026-is-out-26-13-1-24-22-3-22-23-5-sixteen-cves-what-to-upgrade). 26.14.0 is the next step up from it on the same line, and it includes everything 26.13.1 had.",
          },
        ],
      },
      {
        heading: "The notable changes in 26.14.0, in one list",
        blocks: [
          {
            type: "p",
            text: "Every notable change in the release notes is tagged SEMVER-MINOR except two internal swaps. Here is the full list as the project published it, with the pull request numbers so you can look up the details:",
          },
          {
            type: "list",
            items: [
              "**child_process:** add **subprocess.timedOut** (#66639, Marco).",
              "**fs:** add **mkstemp()** (#66484, Marco).",
              "**http:** batch body spans per parser execute (#67187, Guilherme Araújo), an internal change to how request bodies are passed from the parser to JavaScript.",
              "**lib:** speed up **AbortSignal** (#66789, Robert Nagy).",
              "**module:** add **--experimental-strip-private-modules** (#63869, Marco Ippolito).",
              "**process:** return an unregister function from **process.finalization** (#66482, Matteo Collina).",
              "**test_runner:** use **AsyncLocalStorage** instead of **async_hooks** (#66795, Matteo Collina), and add **mockReturnValue** and promise helpers (#66631, Guilherme Araújo).",
              "**worker:** preload streams into the startup snapshot (#66311, Matteo Collina).",
              "**zlib:** add **crc32c** (#66828, Philipp Dunkel).",
              "**doc:** three new names, with efekrskl and christianaurichzm added to collaborators and Philipp Dunkel to contributors.",
            ],
          },
          {
            type: "p",
            text: "Two commits from the longer list deserve a mention as well: **Reapply \"module: synchronously load most ES modules\"** (#66786) and **build: enable pie on linux** (#67386). The bundled npm is 11.21.3.",
          },
        ],
      },
      {
        heading: "fs.mkstemp(): temporary files without the race",
        blocks: [
          {
            type: "p",
            text: "Node has had **fs.mkdtemp()** for temporary directories for years; 26.14.0 adds the file equivalent. In general terms, **mkstemp()** creates a uniquely named temporary file from a template you supply and hands back the created file, so you no longer need the generate-a-name-then-open dance that can collide when two processes pick the same name. The release notes give only the function name, so see the fs API docs for the exact signature and return value before relying on it.",
          },
          {
            type: "code",
            language: "javascript",
            code: "// Illustrative; per the 26.14.0 release notes. Check the fs docs for the exact signature.\nimport { mkstemp } from 'node:fs/promises';\nimport { tmpdir } from 'node:os';\nimport { join } from 'node:path';\n\n// The template is the prefix; Node appends a unique suffix.\nconst tmp = await mkstemp(join(tmpdir(), 'upload-'));\nconsole.log(tmp); // the created temp file (path and/or handle; see the docs)",
          },
        ],
      },
      {
        heading: "subprocess.timedOut: know why the child died",
        blocks: [
          {
            type: "p",
            text: "When you pass a **timeout** option to a child_process call and the limit expires, Node kills the child. Until now you had to infer that from the kill signal, which is also what you get when something else kills the process. 26.14.0 adds a **timedOut** flag so the cause is explicit. It is the same addition that appeared in the 27 alpha notes last month, now on the LTS line:",
          },
          {
            type: "code",
            language: "javascript",
            code: "const { spawnSync } = require('node:child_process');\n\nconst result = spawnSync('node', ['build-step.js'], { timeout: 30_000 });\n\nif (result.timedOut) {\n  console.error('build-step.js exceeded 30 s and was killed');\n  process.exit(1);\n}\nconsole.log('exit status', result.status);",
          },
        ],
      },
      {
        heading: "Test runner: mockReturnValue and promise helpers",
        blocks: [
          {
            type: "p",
            text: "The built-in **node:test** mocking API gets **mockReturnValue** plus \"promise helpers\" on the mock object. The shape below follows the release notes; check the test runner docs for the exact helper names before you adopt them in a suite. The other test runner change, swapping **async_hooks** for **AsyncLocalStorage** internally, should be invisible to you unless you were relying on the old hooks indirectly.",
          },
          {
            type: "code",
            language: "javascript",
            code: "// Shape per the 26.14.0 release notes; check the node:test docs.\nimport { test } from 'node:test';\nimport assert from 'node:assert/strict';\n\ntest('uses a canned return value', (t) => {\n  const loadUser = t.mock.fn();\n  loadUser.mock.mockReturnValue({ id: 1, name: 'Ada' });\n\n  assert.deepEqual(loadUser(), { id: 1, name: 'Ada' });\n  assert.equal(loadUser.mock.callCount(), 1);\n});",
          },
        ],
      },
      {
        heading: "zlib.crc32c next to zlib.crc32",
        blocks: [
          {
            type: "p",
            text: "**zlib.crc32()** has been in Node for a while for the classic CRC-32 checksum. 26.14.0 adds **zlib.crc32c()** for the CRC-32C variant (the Castagnoli polynomial), which a number of storage and network formats use instead. Its benchmark was merged into the existing crc32 benchmark, so expect the call shape to mirror the existing one:",
          },
          {
            type: "code",
            language: "javascript",
            code: "const { crc32, crc32c } = require('node:zlib');\n\nconst data = Buffer.from('hello, node 26.14');\n\nconsole.log(crc32(data));  // classic CRC-32, as before\nconsole.log(crc32c(data)); // new in 26.14.0: CRC-32C",
          },
        ],
      },
      {
        heading: "The faster AbortSignal, and why it matters",
        blocks: [
          {
            type: "p",
            text: "**AbortSignal** sits under more of your code than you may think: every **fetch()** call, every **AbortSignal.timeout()**, every stream that accepts a **signal** option, and every **AbortSignal.any()** composition creates and tears down signals. Robert Nagy's change (#66789) makes that machinery cheaper. It is a performance change, not a behavioural one: the errors people search for, such as [\"AbortSignal.timeout is not a function\"](/blog/abortsignal-timeout-is-not-a-function-fix) (which comes from running an old Node, not from this release) and [\"signal is aborted without reason\"](/blog/aborterror-signal-is-aborted-without-reason-fix), mean what they meant before. Build request timeouts as our [AbortSignal.timeout and AbortSignal.any guide](/blog/abortsignal-timeout-any-request-timeouts) describes and you get the speed-up for free by upgrading.",
          },
        ],
      },
      {
        heading: "Smaller items: strip-private-modules, finalization, ESM loading",
        blocks: [
          {
            type: "list",
            items: [
              "**--experimental-strip-private-modules** is a new flag (#63869). It is experimental and the release notes give only the name, so read the CLI docs before putting it anywhere near a build.",
              "**process.finalization** now returns an unregister function when you register a handler (#66482), so cleanup hooks can be removed again instead of living until exit. The same change landed in 24.23.0.",
              "**Reapply \"module: synchronously load most ES modules\"** (#66786): the word \"reapply\" means this had landed and been backed out before. In practice it means fewer asynchronous hops when Node loads an ES module graph that does not need them, which is most of them. If you have a module whose evaluation order depended on the old async loading, this is the commit to test against.",
              "**worker: preload streams into the startup snapshot** (#66311) is a worker startup-path change; **build: enable pie on linux** (#67386) is a build-hardening change you will only notice if you inspect the binary.",
            ],
          },
        ],
      },
      {
        heading: "Node 24.23.0 'Krypton', released the same day",
        blocks: [
          {
            type: "p",
            text: "The maintenance line got its own feature minor on 30 November. 24.23.0 adds **Buffer.stringLength()** and the buffer **isLatin1** check, **http.isValidHeaderName()** and **isValidHeaderValue()**, **histogram.diff()** and **histogram.snapshot()** in perf_hooks, the same **process.finalization** unregister function, graduates **process.ref** and **process.unref** from experimental, adds **--test-coverage-include-all** to the test runner, and promotes Alpine Linux to tier 2 support. If you are on Node 24, that is your upgrade target this week, not 26.14.0.",
          },
        ],
      },
      {
        heading: "Where Node 27 is: alpha 0.2.0",
        blocks: [
          {
            type: "p",
            text: "Searches for **node 27** and **nodejs 27** keep growing, so briefly: Node 27 is still in its alpha phase. **27.0.0-alpha.0.2.0** was released on 26 November 2026, after the 0.1.0 and 0.1.1 builds we covered in [the Node 27 alpha post](/blog/nodejs-27-alpha-is-out-27-0-0-alpha-0-1-1-whats-in-it-how-to-try-it-and-why-you-should-stay-on-node-26-lts). Its notable changes: **util.TextDecoder** and **util.TextEncoder** are doc-deprecated in favour of the globals; http2 gains **writeProcessing**, a missing **setHeaders**, and callbacks on the informational header methods; **--process-timeout** graduates and its output now covers workers; **os.guessFileDescriptorType** is exposed; **node:sqlite** is marked stable and gets a **statement.columnCount** getter; and TLS renegotiation is docs-deprecated with an **allowRenegotiation** opt-in. Useful to test against, not to deploy.",
          },
        ],
      },
      {
        heading: "Should you upgrade?",
        blocks: [
          {
            type: "p",
            text: "The releases page is unambiguous about the lines: **v26 'Lithium'** is Active LTS, **v24 'Krypton'** and **v22 'Jod'** are Maintenance LTS, **v27** is Alpha, and \"Production applications should only use Active LTS or Maintenance LTS releases.\" Our [October post on Node 26 becoming LTS](/blog/nodejs-26-lts-october-2026-which-node-version-to-use-new-release-schedule) has the schedule; the decision for this release is simpler:",
          },
          {
            type: "list",
            items: [
              "**Already on 26.x:** yes, upgrade. 26.14.0 is a minor release on your line, so the semver promise is additive changes and fixes. Do it through your usual CI path: bump the Docker tag or version-manager pin, run the suite, deploy to one instance first. The ESM sync-loading reapply is the one commit worth a deliberate look if you rely on unusual module-evaluation ordering.",
              "**On 24.x:** take 24.23.0. It is on your line and carries the maintenance-line fixes. Plan the 24-to-26 move separately, as the October post describes.",
              "**On 22.x:** 22.23.5 from 11 November is still your latest. Nothing shipped for 22 on 30 November, and the line is in maintenance with its end of life approaching, so the real task is the move to 26.",
              "**Still on 26.13.1 and wondering whether this is a security release:** it is not. 26.13.1 was; 26.14.0 is the feature minor after it. There is no new CVE in these notes.",
            ],
          },
        ],
      },
      {
        heading: "What not to do",
        blocks: [
          {
            type: "p",
            text: "Do not read \"Latest Alpha\" on the releases page as an invitation. 27.0.0-alpha.0.2.0 is a prerelease: it gets replaced by the next alpha build rather than patched, it can still take semver-major changes, and the LTS support contract does not apply to it. Keep it in an allowed-to-fail CI job or a throwaway container, pin the exact alpha tag, and leave your default Node at 26. The second thing not to do is skip 26.14.0 because \"it is only a minor\": staying several minors behind makes the next security update a bigger jump than it needs to be.",
          },
          {
            type: "p",
            text: "The short version: Node 26.14.0 to run, 24.23.0 if you are on the maintenance line, 27 alpha only in CI, and the four additions worth learning this week are **fs.mkstemp()**, **subprocess.timedOut**, **mockReturnValue** in node:test and **zlib.crc32c()**.",
          },
        ],
      },
    ],
  },
  {
    slug: "nodejs-security-release-december-9-2026-is-out-26-15-0-24-24-0-22-24-0-cves-what-to-upgrade",
    title:
      "Node.js December 9, 2026 Security Release Is Out: 26.15.0, 24.24.0 and 22.24.0 Fix 17 CVEs (4 High). What to Upgrade in the Next Hour",
    description:
      "Node.js 26.15.0 LTS, 24.24.0 and 22.24.0 fix 17 CVEs, 4 high: HTTP/2 respondWithFD, TLS renegotiation, bracketed IPv6, PEM prompt DoS. Triage list and upgrade.",
    datePublished: "2026-12-13",
    readingMinutes: 8,
    content: [
      {
        blocks: [
          {
            type: "p",
            text: "Four weeks after the [November 11 security release](/blog/nodejs-security-release-november-11-2026-is-out-26-13-1-24-22-3-22-23-5-sixteen-cves-what-to-upgrade), the Node.js project shipped another on Wednesday, December 9, 2026: **Node.js 26.15.0**, **24.24.0** and **22.24.0**. Counting the entries in the announcement, they address **17 CVEs: 4 high, 12 medium and 1 low**. Several medium ones are incomplete fixes for November's CVEs, so a server patched a month ago is on the list again. Below: what to check in the next hour, the four high-severity issues in plain words, the rest as a list, and the version per line.",
          },
        ],
      },
      {
        heading: "The next hour: five questions to triage",
        blocks: [
          {
            type: "p",
            text: "Every service on 26.x, 24.x or 22.x needs the upgrade. The order depends on which of these you answer yes to:",
          },
          {
            type: "list",
            items: [
              "**Do you serve files over `node:http2` with `stream.respondWithFD()`?** An unauthenticated client can crash the process (CVE-2026-143941, high). Patch first.",
              "**Do you run a TLS server with `requestCert`, a `ca` and `rejectUnauthorized: false`, and check `socket.authorized` yourself?** A client can renegotiate to an untrusted certificate and stay authorized (CVE-2026-143942, high).",
              "**Do your clients call `https.request()` or `tls.connect()` with a bracketed IPv6 hostname such as `[::1]`?** It was matched against DNS names, not IP SANs (CVE-2026-143943, high).",
              "**Do you parse public keys or certificates supplied by users?** `crypto.createPublicKey()` and friends could block the event loop on a crafted PEM (CVE-2026-143948, high).",
              "**Do you host several hostnames with `server.addContext()` and client certificates, or run with `--permission`?** Most medium CVEs are there.",
            ],
          },
        ],
      },
      {
        heading: "What shipped on December 9, 2026",
        blocks: [
          {
            type: "p",
            text: "The announcement, \"Wednesday, December 9, 2026 Security Releases\" on the [Node.js blog](https://nodejs.org/en/blog), states that the highest severity fixed on each line is HIGH and repeats that End-of-Life versions are always affected when a security release occurs. All three were cut by @aduh95 and marked \"This is a security release.\"",
          },
          {
            type: "list",
            items: [
              "**Node.js 26.15.0 'Lithium' (LTS)**: all 17 CVEs ([downloads](https://nodejs.org/dist/v26.15.0/), [docs](https://nodejs.org/docs/v26.15.0/api/)). It follows [26.14.0](/blog/nodejs-26-14-0-lts-whats-new-fs-mkstemp-subprocess-timedout-test-runner-mockreturnvalue-crc32c-faster-abortsignal); if you looked up \"node 26.14.0\" last week, 26.15.0 is the new answer.",
              "**Node.js 24.24.0 'Krypton' (LTS)**: 16 CVEs ([downloads](https://nodejs.org/dist/v24.24.0/)). Missing: CVE-2026-143946, the Permission Model race, 26.x only.",
              "**Node.js 22.24.0 'Jod'**, the maintenance line: 15 CVEs ([downloads](https://nodejs.org/dist/v22.24.0/)). Not listed: CVE-2026-143946 and CVE-2026-143949 (`blockList`, 26.x and 24.x). Its commits also backport November's CVE-2026-123868 fix.",
            ],
          },
          {
            type: "p",
            text: "Dependency updates \"to address public vulnerabilities\" land on all lines: **llhttp** 9.5.0, **openssl** 3.5.10, **undici** (8.14.1 on 26.x, 7.30.4 on 24.x, 6.29.2 on 22.x) and **zstd** 1.6.0. 26.15.0 also bumps libffi to 3.8.2, simdjson to 5.3.0 and nbytes to 0.1.5, plus two non-CVE changes: `src: make permissions multi-threaded` and `http: re-check pending data before flushing on reused sockets`.",
          },
        ],
      },
      {
        heading: "High 1: HTTP/2 use-after-free in respondWithFD() (CVE-2026-143941)",
        blocks: [
          {
            type: "p",
            text: "When an HTTP/2 stream serves a file through `stream.respondWithFD()`, the in-flight read on the libuv thread pool refers to its `FileHandle` through a raw pointer. If the client resets the stream with RST_STREAM while that read is pending, the `FileHandle` is garbage collected and the completed read dereferences freed memory: segmentation fault. It works over TLS and cleartext HTTP/2 with default settings, from an unauthenticated client, on all three lines. Fixed by \"keep FileHandle alive during in-flight reads\" (Paolo Insogna).",
          },
          {
            type: "code",
            language: "js",
            code: "const http2 = require(\"http2\");\nconst fs = require(\"fs\");\n\nconst server = http2.createSecureServer({ key, cert });\nserver.on(\"stream\", (stream) => {\n  const fd = fs.openSync(\"./report.pdf\", \"r\");\n  // Before 26.15.0 / 24.24.0 / 22.24.0: a client RST_STREAM\n  // while this read is in flight could crash the process.\n  stream.respondWithFD(fd, { \"content-type\": \"application/pdf\" });\n});\nserver.listen(8443);",
          },
        ],
      },
      {
        heading: "High 2: TLS renegotiation keeps authorized: true (CVE-2026-143942)",
        blocks: [
          {
            type: "p",
            text: "`onServerSocketSecure()` runs on every server handshake, including TLS 1.2 renegotiation, and sets `socket.authorized` to true when the client certificate is valid, but never resets it to false when a later certificate fails. On a server with `requestCert`, a `ca` and `rejectUnauthorized: false` that checks `authorized` plus the certificate identity, a client that connects with any trusted-CA certificate can renegotiate with a certificate for another identity from an untrusted CA and still be reported as authorized: user impersonation. Fixed by \"reset authorized when renegotiating\" (Tim Perry); all three lines.",
          },
        ],
      },
      {
        heading: "High 3: bracketed IPv6 literal skips IP SAN matching (CVE-2026-143943)",
        blocks: [
          {
            type: "p",
            text: "An incomplete fix for CVE-2026-106072. `tls.checkServerIdentity()` decides whether a host is an IP with `net.isIP()`, but a bracketed literal such as `[::1]`, which is what `new URL().hostname` returns, is never recognised as an IP. It is matched against the certificate's DNS names instead of its IP SANs, so a certificate with a DNS name of `[::1]` and no IP SAN is accepted while the correct one is refused. An attacker with such a certificate, typically from a private or internal CA, can impersonate the IPv6 server to any client that passes the bracketed hostname to `https.request()` or `tls.connect()`:",
          },
          {
            type: "code",
            language: "js",
            code: "const https = require(\"https\");\n\nconst target = new URL(\"https://[::1]:8443/health\");\n// target.hostname is \"[::1]\" (brackets included).\n// Before the fix, Node matched that string against the\n// certificate's DNS names rather than its IP address SANs.\nhttps\n  .request({ hostname: target.hostname, port: 8443, path: \"/health\" }, onResponse)\n  .end();",
          },
        ],
      },
      {
        heading: "High 4: a PEM public key that makes OpenSSL prompt for a pass phrase (CVE-2026-143948)",
        blocks: [
          {
            type: "p",
            text: "When parsing `PUBLIC KEY`, `RSA PUBLIC KEY` and `CERTIFICATE` PEM data, Node passed no password callback to OpenSSL. A PEM public key with `Proc-Type: 4,ENCRYPTED` and `DEK-Info` headers made OpenSSL fall back to `PEM_def_callback()`, which prints a pass phrase prompt and synchronously reads from the terminal or stdin. Anything that hands untrusted key material to `crypto.createPublicKey()`, `crypto.verify()`, `Verify#verify()`, `crypto.publicEncrypt()`, `crypto.publicDecrypt()` or `crypto.encapsulate()` hangs whenever stdin is an idle pipe (the `child_process.spawn()` default) or a terminal is attached. `try/catch` does not help; the read never returns, and one small request hangs the process. Fixed by \"avoid prompts when parsing public PEM\" (Filip Skokan); all lines.",
          },
          {
            type: "code",
            language: "js",
            code: "const crypto = require(\"crypto\");\n\n// pemFromRequest arrives from a user, a webhook or an upload.\n// Before 26.15.0 / 24.24.0 / 22.24.0, a PEM with\n// \"Proc-Type: 4,ENCRYPTED\" + \"DEK-Info\" headers blocked here,\n// and the catch block was never reached.\ntry {\n  const key = crypto.createPublicKey(pemFromRequest);\n  crypto.verify(\"sha256\", payload, key, signature);\n} catch (err) {\n  // invalid key: reject the request\n}",
          },
        ],
      },
      {
        heading: "The 12 medium and 1 low CVEs",
        blocks: [
          {
            type: "p",
            text: "Lines affected per the announcement:",
          },
          {
            type: "list",
            items: [
              "**CVE-2026-143884** (incomplete fix for CVE-2026-123865): after a GOAWAY, nghttp2 can end a session without Node noticing; sessions and sockets leak until memory or file descriptors run out. All lines.",
              "**CVE-2026-143936** (incomplete fix for CVE-2026-123868): `maxSessionMemory` bypassed again; undrained DATA chunks were not charged. Announced for 26.x and 24.x; 22.24.0 lists the same fix.",
              "**CVE-2026-144275** (incomplete fix for CVE-2026-123871): proxy credentials still reached `ERR_PROXY_INVALID_CONFIG` messages for unparsable proxy URLs. All lines.",
              "**CVE-2026-143937**: a TLS-PSK session ticket resumes on another server socket sharing the `SecureContext` with a different `pskCallback` and no `sessionIdContext`. All lines.",
              "**CVE-2026-143938** (incomplete fix for CVE-2026-123867): `server.addContext(host, { ca: [] })` kept the default client CA instead of trusting nobody. All lines.",
              "**CVE-2026-143940**: an SNI context that sets only `crl` was skipped, so a revoked certificate was accepted. All lines.",
              "**CVE-2026-143946**: Permission Model race; `fs.readFile()`/`fs.writeFile()` with a `Buffer` path checked one copy and opened another. 26.x only.",
              "**CVE-2026-144276** (incomplete fix for CVE-2026-58040): `http.request({ protocol: 'https:', agent, checkServerIdentity })` could skip the per-request check on a reused socket. All lines.",
              "**CVE-2026-144277** (incomplete fix for CVE-2026-48934): a session from a failed identity check under `rejectUnauthorized: false` could later be resumed under `rejectUnauthorized: true` unverified. All lines.",
              "**CVE-2026-143947**: the external session cache (`'newSession'`/`'resumeSession'`) had no hostname binding, so one SNI tenant's session could resume on another. SEMVER-MINOR. All lines.",
              "**CVE-2026-143949**: a `net.Server` created with `blockList` loses it when transferred to a Worker. 26.x and 24.x.",
              "**CVE-2026-144283**: `socket.destroy()` in a `'secureConnection'` listener did not stop requests in the same read from reaching the handler. All lines.",
              "**CVE-2026-123873 (low)**: with `--permission`, `v8.setHeapSnapshotNearHeapLimit()` could write a heap snapshot outside `--allow-fs-write`. All lines.",
            ],
          },
        ],
      },
      {
        heading: "Which version to install, line by line",
        blocks: [
          {
            type: "list",
            items: [
              "**On Node 26** (Active LTS, Lithium): upgrade to **26.15.0**, the latest LTS version of Node.js in 2026.",
              "**On Node 24** (LTS, Krypton): upgrade to **24.24.0**.",
              "**On Node 22** (Jod, the maintenance line): upgrade to **22.24.0**.",
              "**On Node 20 or older**: the release schedule page lists v20 'Iron' as EOL (last updated March 24, 2026), as are v25, v23 and v18. Release lines past their EOL do not receive these fixes; the only remedy is a major upgrade, and the [Node 26 LTS post](/blog/nodejs-26-lts-october-2026-which-node-version-to-use-new-release-schedule) explains which line to pick.",
              "**On Node 27**: still an alpha, now **27.0.0-alpha.0.3.0**, also published December 9 with the same security commits. An alpha is not a production line; the [Node 27 alpha post](/blog/nodejs-27-alpha-is-out-27-0-0-alpha-0-1-1-whats-in-it-how-to-try-it-and-why-you-should-stay-on-node-26-lts) explains why Node 26 LTS is the recommendation.",
            ],
          },
        ],
      },
      {
        heading: "Upgrade commands",
        blocks: [
          {
            type: "code",
            language: "bash",
            code: "# nvm\nnvm install 26.15.0 && nvm alias default 26.15.0\n\n# fnm\nfnm install 26.15.0 && fnm default 26.15.0\n\n# volta\nvolta install node@26.15.0\n\n# Dockerfile: pin the patch version\nFROM node:26.15.0-alpine\n\n# on 24.x or 22.x: 24.24.0 / 22.24.0 instead",
          },
          {
            type: "p",
            text: "Confirm the Docker tag exists before you push, then verify what is really running in every environment:",
          },
          {
            type: "code",
            language: "bash",
            code: "node -v\n# v26.15.0, v24.24.0 or v22.24.0 -> patched\n# any other 26.x / 24.x / 22.x  -> upgrade\n# v20.x or older                 -> EOL, no fix is coming\n\n# bundled dependency versions shipped with the runtime\nnode -p \"process.versions.openssl\"   # 3.5.10 after the upgrade\nnode -p \"process.versions.undici\"\n\n# a separately installed undici in node_modules is NOT the\n# bundled one; check it on its own\nnpm ls undici",
          },
          {
            type: "p",
            text: "`npm audit` reports on `node_modules`, not the runtime, so a clean audit says nothing about these CVEs. No code changes are required; all fixes are inside Node.",
          },
        ],
      },
      {
        heading: "FAQ",
        blocks: [
          {
            type: "list",
            items: [
              "**Is Node 26 LTS, and is 26.15.0 the latest stable version of Node.js in 2026?** Yes on both: the release schedule lists v26 'Lithium' as LTS and nodejs.org shows v26.15.0 as the latest LTS.",
              "**How many CVEs does this release fix?** 17 across the three lines: 4 high, 12 medium, 1 low. 26.15.0 lists all 17, 24.24.0 lists 16, 22.24.0 lists 15.",
              "**When is Node 26 EOL?** The schedule page says LTS \"typically guarantees that critical bugs will be fixed for a total of 30 months\" and that v26 was first released May 5, 2026; it prints no exact EOL date, so check the GitHub schedule it links to.",
              "**I upgraded to 26.13.1 in November. Am I covered?** No. Four medium CVEs are incomplete fixes for November's CVE-2026-123865, 123868, 123871 and 123867; the four high ones are new. Upgrade again.",
              "**Does Node 27 get a release?** Only as 27.0.0-alpha.0.3.0. Per the schedule, from Node.js 27 the cycle becomes annual and each major moves to LTS after six months of Alpha and six months of Current. Stay on 26 for production; the authoritative source is the announcement and the [Node.js security policy](https://nodejs.org/en/security/).",
            ],
          },
        ],
      },
    ],
  },
  {
    slug: "regexp-escape-is-not-a-function-fix",
    title:
      "TypeError: RegExp.escape is not a function: why it happens (Node, browsers, TypeScript lib), the fix, and a safe fallback",
    description:
      "RegExp.escape is not a function means your runtime predates the method. The one-minute check, the upgrade path, the classic escape function and a guarded fallback.",
    datePublished: "2026-12-15",
    readingMinutes: 7,
    content: [
      {
        blocks: [
          {
            type: "p",
            text: "The one-line cause: `RegExp.escape` is a static method that escapes regex syntax characters in a string so the result can be used as a literal pattern. It is a recent addition to the language, and an engine that does not ship it has no `escape` property on `RegExp` at all, so `RegExp.escape(query)` finds `undefined` and throws `TypeError: RegExp.escape is not a function`. Your code is correct; it is running on an engine that predates the method.",
          },
          {
            type: "p",
            text: "This is a fix post in the same series as the [iterator .map fix](/blog/iterator-map-is-not-a-function-fix) and the [structuredClone fix](/blog/structuredclone-is-not-defined-fix): where the error shows up, the one-minute check, three fixes, and the detail that bites people who write their own fallback. What `RegExp.escape` is *for* is covered in the [ES2026 features post](/blog/es2026-array-fromasync-promise-try-regexp-escape) and is not repeated here.",
          },
        ],
      },
      {
        heading: "Where the error shows up",
        blocks: [
          {
            type: "list",
            items: [
              "**An older Node.js on the server.** The code works on a laptop with current Node, then throws in CI, a serverless runtime or a Docker image pinned to an older line.",
              "**An older browser.** MDN marks `RegExp.escape` as Baseline 2025, newly available: \"Since May 2025, this feature works across the latest devices and browser versions. This feature might not work in older devices or browsers.\" A public website still meets those older devices, and the error lands in your error tracker.",
              "**TypeScript, at compile time.** `Property 'escape' does not exist on type 'RegExpConstructor'` is the type-level twin: the `lib` you compile against is older than the method. Both problems can exist at once, and fixing one does not fix the other.",
            ],
          },
        ],
      },
      {
        heading: "The one-minute check",
        blocks: [
          {
            type: "p",
            text: "Do not guess from version numbers; ask the engine that threw, on the machine or container where it happened, not on your laptop.",
          },
          {
            type: "code",
            language: "js",
            code: "// shell, on the machine that threw\n// node -e \"console.log(typeof RegExp.escape)\"\n\n// in a browser console, or in code\nconsole.log(typeof RegExp.escape);\n// 'function'  -> the method exists; the error is coming from somewhere else\n// 'undefined' -> this engine does not have RegExp.escape",
          },
          {
            type: "p",
            text: "If it prints `function` and you still see the error, look for a shadowed `RegExp` (a variable or import with that name) or a different runtime than you think: a worker, an embedded engine, a test runner. If it prints `undefined`, pick a fix below.",
          },
        ],
      },
      {
        heading: "Fix 1: upgrade the runtime",
        blocks: [
          {
            type: "p",
            text: "If the failing environment is yours, move it to a current engine and keep calling `RegExp.escape`. On the server that means checking which Node line your image, CI and host actually run. The Node release schedule lists 22, 24 and 26 as the LTS lines as of December 2026 and marks 20 as end-of-life (its last update was March 2026), so a project still on 20 has bigger reasons to upgrade than this one method; the [which Node version to use](/blog/nodejs-26-lts-october-2026-which-node-version-to-use-new-release-schedule) post covers the choice. After upgrading, re-run the one-minute check on the new image.",
          },
          {
            type: "p",
            text: "In the browser you do not control the engine, so \"upgrade\" means choosing a support floor: the latest major browsers, use the method directly; older devices included, use Fix 3.",
          },
        ],
      },
      {
        heading: "Fix 2: the classic hand-written escape function",
        blocks: [
          {
            type: "p",
            text: "Before the standard method existed, nearly every codebase carried a helper like this. It puts a backslash in front of each regex syntax character so the string matches literally, and it works on every engine, which is why it is still the quickest fix when you cannot touch the runtime.",
          },
          {
            type: "code",
            language: "js",
            code: "function escapeRegExp(str) {\n  return str.replace(/[.*+?^$()|[\\]\\\\{}]/g, \"\\\\$&\");\n}\n\nconst query = \"price (USD)?\";\nconst re = new RegExp(escapeRegExp(query), \"gi\");\n\"What is the price (USD)? The price (USD) is 5.\".match(re).length; // 2",
          },
          {
            type: "p",
            text: "The character class lists `.`, `*`, `+`, `?`, `^`, `$`, `(`, `)`, `|`, `[`, `]`, `\\`, `{` and `}`, the characters that mean something inside a pattern, and the replacement `\\$&` inserts a backslash before the matched character. Note what it does **not** cover: `/`, `-`, and characters that are only special in particular positions; the next section explains why that matters.",
          },
        ],
      },
      {
        heading: "Fix 3: a guarded helper that prefers the native method",
        blocks: [
          {
            type: "p",
            text: "For code that runs on a mix of engines, use `RegExp.escape` where it exists and fall back to the hand-written function where it does not. Delete the fallback once your floor moves.",
          },
          {
            type: "code",
            language: "js",
            code: "const escapeForRegExp =\n  typeof RegExp.escape === \"function\"\n    ? (s) => RegExp.escape(s)\n    : (s) => s.replace(/[.*+?^$()|[\\]\\\\{}]/g, \"\\\\$&\");\n\n// usage is the same either way\nconst re = new RegExp(escapeForRegExp(userInput), \"i\");",
          },
          {
            type: "p",
            text: "One honest warning: the two branches are **not byte-identical**. If your code compares, logs or stores escaped strings, you will see different output on different engines. Per MDN, the native method escapes the first character with the `\\x` syntax if it is a decimal digit or ASCII letter, so `RegExp.escape(\"foo\")` returns `\\x66oo`, which stops it merging into a preceding `\\1` or `\\u000` in a bigger pattern. Regex syntax characters and the `/` delimiter get a backslash. Other punctuators such as `,`, `-`, `=`, `<`, `>`, `#`, `&`, `!`, `%`, `:`, `;`, `@`, `~`, `'`, the backtick and `\"` are escaped with `\\x` too, because a plain backslash before them is a syntax error in `u` mode. Spaces become `\\x20`, `\\n` and friends become their escape sequences, and other whitespace and lone surrogates become `\\uXXXX` escapes. The hand-written function does none of that, which is why MDN says not to re-implement the method with a `replaceAll` of your own.",
          },
          {
            type: "p",
            text: "Both branches match the input literally when the escaped string is the whole pattern or sits at a clean boundary inside one; the native version is safe in more edge positions. If you concatenate patterns in unusual places, prefer Fix 1, or the core-js or es-shims polyfill that MDN links, which installs the spec behaviour rather than an approximation.",
          },
        ],
      },
      {
        heading: "TypeScript: Property 'escape' does not exist on type 'RegExpConstructor'",
        blocks: [
          {
            type: "p",
            text: "A types problem, not a runtime one. The declaration for `RegExp.escape` lives in the newer `lib` files, so an older `lib` or `target` does not see it. Raise `lib` to `es2026` or `esnext` (or raise `target` and let `lib` follow), or add a small local declaration. The types do nothing for the runtime: an old Node still needs Fix 2 or Fix 3.",
          },
          {
            type: "code",
            language: "ts",
            code: "// tsconfig.json: let the types know about the method\n{\n  \"compilerOptions\": {\n    \"lib\": [\"esnext\", \"dom\"]\n  }\n}\n\n// or, a local declaration (regexp-escape.d.ts)\ninterface RegExpConstructor {\n  escape(str: string): string;\n}",
          },
        ],
      },
      {
        heading: "Where people actually hit it",
        blocks: [
          {
            type: "list",
            items: [
              "**Search highlighting.** Wrapping every match of a user's query in a `<mark>` tag, where the query can contain `(`, `?` or `.`. The regex is built from input, so it must be escaped; this is where front-end error trackers usually catch it.",
              "**Replace all occurrences of a literal.** `text.replace(new RegExp(needle, \"g\"), repl)` is the old global-replace idiom, and `needle` often comes from data. The modern alternative is in the next section.",
              "**Splitting on a literal delimiter.** `str.split(new RegExp(delim))` with a configurable delimiter such as `|` or `.`. A plain `str.split(delim)` already splits on the literal, so the regex is often unnecessary here.",
            ],
          },
        ],
      },
      {
        heading: "For the simple literal case, you may not need a regex at all",
        blocks: [
          {
            type: "p",
            text: "If the job is \"replace every occurrence of this exact string\", `String.prototype.replaceAll` with a string argument does it without a pattern, so there is nothing to escape. `includes`, `indexOf` and `split` with a string also treat the argument literally. Reach for a regex only for case-insensitivity, word boundaries, alternation or capture groups, and escape at that point.",
          },
          {
            type: "code",
            language: "js",
            code: "// no regex, nothing to escape\nconst out = text.replaceAll(\"price (USD)?\", \"price\");\n\n// regex needed for case-insensitive, so escape the literal part\nconst re = new RegExp(escapeForRegExp(\"price (USD)?\"), \"gi\");\nconst out2 = text.replace(re, \"price\");",
          },
        ],
      },
      {
        heading: "FAQ",
        blocks: [
          {
            type: "list",
            items: [
              "**What does `RegExp.escape is not a function` mean?** The engine running your code has no `RegExp.escape` static method, so the lookup gives `undefined` and the call throws. It is a runtime-age problem, not a bug in your call.",
              "**Does Node.js have `RegExp.escape`?** Current lines do, older ones do not. Rather than trusting a version table, run `node -e \"console.log(typeof RegExp.escape)\"` on the machine that threw; `function` means yes.",
              "**How do I escape a regex string in JavaScript without `RegExp.escape`?** Use the classic helper: `str.replace(/[.*+?^$()|[\\]\\\\{}]/g, \"\\\\$&\")`. It backslash-escapes the syntax characters and works on every engine; wrap it in a guard that prefers `RegExp.escape` when available.",
              "**Why does TypeScript say `Property 'escape' does not exist on type 'RegExpConstructor'`?** Your `lib` setting predates the method. Raise `lib` to `es2026` or `esnext`, or add a one-line declaration to `RegExpConstructor`. This fixes the types only; the runtime still needs the method or a fallback.",
              "**Is the hand-written escape the same as `RegExp.escape`?** No. The native method also `\\x`-escapes a leading letter or digit, punctuators such as `-` and `,`, whitespace and lone surrogates, so its output is safe in more positions inside a larger pattern. Both match literally in the common case. For exact spec output everywhere, use the core-js or es-shims polyfill that MDN links.",
            ],
          },
        ],
      },
    ],
  },
  {
    slug: "nodejs-26-15-1-critical-json-parse-vulnerability-cve-2026-143945-who-is-affected-why-try-catch-does-not-help-how-to-upgrade",
    title:
      "Node.js 26.15.1 Fixes a Critical JSON.parse Vulnerability (CVE-2026-143945): Who Is Affected, Why try/catch Does Not Help, and How to Upgrade Today",
    description:
      "Node 26.15.1 fixes CVE-2026-143945, a critical JSON.parse memory corruption in every earlier 26.x. Node 22 and 24 are not affected. How to check and upgrade.",
    datePublished: "2026-12-20",
    readingMinutes: 7,
    content: [
      {
        blocks: [
          {
            type: "p",
            text: "On Thursday, December 17, 2026, the Node.js project shipped **Node.js 26.15.1** as a regular LTS release, then published a vulnerability notice saying that it fixes a **critical memory corruption bug in JSON.parse() (CVE-2026-143945)** affecting every earlier release of the 26.x line. The bug is in V8 14.6, the JavaScript engine bundled with Node 26; the V8 team had already fixed it upstream, and 26.15.1 backports that fix. Per the notice, a remote, unauthenticated attacker who can send JSON to a Node.js 26 application can crash the process and, as demonstrated to the project, run arbitrary code on the server.",
          },
          {
            type: "p",
            text: "Node 24 and Node 22 are not affected. If you run Node 26, upgrade to 26.15.1 or later today. This post follows the [December 9 security release post](/blog/nodejs-security-release-december-9-2026-is-out-26-15-0-24-24-0-22-24-0-cves-what-to-upgrade): who is affected, why a SyntaxError you already catch is still dangerous, how to check and upgrade, and what to do if you cannot upgrade today.",
          },
        ],
      },
      {
        heading: "Who is affected",
        blocks: [
          {
            type: "p",
            text: "From the notice's affected-versions list:",
          },
          {
            type: "list",
            items: [
              "**Node.js 26.0.0 to 26.15.0: affected.** \"Node.js 26, up to 26.15.0, is affected. The fix is available in 26.15.1.\" That includes 26.15.0, the December 9 security release, so having patched ten days ago does not cover you.",
              "**Node.js 26.15.1 and later: fixed.**",
              "**Node.js 24.x: not affected.** It ships an older V8 without the affected code; the notice says no action is needed.",
              "**Node.js 22.x: not affected.** Same reason, same no-action.",
              "**Node.js 27 alpha: affected up to 27.0.0-alpha.0.3.0; fixed in 27.0.0-alpha.0.4.0**, also published December 17.",
            ],
          },
        ],
      },
      {
        heading: "Why this one is different: a SyntaxError that leaves corrupted memory",
        blocks: [
          {
            type: "p",
            text: "Most JSON bugs are input-validation bugs: bad input, an exception, a 400, done. This is not that. Per the notice, when JSON.parse() rejects certain deeply nested, malformed documents, the V8 14.6 parser leaves internal state in an inconsistent condition. **The call throws a SyntaxError as expected, but the process continues to run with corrupted memory.** The damage is done before your catch block runs.",
          },
          {
            type: "p",
            text: "The notice is explicit: \"Catching the error does not help. An application that wraps JSON.parse() in try / catch, or that relies on a framework's JSON body parser, is still affected.\" Express's JSON middleware, Fastify's default body parser, a webhook receiver, a queue consumer parsing message bodies: all of them call JSON.parse() on attacker-supplied bytes and catch the error. This is exactly the affected pattern:",
          },
          {
            type: "code",
            language: "js",
            code: "// Looks safe. On Node 26.0.0 - 26.15.0 it is not.\napp.post(\"/api/items\", (req, res) => {\n  let body;\n  try {\n    body = JSON.parse(req.rawBody);\n  } catch (err) {\n    // A crafted document throws here as expected...\n    return res.status(400).json({ error: \"invalid JSON\" });\n    // ...but V8's parser state is already corrupted.\n  }\n  res.json({ received: body });\n});",
          },
          {
            type: "p",
            text: "Two impacts are listed. **Denial of service:** the process crashes. **Remote code execution:** \"a working exploit against an official Node.js 26.15.0 binary running a minimal HTTP application was reported to the project and reproduced by the Node.js security team.\"",
          },
        ],
      },
      {
        heading: "The conditions the reported exploit needed",
        blocks: [
          {
            type: "p",
            text: "The notice says the exploit does not work against every application; in the project's tests it needed all of the following:",
          },
          {
            type: "list",
            items: [
              "\"An endpoint that sends the parsed JSON back in its response, as is or wrapped in another object, so that the attacker controls the size of the response.\"",
              "\"The exact Node.js binary the exploit was written for. It has to be adapted for any other build.\"",
              "\"A connection that reaches Node.js without an HTTP reverse proxy in between. With nginx in front of the application, the exploit did not work.\"",
            ],
          },
          {
            type: "p",
            text: "Read the next sentence before you relax: \"These conditions describe the exploit we received and are not a guarantee. Applications that do not meet them, including those behind nginx, can still be crashed, and other ways to exploit the same memory corruption may exist. Upgrading is the only fix.\" Echoing request bodies back is routine in CRUD APIs.",
          },
        ],
      },
      {
        heading: "Why it was announced after the release",
        blocks: [
          {
            type: "p",
            text: "The project says the full security impact was confirmed only after the regular 26.15.1 release was prepared, and it published the notice so that users treat 26.15.1 as a security update rather than a patch for after the holidays. It also apologises for the timing: it does not usually publish security patches on a Thursday or Friday, nor close to holidays, but this issue is rated critical, so it did not wait. You would not have spotted it from the changelog: the 26.15.1 release notes have no notable-changes section, and the fix sits among 204 commits as **deps: V8: cherry-pick c00d450dc609 (pthier) #68338**.",
          },
        ],
      },
      {
        heading: "How to check your version",
        blocks: [
          {
            type: "p",
            text: "Check where traffic is actually served, not on your laptop, and in every environment: CI runners, serverless functions, workers and sidecars.",
          },
          {
            type: "code",
            language: "bash",
            code: "node -v\n# v26.15.1 or later        -> fixed\n# v26.0.0 through v26.15.0 -> upgrade now\n# v24.x or v22.x           -> not affected by CVE-2026-143945\n\n# the V8 build bundled with that binary\nnode -p process.versions.v8\n\n# a Docker image is only as new as its last pull\ndocker run --rm node:26 node -v\ndocker run --rm node:26-alpine node -v",
          },
          {
            type: "p",
            text: "A floating tag such as **node:26** or **node:26-alpine** pulled before December 17 still holds the old binary until you pull again, and a running container keeps the binary it started with. The notice's recommended action: restart every Node.js process after upgrading, including long-running services and containers built from older base images.",
          },
        ],
      },
      {
        heading: "How to upgrade",
        blocks: [
          {
            type: "p",
            text: "No code changes are needed; the fix is inside the runtime. **npm audit** says nothing about it, because it reports on node_modules, not on Node itself.",
          },
          {
            type: "code",
            language: "bash",
            code: "# nvm\nnvm install 26.15.1 && nvm alias default 26.15.1\n\n# fnm\nfnm install 26.15.1 && fnm default 26.15.1\n\n# volta\nvolta install node@26.15.1\n\n# Dockerfile: pin the patch version, then rebuild and redeploy\nFROM node:26.15.1-alpine\n\n# .nvmrc / .node-version\n26.15.1\n\n# CI matrix (GitHub Actions style): replace 26 or 26.x with the patch\nnode-version: 26.15.1",
          },
          {
            type: "p",
            text: "Set a floor in package.json so a stale machine fails loudly instead of running the old binary, then restart the processes:",
          },
          {
            type: "code",
            language: "json",
            code: "{\n  \"engines\": {\n    \"node\": \">=26.15.1\"\n  }\n}",
          },
        ],
      },
      {
        heading: "If you cannot upgrade today",
        blocks: [
          {
            type: "p",
            text: "The notice offers no workaround: \"Upgrading is the only fix.\" What follows **reduces exposure; it does not fix the bug**.",
          },
          {
            type: "list",
            items: [
              "**Keep a reverse proxy in front.** The reported exploit did not work with nginx in between; the process can still be crashed.",
              "**Stop echoing parsed bodies back.** The reported exploit needed an endpoint that returns the parsed JSON. Returning an id or a status removes that one condition.",
              "**Reject deeply nested or oversized JSON before it reaches JSON.parse().** A body-size limit at the proxy plus a cheap nesting pre-check on the raw string keeps the documents the notice describes away from the parser. The check must not itself call JSON.parse().",
            ],
          },
          {
            type: "code",
            language: "js",
            code: "// Rough nesting depth of a raw JSON string, without parsing it.\nfunction roughDepth(raw) {\n  let depth = 0, max = 0, inString = false;\n  for (let i = 0; i < raw.length; i++) {\n    const ch = raw[i];\n    if (inString) {\n      if (ch === \"\\\\\") i++;\n      else if (ch === \"\\\"\") inString = false;\n      continue;\n    }\n    if (ch === \"\\\"\") inString = true;\n    else if (ch === \"{\" || ch === \"[\") {\n      depth++;\n      if (depth > max) max = depth;\n    } else if (ch === \"}\" || ch === \"]\") depth--;\n  }\n  return max;\n}\n\n// before parsing: pick a limit your real payloads never reach\nif (raw.length > 1_000_000 || roughDepth(raw) > 32) {\n  // respond 400 and do NOT call JSON.parse(raw)\n}",
          },
          {
            type: "p",
            text: "Framework body parsers run before your handler, so the pre-check has to run as raw-body middleware or at the proxy, not inside a route. All of this is a holding pattern while the upgrade goes through.",
          },
        ],
      },
      {
        heading: "Node 22 vs Node 26 right now",
        blocks: [
          {
            type: "p",
            text: "The Node.js releases page, as of December 20, lists three LTS lines: **v26 'Lithium'** (first released May 5, 2026, last updated December 17, 2026), **v24 'Krypton'** and **v22 'Jod'** (both last updated December 7, 2026). v27 is an alpha; v25, v23 and v20 are EOL. The page says LTS typically guarantees critical bug fixes for a total of 30 months and prints no exact end dates, so check the GitHub schedule it links to. nodejs.org shows **v26.15.1 as the Latest LTS**, the answer to \"latest LTS version of Node.js in 2026\".",
          },
          {
            type: "p",
            text: "This bug is not a reason to downgrade. Node 22 is the oldest LTS line, and moving two majors back trades a patch-level upgrade for an API and language regression. The fix is a patch release within 26: go from 26.x to 26.15.1. The [which Node version to use post](/blog/nodejs-26-lts-october-2026-which-node-version-to-use-new-release-schedule) still applies for new projects, and [26.14.0](/blog/nodejs-26-14-0-lts-whats-new-fs-mkstemp-subprocess-timedout-test-runner-mockreturnvalue-crc32c-faster-abortsignal) shows what the 26 line keeps adding.",
          },
        ],
      },
      {
        heading: "FAQ",
        blocks: [
          {
            type: "list",
            items: [
              "**Is Node.js 26.15.1 a security release?** It shipped on December 17 as a regular release; the project then published a vulnerability notice asking users to treat it as a security update. Apply it like one.",
              "**Does wrapping JSON.parse() in try/catch protect me?** No. Per the notice, the SyntaxError is thrown as expected but the process keeps running with corrupted memory. Framework JSON body parsers are affected for the same reason.",
              "**Am I safe behind nginx?** Safer, not safe. The reported exploit did not work with nginx in front, but the notice says such applications can still be crashed and other exploitation paths may exist.",
              "**Is Node 22 or Node 24 affected by CVE-2026-143945?** No. Both ship older V8 versions without the affected code; no action is needed on those lines.",
              "**What is the latest LTS version of Node.js in December 2026?** 26.15.1. The 27 line is at 27.0.0-alpha.0.4.0 and is not a production line. The next notice will appear on the [Node.js security](https://nodejs.org/en/security/) page and the nodejs-sec mailing list.",
            ],
          },
        ],
      },
    ],
  },
  {
    slug: "typescript-7-1-released-whats-new-import-attributes-in-ambient-modules-source-phase-imports-target-es2026-new-api-and-how-to-upgrade",
    title:
      "TypeScript 7.1 Is Released: What's New (Import Attributes in Ambient Modules, Source Phase Imports, --target es2026, the New API) and How to Upgrade",
    description:
      "TypeScript 7.1 shipped on December 17, 2026. What's new since the beta and RC: import attributes in ambient modules, source phase imports, es2026, the API.",
    datePublished: "2026-12-21",
    readingMinutes: 7,
    content: [
      {
        blocks: [
          {
            type: "p",
            text: "**TypeScript 7.1 is out.** Daniel Rosenwasser announced the stable release on the TypeScript blog on **December 17, 2026**, eight weeks after the beta we covered in the [TypeScript 7.1 beta post](/blog/typescript-7-1-beta-whats-new-source-phase-imports-target-es2026-content-mappers-preview-api) and two weeks after the release candidate of December 4. If you were searching for the TypeScript 7.1 release date, that is it: the announcement closes with \"TypeScript 7.1 is now officially stable and ready for use in all your projects\", and a plain install gets it.",
          },
          {
            type: "code",
            language: "bash",
            code: "npm install -D typescript\nnpx tsc -v",
          },
        ],
      },
      {
        heading: "What's new since the beta and RC",
        blocks: [
          {
            type: "p",
            text: "The announcement has a section with that exact title. Since the beta: better speed and memory usage, improved API functionality, \"more powerful features and defaults for content mapper packages\", a new `--disableDynamicImportExtensionRewriting` option, and an experimental WebAssembly package. Since the RC the changes are documentation: expanded docs and examples for the API and content mappers, plus a demo video in VS Code. Everything about 7.1 below comes from that announcement.",
          },
          {
            type: "list",
            items: [
              "**Import attributes in ambient modules** is the first feature the announcement lists; the beta post only previewed the syntax. Details in the next section.",
              "**`--disableDynamicImportExtensionRewriting`.** With `--rewriteRelativeImportExtensions` on, TypeScript emits a runtime helper to rewrite extensions in non-literal dynamic `import()` and `require()` calls. That helper cannot reliably handle paths when a content mapper sets an output extension and filters included files, so that combination now errors. The new flag drops the helper while keeping static rewriting; you then own the path's correctness at runtime.",
              "**Experimental WebAssembly (wasip1) support.** `@typescript/typescript-wasip1-wasm` ships `lib/tsc.wasm`, usable as a library for API access or as a WASI command for the `tsc` CLI and LSP server under wasmtime, wasmer or wazero. It also lets 7.1 run in the TypeScript Playground and, experimentally, VS Code for the web.",
              "**Performance.** The `--noEmit` numbers with four checker threads, 7.0 to 7.1: bluesky 3.97 s to 3.3 s, mui-docs 19.1 s to 8.77 s (2.2x), sentry 17.5 s to 12.8 s, vscode 19.4 s to 14.9 s. Memory falls 26.6% to 49.2% on the same codebases.",
            ],
          },
        ],
      },
      {
        heading: "Import attributes in ambient module declarations",
        blocks: [
          {
            type: "p",
            text: "Import attributes are the `with { type: \"json\" }` metadata on an import; the runtime, not the extension, decides how the module is interpreted. Browsers accept `type: \"css\"` and hand back a `CSSStyleSheet`; proposals add `type: \"text\"` (a string) and `type: \"bytes\"` (a `Uint8Array`). The old workaround, `declare module \"*.css\"`, ignores the attribute: forget the `with` clause and TypeScript stays quiet while the runtime does not. In 7.1 the declaration carries the attribute:",
          },
          {
            type: "code",
            language: "ts",
            code: "declare module \"*\" with { type: \"css\" } {\n  const content: CSSStyleSheet;\n  export default content;\n}\ndeclare module \"*\" with { type: \"text\" } {\n  const content: string;\n  export default content;\n}\ndeclare module \"*\" with { type: \"bytes\" } {\n  const content: Uint8Array;\n  export default content;\n}",
          },
          {
            type: "p",
            text: "You now get an error for an import missing the required attribute, and the correct type for the one you used. Two caveats: matching imports are not validated against files on disk, and the declarations are not in the built-in libraries; libraries are asked not to publish them, end users declare them in their own projects. The [JSON modules post](/blog/json-modules-import-attributes) is the related reading.",
          },
        ],
      },
      {
        heading: "Source phase imports",
        blocks: [
          {
            type: "p",
            text: "In the beta, now stable. `import source` returns a module after it has been parsed and analysed but before its imports load or any code runs: an `AbstractModuleSource`, a new global in `lib.esnext.d.ts`. Only default imports can take the `source` modifier. For WebAssembly the object is a `WebAssembly.Module` that goes straight into `WebAssembly.instantiate`; recent Node.js versions already support this. `import.source()` is the dynamic form.",
          },
          {
            type: "code",
            language: "ts",
            code: "import source SuperFastThing from \"./super-fast-thing.wasm\";\n\nconst instance = await WebAssembly.instantiate(SuperFastThing, {\n  // imports\n});\n\nconst again = await import.source(\"./super-fast-thing.wasm\");\nconsole.log(SuperFastThing === again); // true: identity is retained",
          },
          {
            type: "p",
            text: "Identity is retained, so sources work as `Map` and `Set` keys. You need `--module esnext`, `nodenext` or `preserve`, plus `esnext` in `--lib` or as the `--target`. A source import of a JavaScript file is typed but, per the announcement, you cannot do much with it yet.",
          },
        ],
      },
      {
        heading: "--target es2026 and the new esnext methods",
        blocks: [
          {
            type: "p",
            text: "`es2026` is a stable `--target` and `--lib` value. Only the lib additions are significant: declarations were added, or moved out of `esnext`, as these stabilised in ECMAScript 2026.",
          },
          {
            type: "list",
            items: [
              "`Math.sumPrecise()`",
              "`Iterator.concat()`",
              "`JSON.rawJSON()` and a `JSON.parse()` overload for parsing with original text",
              "`Error.isError()`",
              "`Map.prototype.getOrInsert()` and `getOrInsertComputed()`, and the same pair on `WeakMap.prototype`",
              "`Uint8Array.prototype.toBase64()`, `setFromBase64()`, `toHex()`, `setFromHex()`, plus `Uint8Array.fromHex()` and `Uint8Array.fromBase64()`",
              "`Array.fromAsync()`",
            ],
          },
          {
            type: "p",
            text: "Beyond ES2026, `--lib esnext` now types `Promise.allKeyed` and `Promise.allSettledKeyed`, `Iterator.zip` and `Iterator.zipKeyed`, and `Iterator.prototype.chunks`, `join` and `includes`. The target changes types and downlevelling only; the runtime still has to ship the method, which is why [Array.fromAsync is not a function](/blog/array-fromasync-is-not-a-function-fix) and [Iterator.map is not a function](/blog/iterator-map-is-not-a-function-fix) keep appearing in searches.",
          },
        ],
      },
      {
        heading: "The TypeScript 7.1 API entry points",
        blocks: [
          {
            type: "p",
            text: "The beta post called it the preview API; the announcement now calls it the \"TypeScript 7.1 API\", organised into entry points rather than one monolithic module:",
          },
          {
            type: "list",
            items: [
              "`typescript/sync`: a synchronous compiler client with compiler options, type-checker and program APIs.",
              "`typescript/async`: a `Promise`-based equivalent of the sync client.",
              "`typescript/fs`: request-scoped full and layered filesystems (`createFileSystem`, `createFileSystemWithLib`, `createFileSystemLayer`, `createFileSystemFromSnapshot`).",
              "`typescript/ast`: syntax tree node types and enums such as `SyntaxKind` and `ScriptTarget`.",
              "`typescript/ast/is`: node type guards.",
              "`typescript/ast/factory`: `create*` and immutable `update*` functions.",
              "`typescript/wasm`: the experimental WebAssembly (wasip1) entry point, when `@typescript/typescript-wasip1-wasm` is installed.",
            ],
          },
          {
            type: "code",
            language: "ts",
            code: "import { API } from \"typescript/sync\";\n\nusing api = new API();\nconst parsed = api.parseCommandLine(process.argv.slice(2));\nusing program = api.createProgram(parsed.fileNames, parsed.options);\n\nconst diagnostics = [\n  ...program.getGlobalDiagnostics(),\n  ...program.getProgramDiagnostics(),\n  ...program.getSyntacticDiagnostics(),\n  ...program.getSemanticDiagnostics(),\n];\nprogram.emit(); // respects noEmitOnError",
          },
          {
            type: "p",
            text: "`API`, `Program` and `Snapshot` instances are `Disposable`: TypeScript keeps memory on the Go side for them, so declare them with `using` or call `api.close()` / `program.dispose()`. Like the official example, this does not read `tsconfig.json` or support `--project`. Incremental work goes through `api.createSnapshot` and `snapshot.update()`; `program.emitToString()` emits without touching a file system. Content mappers, which make Volar's model first-class for `.vue`, `.astro`, `.svelte`, MDX and CSS-module files, are registered under `contentMappers` in `tsconfig.json` and need `tsc --runExternalCode`; the beta post has the config.",
          },
        ],
      },
      {
        heading: "How to upgrade from the beta, the RC or 6.x",
        blocks: [
          {
            type: "list",
            items: [
              "**Install stable.** `npm install -D typescript@latest` moves a `beta`- or `rc`-pinned project onto 7.1; confirm with `npx tsc -v`.",
              "**Check `target` and `lib`.** If you used `esnext` only to type `Array.fromAsync` or `Error.isError`, `es2026` now covers them; keep `esnext` for source phase imports and the new `Promise` and `Iterator` methods. Delete hand-written `.d.ts` files for any of these.",
              "**Run `tsc` and read the new errors.** The \"Notable Behavioral Changes\" section lists two: regenerated DOM types in `lib.d.ts`, and stronger checks on distributive type parameters (below).",
              "**Content mappers.** The CLI needs `--runExternalCode`; VS Code needs workspace trust plus the content mapper permission, and `js/ts.contentMappers.enabled` switches the feature off.",
              "**From 6.x.** The announcement only restates that TypeScript 7 \"often achieved somewhere around 10x the performance of TypeScript 6\"; the beta post covers keeping `@typescript/typescript6` alongside for tooling that still needs the old API.",
            ],
          },
        ],
      },
      {
        heading: "The behaviour change to watch: distributive type parameters",
        blocks: [
          {
            type: "p",
            text: "Inside a distributive conditional type, `T` in each branch is now a new type parameter that is a subtype of the original and unrelated to other types constrained to it. The announcement's example uses a `Show<A extends number, B extends A>` helper in the false branch of `A extends B ? never : Show<A, B>`: with `Issue<0 | 1, 0>`, distribution leaves `A` as `1` while `B` is `0`. 7.1 reports:",
          },
          {
            type: "code",
            language: "text",
            code: "error: Type 'B' does not satisfy the constraint 'A'.\n  'B' is only assignable to the non-distributed 'A', but 'A' has been distributed here.",
          },
          {
            type: "p",
            text: "Fixes: remove the constraint if it was not doing real work, or add conditional checks inside the branch. Type-level libraries with recursive helpers are the usual casualty; application code rarely notices.",
          },
        ],
      },
      {
        heading: "Should you upgrade now?",
        blocks: [
          {
            type: "p",
            text: "For an application on 7.0, yes: it is stable, measurably faster and lighter, and the lib additions remove hand-written declarations. Hold for a sprint if your build depends on tooling that has not moved to the new API entry points, if you have heavy distributive conditional types you have not run through 7.1 in a branch, or if you need the WebAssembly build, which is experimental. If you run TypeScript directly in Node rather than through `tsc`, the [type-stripping guide](/blog/run-typescript-in-nodejs-natively-type-stripping-guide) shows how little of this touches you. Next, per the announcement, is 7.2 with \"a strong emphasis on unlocking improvements in build speed and memory efficiency\".",
          },
        ],
      },
      {
        heading: "FAQ",
        blocks: [
          {
            type: "list",
            items: [
              "**When was TypeScript 7.1 released?** December 17, 2026, announced by Daniel Rosenwasser. The beta was October 20 and the RC December 4.",
              "**Is TypeScript 7.1 stable?** Yes. `npm install -D typescript` installs it; the announcement calls it \"officially stable and ready for use in all your projects\".",
              "**What's new in TypeScript 7.1?** Import attributes in ambient module declarations, source phase imports, a stable `--target es2026`, new `esnext` lib methods, the multi-entry-point API, content mappers, an experimental wasip1 build, and a long list of performance work.",
              "**Does TypeScript 7.1 break anything?** Two notable behavioural changes: regenerated DOM types in `lib.d.ts`, and stricter checking of distributive type parameters, which can turn accepted type-level code into an error.",
              "**What comes after 7.1?** TypeScript 7.2, focused on build speed and memory efficiency, with an iteration plan promised in the coming weeks.",
            ],
          },
        ],
      },
    ],
  },
  ...appPosts,
  ...mcpGuides,
];

export const getAllPosts = () =>
  posts
    .slice()
    .sort((a, b) => (a.datePublished < b.datePublished ? 1 : -1));

export const getPostBySlug = (slug) =>
  posts.find((p) => p.slug === slug) || null;
