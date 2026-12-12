const assert = require("assert");
const { scorePool } = require("../src/score");
const pool = (a) => ({ attributes: a });
const old = new Date(Date.now() - 90 * 864e5).toISOString(), fresh = new Date().toISOString();
const good = scorePool(pool({ reserve_in_usd: "500000", volume_usd: { h24: "400000" }, fdv_usd: "2000000",
  price_change_percentage: { h24: 5 }, transactions: { h24: { buys: 300, sells: 280 } }, pool_created_at: old }));
assert.strictEqual(good.verdict, "PASS", JSON.stringify(good));
const rug = scorePool(pool({ reserve_in_usd: "800", volume_usd: { h24: "90000" }, fdv_usd: "9000000",
  price_change_percentage: { h24: 400 }, transactions: { h24: { buys: 900, sells: 10 } }, pool_created_at: fresh }));
assert.strictEqual(rug.verdict, "AVOID", JSON.stringify(rug));
assert.ok(rug.flags.length >= 3);
const empty = scorePool(pool({}));
assert.ok(empty.score >= 0 && empty.score <= 100);
console.log("score.test.js: 3/3 pass", { good: good.score, rug: rug.score });
