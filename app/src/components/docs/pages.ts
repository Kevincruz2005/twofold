/** The docs, in reading order: the sidebar, the home page cards and the previous/next links all come from here. */
export const DOC_PAGES = [
  { href: "/docs", title: "Overview", blurb: "What Twofold is, in two minutes." },
  {
    href: "/docs/how-it-works",
    title: "How it works",
    blurb: "A gift, Lasna, a match: the three hops and why each needs Reactive.",
  },
  {
    href: "/docs/sponsors",
    title: "For sponsors",
    blurb: "Make a promise, set caps, fund the gas tank, keep it healthy.",
  },
  { href: "/docs/donors", title: "For donors", blurb: "Just send USDC. How to check that your gift was matched." },
  { href: "/docs/causes", title: "For causes", blurb: "Nothing to integrate. Share your cause page." },
  {
    href: "/docs/challenges",
    title: "Challenge grants",
    blurb: "“I give $X once donors raise $Y”, counted across chains.",
  },
  {
    href: "/docs/verify",
    title: "Verify it yourself",
    blurb: "One command, sixteen invariants, rebuilt from the chains.",
  },
  { href: "/docs/contracts", title: "Contracts", blurb: "Addresses, chain IDs and verified sources." },
  { href: "/docs/limits", title: "Safety and limits", blurb: "What protects a sponsor, and what it does not do." },
] as const;
