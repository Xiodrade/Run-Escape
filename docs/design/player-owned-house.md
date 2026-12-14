# The player-owned house: design

A place to spend banked coins once the shop, the Armoury and the Wardrobe are bought out. A house
you walk round, with real Construction furniture you build and upgrade, tier by tier, from oak to
magic. It gives no power: nothing in it changes a run.

## 1. What it is

- A **House** tile on the title screen's menu takes the player into their house: a map to walk
  round (`fun.explore`, no waves), as their adventurer, with nothing to fight.
- Each piece of furniture stands on a **hotspot**. Walking up to one shows what's there and what
  the next tier costs, with a button to build it. Building takes the coins from the bank and the
  piece changes in front of them.
- Leaving goes back to the title, with no results screen and no run recorded.

## 2. Why it's a sink

A sink has to keep taking coins after the capped things are bought, so prices climb steeply by
tier, the same ladder for every piece (`HOUSE_TIER_PRICES`): a piece's first tiers are cheap
enough to start on, its last cost what a long run of raids banks. A maxed player banks about
10,000 coins a raid (the Chambers' sims, `META=max`), so a magic tier is about a hundred raids.
More rooms, and more pieces in each, add to it without raising any one price.

## 3. How it's built

- **The map** is a ScapeRune recipe (`scaperune/maps/playerHouse.ts`): a hall with Varrock's stone
  walls and a wooden floor. OSRS's own house room templates are in squares the cache has no keys
  for, so the hall's our own. It's on squares 96-98 by 140-142: the map manager draws nothing at
  x 100 or past it, which the first try at 100 found.
- **Every tier of a piece stands on its hotspot at once**, stacked on its tiles (`Ground.place`,
  which doesn't refuse a taken tile; `Placer.solid` would). All of a piece's tiers share a
  footprint, so its collision is the same whichever shows.
- **The game hides all but the built tier** with the renderer's hidden locs, as the title screen
  hides its bushes (`setHiddenLocs`). The list is worked out when the house changes, not each
  frame: a change reloads its map square, so it's a moment's hitch as a piece is built, never
  while walking round.
- **What's built** is `SaveData.house`, a piece's id to its tier (optional: no `SAVE_VERSION`
  change). `buildHouseTier` in `save.ts` checks the coins and the next tier, as `buyCosmetic` does,
  and the client writes it through `persist()`.
- **The hotspot prompt** is a field of `HudNumbers`, filled while the player stands by a hotspot,
  and a button on the HUD (phones too).

## 4. The first room: the hall

| Piece     | Tiers (cache locs)                                                     |
| --------- | ---------------------------------------------------------------------- |
| Cape rack | Oak, teak, mahogany, gilded, marble, magic (18766-18771)               |
| Table     | Wood, oak, teak, mahogany, opulent (13293, 13294, 13296, 13298, 13299) |
| Fireplace | Clay, limestone, marble, lit (6781, 6783, 6785)                        |
| Wardrobe  | Oak, teak, mahogany, gilded (13157, 13159, 13160, 13161)               |
| Benches   | Wooden, oak, carved oak, teak (13300-13303)                            |

## 5. Later

- More rooms: a trophy hall whose mounted heads come from bosses killed, a menagerie where found
  pets wander, a costume room showing Wardrobe pieces.
- Found pets standing about the house (`MapDef.props` drawn only for found pets).
