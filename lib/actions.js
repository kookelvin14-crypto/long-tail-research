(function (root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  else root.LongTail = Object.assign(root.LongTail || {}, api);
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  function buildActionGet({ brief, icon, pageUrl, postUrl }) {
    const sampleLine = brief.sample ? "Illustrative sample. Not live market data." : "";
    return {
      type: "action",
      icon,
      title: brief.headline,
      description: [brief.summary, sampleLine, "On-chain data provided by GeckoTerminal. Powered by CoinGecko."].filter(Boolean).join(" "),
      label: "Read the brief",
      links: {
        actions: [
          { type: "post", href: postUrl, label: "Show the finding" },
          { type: "external-link", href: pageUrl, label: "Open the research desk" }
        ]
      }
    };
  }

  function buildActionPost({ brief, icon }) {
    const description = [
      brief.summary,
      ...brief.cardFacts.map((fact) => `${fact.label}: ${fact.text} (${fact.field}; ${fact.endpoint})`),
      brief.leadCaveat,
      brief.sample ? "Illustrative sample. These figures are not live market data." : "",
      "On-chain data provided by GeckoTerminal. Powered by CoinGecko. Long Tail does not recommend trades."
    ].filter(Boolean).join("\n\n");
    return {
      type: "completed",
      icon,
      title: brief.headline,
      description,
      label: "Finding ready"
    };
  }

  function disabledAction({ icon, title, description }) {
    return {
      type: "action",
      icon,
      title,
      description,
      label: "Brief unavailable",
      disabled: true,
      error: { message: description }
    };
  }

  return { buildActionGet, buildActionPost, disabledAction };
});
