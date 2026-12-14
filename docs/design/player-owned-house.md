# The player-owned house: design

A place to spend banked coins once the shop, the Armoury and the Wardrobe are bought out. A house
built as OSRS's Construction is: rooms on a grid, each with its hotspots, built and upgraded tier
by tier with real Construction furniture. It gives no power: nothing in it changes a run.

## 1. What it is

- A **House** tile on the title screen's menu takes the player into their house: a map to walk
  round (`fun.explore`, no waves), as their adventurer, with nothing to fight. A new house is a
  garden (the way in) and a parlour.
- **Build mode** (a button by the hero's own, `toggleHouseBuild`) is as OSRS's: every hotspot with
  nothing built shows its placeholder (the cache's "X space" loc), walking up to a hotspot shows
  what's there and what its next tier costs with a button to build it, and a door to nothing shows
  OSRS's white door hotspot (15305): walking into it offers a room to add past it. Out of build
  mode an empty hotspot shows nothing and is open floor, a door to nothing is wall, and there are
  no prompts but a trophy pedestal's find's name.
- **Rooms** go on a grid of 7 by 7 slots, 8 tiles each, as the OSRS Wiki has them: every walled
  room has its own four walls, and doors in the middle of the sides its kind has them on
  (`HouseRoomKind.doors`: the garden, menagerie and trophy hall four, the parlour and dining room
  three, the kitchen two at a corner, the costume room one). Two rooms join where both have a door
  on the side they share (`isDoorJoined`). A new room is turned, a quarter at a time, to the least
  turn that joins it to one there (`fitRotation`), and its hotspots turn with it (`turnSpot`). The
  kinds, their prices and their hotspots are `scaperune/maps/houseRooms.ts`.
- **Found pets live in the menageries**, a spot each (`petSpots`): none without one.
- **Finds stand in the trophy halls**: each built pedestal shows one of the player's Collection
  log finds, the newest first, pets left out (`getHouseDisplays`), as an item model turning on it
  (`GameView.drawHouseDisplays`, its height the tier's `top`). Its item models are baked as the
  player goes in (`GameAssets.loadObjs`); in co-op they're the host's (`GameStart.houseTrophies`).
- Leaving goes back to the title, with no results screen and no run recorded.
- **In co-op** the room's host can pick the house (it's last in the lobby's maps, `COOP_MAPS`).
  Everyone walks round the host's house, and only the host builds its furniture: a guest has no
  build mode. Rooms are added in one's own house alone (adding one builds the map again).

Steven's call after the first version (one hall of five pieces, always shown, always solid): the
placeholders had to work as OSRS's do, rooms had to be added as in Construction, and pets and
trophies needed somewhere to be.

## 2. Why it's a sink

A sink has to keep taking coins after the capped things are bought, so prices climb steeply by
tier: every hotspot's tiers run along the same ladder (`HOUSE_TIER_PRICES`), its first at the
ladder's first and its last at its last whatever its number of tiers (`getHouseTierPrice`). A
maxed player banks about 10,000 coins a raid (the Chambers' sims, `META=max`), so a top tier
(750,000) is about 75 raids. The first ladder topped out at 1,500,000, which playtesting found too
steep, so every tier was halved. Rooms cost 10,000 to 100,000 each, and every room brings more
hotspots, so the sink grows with the house without raising any one price.

## 3. How it's built

- **The map** is a ScapeRune recipe built from the player's rooms (`houseRecipe(layout)` in
  `scaperune/maps/playerHouse.ts`): each room's floor, Varrock's stone walls round the walled ones
  (two back to back between rooms, as OSRS's are, a doorway through both where their doors join),
  every hotspot's placeholder and tiers, and a door hotspot stacked on the wall of each door to
  nothing (`getOpenDoors`; the garden's on its open edge), in a black void. OSRS's own room templates are in squares the cache has
  no keys for, so the rooms are our own. It's on squares 96-98 by 140-142: the map manager draws
  nothing at x 100 or past it, which the first try at 100 found.
- **The client builds it as the player goes in** (`GameClient.installHouse`): the squares for their
  rooms replace the last house's (`addCustomMapSquares`, `renderer.clearMaps`, `forgetGrid`), and
  `markRecipeInstalled` keeps `installRecipe` from putting the shipped recipe over them. The
  shipped recipe (`PLAYER_HOUSE_RECIPE`) is one of every room (`SHOWCASE_LAYOUT`), for the map's
  checks, its pinned hash and what the slim cache keeps. Adding a room pays, saves, and starts the
  house again with the player where they stood (`addHouseRoom`, `startRun`'s `houseAt`), behind a
  loading screen (`leaveRun(false)`): through the title, the menu flashed up.
- **Houses from before doors** (rooms with no turn, every side open) gave their rooms' and tiers'
  coins back as they loaded (`getOldHouseRefund`), as the first hall did: under the doors' rules
  their rooms might not join.
- **Every tier of a hotspot, and its placeholder, stands on its spot at once**, stacked on its
  tiles (`Ground.place`, which doesn't refuse a taken tile; `Placer.solid` would), each as a copy
  of its loc that blocks nothing (`houseLoc`, `getWalkableLoc`). The sim blocks a hotspot's spots
  once it's built (`getHouseBoxes`, through `Sim.house` and `syncObjectCollision`), so a spot with
  nothing built is open floor, and anyone standing there as it goes up is put beside it.
- **A tile holds 5 locs at most** in the renderer's scene (`Scene.addLoc`), so the hidden ones are
  left out as the scene's built (`SceneBuilder.buildScene`'s `leftOut`), not after: the cape rack's
  six tiers crowded the Magic one out, and it never showed.
- **The game hides all but what shows** with the renderer's hidden locs, as the title screen hides
  its bushes (`setHiddenLocs`, `getHouseHiddenLocs`): the tier built, or the placeholder in build
  mode. The list is worked out when the house or the mode changes, not each frame: a change reloads
  its map squares. Each old square is drawn until its new one can be (`MapManager.replaced`):
  before that, the whole hall blinked black for a moment on the website's build as a piece was
  built.
- **What's built** is `SaveData.house`: its rooms where they stand, and each hotspot's tier keyed
  `x,y:hotspot` by its room's slot (optional: no `SAVE_VERSION` change). `cleanHouse` keeps it to
  rooms of known kinds, each beside one before it, and hotspots those rooms have. `buildHouseTier`
  and `addHouseRoom` in `save.ts` check the coins, as `buyCosmetic` does, and the client writes it
  through `persist()`. The first house (pieces to tiers, on the playtest site) gave its coins back
  as it went (`getOldHouseRefund`).
- **The prompts** are fields of `HudNumbers` (`house`, `houseDoor`, `houseBuild`), with buttons on
  the HUD (phones too); a doorway's prompt comes before a hotspot's. The pause menu's House tab
  lists every room's hotspots, what each is built to and what its next tier costs
  (`GameClient.getHouseList`), in place of the run's Loadout and Combat, and there's no health bar:
  nothing in the house can hurt.
- **The house shown is the run's**, `Sim.house`: the player's save on their own, the host's
  (`GameStart.house`, cleaned by `cleanHouse` as a save is) in co-op. It's in no hash. A build
  takes the coins from the builder's save, then goes in as a lockstep action (`{ kind: "house" }`,
  the hotspot's key), so every copy shows it and blocks it at the same frame; the host's `CoopRun`
  takes none from a guest.
- **Pets** in the menageries are `PetFollowers`' residents (`hero` -1, a `home`), drawn only, like a
  follower, so nothing about them is in the sim. In co-op they're the host's (`GameStart.housePets`).
- **Leaving**: a walk round the house has no end of its own, so the host's Leave house ends the
  run (`coop.end`), and each guest's game leaves it when the room says it's stopped
  (`CoopLobby.onRunEnded`). A guest's own Leave house leaves the party, as from any run.

## 4. The rooms

Hotspot ids and tiers are the OSRS Wiki's, checked against the cache. What hangs on a wall
(curtains, shelves, portraits, swords, maps) is a wall decoration on a north or east wall, the
room's own, never on a doorway's tiles; a flat one is type 5, out from the wall by its offset (at
4 it's inside the stone and doesn't show). Rugs (three floor pieces a tile) aren't in yet.

| Room         | Hotspots                                                                                                                                                  |
| ------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Garden       | Centrepiece, big tree, tree, two big plants, two small plants                                                                                             |
| Parlour      | Fireplace, chairs (3), bookcases (2), curtains                                                                                                            |
| Kitchen      | Stove, larder, sink, table, barrel, shelves                                                                                                               |
| Dining room  | Table, benches (4), fireplace, bell-pull, curtains, decoration                                                                                            |
| Menagerie    | Pet house, pet feeder, scratching post, pet list; open air, pets' spots                                                                                   |
| Costume room | Magic wardrobe, cape rack, armour case, treasure chest, costume and toy box                                                                               |
| Trophy hall  | Pedestals for finds (4), mounted head (crawling hand to the Hydra), mounted fish, armour stands, rune case, portrait, sword, guild trophy, map, landscape |

## 5. Later

- Rugs, curtains and wall decorations; furniture that does something (the costume room's wardrobe
  opening the Wardrobe, the garden's portal leaving the house).
- Removing or moving a room.
