import {
    CHAMBERS_OF_XERIC,
    COX_KEYSTONE,
    COX_PLACES,
    CoxRoomId,
} from "../scaperune/maps/chambersOfXeric";
import { getRecipeArena } from "../scaperune/recipe";
import { GHORROCK_COLD } from "./ghorrock";
import { allOf, roomEvents, roomWaves } from "./raidRooms";
import { RING_REST } from "./theatre";
import {
    BossAttackDef,
    BossDef,
    ColdRuleDef,
    CombatStyle,
    CrabColour,
    CrabsPuzzleDef,
    EnemyDef,
    EnemyShotDef,
    IceDemonPuzzleDef,
    MapDef,
    RaidRoomDef,
    ThievingPuzzleDef,
    TightropePuzzleDef,
} from "./types";

// The Chambers of Xeric (docs/design/chambers-of-xeric.md): its enemies, its bosses and its rooms.

// A ground mark drawn plain, its reach outlined in red: the default's faint 0.1 couldn't be seen
// on the Chambers' dark floors (playtests: the Ice demon's snow, then Vasa's boulders killed a
// player who never saw them coming)
const PLAIN_MARK = { alpha: 0.5, edge: true } as const;

// What a style Challenge Mode's bosses resist does of its damage (CM_RESISTS, the Vanguards' spots)
const CM_RESISTED = 0.3;

// ---- Its enemies ----

const SCAVENGER_BEAST: EnemyDef = {
    id: "scavenger_beast",
    name: "Scavenger beast",
    npcId: 7548,
    idleSeq: 257,
    walkSeq: 254,
    attackSeq: 255,
    deathSeq: 7497,
    // The raid's first fodder, as the Theatre's blood spawn are: weak, and many
    hp: 8,
    damage: 2,
    speed: 2.1,
    radius: 0.45,
    xp: 8,
    sounds: { attack: 4787, hit: 4492, death: 4479 },
};

// Floors 2 and 3's halls' deathly rangers and mages, shooting from range as the Theatre's Nylocas do, so a hero
// who isn't set up for them feels it (playtest). The campaign's (enemies.ts) stay as they were.
const hallDeathly = (
    id: string,
    name: string,
    npcId: number,
    idle: number,
    walk: number,
    attackSeq: number,
    shot: EnemyShotDef,
): EnemyDef => ({
    id,
    name,
    npcId,
    idleSeq: idle,
    walkSeq: walk,
    attackSeq,
    deathSeq: 836,
    hp: 36,
    // Each shot lighter than the campaign's blow: a hall has many, all firing (at 5, the bot
    // took 60 to 130 a half minute from them and died in the second hall every Normal raid; at 2,
    // armour took nearly all of it)
    damage: 3,
    speed: 2.0,
    radius: 0.35,
    xp: 22,
    sounds: { attack: 2564, hit: 513, death: 512 },
    shot,
});
// Rune arrows, and Fire Blast (as the Tightrope's guards fire)
const HALL_RANGER = hallDeathly("cox_hall_ranger", "Deathly ranger", 7559, 808, 819, 426, {
    range: 6,
    interval: 4.2,
    speed: 9,
    spotAnim: 15,
});
const HALL_MAGE = hallDeathly("cox_hall_mage", "Deathly mage", 7560, 813, 1205, 711, {
    range: 6,
    interval: 4.6,
    speed: 7,
    castSpotAnim: 129,
    spotAnim: 130,
    impactSpotAnim: 131,
    sound: 155,
    hitSound: 156,
});

// ---- Tekton ----

// His swings: the wide one, its overhead crush, and enraged the wider, faster one
const TEKTON_SLASH = 7484;
const TEKTON_CRUSH = 7483;
const TEKTON_FURY = 7492;
// At his anvil, hammering
const TEKTON_ANVIL = 7473;
// Olm's flame wall's flame (1351), and Tekton's lava on Challenge Mode
const FLAME = 1351;
// His hits are the Theatre's first boss's (the Maiden's): the first raid boss, met at about level
// 20. How long a swing that hits nobody leaves him open (BossDef.guard): OSRS's flinch, kept
const TEKTON_OPENS = 1.4;

// Where he goes back to: the tile in front of the anvil on his room's north rim
const tektonRoom = COX_PLACES.rooms.find((room) => room.id === "tekton")!;
const TEKTON_ANVIL_AT = tektonRoom.at(3280, 5300);

const TEKTON_ATTACKS: BossAttackDef[] = [
    {
        // Ahead of him and round to his right, as OSRS's: step out of it as it falls
        name: "Hammer",
        kind: "swing",
        seq: TEKTON_SLASH,
        damage: 8,
        windup: 1.2,
        cooldown: 0,
        range: 4,
        weight: 6,
        radius: 3.6,
        cone: 2,
        underRadius: 1.6,
        opens: TEKTON_OPENS,
    },
    {
        name: "Crush",
        kind: "swing",
        seq: TEKTON_CRUSH,
        damage: 10,
        windup: 1.5,
        cooldown: 5,
        range: 4,
        weight: 2,
        radius: 2.8,
        opens: TEKTON_OPENS * 1.5,
    },
    {
        // Enraged off his anvil: wider, quicker, and it hurts
        name: "Furious hammer",
        kind: "swing",
        seq: TEKTON_FURY,
        damage: 9,
        windup: 0.75,
        cooldown: 0,
        range: 4.5,
        weight: 10,
        radius: 4,
        cone: 2.8,
        underRadius: 1.8,
        enraged: true,
        opens: TEKTON_OPENS,
    },
    {
        // Kited out of his reach (the first playtest walked him round the room untouched), he
        // charges down a strip at you, following a step taken too soon, and is open if he misses
        name: "Hammer charge",
        kind: "swing",
        seq: TEKTON_CRUSH,
        damage: 8,
        windup: 1.3,
        cooldown: 5,
        range: 11,
        minRange: 4.5,
        weight: 4,
        line: { width: 2.4, length: 10, dash: 8, track: 0.5 },
        opens: TEKTON_OPENS,
        message: "Tekton charges if you run from him! Wait till he's locked on, then step aside.",
    },
    {
        // Back to his anvil, over whoever's in his way (BossDef.retreat)
        name: "Lumbering back",
        kind: "surge",
        damage: 3,
        windup: 0,
        cooldown: 0,
        range: -1,
        weight: 0,
        speed: 5,
        radius: 1.6,
    },
    {
        // Sparks off the anvil, at each player: two tiles away and they miss
        name: "Anvil sparks",
        kind: "ground",
        damage: 3,
        windup: 1.4,
        cooldown: 0,
        range: -1,
        weight: 0,
        ground: {
            spots: [{ shape: "player" }, { shape: "scatter", count: 1, spread: 3 }],
            radius: 1.5,
            spotAnim: 1369,
            ...PLAIN_MARK,
        },
    },
    {
        // Challenge Mode: lava bursts up in a ring round his anvil while he's at it
        // (BossDef.retreat hardAttack): hug him or stand well back. Shadowed, as the Vanguards'
        // lava, to read on the room's red floor
        name: "Lava burst",
        kind: "ground",
        damage: 4,
        windup: 1.6,
        cooldown: 0,
        range: -1,
        weight: 0,
        hard: true,
        ground: {
            spots: [{ shape: "ring", count: 10, distance: 4.5 }],
            radius: 1.3,
            spotAnim: FLAME,
            shadow: true,
        },
    },
];

const TEKTON: EnemyDef = {
    id: "tekton",
    name: "Tekton",
    npcId: 7541,
    idleSeq: 7476,
    walkSeq: 7477,
    attackSeq: TEKTON_SLASH,
    deathSeq: -1,
    hp: 4000,
    damage: 0,
    speed: 1.6,
    radius: 1.6,
    xp: 1000,
    sounds: { attack: 3317, hit: 3836, death: 3847 },
    knockbackResist: 1,
    spawnMessage: "Tekton looks up from his anvil!",
    boss: {
        attackInterval: 1.6,
        // He enrages off his anvil (retreat), not off his hitpoints
        enrage: { at: 0, message: "Tekton is enraged!" },
        guard: { damage: 2, stun: 0 },
        retreat: {
            every: 10,
            // And at two thirds and a third, held there till he's been: a build that killed him
            // in his first ten swings never saw his anvil, nor Challenge Mode's lava (playtest)
            shares: [0.66, 0.33],
            // His repair's a race: hit him hard enough at the anvil and it's broken off, so he
            // comes back unhealed, stunned and open rather than enraged
            breakable: {
                share: 0.05,
                open: 3,
                stun: 2,
                message: "Tekton's repair is broken off! He's stunned!",
            },
            at: [TEKTON_ANVIL_AT],
            walk: "Lumbering back",
            seconds: 8,
            seq: TEKTON_ANVIL,
            heal: 0.012,
            attack: "Anvil sparks",
            hardAttack: "Lava burst",
            interval: 2,
            fury: 5,
            message: "Tekton returns to his anvil to repair his hammer! Hit him hard to stop it!",
        },
        attacks: TEKTON_ATTACKS,
    },
};

// ---- The Jewelled crabs ----

// The room's carving on its west wall (the orbs come out heading east), its four crystals as the
// template has them, and the colour of orb each wants (OSRS's: black white, cyan red, magenta
// green, yellow blue). Each crystal's crab stands on one of two spots, picked as the room starts,
// on the orb's way round the room's edge (along the wall, turning right): the south row it comes
// back west along, the west wall's column it climbs after, or the north row after that; either
// turns the orb (always right) up, along or down to its crystal. None's a tile from another.
const crabsRoom = COX_PLACES.rooms.find((room) => room.id === "crabs")!;
const CRAB_CRYSTALS: [x: number, y: number, wants: CrabColour, spots: [number, number][]][] = [
    // Cyan
    [
        3287,
        5359,
        "red",
        [
            [3286, 5351],
            [3278, 5360],
        ],
    ],
    // Black: down from the north row, as a south-row spot would sit by magenta's
    [
        3283,
        5356,
        "white",
        [
            [3284, 5369],
            [3278, 5357],
        ],
    ],
    // Magenta
    [
        3282,
        5362,
        "green",
        [
            [3281, 5351],
            [3278, 5363],
        ],
    ],
    // Yellow
    [
        3279,
        5366,
        "blue",
        [
            [3278, 5351],
            [3278, 5367],
        ],
    ],
];

// Never hurt (OSRS's can't be killed), nor hurting, nor in the way (two can sit a tile apart):
// each colour is its own NPC (7576 to 7579), swapped as it changes (Sim.stepCrabs)
const crab = (colour: CrabColour, npcId: number): EnemyDef => ({
    id: "jewelled_crab_" + colour,
    name: "Jewelled Crab",
    npcId,
    idleSeq: 1310,
    walkSeq: 1311,
    attackSeq: 1312,
    deathSeq: -1,
    hp: 1000,
    damage: 0,
    speed: 0,
    radius: 0.45,
    xp: 0,
    knockbackResist: 1,
    stationary: true,
    unhittable: true,
    sounds: { attack: -1, hit: -1, death: -1 },
});
const CRABS = [crab("white", 7576), crab("red", 7577), crab("green", 7578), crab("blue", 7579)];

// Never spawned: what an orb's drawn as, tinted its colour (the white Energy focus: the coloured
// ones, 7581 to 7583, are only a faint sparkle from above)
const ENERGY_FOCUS: EnemyDef = {
    id: "energy_focus",
    name: "Energy focus",
    npcId: 7580,
    idleSeq: 502,
    walkSeq: 502,
    attackSeq: 502,
    deathSeq: 502,
    hp: 1,
    damage: 0,
    speed: 0,
    radius: 0.3,
    xp: 0,
    sounds: { attack: -1, hit: -1, death: -1 },
};

// The room's puzzle (RaidRoomDef.puzzle): four orbs well sent, a minute or so, with the room's
// crowd coming in
const CRABS_PUZZLE: CrabsPuzzleDef = {
    kind: "crabs",
    orb: {
        // Out of the carving's middle tile (29752, 3276,5352 to 3276,5354)
        at: crabsRoom.at(3277, 5353),
        dx: 1,
        dy: 0,
        every: 2,
        speed: 4.5,
        life: 80,
        look: ENERGY_FOCUS.id,
    },
    crystals: CRAB_CRYSTALS.map(([x, y, wants, spots]) => ({
        ...crabsRoom.at(x, y),
        wants,
        spots: spots.map(([sx, sy]) => crabsRoom.at(sx, sy)),
    })),
    // White crystal
    litLocId: 29762,
    crabs: {
        ids: Object.fromEntries(CRABS.map((def) => [def.id.split("_").pop(), def.id])) as Record<
            CrabColour,
            string
        >,
        cycle: 1.5,
        hold: 5,
        hardHold: 3,
        reach: 1.8,
    },
    crowd: {
        enemies: [
            { id: "scavenger_beast", weight: 3 },
            { id: "lizardman", weight: 1 },
        ],
        every: 3,
        most: 4,
    },
};

