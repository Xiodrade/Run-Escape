// The house's kinds of room (docs/design/player-owned-house.md): each a square of ROOM_TILES
// (playerHouse.ts), its floor, and its hotspots, as OSRS's Construction has them. A hotspot's
// placeholder (`space`, the cache's "X space") shows in build mode while nothing's built there,
// and its tiers are the furniture it's built to, cheapest first. Spots are tiles from the room's
// south-west tile, never on a doorway's tiles (the middle two of each side) or beside one.

// A tier: its name and the cache's loc for it. top: a display's height (tiles), where what it
// shows stands (content/house.ts, getHouseDisplays)
export type HouseTier = { name: string; loc: number; top?: number };

export type HouseHotspot = {
    id: string;
    name: string;
    // The loc's tiles unturned
    size: [number, number];
    // Its loc type, if not a normal object (10): 4 or 5 hangs on the spot's wall (its rotation
    // the wall's side: 1 north, 2 east), only ever a north or east one, which a room always keeps
    // (playerHouse.ts, placeWalls), and never on a doorway's tiles. 5 stands out from the wall by
    // its offset: a flat piece (a portrait) at 4 is inside the stone
    type?: number;
    space: number;
    // What hangs on a wall even as a normal object (a mounted head) blocks nothing: false
    solid?: boolean;
    spots: { x: number; y: number; rotation: number }[];
    tiers: HouseTier[];
};

// Whether a hotspot hangs on a wall (HouseHotspot.type)
export function isOnWall(hotspot: HouseHotspot): boolean {
    return hotspot.type === 4 || hotspot.type === 5;
}

export type HouseRoomKind = {
    id: string;
    name: string;
    // Coins to add one, and a line about it for the picker
    price: number;
    description: string;
    // Map file floor ids: an underlay, and an overlay over it (0 or none for the underlay alone)
    floor: { underlay: number; overlay?: number };
    // Open air (the garden) has none
    walls: boolean;
    // The sides it has doors on, unturned: 0 north, 1 east, 2 south, 3 west (OSRS's, a room joins
    // another where both have one on the side they share)
    doors: number[];
    hotspots: HouseHotspot[];
    // Where found pets live in it (the menagerie), tiles from its south-west tile
    petSpots?: { x: number; y: number }[];
};

// Grass, planks and flagstones (map file ids)
const GRASS = 48;
const PLANKS = 52;
const FLAGSTONES = 174;

type Spot = { x: number; y: number; rotation: number };
const at = (x: number, y: number, rotation = 0): Spot => ({ x, y, rotation });

// A hotspot whose tiers are named locs, cheapest first
function hotspot(
    id: string,
    name: string,
    size: [number, number],
    space: number,
    spots: Spot[],
    tiers: [string, number, number?][],
): HouseHotspot {
    return {
        id,
        name,
        size,
        space,
        spots,
        tiers: tiers.map(([n, loc, top]) => ({ name: n, loc, ...(top !== undefined && { top }) })),
    };
}

// A hotspot hung on a wall, blocking nothing: out from it (5), but for what's deep enough to show
// from inside it (the kitchen's shelves)
function onWall(
    id: string,
    name: string,
    space: number,
    spots: Spot[],
    tiers: [string, number][],
): HouseHotspot {
    return { ...hotspot(id, name, [1, 1], space, spots, tiers), type: id === "shelves" ? 4 : 5 };
}

const CURTAINS: [string, number][] = [
    ["Torn curtains", 6774],
    ["Curtains", 6775],
    ["Opulent curtains", 6776],
    ["Raging echoes curtains", 56079],
];

// The lit fireplaces; the same in every room that has one
const FIREPLACE_TIERS: [string, number][] = [
    ["Clay fireplace", 6781],
    ["Limestone fireplace", 6783],
    ["Marble fireplace", 6785],
];

