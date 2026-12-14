import { getWalkableLoc } from "../../../rs/config/loctype/LocOverrides";
import { Ground } from "../Ground";
import { SealRegion, assertReachable, sealFrom } from "../collision";
import { MAP_SQUARE_SIZE, TILE_BLOCKED } from "../format";
import { BuildContext, MapPoint, MapRecipe } from "../recipe";

// The player-owned house (docs/design/player-owned-house.md): a hall of Varrock's stone walls on
// a plank floor, in a black void, with every tier of each piece of furniture stacked on its spot.
// The game hides all but the tier built (content/house.ts, GameClient's hidden locs). Each tier
// is placed as a copy that blocks nothing (houseLoc): the sim blocks a piece's spot once it's
// built (Sim.house), so a spot with nothing on it is open floor.

const MAP_X = 96;
const MAP_Y = 140;
const SQUARES = 3;
const MARGIN = 1;
const SIZE = SQUARES * MAP_SQUARE_SIZE;

// The hall's floor, in grid tiles: inside its walls
const HALL = { x0: 89, y0: 90, x1: 103, y1: 100 };
const FLOOR_HEIGHT = 40;
// Planks (map file overlay 52)
const PLANKS = 52;
// Varrock's stone wall (types 0 and 2)
const WALL = 23818;
const LOC_WALL = 0;
const LOC_WALL_CORNER = 2;
const LOC_NORMAL = 10;

// A piece's tier: its name and the cache's loc for it
export type HouseTier = { name: string; loc: number };

// The loc a tier is placed as: the cache's, blocking nothing
export function houseLoc(tier: HouseTier): number {
    return getWalkableLoc(tier.loc);
}

// A piece of furniture: its tiers, cheapest first, and where it stands in the hall (tiles from the
// hall's south-west floor tile, and the loc's rotation). A piece of several (benches) stands at
// each of its spots. size: the loc's tiles unturned
export type HouseFurniture = {
    id: string;
    name: string;
    size: [number, number];
    spots: { x: number; y: number; rotation: number }[];
    tiers: HouseTier[];
};

export const HOUSE_FURNITURE: HouseFurniture[] = [
    {
        id: "fireplace",
        name: "Fireplace",
        size: [1, 2],
        spots: [{ x: 7, y: 10, rotation: 1 }],
        tiers: [
            { name: "Clay fireplace", loc: 6781 },
            { name: "Limestone fireplace", loc: 6783 },
            { name: "Marble fireplace", loc: 6785 },
        ],
    },
    {
        id: "table",
        name: "Table",
        size: [4, 2],
        spots: [{ x: 5, y: 4, rotation: 0 }],
        tiers: [
            { name: "Wood table", loc: 13293 },
            { name: "Oak table", loc: 13294 },
            { name: "Teak table", loc: 13296 },
            { name: "Mahogany table", loc: 13298 },
            { name: "Opulent table", loc: 13299 },
        ],
    },
    {
        id: "benches",
        name: "Benches",
        size: [1, 1],
        spots: [
            { x: 6, y: 3, rotation: 0 },
            { x: 7, y: 3, rotation: 0 },
            { x: 6, y: 6, rotation: 2 },
            { x: 7, y: 6, rotation: 2 },
        ],
        tiers: [
            { name: "Wooden benches", loc: 13300 },
            { name: "Oak benches", loc: 13301 },
            { name: "Carved oak benches", loc: 13302 },
            { name: "Teak benches", loc: 13303 },
        ],
    },
    {
        id: "cape_rack",
        name: "Cape rack",
        size: [1, 1],
        spots: [{ x: 1, y: 10, rotation: 0 }],
        tiers: [
            { name: "Oak cape rack", loc: 18766 },
            { name: "Teak cape rack", loc: 18767 },
            { name: "Mahogany cape rack", loc: 18768 },
            { name: "Gilded cape rack", loc: 18769 },
            { name: "Marble cape rack", loc: 18770 },
            { name: "Magic cape rack", loc: 18771 },
        ],
    },
    {
        id: "wardrobe",
        name: "Wardrobe",
        size: [1, 1],
        spots: [{ x: 13, y: 10, rotation: 0 }],
        tiers: [
            { name: "Oak wardrobe", loc: 13157 },
            { name: "Teak wardrobe", loc: 13159 },
            { name: "Mahogany wardrobe", loc: 13160 },
            { name: "Gilded wardrobe", loc: 13161 },
        ],
    },
];

// Where the run starts: the hall's south middle, a row in, so the pet following behind isn't
// hidden by the south wall (the camera looks north, over it)
const START = { x: HALL.x0 + 7, y: HALL.y0 + 2 };

const REGION: SealRegion = { name: "hall", rect: HALL, from: START, maxSealed: 0 };
const POINTS: MapPoint[] = [{ name: "start", ...START, region: "hall" }];