// ---- The Ice demon ----

// His room's braziers on the east rim of his mound of ice, the saplings in the tunnel west of it,
// and the middle of the mound, all as the template has them (rooms.md)
const iceRoom = COX_PLACES.rooms.find((room) => room.id === "ice_demon")!;
const ICE_BRAZIERS = [
    [3346, 5361],
    [3346, 5364],
    [3349, 5359],
    [3349, 5366],
];
const ICE_SAPLINGS = [
    [3331, 5359],
    [3331, 5360],
    [3331, 5361],
    [3332, 5355],
    [3332, 5356],
    [3332, 5357],
    [3332, 5363],
    [3333, 5351],
    [3333, 5352],
    [3333, 5353],
    [3333, 5364],
    [3334, 5350],
    [3334, 5364],
    [3335, 5358],
    [3336, 5349],
    [3336, 5355],
    [3336, 5356],
    [3337, 5354],
    [3338, 5353],
    [3339, 5353],
    [3340, 5352],
    [3341, 5351],
];
const ICE_MOUND = iceRoom.at(3344, 5363);

// The storm: Ghorrock's cold, only while his room's on (Sim.startRaidPuzzle), its braziers the
// room's own, lit only by kindling (no relighting by standing by one), drawn lit as the cache's
// lit brazier
const ICE_STORM: ColdRuleDef = {
    ...GHORROCK_COLD,
    braziers: {
        ...GHORROCK_COLD.braziers,
        // South-west tiles: at() gives a tile's middle
        at: ICE_BRAZIERS.map(([x, y]) => {
            const tile = iceRoom.at(x, y);
            return { x: tile.x - 0.5, y: tile.y - 0.5 };
        }),
        size: 1,
        reach: 3,
        gutter: 5,
        relight: { reach: 0, seconds: 1, kill: 0 },
    },
    vents: { ...GHORROCK_COLD.vents, at: [] },
    ice: { ...GHORROCK_COLD.ice, pools: [] },
    look: { ...GHORROCK_COLD.look, brazierLocId: 29747, litLocId: 29748 },
};

// Out of the storm, after the braziers: they don't fight much, but a hit chills
const COX_ICEFIEND: EnemyDef = {
    id: "cox_icefiend",
    name: "Icefiend",
    ashes: true,
    npcId: 7586,
    idleSeq: 1578,
    walkSeq: 1579,
    attackSeq: 1582,
    deathSeq: 1580,
    hp: 14,
    damage: 2,
    // Slow enough to catch on its way to a brazier
    speed: 1.5,
    radius: 0.3,
    xp: 10,
    sounds: { attack: 534, hit: 536, death: 535 },
    chills: 8,
};

// White on his icy floor read too faint (playtest)
const ICE_MARK = PLAIN_MARK;

// Snow at where you stood and an ice burst, 3 by 3 each: two tiles off and they miss
const ICE_DEMON_ATTACKS: BossAttackDef[] = [
    {
        name: "Snowball",
        kind: "ground",
        seq: 65,
        damage: 5,
        windup: 1.3,
        cooldown: 0,
        range: 14,
        weight: 1,
        ground: { spots: [{ shape: "player" }], radius: 1.5, spotAnim: 1342, ...ICE_MARK },
    },
    {
        name: "Ice burst",
        kind: "ground",
        seq: 64,
        damage: 4,
        windup: 1,
        cooldown: 0,
        range: 14,
        weight: 1,
        sound: 170,
        ground: { spots: [{ shape: "player" }], radius: 1.5, spotAnim: 363, ...ICE_MARK },
    },
];

const ICE_DEMON: EnemyDef = {
    id: "ice_demon",
    name: "Ice demon",
    npcId: 7584,
    idleSeq: 66,
    walkSeq: 63,
    attackSeq: 64,
    deathSeq: -1,
    ashes: true,
    hp: 4000,
    damage: 0,
    speed: 1.2,
    radius: 1,
    xp: 1000,
    sounds: { attack: 534, hit: 536, death: 535 },
    knockbackResist: 1,
    spawnMessage: "The Ice demon breaks free of the ice!",
    // As OSRS's, fire's what he's weak to: a playtester expected his fire spells to do more
    weakTo: { weapons: ["fire_spells", "flames_of_zamorak"], damage: 2 },
    // Never enraged: OSRS's keeps to his two attacks throughout
    boss: { attackInterval: 1.8, enrage: { at: 0, message: "" }, attacks: ICE_DEMON_ATTACKS },
};

// His room's puzzle (RaidRoomDef.puzzle): a minute or so of kindling runs, with the room's crowd
// and the icefiends after the braziers
const ICE_DEMON_PUZZLE: IceDemonPuzzleDef = {
    kind: "ice_demon",
    cold: ICE_STORM,
    // Ice storm, the cache's 2 by 2 swirl of snow, as big as he is
    stormLocId: 29876,
    saplings: ICE_SAPLINGS.map(([x, y]) => iceRoom.at(x, y)),
    reach: 1.6,
    kindling: { cut: 0.6, carry: 6, feed: 0.3, burn: 6, most: 30 },
    melt: 25,
    // Custom: his fight was 45 seconds of two attacks after the puzzle. Twice he freezes over, and
    // it's back to the braziers, him throwing snow meanwhile
    refreeze: {
        at: [0.66, 0.33],
        melt: 10,
        message: "The Ice demon freezes over! Light the braziers again to melt him out!",
    },
    icefiends: { enemyId: COX_ICEFIEND.id, at: ICE_MOUND, every: 8, most: 2, snuff: 4 },
    crowd: {
        enemies: [
            { id: "scavenger_beast", weight: 3 },
            { id: "lizardman", weight: 1 },
        ],
        every: 2,
        most: 6,
    },
};

// ---- The Lizardman shamans ----

// Raid copies of Kourend's shaman (7573 and 7574, the raid's), jumping, spitting acid and calling
// up spawn. Their jump (7152, up off the ground), the spit and the call (7193)
const SHAMAN_JUMP = 7152;
const SHAMAN_SPIT = 7193;
// The Olm's acid, the raid's green pool, for where theirs lands
const SHAMAN_ACID = 1354;

const shamanRoom = COX_PLACES.rooms.find((room) => room.id === "shamans")!;
// On the open floor north of the corridor in: Challenge Mode's third on the last
const SHAMAN_SPOTS = [
    shamanRoom.at(3278, 5266),
    shamanRoom.at(3284, 5271),
    shamanRoom.at(3272, 5271),
];

// What they call up: running at you to burst, unless they're shot down first
const COX_SHAMAN_SPAWN: EnemyDef = {
    id: "cox_shaman_spawn",
    name: "Spawn",
    npcId: 7575,
    idleSeq: 7191,
    walkSeq: 7195,
    attackSeq: 7192,
    deathSeq: 7196,
    hp: 8,
    damage: 0,
    speed: 2.4,
    radius: 0.3,
    xp: 4,
    sounds: { attack: 4787, hit: 4492, death: 4479 },
    // OSRS's go off by your feet a few seconds out: killed first, they don't
    bursts: {
        shootable: true,
        fuse: 6,
        arm: 0.6,
        damage: 3,
        radius: 1.4,
        name: "Spawn explosion",
        sound: 4479,
    },
};

const SHAMAN_ATTACKS: BossAttackDef[] = [
    {
        // Onto where you stood. Several of them taking turns, a moment apart, so each landing's
        // its own to step out of
        name: "Jump",
        kind: "blast",
        leap: true,
        seq: SHAMAN_JUMP,
        damage: 6,
        windup: 1.4,
        cooldown: 6,
        range: 14,
        minRange: 2.5,
        radius: 1.5,
        weight: 3,
        sound: 4787,
        spaced: { group: "shaman jump", seconds: 2.2, shared: true },
    },
    {
        // A pool of acid where you stood, there a while
        name: "Acid spit",
        kind: "ground",
        seq: SHAMAN_SPIT,
        damage: 2,
        windup: 1.2,
        cooldown: 3,
        range: 14,
        weight: 3,
        sound: 4787,
        ground: {
            spots: [{ shape: "player" }],
            radius: 1.3,
            lingers: { seconds: 5, interval: 0.6, damage: 0.35 },
            spotAnim: SHAMAN_ACID,
            ...PLAIN_MARK,
        },
    },
    {
        // Slow enough to step back from: up close is where a melee hero lives
        name: "Claws",
        kind: "swing",
        damage: 4,
        windup: 0.9,
        cooldown: 0,
        range: 2.8,
        radius: 2.6,
        weight: 3,
        sound: 4787,
    },
    {
        name: "Spawn",
        kind: "summon",
        seq: SHAMAN_SPIT,
        damage: 1,
        windup: 1,
        cooldown: 14,
        range: 16,
        weight: 2,
        sound: 4787,
        summon: { enemyId: COX_SHAMAN_SPAWN.id, count: 2 },
        // Not every shaman's at once
        spaced: { group: "shaman spawn", seconds: 5, shared: true },
    },
];

function shaman(id: string, npcId: number, rest: Partial<EnemyDef> = {}): EnemyDef {
    return {
        id,
        name: "Lizardman shaman",
        npcId,
        idleSeq: 7191,
        walkSeq: 7195,
        attackSeq: 7192,
        deathSeq: 7196,
        hp: 3400,
        damage: 0,
        speed: 2.2,
        radius: 1,
        xp: 600,
        sounds: { attack: 4787, hit: 4492, death: 4479 },
        knockbackResist: 1,
        healthBar: true,
        ...rest,
        boss: {
            // Two or three at once: each slower than one on its own
            attackInterval: 2.4,
            enrage: { at: 0, message: "" },
            // Custom (OSRS's have none): at half each goes into a frenzy, out of reach, leaping
            // onto you again and again. Held there, so a quick kill still dodges it
            yellows: {
                at: [0.5],
                held: true,
                // Three leaps: at one every 1.2 seconds over 6, Challenge Mode's three shamans
                // were most of the bot's deaths there
                seconds: 5.4,
                attacks: ["Jump"],
                interval: 1.8,
                message: "A shaman goes into a frenzy! Keep moving!",
                endMessage: "The shaman's frenzy is spent.",
            },
            attacks: SHAMAN_ATTACKS,
        },
    };
}

// Two ids for Shayzien Specialist's two (Challenge Mode's third is the first's again)
const COX_SHAMAN = shaman("cox_lizardman_shaman", 7573, {
    spawnMessage: "Lizardman shamans lurk in the cave!",
});
const COX_SHAMAN_2 = shaman("cox_lizardman_shaman_2", 7574);

// ---- The Vanguards ----

// Three at once, told apart by their poses: the melee one's tentacles raised (7527), the ranged
// one's pile of rocks (7528), the magic one's tentacles flat (7529). Each's seqs are round its
// idle: up out of its shell the one before, its attack two after and down into it again three
// after. Their shell's crawl (7526's walk), and their death.
const VANGUARD_SHELL_CRAWL = 7429;
const VANGUARD_DEATH = 7432;
// Rocks thrown and their landing, and lava balls (UNCONFIRMED which of the room's balls is the
// lava), and the swirl over the two furthest apart as they near a reset
const VANGUARD_ROCK = 1324;
const VANGUARD_ROCK_LANDS = 1325;
const VANGUARD_LAVA = 1322;
const VANGUARD_LAVA_LANDS = 1330;
const VANGUARD_SWIRL = 1359;

// Their three spots on the red floor below the lava's arc: two up at the back, one nearer the
// way in. They burrow round from one to the next.
const vanguardRoom = COX_PLACES.rooms.find((room) => room.id === "vanguards")!;
const VANGUARD_SPOTS = [
    vanguardRoom.at(3280, 5325),
    vanguardRoom.at(3276, 5332),
    vanguardRoom.at(3284, 5332),
];
// Challenge Mode: what each spot prays against (south, north-west, north-east), whoever's on it.
// It was the same fight as Normal's; the playtester's idea, so one style can kill them all, slowly
const VANGUARD_SPOT_STYLES: CombatStyle[] = ["ranged", "melee", "magic"];

// OSRS's every 20 to 36 seconds (Challenge Mode's twice as often: Sim.burrowGap)
const VANGUARD_BURROWS: NonNullable<BossDef["burrows"]> = {
    every: [20, 36],
    at: VANGUARD_SPOTS,
    into: "vanguard_shell",
    walk: "Trample",
    message: "The Vanguards burrow and change places! Keep out of their way.",
};

