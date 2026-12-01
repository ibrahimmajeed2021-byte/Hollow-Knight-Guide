# v1.13.0 balancing

Approved 1082-card distribution: 370/250/210/155/84/13. Base weights: 5000/2500/1500/730/255/15. Adaptive caps: 1/1.5/2.5/4/6/10 by number of completed current rarity pools; redistribution never exceeds half of completed weight.

The generated assignment manifest is pinned to old revision 1082-60bb0261 and new revision 1082-fe8e64b2. The ranking proposal uses previous progression categories and encounter evidence; individual assignments are design estimates, not newly fact-checked encounter ratings. All thirteen existing Mythics are retained. Builds and staging reject an unexpected revision or arbitrary card changes.

Deploy the Guide catalogue before the matching game v1.13.0 build. Old game builds contain their own same-origin catalogue snapshot, so the API upload does not change their pack rules. The staged audio cache remains required and is validated by hash. Do not deploy raw Guide public files over the soundtrack stage.

Run `npm run test:gacha-catalogue && npm run build:api && npm run audit:gacha-descriptions && node scripts/check-gacha-rebalance.mjs` before deploying.

The game migrates legacy Normal Mode rewards from an immutable old-ID snapshot, keeps historical rarities and stats, and computes collection requirements from the new catalogue.
