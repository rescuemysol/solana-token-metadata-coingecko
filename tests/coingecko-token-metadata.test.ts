import { beforeEach, describe, expect, it, vi } from "vitest"
import {
  COINGECKO_SOLANA_TOKENS_MULTI_BASE,
  resetTokenMetadataCache,
  resolveSolanaTokenMetadata,
} from "../src/index.js"

const USDC_MINT = "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v"
const BONK_MINT = "DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263"

function makeJsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json" },
  })
}

describe("solana-token-metadata-coingecko", () => {
  beforeEach(() => {
    resetTokenMetadataCache()
  })

  it("resolves token name, symbol, logo, and decimals from CoinGecko GeckoTerminal", async () => {
    const fetchMock = vi.fn<typeof fetch>().mockResolvedValue(
      makeJsonResponse({
        data: [
          {
            id: `solana_${USDC_MINT}`,
            attributes: {
              address: USDC_MINT,
              name: "USD Coin",
              symbol: "USDC",
              image_url:
                "https://coin-images.coingecko.com/coins/images/6319/large/usdc.png",
              decimals: 6,
            },
          },
          {
            id: `solana_${BONK_MINT}`,
            attributes: {
              address: BONK_MINT,
              name: "Bonk",
              symbol: "BONK",
              image_url: "missing.png",
              decimals: 5,
            },
          },
        ],
      })
    )

    const result = await resolveSolanaTokenMetadata(
      [USDC_MINT, BONK_MINT, "not-a-valid-mint"],
      { fetchImpl: fetchMock }
    )

    expect(fetchMock).toHaveBeenCalledTimes(1)
    expect(String(fetchMock.mock.calls[0]?.[0])).toBe(
      `${COINGECKO_SOLANA_TOKENS_MULTI_BASE}/${USDC_MINT},${BONK_MINT}`
    )
    expect(result[USDC_MINT]).toEqual({
      address: USDC_MINT,
      name: "USD Coin",
      symbol: "USDC",
      logoUrl:
        "https://coin-images.coingecko.com/coins/images/6319/large/usdc.png",
      decimals: 6,
      source: "coingecko-geckoterminal",
    })
    // Placeholder "missing.png" is filtered to null
    expect(result[BONK_MINT]?.logoUrl).toBeNull()
  })

  it("caches resolved mints in memory and avoids redundant CoinGecko calls", async () => {
    const fetchMock = vi.fn<typeof fetch>().mockResolvedValue(
      makeJsonResponse({
        data: [
          {
            attributes: {
              address: USDC_MINT,
              name: "USD Coin",
              symbol: "USDC",
              image_url: "https://coin-images.coingecko.com/usdc.png",
              decimals: 6,
            },
          },
        ],
      })
    )

    await resolveSolanaTokenMetadata([USDC_MINT], { fetchImpl: fetchMock })
    const second = await resolveSolanaTokenMetadata([USDC_MINT], {
      fetchImpl: fetchMock,
    })

    expect(fetchMock).toHaveBeenCalledTimes(1)
    expect(second[USDC_MINT]?.symbol).toBe("USDC")
  })

  it("splits requests above 30 mints into separate CoinGecko batches", async () => {
    const mints = Array.from(
      { length: 35 },
      (_, i) => `111111111111111111111111111111${String(i + 10).padStart(2, "0")}`
    )
    const fetchMock = vi.fn<typeof fetch>().mockImplementation(async () =>
      makeJsonResponse({ data: [] })
    )

    await resolveSolanaTokenMetadata(mints, { fetchImpl: fetchMock })
    expect(fetchMock).toHaveBeenCalledTimes(2)
  })

  it("degrades gracefully on CoinGecko HTTP 429 or network errors", async () => {
    const fetchMock = vi
      .fn<typeof fetch>()
      .mockResolvedValue(makeJsonResponse({ error: "Rate limited" }, 429))

    const result = await resolveSolanaTokenMetadata([USDC_MINT], {
      fetchImpl: fetchMock,
    })
    expect(result).toEqual({})
  })
})