export const HOUSE_ROOM_KINDS: HouseRoomKind[] = [
    {
        id: "garden",
        name: "Garden",
        price: 0,
        description: "The way in.",
        floor: { underlay: GRASS },
        walls: false,
        doors: [0, 1, 2, 3],
        hotspots: [
            hotspot(
                "centrepiece",
                "Centrepiece",
                [2, 2],
                15361,
                [at(3, 3)],
                [
                    ["Exit portal", 4525],
                    ["Decorative rock", 4526],
                    ["Pond", 4527],
                    ["Imp statue", 4528],
                    ["Dungeon entrance", 4529],
                    ["Greenman statue", 57013],
                ],
            ),
            hotspot(
                "big_tree",
                "Big tree",
                [2, 2],
                15362,
                [at(0, 5)],
                [
                    ["Dead tree", 4531],
                    ["Nice tree", 4532],
                    ["Oak tree", 4533],
                    ["Willow tree", 4534],
                    ["Maple tree", 4535],
                    ["Yew tree", 4536],
                    ["Magic tree", 4537],
                ],
            ),
            hotspot(
                "tree",
                "Tree",
                [2, 2],
                15363,
                [at(6, 5)],
                [
                    ["Dead tree", 4531],
                    ["Nice tree", 4532],
                    ["Oak tree", 4533],
                    ["Willow tree", 4534],
                    ["Maple tree", 4535],
                    ["Yew tree", 4536],
                    ["Magic tree", 4537],
                ],
            ),
            hotspot(
                "big_plant_1",
                "Big plant",
                [2, 2],
                15364,
                [at(0, 0)],
                [
                    ["Fern", 5128],
                    ["Bush", 5129],
                    ["Tall plant", 5130],
                ],
            ),
            hotspot(
                "big_plant_2",
                "Big plant",
                [2, 2],
                15365,
                [at(6, 0)],
                [
                    ["Short plant", 5131],
                    ["Large leaf bush", 5132],
                    ["Huge plant", 5133],
                ],
            ),
            hotspot(
                "small_plant_1",
                "Small plant",
                [1, 1],
                15366,
                [at(2, 6)],
                [
                    ["Plant", 5134],
                    ["Small fern", 5135],
                    ["Fern", 5136],
                ],
            ),
            hotspot(
                "small_plant_2",
                "Small plant",
                [1, 1],
                15367,
                [at(5, 6)],
                [
                    ["Dock leaf", 5137],
                    ["Thistle", 5138],
                    ["Reeds", 5139],
                ],
            ),
        ],
    },
    {
        id: "parlour",
        name: "Parlour",
        price: 10_000,
        description: "Armchairs round a fireplace, and bookcases.",
        floor: { underlay: GRASS, overlay: PLANKS },
        walls: true,
        doors: [1, 2, 3],
        hotspots: [
            hotspot("fireplace", "Fireplace", [1, 2], 4523, [at(5, 7, 1)], FIREPLACE_TIERS),
            hotspot(
                "chairs",
                "Chairs",
                [1, 1],
                4515,
                [at(4, 5, 2), at(5, 5, 2), at(6, 5, 2)],
                [
                    ["Crude wooden chair", 6752],
                    ["Wooden chair", 6753],
                    ["Rocking chair", 6754],
                    ["Oak chair", 6755],
                    ["Oak armchair", 6756],
                    ["Teak armchair", 6757],
                    ["Mahogany armchair", 6758],
                ],
            ),
            hotspot(
                "bookcases",
                "Bookcases",
                [1, 1],
                4521,
                [at(0, 6), at(0, 1)],
                [
                    ["Wooden bookcase", 6768],
                    ["Oak bookcase", 6769],
                    ["Mahogany bookcase", 6770],
                ],
            ),
            onWall("curtains", "Curtains", 4524, [at(1, 7, 1), at(7, 1, 2), at(7, 6, 2)], CURTAINS),
        ],
    },
    {
        id: "kitchen",
        name: "Kitchen",
        price: 15_000,
        description: "A stove, a larder, a sink, a table and a barrel.",
        floor: { underlay: GRASS, overlay: FLAGSTONES },
        walls: true,
        doors: [2, 3],
        hotspots: [
            hotspot(
                "stove",
                "Stove",
                [1, 2],
                15398,
                [at(5, 7, 1)],
                [
                    ["Firepit", 13528],
                    ["Firepit with hook", 13529],
                    ["Firepit with pot", 13531],
                    ["Small oven", 13533],
                    ["Large oven", 13536],
                    ["Steel range", 13539],
                    ["Fancy range", 13542],
                ],
            ),
            hotspot(
                "larder",
                "Larder",
                [2, 2],
                15403,
                [at(0, 5)],
                [
                    ["Wooden larder", 13565],
                    ["Oak larder", 13566],
                    ["Teak larder", 13567],
                ],
            ),
            hotspot(
                "sink",
                "Sink",
                [1, 2],
                15404,
                [at(7, 0)],
                [
                    ["Pump and drain", 13559],
                    ["Pump and tub", 13561],
                    ["Sink", 13563],
                    ["Gold sink", 26458],
                ],
            ),
            hotspot(
                "kitchen_table",
                "Table",
                [2, 2],
                15405,
                [at(3, 3)],
                [
                    ["Kitchen table", 13577],
                    ["Oak kitchen table", 13578],
                    ["Teak kitchen table", 13579],
                ],
            ),
            onWall(
                "shelves",
                "Shelves",
                15399,
                [at(1, 7, 1), at(2, 7, 1)],
                [
                    ["Wooden shelves", 13545],
                    ["Wooden shelves 2", 13546],
                    ["Wooden shelves 3", 13547],
                    ["Oak shelves", 13548],
                    ["Oak shelves 2", 13549],
                    ["Teak shelves", 13550],
                    ["Teak shelves 2", 13551],
                ],
            ),
            hotspot(
                "barrel",
                "Barrel",
                [1, 1],
                15401,
                [at(0, 0)],
                [
                    ["Beer barrel", 13568],
                    ["Cider barrel", 13569],
                    ["Asgarnian ale", 13570],
                    ["Greenman's ale", 13571],
                    ["Dragon bitter", 13572],
                    ["Chef's delight", 13573],
                ],
            ),
        ],
    },
    {
        id: "dining_room",
        name: "Dining room",
        price: 25_000,
        description: "A long table with benches round it, a fireplace and a bell-pull.",
        floor: { underlay: GRASS, overlay: PLANKS },
        walls: true,
        doors: [1, 2, 3],
        hotspots: [
            hotspot(
                "table",
                "Table",
                [4, 2],
                15298,
                [at(2, 3)],
                [
                    ["Wood table", 13293],
                    ["Oak table", 13294],
                    ["Carved oak table", 13295],
                    ["Teak table", 13296],
                    ["Carved teak table", 13297],
                    ["Mahogany table", 13298],
                    ["Opulent table", 13299],
                ],
            ),
            hotspot(
                "seating",
                "Benches",
                [1, 1],
                15299,
                [at(3, 2), at(4, 2), at(3, 5, 2), at(4, 5, 2)],
                [
                    ["Wooden benches", 13300],
                    ["Oak benches", 13301],
                    ["Carved oak benches", 13302],
                    ["Teak benches", 13303],
                    ["Carved teak benches", 13304],
                    ["Mahogany benches", 13305],
                    ["Gilded benches", 13306],
                ],
            ),
            hotspot("fireplace", "Fireplace", [1, 2], 4523, [at(5, 7, 1)], FIREPLACE_TIERS),
            hotspot(
                "bell_pull",
                "Bell-pull",
                [1, 1],
                15304,
                [at(7, 6, 1)],
                [
                    ["Rope bell-pull", 13307],
                    ["Bell-pull", 13308],
                    ["Posh bell-pull", 13309],
                ],
            ),
            onWall("curtains", "Curtains", 4524, [at(1, 7, 1), at(7, 1, 2), at(7, 6, 2)], CURTAINS),
            onWall(
                "decoration",
                "Decoration",
                15303,
                [at(2, 7, 1), at(7, 2, 2)],
                [
                    ["Greenman carving", 57012],
                    ["Oak wall decoration", 13798],
                    ["Teak wall decoration", 13814],
                    ["Gilded wall decoration", 13782],
                ],
            ),
        ],
    },
    {
        id: "menagerie",
        name: "Menagerie",
        price: 50_000,
        description: "Open air for your pets: every pet you've found lives in one.",
        floor: { underlay: GRASS },
        walls: false,
        doors: [0, 1, 2, 3],
        hotspots: [
            hotspot(
                "pet_house",
                "Pet house",
                [2, 2],
                26296,
                [at(0, 5)],
                [
                    ["Oak house", 26297],
                    ["Teak house", 26298],
                    ["Mahogany house", 26299],
                    ["Consecrated house", 26830],
                    ["Desecrated house", 26831],
                    ["Nature house", 26832],
                ],
            ),
            hotspot(
                "pet_feeder",
                "Pet feeder",
                [2, 2],
                26869,
                [at(5, 5)],
                [
                    ["Oak feeder", 26870],
                    ["Teak feeder", 26871],
                    ["Mahogany feeder", 26872],
                ],
            ),
            hotspot(
                "scratching_post",
                "Scratching post",
                [1, 1],
                26857,
                [at(6, 1)],
                [
                    ["Oak scratching post", 26858],
                    ["Teak scratching post", 26859],
                    ["Mahogany scratching post", 26860],
                ],
            ),
            hotspot("pet_list", "Pet list", [1, 1], 26867, [at(1, 1)], [["Pet list", 26868]]),
        ],
        petSpots: [
            { x: 2, y: 1 },
            { x: 5, y: 1 },
            { x: 3, y: 2 },
            { x: 4, y: 2 },
            { x: 2, y: 3 },
            { x: 5, y: 3 },
            { x: 2, y: 4 },
            { x: 5, y: 4 },
            { x: 3, y: 5 },
            { x: 4, y: 5 },
            { x: 2, y: 6 },
            { x: 7, y: 2 },
        ],
    },
    {
        id: "costume_room",
        name: "Costume room",
        price: 75_000,
        description: "Wardrobes, cape racks, armour cases and chests to show off in.",
        floor: { underlay: GRASS, overlay: PLANKS },
        walls: true,
        doors: [2],
        hotspots: [
            hotspot(
                "magic_wardrobe",
                "Magic wardrobe",
                [1, 3],
                18811,
                [at(7, 5, 2)],
                [
                    ["Oak wardrobe", 18784],
                    ["Carved oak wardrobe", 18786],
                    ["Teak wardrobe", 18788],
                    ["Carved teak wardrobe", 18790],
                    ["Mahogany wardrobe", 18792],
                    ["Gilded wardrobe", 18794],
                    ["Marble wardrobe", 18796],
                ],
            ),
            hotspot(
                "cape_rack",
                "Cape rack",
                [1, 1],
                18810,
                [at(2, 7)],
                [
                    ["Oak cape rack", 18766],
                    ["Teak cape rack", 18767],
                    ["Mahogany cape rack", 18768],
                    ["Gilded cape rack", 18769],
                    ["Marble cape rack", 18770],
                    ["Magic cape rack", 18771],
                ],
            ),
            hotspot(
                "armour_case",
                "Armour case",
                [1, 1],
                18815,
                [at(0, 6)],
                [
                    ["Oak armour case", 18778],
                    ["Teak armour case", 18780],
                    ["Mahogany armour case", 18782],
                ],
            ),
            hotspot(
                "treasure_chest",
                "Treasure chest",
                [2, 1],
                18813,
                [at(0, 0)],
                [
                    ["Oak treasure chest", 18804],
                    ["Teak treasure chest", 18806],
                    ["Mahogany treasure chest", 18808],
                ],
            ),
            hotspot(
                "fancy_dress_box",
                "Fancy dress box",
                [2, 2],
                18814,
                [at(5, 0)],
                [
                    ["Oak costume box", 18772],
                    ["Teak costume box", 18774],
                    ["Mahogany costume box", 18776],
                ],
            ),
            hotspot(
                "toy_box",
                "Toy box",
                [2, 1],
                18812,
                [at(5, 7)],
                [
                    ["Oak toy box", 18798],
                    ["Teak toy box", 18800],
                    ["Mahogany toy box", 18802],
                ],
            ),
        ],
    },
    {
        id: "trophy_hall",
        name: "Trophy hall",
        price: 100_000,
        description: "Your finds on pedestals, mounted heads and fish, armour and a rune case.",
        floor: { underlay: GRASS, overlay: FLAGSTONES },
        walls: true,
        doors: [0, 1, 2, 3],
        hotspots: [
            // Each shows one of the player's Collection log finds, the newest first. The trophy
            // hall's own: the cache's statue space, as OSRS has no display hotspot
            hotspot(
                "trophy_display",
                "Trophy pedestals",
                [1, 1],
                15275,
                [at(2, 2), at(5, 2), at(2, 4), at(5, 4)],
                [
                    ["Stone plinths", 9241, 0.55],
                    ["Dark stone pedestals", 19473, 1],
                    ["Sandstone pedestals", 11059, 1.25],
                ],
            ),
            hotspot(
                "head_trophy",
                "Mounted head",
                [1, 1],
                15382,
                [at(1, 7)],
                [
                    ["Crawling hand", 56113],
                    ["Cockatrice head", 56116],
                    ["Basilisk head", 56119],
                    ["Kurask head", 56122],
                    ["Abyssal demon head", 56124],
                    ["King Black Dragon heads", 56126],
                    ["Kalphite Queen head", 56127],
                    ["Vorkath's head", 56128],
                    ["Alchemical Hydra heads", 56129],
                ],
            ),
            onWall(
                "portrait",
                "Portrait",
                15392,
                [at(0, 7, 1)],
                [
                    ["King Arthur portrait", 13510],
                    ["Elena portrait", 13511],
                    ["Giant Dwarf painting", 13512],
                    ["Miscellanians portrait", 13513],
                ],
            ),
            onWall(
                "sword",
                "Mounted sword",
                15395,
                [at(2, 7, 1)],
                [
                    ["Silverlight", 13519],
                    ["Excalibur", 13521],
                    ["Darklight", 13520],
                ],
            ),
            onWall(
                "guild_trophy",
                "Guild trophy",
                15394,
                [at(5, 7, 1)],
                [
                    ["Anti-dragon shield", 13522],
                    ["Amulet of glory", 13523],
                    ["Cape of Legends", 13524],
                    ["Mythical cape", 31986],
                ],
            ),
            onWall(
                "map",
                "Map",
                15396,
                [at(7, 7, 1)],
                [
                    ["Small map", 13525],
                    ["Medium map", 13526],
                    ["Large map", 13527],
                ],
            ),
            onWall(
                "landscape",
                "Landscape",
                15393,
                [at(7, 2, 2)],
                [
                    ["Lumbridge painting", 13517],
                    ["Desert painting", 13514],
                    ["Morytania painting", 13518],
                    ["Karamja painting", 13516],
                    ["Isafdar painting", 13515],
                ],
            ),
            hotspot(
                "fishing_trophy",
                "Mounted fish",
                [1, 1],
                15383,
                [at(6, 7)],
                [
                    ["Mounted bass", 56133],
                    ["Mounted swordfish", 56136],
                    ["Mounted harpoonfish", 56139],
                    ["Mounted shark", 56138],
                    ["Mounted swift marlin", 58674],
                ],
            ),
            hotspot(
                "armour_stand",
                "Armour",
                [1, 1],
                15384,
                [at(0, 6)],
                [
                    ["Mithril armour", 13491],
                    ["Adamant armour", 13492],
                    ["Rune armour", 13493],
                ],
            ),
            hotspot(
                "castle_wars_armour",
                "Castle Wars armour",
                [1, 1],
                15385,
                [at(7, 6, 3)],
                [
                    ["Red Castlewars armour", 13494],
                    ["White Castlewars armour", 13495],
                    ["Gold Castlewars armour", 13496],
                ],
            ),
            hotspot(
                "rune_case",
                "Rune case",
                [1, 1],
                15386,
                [at(7, 1, 3)],
                [
                    ["Rune case", 13507],
                    ["Fine rune case", 13508],
                    ["Grand rune case", 13509],
                ],
            ),
        ],
    },
];

// What hangs on a wall as a normal object (a mounted head, a bell-pull) blocks nothing, so it
// can't wall off a corner
const MOUNTED = new Set(["head_trophy", "fishing_trophy", "bell_pull"]);
for (const kind of HOUSE_ROOM_KINDS) {
    for (const hotspot of kind.hotspots) {
        if (MOUNTED.has(hotspot.id)) {
            hotspot.solid = false;
        }
    }
}
