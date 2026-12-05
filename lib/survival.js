(function (root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  else root.LongTail = Object.assign(root.LongTail || {}, api);
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  const format = (typeof module === "object" && module.exports) ? require("./format") : globalThis.LongTail;
  const { num } = format;

  const COHORTS = [
    { id: "h24", label: "Under 1 day", minHour: 0, maxHour: 24 },
    { id: "d7", label: "1 to 7 days", minHour: 24, maxHour: 168 },
    { id: "d30", label: "7 to 30 days", minHour: 168, maxHour: 720 },
    { id: "d90", label: "30 to 90 days", minHour: 720, maxHour: 2160 }
  ];

  const LIQUID_RESERVE_USD = 10_000;
  const ACTIVE_VOLUME_USD = 1_000;
  const LAUNCH_VENUE = /pump|launchlab|moonshot|believe|boop|letsbonk|\bdbc\b|launchpad|time\.fun|\bbags\b/i;

  const STUDY_NOTE = "Each age band is the newest page CoinGecko returned, up to 20 listed pools, not every pool ever created. Pools that dropped out of the index are missing, so this is not a death rate. A pool counts as still liquid when its reported reserve is at least $10,000, and still trading when its 24-hour volume is at least $1,000. Those cuts are Long Tail reading aids, not CoinGecko labels. Launch-style venue means the DEX name matches a known launch brand. It is not an official launchpad tag.";

  const FALLBACK_NOTE = "Megafilter is not available on this API plan. This view uses the newest Solana pools endpoint and files each pool by pool_created_at. Older bands stay empty when that endpoint only returns fresh pools.";

  function isLaunchVenue(name) {
    return LAUNCH_VENUE.test(String(name || ""));
  }

  function median(values) {
    const sorted = values.filter((value) => value !== null && Number.isFinite(value)).slice().sort((left, right) => left - right);
    if (!sorted.length) return null;
    const mid = Math.floor(sorted.length / 2);
    if (sorted.length % 2) return sorted[mid];
    return (sorted[mid - 1] + sorted[mid]) / 2;
  }

  function summarizePools(pools) {
    const listed = pools.length;
    const liquidPools = pools.filter((pool) => (num(pool.reserve) || 0) >= LIQUID_RESERVE_USD);
    const activePools = pools.filter((pool) => (num(pool.volume?.h24) || 0) >= ACTIVE_VOLUME_USD);
    const venues = new Map();
    pools.forEach((pool) => {
      const name = pool.dexName || "Unknown venue";
      const current = venues.get(name) || { name, launchVenue: isLaunchVenue(name), listed: 0, liquid: 0 };
      current.listed += 1;
      if ((num(pool.reserve) || 0) >= LIQUID_RESERVE_USD) current.liquid += 1;
      venues.set(name, current);
    });
    return {
      listed,
      liquid: liquidPools.length,
      liquidShare: listed ? liquidPools.length / listed : null,
      active: activePools.length,
      activeShare: listed ? activePools.length / listed : null,
      medianReserve: median(pools.map((pool) => num(pool.reserve)).filter((value) => value !== null)),
      venues: [...venues.values()].sort((left, right) => right.listed - left.listed || left.name.localeCompare(right.name))
    };
  }

  function ageHours(createdAt, now) {
    const created = Date.parse(createdAt || "");
    if (!Number.isFinite(created)) return null;
    return (now - created) / 3_600_000;
  }

  function cohortForHours(hours) {
    if (hours === null || hours < 0) return null;
    return COHORTS.find((cohort) => hours >= cohort.minHour && hours < cohort.maxHour) || null;
  }

  function bucketByAge(pools, now = Date.now()) {
    const groups = Object.fromEntries(COHORTS.map((cohort) => [cohort.id, []]));
    pools.forEach((pool) => {
      const cohort = cohortForHours(ageHours(pool.createdAt, now));
      if (cohort) groups[cohort.id].push(pool);
    });
    return COHORTS.map((cohort) => ({ ...cohort, ...summarizePools(groups[cohort.id]) }));
  }

  return {
    COHORTS,
    LIQUID_RESERVE_USD,
    ACTIVE_VOLUME_USD,
    STUDY_NOTE,
    FALLBACK_NOTE,
    isLaunchVenue,
    median,
    summarizePools,
    ageHours,
    cohortForHours,
    bucketByAge
  };
});
