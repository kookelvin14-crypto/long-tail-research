(function (root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  else root.LongTail = Object.assign(root.LongTail || {}, api);
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  function num(value) {
    if (value === null || value === undefined || value === "") return null;
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : null;
  }

  function formatCount(value) {
    const amount = num(value);
    if (amount === null) return "Not available";
    return new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 }).format(amount);
  }

  function compactUsd(value) {
    const amount = num(value);
    if (amount === null) return "Not available";
    const sign = amount < 0 ? "-" : "";
    const absolute = Math.abs(amount);
    if (absolute >= 1_000_000_000) return `${sign}$${(absolute / 1_000_000_000).toFixed(1)}b`;
    if (absolute >= 1_000_000) return `${sign}$${(absolute / 1_000_000).toFixed(1)}m`;
    if (absolute >= 10_000) return `${sign}$${(absolute / 1_000).toFixed(0)}k`;
    if (absolute >= 1_000) return `${sign}$${(absolute / 1_000).toFixed(1)}k`;
    return new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 2 }).format(amount);
  }

  function preciseUsd(value) {
    const amount = num(value);
    if (amount === null) return "Not available";
    const digits = Math.abs(amount) < 0.0001 ? 8 : Math.abs(amount) < 0.01 ? 6 : Math.abs(amount) < 1 ? 4 : 2;
    return new Intl.NumberFormat("en-US", {
      style: "currency",
      currency: "USD",
      maximumFractionDigits: digits
    }).format(amount);
  }

  function formatPct(value) {
    const amount = num(value);
    if (amount === null) return "Not available";
    const sign = amount > 0 ? "+" : "";
    return `${sign}${amount.toFixed(2)}%`;
  }

  function formatShare(share) {
    const amount = num(share);
    if (amount === null) return "—";
    return `${Math.round(amount * 100)}%`;
  }

  function shortenAddress(address) {
    const value = String(address || "");
    if (!value || /sample/i.test(value)) return value || "Address not available";
    if (value.length <= 16) return value;
    return `${value.slice(0, 4)}…${value.slice(-4)}`;
  }

  function escapeHtml(value) {
    return String(value ?? "").replace(/[&<>"']/g, (character) => ({
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      "\"": "&quot;",
      "'": "&#39;"
    })[character]);
  }

  function describeAge(createdAt, now = Date.now()) {
    const created = Date.parse(createdAt || "");
    if (!Number.isFinite(created)) return null;
    const hours = (now - created) / 3_600_000;
    if (hours < 1) return { hours, label: "less than an hour ago", short: "<1h" };
    if (hours < 48) {
      const rounded = Math.max(1, Math.round(hours));
      return { hours, label: `${rounded} ${rounded === 1 ? "hour" : "hours"} ago`, short: `${rounded}h` };
    }
    const days = Math.round(hours / 24);
    return { hours, label: `${days} days ago`, short: `${days}d` };
  }

  function safeHttpsUrl(value) {
    if (typeof value !== "string" || !value.trim()) return "";
    try {
      const url = new URL(value.trim());
      return url.protocol === "https:" ? url.href : "";
    } catch {
      return "";
    }
  }

  return {
    num,
    formatCount,
    compactUsd,
    preciseUsd,
    formatPct,
    formatShare,
    shortenAddress,
    escapeHtml,
    describeAge,
    safeHttpsUrl
  };
});
