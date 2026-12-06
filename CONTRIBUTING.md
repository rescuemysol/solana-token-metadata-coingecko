# Contributing

Thank you for your interest in contributing to `solana-token-metadata-coingecko`!

## Scope

This package focuses strictly on lightweight, zero-dependency Solana token metadata resolution powered by CoinGecko's public GeckoTerminal API. Please keep pull requests focused on this scope.

## Local Setup

```bash
npm install
npm run typecheck
npm test
```

## Guidelines

1. Keep runtime dependencies at **zero** — rely only on standard Web APIs (`fetch`, `AbortController`, `URL`).
2. Add or update unit tests in `tests/` for any bug fix or feature change (mock `fetchImpl` so tests run offline and deterministically).
3. Ensure `npm run typecheck` and `npm test` pass cleanly before opening a pull request.
4. Keep commits small, descriptive, and focused on a single change.

## Reporting Issues

When opening an issue, please include:
- The Solana mint address(es) involved (if applicable)
- Runtime environment (Node.js version, Cloudflare Workers, Bun, Deno, or browser)
- Expected vs. actual behavior
