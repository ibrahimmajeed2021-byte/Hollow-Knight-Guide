# v1.13.0 rarity and progression rebalance — stage 1

The initial audit is read-only. Run `npm run build:api` then `node scripts/audit-gacha-balance.mjs`. It compares the existing playable catalogue with the illustrative 460/280/180/105/45/12 allocation, using the existing per-pack adaptive weights and 256 seeded full-collection simulations. These results describe pool sizes, not individual reassignment decisions.

Release gates:

- Preserve every card ID, game, category, artwork, description, soundtrack mapping, and region membership.
- Keep the six base rarity weights and historical pack scores unless explicitly revised in a later design decision.
- Store a complete, revision-pinned prior rarity mapping before changing assignments. Permit only the explicit old-to-new mapping through the existing deployment guard; reject arbitrary rarity changes or removed IDs.
- Recompute rarity collection progress and completion achievement/theme requirements from the new catalogue using unique card IDs. Preserve legitimately earned old rarity completion rewards with an explicit versioned migration, including normal-mode backup imports. Do not grant new rewards based on incomplete catalogue data or Endless progress.
- Preserve lifetime pull statistics, score milestones, saved pack rarities, history and personal bests as originally earned. Clearly distinguish current collection classifications from historical pull classifications.
- Re-evaluate regional achievement difficulty and theme difficulty with actual per-card probabilities and pool sizes; leave region membership and cosmetic art intact.
- Test new/legacy saves, partially revealed packs, old backups, previously earned/equipped themes, notification receipts, duplicate handling, all modes, and mismatched API revisions. No live rarity changes until both repos are ready.

No gameplay changes in this stage.