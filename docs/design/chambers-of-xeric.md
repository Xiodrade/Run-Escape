# The Chambers of Xeric: design

The plan for the game's third raid, before it's built: what it is, how each room and boss works,
and the order it's built in. Written 2026-12-11, on the `feat/cox-raid` branch. As each piece
lands, its section here becomes the record of it, as in `tombs-of-amascut.md`.

The research behind it is OSRS's own: the OSRS Wiki's Chambers of Xeric, Strategies, Challenge
Mode and boss pages, and guide videos of each room watched frame by frame. The cache
(osrs-242, 2026-11-03) has every CoX NPC, loc and room template; section 9 lists the ids.

## 1. What it is

A boss rush through Xeric's chambers under Mount Quidamortem, with a few puzzle rooms, ending at
the Great Olm. Like the Theatre it's mostly bosses, so each fight gets more than OSRS's own
mechanics: something taken from the game's other hard fights (the Tombs, the Theatre, Beneath
Cursed Sands, Justiciar Zachariah and Ocellus) that fits the boss.

Two modes, as OSRS has them:

- **Normal**: a rolled layout. Each floor has its scavengers, two of its combat rooms and one
  puzzle room, picked at random as the raid starts, so raids differ.
- **Challenge Mode** (the raid's hard mode, `MapDef.hard`): every room, in OSRS's fixed Challenge
  Mode order. Enemies are tougher and hit harder, more bullets fly, and each boss has an extra
  attack or two of its own (`hard: true` attacks). It opens once Normal's been beaten.

## 2. Principles

- **Real assets, real mechanics.** Every boss, room and effect is the cache's own. Every OSRS
  mechanic is kept, as a bullet or a mark to dodge where a survivor game needs it.
- **Played by moving.** Weapons fire on their own, so every puzzle is solved by where you stand or
  walk: carrying kindling to a brazier, standing by a crab to hold its colour, crossing a rope.
- **Each boss gets one extra idea**, borrowed from another fight in the game and named in its
  section.
- **Readable.** Every telegraph reads on its floor. CoX's caves are dark green, blue and red, so
  each hazard is checked against the floor it lands on (bright, glow, unlit).
- **Solo first, co-op works.** Every mechanic works for one player and for a party; anything that
  lands where a player stands lands on each player.

## 3. How a raid runs

The raid is `MapDef.raid`, the Theatre's shape: rooms one after another. Each room is one of
three kinds (`RaidRoomDef.kind`):

- **Scavengers**: a hall of waves, as the Theatre's halls are. This is where a build grows.
  One a floor, first on the floor. Scavenger beasts and their kin, and a big one to finish.
  Floors 2 and 3's deathly rangers and mages shoot from range (`cox_hall_ranger`, `cox_hall_mage`:
  rune arrows and Fire Blast), as the Theatre's Nylocas do, so a build that can't reach them
  feels it (a playtest idea): 3 a shot, every 4 or so seconds, 6 tiles off (at 5 the bot died in
  the second hall every Normal raid). Floor 1's, and the campaign's, still walk up to hit.
- **Combat**: straight into the boss's room, no hall. A short fight with the adds its room has.
- **Puzzle**: a room with a goal (section 6). Its own enemies keep the pressure on, and some
  have a boss at the end (the Ice demon).

Between floors, a prep room: the supply chest (raid points for supplies), as between the
Theatre's rooms. The Great Olm is the last room, then the Ancient chest.