// OSRS's 40%, warned of past a quarter (its tornado over the two)
const VANGUARD_BALANCE: NonNullable<BossDef["balance"]> = {
    gap: 0.4,
    warn: 0.25,
    spotAnim: VANGUARD_SWIRL,
    message: "The Vanguards' health is drifting apart! Keep them level or they'll enrage.",
    enrageMessage: "The Vanguards were too far apart, and are enraged!",
};

// One of the three: the rest's partners, enraged once they're the last standing (borrowed from
// the Scarab Mages, so killing them close together is the way)
function vanguard(
    id: string,
    npcId: number,
    idleSeq: number,
    attack: BossAttackDef,
    rest: Partial<EnemyDef> = {},
): EnemyDef {
    const others = ["vanguard_melee", "vanguard_ranged", "vanguard_magic"].filter((o) => o !== id);
    return {
        id,
        name: "Vanguard",
        npcId,
        idleSeq,
        walkSeq: idleSeq,
        attackSeq: attack.seq!,
        deathSeq: VANGUARD_DEATH,
        hp: 1500,
        damage: 0,
        speed: 1.2,
        radius: 1.3,
        // Three tiles across in OSRS
        scale: 1.6,
        xp: 400,
        sounds: { attack: 3317, hit: 3836, death: 3847 },
        knockbackResist: 1,
        healthBar: true,
        // Each keeps to its spot, so which one's hit is where you stand (OSRS's safe spots)
        stationary: true,
        ...rest,
        boss: {
            // Three at once: each slower than a boss on its own
            attackInterval: 3.5,
            enrage: {
                at: 0,
                message: "The last Vanguard is enraged!",
                partner: { ids: others, last: true, tempo: 0.6 },
            },
            burrows: {
                ...VANGUARD_BURROWS,
                sinkSeq: idleSeq + 3,
                riseSeq: idleSeq - 1,
                hardProtects: { styles: VANGUARD_SPOT_STYLES, damage: CM_RESISTED },
            },
            balance: VANGUARD_BALANCE,
            attacks: [attack],
        },
    };
}

const VANGUARD_MELEE = vanguard(
    "vanguard_melee",
    7527,
    7439,
    {
        // OSRS's three hits at once, as three slams in a row: out of reach of the first, out of
        // all of them
        name: "Vanguard slam",
        kind: "swing",
        seq: 7441,
        damage: 8,
        windup: 1,
        cooldown: 0,
        range: 3.2,
        weight: 1,
        radius: 2.8,
        chain: { times: 2, windup: 0.4 },
    },
    { spawnMessage: "The Vanguards crawl up out of the ground!" },
);

const VANGUARD_RANGED = vanguard("vanguard_ranged", 7528, 7444, {
    // Three rocks, 3 by 3, the first where you stand
    name: "Rock throw",
    kind: "blast",
    seq: 7446,
    spotAnim: VANGUARD_ROCK,
    // Under a shadow, not a red circle, which their room's red floor swallows
    shadow: {},
    impactSpotAnim: VANGUARD_ROCK_LANDS,
    damage: 6,
    windup: 1.6,
    cooldown: 0,
    range: 16,
    weight: 1,
    radius: 1.5,
    count: 3,
    spread: 4,
});

const VANGUARD_MAGIC = vanguard("vanguard_magic", 7529, 7434, {
    name: "Lava ball",
    kind: "blast",
    seq: 7436,
    spotAnim: VANGUARD_LAVA,
    // Under a shadow, not a red circle, which their room's red floor swallows
    shadow: {},
    impactSpotAnim: VANGUARD_LAVA_LANDS,
    damage: 6,
    windup: 1.6,
    cooldown: 0,
    range: 16,
    weight: 1,
    radius: 1.5,
    count: 3,
    spread: 4,
});

// What they cross under the floor as (BossDef.burrows): their shell, out of reach, over whoever's
// in its way
const VANGUARD_SHELL: EnemyDef = {
    ...VANGUARD_MELEE,
    id: "vanguard_shell",
    npcId: 7526,
    idleSeq: 7430,
    walkSeq: VANGUARD_SHELL_CRAWL,
    attackSeq: VANGUARD_SHELL_CRAWL,
    unhittable: true,
    boss: {
        attackInterval: 3,
        enrage: { at: 0, message: "" },
        burrows: VANGUARD_BURROWS,
        attacks: [
            {
                name: "Trample",
                kind: "surge",
                damage: 2,
                windup: 0,
                cooldown: 0,
                range: -1,
                weight: 0,
                speed: 4,
                radius: 1.5,
            },
        ],
    },
};

// ---- Thieving ----

// The room's chests as the template has them (cut out of the room, so they're stood on to open:
// ThievingPuzzleDef), its trough on the west wall, and the corrupted scavenger on the creature
// keeper's tiles east of it: solid already, so it's never in the way to or from the trough
const thievingRoom = COX_PLACES.rooms.find((room) => room.id === "thieving")!;
const THIEVING_CHESTS: [number, number][] = [
    [3272, 5397],
    [3274, 5396],
    [3275, 5387],
    [3275, 5394],
    [3276, 5393],
    [3276, 5395],
    [3276, 5399],
    [3277, 5385],
    [3277, 5394],
    [3277, 5398],
    [3277, 5400],
    [3278, 5399],
    [3279, 5381],
    [3279, 5392],
    [3279, 5393],
    [3279, 5402],
    [3280, 5385],
    [3280, 5389],
    [3280, 5397],
    [3280, 5403],
    [3281, 5382],
    [3281, 5388],
    [3281, 5395],
    [3281, 5398],
    [3281, 5401],
    [3282, 5391],
    [3283, 5379],
    [3283, 5384],
    [3283, 5390],
    [3283, 5396],
    [3283, 5399],
    [3283, 5403],
    [3284, 5383],
    [3284, 5393],
    [3284, 5398],
    [3284, 5400],
    [3285, 5380],
    [3285, 5386],
    [3285, 5389],
    [3285, 5390],
    [3285, 5393],
    [3285, 5395],
    [3285, 5396],
    [3285, 5399],
    [3285, 5402],
    [3286, 5384],
    [3286, 5401],
    [3287, 5382],
    [3287, 5387],
    [3287, 5395],
    [3288, 5384],
    [3288, 5387],
    [3288, 5390],
    [3288, 5394],
    [3288, 5396],
    [3288, 5400],
    [3289, 5389],
    [3289, 5391],
    [3289, 5395],
    [3290, 5386],
    [3290, 5390],
    [3291, 5388],
    [3291, 5393],
    [3292, 5391],
];
const TROUGH = thievingRoom.at(3271, 5389);
const SCAVENGER_AT = thievingRoom.at(3275, 5390);

// Never hurt nor hurting, and in the way: fed at its trough, it's full and falls asleep (7603)
const CORRUPTED_SCAVENGER: EnemyDef = {
    id: "corrupted_scavenger",
    name: "Corrupted scavenger",
    npcId: 7602,
    idleSeq: 257,
    walkSeq: 254,
    attackSeq: 255,
    deathSeq: -1,
    hp: 1000,
    damage: 0,
    speed: 0,
    radius: 0.9,
    xp: 0,
    knockbackResist: 1,
    stationary: true,
    unhittable: true,
    solid: true,
    sounds: { attack: -1, hit: -1, death: -1 },
};
const CORRUPTED_SCAVENGER_ASLEEP: EnemyDef = {
    ...CORRUPTED_SCAVENGER,
    id: "corrupted_scavenger_asleep",
    npcId: 7603,
    idleSeq: 7498,
    walkSeq: 7498,
};

// Out of the chest that holds them, a swarm: weak, and quick about it (the guanic bat's look)
const PSYKK_BAT: EnemyDef = {
    id: "psykk_bat",
    name: "Psykk bat",
    npcId: 7593,
    idleSeq: 35,
    walkSeq: 29,
    attackSeq: 30,
    deathSeq: 36,
    hp: 6,
    damage: 2,
    speed: 2.8,
    radius: 0.3,
    xp: 6,
    flies: true,
    sounds: { attack: 292, hit: 294, death: 293 },
};

// About a minute of chests and trips to the trough: thirty grubs solo, as OSRS's, and fifteen
// more for each other hero
const THIEVING_PUZZLE: ThievingPuzzleDef = {
    kind: "thieving",
    chests: THIEVING_CHESTS.map(([x, y]) => thievingRoom.at(x, y)),
    look: { closed: 29742, open: 29743, grubs: 29744 },
    reach: 0.7,
    grubs: { min: 1, max: 3, carry: 10, refill: 20 },
    // The Olm's acid for the cloud, and the Spitting Scarab's green splash dripping off them
    poison: {
        chests: 3,
        damage: 2,
        every: 0.6,
        seconds: 6,
        radius: 1.6,
        spotAnim: 1354,
        tell: 2155,
        tellEvery: 2.5,
    },
    bats: { enemyId: PSYKK_BAT.id, count: 4 },
    scavenger: {
        enemyId: CORRUPTED_SCAVENGER.id,
        asleepId: CORRUPTED_SCAVENGER_ASLEEP.id,
        at: { x: SCAVENGER_AT.x + 0.5, y: SCAVENGER_AT.y + 0.5 },
    },
    trough: { x: TROUGH.x + 0.5, y: TROUGH.y, reach: 2 },
    feed: 0.25,
    goal: 30,
    perHero: 15,
    // Challenge Mode: half again the grubs, from more chests' worth of poison (the first playtest
    // found Normal's a walk)
    hard: { goal: 45, poisonChests: 5 },
    hungry: { after: 25, every: 3 },
    crowd: {
        enemies: [
            { id: "scavenger_beast", weight: 3 },
            { id: "lizardman", weight: 1 },
        ],
        every: 4,
        most: 3,
    },
};

// ---- Vespula ----

// Her stings and her strafe in the air (her model's high seqs), and rising off the ground
const VESPULA_STING = 7455;
const VESPULA_STRAFE = 7456;
const VESPULA_RISE = 7460;
// What she and her portal shoot (the room's own models, 32685 and 32686), and a grub bursting
const VESPULA_SHOT = 1331;
const PORTAL_SHOT = 1332;
const GRUB_BURST = 1365;
// How long she's down once she lands, as OSRS's
const VESPULA_GROUNDED_SECONDS = 20;

// The portal on the olive patch at the room's north end
const vespulaRoom = COX_PLACES.rooms.find((room) => room.id === "vespula")!;
const PORTAL_AT = vespulaRoom.at(3280, 5334);

const VESPULA_ATTACKS: BossAttackDef[] = [
    {
        // OSRS's typeless ping, from the air
        name: "Vespula's sting",
        kind: "projectile",
        seq: VESPULA_STING,
        spotAnim: VESPULA_SHOT,
        damage: 2,
        windup: 1.2,
        cooldown: 0,
        range: 16,
        weight: 1,
        speed: 7,
    },
    {
        // Hitting her portal while she's up: she flies across its front, through whoever's at it
        // (BossDef.provokes on the portal)
        name: "Strafe",
        kind: "surge",
        seq: VESPULA_STRAFE,
        damage: 4,
        windup: 0,
        cooldown: 0,
        range: -1,
        weight: 0,
        speed: 6,
        radius: 1.8,
        message: "Vespula guards her portal! Get clear as she strafes across it!",
    },
];

const VESPULA: EnemyDef = {
    id: "vespula",
    name: "Vespula",
    npcId: 7530,
    idleSeq: 7453,
    walkSeq: 7453,
    attackSeq: VESPULA_STING,
    deathSeq: -1,
    // The portal's the room's boss: she's its, with a bar of her own
    hp: 900,
    damage: 0,
    speed: 1.3,
    radius: 2.2,
    xp: 400,
    sounds: { attack: 3317, hit: 3836, death: 3847 },
    knockbackResist: 1,
    flies: true,
    healthBar: true,
    minionAttacks: true,
    // Up in the air, melee barely reaches her (OSRS's halberds do): a melee build can still bring
    // her down, slowly, and land her for the portal
    protects: { styles: ["melee"], damage: 0.35 },
    boss: {
        attackInterval: 3,
        // Her portal's hits are what enrage her (its provokes), not her hitpoints
        enrage: { at: 0, message: "Vespula is enraged!" },
        keepDistance: 5,
        // Under her, she stomps
        stomp: {
            radius: 2,
            interval: 0.6,
            damage: 2,
            max: 4,
            first: 0.6,
            message: "Don't stand under Vespula!",
        },
        lands: {
            below: 0.2,
            seconds: VESPULA_GROUNDED_SECONDS,
            into: "vespula_grounded",
            heal: 0.5,
            riseSeq: VESPULA_RISE,
            message: "Vespula lands! Her portal's open: break it before she's back up!",
            riseMessage: "Vespula takes off again, and the portal's shielded!",
        },
        attacks: VESPULA_ATTACKS,
    },
};

