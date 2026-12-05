(function (root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  else root.LongTail = Object.assign(root.LongTail || {}, api);
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  const format = (typeof module === "object" && module.exports) ? require("./format") : globalThis.LongTail;
  const pools = (typeof module === "object" && module.exports) ? require("./pools") : globalThis.LongTail;
  const { num, formatCount, compactUsd, preciseUsd, formatPct, describeAge } = format;
  const { ENDPOINTS } = pools;

  const EXIT_CAVEAT = "Volume is a 24-hour flow. Reserve is a current snapshot. Liquidity is not a guaranteed exit price.";
  const ADDRESS_CAVEAT = "Addresses are not people. Pool and program accounts can sit near the top.";

  function sourceLabel(pool, sample) {
    const endpoint = pool.sourceEndpoint || ENDPOINTS.search;
    return sample ? `Sample, shaped like ${endpoint}` : endpoint;
  }

  function buildBrief(pool, extras = {}) {
    const now = extras.now || Date.now();
    const sample = Boolean(extras.sample || pool.sample);
    const info = extras.info || null;
    const holders = Array.isArray(extras.holders) ? extras.holders : (pool.holders || []);
    const insights = Array.isArray(extras.insights) ? extras.insights : [];
    const endpoint = sourceLabel(pool, sample);
    const facts = [];

    const volume = num(pool.volume?.h24);
    const reserve = num(pool.reserve);
    const ratio = volume !== null && reserve !== null && reserve > 0 ? volume / reserve : null;
    if (ratio !== null) {
      facts.push({
        id: "volume-reserve",
        label: "Volume against liquidity",
        text: `Reported 24-hour volume is ${ratio.toFixed(2)}× this pool's current reserve (${compactUsd(volume)} against ${compactUsd(reserve)}).`,
        value: `${ratio.toFixed(2)}×`,
        field: "volume_usd.h24 and reserve_in_usd",
        endpoint,
        caveat: EXIT_CAVEAT,
        ratio
      });
    }

    const ranked = holders.filter((holder) => num(holder.percentage) !== null)
      .slice()
      .sort((left, right) => num(right.percentage) - num(left.percentage));
    const addressRows = ranked.filter((holder) => holder.kind !== "bucket");
    if (addressRows.length) {
      const largest = num(addressRows[0].percentage);
      const combined = addressRows.reduce((sum, holder) => sum + num(holder.percentage), 0);
      facts.push({
        id: "concentration",
        label: "Address concentration",
        text: `The largest address in this snapshot holds ${largest.toFixed(1)}%. The top ${addressRows.length} combine to ${combined.toFixed(1)}%.`,
        value: `${largest.toFixed(1)}%`,
        field: "holders[].percentage",
        endpoint: sample ? `Sample, shaped like ${ENDPOINTS.holders}` : ENDPOINTS.holders,
        caveat: ADDRESS_CAVEAT,
        topShare: largest
      });
    } else if (info && num(info.top10Share) !== null) {
      facts.push({
        id: "concentration",
        label: "Top 10 share",
        text: `Token info reports the top 10 addresses at ${num(info.top10Share).toFixed(1)}% of supply.`,
        value: `${num(info.top10Share).toFixed(1)}%`,
        field: "holders.distribution_percentage.top_10",
        endpoint: sample ? `Sample, shaped like ${ENDPOINTS.info}` : ENDPOINTS.info,
        caveat: "Holder distribution is in beta. Addresses are not people.",
        topShare: num(info.top10Share)
      });
    }

    const buyers = num(pool.transactions?.h24?.buyers);
    const sellers = num(pool.transactions?.h24?.sellers);
    if (buyers !== null && sellers !== null) {
      const imbalance = sellers > 0 ? buyers / sellers : null;
      facts.push({
        id: "flow",
        label: "Buyer and seller counts",
        text: `The provider reports ${formatCount(buyers)} buyer addresses and ${formatCount(sellers)} seller addresses in 24 hours.`,
        value: `${formatCount(buyers)} / ${formatCount(sellers)}`,
        field: "transactions.h24.buyers and transactions.h24.sellers",
        endpoint,
        caveat: "These are address counts, not confirmed people.",
        imbalance
      });
    }

    const age = describeAge(pool.createdAt, now);
    if (age) {
      facts.push({
        id: "age",
        label: "Pool age",
        text: `This pool was created ${age.label}.`,
        value: age.short,
        field: "pool_created_at",
        endpoint,
        caveat: "Age is when this pool was created, not when the mint itself was created.",
        hours: age.hours
      });
    }

    const change = num(pool.priceChange?.h24);
    if (change !== null) {
      facts.push({
        id: "price",
        label: "24-hour price change",
        text: `The pool price ${change > 0 ? "rose" : change < 0 ? "fell" : "was unchanged"} ${formatPct(change)} over 24 hours.`,
        value: formatPct(change),
        field: "price_change_percentage.h24",
        endpoint,
        caveat: "A pool price is the last quoted price in that pool, not a guaranteed fill.",
        direction: change > 0 ? "rose" : change < 0 ? "fell" : "was flat"
      });
    }

    if (!facts.length) {
      facts.push({
        id: "limited",
        label: "Limited fields",
        text: "CoinGecko returned this pool with too few fields for a comparison.",
        value: "—",
        field: "pool",
        endpoint,
        caveat: "Missing fields stay blank. Long Tail does not fill them in."
      });
    }

    const order = ["volume-reserve", "concentration", "flow", "age", "price", "limited"];
    const ordered = order.map((id) => facts.find((fact) => fact.id === id)).filter(Boolean);
    const cardFacts = ordered.slice(0, 3);
    const largestShare = facts.find((fact) => fact.id === "concentration")?.topShare ?? null;
    const ratioFact = facts.find((fact) => fact.id === "volume-reserve");
    const ageFact = facts.find((fact) => fact.id === "age");
    const flowFact = facts.find((fact) => fact.id === "flow");
    const priceFact = facts.find((fact) => fact.id === "price");

    let headline = `${pool.symbol} on ${pool.dexName}: a Solana pool brief, with the limits written beside the numbers.`;
    if (ratioFact && ratioFact.ratio >= 1) {
      headline = `${pool.symbol}: 24-hour volume is larger than the pool reserve.`;
    } else if (largestShare !== null && largestShare >= 20 && addressRows.length) {
      headline = `${pool.symbol}: the largest address holds ${largestShare.toFixed(1)}% of this snapshot.`;
    } else if (ageFact && ageFact.hours < 48) {
      headline = `${pool.symbol} is a young pool. Read the liquidity before repeating the price.`;
    } else if (flowFact && flowFact.imbalance !== null && (flowFact.imbalance >= 1.5 || flowFact.imbalance <= 0.67)) {
      headline = `${pool.symbol}: buyer and seller counts are uneven in this pool.`;
    } else if (priceFact) {
      headline = `${pool.symbol} on ${pool.dexName}: the pool price ${priceFact.direction} ${priceFact.value} in 24 hours.`;
    }

    const leadCaveat = (ratioFact && ratioFact.caveat) || cardFacts[0].caveat;
    const summary = `${ratioFact ? ratioFact.text : cardFacts[0].text} ${leadCaveat}`;

    const context = {
      gtScore: info ? info.gtScore : null,
      gtScoreDetails: info?.gtScoreDetails || null,
      mintAuthority: info?.mintAuthority || "unknown",
      freezeAuthority: info?.freezeAuthority || "unknown",
      holderCount: info?.holderCount ?? null,
      top10Share: info?.top10Share ?? null,
      coinId: info?.coinId || "",
      sample: Boolean(info?.sample || sample),
      endpoint: sample ? `Sample, shaped like ${ENDPOINTS.info}` : ENDPOINTS.info,
      note: "GeckoTerminal's own score and authority flags, shown as context. Long Tail does not turn them into a buy, watch, or avoid label."
    };

    const insightState = extras.insightsStatus || (sample ? "sample" : insights.length ? "ready" : "empty");
    const tweet = buildTweet({ headline, cardFacts, leadCaveat, sample });

    return {
      sample,
      title: pool.tokenName,
      symbol: pool.symbol,
      poolName: pool.poolName,
      dexName: pool.dexName,
      tokenAddress: pool.tokenAddress,
      poolAddress: pool.poolAddress,
      imageUrl: pool.imageUrl || "",
      priceLabel: preciseUsd(pool.price),
      headline,
      summary,
      facts: ordered,
      cardFacts,
      leadCaveat,
      caveats: [EXIT_CAVEAT, ADDRESS_CAVEAT],
      context,
      insights,
      insightsStatus: insightState,
      tweet,
      observedAt: extras.observedAt || null
    };
  }

  function buildTweet(parts) {
    const factLine = parts.cardFacts.map((fact) => fact.value).join(" · ");
    const lines = [
      parts.headline,
      factLine,
      "Liquidity is not a guaranteed exit price.",
      parts.sample ? "Illustrative sample, not live market data." : "On-chain data provided by GeckoTerminal."
    ];
    let text = lines.filter(Boolean).join("\n");
    if (text.length > 240) text = `${text.slice(0, 237)}…`;
    return text;
  }

  return { buildBrief, EXIT_CAVEAT, ADDRESS_CAVEAT };
});
