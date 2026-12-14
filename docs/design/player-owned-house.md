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
- **In co-op** the room's host can pick the house (it's last in the lobby's maps, `COOP_MAPS`).
  Everyone walks round the host's house, and only the host builds: a guest's prompt says whose
  house it is.

## 2. Why it's a sink

A sink has to keep taking coins after the capped things are bought, so prices climb steeply by
tier, the same ladder for every piece (`HOUSE_TIER_PRICES`): a piece's first tiers are cheap
enough to start on, its last cost what a long run of raids banks. A maxed player banks about
10,000 coins a raid (the Chambers' sims, `META=max`), so a magic tier (750,000) is about 75
raids. The first ladder topped out at 1,500,000, which playtesting found too steep, so every tier
was halved.
More rooms, and more pieces in each, add to it without raising any one price.

## 3. How it's built

- **The map** is a ScapeRune recipe (`scaperune/maps/playerHouse.ts`): a hall with Varrock's stone
  walls and a wooden floor. OSRS's own house room templates are in squares the cache has no keys
  for, so the hall's our own. It's on squares 96-98 by 140-142: the map manager draws nothing at
  x 100 or past it, which the first try at 100 found.
- **Every tier of a piece stands on its hotspot at once**, stacked on its tiles (`Ground.place`,
  which doesn't refuse a taken tile; `Placer.solid` would), each as a copy of its loc that blocks
  nothing (`houseLoc`, `getWalkableLoc`). The sim blocks a piece's spots once it's built
  (`getHouseBoxes`, through `Sim.house` and `syncObjectCollision`), so a spot with nothing built
  is open floor, and anyone standing there as it goes up is put beside it. Before, an unbuilt
  piece was an invisible wall.
- **A tile holds 5 locs at most** in the renderer's scene (`Scene.addLoc`), so the hidden tiers
  are left out as the scene's built (`SceneBuilder.buildScene`'s `leftOut`), not after: the cape
  rack's six tiers crowded the Magic one out, and it never showed.
- **The game hides all but the built tier** with the renderer's hidden locs, as the title screen
  hides its bushes (`setHiddenLocs`). The list is worked out when the house changes, not each
  frame: a change reloads its map squares, never while walking round. Each old square is drawn
  until its new one can be (`MapManager.replaced`): before that, the whole hall blinked black for a
  moment on the website's build as a piece was built.
- **What's built** is `SaveData.house`, a piece's id to its tier (optional: no `SAVE_VERSION`
  change). `buildHouseTier` in `save.ts` checks the coins and the next tier, as `buyCosmetic` does,
  and the client writes it through `persist()`.
- **The hotspot prompt** is a field of `HudNumbers`, filled while the player stands by a hotspot,
  and a button on the HUD (phones too). The pause menu's House tab lists every piece, what it's
  built to and what its next tier costs (`GameClient.getHouseList`), in place of the run's
  Loadout and Combat, and there's no health bar: nothing in the house can hurt.
- **The tiers shown are the run's**, `Sim.house`: the player's save on their own, the host's
  (`GameStart.house`, cleaned by `cleanHouse` as a save is) in co-op. It's looks only, so it's in
  no hash. A build takes the coins from the builder's save, then goes in as a lockstep action
  (`{ kind: "house" }`), so every copy shows it at the same frame; the host's `CoopRun` takes none
  from a guest.
- **Found pets live in the hall**: each found pet not following anyone stands on a spot of its own
  (`PLAYER_HOUSE.petSpots`, `getHouseResidents`) and ambles about near it. They're
  `PetFollowers`' residents (`hero` -1, a `home`), drawn only, like a follower, so nothing about
  them is in the sim. In co-op they're the host's (`GameStart.housePets`).
- **Leaving**: a walk round the house has no end of its own, so the host's Leave house ends the
  run (`coop.end`), and each guest's game leaves it when the room says it's stopped
  (`CoopLobby.onRunEnded`). A guest's own Leave house leaves the party, as from any run.

## 4. The first room: the hall

| Piece     | Tiers (cache locs)                                                     |
| --------- | ---------------------------------------------------------------------- |
| Cape rack | Oak, teak, mahogany, gilded, marble, magic (18766-18771)               |
| Table     | Wood, oak, teak, mahogany, opulent (13293, 13294, 13296, 13298, 13299) |
| Fireplace | Clay, limestone, marble, lit (6781, 6783, 6785)                        |
| Wardrobe  | Oak, teak, mahogany, gilded (13157, 13159, 13160, 13161)               |
| Benches   | Wooden, oak, carved oak, teak (13300-13303)                            |

## 5. Later

- More rooms: a trophy hall whose mounted heads come from bosses killed, a costume room showing
  Wardrobe pieces.
