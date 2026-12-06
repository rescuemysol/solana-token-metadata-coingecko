# solana-token-metadata-coingecko

A lightweight, zero-dependency TypeScript utility for resolving Solana SPL Token and Token-2022 mint addresses into human-readable **names, symbols, logos, and decimals** using **CoinGecko's public GeckoTerminal API** — with **no API key** and **zero Solana RPC calls**.

Extracted as a standalone open-source module from **rescuemysol**.

---

## Why this exists

Showing raw truncated mint addresses (like `EPjF...Dt1v`) in wallet and token dashboards creates unnecessary cognitive load, while fetching on-chain Metaplex metadata per mint strains limited Solana RPC quotas.

This module offloads token metadata lookup to CoinGecko's public Solana on-chain batch endpoint:

- **Zero API key required** (uses CoinGecko's public GeckoTerminal v2 endpoint)
- **Zero Solana RPC usage** (keeps your RPC quota strictly for balances and transactions)
- **Automatic batching** (up to 30 mint addresses per HTTP request)
- **Bounded in-memory TTL cache** (1-hour hit cache, 10-minute miss cache, max 1,000 entries)
- **Safe by default** (base58 validation, HTTPS-only logo filtering, `missing.png` placeholder stripping, request timeouts, graceful degradation)
- **Zero runtime dependencies** (uses standard Web `fetch` and `AbortController` — works in Node.js 18+, Cloudflare Workers, Deno, Bun, and browsers)

---

## How CoinGecko is used

The resolver calls CoinGecko's public GeckoTerminal Solana multi-token endpoint:

```http
GET https://api.geckoterminal.com/api/v2/networks/solana/tokens/multi/{mint1,mint2,...,mint30}
Accept: application/json;version=20230302
```

1. **Deduplicate & validate** input mint addresses against Solana's base58 address format (`32–44` base58 characters).
2. **Check the in-memory TTL cache** first so repeat lookups return immediately without hitting CoinGecko.
3. **Chunk uncached mints** into batches of at most `30` addresses (CoinGecko's batch limit for `/tokens/multi`).
4. **Parse & normalize** each returned token's `address`, `name`, `symbol`, `image_url` (discarding non-HTTPS URLs and `missing.png` placeholders), and `decimals`.
5. **Degrade gracefully** — if a batch times out, rate-limits, or encounters an unlisted mint, the resolver never throws and returns whatever metadata succeeded.

---

## Quickstart

```ts
import { resolveSolanaTokenMetadata } from "./src/index.js"

const metadata = await resolveSolanaTokenMetadata([
  "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v", // USDC
  "So11111111111111111111111111111111111111112",  // Wrapped SOL
  "DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263", // BONK
])

console.log(metadata)
```

Example output:

```json
{
  "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v": {
    "address": "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v",
    "name": "USD Coin",
    "symbol": "USDC",
    "logoUrl": "https://coin-images.coingecko.com/coins/images/6319/large/usdc.png",
    "decimals": 6,
    "source": "coingecko-geckoterminal"
  }
}
```

---

## API Reference

### `resolveSolanaTokenMetadata(mintAddresses, options?)`

Resolves an array of Solana mint addresses into a `Record<string, SolanaTokenMetadata>`.

| Option | Type | Default | Description |
| --- | --- | --- | --- |
| `fetchImpl` | `typeof fetch` | Global `fetch` | Custom `fetch` implementation (useful for testing or custom runtimes). |
| `timeoutMs` | `number` | `6000` | Per-batch request timeout in milliseconds. |
| `hitTtlMs` | `number` | `3600000` (1h) | Cache TTL for resolved tokens. |
| `missTtlMs` | `number` | `600000` (10m) | Cache TTL for mints absent from a successful CoinGecko response. |
| `bypassCache` | `boolean` | `false` | Skip reading and writing the in-memory cache. |

### `resetTokenMetadataCache()`

Clears all cached entries in memory.

### Constants

- `COINGECKO_SOLANA_TOKENS_MULTI_BASE`: `"https://api.geckoterminal.com/api/v2/networks/solana/tokens/multi"`
- `COINGECKO_MAX_BATCH_SIZE`: `30`

---

## Development

```bash
npm install
npm run typecheck
npm test
npm run build
```

---

## Attribution & Rate Limits

Token metadata is powered by **CoinGecko** via the public GeckoTerminal v2 API (~30 requests/minute on the unauthenticated public tier). Always keep server-side caching enabled in production to stay well within free limits.

## Contributing

Contributions are welcome! See [CONTRIBUTING.md](./CONTRIBUTING.md) and [CODE_OF_CONDUCT.md](./CODE_OF_CONDUCT.md).

## License

[MIT](./LICENSE)