// On the ground (her grounded NPC): it can't fly, so anything reaches her
const VESPULA_GROUNDED: EnemyDef = {
    ...VESPULA,
    id: "vespula_grounded",
    npcId: 7532,
    idleSeq: 7449,
    walkSeq: 7448,
    attackSeq: 7449,
    flies: undefined,
    protects: undefined,
    stationary: true,
};

const ABYSSAL_PORTAL: EnemyDef = {
    id: "abyssal_portal",
    name: "Abyssal portal",
    npcId: 7533,
    // Its NPC's model is see-through faces, which the game's actors don't draw: a rift's swirl
    // (Ocellus's, 4272) stands in, four tiles across as the portal is
    locLook: { spotAnim: 4272, scale: 4 },
    idleSeq: -1,
    walkSeq: -1,
    attackSeq: -1,
    deathSeq: -1,
    hp: 4000,
    damage: 0,
    speed: 0,
    radius: 2,
    xp: 1200,
    sounds: { attack: 3317, hit: 3836, death: 3847 },
    knockbackResist: 1,
    stationary: true,
    spawnMessage: "Vespula hovers over her abyssal portal!",
    boss: {
        attackInterval: 5,
        enrage: { at: 0, message: "The abyssal portal flares!" },
        // Borrowed from Kephri: shielded while Vespula flies, so it's broken while she's down
        pact: { enemyIds: ["vespula"], taken: 0.2 },
        provokes: { enemyId: "vespula", attack: "Strafe", every: 6 },
        // Vespula and her four grubs, as it wakes
        summonsAt: [
            { hp: 1, enemyId: "vespula", count: 1, distance: 5 },
            { hp: 1, enemyId: "lux_grub", count: 4, distance: 7 },
        ],
        // Custom: at two thirds and a third it surges, out of reach, soldiers pouring out to heal
        // her and it while its bolts fly. Held there, so a quick kill still meets them
        yellows: {
            at: [0.66, 0.33],
            held: true,
            seconds: 10,
            opener: "Swarm",
            attacks: ["Abyssal bolt"],
            interval: 0.8,
            message: "The portal surges! Kill the soldiers before they heal it!",
            endMessage: "The portal's surge dies down.",
        },
        attacks: [
            {
                name: "Swarm",
                kind: "summon",
                ordeal: true,
                damage: 1,
                windup: 0.8,
                cooldown: 0,
                range: 40,
                weight: 1,
                summon: { enemyId: "vespine_soldier", count: 3 },
            },
            {
                name: "Abyssal bolt",
                kind: "projectile",
                spotAnim: PORTAL_SHOT,
                damage: 2,
                windup: 0.6,
                cooldown: 0,
                range: 18,
                weight: 1,
                speed: 6,
            },
        ],
    },
};

// Stung by her in time, a grub hatches into a soldier, which heals her and her portal, and bursts
// back into a grub
const LUX_GRUB: EnemyDef = {
    id: "lux_grub",
    name: "Lux grub",
    npcId: 7534,
    idleSeq: 7463,
    walkSeq: 7463,
    attackSeq: 7463,
    deathSeq: -1,
    hp: 1,
    damage: 0,
    speed: 0,
    radius: 1.4,
    xp: 0,
    sounds: { attack: 3317, hit: 3836, death: 3847 },
    knockbackResist: 1,
    stationary: true,
    // OSRS's can't be attacked
    unhittable: true,
    hatches: { seconds: 25, into: "vespine_soldier", count: 1, spotAnim: GRUB_BURST },
};

const VESPINE_SOLDIER: EnemyDef = {
    id: "vespine_soldier",
    name: "Vespine soldier",
    npcId: 7538,
    idleSeq: 7453,
    walkSeq: 7453,
    attackSeq: VESPULA_STING,
    deathSeq: -1,
    hp: 60,
    damage: 0,
    speed: 1.8,
    radius: 1.2,
    xp: 30,
    sounds: { attack: 3317, hit: 3836, death: 3847 },
    flies: true,
    healthBar: true,
    minionAttacks: true,
    heals: {
        fraction: 0.004,
        interval: 1,
        range: 5,
        targets: ["vespula", "vespula_grounded", "abyssal_portal"],
        seek: 20,
    },
    // Not killed in time, it bursts back into a grub
    hatches: { seconds: 15, into: "lux_grub", count: 1, spotAnim: GRUB_BURST },
    boss: {
        attackInterval: 1.4,
        enrage: { at: 0, message: "" },
        attacks: [
            {
                name: "Vespine sting",
                kind: "swing",
                seq: VESPULA_STING,
                damage: 3,
                windup: 0.8,
                cooldown: 0,
                range: 2.5,
                weight: 1,
                radius: 2.2,
            },
            {
                // Challenge Mode: OSRS's soldiers poison
                name: "Poisoned sting",
                kind: "swing",
                seq: VESPULA_STING,
                damage: 3,
                windup: 0.8,
                cooldown: 0,
                range: 2.5,
                weight: 3,
                radius: 2.2,
                hard: true,
                effect: { kind: "poison", damage: 2, seconds: 6 },
            },
        ],
    },
};

// ---- The Tightrope ----

// The rope across the chasm (the recipe opens it to walk on), the keystone on its pedestal past
// its east end, and the gap the party came in by, where the barrier stands till it's brought
const ropeRoom = COX_PLACES.rooms.find((room) => room.id === "tightrope")!;
const ROPE_WEST = ropeRoom.at(3282, 5367);
const ROPE_EAST = ropeRoom.at(3290, 5367);
const ENTRANCE = ropeRoom.at(3279, 5345);

// Never moving, out on the chasm's islands, and only firing across the rope (TightropePuzzleDef).
// Out of reach: killable, a geared hero's area weapons killed all four at once and the rope was a
// walk (the first playtest), so the crossing's timing is the whole puzzle
const deathly = (id: string, name: string, npcId: number, idle: number, walk: number) =>
    ({
        id,
        name,
        npcId,
        idleSeq: idle,
        walkSeq: walk,
        attackSeq: npcId === 7559 ? 426 : 711,
        deathSeq: 836,
        hp: 2000,
        damage: 4,
        speed: 0,
        radius: 0.35,
        xp: 60,
        stationary: true,
        unhittable: true,
        knockbackResist: 1,
        sounds: { attack: 2564, hit: 513, death: 512 },
    }) satisfies EnemyDef;
const COX_DEATHLY_RANGER = deathly("cox_deathly_ranger", "Deathly ranger", 7559, 808, 819);
const COX_DEATHLY_MAGE = deathly("cox_deathly_mage", "Deathly mage", 7560, 813, 1205);

// Two of each, a ranger and a mage on each island (north of the rope, and south) at its edge by
// the rope, each firing down the rope's three tiles nearest it: rune arrows, and Fire Blast's burst
const guard = (enemy: EnemyDef, x: number, y: number) => {
    const ranger = enemy === COX_DEATHLY_RANGER;
    return {
        enemyId: enemy.id,
        ...ropeRoom.at(x, y),
        attack: ranger ? "Deathly arrows" : "Deathly blast",
        impact: ranger ? 15 : 131,
    };
};

const TIGHTROPE_PUZZLE: TightropePuzzleDef = {
    kind: "tightrope",
    rope: { y: ROPE_WEST.y, x0: ROPE_WEST.x - 0.5, x1: ROPE_EAST.x + 0.5 },
    guards: [
        guard(COX_DEATHLY_RANGER, 3284, 5369),
        guard(COX_DEATHLY_MAGE, 3286, 5369),
        guard(COX_DEATHLY_MAGE, 3285, 5364),
        guard(COX_DEATHLY_RANGER, 3287, 5364),
    ],
    lane: 1,
    // Volleys close enough that a crossing has no time to spare: the guards' stretch is 6 tiles,
    // 2 seconds at a hero's pace (at 4.5, the first playtest crossed first try)
    every: 3.2,
    hardEvery: 2.8,
    warn: 1.5,
    // One there and back was a walk (the playtest's), so more
    trips: 2,
    hardTrips: 3,
    keystone: { ...ropeRoom.at(3292, 5370), locId: COX_KEYSTONE, reach: 1.3 },
    // Shimmering barrier, across the gap's two tiles
    barrier: { x: ENTRANCE.x + 0.5, y: ENTRANCE.y, locId: 29749, yaw: 512, reach: 2.5 },
};

// ---- Vasa Nistirio ----

// Throwing, his teleport's charge, and sat siphoning a crystal (his crystal form's idle, 7567)
const VASA_THROW = 7410;
const VASA_TELEPORT = 7409;
const VASA_SIPHON = 7413;
// A thrown rock landing, and his crystal's beam
const VASA_ROCK = 1358;
const VASA_BEAM = 1323;
// How long he siphons a crystal for, if it's left standing (OSRS's 40 seconds, halved)
const VASA_SIPHON_SECONDS = 20;

// The four crystals on the pads in his room's corners (north-west, north-east, south-east,
// south-west: across from each is two on), and where he stands to siphon each, in from it on open
// floor, so his beam to it runs over the ways in to the crystal
const vasaRoom = COX_PLACES.rooms.find((room) => room.id === "vasa")!;
const VASA_CRYSTALS = [
    vasaRoom.at(3272, 5305),
    vasaRoom.at(3289, 5305),
    vasaRoom.at(3289, 5287),
    vasaRoom.at(3272, 5287),
];
const VASA_SPOTS = [
    vasaRoom.at(3276, 5298),
    vasaRoom.at(3286, 5297),
    vasaRoom.at(3286, 5293),
    vasaRoom.at(3276, 5293),
];

const VASA_ATTACKS: BossAttackDef[] = [
    {
        // A 3 by 3 rock where you stood
        name: "Boulder",
        kind: "ground",
        seq: VASA_THROW,
        damage: 4,
        windup: 1.4,
        cooldown: 0,
        range: 14,
        weight: 4,
        ground: { spots: [{ shape: "player" }], radius: 1.5, spotAnim: VASA_ROCK, ...PLAIN_MARK },
    },
    {
        name: "Boulder volley",
        kind: "ground",
        seq: VASA_THROW,
        damage: 3,
        windup: 1.6,
        cooldown: 6,
        range: 14,
        weight: 2,
        ground: {
            spots: [{ shape: "player" }, { shape: "scatter", count: 2, spread: 3 }],
            radius: 1.5,
            spotAnim: VASA_ROCK,
            ...PLAIN_MARK,
        },
    },
    {
        // On waking, and after each crystal he's drained dry: the whole room dragged to his side
        // (BossDef.retreat then), with the rocks to follow
        name: "Teleport",
        kind: "swing",
        seq: VASA_TELEPORT,
        castSpotAnim: VASA_BEAM,
        damage: 1,
        windup: 1.6,
        cooldown: 0,
        range: -1,
        radius: 40,
        weight: 0,
        onHit: { pull: 0, pullSeconds: 0.4, bind: 0.6, attack: "Falling rocks" },
        message: "Vasa Nistirio drags you to him! Get clear before the rocks fall!",
    },
    {
        // Round him, where he's just dragged everyone
        name: "Falling rocks",
        kind: "swing",
        damage: 9,
        windup: 2,
        cooldown: 0,
        range: -1,
        radius: 5.5,
        weight: 0,
        impact: { spots: [{ spotAnim: VASA_ROCK, fit: 4 }], shake: 0.3 },
    },
    {
        // To his crystal, over whoever's in his way
        name: "Stomp",
        kind: "surge",
        damage: 3,
        windup: 0,
        cooldown: 0,
        range: -1,
        weight: 0,
        speed: 4,
        radius: 2,
    },
    {
        // Borrowed from the Scarab Mages: a beam from him to his crystal that hurts to cross, so
        // the way to it is round
        name: "Siphon beam",
        kind: "tether",
        sound: -1,
        spotAnim: VASA_BEAM,
        damage: 3,
        windup: 0,
        cooldown: 0,
        range: 30,
        weight: 0,
        tether: {
            partner: "vasa_crystal",
            width: 0.8,
            seconds: VASA_SIPHON_SECONDS,
            interval: 1,
            warn: 1.2,
        },
    },
];

