# LongTail Scout — Solana Token Due-Diligence Agent

An AI-agent-style tool for the **Superteam × CoinGecko "Long Tail" hackathon (AI Agents track)**.
It screens new + trending Solana pools, scores each one with a transparent rule set, and writes
grounded due-diligence memos for any Solana token address. **Every number traces to a named
CoinGecko API endpoint** — if data is unavailable (e.g. key-only endpoints without a key), the
agent says so instead of inventing figures.

![Pool screen](screenshots/screen-1.png)
![Riskiest pools](screenshots/screen-2.png)

## Run it (zero dependencies, Node ≥ 18)

```bash
node server.js                      # web UI → http://localhost:8787
node server.js scout                # JSON brief: 40 pools screened, PASS/WATCH/AVOID
node server.js memo <token-address> # grounded memo for one Solana token
node test/score.test.js             # scoring tests
```

Works **without an API key** (public endpoints: trending/new pools, markets).
With a key it unlocks token info (mint/freeze authority, GT Score, holders), top holders and
onchain token price:

```bash
cp .env.example .env   # set COINGECKO_API_KEY, then:
COINGECKO_API_KEY=... node server.js
```

## How CoinGecko API is used

| Feature | Endpoint |
|---|---|
| Pool screen | `GET /onchain/networks/solana/trending_pools`, `GET /onchain/networks/solana/new_pools` |
| SOL market context | `GET /coins/markets?ids=solana` |
| Token memo: authority/GT Score/holders | `GET /onchain/networks/solana/tokens/{address}/info` (key) |
| Token memo: top pools | `GET /onchain/networks/solana/tokens/{address}?include=top_pools` (key) |
| Token memo: price/volume | `GET /onchain/simple/networks/solana/token_price/{address}` (key) |
| Token memo: concentration | `GET /onchain/networks/solana/tokens/{address}/top_holders` (Analyst key) |

Auth: `x-cg-pro-api-key` header against `https://pro-api.coingecko.com/api/v3` when a key is set;
public base otherwise. Responses are cached (2 min) with retry/backoff and a stale-cache fallback,
so rate limits degrade to slightly-old real data, never fabricated data.
Data attribution ("Data by CoinGecko API") is shown in the UI and every JSON payload.

**Scoring** (`src/score.js`) is our computation, not a CoinGecko field: liquidity depth,
volume/liquidity turnover, FDV/liquidity, pool age, buy/sell flow balance, extreme 24h moves →
0–100 score, PASS ≥65 / WATCH ≥45 / AVOID <45, with a human-readable reason for every point.

## How Solana is used

All onchain data is Solana (`network = solana`): live DEX pools, token authorities, holders and
prices for Solana tokens. The agent's job — screening Solana launches and flagging rug-shaped
pools (thin liquidity, live mint authority, one-sided flow, FDV far ahead of exit depth) — only
exists because of Solana's long tail of new tokens.

## Sample output

Real captured output: [`docs/sample-scout.json`](docs/sample-scout.json) (40 pools screened live),
[`docs/sample-memo.json`](docs/sample-memo.json) (live memo with Analyst key: Wrapped SOL, GT Score 89.6, 3.93M holders).

Not financial advice.