`MapDef.raid.rooms` lists every room in Challenge Mode's order. A Normal raid rolls which of
them it plays at the start (`Sim.raidRolled`, from the run's seed) and skips the rest, so a
room's index never changes between modes: Combat Achievements, portals and the dev menu go by it.

| Floor | Challenge Mode order                                      | Normal plays                   |
| ----- | --------------------------------------------------------- | ------------------------------ |
| 1     | Scavengers, Tekton, Crabs, Ice demon, Lizardman shamans   | Scavengers, 2 combat, 1 puzzle |
| 2     | Scavengers, Vanguards, Thieving, Vespula, Tightrope       | Scavengers, 2 combat, 1 puzzle |
| 3     | Scavengers, Guardians, Vasa, Skeletal mystics, Muttadiles | Scavengers, 2 combat           |
| Olm   | The Great Olm                                             | The Great Olm                  |

Run length: a Normal raid is about 25 minutes, Challenge Mode about 40, as the Theatre is.

Levels: a room with a boss or a puzzle levels each player up 3 times as it's cleared
(`RaidDef.clearLevels`, in `Sim.scoreRaidRoom`), as a Tombs puzzle room does twice. Its combat rooms
have no waves, so only the halls and the puzzles' crowds gave experience: a playtester on the
seventh room had most weapons at level 2 to 5 of 8.

## 4. Points and the chest

Raid points as the Theatre's (`getRoomPoints`): speed and safety per room, puzzles scored on how
clean they were. The Ancient chest at the end rolls each player's purple from their points, over
`RaidDef.purplePoints` (4500, the Theatre's 2500 for its rooms: a Normal clear has about twice as
many, so a good clear's chance is about the Theatre's). Challenge Mode adds a roll of its own
(`HARD_UNIQUE_CHANCE`) for its own uniques, as the Theatre's hard mode does.

Rewards are unlocks, so the chest never gives one already found (`Sim.hasTrophy`).

**What the chest unlocks (agreed with Steven, 2026-12-11).** Most of OSRS's CoX uniques are in the
game already by other routes (the Twisted bow and Elder maul from the start, Kodai and Dinh's from
Kourend, the Dragon hunter crossbow from the Fremennik map, Dragon claws from the Bloat, Rigour and
Augury as passives, the Ancestral set and Twisted buckler as casket gear), and saves already hold
them, so they stay where they are. Built as (`trophies.ts`, weights in brackets):

| Purple                       | Chest          | Unlocks                                                                |
| ---------------------------- | -------------- | ---------------------------------------------------------------------- |
| Dark relic                   | Normal (6)     | In the bag every raid: up 4 levels when used (`DARK_RELIC_LEVEL`)      |
| Xeric's capes                | Normal (4)     | Xeric's guard, warrior, sentinel, general and champion in the Wardrobe |
| Onyx (Tekton's in OSRS)      | Normal (4)     | Collection log only                                                    |
| Olmlet                       | Normal (1)     | A fighting pet (Baron's gas, as acid), with a raid passive             |
| Metamorphic dust             | Challenge Mode | The Olmlet's other forms, each with a raid passive of its own          |
| Twisted ancestral colour kit | Challenge Mode | The Twisted ancestral look in the Wardrobe                             |
| Enhanced dark relic          | Challenge Mode | Up 7 levels instead (`ENHANCED_DARK_RELIC_LEVEL`)                      |

The relics are a bag item (`DARK_RELIC_ITEMS` in `items.ts`, a `levels` use), so a player can
start at level 1 and bank coins to skip level ups first, then use it at any level for the same
number of levels, but never while a boss is up (`Sim.canUseItem`): it's for the halls, not to
save a fight. It's in the bag for the Theatre, the Tombs and the Chambers alone (`Sim`'s
constructor, `map.raid || map.tombs`), so the campaign's balance is untouched. The run's level is
the party's, so a party gets one, the best any of them has found, in its finder's bag. The bot
uses it at once.

They began as a head start, a raid begun at level 8 or 12 (up 7 and 11); a playtester found that
too much, so it's 5 and 8 now (up 4 and 7). The numbers below are from the old levels: level 8 was
about a level more by the first boss, level 12 about two (the bot's wizard on the Theatre: Maiden
at level 20 without, 20 with the relic, 22 with the enhanced one, 3 seeds each, noisy).

Challenge Mode's are `hard` on their source: only its
chest rolls them (`HARD_UNIQUE_CHANCE`, beside Normal's roll), and once every Normal purple's
found, the points' roll is for them too (a playtester with 3,079 points and only the Enhanced dark
relic left was shown 25%, his points doing nothing). The chance the chest shows is of
any unique, both rolls together, so a player with only Challenge Mode's left still sees theirs;
with nothing left at all it says so (`RaidChest.allFound`). Points go by each room's boss time
against its `par` and how little the player was hurt (`getRoomPoints`), so a slower raid has
fewer.

Each Olmlet form has a passive in a raid alone (`PetDef.raid`), for the hero it follows, so the
form is a choice:

| Form         | In a raid                                                 |
| ------------ | --------------------------------------------------------- |
| Olmlet       | The raid's bosses take 5% more damage from you            |
| Tektiny      | You take 8% less damage from the raid's bosses            |
| Puppadile    | 1% of your hitpoints back every 5 seconds                 |
| Vasa Minirio | 0.5% of the damage you do to the bosses back as hitpoints |
| Vespina      | 8% faster                                                 |
| Vanguard     | 15% more raid points                                      |

Xeric's capes and the Twisted ancestral look are Wardrobe pieces sold only once found
(`getPieceUnlock` in `content/wardrobe.ts`, `isPieceForSale` in `save.ts`): the chest's find opens
them to buy, at the store's price, and a piece bought before that stays bought (Steven's call,
2026-12-11: nothing's taken from a save).

## 5. The bosses

Each: what OSRS does, what we keep, and the one idea borrowed from another fight.

### Tekton (floor 1)

OSRS: a 4x4 golem with a hammer. Melee only, cleaving the tiles in front of him and to one
side. After about a dozen swings, or when nobody's in reach, he walks back to his anvil, treading
on anyone in his way, and repairs. Sparks fly from the anvil at each player (3x3, step two
tiles). Then he comes back enraged, harder and faster, for a few swings.

Ours:

- **Cleave**: a wedge in front and to his right (`swing` with `cone`).
- **The walk to the anvil**: a `surge` along his path that hurts anyone under him. He goes after
  ten swings, and at two thirds and a third of his hitpoints too (`retreat.shares`). A hit stops
  at the next share until he's been there and back, so however hard he's hit, he can't die
  before then. A playtester on Challenge Mode killed him inside his first ten swings and never
  saw the anvil or its lava.
- **Custom: the repair is a race** (`retreat.breakable`). Hit him for 5% of his hitpoints while
  he's at the anvil (counted whole, past the share's floor) and the repair's broken off: he comes
  back unhealed and not enraged, stunned 2 seconds with his guard down for 3. Left alone, he heals
  and comes back enraged. Without it a strong build parked him at the share and waited out 8
  seconds of sparks. A stay heals and breaks off through its own windups too (`stepRetreat`'s
  `winding`): only a new stay waits for a windup to land, and so does a stay's time running out.
  Before, his sparks' windups paused it, and he healed about a third of what `heal` says.
- **Anvil sparks**: ground marks on each player, twice, at the anvil.
- **Enraged**: the red look (7543), quicker swings, a wider cleave.
- **Borrowed, from Coenus (Beneath Cursed Sands): his guard drops on a miss.** OSRS players
  "flinch" Tekton, stepping out of his swing as it lands. Here a swing that hits nobody leaves him
  open for a moment, and he takes double damage (`opens`, `BossGuardDef`). Playing him close
  and dodging beats standing off.
- **CM**: the lava channels along the walls flare in lanes while he's at the anvil (timed hazard
  lanes, as the Crondis spears). Built as `retreat.hardAttack`: every other attack at the anvil is
  Lava burst, a `ring` of ten shadowed marks 4.5 tiles round the anvil: safe hugging him or well
  back. Lines from the anvil (`spokes`) were tried first and dropped: they ran through the walls,
  and their strips barely showed on the room's red floor.
- **Hammer charge** (after the first playtest, where he was kited round the room untouched): out
  of his swings' reach (`minRange` 4.5, up to 11 tiles) he charges down a strip at you (`line`,
  dash 8, following you for half its windup), open if he misses.

### Vasa Nistirio (floor 3)

OSRS: a crystal spider. On waking he teleports the party to him, and falling rocks deal damage
split between everyone beside him. Then he lights one of four corner crystals and walks to it,
invulnerable while he siphons from it to heal. Break the crystal to stop him. Boulders (3x3)
thrown at players.

Ours:

- **Teleport**: the party's pulled to his side, then a ring of rocks falls round him, the hit
  split between the players inside it (solo: stand in it and take part, or run and take all).
- **Boulders**: `blast` at the player's spot.
- **Siphon**: he walks to a lit crystal and can't be hurt while it stands. The crystal is an
  enemy that ranged barely scratches, as OSRS's is.
- **Borrowed, from the Scarab Mages (Beneath Cursed Sands): the siphon is a tether.** A beam runs
  from the crystal to Vasa, and crossing it hurts. Getting to the crystal means going round.
- **CM**: two crystals lit at once on his third siphon.

Built as: `BossDef.retreat` (Tekton's anvil walk) with a spot per crystal, its `summon` (the
crystal, its tether, `hardEvery` for CM's second one) and `then` (the teleport, on waking and
after each siphon he finishes). The teleport is a swing over the whole room with `onHit.pull`;
the rocks a swing round him to run out of, so solo there's no split. He heals only for a whole
siphon (as OSRS since 2023), all at once, so Stop Drop and Roll is never letting him finish one
(`kill` without `heals`). Boulders are ground marks. The bot goes to break the crystals.
He also goes at two thirds and a third of his hitpoints (`retreat.shares`), held there till
he's been: a quick kill took him before his fifth attack, and never saw a crystal.

### Vespula (floor 2)

OSRS: a flying insect over four lux grubs and an abyssal portal. She stings grubs until they hatch
into vespine soldiers that heal her and the portal. Below 20% she may land, and the portal's only
worth hitting then; killing the portal ends the room. Hitting the portal while she flies enrages
her: she flies back and forth in front of it.

Ours:

- **Flying**: only magic and ranged reach her while she's up (melee passes under).
- **Grubs** hatch into **soldiers** that heal her and the portal, then burst.
- **Grounded**: below 20% she lands for 20 seconds, and the portal can be hurt.
- **Enrage**: hitting the portal while she flies sends her strafing in front of it (`surge`).
- **Borrowed, from Kephri (Tombs): the portal's shield.** The portal is shielded until she's
  grounded (`by: "shields"`), and its shield comes back when she takes off.
- **CM**: soldiers poison.