// What he siphons: ranged does under half, where OSRS's is immune to it (a ranger still has
// to break it)
const VASA_CRYSTAL: EnemyDef = {
    id: "vasa_crystal",
    name: "Glowing crystal",
    npcId: 7568,
    // The NPC's an invisible hitbox: the crystal's the cache's own, a 2 by 2 drawn over its pad
    locLook: { locId: 29757, scale: 1.8 },
    idleSeq: -1,
    walkSeq: -1,
    attackSeq: -1,
    deathSeq: -1,
    // At 300 a geared hero broke each before his siphon got going (the first playtest). Times the
    // map's 3.75, and a ranger does 40% to it: at 1200 one never broke any, at 600 it took 17 minutes
    hp: 450,
    damage: 0,
    speed: 0,
    radius: 1.8,
    xp: 60,
    sounds: { attack: 3317, hit: 3836, death: 3847 },
    knockbackResist: 1,
    stationary: true,
    healthBar: true,
    protects: { styles: ["ranged"], damage: 0.4 },
};

const VASA: EnemyDef = {
    id: "vasa_nistirio",
    name: "Vasa Nistirio",
    npcId: 7566,
    idleSeq: 7416,
    walkSeq: 7411,
    attackSeq: VASA_THROW,
    deathSeq: 7415,
    hp: 4000,
    damage: 0,
    speed: 1.4,
    radius: 2,
    xp: 1200,
    sounds: { attack: 3317, hit: 3836, death: 3847 },
    knockbackResist: 1,
    spawnMessage: "Vasa Nistirio rises from the rocks!",
    boss: {
        attackInterval: 1.8,
        // His crystals are his trick, not a rage
        enrage: { at: 0, message: "Vasa Nistirio is enraged!" },
        retreat: {
            every: 5,
            // And at two thirds and a third, held there till he's been: a quick kill skipped them
            shares: [0.66, 0.33],
            at: VASA_SPOTS,
            walk: "Stomp",
            seconds: VASA_SIPHON_SECONDS,
            seq: VASA_SIPHON,
            heal: 0.006,
            attack: "Boulder",
            interval: 3,
            message: "Vasa Nistirio goes to siphon a crystal! Break it before he drains it!",
            summon: {
                enemyId: VASA_CRYSTAL.id,
                at: VASA_CRYSTALS,
                tether: "Siphon beam",
                // Challenge Mode: two at once on his third
                hardEvery: 3,
            },
            then: "Teleport",
        },
        attacks: VASA_ATTACKS,
    },
};

// ---- The Skeletal mystics ----

// Raid copies of Kourend's mystic (7604 to 7606, the raid's three). Their cast and punch (the
// longer reach), and their fall
const MYSTIC_CAST = 5485;
const MYSTIC_PUNCH = 5487;
const MYSTIC_DEATH = 5491;
// OSRS's damaging Vulnerability: its cast, its bolt and where it lands
const MYSTIC_BOLT_CAST = 167;
const MYSTIC_BOLT = 168;
const MYSTIC_BOLT_HIT = 169;

const mysticRoom = COX_PLACES.rooms.find((room) => room.id === "mystics")!;
// Among the pads round the room's middle: Challenge Mode's fourth on the last
const MYSTIC_SPOTS = [
    mysticRoom.at(3281, 5266),
    mysticRoom.at(3287, 5266),
    mysticRoom.at(3280, 5271),
    mysticRoom.at(3282, 5260),
];

const MYSTIC_ATTACKS: BossAttackDef[] = [
    {
        name: "Mystic bolt",
        kind: "projectile",
        seq: MYSTIC_CAST,
        castSpotAnim: MYSTIC_BOLT_CAST,
        spotAnim: MYSTIC_BOLT,
        impactSpotAnim: MYSTIC_BOLT_HIT,
        damage: 3,
        windup: 0.8,
        cooldown: 0,
        range: 14,
        minRange: 2.5,
        weight: 4,
        speed: 9,
    },
    {
        // Up close they punch instead, as OSRS's do against a prayer
        name: "Mystic punch",
        kind: "swing",
        seq: MYSTIC_PUNCH,
        damage: 7,
        windup: 0.7,
        cooldown: 0,
        range: 2.5,
        radius: 2.3,
        weight: 4,
    },
    {
        // Borrowed from Ocellus: between casts one flickers into the dark, out of reach, and comes
        // back somewhere else near you. One at a time, so there's always one to hit
        name: "Fade",
        kind: "teleport",
        fades: true,
        damage: 0,
        windup: 1.4,
        cooldown: 5,
        range: 30,
        radius: 6,
        weight: 2,
        spaced: { group: "mystic fade", seconds: 1.6, shared: true },
    },
    {
        // Custom: their curse (BossDef.yellows), a slow bolt that follows you and hurts unless
        // you're in the glow that comes with it. Only through it
        name: "Curse",
        kind: "projectile",
        ordeal: true,
        castSpotAnim: MYSTIC_BOLT_CAST,
        spotAnim: MYSTIC_BOLT,
        impactSpotAnim: MYSTIC_BOLT_HIT,
        damage: 10,
        windup: 1.2,
        cooldown: 0,
        range: 40,
        weight: 1,
        speed: 3,
        homing: 0.08,
        ground: {
            spots: [{ shape: "scatter", count: 1, spread: 6, awayFrom: 3 }],
            radius: 1.6,
            safe: true,
            lingers: { seconds: 6, interval: 60, damage: 0 },
            // Verzik's glowing pool: what reads as "stand here" on any floor
            spotAnim: 1581,
        },
    },
];

function mystic(id: string, npcId: number, rest: Partial<EnemyDef> = {}): EnemyDef {
    return {
        id,
        name: "Skeletal Mystic",
        tags: ["undead"],
        npcId,
        idleSeq: 5483,
        walkSeq: 5479,
        attackSeq: MYSTIC_CAST,
        deathSeq: MYSTIC_DEATH,
        hp: 3000,
        damage: 0,
        speed: 1.8,
        radius: 0.8,
        xp: 500,
        // A skeleton's
        sounds: { attack: 776, hit: 779, death: 777 },
        knockbackResist: 1,
        healthBar: true,
        ...rest,
        boss: {
            // Three or four at once: each slower than one on its own
            attackInterval: 2.8,
            enrage: { at: 0, message: "" },
            // Custom (OSRS's have none): at half each fades out of reach and curses you a while.
            // Held there, so a quick kill still meets it (their room took the bot 40 seconds)
            yellows: {
                at: [0.5],
                held: true,
                seconds: 8,
                attacks: ["Curse"],
                interval: 2,
                message: "A mystic fades and curses you! Get into the glow as each curse lands!",
                endMessage: "The mystic comes back out of the dark!",
            },
            attacks: MYSTIC_ATTACKS,
        },
    };
}

const COX_MYSTIC = mystic("cox_skeletal_mystic", 7604, {
    spawnMessage: "Skeletal mystics rise among the crystals!",
});
const COX_MYSTIC_2 = mystic("cox_skeletal_mystic_2", 7605);
const COX_MYSTIC_3 = mystic("cox_skeletal_mystic_3", 7606);

// ---- The Guardians ----

// The two stone guardians (7569, 7570: their dormant pair, 7571 and 7572, never fight). Their
// swing, the slam that brings the roof down, their charge, and their crumble (picked by their
// reach and height: the cache doesn't name them)
const GUARDIAN_SLASH = 7527;
const GUARDIAN_SLAM = 7516;
const GUARDIAN_CHARGE = 7528;
const GUARDIAN_DEATH = 7533;
// A rock landing (Vasa's)
const GUARDIAN_ROCK_LANDS = 1358;

const guardianRoom = COX_PLACES.rooms.find((room) => room.id === "guardians")!;
// Either side of the cave's middle, where the way from the passage comes down into it
const GUARDIAN_SPOTS = [guardianRoom.at(3279, 5268), guardianRoom.at(3283, 5273)];

// Never spawned: what falls, and the rock it leaves (the room's boulder, loc 29740's model)
const GUARDIAN_BOULDER: EnemyDef = {
    id: "cox_guardian_boulder",
    name: "Boulder",
    npcId: 4502,
    idleSeq: -1,
    walkSeq: -1,
    attackSeq: -1,
    deathSeq: -1,
    hp: 1,
    damage: 0,
    speed: 0,
    radius: 1,
    xp: 0,
    sounds: { attack: -1, hit: -1, death: -1 },
};

// Custom: what a guardian crumbles into at half (BossDef.yellows' opener, Reform), rolling back to
// it to put it together again (BossAttackDef.summon walkTo), each that gets there healing it
const GUARDIAN_RUBBLE: EnemyDef = {
    id: "cox_guardian_rubble",
    name: "Rubble",
    // The fallen rock's own look, smaller: loc 29740 drawn dark, near unseen on the cave's floor
    npcId: 4502,
    scale: 0.6,
    idleSeq: -1,
    walkSeq: -1,
    attackSeq: -1,
    deathSeq: -1,
    hp: 40,
    damage: 0,
    speed: 1.1,
    radius: 0.6,
    xp: 10,
    sounds: { attack: -1, hit: 3836, death: 3847 },
    knockbackResist: 1,
    healthBar: true,
};

const GUARDIAN_ATTACKS: BossAttackDef[] = [
    {
        name: "Reform",
        kind: "summon",
        ordeal: true,
        seq: GUARDIAN_SLAM,
        damage: 4,
        windup: 1,
        cooldown: 0,
        range: 40,
        weight: 1,
        summon: {
            enemyId: GUARDIAN_RUBBLE.id,
            count: 4,
            // Out from it into its cramped cave, as far as there's floor
            walkTo: { distance: 7, perAbsorbed: 3, heals: 0.04 },
        },
    },
    {
        name: "Slash",
        kind: "swing",
        seq: GUARDIAN_SLASH,
        damage: 6,
        windup: 1.1,
        cooldown: 0,
        range: 3,
        radius: 2.6,
        weight: 4,
        opens: 1,
    },
    {
        // A 3 by 3 of the roof on where you stood, under its shadow, leaving its rock: what to
        // stand behind from a charge. The two take turns.
        name: "Rockfall",
        kind: "blast",
        seq: GUARDIAN_SLAM,
        damage: 6,
        windup: 1.8,
        cooldown: 2,
        range: 30,
        radius: 1.5,
        weight: 3,
        shadow: {},
        falls: { look: GUARDIAN_BOULDER.id, height: 10, scale: 1 },
        impactSpotAnim: GUARDIAN_ROCK_LANDS,
        leavesCover: { seconds: 10, radius: 0.8, looks: [GUARDIAN_BOULDER.id] },
        spaced: { group: "guardian rockfall", seconds: 2, shared: true },
    },
    {
        // Borrowed from Justiciar Zachariah: a charge down a strip at you that a fallen rock in
        // its way stops dead, stunned and open (line.rocks)
        name: "Charge",
        kind: "swing",
        seq: GUARDIAN_CHARGE,
        damage: 7,
        windup: 1.4,
        cooldown: 8,
        range: 9,
        weight: 2,
        line: { width: 2.2, length: 9, dash: 8, rocks: true },
        opens: 2,
        message:
            "A guardian charges! Put a fallen rock between you and it: the rock stops it dead, and breaks.",
    },
];

function guardian(id: string, npcId: number, rest: Partial<EnemyDef> = {}): EnemyDef {
    return {
        id,
        name: "Guardian",
        npcId,
        idleSeq: 7526,
        walkSeq: 7526,
        attackSeq: GUARDIAN_SLASH,
        deathSeq: GUARDIAN_DEATH,
        hp: 3000,
        damage: 0,
        speed: 0,
        radius: 1,
        xp: 500,
        sounds: { attack: 3317, hit: 3836, death: 3847 },
        knockbackResist: 1,
        stationary: true,
        healthBar: true,
        // OSRS's pickaxes, as a reach rule: from further off, a hit only chips the stone
        upClose: { reach: 3, share: 0.3 },
        ...rest,
        boss: {
            // Two at once, each slow
            attackInterval: 3,
            enrage: { at: 0, message: "" },
            guard: { damage: 2, stun: 3, stunGrace: 6 },
            // Custom: at half it crumbles, out of reach, and its rubble rolls back to it with the
            // roof still coming down. Held there (their room took the bot about a minute)
            yellows: {
                at: [0.5],
                held: true,
                seconds: 10,
                opener: "Reform",
                attacks: ["Rockfall"],
                interval: 2.5,
                message: "A guardian crumbles! Smash its rubble before it rolls back together!",
                endMessage: "The guardian pulls itself back together!",
            },
            attacks: GUARDIAN_ATTACKS,
        },
    };
}

const COX_GUARDIAN = guardian("cox_guardian", 7569, {
    spawnMessage: "The guardians stir! Only blows up close crack their stone.",
});
const COX_GUARDIAN_2 = guardian("cox_guardian_2", 7570);

// ---- The Muttadiles ----

