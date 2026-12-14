import { getWalkableLoc } from "../../../rs/config/loctype/LocOverrides";
import { Ground } from "../Ground";
import { SealRegion, assertReachable, sealFrom } from "../collision";
import { MAP_SQUARE_SIZE, TILE_BLOCKED } from "../format";
import { BuildContext, MapPoint, MapRecipe } from "../recipe";
import { HOUSE_ROOM_KINDS, HouseRoomKind, HouseTier } from "./houseRooms";

// The player-owned house (docs/design/player-owned-house.md), built from the player's layout: a
// grid of rooms, each a square of ROOM_TILES, in a black void. The garden is the way in, and every
// other room joins its neighbours through a doorway in the middle of each side. Every tier of each
// piece of furniture, and its build mode placeholder, stands stacked on its spot as a copy that
// blocks nothing (houseLoc); the game hides all but what's built (content/house.ts) and the sim
// blocks what's built (Sim.house), so an empty spot is open floor.

export { HOUSE_ROOM_KINDS };
export type { HouseRoomKind, HouseTier };

const MAP_X = 96;
const MAP_Y = 140;
const SQUARES = 3;
const MARGIN = 1;
const SIZE = SQUARES * MAP_SQUARE_SIZE;

// Rooms a side, and tiles a room
export const HOUSE_GRID = 7;
export const ROOM_TILES = 8;
// The grid's south-west tile, in the recipe's tiles: the arena square, a little in
const GRID_X0 = MAP_SQUARE_SIZE + 4;
const GRID_Y0 = MAP_SQUARE_SIZE + 4;
// A doorway's tiles along a side
export const DOORWAY = [3, 4];

const FLOOR_HEIGHT = 40;
// Varrock's stone wall (types 0 and 2)
const WALL = 23818;
const LOC_WALL = 0;
const LOC_WALL_CORNER = 2;

// A room where it stands: its kind and its slot on the grid
export type HouseRoomPlace = { kind: string; x: number; y: number };

// The garden, the way in, always here; the house a new player has
export const GARDEN_SLOT = { x: 3, y: 0 };
export const START_LAYOUT: HouseRoomPlace[] = [
    { kind: "garden", ...GARDEN_SLOT },
    { kind: "parlour", x: 3, y: 1 },
];

// Every kind of room, for the map's checks and what the slim cache keeps: one of each, joined up
export const SHOWCASE_LAYOUT: HouseRoomPlace[] = [
    { kind: "garden", ...GARDEN_SLOT },
    ...HOUSE_ROOM_KINDS.filter((kind) => kind.id !== "garden").map((kind, i) => ({
        kind: kind.id,
        x: GARDEN_SLOT.x - 3 + (i % HOUSE_GRID),
        y: 1 + Math.floor(i / HOUSE_GRID),
    })),
];

export const HOUSE_ROOM_BY_ID = new Map(HOUSE_ROOM_KINDS.map((kind) => [kind.id, kind]));

// The loc a tier (or a placeholder) is placed as: the cache's, blocking nothing
export function houseLoc(loc: number): number {
    return getWalkableLoc(loc);
}

// Where the run starts: in the garden, a tile up from its south edge
const START = {
    x: GRID_X0 + GARDEN_SLOT.x * ROOM_TILES + 3,
    y: GRID_Y0 + GARDEN_SLOT.y * ROOM_TILES + 1,
};

const GRID_RECT = {
    x0: GRID_X0,
    y0: GRID_Y0,
    x1: GRID_X0 + HOUSE_GRID * ROOM_TILES - 1,
    y1: GRID_Y0 + HOUSE_GRID * ROOM_TILES - 1,
};
const REGION: SealRegion = { name: "house", rect: GRID_RECT, from: START, maxSealed: 0 };
const POINTS: MapPoint[] = [{ name: "start", ...START, region: "house" }];

// A spot's tiles when turned: its size across and up
export function turnedSize(size: readonly [number, number], rotation: number): [number, number] {
    return rotation % 2 === 1 ? [size[1], size[0]] : [size[0], size[1]];
}

function build(layout: readonly HouseRoomPlace[], context: BuildContext): Ground {
    const ground = new Ground(SIZE, SIZE);
    const { overlays, underlays, flags } = ground.level0;
    for (let y = 0; y <= SIZE; y++) {
        for (let x = 0; x <= SIZE; x++) {
            ground.setHeight(x, y, FLOOR_HEIGHT);
        }
    }
    // Nothing outside the rooms (the void draws the renderer's black)
    flags.fill(TILE_BLOCKED);
    for (const room of layout) {
        const kind = HOUSE_ROOM_BY_ID.get(room.kind)!;
        const x0 = GRID_X0 + room.x * ROOM_TILES;
        const y0 = GRID_Y0 + room.y * ROOM_TILES;
        for (let y = y0; y < y0 + ROOM_TILES; y++) {
            for (let x = x0; x < x0 + ROOM_TILES; x++) {
                const tile = ground.tile(x, y);
                flags[tile] &= ~TILE_BLOCKED;
                underlays[tile] = kind.floor.underlay;
                overlays[tile] = kind.floor.overlay ?? 0;
            }
        }
        for (const hotspot of kind.hotspots) {
            for (const spot of hotspot.spots) {
                const [sizeX, sizeY] = turnedSize(hotspot.size, spot.rotation);
                for (const loc of [hotspot.space, ...hotspot.tiers.map((tier) => tier.loc)]) {
                    ground.place(
                        {
                            id: houseLoc(loc),
                            type: hotspot.type ?? 10,
                            rotation: spot.rotation,
                            level: 0,
                            x: x0 + spot.x,
                            y: y0 + spot.y,
                        },
                        sizeX,
                        sizeY,
                    );
                }
            }
        }
    }
    placeWalls(ground, layout);
    const sealed = sealFrom(ground.grid, context.locs, [REGION], {
        outside: "block",
        label: "the house",
    });
    assertReachable(sealed, POINTS, "the house");
    return ground;
}