function build(context: BuildContext): Ground {
    const ground = new Ground(SIZE, SIZE);
    const { overlays, flags } = ground.level0;
    for (let y = 0; y <= SIZE; y++) {
        for (let x = 0; x <= SIZE; x++) {
            ground.setHeight(x, y, FLOOR_HEIGHT);
        }
    }
    // The floor, and nothing outside it (the void draws the renderer's black)
    for (let y = 0; y < SIZE; y++) {
        for (let x = 0; x < SIZE; x++) {
            const inside = x >= HALL.x0 && x <= HALL.x1 && y >= HALL.y0 && y <= HALL.y1;
            if (inside) {
                overlays[ground.tile(x, y)] = PLANKS;
            } else {
                flags[ground.tile(x, y)] |= TILE_BLOCKED;
            }
        }
    }
    placeWalls(ground);
    for (const piece of HOUSE_FURNITURE) {
        for (const spot of piece.spots) {
            const turned = spot.rotation % 2 === 1;
            const [sizeX, sizeY] = turned ? [piece.size[1], piece.size[0]] : piece.size;
            for (const tier of piece.tiers) {
                ground.place(
                    {
                        id: houseLoc(tier),
                        type: LOC_NORMAL,
                        rotation: spot.rotation,
                        level: 0,
                        x: HALL.x0 + spot.x,
                        y: HALL.y0 + spot.y,
                    },
                    sizeX,
                    sizeY,
                );
            }
        }
    }
    const sealed = sealFrom(ground.grid, context.locs, [REGION], {
        outside: "block",
        label: "the house",
    });
    assertReachable(sealed, POINTS, "the house");
    return ground;
}

// Round the floor's edge tiles, on their outer sides: a corner piece at each corner
function placeWalls(ground: Ground): void {
    const wall = (type: number, rotation: number, x: number, y: number) =>
        ground.grid.locs.push({ id: WALL, type, rotation, level: 0, x, y });
    for (let x = HALL.x0 + 1; x < HALL.x1; x++) {
        wall(LOC_WALL, 1, x, HALL.y1);
        wall(LOC_WALL, 3, x, HALL.y0);
    }
    for (let y = HALL.y0 + 1; y < HALL.y1; y++) {
        wall(LOC_WALL, 0, HALL.x0, y);
        wall(LOC_WALL, 2, HALL.x1, y);
    }
    wall(LOC_WALL_CORNER, 0, HALL.x0, HALL.y1);
    wall(LOC_WALL_CORNER, 1, HALL.x1, HALL.y1);
    wall(LOC_WALL_CORNER, 2, HALL.x1, HALL.y0);
    wall(LOC_WALL_CORNER, 3, HALL.x0, HALL.y0);
}

export const PLAYER_HOUSE_RECIPE: MapRecipe = {
    id: "player_house",
    mapX: MAP_X,
    mapY: MAP_Y,
    squaresX: SQUARES,
    squaresY: SQUARES,
    margin: MARGIN,
    spawn: START,
    build: (context) => build(context).grid,
    regions: [REGION],
    points: POINTS,
};

// Where found pets live in the hall (content/house.ts), tiles from its south-west floor tile as
// the furniture's spots are: the open floor round the table, clear of the furniture and the start
const PET_SPOTS: { x: number; y: number }[] = [
    { x: 2, y: 1 },
    { x: 12, y: 1 },
    { x: 1, y: 3 },
    { x: 13, y: 3 },
    { x: 3, y: 5 },
    { x: 11, y: 5 },
    { x: 1, y: 7 },
    { x: 13, y: 7 },
    { x: 4, y: 9 },
    { x: 10, y: 9 },
    { x: 4, y: 1 },
    { x: 10, y: 1 },
    { x: 3, y: 3 },
    { x: 11, y: 3 },
    { x: 1, y: 5 },
    { x: 13, y: 5 },
    { x: 3, y: 7 },
    { x: 11, y: 7 },
    { x: 2, y: 9 },
    { x: 12, y: 9 },
    { x: 5, y: 8 },
    { x: 9, y: 8 },
];

// In world tiles: the arena, where the run starts, and each piece's spots
const WORLD_X = MAP_X * MAP_SQUARE_SIZE;
const WORLD_Y = MAP_Y * MAP_SQUARE_SIZE;
export const PLAYER_HOUSE = {
    arena: {
        baseX: (MAP_X + MARGIN) * MAP_SQUARE_SIZE,
        baseY: (MAP_Y + MARGIN) * MAP_SQUARE_SIZE,
        sizeX: (SQUARES - MARGIN * 2) * MAP_SQUARE_SIZE,
        sizeY: (SQUARES - MARGIN * 2) * MAP_SQUARE_SIZE,
    },
    spawn: { x: WORLD_X + START.x + 0.5, y: WORLD_Y + START.y + 0.5 },
    // A spot's south-west tile, in world tiles
    spot: (spot: { x: number; y: number }) => ({
        x: WORLD_X + HALL.x0 + spot.x,
        y: WORLD_Y + HALL.y0 + spot.y,
    }),
    // Each pet's spot's middle, in world tiles
    petSpots: PET_SPOTS.map((spot) => ({
        x: WORLD_X + HALL.x0 + spot.x + 0.5,
        y: WORLD_Y + HALL.y0 + spot.y + 0.5,
    })),
};