// Their bite and spit, eating at the tree, the big one's stomp, her rise from the pool and their
// fall (picked by their reach and height: the cache doesn't name them)
const MUTTADILE_BITE = 7420;
const MUTTADILE_SPIT = 7421;
const MUTTADILE_EAT = 7422;
const MUTTADILE_STOMP = 7424;
const MUTTADILE_RISE = 7423;
const MUTTADILE_DEATH = 7426;
// Water blast's bolt and splash, the big one's from under the water
const WATER_BOLT = 136;
const WATER_SPLASH = 137;

const muttadileRoom = COX_PLACES.rooms.find((room) => room.id === "muttadiles")!;
// The small one down the band of floor along the pool's south shore; the big one under the pool
// north of it; the meat tree up the west corridor, a run from the fight
const MUTTADILE_AT = muttadileRoom.at(3272, 5290);
const MUTTADILE_POOL = muttadileRoom.at(3279, 5298);
const MEAT_TREE_AT = muttadileRoom.at(3269, 5299);

// What they eat from: kill it and neither heals. The NPC's model is an invisible box: the cache's
// own tree (loc 30013) stands in. Challenge Mode: it grows back once.
const MEAT_TREE: EnemyDef = {
    id: "cox_meat_tree",
    name: "Meat tree",
    npcId: 7564,
    locLook: { locId: 30013, scale: 1 },
    idleSeq: -1,
    walkSeq: -1,
    attackSeq: -1,
    deathSeq: -1,
    // As Vasa's crystals: at 300 it was down before either ate
    hp: 600,
    damage: 0,
    speed: 0,
    radius: 1,
    xp: 60,
    sounds: { attack: -1, hit: 3836, death: 3847 },
    knockbackResist: 1,
    stationary: true,
    healthBar: true,
    regrows: 20,
};

// Below half, to the tree to eat (three times at most), a fifth back each time
function eats(walk: string, attack: string): NonNullable<BossDef["retreat"]> {
    return {
        every: 0,
        below: { share: 0.5, times: 3 },
        // Held at half till she's been, while the tree stands: a quick kill skipped it
        shares: [0.5],
        to: MEAT_TREE.id,
        at: [],
        walk,
        seconds: 4,
        seq: MUTTADILE_EAT,
        heal: 0.05,
        attack,
        interval: 2,
        message: "The Muttadile runs to the meat tree to eat! Cut it down!",
    };
}

const MUTTADILE: EnemyDef = {
    id: "cox_muttadile",
    name: "Muttadile",
    npcId: 7562,
    idleSeq: 7417,
    walkSeq: 7419,
    attackSeq: MUTTADILE_BITE,
    deathSeq: MUTTADILE_DEATH,
    hp: 3000,
    damage: 0,
    speed: 1.8,
    radius: 1.2,
    xp: 600,
    sounds: { attack: 3317, hit: 3836, death: 3847 },
    knockbackResist: 1,
    healthBar: true,
    spawnMessage: "A Muttadile snaps at you from the shore!",
    boss: {
        attackInterval: 2,
        enrage: { at: 0, message: "" },
        // The meat tree, as she wakes
        summonsAt: [{ hp: 1, enemyId: MEAT_TREE.id, count: 1, at: MEAT_TREE_AT }],
        retreat: eats("Scramble", "Snap"),
        attacks: [
            {
                name: "Snap",
                kind: "swing",
                seq: MUTTADILE_BITE,
                damage: 9,
                windup: 0.9,
                cooldown: 0,
                range: 2.6,
                radius: 2.3,
                weight: 4,
            },
            {
                // From further off she spits instead, as OSRS's does
                name: "Spit",
                kind: "projectile",
                seq: MUTTADILE_SPIT,
                spotAnim: 1291,
                damage: 5,
                windup: 0.8,
                cooldown: 0,
                range: 14,
                minRange: 3,
                weight: 3,
                speed: 8,
            },
            {
                // To the tree, over whoever's in her way (BossDef.retreat)
                name: "Scramble",
                kind: "surge",
                damage: 3,
                windup: 0,
                cooldown: 0,
                range: -1,
                weight: 0,
                speed: 6,
                radius: 1.2,
            },
        ],
    },
};

// Borrowed from Zebak: the big one fights from the pool while her baby's up, waves rolling out
// of it with a way through and bolts of water, out of reach under it, and rises once it's dead
const MUTTADILE_SUBMERGED: EnemyDef = {
    id: "cox_muttadile_submerged",
    name: "Muttadile",
    // The big one sunk, all but her back
    npcId: 7561,
    idleSeq: 7425,
    walkSeq: 7425,
    attackSeq: 7425,
    deathSeq: -1,
    hp: 3000,
    damage: 0,
    speed: 0,
    radius: 1.4,
    xp: 0,
    sounds: { attack: 3317, hit: -1, death: -1 },
    knockbackResist: 1,
    stationary: true,
    unhittable: true,
    boss: {
        attackInterval: 3.2,
        enrage: {
            at: 0,
            message: "",
            partner: {
                ids: [MUTTADILE.id],
                into: "cox_muttadile_big",
                seq: MUTTADILE_RISE,
                message: "The big Muttadile rises from the pool!",
            },
        },
        attacks: [
            {
                name: "Tidal wave",
                kind: "pattern",
                damage: 5,
                windup: 1,
                cooldown: 0,
                range: 40,
                weight: 3,
                pattern: {
                    shape: "wall",
                    count: 9,
                    spacing: 1.6,
                    gap: 1,
                    volleys: 1,
                    interval: 1,
                    speed: 3,
                    range: 18,
                    radius: 0.6,
                    from: 2,
                    look: "zebak_wave",
                    knockback: 1,
                    bright: 0.5,
                },
            },
            {
                name: "Water bolt",
                kind: "projectile",
                spotAnim: WATER_BOLT,
                impactSpotAnim: WATER_SPLASH,
                damage: 4,
                windup: 0.8,
                cooldown: 0,
                range: 40,
                weight: 2,
                speed: 7,
            },
        ],
    },
};

// Her clutch (BossDef.exhumes): eggs (the cache's Big egg) laid along the shore, crushed by a
// step on one, each left to hatch healing her
const MUTTADILE_EGG = 698;

const MUTTADILE_BIG: EnemyDef = {
    id: "cox_muttadile_big",
    name: "Muttadile",
    npcId: 7563,
    idleSeq: 7417,
    walkSeq: 7419,
    attackSeq: MUTTADILE_BITE,
    deathSeq: MUTTADILE_DEATH,
    hp: 3000,
    damage: 0,
    speed: 1.6,
    // Size 5, but the floor along the pool's three tiles across
    radius: 1.4,
    xp: 1200,
    sounds: { attack: 3317, hit: 3836, death: 3847 },
    knockbackResist: 1,
    healthBar: true,
    boss: {
        attackInterval: 1.9,
        enrage: { at: 0, message: "" },
        retreat: eats("Barge", "Chomp"),
        // Custom (OSRS's has none): twice she backs into the shallows to guard a clutch, out of
        // reach till its eggs are crushed or hatched, the pool's waves rolling meanwhile. A
        // quick kill took her room in under a minute (playtest: fights should be minutes)
        exhumes: {
            at: [0.6, 0.3],
            held: true,
            count: 5,
            seconds: 20,
            leftHeal: 0.03,
            attacks: ["Clutch", "Clutch", "Tidal wave"],
            interval: 1.6,
            message: "The Muttadile guards her clutch! Stand on her eggs to crush them!",
            endMessage: "The Muttadile comes back out of the shallows!",
        },
        attacks: [
            {
                name: "Clutch",
                kind: "ground",
                ordeal: true,
                damage: 0,
                windup: 0.6,
                cooldown: 0,
                range: 40,
                weight: 1,
                ground: {
                    spots: [{ shape: "scatter", count: 2, spread: 6, awayFrom: 2 }],
                    radius: 0.9,
                    locId: MUTTADILE_EGG,
                    lingers: { seconds: 7, interval: 60, damage: 0 },
                    smother: { seconds: 0.4, heal: 0.015 },
                },
            },
            {
                // From the pool behind her, as her sunk self's
                name: "Tidal wave",
                kind: "pattern",
                ordeal: true,
                damage: 5,
                windup: 1,
                cooldown: 0,
                range: 40,
                weight: 1,
                pattern: {
                    shape: "wall",
                    count: 9,
                    spacing: 1.6,
                    gap: 1,
                    volleys: 1,
                    interval: 1,
                    speed: 3,
                    range: 18,
                    radius: 0.6,
                    from: 2,
                    look: "zebak_wave",
                    knockback: 1,
                    bright: 0.5,
                },
            },
            {
                name: "Chomp",
                kind: "swing",
                seq: MUTTADILE_BITE,
                damage: 7,
                windup: 1,
                cooldown: 0,
                range: 3,
                radius: 2.6,
                weight: 4,
            },
            {
                // Up close, a stomp all round her
                name: "Shockwave",
                kind: "swing",
                seq: MUTTADILE_STOMP,
                damage: 8,
                windup: 1.3,
                cooldown: 4,
                range: 2.5,
                radius: 3.2,
                weight: 3,
                impact: { shake: 0.4 },
            },
            {
                // Three globs, spread about where you stand: one alone was a sidestep (the
                // playtest's "stands there and takes punishment")
                name: "Glob",
                kind: "blast",
                seq: MUTTADILE_SPIT,
                spotAnim: 1291,
                damage: 5,
                windup: 1.3,
                cooldown: 0,
                range: 14,
                minRange: 3.5,
                weight: 3,
                radius: 1.5,
                count: 3,
                spread: 3,
            },
            {
                // From afar she lunges down a strip at you, as Tekton charges
                name: "Lunge",
                kind: "swing",
                seq: MUTTADILE_BITE,
                damage: 7,
                windup: 1.2,
                cooldown: 5,
                range: 12,
                minRange: 4.5,
                weight: 3,
                line: { width: 2.6, length: 10, dash: 9, track: 0.5 },
                message: "The Muttadile lunges if you keep away! Step aside once she's locked on.",
            },
            {
                name: "Barge",
                kind: "surge",
                damage: 4,
                windup: 0,
                cooldown: 0,
                range: -1,
                weight: 0,
                speed: 5,
                radius: 1.4,
            },
        ],
    },
};

// ---- The Great Olm ----

// His head's attack, and his rise and his sink into the wall (skeleton 1661); his claws' idles
const OLM_ATTACK = 7339;
const OLM_RISE = 7335;
// Crystals falling (1340), acid (1354, as the Kourend's spit), the flame wall's flame (FLAME)
const CRYSTAL_FALL = 1340;
const ACID = 1354;
const OLM_BRIGHT = 0.6;
// What his shots are drawn as: his ranged crystal (as the falling crystals), his magic orb and his
// lightning. A pattern with no look flies unseen (BossFightView.bulletLook).
const OLM_SHARD = CRYSTAL_FALL;
const OLM_ORB = 1339;
const OLM_LIGHTNING = 1356;
// A crystal dropping into each shadow as it comes (a shadowed mark draws no spot animation of its
// own, so they landed unseen)
const OLM_CRYSTAL_FALLS = { spotAnim: CRYSTAL_FALL, height: 8, scale: 2.5 };

