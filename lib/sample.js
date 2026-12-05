(function (root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  else root.LongTail = Object.assign(root.LongTail || {}, api);
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  const survival = (typeof module === "object" && module.exports) ? require("./survival") : globalThis.LongTail;
  const { bucketByAge, STUDY_NOTE, LIQUID_RESERVE_USD, ACTIVE_VOLUME_USD } = survival;

  function history(basePrice, volumeScale) {
    const now = Math.floor(Date.now() / 1000);
    const steps = [0.9, 0.93, 0.91, 0.96, 0.98, 1, 0.97, 1.02, 1.04, 1.01, 1.06, 1.08, 1.05, 1.09, 1.12];
    return steps.map((step, index) => ({
      timestamp: now - (steps.length - 1 - index) * 86400,
      open: basePrice * step * 0.99,
      high: basePrice * step * 1.03,
      low: basePrice * step * 0.97,
      close: basePrice * step,
      volume: (160000 + index * 14000) * volumeScale
    }));
  }

  function holderRows(percentages) {
    return percentages.map((percentage, index) => ({
      rank: index + 1,
      address: `Sample address ${index + 1}`,
      label: `Sample address ${index + 1}`,
      percentage,
      amount: null,
      value: null
    }));
  }

  function samplePools() {
    return [
      {
        id: "demo-pool-a",
        tokenName: "Bonk",
        symbol: "BONK",
        imageUrl: "https://coin-images.coingecko.com/coins/images/28600/large/bonk.jpg?1696527587",
        tokenAddress: "DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263",
        tokenSide: "base",
        poolAddress: "SamplePoolBonk111111111111111111111111111",
        poolName: "BONK / SOL",
        dexName: "Raydium",
        price: 0.00002134,
        priceChange: { h1: 1.8, h6: 4.1, h24: 6.4 },
        volume: { h1: 124000, h6: 792000, h24: 2864000 },
        reserve: 742000,
        transactions: {
          h1: { buys: 194, sells: 139, buyers: 102, sellers: 88 },
          h6: { buys: 1182, sells: 934, buyers: 462, sellers: 417 },
          h24: { buys: 3418, sells: 2910, buyers: 1253, sellers: 876 }
        },
        createdAt: "2024-12-01T12:00:00Z",
        marketCap: null,
        fdv: null,
        sourceEndpoint: "GET /onchain/search/pools",
        sample: true,
        history: history(0.00002134, 1),
        holders: holderRows([18.4, 9.8, 7.1, 4.6, 3.8]),
        info: {
          gtScore: 81,
          gtScoreDetails: null,
          mintAuthority: "not set",
          freezeAuthority: "not set",
          holderCount: 842110,
          top10Share: 43.7,
          coinId: "",
          sample: true
        }
      },
      {
        id: "demo-pool-b",
        tokenName: "Jupiter",
        symbol: "JUP",
        imageUrl: "https://coin-images.coingecko.com/coins/images/34188/large/jup.png?1704266489",
        tokenAddress: "JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN",
        tokenSide: "base",
        poolAddress: "SamplePoolJup1111111111111111111111111111",
        poolName: "JUP / USDC",
        dexName: "Orca",
        price: 1.24,
        priceChange: { h1: -0.4, h6: 1.7, h24: 2.3 },
        volume: { h1: 68000, h6: 304000, h24: 1190000 },
        reserve: 4200000,
        transactions: {
          h1: { buys: 92, sells: 81, buyers: 57, sellers: 48 },
          h6: { buys: 510, sells: 464, buyers: 288, sellers: 241 },
          h24: { buys: 1780, sells: 1662, buyers: 910, sellers: 796 }
        },
        createdAt: "2024-01-31T08:30:00Z",
        marketCap: null,
        fdv: null,
        sourceEndpoint: "GET /onchain/search/pools",
        sample: true,
        history: history(1.24, 1.4),
        holders: holderRows([11.2, 8.5, 5.9, 5.2, 3.1]),
        info: {
          gtScore: 88,
          gtScoreDetails: null,
          mintAuthority: "not set",
          freezeAuthority: "not set",
          holderCount: 512004,
          top10Share: 33.9,
          coinId: "",
          sample: true
        }
      },
      {
        id: "demo-pool-c",
        tokenName: "Raydium",
        symbol: "RAY",
        imageUrl: "https://coin-images.coingecko.com/coins/images/13928/large/PSigc4ie_400x400.jpg?1696513668",
        tokenAddress: "4k3Dyjzvzp8eMZWUXbBCjEvwSkkk59S5iCNLY3QrkX6R",
        tokenSide: "base",
        poolAddress: "SamplePoolRay1111111111111111111111111111",
        poolName: "RAY / SOL",
        dexName: "Meteora",
        price: 2.18,
        priceChange: { h1: 0.2, h6: -2.6, h24: -3.1 },
        volume: { h1: 19000, h6: 183000, h24: 498000 },
        reserve: 1860000,
        transactions: {
          h1: { buys: 34, sells: 41, buyers: 26, sellers: 29 },
          h6: { buys: 258, sells: 302, buyers: 139, sellers: 155 },
          h24: { buys: 802, sells: 936, buyers: 421, sellers: 690 }
        },
        createdAt: "2025-06-02T16:10:00Z",
        marketCap: null,
        fdv: null,
        sourceEndpoint: "GET /onchain/search/pools",
        sample: true,
        history: history(2.18, 0.4),
        holders: holderRows([27.8, 8.2, 6.1, 4.1, 2.7]),
        info: {
          gtScore: 76,
          gtScoreDetails: null,
          mintAuthority: "set",
          freezeAuthority: "not set",
          holderCount: 188420,
          top10Share: 48.9,
          coinId: "",
          sample: true
        }
      }
    ];
  }

  function sampleStudy(now = Date.now()) {
    const bands = [
      { hours: 8, count: 8, liquid: 2, venues: ["PumpSwap", "Raydium LaunchLab", "Meteora"] },
      { hours: 80, count: 8, liquid: 3, venues: ["PumpSwap", "Raydium", "Orca"] },
      { hours: 400, count: 8, liquid: 4, venues: ["Raydium", "Orca", "Meteora"] },
      { hours: 1400, count: 8, liquid: 6, venues: ["Orca", "Raydium", "Meteora"] }
    ];
    const pools = [];
    bands.forEach((band) => {
      for (let index = 0; index < band.count; index += 1) {
        const liquid = index < band.liquid;
        pools.push({
          dexName: band.venues[index % band.venues.length],
          reserve: liquid ? 25000 + index * 8000 : 400 + index * 300,
          volume: { h24: liquid ? 5000 + index * 1000 : 200 },
          createdAt: new Date(now - band.hours * 3_600_000).toISOString()
        });
      }
    });
    return {
      sample: true,
      source: "sample",
      sourceEndpoint: "Sample, shaped like GET /onchain/pools/megafilter",
      thresholds: { liquidReserveUsd: LIQUID_RESERVE_USD, activeVolumeUsd: ACTIVE_VOLUME_USD },
      note: `${STUDY_NOTE} These counts are an illustrative sample, not a live census.`,
      cohorts: bucketByAge(pools, now),
      fetchedAt: null
    };
  }

  return { samplePools, sampleStudy };
});
