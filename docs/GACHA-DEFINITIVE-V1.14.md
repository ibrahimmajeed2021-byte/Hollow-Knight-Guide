# v1.14.0 — The Definitive Catalogue (stage 1)

Start with the exact v1.13.0 catalogue. Run `npm run build:api && node scripts/audit-definitive-catalogue.mjs`. The audit generates JSON and CSV review queues under public/api/gacha. These are developer reports, not new gameplay endpoints, and must not be treated as evidence of completed manual review. Each card's current tier, original tier, original rationale, encounter metadata, region membership and artwork provenance are shown.

Review order:
1. Replace symbolic artwork only with exact-subject, correct-game, sourced images whose use is permitted. Preserve fallbacks; don't assign unrelated art, or describe an original symbolic illustration as a screenshot. Review low-resolution originals separately.
2. Verify first access, route gates, encounter difficulty and source identity against actual games or authoritative references. Music and endings require separate thematic/acquisition reasoning. Category-only estimates and large tier shifts are priorities, not automatic errors.
3. Review region membership using actual encounter/acquisition evidence; no cross-game names. Some tracks, epilogues and global items properly have no region.
4. If a tier swap is needed, preserve the agreed 370/250/210/155/84/13 totals and all card IDs; retain the thirteen original Mythics unless explicitly approved. Do not adjust runtime odds merely to accommodate a source correction. The v1.13.0 build pins both old and new catalogue fingerprints; any real rarity correction requires a coordinated new revision, explicit transition guard, new save entitlement migration and game-side validation. Likewise a regional requirement change must preserve existing earned rewards.
5. Verify all previous card IDs, descriptions, soundtrack IDs, theme design tiers, scores, statistics, Normal and Endless saves, older backups and partially revealed packs. Test iPhone PWA update, accessibility and physical-device energy use.

Stage 1 only inventories and flags cards for evidence-based review. It does not approve or change any card, bump the game version, or deploy either site.

## First implementation batch

Eight previously symbolic cards now reference visually inspected 800px wiki screenshots, with fallback SVGs retained. The wiki identifies these images as Team Cherry copyrighted material under its own fair-use rationale; permission to publish them in this web game is not established. Review usage rights before merging or deploying; the draft does not copy or rehost images. The wiki FAQ for game-related media is https://www.teamcherry.com.au/faq.

The Hunter and Tiso are corrected to NPCs after the pinned rarity manifest is applied. Both keep their old IDs and exact rarity; the revised category fingerprint requires a matched app update. The other two initial encounter reviews (Battle Obble and Boofly) record source-backed proposed tiers only. A future rarity-changing batch must pair swaps and preserve previously earned rewards.

## Second artwork batch

Added 23 location-specific in-game screenshots. Each thumbnail was opened and inspected, and its file title or caption identifies the subarea. In-game scenes are not marked as original artwork. All fallback SVGs and the catalogue fingerprint are preserved. Remaining gaps expected: 38. Permission for public reuse remains unresolved.

### Third artwork batch
Ten additional verified screenshots: Eternal Ordeal, Dreamers, Unnamed Moth, Zote arena encounter, Tipp & Pill, Weavenest Absolom entrance, Cindril bench, Murglin interior, Cogwork Statues, and Silksong Mister Mushroom. Expected remaining symbolic cards: 28. Rights review still required.

Lake of Unn shrine and Teacher's Archives lore tablet screenshots inspected and added. Expected remaining symbolic cards: 26.

## Remaining artwork batch
Five further subject/local-landmark images and 21 explicitly labelled contextual substitutes. The latter retain `needsSpecificArtwork:true` for future refinement but use a related item, parent region, NPC location, or grave image as their primary art. Contextual donors are explicit, same-game and already mapped, not chosen randomly. No cards or region requirements change. The original symbolic SVG remains a network-failure fallback. Public reuse permission remains unresolved.

## Encounter-based review batch 1

17 explicit tier adjustments across both games, with 12 retained assignments documented. The six promoted enemies are more restricted or later than their initial classification. Five fixed earlier progression acquisitions move Rare to Uncommon, and six early soundtrack cards move Uncommon to Common. These are design judgments supported by source-linked encounter/acquisition facts, not objective game-native rarity ratings. Totals remain 370/250/210/155/84/13, including each game's tier totals. All thirteen Mythics remain unchanged. Zote's two legacy IDs remain pending identity review. Audit coverage is partial; other cards remain candidates, not source-reviewed. A coordinated save reward migration is required before release.

## Full-catalogue screening: second adjustment batch

The complete ID/tier manifest was inspected by game and category, including bosses, enemies, NPCs, areas, equipment, upgrades, music, endings, and quests. Twenty-one further source-linked adjustments are explicit in gacha-definitive-reviews.json. Keep all per-game and combined tier counts identical to v1.13.0. This is a catalogue-wide screening and targeted source-verification pass, not 1,082 independently sourced encounters; unresolved entries remain marked for review. No automatic tier assignments based on alphabetical order or unsupported assumptions.

### Whole-catalogue evidence report
Run `npm run build:api && node scripts/audit-definitive-catalogue.mjs && node scripts/audit-gacha-rarity-screening.mjs`. The new report has exactly one row per card, with category-specific evaluation criteria, current/previous rarity, known location/act/acquisition data, source record, evidence status, and decision or unresolved flags. The CSV and JSON are downloadable from the Guide audit run. It does not claim that every wiki page has been individually inspected. Provisional retains are not source approvals. The catalogue remains unchanged except for the explicit reviewed adjustments.

## Regional evidence review — first batch
Explicit same-game location overrides for thirteen cards, including individual Dreamers, named fleas and soundtrack usage. Real shared encounters and parent inheritance remain. General music may remain game-wide. No cards, rarities, scores or theme designs change. The build reports every membership addition/removal, and exact old requirements for themes with added cards. Before deployment, bundle that verified v1.13 snapshot in the game, migrate earned regional rewards once, and verify old/new requirements against the production baseline. Further regional and rarity source checks remain open.

## Remaining unassigned cards — second batch
All 75 previously unassigned IDs inventoried. {"assigned":37,"game-wide":22,"needs-source-review":11,"unrepresented-region":4,"upcoming-content":1}. Exact supported associations added without forcing game-wide tracks, travelling encounters, aggregate cards, unrepresented surface locations or upcoming content into unrelated collections. Bay Hermit Crab remains a collectible with an existing ID pending future content review. Remaining uncertain cards explicitly marked for source review. The old regional snapshot must be regenerated and compared against v1.13 production before release.

### Additional source checks
Seven further unassigned cards mapped: Lifeseed, five Hollow Knight/Silksong music associations and Incisive Battle. Forty-four of the 75 original unassigned IDs now have regional requirements; 22 game-wide, four unrepresented locations, one upcoming-content card and four uncertain audio variants remain unassigned. Source-backed thematic music associations are distinguished from exact encounter locations.
