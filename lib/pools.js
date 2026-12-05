(function (root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  else root.LongTail = Object.assign(root.LongTail || {}, api);
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  const format = (typeof module === "object" && module.exports) ? require("./format") : globalThis.LongTail;
  const { num } = format;

  const ENDPOINTS = {
    search: "GET /onchain/search/pools",
    trending: "GET /onchain/networks/solana/trending_pools",
    new: "GET /onchain/networks/solana/new_pools",
    top: "GET /onchain/networks/solana/pools",
    megafilter: "GET /onchain/pools/megafilter",
    ohlcv: "GET /onchain/networks/solana/pools/{pool}/ohlcv/day",
    holders: "GET /onchain/networks/solana/tokens/{token}/top_holders",
    token: "GET /onchain/networks/solana/tokens/{token}",
    info: "GET /onchain/networks/solana/tokens/{token}/info",
    insights: "GET /insights"
  };

  function authorityState(value) {
    if (value === null || value === undefined || value === "") return "unknown";
    const text = String(value).trim().toLowerCase();
    if (["no", "none", "null", "disabled", "renounced"].includes(text)) return "not set";
    return "set";
  }

  function parsePoolList(payload, query = "", sourceEndpoint = ENDPOINTS.search) {
    const included = new Map((payload?.included || []).map((item) => [item.id, item]));
    const needle = String(query || "").trim().toLowerCase();

    return (payload?.data || []).map((pool) => {
      const attributes = pool.attributes || {};
      const baseId = pool.relationships?.base_token?.data?.id;
      const quoteId = pool.relationships?.quote_token?.data?.id;
      const base = included.get(baseId)?.attributes || {};
      const quote = included.get(quoteId)?.attributes || {};
      const dexId = pool.relationships?.dex?.data?.id;
      const dex = included.get(dexId)?.attributes?.name || dexId || "DEX";
      const tokens = [
        { ...base, id: baseId, side: "base" },
        { ...quote, id: quoteId, side: "quote" }
      ];
      const score = (token) => {
        const fields = [token.address, token.name, token.symbol].map((field) => String(field || "").toLowerCase());
        if (!needle) return token.side === "base" ? 1 : 0;
        if (fields.some((field) => field === needle)) return 3;
        if (fields.some((field) => field.includes(needle))) return 1;
        return 0;
      };
      const chosen = tokens.slice().sort((left, right) => score(right) - score(left))[0] || tokens[0];
      const tokenAddress = chosen.address || String(chosen.id || "").split("_").slice(1).join("_");

      return {
        id: pool.id,
        tokenName: chosen.name || "Unknown token",
        symbol: chosen.symbol || "—",
        imageUrl: chosen.image_url || chosen.image?.small || "",
        tokenAddress,
        tokenSide: chosen.side,
        poolAddress: attributes.address || "",
        poolName: attributes.name || "Pool name unavailable",
        dexName: dex,
        price: chosen.side === "quote" ? attributes.quote_token_price_usd : attributes.base_token_price_usd,
        priceChange: attributes.price_change_percentage || {},
        volume: attributes.volume_usd || {},
        reserve: num(attributes.reserve_in_usd),
        transactions: attributes.transactions || {},
        createdAt: attributes.pool_created_at || "",
        marketCap: num(attributes.market_cap_usd),
        fdv: num(attributes.fdv_usd),
        sourceEndpoint,
        sample: false,
        history: [],
        holders: []
      };
    });
  }

  function parseOhlcv(payload) {
    const list = payload?.data?.attributes?.ohlcv_list || [];
    return list.map((row) => ({
      timestamp: num(row[0]),
      open: num(row[1]),
      high: num(row[2]),
      low: num(row[3]),
      close: num(row[4]),
      volume: num(row[5])
    })).filter((row) => row.timestamp !== null && row.close !== null)
      .sort((left, right) => left.timestamp - right.timestamp);
  }

  function parseHolders(payload) {
    const holders = payload?.data?.attributes?.holders || [];
    return holders.map((holder, index) => ({
      rank: holder.rank || index + 1,
      address: holder.address || "",
      label: holder.label || holder.name || "",
      percentage: num(holder.percentage),
      amount: holder.amount ?? null,
      value: num(holder.value)
    })).filter((holder) => holder.address || holder.percentage !== null);
  }

  function parseTokenInfo(payload) {
    const attributes = payload?.data?.attributes || {};
    const distribution = attributes.holders?.distribution_percentage || {};
    return {
      address: attributes.address || "",
      name: attributes.name || "",
      symbol: attributes.symbol || "",
      imageUrl: attributes.image_url || attributes.image?.small || "",
      coinId: attributes.coingecko_coin_id || "",
      gtScore: num(attributes.gt_score),
      gtScoreDetails: attributes.gt_score_details || null,
      mintAuthority: authorityState(attributes.mint_authority),
      mintAuthorityRaw: attributes.mint_authority == null ? "" : String(attributes.mint_authority),
      freezeAuthority: authorityState(attributes.freeze_authority),
      freezeAuthorityRaw: attributes.freeze_authority == null ? "" : String(attributes.freeze_authority),
      holderCount: num(attributes.holders?.count),
      top10Share: num(distribution.top_10),
      sample: false,
      endpoint: ENDPOINTS.info
    };
  }

  function parseTokenData(payload) {
    const attributes = payload?.data?.attributes || {};
    return {
      address: attributes.address || "",
      name: attributes.name || "",
      symbol: attributes.symbol || "",
      imageUrl: attributes.image_url || "",
      price: num(attributes.price_usd),
      coinId: attributes.coingecko_coin_id || ""
    };
  }

  function parseInsights(payload) {
    const list = Array.isArray(payload) ? payload : (payload?.data || []);
    return list.slice(0, 3).map((item) => ({
      title: item.title || "",
      description: item.description || "",
      postedAt: item.posted_at || "",
      coinIds: Array.isArray(item.related_coin_ids) ? item.related_coin_ids : [],
      label: "CoinGecko AI insight",
      sample: false
    })).filter((item) => item.title || item.description);
  }

  return {
    ENDPOINTS,
    authorityState,
    parsePoolList,
    parseOhlcv,
    parseHolders,
    parseTokenInfo,
    parseTokenData,
    parseInsights
  };
});
