export interface SolanaTokenMetadata {
  /** Base58 Solana token mint address. */
  address: string
  /** Human-readable token name from CoinGecko (GeckoTerminal). */
  name: string
  /** Token ticker symbol (e.g. USDC, BONK, SOL). */
  symbol: string
  /** Validated HTTPS token logo URL, or null when unavailable. */
  logoUrl: string | null
  /** Token decimal precision, or null when omitted. */
  decimals: number | null
  /** Attribution identifier for the metadata provider. */
  source: "coingecko-geckoterminal"
}

export interface ResolveTokenMetadataOptions {
  /** Custom fetch implementation (defaults to global fetch). */
  fetchImpl?: typeof fetch
  /** Request timeout per CoinGecko batch in milliseconds (default: 6000). */
  timeoutMs?: number
  /** In-memory cache TTL for resolved tokens in milliseconds (default: 1 hour). */
  hitTtlMs?: number
  /** In-memory cache TTL for unlisted tokens in milliseconds (default: 10 minutes). */
  missTtlMs?: number
  /** When true, skips reading from and writing to the in-memory cache. */
  bypassCache?: boolean
}