Built as: the portal is the room's boss (so killing it clears the room), stationary on the olive
patch, calling Vespula and four grubs up as it wakes (`summonsAt`). Its shield is K'ril's `pact`:
a fifth of each hit while Vespula (by her flying id) is up. Hit through it, it sends her strafing
across its front (`BossDef.provokes`, a surge from where she is to the far side). She's a minion
with boss attacks (`minionAttacks`), praying melee whole, with a Mimic's `stomp` under her.
`BossDef.lands`: below a fifth she turns into her grounded NPC (another enemy, so the pact drops)
for 20 seconds, then flies again with half her hitpoints back; she never goes below 1. Grubs
(unhittable) `hatches` into soldiers after a while, and soldiers `heals` her and the portal and
hatch back into grubs; CM's soldiers have a `hard` poisoned sting. Redemption Enthusiast is a
`kill` of the portal `without: ["landed"]` (the `bossLanded` event as she lands): break the
shield taking her strafes.

**Custom: the portal surges.** At two thirds and a third of its hitpoints (held there,
`BossOrdealDef.held`) it can't be hurt for 10 seconds, three vespine soldiers pour out of it
(Swarm) to heal it and her, and its Abyssal bolts come every 0.8 seconds. Room hitpoints 22,500
to 30,000.

### Muttadiles (floor 3)

OSRS: a small Muttadile on land, a big one under the water. Kill the small one and the big one
emerges. Each eats from the meat tree below half health to heal, up to three times. Chop the
tree, or freeze them, to stop it. The big one stomps up close and hits with all three styles.

Ours:

- **Two phases**: the small one, then the big one rising from the pool.
- **The meat tree** is an enemy: kill it and nobody heals. Each Muttadile runs to it below half.
- **The big one's stomp** under it (`swing` underRadius).
- **Borrowed, from Zebak (Tombs): the big one fights from the water.** While submerged it
  throws waves and bolts from the pool, so the small one's fight is never quiet.
- **CM**: the tree regrows once.

Built as: the small one (7562) is the room's boss on the band of floor along the pool's south
shore; the big one is an `others` entry with its own hitpoints (`hp`), in the pool as her sunk
NPC (7561, its idle her back out of the water), `unhittable` and `stationary`, throwing Tidal
wave (a `wall` pattern of Zebak's waves with a gap) and Water bolt (Water blast's, 136 and 137).
Her `enrage.partner` has `into`: once the small one's dead she comes up as the big one (7563) on
the nearest free floor, playing her rise (7423). The meat tree (7564's model is an invisible box:
loc 30013 stands in, `locLook`) is called up at its spot up the west corridor as the small one
wakes (`summonsAt` with `at`), a plain enemy so the room clears without it. Both eat with
`BossDef.retreat`'s `below` (half, three times) and `to` (beside the tree, only while it's up,
over a `surge`), each stay an `enemyHealed` from the tree; killed meanwhile, the stay's over.
CM: `EnemyDef.regrows`, the tree back 20 seconds after it's cut down, once. The big one's
Shockwave is a swing all round her up close. Mutta-diet is a `kill` of both, `all`, `without:
["heals"]` with the tree as `healers`. Their bite, spit, eat, stomp and death seqs (7420, 7421,
7422, 7424, 7426) are picked by reach and height, not seen. Two playtests found the big one
stood and took it ("does nothing", "stands there and takes punishment"): her Glob is three spit
blasts spread round where you stand, not one shot to sidestep, and from 4.5 tiles off she lunges
down a strip at you (Lunge, as Tekton's Hammer charge).

**Custom, after the playtest that found fights too short** (the room took the bot under a
minute): the small one's held at half till she's eaten, while her tree stands (`retreat.shares`,
let go once it's cut down, or she'd never die). The big one, at 60% and 30% (held,
`BossOrdealDef.held`), backs off to guard a clutch: Xarpus's exhumes, as eggs (the cache's Big
egg, loc 698) laid two at a time along the shore, crushed by a step on one. Out of reach till
five are crushed or 20 seconds are up, the pool's Tidal waves rolling meanwhile; each egg that
hatches heals her 1.5%, each still to come at the end 3%. She doesn't run to eat through it
(`stepBoss` skips a retreat during an ordeal). Hitpoints 18,000 and 36,000 to 24,000 and 48,000.

### The Vanguards (floor 2)

OSRS: three Vanguards (melee, ranged, magic) fought together. Keep their health level: if one
gets more than 40% ahead of the lowest, all three heal back to full. Every so often they burrow
and swap places, trampling anyone in their path.

Ours:

- **Three bosses at once**, each with its style: melee slams, ranged rocks (3x3), magic lava
  balls (3x3).
- **Health balance**: a gap of more than 40% enrages all three, for good (OSRS's heal them back to
  full: a playtester called it nuts). A swirl warns as the gap nears, and the HUD's hint marks the
  healthiest to hit.
