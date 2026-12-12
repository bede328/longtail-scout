// Deterministic due-diligence scoring. Every input is a CoinGecko field;
// the score/verdict is OUR computation (labelled as such in UI), not a CoinGecko field.
function num(v) { const n = parseFloat(v); return Number.isFinite(n) ? n : null; }

function scorePool(pool, now = Date.now()) {
  const a = pool.attributes || {};
  const liq = num(a.reserve_in_usd), vol24 = num(a.volume_usd?.h24),
        fdv = num(a.fdv_usd), chg24 = num(a.price_change_percentage?.h24),
        buys = a.transactions?.h24?.buys ?? null, sells = a.transactions?.h24?.sells ?? null;
  const ageH = a.pool_created_at ? (now - Date.parse(a.pool_created_at)) / 3.6e6 : null;
  let score = 50; const reasons = [], flags = [];
  const add = (pts, why) => { score += pts; (pts >= 0 ? reasons : flags).push(`${pts >= 0 ? "+" : ""}${pts} ${why}`); };

  if (liq == null) flags.push("liquidity unknown");
  else if (liq >= 100_000) add(18, `deep liquidity $${Math.round(liq).toLocaleString()}`);
  else if (liq >= 25_000) add(10, `liquidity $${Math.round(liq).toLocaleString()}`);
  else if (liq >= 5_000) add(2, `thin liquidity $${Math.round(liq).toLocaleString()}`);
  else add(-20, `very thin liquidity $${Math.round(liq).toLocaleString()} — exit risk`);

  if (vol24 != null && liq) {
    const turn = vol24 / liq;
    if (turn >= 0.5 && turn <= 8) add(10, `healthy turnover ${turn.toFixed(2)}x liquidity/24h`);
    else if (turn > 8) add(-8, `wash-trade-like turnover ${turn.toFixed(1)}x liquidity/24h`);
    else add(-6, `low turnover ${turn.toFixed(2)}x liquidity/24h`);
  }
  if (fdv != null && liq) {
    const r = fdv / liq;
    if (r > 50) add(-15, `FDV/liquidity ${r.toFixed(0)}x — valuation far ahead of exit depth`);
    else if (r > 15) add(-6, `FDV/liquidity ${r.toFixed(0)}x`);
    else add(6, `FDV/liquidity ${r.toFixed(1)}x`);
  }
  if (ageH != null) {
    if (ageH < 1) add(-12, `pool is ${Math.max(1, Math.round(ageH * 60))} min old — unproven`);
    else if (ageH < 24) add(-4, `pool is ${ageH.toFixed(1)}h old`);
    else if (ageH > 24 * 30) add(8, `pool survived ${Math.round(ageH / 24)} days`);
  }
  if (buys != null && sells != null && buys + sells > 20) {
    const ratio = buys / Math.max(1, sells);
    if (ratio >= 0.8 && ratio <= 2.5) add(6, `two-sided flow ${buys} buys / ${sells} sells (24h)`);
    else if (ratio > 4) add(-8, `one-sided buy flow ${buys}/${sells} — possible bait`);
    else if (ratio < 0.4) add(-10, `sell-dominated flow ${buys}/${sells} (24h)`);
  }
  if (chg24 != null && Math.abs(chg24) > 150) add(-8, `extreme 24h move ${chg24.toFixed(0)}%`);
  score = Math.max(0, Math.min(100, Math.round(score)));
  const verdict = score >= 65 ? "PASS" : score >= 45 ? "WATCH" : "AVOID";
  return { score, verdict, reasons, flags,
    metrics: { liquidityUsd: liq, volume24hUsd: vol24, fdvUsd: fdv, change24hPct: chg24,
               buys24h: buys, sells24h: sells, ageHours: ageH == null ? null : +ageH.toFixed(2),
               priceUsd: num(a.base_token_price_usd) } };
}
module.exports = { scorePool };
