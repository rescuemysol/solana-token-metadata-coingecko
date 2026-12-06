import { resolveSolanaTokenMetadata } from "../src/index.js"

const SAMPLE_MINTS = [
  "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v", // USDC
  "So11111111111111111111111111111111111111112",  // Wrapped SOL
  "DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263", // BONK
]

async function main() {
  const metadata = await resolveSolanaTokenMetadata(SAMPLE_MINTS)
  console.log(JSON.stringify(metadata, null, 2))
}

void main()