- **Burrow**: they dive and come up in new corners, trampling lines between (`surge`).
- **Borrowed, from the Scarab Mages (two bosses fought together, one's death enraging the other):
  the last one standing enrages.** Killing them together (within 10 seconds) is the way through,
  as in OSRS's Together We'll Fall.
- **CM**: they swap places twice as often, and each spot prays against a style, whoever's on it
  (south ranged, north-west melee, north-east magic: `burrows.hardProtects`, `Sim.protectsOf`,
  drawn as the overhead prayer). It was the same fight as Normal's; the playtester's idea. One
  style still kills them all, slowly, as the spots move round.

Built as: the melee one (7527, tentacles raised) is the room's boss, and the ranged (7528, rock
pile) and magic (7529, flat) ones come with it (`RaidRoomDef.others`, spawned as bosses, so the
room's cleared once all three are down). All three keep to their spots (`stationary`): with
weapons that aim themselves, where you stand is what you hit, as OSRS's safe spots. Melee is a
three-slam `chain`, ranged and magic three 3 by 3 `blast`s each. `BossDef.burrows`: every 20 to 36
seconds (half that on hard) they sink, cross as the shell (7526, `unhittable`) over a `surge`
(Trample) each to the next spot round, and come up. `BossDef.balance`: more than 40% apart and all
are enraged (`bossesDrifted`, for Perfectly Balanced); past a quarter a swirl (1359,
UNCONFIRMED as OSRS's tornado) loops over the healthiest and the lowest. `enrage.partner.last`:
only the last one standing enrages. Perfectly Balanced is a `kill` of `all` three without drifting;
Together We'll Fall a `killTogether` of the three within 10 seconds. The bot goes to the
healthiest as they drift apart. Room hitpoints 13,500 to 20,000 after the playtest that found
fights too short; no phase of their own, since one held or out of reach would throw their balance
and enrage all three.

### Lizardman shamans (floor 1)

OSRS: two or three shamans that jump at you (an area on landing), spit poison blobs, and spawn
little lizards that explode.

Ours: a combat room of shamans. **Jump** is a leap that lands on the player's spot (`leap`),
**acid** a lingering ground mark, **spawns** explode. Borrowed: none needed, it's a room of
several; the fun is many jumps at once. **CM**: three shamans.

Built as: two shamans (7573, 7574, raid copies of Kourend's) are the room's boss and one of
`RaidRoomDef.others`; Challenge Mode's third is an `others` entry with `hard`, under the first's id.
Jump is a `leap` blast onto where you stood, Acid spit a `ground` pool that `lingers` (the Olm's
acid, 1354, as the cache's own shaman splash couldn't be told apart), Claws up close, and Spawn
calls two spawn (7575) with `bursts`: they run at you and go off by your feet (`arm`) or after six
seconds, unless shot down first (`shootable`), so killing one beside you never blows up in your
face. Their jumps are `spaced` with `shared`: no shaman begins one within 2.2 seconds of another's,
so the landings come one after another, each its own to step out of. Shayzien Specialist is a `kill`
of `all` of Normal's two without their four hits by name; the spawn's burst counts by its
`bursts.name` (Spawn explosion), summed as a boss attack is.

**Custom: the frenzy.** At half its hitpoints (held there, `BossOrdealDef.held`) each shaman
can't be hurt for 5.4 seconds and does only Jump, every 1.8 seconds: three landings to keep
moving through (one every 1.2 seconds over 6 made Challenge Mode's three shamans most of the
bot's deaths there). Room hitpoints 12,000 to 15,000.

### Skeletal mystics (floor 3)

OSRS: three or four mystics casting from range, punching up close. A room of them.

Ours: a combat room, like the shamans: magic bolts from range, a melee punch up close.
**Borrowed, from Ocellus: they fade.** A mystic flickers into the dark and back between casts
(it can't be hit while faded), so a room of them is a moving target. **CM**: four.

**Custom: their curse.** The room took the bot 40 seconds. At half its hitpoints (held there:
`BossOrdealDef.held`) each mystic can't be hurt for 8 seconds and casts only Curse, Verzik's
yellows: a slow bolt that follows you and hits for 10 unless you're in the glowing pool that
comes with it (1581). Room hitpoints 16,500 to 24,000.

Built as: three mystics (7604 to 7606, raid copies of Kourend's) are the room's boss and its
`others`, with Challenge Mode's fourth a `hard` one. Mystic bolt is OSRS's Vulnerability from
range (its cast, bolt and hit are 167, 168 and 169), Mystic punch a swing up close. Fade is a
`teleport` with `fades`: for its windup the mystic's `shieldEnd` holds every hit off and it's
drawn dark and flickering (`GameView`), then it comes back near you somewhere else. The fades
are `spaced` and `shared`, so only one is ever out at once and there's always one to hit.

### Guardians (floor 3)

OSRS: two stone guardians block a passage. Only pickaxes hurt them, and their rocks fall on you.

Ours: two guardians, rocks falling 3x3 on the player's spot. **Only hurt up close**: OSRS's
pickaxe becomes a reach rule, so melee and short-range builds shine and others must close in.
**Borrowed, from Justiciar Zachariah: the rockfall leaves cover** that a guardian's charge
breaks on (`leavesCover`, stunned by a lunge into cover).

Built as: two guardians (7569, 7570; the dormant 7571 and 7572 never fight) are the room's boss and
its `others`, `stationary`, in the cave the passage comes down into. `EnemyDef.upClose`: a hit from
a hero more than 3 tiles from a guardian's edge does 30% (the bot walks up to them). Rockfall is a
`blast` under a `shadow` with a boulder (NPC 4502, loc 29740's model) falling into it, `spaced` and
`shared` so the two take turns, and `leavesCover`: the rock lies 10 seconds, solid (off the Tombs,
`stepTombsCover` runs from the main step). Charge is a lunge with `line.rocks`: a rock in its way
stops it dead and stuns it (`guard`, `stunGrace`), and breaks (`stepDash`: a playtester's idea, so
each rock stops one charge); one it's already against doesn't. Dancing with Statues is a `kill` of
either without a Rockfall. Their slash, slam, charge and death seqs (7527, 7516, 7528, 7533) are
picked by reach and height, not seen.

**Custom: they crumble and reform.** At half its hitpoints (held there) a guardian can't be hurt for
10 seconds: it opens with Reform, four Rubble (the fallen rock's NPC, 4502, smaller: loc 29740 drew
dark, all but unseen on the cave's floor) out 7 tiles (closer in where the cave's walls leave no
floor that far) that roll straight back to it (Phosani's sleepwalkers' `walkTo`), each that gets
there healing it 4% and adding 3 to the blast as the last is gone, with Rockfall still coming
meanwhile. Room hitpoints 18,000 to 24,000.

### The Great Olm (the end)

OSRS: a head and two hands in the wall. Kill both hands, and Olm sinks, crystals fall, and he
rises on the other side with a new power (fire, acid or crystal). Three phases, then the head
alone. The head looks left, centre or right, and only hits players it's looking at. The hands:
the melee hand clenches when hit hard; specials run in a fixed order (crystal burst, lightning,
portals, and in the last phase heal).

Ours:

- **The head's gaze**: it looks at a third of the room and attacks there; standing where it isn't
  looking is the dodge (as Xarpus's `stare`, turned into zones).
- **Phases**: each kill of both hands sinks him; crystals rain (`debris` marks), and he rises on
  the other wall with a new power. Moving between the walls is Ocellus's `places`. What he has out
  as he sinks (flames, lightning, marks) carries on: wiping it, as other bosses' phases do, left
  nothing to dodge (the playtest: "takes out the danger").
- **Powers**: fire (a wall of fire boxing a player in, burn that spreads to anyone close),
  acid (pools left behind, a trail under the target), crystal (falling crystals on a marked
  player, crystal bombs).
- **Specials in order**: crystal burst (crystals under every player, pop after a beat), lightning
  (bolts sweeping across from both walls), portals (stand on the portal ring or be thrown).
- **The hands** are Ocellus's hands (`BossPhasesDef.hands`): the melee hand clenches,
  untargetable for a while, if it takes too much too quickly. Only while the other claw's up:
  with it down a clench was only a wait (the first playtest: "most of the Olm was waiting for the
  one hand to open").
- **The last phase**: the head alone, crystals falling all the while, healing pools to deny
  (stand in them or he heals). Built as his Life siphon: two of OSRS's heal pools (1363), up for 6
  s, a second on one smothers it, and each left heals him 2% (Xarpus's exhumeds' `smother` and
  `lingers`). Until the second playtest they had no `lingers`, so they landed once and went (and
  the teleport bolt's 1320 drew nothing on the floor): nothing to stand on, and he never healed.
- **Borrowed, from the Wardens (Tombs): the floor.** In the last phase the edges of the floor
  crack away row by row, as the Wardens' does, so the fight closes in on the head.
- **CM**: a fourth phase with all three powers at once, and Olm's hits harder. Built as
  `OlmDef.hardHandPhases` (4): a power each over the first three, never one he's had, then all
  three; the hits come from `MapDef.hard`. With his fire, Twin flame walls too (`hard`): two closing
  rings one after the other, quicker in (3.4 tiles a second, after the playtests asked for faster
  fire), each held only 0.6 seconds so it's in before the next, 2.6 seconds apart: rings that hold
  come one at a time (`BulletPatternDef.hold`, checked for every boss in `raid.test.ts`). His
  specials come every 6 seconds rather than 9 (`OlmDef.hardSpecialEvery`).
- **What's seen** (after the first playtest, where three attacks hit unseen): his shards, magic
  orbs and lightning fly as his own spot animations (1340, 1339, 1356), and every crystal that
  falls drops into its shadow as it comes (`BossAttackDef.falls` with a `spotAnim`: his shard,
  and the bombs' crystal, 1357), since a shadowed mark's own look is faint.

## 6. The puzzle rooms

### Jewelled crabs

OSRS: an orb from a dispenser bounces off crabs, always turning right, and takes each crab's
colour; crystals on the walls need an orb of their colour. Hitting a crab sets its colour.

Ours: the crabs cycle colours. **Standing by a crab holds its colour** for 5 seconds. The orb's
path and colours show ahead of it, so the puzzle is reading where it goes and holding the right
crabs as it gets there. The crystals open the exit when all are lit. A wasted orb (a wrong colour)
is a mistake, for Playing with Lasers. Waves come throughout. Built on the Het room's beam.

Built as: a puzzle room with no boss, `RaidRoomDef.puzzle` (a `CrabsPuzzleDef`), cleared once
every crystal's lit (`Sim.stepCrabs`). An orb (drawn as the white Energy focus, 7580, tinted its
colour: the coloured ones are only a faint sparkle from above) comes out of the carving on the west
wall heading east, a tile at a time, and always turns right: off a crab, and off a wall too, so it
runs clockwise round the room's edge until a crab turns it in (traced as the Het beam is,
`crabsOrbTurn`). A white orb takes a crab's colour; a coloured one fizzles on a crab of another.
Each crystal (the template's four, OSRS's colours: black wants white, cyan red, magenta green,
yellow blue) has its crab (7576 to 7579, a colour each, swapped as it changes), on one of two spots
picked as the room starts, on the orb's way round: the south row it comes back west along, the west
wall's column it climbs after, or the north row after that; either turns the orb into its crystal,
so a run's order differs, and no two spots are a tile apart. The crabs cycle white, red, green,
blue, 1.5 seconds each, never hurt nor hurting, and can be walked through; standing by one holds its
colour (only the nearest, if two are in reach), and 5 seconds after (3 on Challenge Mode). Its
crystal lit (drawn as the cache's White crystal, 29762), the crab scuttles off and the next orb goes
on past it. The orb's way ahead is drawn as a string of little orbs in the colour it'll be there
(`Sim.crabsPath`), the HUD says the colour the crystal it's headed for wants, and an orb of the
colour each unlit crystal wants floats over it. The room's rules come as three instructions, one
at a time (the first playtest couldn't tell how it worked from the one line it had). Scavengers and
lizardmen come in meanwhile. Playing with Lasers is no orb wasted once the first crystal's lit
(`raidPuzzleMistake`, the `cleanPuzzle` goal). The bot holds the crab the orb's to turn off, from
its side away from the others, once it shows the colour its crystal wants, waits just out of reach
till then, and goes on to the next one's as soon as the orb's past. Out of reach, it steps the
open way (a crab by a wall once wedged it in the corner, holding the wrong colour), and in a party
the first player up works the crabs while the rest keep off them.

### The Ice demon

OSRS: the demon sits frozen in a snowstorm. Cut kindling from the saplings, light the four
braziers; icefiends put them out. Once the storm's gone, the demon fights: 3x3 snowballs and ice
bursts. His marks are drawn half solid with their reach outlined in red (`edge`): at the usual
faint warning, white on his icy floor, a playtester could barely see them.

Ours: **Ghorrock's cold** (`ColdRule`): the storm chills anyone away from a lit brazier.
Standing by a sapling cuts kindling, carried to a brazier to feed it. Icefiends walk to lit
braziers to put them out (kill them). All four lit long enough melts the demon out, and he fights.

Built as: the raid's first puzzle room, `RaidRoomDef.puzzle` (an `IceDemonPuzzleDef`). The room
keeps its `boss` (7584), which comes only once the puzzle's solved (`Sim.stepRaidPuzzle`, from
`stepRaid`'s boss stage), so the room clears as any other. The storm is Ghorrock's `ColdRule`, added
as the room starts and taken away as he melts out (as an invader's pocket is), its braziers the
room's own (29747, drawn lit as 29748: `look.litLocId`), started out and lit only by kindling (no
relighting by standing). Kindling is cut standing by a sapling (22 of them, 6 carried) and fed in
standing by a brazier, 6 seconds of burn each, 30 at most; the storm melts by how many are lit (25
seconds of all four). Icefiends (7586, a raid copy) come out of the mound and walk to the nearest
lit brazier (`Enemy.goal`), putting it out if left there 4 seconds; scavengers and lizardmen come in
round the party. Hard: icefiends two at a time. Till he's out, the cache's Ice storm (29876, 2 by 2
as he is) swirls where he'll rise (`IceDemonPuzzleDef.stormLocId`, drawn by
`GameView.drawIceStorm`), gone as he breaks free. The demon throws a Snowball and an Ice burst, 3 by
3 at where you stood. Cryo No More is killing him without either landing. The bot's steps are
`scripts/game/coxBot.ts`.

**Custom: he freezes over again** (`IceDemonPuzzleDef.refreeze`). Out of the ice his fight was
45 seconds of two attacks. At two thirds and a third of his hitpoints (a hit stops there till
then) the storm comes back, every brazier out, and he can't be hurt till 10 more seconds of all
four lit have melted him (`Sim.stepRefreeze`, the puzzle's own step running again, him throwing
snow meanwhile). The storm's drawn round him where he stands. The bot plays it as the puzzle.

**Fire** (`EnemyDef.weakTo`): the Fire spells and the Flames of Zamorak do twice their damage to
him, as fire's his weakness in OSRS. A playtester expected it.

**Telling the player** (a playtest: "I had no idea I was supposed to go get it"). Each brazier's
kindling and seconds left are drawn over it while the storm's up, on a bar cut a piece a kindling
and red in its last seconds (`BossFightView.drawBrazierTimers`).

### The puzzles' hints

Every puzzle room says what it wants of you now at the top of the screen for as long as it's so,
and the game's hint arrow is over where (`Sim.puzzleHint`, the HUD's `puzzleHint`): the nearest
sapling, or with kindling the brazier out soonest; the crab the next orb turns off, with the colour
to hold it at (its crystal's); a chest showing grubs, or with grubs the trough; the Tightrope's
keystone, or with it in hand the barrier. The crabs' flashing notice alone left a playtester lost,
and the Tightrope's line in the HUD's corner with no arrow another. The HUD's corner keeps each
puzzle's counts (the Tightrope's keystones brought).

### The bosses' hints

Every boss's mechanic says what it wants under the bar for as long as it's on, and the hint arrow
marks what to hit or stand on (`Sim.bossHint`, the HUD's `bossHint`, `ui.raid.boss_hint.<kind>`).
Each one's message was said once as it began and gone: a playtester fought the small Muttadile
with no idea what the tree was for. The most pressing first:

| Boss           | While                                   | Says, and marks                                 |
| -------------- | --------------------------------------- | ----------------------------------------------- |
| Great Olm      | his portal's bolt is coming             | stand in the portal (marked)                    |
|                | his life siphon's pools are out         | stand on the pools (marked)                     |
|                | he sinks to the other wall              | keep moving through the crystals                |
|                | his left claw's clenched                | hit the right claw (marked)                     |
|                | his claws are up / his head's alone     | kill both claws / kill the head (marked)        |
| Muttadiles     | the big one guards her clutch           | crush the eggs (marked)                         |
|                | one runs to the meat tree               | cut it down (marked)                            |
|                | the big one's still under the pool      | kill the small one (marked)                     |
| Vasa Nistirio  | at a crystal / on his way to one        | break the crystal (marked) / be ready           |
| Vespula's room | soldiers are out / she's landed / flies | kill them / break the portal / hit her (marked) |
| Guardians      | rubble's rolling / you're too far off   | smash the rubble (marked) / get in close        |
| Vanguards      | burrowing / their health drifts apart   | keep clear / hit the healthiest (marked)        |
| Tekton         | at or going to his anvil                | hit him hard there (marked)                     |
| Shamans        | spawn are out / one's in a frenzy       | kill the spawn (marked) / keep moving           |
| Mystics        | a curse is coming                       | stand in the glow (marked)                      |

With a line under the bar, or a room's bars, the toasts start lower down (`ui-boss-tall`).

**The Olm's portal** had no `lingers`, so its safe mark was spent the tick after it was laid: no
one could stand in it, and his bolt always hit. It lingers 8 seconds now, drawn as the mystics'
curse's glow.

### Several bosses' bars

A raid room of several bosses (the shamans, Vanguards, Guardians, mystics), or in phases, shows a
bar for each in place of the one (`client/bossGroup.ts`, `getRaidBossGroup`), side by side under
the room's name, a downed one kept empty and one that can't be hurt yet in the shield's blue with a
line saying so. The Great Olm counts his phases (his claws', then his head's) and the Muttadiles
theirs (the small one, then the big one up out of the pool). A playtester killed the Olm's claws
three times with no idea how far through he was, and fought the small Muttadile while the bar
shown, the big one's, never moved.

### The Tightrope

OSRS: deathly rangers and mages on platforms over a chasm. Cross the rope, bring the keystone
crystal back, and the barrier opens.

Ours: a narrow rope across a gap (`MapDef.floor`, holes off the rope: falling costs health and
puts you back at the start). The rangers and mages fire in rows across the rope (Zachariah's
crossbow rows, `ArenaFeatures.bolts`). Time the crossing. Pick up the keystone at the far side,
carry it back.

Built as: a puzzle room with no boss, `RaidRoomDef.puzzle` (a `TightropePuzzleDef`), cleared once
the keystone's at the barrier (`Sim.stepTightrope`). The rope (the template's row y 5367, x 3282 to 3290) is cut solid, so the recipe opens it (`openRope`: its pieces swapped for walkable copies, the
chasm's floor under them unblocked): the only way across, with no falling. The keystone (29751) is
left out of the cut and drawn by the puzzle, on its pedestal or over its carrier's head; the
Shimmering barrier (29749) stands across the way in till it's brought. Two deathly rangers and two
mages (raid copies of 7559 and 7560, never moving, and out of reach: `unhittable`) stand on the
chasm's two islands, either side of the rope, and fire together every 3.2 seconds (2.8 on Challenge
Mode), each down the three rope tiles nearest it (rune arrows, Fire Blast's burst), the tiles
glowing for the 1.5 seconds before. They could be killed at first, and the first playtest's area
weapons killed all four at once and walked the rope (a respawn after 8 seconds didn't help: over and
back takes about 6), so they can't be hit and the timing is the puzzle, as OSRS's own isn't (its
guards die, and OSRS's No Time for Death is to kill none). A carrier who goes down drops the
keystone back on its pedestal. The barrier takes two keystones (three on Challenge Mode: `trips`,
`hardTrips`), one a crossing there and back, another on the pedestal as each is brought
(`TightropeRoom.brought`), after a playtest crossed once and back untouched. The last keystone at
the barrier takes the guards with it. No Time for Death is no volley taken (each one that hits is a
`raidPuzzleMistake`, the `cleanPuzzle` goal). The bot waits by the rope till there's time to get
past the guards' stretch before the next volley, and on the rope steers along it, nudged back to its
middle (a tile-by-tile walk, its steps a moment late, swung either side of the rope's end and never
got on).

### Thieving

OSRS: chests full of grubs (some poisoned, one full of bats); feed the grubs to the corrupted
scavenger until it's full.

Ours: standing on a chest opens it: grubs, a poison cloud, or a swarm of bats. Carry grubs to the
scavenger's trough. **Poisoned chests have a tell** (a green drip) for the observant. Enough
grubs and it falls asleep, and the way opens. It goes hungry and starts over a little if left.

Built as: a puzzle room with no boss, `RaidRoomDef.puzzle` (a `ThievingPuzzleDef`), cleared once the
scavenger's full (`Sim.stepThieving`). The template's 64 chests (29742) are left out of the cut and
drawn by the puzzle, so they're stood on: shut, open with grubs still in (29744), or open and empty
(29743). Most hold 1 to 3 grubs, and shut again 20 seconds after they're emptied, to be searched
again (so the room never runs dry); three (picked as the room starts) a poison cloud (the Olm's
acid, 1354, hurting whoever's in it for 6 seconds), each dripping the Spitting Scarab's green splash
(2155) now and then for the observant, and one a swarm of psykk bats (7593, four a hero). A hero
carries 10 at most, the rest left in the chest, and feeds them in standing by the trough (29746) to
the corrupted scavenger (7602, never hurt, asleep as 7603 once full): 30 grubs solo, 15 more for
each other hero. Left unfed 25 seconds it loses a grub every 3. Scavengers and lizardmen come in
meanwhile. No Combat Achievement (OSRS has none). The bot searches the nearest chest with grubs that
doesn't drip, and feeds at 10 or at what's still wanted.

## 7. Challenge Mode

- `MapDef.hard`: enemies' hitpoints and damage up, bullets up. Hitpoints 1.4 times Normal's (2 at
  first): a playtester's raid ran 49 minutes to its thirteenth room of sixteen, twice the Theatre's
  expert mode or a 500 Tombs, at about four minutes a room.
- Its second and third halls two and a half minutes rather than four: their clock runs 1.6 times
  as fast (`RaidDef.hardWaves`, `Sim.raidHallPace`), so every wave, elite and ring still comes and
  their enemies scale as Normal's (cut short at first, they lost their late elites and ring). The
  first keeps its four: shorter, the bot met Tekton at level 3 to 12 and died. Every room's levels
  (`clearLevels`) make up the experience.
- Every room, in order.
- Each boss's `hard: true` attacks (sections 5 and 6).
- Each boss's OSRS weakness, as `EnemyDef.hardProtects` (`CM_RESISTS` in `chambers.ts`): another
  style does 30%. Tekton magic, the Ice demon melee and ranged, Vasa melee, the mystics ranged, the
  big Muttadile magic, the Olm's head melee. The Guardians already go by reach, Vespula and her
  portal by style on both modes. The Vanguards resisted two styles each at first, but their balance
  healed them whenever one style held two back, and the bot's ranger timed out there twice in three.
  Added after a top player cleared it in 21 minutes as a pure ranger and said it never asked for the
  right gear, as the Theatre's expert and the Tombs do.
- The chest's extra roll for its own uniques, and more coins (`HARD_RAID_COINS`). OSRS's target
  time is Dust Seeker's alone; the chest doesn't go by it.
- Its own Combat Achievements.
- It opens once Normal's been beaten (`isHardUnlocked`), as every map's hard mode does.

## 8. Combat Achievements

Solo only, as every CA. Taken from OSRS's where the mechanic exists here, with attack names
unique on the map.

| Task                           | Tier   | Goal                                                     |
| ------------------------------ | ------ | -------------------------------------------------------- |
| Chambers of Xeric Veteran      | elite  | Complete the raid 25 times                               |
| Blind Spot                     | master | Kill Tekton without him hitting you                      |
| Stop Drop and Roll             | master | Kill Vasa before his second teleport                     |
| Redemption Enthusiast          | elite  | Kill the portal without Vespula landing                  |
| Mutta-diet                     | elite  | Kill the Muttadiles with no heal from the meat tree      |
| Perfectly Balanced             | elite  | Kill the Vanguards without them drifting too far apart   |
| Together We'll Fall            | elite  | Kill all three Vanguards within 10 seconds               |
| Shayzien Specialist            | elite  | Kill the shamans without being hit by one                |
| Dancing with Statues           | elite  | Kill the Guardians without a falling rock hitting you    |
| Cryo No More                   | elite  | Kill the Ice demon without taking damage                 |
| Playing with Lasers            | master | Clear the crabs without wasting an orb                   |
| No Time for Death              | master | Clear the Tightrope without a ranger or mage hitting you |
| Perfect Olm                    | master | Kill the Great Olm without being hit by his specials     |
| Undying Raider                 | master | Complete the raid without dying                          |
| Chambers of Xeric Speed-Chaser | master | Complete the raid in under the target                    |
| Dust Seeker                    | elite  | Complete Challenge Mode in the target time               |
| Immortal Raider                | master | Complete Challenge Mode without dying                    |
| Chambers of Xeric: CM Master   | master | Kill the Great Olm 10 times on Challenge Mode            |

Kill-count tasks by room index and mechanic tasks by boss id, so Normal's rolled layout leaves
them doable on every run that has the room (a task whose room wasn't rolled waits for one that
has it; never spoilt by the roll).

## 9. The cache

Every CoX NPC is in ids 7519-7620 (pets 8196-8205), its locs in 29705-30139, and its rooms are
the raid's instance template in map squares 50-52 x 80-89, each a 32x32 quadrant on level 0, 1
or 2. The Olm's head and hands are both NPCs (7553-7555) and locs in the wall (29880-29888, with
their rise animations). The full list is filled in room by room as each is built.

## 10. Build order

Each piece is committed on `feat/cox-raid` and checked in the browser before the next. No pull
request until the whole raid's done.

1. The map: every room cut from the cache's templates, laid out in floors (section 3).
2. The raid's shell: rooms of three kinds, Normal's roll, Challenge Mode, the prep chest.
3. Tekton, then a puzzle (the Ice demon), then the Great Olm: the raid playable start to end.
4. The other bosses and puzzles, one at a time, each with its Combat Achievements.
5. The chest, its rewards, the bot and its sims, the docs.

## 11. Balance

Normal, solo, from the bot's sims: `MAP=chambers_of_xeric META=max ARMOURY=max DODGE=1
scripts/game/simulate-run.ts <style> 12`, seeds 1-12, so every table plays the same raids. Each
cell is rooms cleared of rooms reached over the 12 raids: the halls, each floor's rolled rooms
(two bosses and a puzzle on floors 1 and 2, two bosses on floor 3), the Great Olm, and raids won.
The bot is simple (CLAUDE.md, Simulations): read these as a comparison, not as how a player does.

**As found**: one hall (the first floor's), and the old bot.

| Style   | Halls | Floor 1 | Floor 2 | Floor 3 | Olm | Won  | Where it died                           |
| ------- | ----- | ------- | ------- | ------- | --- | ---- | --------------------------------------- |
| Wizard  | 12/12 | 24/28   | 21/22   | 14/14   | 0/7 | 0/12 | Olm 7, Tekton 4, Vanguards 1            |
| Ranger  | 12/12 | 27/30   | 22/24   | 14/14   | 0/7 | 0/12 | Olm 7, Tekton 3, Vespula 1, Vanguards 1 |
| Warrior | 12/12 | 8/18    | 4/5     | 2/2     | 0/1 | 0/12 | Tekton 9, Shamans 1, Vespula 1, Olm 1   |

**Tekton was the bot, not his numbers.** Every room's way in is a two-tile dead end below its
arrival tile. Tekton walked at the bot, `botMove`'s push off a boss backed it into that dead end,
and Tekton (too wide to follow) stood at its mouth and swung until it died: 16 deaths in 36, the
wizard's and ranger's too, at the same levels as the raids that got past him (the wizard died
there at level 20 with 608 hall kills), so the warrior's fewer hall kills weren't it. A person
steps out of a telegraphed swing and fights round him in the open. The bot now does too
(`coxFightMove` in `botSteer.ts`, on this map only): out of a swing as it winds up, at its
weapons' reach, round a walking boss towards the room's middle.

| Style   | Halls | Floor 1 | Floor 2 | Floor 3 | Olm  | Won  | Where it died                               |
| ------- | ----- | ------- | ------- | ------- | ---- | ---- | ------------------------------------------- |
| Wizard  | 12/12 | 36/36   | 36/36   | 17/22   | 0/7  | 0/12 | Olm 7, Muttadiles 3, Guardians 1, Mystics 1 |
| Ranger  | 12/12 | 36/36   | 36/36   | 24/24   | 0/12 | 0/12 | Olm 12                                      |
| Warrior | 12/12 | 36/36   | 34/36   | 18/19   | 0/9  | 0/12 | Olm 9, Vespula 2, Guardians 1               |

**The other two halls, and the bot reading the Olm.** The raid had only the first floor's hall, so
a hero met the Olm at about level 25; each floor now starts with its hall, as section 3 says, and
the Olm's met at about 40. The Olm has no phases for `fightMove`'s read, so the bot stood 2.5
tiles from his mouth and walked into his lightning's bars: it now keeps well back from his claws
with a ranged weapon, goes through the lightning's gaps, and steps off a bolt's line. The same
numbers as before:

| Style   | Halls | Floor 1 | Floor 2 | Floor 3 | Olm  | Won  | Where it died                     |
| ------- | ----- | ------- | ------- | ------- | ---- | ---- | --------------------------------- |
| Wizard  | 36/36 | 36/36   | 36/36   | 23/24   | 3/11 | 3/12 | Olm 8, Muttadiles 1               |
| Ranger  | 36/36 | 36/36   | 36/36   | 24/24   | 2/12 | 2/12 | Olm 10                            |
| Warrior | 32/33 | 36/36   | 31/32   | 18/18   | 1/9  | 1/12 | Olm 8, Vespula 1, Hall 1, other 1 |

**After tuning.** The later floors' bosses had become a few seconds each, so their hitpoints are
up; the Vanguards, the mystics' bolt, Vasa's falling rocks and the Muttadiles' spit and tidal
wave hit a point harder, and the Guardians' slash a point lighter (melee has to stand in it). The
Olm's hits came down (his specials hit 10 to 14, against a hero's 50 to 60 hitpoints), his
claws to 8000, and the third hall is thinner. The bot also steps out from under a blast (the
Vanguards' rocks and lava), waits out the Olm's sink mid-chamber, and leaves a clenched claw.

| Style   | Halls | Floor 1 | Floor 2 | Floor 3 | Olm  | Won  | Where it died            |
| ------- | ----- | ------- | ------- | ------- | ---- | ---- | ------------------------ |
| Wizard  | 36/36 | 36/36   | 36/36   | 24/24   | 6/12 | 6/12 | Olm 6                    |
| Ranger  | 35/36 | 36/36   | 36/36   | 22/22   | 6/11 | 6/12 | Olm 5, Hall 1            |
| Warrior | 33/34 | 36/36   | 33/35   | 18/18   | 2/9  | 2/12 | Olm 7, Vespula 2, Hall 1 |

A won raid takes 19 to 30 minutes. Seeds 13-24, a step before the last (the claws at 7500, his
shards at 4, before the sink and clench reads): wizard 5 won, ranger 4, warrior 2, and the
warrior's 4 deaths there at the Vanguards are what the blast step fixed.

**With `REACT=0.25`** (each step a quarter of a second late), seeds 1-6, ranger and warrior: none
won. Of the 12 raids 6 died at the Olm, mostly to his Crystal shards and Magic orbs, and 5 never
got off the Tightrope: the bot's crossing between volleys stalls when its stops come late. The
shards are partly the bot's: it sidesteps a bullet only within 3 tiles of it, where a person
moves on the second's windup. If playtests find the shards unfair, slow them (from speed 8) before
cutting what they hit for.

The Tightrope's window was never the wall: the guards' stretch is 6 tiles, under 2 seconds at a
hero's pace, against 4.5 seconds between volleys (3.6 on Challenge Mode), a quarter of a second
less for a late start. The bot's stall was its
own: at the rope's far end, waiting off the rope's middle, its late steps swung it either side of
the one-tile rope and it never got on. Steering along the rope, kept to its middle, with
`REACT=0.25` (wizard seeds 2-4 and ranger 1-6, the raids that had stalled there among them) every
raid that rolled it crossed in 18 to 24 seconds, untouched by the guards; one ranger won, and the
rest died further on, most at the Olm.

Still uneven: the warrior wins a third as often as the others (4 in 12 the round before the
last change, 2 after), nearly all of it at the Olm (2 of 9 who got there, against 6 of 12 and 6
of 11), where it has to stand at his claws; and the ranged styles die nowhere but the Olm and a
hall, so for them the rooms wear a raid down and the Olm ends it.

Steven's call after these runs: the raid is to be hard, not impossible, and only a wall (a room a
style with everything bought essentially can't get past) is to be fixed. Dying at a room 3 times
in 10 is fine, as players play better than the bot. The walls were Tekton (the bot's dead end,
above) and the Olm once the bot reached him (2 to 3 raids in 10 got past him, before his hits came
down). Raising the later bosses' hitpoints and hits went past that, chasing the win rate: if
playtests find floors 2 and 3 too hard, that's the change to undo first.

The finds, checked the same way (seeds 1-12): the Dark relic's level 8 start leaves a hero about 2
levels on after the first hall and 1.5 after the others (wizard, 9 raids: 3 won, against 4 without),
so it's in line. Vasa Minirio's siphon is not: with it along the wizard won 10 raids in 12 and the
ranger all 12 (6 each without), as 1% of what a raid's bosses take is about 1900 hitpoints back over
a raid, 780 of them at the Olm, against a hero's 50 to 60. So it's halved, to 0.5%.

**Challenge Mode** (2026-12-11, `HARD=1 META=max ARMOURY=max DODGE=1`, seeds 1-4 a style, every room
in order). At the bosses' 1.5 hitpoints and 1.3 damage for everything, 7 raids in 12 died in the
first scavenger hall, at levels 1 to 8, and none won; Tekton's first lava (eight lines, two sets)
left no ground by the anvil to stand on and took the warriors' 50 hitpoints in 30 seconds. So the
crowds take `hard.crowd` (1.15) and the bosses keep theirs, and the lava went to four lines with the
diagonals safe (since a ring round the anvil, for how it reads). Then: the ranger won 1 raid in 4,
the others died across the raid (2 wizards in the first hall, 2 warriors at the shamans, the floor 3
hall, the Guardians, the Olm twice, once at his head alone after 6 minutes of him). No room stops a
style, so by Steven's rule it's left there for playtests: Challenge Mode is meant to be the hard
one.

A third round (the lava as a ring) came to the same: 1 win in 12, four raids to the Olm. Wizard
seeds 3 and 4 still died in the first hall at 2:20, level 7, every round, where on Normal they clear
it at levels 14 to 19 at full health: slower kills give less experience and a bigger crowd, and a
wizard's start can't take it. So `crowd` is 1, Normal's: with it both clear the hall at level 17 and
die at the shamans and the mystics, where Challenge Mode is meant to be hard.

**After the first playtest** (2026-12-12). A player with everything bought won Normal first try
and found Challenge Mode easy too, with bosses dying seconds apart (three shamans in 8 seconds,
the Guardians a second apart), so the bot is no guide to the top end. Steven's call: both harder.
Floors 2 and 3 and the Olm take half again their hitpoints (the Olm's claws 12000), and Challenge
Mode is 2x hitpoints and 1.5x damage (from 1.5 and 1.3). With every adventurer, seeds 1-4
(`META=max ARMOURY=max DODGE=1`): Normal won 31 raids in 80, most of the rest at the Olm; Challenge
Mode won 1 in 76, with the shamans the first stop (24 raids) and the rest spread over floors 2 and
3 and the Olm. No room stops a style. The same playtest found the Tightrope's guards could all be
killed and the rope walked, so they're out of reach now (the Tightrope, above).

Then the shamans: "very fast to kill, just lots of movement", so each has 12000 (from 7500). Seeds
1-4, warrior, wizard and ranger: on Normal none died there (35 to 114 seconds) and 3 raids in 12
won; on Challenge Mode they ended 4 in 12, as before the change (24 in 76).

The puzzles next: the Tightrope was crossed first try, so its volleys come every 3.2 seconds (2.8 on
Challenge Mode), from 4.5 and 3.6, against a 2-second crossing; the bot now waits at the guards'
stretch's edge rather than back at the rope's end, or it can't fit one in. Thieving on Challenge
Mode wants 45 grubs from 5 poisoned chests (`ThievingPuzzleDef.hard`), Normal's 30 from 3. Seeds
1-4, warrior, wizard and ranger: every Tightrope crossed in 16 to 24 seconds on either mode,
untouched; Thieving took about 50 seconds on Normal and 80 to 94 on Challenge Mode, with no raid
lost in either room.

The floor 3 round: the Guardians to 18000 each, the Muttadiles to 18000 and 36000 (the big one
"doesn't do anything at all"), the meat tree to 600 and Vasa's crystals to 450 (from 300 each,
so he and they get to heal; a ranger does 40% to a crystal, and at 600 one took 17 minutes over
Vasa). And the bosses' hits through armour, as the Theatre's: armour takes off at most half of
one (`BossDef.armorCap`), as the playtest's armour (14) made the mystics' every hit a 1. Their
hits had been set with armour taking nearly all of them, so capped at full the bot won no raid in
12 where it had won 3; each boss attack now does 0.6 of what it says (`CAPPED_HITS`), and Normal
won 4 in 12 again (seeds 1-4, warrior, wizard and ranger), deaths spread over the raid. Challenge
Mode won none, as before the cap.

**After the second playtest** (2026-12-13). Bosses "aren't doing damage that might make you feel
the fear": standing by one cost about 5 a hit, armour taking half. Rather than undo `CAPPED_HITS`,
the blows a player can step out of from beside a boss were doubled or so (Tekton's swings, the
Vanguards' slam, rocks and lava, the Guardians' slash, charge and rockfall, the shamans' claws and
jump, the mystics' punch, the Muttadile's snap), leaving the Olm, the mystics' bolts and anything
without a windup as they were. Challenge Mode's hits went from 1.5 to 1.25 with it: on top of the
bigger blows its three shamans ended most raids at once. With max kit and `DODGE=1`, 3 seeds of
warrior, wizard and ranger: Normal won 3 in 9 (5 before), 4 with `REACT=0.25`; Challenge Mode 1
in 9, as before, its ranger lasting to about 24 minutes. The bot's warrior wins neither.