const OLM_ATTACKS: BossAttackDef[] = [
    // What he does in every phase: what he spits at whoever he's looking at
    {
        name: "Crystal shards",
        kind: "pattern",
        seq: OLM_ATTACK,
        spotAnim: OLM_SHARD,
        damage: 5,
        windup: 1,
        cooldown: 0,
        range: 60,
        weight: 4,
        pattern: {
            shape: "spread",
            count: 5,
            volleys: 2,
            interval: 0.5,
            speed: 8,
            range: 30,
            radius: 0.35,
            arc: 0.7,
            bright: OLM_BRIGHT,
        },
    },
    {
        name: "Magic orbs",
        kind: "pattern",
        seq: OLM_ATTACK,
        spotAnim: OLM_ORB,
        damage: 5,
        windup: 1.2,
        cooldown: 0,
        range: 60,
        weight: 3,
        pattern: {
            shape: "spread",
            count: 3,
            volleys: 3,
            interval: 0.7,
            speed: 4.5,
            range: 30,
            radius: 0.55,
            arc: 0.9,
            bright: OLM_BRIGHT,
        },
    },
    // Fire: a wall of flame round you with one way out, and a fireball
    {
        name: "Flame wall",
        kind: "pattern",
        power: "fire",
        seq: OLM_ATTACK,
        spotAnim: FLAME,
        damage: 7,
        windup: 1.4,
        cooldown: 6,
        range: 60,
        weight: 3,
        message: "Olm walls you in with fire! Get out through the gap!",
        pattern: {
            shape: "closing",
            count: 18,
            volleys: 1,
            // As the Theatre's closing rings: in and rested before another
            interval: 1.2 + 5 / 2.2 + RING_REST,
            speed: 2.2,
            range: 6,
            radius: 0.5,
            distance: 5,
            gap: 2,
            hold: 1.2,
            bright: OLM_BRIGHT,
        },
    },
    {
        // Challenge Mode: a second ring on the heels of the first, both quicker in (the first
        // playtest: "the movement is fun, could speed up fire rings in hard, or add a second")
        name: "Twin flame walls",
        kind: "pattern",
        power: "fire",
        hard: true,
        seq: OLM_ATTACK,
        spotAnim: FLAME,
        damage: 7,
        windup: 1.4,
        cooldown: 8,
        range: 60,
        weight: 3,
        pattern: {
            shape: "closing",
            count: 18,
            volleys: 2,
            // Quick to close after the playtest's "could speed up fire rings", and held only
            // briefly, so each is in before the next (BulletPatternDef.hold: one at a time)
            interval: 2.6,
            speed: 3.4,
            range: 6,
            radius: 0.5,
            distance: 5,
            gap: 2,
            hold: 0.6,
            bright: OLM_BRIGHT,
        },
    },
    {
        name: "Burn with me",
        kind: "projectile",
        power: "fire",
        seq: OLM_ATTACK,
        spotAnim: 1352,
        damage: 5,
        windup: 1,
        cooldown: 4,
        range: 60,
        weight: 2,
        speed: 7,
    },
    // Acid: pools sprayed about the floor, and a trail of it behind whoever's dripping
    {
        name: "Acid spray",
        kind: "ground",
        power: "acid",
        seq: OLM_ATTACK,
        damage: 4,
        windup: 1.2,
        cooldown: 5,
        range: 60,
        weight: 3,
        ground: {
            spots: [{ shape: "scatter", count: 7, spread: 9 }],
            radius: 0.9,
            spotAnim: ACID,
            // Plain enough to see on his green floor
            alpha: 0.35,
            lingers: { seconds: 8, interval: 0.6, damage: 0.5 },
        },
    },
    {
        name: "Acid drip",
        kind: "ground",
        power: "acid",
        seq: OLM_ATTACK,
        damage: 4,
        windup: 0.6,
        cooldown: 6,
        range: 60,
        weight: 2,
        message: "Acid drips where you've been! Keep moving!",
        ground: {
            spots: [{ shape: "trail", ago: [0.5, 1, 1.5, 2, 2.5] }],
            radius: 0.8,
            spotAnim: ACID,
            // Plain enough to see on his green floor
            alpha: 0.35,
            lingers: { seconds: 6, interval: 0.6, damage: 0.5 },
        },
    },
    // Crystal: crystals falling on you one after another, and bombs that burst wide
    {
        name: "Falling crystals",
        kind: "ground",
        power: "crystal",
        seq: OLM_ATTACK,
        damage: 4,
        windup: 1,
        cooldown: 6,
        range: 60,
        weight: 3,
        chain: { times: 4, windup: 0.7 },
        falls: OLM_CRYSTAL_FALLS,
        message: "Crystals fall on you! Keep moving!",
        ground: { spots: [{ shape: "player" }], radius: 1, spotAnim: CRYSTAL_FALL, shadow: true },
    },
    {
        name: "Crystal bombs",
        kind: "ground",
        power: "crystal",
        seq: OLM_ATTACK,
        falls: { spotAnim: 1357, height: 8, scale: 3 },
        damage: 8,
        windup: 2.4,
        cooldown: 7,
        range: 60,
        weight: 2,
        ground: {
            spots: [{ shape: "scatter", count: 3, spread: 7 }],
            radius: 3.2,
            spotAnim: 1357,
            shadow: true,
        },
    },
    // His specials, in their order (OlmDef.specials), never picked otherwise
    {
        name: "Crystal burst",
        kind: "ground",
        damage: 9,
        windup: 2,
        cooldown: 0,
        range: -1,
        weight: 0,
        message: "Crystals grow under your feet! Step off them!",
        ground: { spots: [{ shape: "player" }], radius: 1.3, spotAnim: CRYSTAL_FALL, alpha: 0.4 },
    },
    {
        name: "Lightning",
        kind: "pattern",
        spotAnim: OLM_LIGHTNING,
        damage: 5,
        windup: 1.2,
        cooldown: 0,
        range: -1,
        weight: 0,
        message: "Lightning crosses the chamber! Find the gaps!",
        pattern: {
            shape: "wall",
            count: 14,
            volleys: 3,
            interval: 1.1,
            speed: 4.5,
            range: 30,
            radius: 0.45,
            gap: 2,
            spacing: 1.2,
            bright: 0.9,
        },
    },
    {
        // Solo, OSRS's portals throw you about unless you're on the one he makes: here, a bolt
        // that follows you and does nothing to whoever's standing in the portal's circle
        name: "Teleport portals",
        kind: "projectile",
        spotAnim: 1320,
        damage: 10,
        windup: 1.6,
        cooldown: 0,
        range: -1,
        weight: 0,
        speed: 3.2,
        homing: 0.08,
        message: "Olm opens a portal! Stand in it before his bolt reaches you!",
        ground: {
            spots: [{ shape: "scatter", count: 1, spread: 6, awayFrom: 3 }],
            radius: 1.6,
            safe: true,
            // Up till his bolt's landed (without it, a safe mark's spent the tick it's laid: no
            // one could ever stand in it), and drawn as the mystics' curse's glow
            lingers: { seconds: 8, interval: 60, damage: 0 },
            spotAnim: 1581,
        },
    },
    // While he sinks and swaps sides: crystals shaken down all over the floor
    {
        name: "Crystal rain",
        kind: "ground",
        falls: OLM_CRYSTAL_FALLS,
        damage: 7,
        windup: 1.2,
        cooldown: 0,
        range: -1,
        weight: 0,
        ground: {
            spots: [{ shape: "player" }, { shape: "scatter", count: 6, spread: 10 }],
            radius: 1.5,
            spotAnim: CRYSTAL_FALL,
            // Under its shadow: a faint red ring is lost on his green floor
            shadow: true,
        },
    },
    // The head alone: crystals all the while, and his life siphon to stand on
    {
        name: "Crystals from the ceiling",
        kind: "ground",
        falls: OLM_CRYSTAL_FALLS,
        power: "head",
        damage: 7,
        windup: 1.2,
        cooldown: 2,
        range: 60,
        weight: 3,
        ground: {
            spots: [{ shape: "player" }, { shape: "scatter", count: 3, spread: 9 }],
            radius: 1.5,
            spotAnim: CRYSTAL_FALL,
            // Under its shadow: a faint red ring is lost on his green floor
            shadow: true,
        },
    },
    {
        name: "Life siphon",
        kind: "ground",
        power: "head",
        damage: 0,
        windup: 1,
        cooldown: 8,
        range: 60,
        weight: 3,
        message: "Olm siphons life! Stand on his pools or he heals!",
        ground: {
            spots: [{ shape: "scatter", count: 2, spread: 7 }],
            radius: 1.2,
            // The heal pool (RuneLite's OLM_HEAL); the teleport bolt's 1320 drew nothing there
            spotAnim: 1363,
            // Without lingers they landed once and went, hurting whoever stood on them, so there
            // was nothing to stand on and he never healed (playtest): Xarpus's exhumeds' shape
            lingers: { seconds: 6, interval: 60, damage: 0 },
            smother: { seconds: 1, heal: 0.02, healSpotAnim: 1550, smotheredSpotAnim: 1549 },
        },
    },
];

// His head and claws as the game draws them (GameView.drawOlm): the cache's locs in the wall, with
// him in them (animated) and without
export const OLM_WALL = {
    head: { up: 29881, empty: 29882 },
    left: { up: 29887, empty: 29888 },
    right: { up: 29884, empty: 29885 },
};

const OLM_HAND: Omit<EnemyDef, "id" | "name" | "npcId" | "idleSeq"> = {
    walkSeq: -1,
    attackSeq: -1,
    deathSeq: -1,
    // As it comes, not times the map's (Sim.riseOlm)
    hp: 12000,
    damage: 0,
    speed: 0,
    radius: 2,
    xp: 300,
    sounds: { attack: 3317, hit: 3836, death: 3847 },
    knockbackResist: 1,
    stationary: true,
    healthBar: true,
    unseen: true,
};

const OLM_CLAWS: EnemyDef[] = [
    // The one that clenches (OlmDef.clench)
    {
        ...OLM_HAND,
        id: "great_olm_left_claw",
        name: "Great Olm's left claw",
        npcId: 7555,
        idleSeq: 7351,
    },
    {
        ...OLM_HAND,
        id: "great_olm_right_claw",
        name: "Great Olm's right claw",
        npcId: 7553,
        idleSeq: 7355,
    },
];

const olmSides = COX_PLACES.olm.sides;

const GREAT_OLM: EnemyDef = {
    id: "great_olm",
    name: "Great Olm",
    npcId: 7554,
    idleSeq: 7336,
    walkSeq: 7336,
    attackSeq: OLM_ATTACK,
    deathSeq: 7383,
    hp: 8000,
    damage: 0,
    speed: 0,
    radius: 2.3,
    xp: 3000,
    sounds: { attack: 3317, hit: 3836, death: 3847 },
    knockbackResist: 1,
    stationary: true,
    unseen: true,
    spawnAt: [olmSides[0].head],
    spawnMessage: "The Great Olm rises!",
    boss: {
        attackInterval: 1.5,
        enrage: { message: "The Great Olm is enraged!" },
        olm: {
            left: "great_olm_left_claw",
            right: "great_olm_right_claw",
            sides: olmSides,
            frames: COX_PLACES.olm.frames,
            handPhases: 3,
            // Challenge Mode: a power each over three, then all three at once
            hardHandPhases: 4,
            powers: ["fire", "acid", "crystal"],
            sink: {
                seconds: 7,
                attack: "Crystal rain",
                every: 1.6,
                message: "The Great Olm sinks into the wall! Crystals shake loose from above!",
            },
            specials: ["Crystal burst", "Lightning", "Teleport portals"],
            specialEvery: 9,
            // Challenge Mode's come quicker (the playtest's: "could be faster, or numerous")
            hardSpecialEvery: 6,
            clench: {
                share: 0.06,
                window: 5,
                seconds: 10,
                message: "The Great Olm clenches his left claw to protect it!",
            },
            riseMessage: "The Great Olm rises with the power of {power}!",
            headMessage: "The Great Olm's head is exposed! Kill it!",
        },
        attacks: OLM_ATTACKS,
    },
};

// Armour takes off at most this share of a boss's hit, as in the Theatre (BossDef.armorCap): the
// first playtest's armour made the mystics' every hit a 1. The bosses' hits were set with armour
// taking nearly all of them, so with the cap each is this much of what its attack says (capped
// at full, the bot won no raid in 12 where it had won 3). The blows a player can step out of from
// beside a boss (its swings and leaps) were doubled after a later playtest instead: standing by
// one cost about 5 a hit, nothing to fear.
const ARMOR_CAP = 0.5;
const CAPPED_HITS = 0.6;

const CHAMBERS_OWN: EnemyDef[] = [
    SCAVENGER_BEAST,
    HALL_RANGER,
    HALL_MAGE,
    TEKTON,
    ...CRABS,
    ENERGY_FOCUS,
    COX_ICEFIEND,
    ICE_DEMON,
    VANGUARD_MELEE,
    VANGUARD_RANGED,
    VANGUARD_MAGIC,
    VANGUARD_SHELL,
    CORRUPTED_SCAVENGER,
    CORRUPTED_SCAVENGER_ASLEEP,
    PSYKK_BAT,
    ABYSSAL_PORTAL,
    VESPULA,
    VESPULA_GROUNDED,
    LUX_GRUB,
    VESPINE_SOLDIER,
    COX_DEATHLY_RANGER,
    COX_DEATHLY_MAGE,
    VASA,
    VASA_CRYSTAL,
    COX_SHAMAN,
    COX_SHAMAN_2,
    COX_SHAMAN_SPAWN,
    COX_MYSTIC,
    COX_MYSTIC_2,
    COX_MYSTIC_3,
    COX_GUARDIAN,
    COX_GUARDIAN_2,
    GUARDIAN_BOULDER,
    GUARDIAN_RUBBLE,
    MUTTADILE,
    MUTTADILE_SUBMERGED,
    MUTTADILE_BIG,
    MEAT_TREE,
    GREAT_OLM,
    ...OLM_CLAWS,
];

