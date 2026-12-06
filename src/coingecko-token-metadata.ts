/**
 * Zero-API-key Solana token metadata resolver powered by CoinGecko's
 * GeckoTerminal Public API (`api.geckoterminal.com/api/v2/networks/solana/tokens/multi`).
 */

import type {
  ResolveTokenMetadataOptions,
  SolanaTokenMetadata,
} from "./types.js"

export const COINGECKO_SOLANA_TOKENS_MULTI_BASE =
  "https://api.geckoterminal.com/api/v2/networks/solana/tokens/multi"

export const COINGECKO_MAX_BATCH_SIZE = 30

const SOLANA_BASE58_RE = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/
const DEFAULT_HIT_TTL_MS = 60 * 60 * 1000 // 1 hour
const DEFAULT_MISS_TTL_MS = 10 * 60 * 1000 // 10 minutes
const DEFAULT_TIMEOUT_MS = 6_000
const MAX_CACHE_ENTRIES = 1_000

interface GeckoTerminalTokenItem {
  id?: string
  attributes?: {
    address?: string
    name?: string | null
    symbol?: string | null
    image_url?: string | null
    decimals?: number | null
  }
}

interface GeckoTerminalMultiResponse {
  data?: GeckoTerminalTokenItem[]
}

interface CacheEntry {
  value: SolanaTokenMetadata | null
  expiresAt: number
}

const metadataCache = new Map<string, CacheEntry>()

/**
 * Clear all cached CoinGecko token metadata entries.
 */
export function resetTokenMetadataCache(): void {
  metadataCache.clear()
}

function setCachedEntry(
  address: string,
  value: SolanaTokenMetadata | null,
  ttlMs: number,
  now: number
): void {
  if (metadataCache.size >= MAX_CACHE_ENTRIES && !metadataCache.has(address)) {
    const oldestKey = metadataCache.keys().next().value
    if (oldestKey !== undefined) {
      metadataCache.delete(oldestKey)
    }
  }
  metadataCache.set(address, { value, expiresAt: now + ttlMs })
}

function normalizeLogoUrl(raw: string | null | undefined): string | null {
  if (!raw) return null
  const trimmed = raw.trim()
  if (!trimmed.startsWith("https://")) return null
  if (trimmed.toLowerCase().includes("missing.png")) return null
  return trimmed
}

function chunkMints(mints: readonly string[], size: number): string[][] {
  const chunks: string[][] = []
  for (let i = 0; i < mints.length; i += size) {
    chunks.push(mints.slice(i, i + size))
  }
  return chunks
}

async function fetchBatchFromCoinGecko(
  mints: readonly string[],
  fetchImpl: typeof fetch,
  timeoutMs: number
): Promise<Map<string, SolanaTokenMetadata>> {
  const result = new Map<string, SolanaTokenMetadata>()
  if (mints.length === 0) return result

  const encoded = mints.map((m) => encodeURIComponent(m)).join(",")
  const url = `${COINGECKO_SOLANA_TOKENS_MULTI_BASE}/${encoded}`

  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), timeoutMs)

  try {
    const response = await fetchImpl(url, {
      method: "GET",
      headers: {
        Accept: "application/json;version=20230302",
      },
      signal: controller.signal,
    })

    if (!response.ok) {
      await response.body?.cancel().catch(() => undefined)
      return result
    }

    const payload = (await response.json()) as GeckoTerminalMultiResponse
    for (const item of payload.data ?? []) {
      const attrs = item.attributes
      const address = attrs?.address?.trim()
      const name = attrs?.name?.trim()
      const symbol = attrs?.symbol?.trim()
      if (!address || (!name && !symbol)) continue

      result.set(address, {
        address,
        name: name || symbol || address,
        symbol: symbol || name || "",
        logoUrl: normalizeLogoUrl(attrs?.image_url),
        decimals:
          typeof attrs?.decimals === "number" && Number.isFinite(attrs.decimals)
            ? attrs.decimals
            : null,
        source: "coingecko-geckoterminal",
      })
    }
  } catch {
    // Graceful degradation: never throw on network or rate-limit errors
  } finally {
    clearTimeout(timer)
  }

  return result
}

/**
 * Resolve Solana token metadata (name, symbol, logo, decimals) for one or many
 * mint addresses using CoinGecko's public GeckoTerminal batch endpoint.
 */
export async function resolveSolanaTokenMetadata(
  mintAddresses: readonly string[],
  options: ResolveTokenMetadataOptions = {}
): Promise<Record<string, SolanaTokenMetadata>> {
  const fetchImpl = options.fetchImpl ?? fetch
  const timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS
  const hitTtlMs = options.hitTtlMs ?? DEFAULT_HIT_TTL_MS
  const missTtlMs = options.missTtlMs ?? DEFAULT_MISS_TTL_MS
  const bypassCache = options.bypassCache ?? false
  const now = Date.now()

  const validUnique: string[] = []
  const seen = new Set<string>()
  for (const raw of mintAddresses) {
    const trimmed = raw.trim()
    if (!trimmed || seen.has(trimmed) || !SOLANA_BASE58_RE.test(trimmed)) {
      continue
    }
    seen.add(trimmed)
    validUnique.push(trimmed)
  }

  const resolved: Record<string, SolanaTokenMetadata> = {}
  const toFetch: string[] = []

  for (const address of validUnique) {
    if (!bypassCache) {
      const cached = metadataCache.get(address)
      if (cached && cached.expiresAt > now) {
        if (cached.value) {
          resolved[address] = cached.value
        }
        continue
      }
    }
    toFetch.push(address)
  }

  if (toFetch.length === 0) return resolved

  const batches = chunkMints(toFetch, COINGECKO_MAX_BATCH_SIZE)
  for (const batch of batches) {
    const fetched = await fetchBatchFromCoinGecko(batch, fetchImpl, timeoutMs)
    const fetchedAt = Date.now()
    for (const address of batch) {
      const entry = fetched.get(address) ?? null
      if (entry) {
        resolved[address] = entry
        if (!bypassCache) {
          setCachedEntry(address, entry, hitTtlMs, fetchedAt)
        }
      } else if (!bypassCache && fetched.size > 0) {
        setCachedEntry(address, null, missTtlMs, fetchedAt)
      }
    }
  }

  return resolved
}
