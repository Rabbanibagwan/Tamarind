# Tamarind Mandi

Offline-first Expo + TypeScript billing app for tamarind merchants / commission agents.

**App ID:** `com.tamarindmandi.billing`  
**Version:** 1.0.0  
**Suit rule:** `Math.ceil(bagWeight / 20)` per bag (not floor, not combined).

## Commands

```bash
cd tamarind-mandi
npm install --legacy-peer-deps
npm test
npm run typecheck
npm run lint
npm start
```

## Isolation

This package is independent of `apps/mobile`, `apps/web`, and `packages/core`.
It uses its own SQLite database (`tamarind_mandi.db`) and billing engine.