// Challenge Mode's resistances, as OSRS's bosses' defences go: another style's hit does
// CM_RESISTED of its damage, so one style alone crawls and a second's worth finding (the Guardians
// go by reach on both modes, Vespula and her portal by style). The Vanguards go by their spot
// (VANGUARD_SPOT_STYLES), one each: resisting two each, one style held back two of them and their
// balance healed them till the raid timed out.
const CM_RESISTS: Record<string, CombatStyle[]> = {
    tekton: ["magic"],
    ice_demon: ["melee", "ranged"],
    vasa_nistirio: ["melee"],
    cox_skeletal_mystic: ["ranged"],
    cox_skeletal_mystic_2: ["ranged"],
    cox_skeletal_mystic_3: ["ranged"],
    cox_muttadile_big: ["magic"],
    great_olm: ["melee"],
};

export const CHAMBERS_ENEMIES: EnemyDef[] = CHAMBERS_OWN.map((enemy) =>
    enemy.boss
        ? {
              ...enemy,
              hardProtects: CM_RESISTS[enemy.id] && {
                  styles: CM_RESISTS[enemy.id],
                  damage: CM_RESISTED,
              },
              boss: {
                  ...enemy.boss,
                  armorCap: ARMOR_CAP,
                  attacks: enemy.boss.attacks.map((a) => ({
                      ...a,
                      damage: a.damage * CAPPED_HITS,
                  })),
              },
          }
        : enemy,
);

// ---- Its rooms ----

// A floor's hall of scavengers: waves only, this long
const HALL_SECONDS = 240;

function room(id: CoxRoomId, name: string, at: number, rest: Partial<RaidRoomDef>): RaidRoomDef {
    const place = COX_PLACES.rooms.find((p) => p.id === id)!;
    return {
        name,
        start: place.arrive,
        arrive: place.arrive,
        bossAt: place.boss,
        chamber: place.chamber,
        at,
        waves: [],
        events: [],
        par: 60,
        ...rest,
    };
}

function hall(floor: number, at: number, rest: Partial<RaidRoomDef>): RaidRoomDef {
    const place = COX_PLACES.halls[floor];
    return {
        name: `Floor ${floor + 1}: the scavengers`,
        start: place.start,
        arrive: place.start,
        bossAt: place.start,
        chamber: place.chamber,
        at,
        waves: [],
        events: [],
        par: 60,
        ...rest,
    };
}

// Its bosses' hitpoints and hits are set from the bot's sims (section 11 of the design doc):
// each floor's hall leaves a hero about ten levels on from the last, so the later floors have
// more to them, and the Great Olm is the fight most raids end at. Floors 2 and 3 and the Olm went
// up half again after the first playtest: a geared player melted them in seconds. The Guardians
// and the Muttadiles a second time after the next (the big one "doesn't do anything at all").
const COX_ROOMS: RaidRoomDef[] = [
    hall(0, HALL_SECONDS, {
        waves: roomWaves(0, [
            [{ id: "scavenger_beast", weight: 3 }],
            [
                { id: "scavenger_beast", weight: 3 },
                { id: "lizardman", weight: 1 },
            ],
            [
                { id: "scavenger_beast", weight: 2 },
                { id: "lizardman", weight: 2 },
                { id: "deathly_ranger", weight: 1 },
            ],
        ]),
        // Its elites are big scavengers: the raid's first hall, as the Theatre's first has Nylocas
        events: roomEvents("scavenger_beast", "scavenger_beast", 24),
    }),
    // A minute was a fast player's half a minute: ToB's and the Tombs' fights are minutes long
    room("tekton", "Tekton", HALL_SECONDS, { boss: "tekton", bossHp: 24000, par: 90 }),
    room("crabs", "The Jewelled crabs", HALL_SECONDS, {
        // The crystals all lit, and nothing to kill after
        par: 75,
        puzzle: CRABS_PUZZLE,
        roll: { floor: 0, kind: "puzzle" },
    }),
    room("ice_demon", "The Ice demon", HALL_SECONDS, {
        boss: ICE_DEMON.id,
        bossHp: 12000,
        // The puzzle and the fight, with its two refreezes
        par: 150,
        puzzle: ICE_DEMON_PUZZLE,
        roll: { floor: 0, kind: "puzzle" },
    }),
    room("shamans", "The Lizardman shamans", HALL_SECONDS, {
        boss: COX_SHAMAN.id,
        // Each: at 7500 the first playtest's geared hero had all three down in seconds
        // Up from 12,000 with their frenzies: the room took the bot about a minute
        bossHp: 15000,
        bossAt: SHAMAN_SPOTS[0],
        others: [
            { boss: COX_SHAMAN_2.id, at: SHAMAN_SPOTS[1] },
            { boss: COX_SHAMAN.id, at: SHAMAN_SPOTS[2], hard: true },
        ],
        par: 120,
        roll: { floor: 0, kind: "combat" },
    }),
    // Each floor starts with its hall, paced about as far into the Theatre's halls as the raid has
    // got by then (the third a little easier and thinner: its lizardman brutes killed)
    hall(1, HALL_SECONDS * 2, {
        waves: roomWaves(2, [
            [
                { id: "scavenger_beast", weight: 3 },
                { id: "lizardman", weight: 2 },
            ],
            [
                { id: "lizardman", weight: 2 },
                { id: "cox_hall_mage", weight: 1 },
                { id: "scavenger_beast", weight: 2 },
            ],
            [
                { id: "lizardman_brute", weight: 1 },
                { id: "cox_hall_mage", weight: 1 },
                { id: "cox_hall_ranger", weight: 1 },
                { id: "lizardman", weight: 2 },
            ],
        ]),
        events: roomEvents("lizardman_brute", "scavenger_beast", 30),
    }),
    room("vanguards", "The Vanguards", HALL_SECONDS * 2, {
        boss: VANGUARD_MELEE.id,
        // Up from 13,500: their balance and burrows keep it busy, it was only short
        bossHp: 20000,
        bossAt: VANGUARD_SPOTS[0],
        others: [
            { boss: VANGUARD_RANGED.id, at: VANGUARD_SPOTS[1] },
            { boss: VANGUARD_MAGIC.id, at: VANGUARD_SPOTS[2] },
        ],
        par: 120,
        roll: { floor: 1, kind: "combat" },
    }),
    room("thieving", "Thieving", HALL_SECONDS * 2, {
        // The scavenger fed full, and nothing to kill after
        par: 75,
        puzzle: THIEVING_PUZZLE,
        roll: { floor: 1, kind: "puzzle" },
    }),
    room("vespula", "Vespula", HALL_SECONDS * 2, {
        boss: "abyssal_portal",
        // Up from 22,500 with its surges: the room took the bot about a minute
        bossHp: 30000,
        bossAt: PORTAL_AT,
        par: 120,
        roll: { floor: 1, kind: "combat" },
    }),
    room("tightrope", "The Tightrope", HALL_SECONDS * 2, {
        // Over and back with the keystone, and nothing to kill after
        par: 60,
        puzzle: TIGHTROPE_PUZZLE,
        roll: { floor: 1, kind: "puzzle" },
    }),
    hall(2, HALL_SECONDS * 3, {
        waves: roomWaves(
            3,
            [
                [
                    { id: "lizardman", weight: 2 },
                    { id: "cox_hall_ranger", weight: 1 },
                    { id: "cox_hall_mage", weight: 1 },
                ],
                [
                    { id: "lizardman_brute", weight: 1 },
                    { id: "cox_hall_ranger", weight: 2 },
                    { id: "cox_hall_mage", weight: 1 },
                ],
                [
                    { id: "lizardman_brute", weight: 1 },
                    { id: "skeletal_mystic", weight: 1 },
                    { id: "cox_hall_mage", weight: 2 },
                ],
            ],
            0.85,
        ),
        events: roomEvents("skeletal_mystic", "lizardman", 30),
    }),
    room("guardians", "The Guardians", HALL_SECONDS * 3, {
        boss: COX_GUARDIAN.id,
        // Up from 18,000 with their rubble: the room took the bot about a minute
        bossHp: 24000,
        bossAt: GUARDIAN_SPOTS[0],
        others: [{ boss: COX_GUARDIAN_2.id, at: GUARDIAN_SPOTS[1] }],
        par: 120,
        roll: { floor: 2, kind: "combat" },
    }),
    room("vasa", "Vasa Nistirio", HALL_SECONDS * 3, {
        boss: "vasa_nistirio",
        bossHp: 39000,
        par: 90,
        roll: { floor: 2, kind: "combat" },
    }),
    room("mystics", "The Skeletal mystics", HALL_SECONDS * 3, {
        boss: COX_MYSTIC.id,
        // Up from 16,500 with their curses: the room took the bot 40 seconds
        bossHp: 24000,
        bossAt: MYSTIC_SPOTS[0],
        others: [
            { boss: COX_MYSTIC_2.id, at: MYSTIC_SPOTS[1] },
            { boss: COX_MYSTIC_3.id, at: MYSTIC_SPOTS[2] },
            { boss: COX_MYSTIC.id, at: MYSTIC_SPOTS[3], hard: true },
        ],
        par: 120,
        roll: { floor: 2, kind: "combat" },
    }),
    room("muttadiles", "The Muttadiles", HALL_SECONDS * 3, {
        boss: MUTTADILE.id,
        // Up from 18,000 and 36,000 with her clutches: the room took the bot under a minute
        bossHp: 24000,
        bossAt: MUTTADILE_AT,
        // The big one under the pool, risen once the small one's dead
        others: [{ boss: MUTTADILE_SUBMERGED.id, at: MUTTADILE_POOL, hp: 48000 }],
        par: 150,
        roll: { floor: 2, kind: "combat" },
    }),
    {
        name: "The Great Olm",
        start: COX_PLACES.olm.arrive,
        arrive: COX_PLACES.olm.arrive,
        bossAt: olmSides[0].head,
        chamber: COX_PLACES.olm.chamber,
        at: HALL_SECONDS * 3,
        waves: [],
        events: [],
        boss: "great_olm",
        bossHp: 45000,
        par: 240,
    },
];

export const CHAMBERS_OF_XERIC_MAP: MapDef = {
    id: "chambers_of_xeric",
    name: "Chambers of Xeric",
    description:
        "**A raid three floors under Mount Quidamortem.** Each floor starts with a hall of " +
        "scavengers, then a few rooms: bosses like Tekton and Vasa Nistirio, or puzzles like the " +
        "Jewelled crabs and the Tightrope. The Great Olm is at the bottom.\n\n" +
        "**The rooms change every raid.** Each floor picks two of its boss rooms, and the first " +
        "two floors add a puzzle.\n\n" +
        "**Challenge Mode** opens after your first clear. It plays every room in a set order, " +
        "its bosses are tougher with extra attacks, and each shrugs off a style or two, so one " +
        "style alone won't get far. Its chest has rewards Normal doesn't.\n\n" +
        "**Raid points** come from fast, clean rooms. They buy supplies after each room, and the " +
        "more you earn, the better your chance of a purple at the end.",
    // Olmlet
    iconObjId: 20851,
    arena: getRecipeArena(CHAMBERS_OF_XERIC),
    spawn: COX_ROOMS[0].start,
    difficulty: { hp: 3.75, damage: 2.7 },
    // Challenge Mode: every room, in its fixed order, its bosses tougher and its crowds Normal's
    // (tougher, they ended half the wizard's raids in the first hall). Its hits went from 1.5 to
    // 1.25 when Normal's close blows doubled: on top of them, three shamans ended most raids at once.
    // Hitpoints went from 2 to 1.4 after a playtester's raid ran 49 minutes to the thirteenth of
    // its sixteen rooms: twice the Theatre's expert mode, on top of Challenge Mode's resistances
    hard: { hp: 1.4, damage: 1.25, bullets: 1.5, crowd: 1 },
    ...allOf(COX_ROOMS),
    // About twice the Theatre's rooms to a Normal clear, so about twice its points for a purple
    raid: {
        rooms: COX_ROOMS,
        minWaveSeconds: 0,
        rolls: { combat: 2, puzzle: 1 },
        purplePoints: 4500,
        // A playtester on the seventh room had most weapons at level 2 to 5 of 8: only the three
        // halls and the puzzles' crowds gave experience
        clearLevels: 3,
        // Challenge Mode's later halls two and a half minutes, not four: its every room is long
        // enough. The first keeps its four: shorter, the bot met Tekton at level 3 to 12 and died
        hardWaves: 0.625,
    },
    finalBossWarning: "The chambers fall silent...",
    victoryText: "The Chambers of Xeric are complete!",
    music: "Massacre",
    scaperune: true,
    brightness: 1.1,
};
