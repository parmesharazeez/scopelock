export const sample =
  "I need a modern website for my clothing brand with online ordering. Budget around ₹20,000. Can we launch ASAP?";
export const sampleReply =
  "WhatsApp only. Include the shirt and size in the message. No online payments. I’ll send photos and descriptions for all 12 shirts.";
export const keys = [
  "project",
  "feature",
  "budget",
  "date",
  "style",
  "flow",
  "size",
  "content",
] as const;
export type Key = (typeof keys)[number];
export const states = ["Confirmed", "Unclear", "Missing"] as const;
export type Status = (typeof states)[number];
export type Finding = {
  status: Status;
  value: string;
  source: string;
  quote: string;
  reason: string;
  manual?: boolean;
  conflict?: string;
  options?: { value: string; quote: string }[];
};
export type Findings = Record<Key, Finding>;
export type Analysis = { items: Findings; exclusions: string[] };
export const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
export const sentences = (s: string) =>
  s
    .split(/(?<!\b[Rr][Ss]\.)(?<=[.!?])\s+|\n+/)
    .map((t) => t.trim())
    .filter(Boolean);
const maybe =
  /\b(maybe|might|possibly|considering|not sure|perhaps|unsure|optional|tbd|undecided|tentative|ideally|if possible|could add|or)\b/i;
const negative =
  /\b(no|never|not|without|don['’]t|won['’]t|can['’]t|isn['’]t|exclude[ds]?|avoid|skip|unnecessary|except|remove)\b/i;
const end = (s: string) => s.replace(/[.!?]+$/, "");
const date =
  /\b(?:\d{1,2}(?:st|nd|rd|th)?[ -])?(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)(?:[ -]\d{1,2}(?:st|nd|rd|th)?)?(?:(?:,? |-)\d{4})?\b|\b(?:\d{4}[-/]\d\d?[-/]\d\d?|(?:in |within )?\d+(?:\s*(?:[-–]|to)\s*\d+)? (?:days?|weeks?|months?)|\d\d?[/-]\d\d?(?:[/-]\d{2,4})?|asap|soon(?:est)?|urgent(?:ly)?|quickly|tomorrow|next (?:week|month)|(?:mon|tues|wednes|thurs|fri|satur|sun)day)\b/gi;
