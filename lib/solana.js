(function (root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  else root.LongTail = Object.assign(root.LongTail || {}, api);
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  const TOKEN_PROGRAM = "TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA";
  const TOKEN_2022_PROGRAM = "TokenzQdBNbLqP5VEhdkAS6EPFLC1PHnBqCXEpPxuEb";

  function isSolanaAddress(value) {
    return /^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(String(value || "").trim());
  }

  function parseTokenAccounts(result) {
    const accounts = result?.value || [];
    return accounts.map((account) => {
      const info = account?.account?.data?.parsed?.info || {};
      const amount = info.tokenAmount || {};
      const uiAmount = amount.uiAmount === null || amount.uiAmount === undefined ? null : Number(amount.uiAmount);
      return {
        mint: info.mint || "",
        amount: Number.isFinite(uiAmount) ? uiAmount : null,
        decimals: Number.isFinite(Number(amount.decimals)) ? Number(amount.decimals) : null
      };
    }).filter((item) => item.mint && item.amount !== null && item.amount > 0);
  }

  function mergeHoldings(groups) {
    const byMint = new Map();
    groups.flat().forEach((item) => {
      const current = byMint.get(item.mint);
      if (!current) {
        byMint.set(item.mint, { ...item });
        return;
      }
      current.amount += item.amount;
    });
    return [...byMint.values()].sort((left, right) => right.amount - left.amount);
  }

  return { TOKEN_PROGRAM, TOKEN_2022_PROGRAM, isSolanaAddress, parseTokenAccounts, mergeHoldings };
});