const NORTH = 1;
const EAST = 2;
const SOUTH = 4;
const WEST = 8;
const SIDES = [
    { side: NORTH, dx: 0, dy: 1 },
    { side: EAST, dx: 1, dy: 0 },
    { side: SOUTH, dx: 0, dy: -1 },
    { side: WEST, dx: -1, dy: 0 },
];

// Round each walled room, on its edge tiles' outer sides. Between two walled rooms the wall is the
// south or west one's (on its north or east side), so there's one; with a doorway in the middle
// wherever a room's beside it. An open-air room (the garden) has none, so the walled room beside
// it keeps its wall there, doorway and all.
function placeWalls(ground: Ground, layout: readonly HouseRoomPlace[]): void {
    const sides = new Map<number, number>();
    const at = (x: number, y: number) => layout.find((room) => room.x === x && room.y === y);
    for (const room of layout) {
        if (!HOUSE_ROOM_BY_ID.get(room.kind)!.walls) {
            continue;
        }
        const x0 = GRID_X0 + room.x * ROOM_TILES;
        const y0 = GRID_Y0 + room.y * ROOM_TILES;
        for (const { side, dx, dy } of SIDES) {
            const beside = at(room.x + dx, room.y + dy);
            const walledBeside = beside && HOUSE_ROOM_BY_ID.get(beside.kind)!.walls;
            if (walledBeside && (side === SOUTH || side === WEST)) {
                continue;
            }
            for (let i = 0; i < ROOM_TILES; i++) {
                if (beside && DOORWAY.includes(i)) {
                    continue;
                }
                const x = side === EAST ? x0 + ROOM_TILES - 1 : side === WEST ? x0 : x0 + i;
                const y = side === NORTH ? y0 + ROOM_TILES - 1 : side === SOUTH ? y0 : y0 + i;
                const tile = ground.tile(x, y);
                sides.set(tile, (sides.get(tile) ?? 0) | side);
            }
        }
    }
    const wall = (type: number, rotation: number, x: number, y: number) =>
        ground.grid.locs.push({ id: WALL, type, rotation, level: 0, x, y });
    for (const [tile, mask] of sides) {
        const x = tile % SIZE;
        const y = Math.floor(tile / SIZE);
        const corner = CORNERS.get(mask);
        if (corner !== undefined) {
            wall(LOC_WALL_CORNER, corner, x, y);
            continue;
        }
        for (const [side, rotation] of STRAIGHT) {
            if (mask & side) {
                wall(LOC_WALL, rotation, x, y);
            }
        }
    }
}

// A straight wall's rotation by its side, and a corner's by its two
const STRAIGHT: [number, number][] = [
    [WEST, 0],
    [NORTH, 1],
    [EAST, 2],
    [SOUTH, 3],
];
const CORNERS = new Map([
    [NORTH | WEST, 0],
    [NORTH | EAST, 1],
    [SOUTH | EAST, 2],
    [SOUTH | WEST, 3],
]);

// The house's recipe for a layout: the player's, built as they enter it
export function houseRecipe(layout: readonly HouseRoomPlace[]): MapRecipe {
    return {
        id: "player_house",
        mapX: MAP_X,
        mapY: MAP_Y,
        squaresX: SQUARES,
        squaresY: SQUARES,
        margin: MARGIN,
        spawn: START,
        build: (context) => build(layout, context).grid,
        regions: [REGION],
        points: POINTS,
    };
}

// The shipped map's: every kind of room, for the checks and the slim cache
export const PLAYER_HOUSE_RECIPE: MapRecipe = houseRecipe(SHOWCASE_LAYOUT);

// In world tiles: the arena, where the run starts, and a room's south-west tile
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
    // A room slot's south-west tile, in world tiles
    room: (slot: { x: number; y: number }) => ({
        x: WORLD_X + GRID_X0 + slot.x * ROOM_TILES,
        y: WORLD_Y + GRID_Y0 + slot.y * ROOM_TILES,
    }),
    // The slot a world tile's in (it may be off the grid)
    slotAt: (x: number, y: number) => ({
        x: Math.floor((x - WORLD_X - GRID_X0) / ROOM_TILES),
        y: Math.floor((y - WORLD_Y - GRID_Y0) / ROOM_TILES),
    }),
};