// A currency can qualify either end of a range. Keep the full phrase for
// the source highlight, without absorbing a following count such as “and 5 pages”.
const amount = String.raw`\d+(?:[,.]\d+)*`;
const currency = String.raw`(?:[₹$€£]|rs\.?|inr|usd|eur|gbp)\s*`;
const suffix = String.raw`(?:\s?(?:k|lakhs?|rupees|dollars|inr|usd|eur|gbp)\b)`;
const qualifier = String.raw`(?:(?:around|about|roughly|approx\.?|under|up to|max|between|below)\s+)?`;
const joinRange = String.raw`\s*(?:[-–]|to|and(?=\s*(?:${currency}|${amount}${suffix})))\s*`;
const price = new RegExp(
  [
    // “between ₹10,000 and 15,000” shares the first currency.
    String.raw`between\s+${currency}${amount}${suffix}?\s+and\s+(?:${currency})?${amount}${suffix}?`,
    String.raw`${qualifier}${currency}${amount}${suffix}?(?:${joinRange}(?:${currency})?${amount}${suffix}?)?`,
    String.raw`${qualifier}\b${amount}${suffix}?${joinRange}(?:${currency})?${amount}${suffix}`,
    String.raw`${qualifier}\b${amount}${suffix}`,
  ].join("|"),
  "gi",
);
const types =
  /\b(?:(?:portfolio|business|e-?commerce|restaurant|corporate|booking|blog|marketing|wedding|travel|mobile|web|clothing|agency|personal|real estate|fitness|photography|one[- ]page|school|company|shopify|wordpress) )?(?:website|web site|site|landing page|online (?:store|shop)|webstore|app|dashboard|platform|portal|webshop|marketplace|portfolio|blog)\b(?: for (?:my |our |a |an |the )?(?!\d)[\p{L}][\p{L}\p{M}&'-]*(?: (?:brand|agency|business|company|shop|store|studio|clinic|firm|salon|practice|service|startup|restaurant|cafe|bakery))?)?/iu;
const features =
  /\b(?:online order(?:s|ing)?|order(?:s|ing)? online|order(?:s|ing)? (?:via|through|on|by) whatsapp|online (?:store|shop)|e-?commerce|sell (?:online|products)|(?:online |appointment |table |class |room |event )?(?:bookings?|reservations?)|book (?:appointments?|a table|classes|rooms?)|(?:contact|inquiry|enquiry|lead|registration|signup|sign-up|quote|request) form|contact page|portfolio gallery|(?:image |photo )?gallery|newsletter|live chat|product (?:catalogue?|listing)|shopping cart|checkout|online payment[s]?|user accounts?|login|blog|search|subscriptions?|menu|donations?)\b/i;
const method =
  /\b(?:upi|whats\s?app(?: only)?|(?:stripe|razorpay|paypal)(?: checkout)?|(?:website |online |on[- ]site )?checkout|(?:pay|payments?) online|online payments?|cash on delivery|(?:google|outlook) calendar|calendly|(?:by |via )?(?:phone|email) only|(?:contact|enquiry|inquiry) form|live availability)\b/gi;
const qty =
  /\b(?:about |around |roughly |up to |over )?\d+(?:,\d+)*(?:\s*(?:[-–]|to)\s*\d+)?[- ](?:products?|items?|shirts?|t-shirts?|dresses|skus?|designs?|pages?|screens?|offerings?|services?|classes|rooms?|photos?|images?|locations?|sections?|courses?|listings?|pieces?|styles?|shoes|posts?|projects?|meals?|dishes|packages?|books?)\b/i;
const allCounts = new RegExp(qty.source, "gi");
const range = /\d\s*(?:[-–]|to)\s*\d/i;
const duration = /\b(?:days?|weeks?|months?)$/i;
const assets =
  /\b(?:photos?|images?|pictures?|descriptions?|content|copy|text|assets|logos?|photography|branding|videos?)\b/i;
const supplier =
  /\b(?:provide|send|supply|write|deliver|share|prepare|have|ready|create|give|handle|from us|provided|supplied|available|bring|you do|will do)\b/i;
const design =
  /\b(?:modern|minimalist|minimal|simple|clean|premium|sleek|professional|bold|luxury|elegant|colorful|colourful|stylish|beautiful|contemporary|trendy|fresh|cool|nice|user-friendly|dark mode|black and white|bright|vibrant)\b/i;

// Match an exclusion to a concrete commitment without treating every
// ordering or booking request as a request for online payments.
const paymentMethod =
  /\b(?:checkout|online payments?|payments? online|pay online|stripe|razorpay|paypal|upi|payment gateway)\b/i;
const checkoutBan =
  /\b(?:checkout|online payments?|payments? online|pay online|payment gateway|no payments?)\b/i;
const terms = (s: string) =>
  s
    .toLowerCase()
    .replace(/whats\s+app/g, "whatsapp")
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();
const specificTerm =
  /\b(?:stripe|paypal|razorpay|upi|whatsapp|calendly|login|blog|bookings?|reservations?|shopping cart|contact form|newsletters?|online ordering)\b/g;
export function conflictingExclusion(value: string, exclusions: string[]) {
  const phrase = terms(value);
  if (!phrase) return;
  const topics = (phrase.match(specificTerm) ?? []).map((t) =>
    t.replace(/s$/, ""),
  );
  return exclusions.find((exclusion) => {
    const ban = terms(exclusion);
    if ((" " + ban + " ").includes(" " + phrase + " ")) return true;
    if (paymentMethod.test(value) && checkoutBan.test(exclusion)) return true;
    return ban
      .match(specificTerm)
      ?.some((t) => topics.includes(t.replace(/s$/, "")));
  });
}
export function reconcileExclusions({ items, exclusions }: Analysis): Analysis {
  const next = { ...items };
  for (const key of ["project", "feature", "flow"] as const) {
    const current = items[key];
    const conflict = conflictingExclusion(current.value, exclusions);
    if (conflict && current.status !== "Missing") {
      next[key] = {
        ...current,
        status: "Unclear",
        conflict,
        reason:
          "The client also excluded this work. Check both instructions before confirming.",
      };
    } else if (current.conflict && !conflict) {
      next[key] = {
        ...current,
        conflict: undefined,
        reason:
          current.status === "Confirmed"
            ? ""
            : "The exclusion has changed. Confirm this decision with the client.",
      };
    }
  }
  return { items: next, exclusions };
}

const monthNames = [
  "jan",
  "feb",
  "mar",
  "apr",
  "may",
  "jun",
  "jul",
  "aug",
  "sep",
  "oct",
  "nov",
  "dec",
];
const invalidDate =
  "This calendar date is invalid. Ask for the intended launch date.";

function calendarWarning(month: number, day: number, year?: string) {
  // Use a leap year when the year is unspecified. February 29 may be valid.
  const fullYear = year ? Number(year) + (year.length === 2 ? 2000 : 0) : 2000;
  const limit = new Date(Date.UTC(fullYear, month, 0)).getUTCDate();
  return month < 1 || month > 12 || day < 1 || day > limit ? invalidDate : "";
}
function dateWarning(d: string, part: string) {
  if (duration.test(d) && range.test(d))
    return "Confirm a launch date for this time range.";
  const iso = d.match(/^(\d{4})[-/](\d\d?)[-/](\d\d?)$/);
  const numeric = d.match(/^(\d\d?)[/-](\d\d?)(?:[/-](\d{2,4}))?$/);
  const named = d.match(
    /^(?:(\d{1,2})(?:st|nd|rd|th)?[ -])?([a-z]+)(?:[ -](\d{1,2})(?:st|nd|rd|th)?)?(?:(?:,? |-)(\d{4}))?$/i,
  );
  let warning = "";
  if (iso) warning = calendarWarning(Number(iso[2]), Number(iso[3]), iso[1]);
  else if (numeric) {
    const first = Number(numeric[1]),
      second = Number(numeric[2]);
    if (first && second && first <= 12 && second <= 12 && first !== second)
      return "The day and month could be reversed. Ask for the month in words.";
    if (numeric[3]?.length === 3) return invalidDate;
    warning = calendarWarning(
      Math.min(first, second),
      Math.max(first, second),
      numeric[3],
    );
  } else if (named) {
    const month = monthNames.indexOf(named[2].slice(0, 3).toLowerCase()) + 1;
    if (month && named[1] && named[3]) return invalidDate;
    if (month && (named[1] || named[3]))
      warning = calendarWarning(month, Number(named[1] || named[3]), named[4]);
  }
  if (warning) return warning;
  if (!/\d/.test(d) || /^[a-z]+[ -]\d{4}$/i.test(d))
    return "Ask for a specific launch date.";
  return !/(launch|deadline|live|by |ready|deliver|finish|due|complete|publish|within|before|release)/i.test(
    part,
  ) && part.length > d.length + 4
    ? "Check whether this is the launch date."
    : "";
}

export function canSelectOption(key: Key, quote: string) {
  return key !== "date" || !dateWarning(quote, quote);
}

const budgetMarker = /\b(?:budget|spend|afford|quote|price range)\b/i;
const unitPrice =
  /\b(?:each|per (?:item|unit|product|shirt|piece|month|year)|unit price|priced at|retail price|sells? for|(?:shirts?|items?|products?) (?:costs?|at))\b/i;
const bareBudget =
  /\bbudget\s*(?:(?:is|of)\s+|[:=\-]\s*)?((?:(?:around|about|under|up to|between)\s+)?\d+(?:[,.]\d+)*(?:\s*(?:[-–]|to|and)\s*\d+(?:[,.]\d+)*(?!\d|\s+(?:pages?|products?|weeks?|days?)))?)/i;
export function analyze(text: string): Analysis {
  const lines = sentences(text);
  const items = Object.fromEntries(
    keys.map((k) => [
      k,
      { status: "Missing", value: "", source: "", quote: "", reason: "" },
    ]),
  ) as Findings;
  const exclusions: string[] = [];
  const explicitBudget = lines.some(
    (line) =>
      budgetMarker.test(line) && (line.match(price) || bareBudget.test(line)),
  );
  for (const line of lines) {
    const parts = line.split(
      /(?:,\s+|\s+(?:but|and)\s+)(?=(?:no |never |not |without |don['’]t |skip |exclude |avoid |we |i |we['’]|i['’]|please |need |use |include |only |just |(?:our |my )?budget\b))|;\s*|\s+but\s+|\s+(?:with\s+)?(?=without\s|no\s+(?!later\b|idea\b))/i,
    );
    for (const part of parts) {
      const excluded = negative.test(part) && !/\bno later than\b/i.test(part);
      if (
        excluded &&
        !(
          assets.test(part) && /\b(?:yet|have|available|ready)\b/i.test(part)
        ) &&
        !/\b(?:not sure|not decided|not yet|no idea|no budget|not ready|no deadline|not confirmed|not available|not final|not only|no later)\b/i.test(
          part,
        )
      ) {
        exclusions.push(end(part.trim()));
      }
      const add = (k: Key, q: string | undefined, v?: string, why = "") => {
        if (!q) return;
        const quote = end(q);
        const value =
          k === "style" && /^(https?:|www\.)/i.test(quote)
            ? quote
            : cap(v || quote);
        const reason = excluded
          ? "Check the negative wording before confirming."
          : maybe.test(part)
            ? "The client mentions an option or tentative plan."
            : why;
        const prev = items[k];
        if (prev.source) {
          if (prev.value.toLowerCase() === value.toLowerCase() && !reason)
            return;
          const options = prev.options ?? [
            { value: prev.value, quote: prev.quote },
          ];
          if (
            !options.some(
              (option) => option.value.toLowerCase() === value.toLowerCase(),
            )
          )
            options.push({ value, quote });
          items[k] = {
            status: "Unclear",
            options,
            source: [...new Set([...prev.source.split("\n"), line])].join("\n"),
            quote: prev.quote,
            value: options.map((option) => option.value).join(" / "),
            reason: "Multiple mentions. Check for conflicting instructions.",
          };
          return;
        }
        items[k] = {
          status: reason ? "Unclear" : "Confirmed",
          value,
          quote,
          source: line,
          reason,
        };
      };
      const t = part.match(types)?.[0];
      if (t && !excluded && !(items.project.source && /^blog$/i.test(t)))
        add(
          "project",
          t,
          t.replace(
            /^(?:website|site) for (?:my |our |an? |the )?(.+)$/i,
            "$1 website",
          ),
        );
      const feature = part.match(features)?.[0];
      if (feature && !excluded) add("feature", feature);
      const amounts = part.match(price) ?? bareBudget.exec(part)?.slice(1);
      for (const amount of amounts ?? []) {
        const looksLikeUnitPrice =
          unitPrice.test(part) && !budgetMarker.test(part);
        if (looksLikeUnitPrice && explicitBudget) continue;
        add(
          "budget",
          amount,
          undefined,
          looksLikeUnitPrice ||
            (!budgetMarker.test(part) &&
              /\b(?:products?|items?|shirts?|each|per)\b/i.test(part))
            ? "Check whether this amount is the project budget."
            : "",
        );
      }
      // Mask amounts, counts and web addresses so 5-10 pages and a URL
      // containing a date cannot turn into a deadline.
      const dateText = part
        .replace(/(?:https?:\/\/|www\.)\S+/gi, " ")
        .replace(price, " ")
        .replace(bareBudget, " ")
        .replace(allCounts, " ");
      for (const d of dateText.match(date) ?? []) {
        if (
          /^may$/i.test(d) &&
          !/\b(?:by|in|launch|deadline)\s+may/i.test(part)
        )
          continue;
        add("date", d, undefined, dateWarning(d, part));
      }
      const ref = part.match(/(?:https?:\/\/|www\.)[^\s]+/i)?.[0];
      if (ref && /look|like|style|design|reference|inspir|similar/i.test(part))
        add("style", ref);
      else {
        const look = part.match(design)?.[0];
        add("style", look, undefined, "Ask for a visual reference.");
      }
      const methodText = part
        .split(/\binstead of\b/i)[0]
        .replace(/(?:https?:\/\/|www\.)\S+/gi, " ");
      const matches = methodText.match(method) ?? [];
      // “Online payments via Stripe” is one method. Only split competing
      // methods when the wording indicates a choice.
      const methods = /\bor\b|[a-z]\s*\/\s*[a-z]/i.test(methodText)
        ? matches
        : matches
            .filter(
              (m) =>
                !(
                  /^(?:(?:online |website )?checkout|online payments?|(?:pay|payments?) online)$/i.test(
                    m,
                  ) &&
                  matches.some((other) =>
                    /^(?:stripe|paypal|razorpay|upi)\b/i.test(other),
                  )
                ),
            )
            .slice(0, 1);
      if (!excluded)
        for (const m of methods)
          add(
            "flow",
            m,
            undefined,
            /whats\s?app/i.test(m) &&
              !/order|only|book|message|via|use |contact/i.test(part) &&
              part.length > 12
              ? "Check how WhatsApp should be used."
              : "",
          );
      const n = part.match(qty)?.[0];
      if (!excluded)
        add(
          "size",
          n,
          n?.replace(
            /^(\d+)-(page|product|item|screen|section|shirt)$/i,
            (_, num, unit) => num + " " + unit + (Number(num) === 1 ? "" : "s"),
          ),
          n && (/around|about|up to|over|roughly/i.test(n) || range.test(n))
            ? "Confirm the exact amount."
            : "",
        );
      if (assets.test(part.replace(/\b(?:photo|image) gallery\b/gi, "")))
        add(
          "content",
          end(part.trim()),
          end(part.trim()).replace(
            /^(?:i|we)(?:[’']ll| will| can) (?:send|supply|provide|share) /i,
            "Client supplies ",
          ),
          !supplier.test(part) || /^(?:can|could|will|who)\b/i.test(part)
            ? "Confirm who supplies the content."
            : "",
        );
      if (
        /(?:include|select|choose).*(?:size|quantity|colou?r|variant|sku|product|item|name|address)/i.test(
          part,
        ) &&
        /whats\s?app/i.test(items.flow.value) &&
        !excluded &&
        !maybe.test(part)
      ) {
        items.flow.value += " · " + end(part);
        items.flow.source += "\n" + line;
      }
    }
  }
  return reconcileExclusions({ items, exclusions: [...new Set(exclusions)] });
}
export function info(items: Findings) {
  const topic = [items.project.value, items.feature.value].join(" ");
  const store =
    /store|shop\b|cloth|order|commerce|cart|product|sell|checkout/i.test(topic);
  const booking = /book|reserv|appoint/i.test(topic);
  const productCount =
    store && !/\b(?:pages?|screens?|sections?)\b/i.test(items.size.value);
  const labels = {
    project: "Project type",
    feature: "Main feature",
    budget: "Budget",
    date: "Launch date",
    style: "Visual style",
    flow: store ? "Order method" : booking ? "Booking method" : "User journey",
    size: productCount ? "Product count" : "Project size",
    content: "Content supply",
  };
  const questions = {
    project: "What are we building, and who will use it?",
    feature: "What is the main thing visitors should be able to do?",
    flow: store
      ? "Should shoppers send a WhatsApp order, pay on the site, or order another way?"
      : booking
        ? "Should visitors request a time or reserve an available slot instantly?"
        : "What steps should visitors follow, and what should happen at the end?",
    budget: "What budget range should we plan around?",
    date:
      "Which date do you need the " +
      (store ? "store" : "project") +
      " to go live?",
    size: productCount
      ? "How many products will you launch with?"
      : "How many pages, sections or items do you need at launch?",
    content: store
      ? "Who will provide the product photos and descriptions?"
      : "Who will provide the text, images and other content?",
    style: "Which website best captures the look you want?",
  };
  if (items.size.reason === "Confirm the exact amount.")
    questions.size =
      "You mentioned " +
      items.size.value +
      ". What exact count should we include at launch?";
  if (items.date.reason.startsWith("Confirm a launch date"))
    questions.date =
      "You mentioned " +
      items.date.value +
      ". Which exact launch date should we plan for?";
  if (items.budget.reason.startsWith("Multiple"))
    questions.budget =
      "Which budget should we plan around (" + items.budget.value + ")?";
  if (items.date.reason.startsWith("Multiple"))
    questions.date =
      "I saw multiple dates (" +
      items.date.value +
      "). Which is the final launch date?";
  if (items.flow.reason.startsWith("Multiple"))
    questions.flow =
      "Which option should we include at launch (" + items.flow.value + ")?";
  if (items.date.reason === invalidDate)
    questions.date =
      "Could you check the launch date? “" +
      items.date.value +
      "” is not a valid calendar date.";
  if (items.date.reason.startsWith("The day and month"))
    questions.date =
      "Could you write out the month in the launch date " +
      items.date.value +
      "?";
  if (items.budget.reason.startsWith("Check whether this amount"))
    questions.budget =
      "Is " + items.budget.value + " the project budget or a unit price?";
  for (const key of keys) {
    const { conflict, options, value } = items[key];
    if (!conflict) continue;
    questions[key] =
      options && options.length > 1
        ? "You mentioned “" +
          value +
          "” and also said “" +
          conflict +
          "”. Which option should we use?"
        : "Should we include “" + value + "” or keep it out of scope?";
  }
  const pair = store
    ? [
        [
          "WhatsApp orders",
          "A shopper selects an item and opens a prefilled WhatsApp message. Staff confirm orders in chat.",
        ],
        [
          "Website checkout",
          "A shopper adds items to a cart and pays on the site. The store handles payment errors and sends a receipt.",
        ],
      ]
    : booking
      ? [
          [
            "Request a booking",
            "A visitor submits a preferred date. Staff check availability and respond manually.",
          ],
          [
            "Instant reservation",
            "A visitor picks an open slot. A live calendar blocks the time and sends confirmation.",
          ],
        ]
      : null;
  return { labels, questions, store, productCount, pair, booking };
}
export const order: Key[] = [
  "project",
  "feature",
  "flow",
  "budget",
  "date",
  "size",
  "content",
  "style",
];
export function brief({ items, exclusions }: Analysis) {
  const { labels, productCount } = info(items);
  const yes = (k: Key) =>
    items[k].status === "Confirmed" ? items[k].value : "";
  const open = order.filter((k) => !yes(k));
  const summary = keys
    .filter(yes)
    .map((k) => labels[k] + ": " + yes(k))
    .join("\n");
  const body =
    (summary || "No confirmed decisions yet.") +
    (exclusions.length
      ? "\n\nExcluded by client\n" + exclusions.map((e) => "• " + e).join("\n")
      : "");
  const tasks: string[] = [];
  const lowerFirst = (s: string) =>
    s.replace(/^[A-Z](?=[a-z])/, (c) => c.toLowerCase());
  if (yes("project"))
    tasks.push("Build the " + lowerFirst(yes("project")) + ".");
  if (yes("feature") && yes("feature") !== yes("project") && !yes("flow"))
    tasks.push("Implement " + lowerFirst(yes("feature")) + ".");
  const clientAssets = yes("content").match(
    /^Client supplies (?:the )?(.+?)(?: for (?:all )?[\d,]+ .*)?$/i,
  )?.[1];
  if (yes("size"))
    tasks.push(
      (productCount ? "List " : "Include ") +
        yes("size") +
        (clientAssets ? " with the client’s " + clientAssets : "") +
        ".",
    );
  if (yes("content") && !(yes("size") && clientAssets))
    tasks.push(
      clientAssets
        ? "Collect " + clientAssets + " from the client."
        : "Verify the content plan — " + yes("content") + ".",
    );
  if (yes("flow")) {
    const fields = yes("flow").match(
      /(?:include|select|choose) (?:the )?(.+?) in the message/i,
    )?.[1];
    if (/whats\s?app/i.test(yes("flow")) && fields)
      tasks.push(
        "Let shoppers choose the " + fields + ".",
        "Verify that WhatsApp opens with the selected " +
          fields +
          " in the message.",
      );
    else if (/form$/i.test(yes("flow"))) {
      if (
        yes("feature") &&
        yes("feature").toLowerCase() !== yes("flow").toLowerCase()
      )
        tasks.push("Implement " + lowerFirst(yes("feature")) + ".");
      tasks.push("Build and test the " + lowerFirst(yes("flow")) + ".");
    } else
      tasks.push(
        "Test " +
          (yes("feature") ? lowerFirst(yes("feature")) : "the full flow") +
          " with " +
          yes("flow") +
          ".",
      );
  }
  if (yes("style"))
    tasks.push("Review the design against " + yes("style") + ".");
  return { body, tasks, open };
}
