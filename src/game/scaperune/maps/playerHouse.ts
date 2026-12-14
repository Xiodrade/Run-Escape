import { getWalkableLoc } from "../../../rs/config/loctype/LocOverrides";
import { Ground } from "../Ground";
import { SealRegion, assertReachable, sealFrom } from "../collision";
import { MAP_SQUARE_SIZE, TILE_BLOCKED } from "../format";
import { BuildContext, MapPoint, MapRecipe } from "../recipe";
import { HOUSE_ROOM_KINDS, HouseRoomKind, HouseTier } from "./houseRooms";

// The player-owned house (docs/design/player-owned-house.md), built from the player's layout: a
// grid of rooms, each a square of ROOM_TILES turned one of four ways, in a black void. As in
// OSRS, every walled room has its own four walls, and doors on the sides its kind has them
// (HouseRoomKind.doors, turned with the room): two rooms join where both have a door on the side
// they share. A door to nothing is wall, with OSRS's door hotspot stacked on it for build mode.
// Every tier of each piece of furniture, and its placeholder, stands stacked on its spot as a
// copy that blocks nothing (houseLoc); the game hides all but what's shown (content/house.ts)
// and the sim blocks what's built (Sim.house), so an empty spot is open floor.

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
// Varrock's stone wall (types 0 and 2), and OSRS's door hotspot (a wall's type, open)
export const HOUSE_WALL = 23818;
export const DOOR_HOTSPOT = 15305;
const LOC_WALL = 0;
const LOC_WALL_CORNER = 2;

// Sides, clockwise: a room turned r quarters clockwise has its kind's side s at (s + r) % 4
export const NORTH = 0;
export const EAST = 1;
export const SOUTH = 2;
export const WEST = 3;
const STEP = [
    { dx: 0, dy: 1 },
    { dx: 1, dy: 0 },
    { dx: 0, dy: -1 },
    { dx: -1, dy: 0 },
];
// A wall's (or a wall hotspot's) loc rotation on each side
const WALL_ROTATION = [1, 2, 3, 0];

// A room where it stands: its kind, its slot on the grid, and its quarter turns clockwise
export type HouseRoomPlace = { kind: string; x: number; y: number; rotation: number };

export const HOUSE_ROOM_BY_ID = new Map(HOUSE_ROOM_KINDS.map((kind) => [kind.id, kind]));

// The garden, the way in, always here unturned; the house a new player has
export const GARDEN_SLOT = { x: 3, y: 0 };
export const START_LAYOUT: HouseRoomPlace[] = [
    { kind: "garden", ...GARDEN_SLOT, rotation: 0 },
    { kind: "parlour", x: 3, y: 1, rotation: 0 },
];

// The loc a tier (or a placeholder) is placed as: the cache's, blocking nothing
export function houseLoc(loc: number): number {
    return getWalkableLoc(loc);
}

export function roomAt(
    layout: readonly HouseRoomPlace[],
    x: number,
    y: number,
): HouseRoomPlace | undefined {
    return layout.find((room) => room.x === x && room.y === y);
}

export function isOnGrid(x: number, y: number): boolean {
    return x >= 0 && y >= 0 && x < HOUSE_GRID && y < HOUSE_GRID;
}

// The sides a room has doors on, as it's turned
export function roomDoors(room: HouseRoomPlace): number[] {
    return HOUSE_ROOM_BY_ID.get(room.kind)!.doors.map((side) => (side + room.rotation) % 4);
}

// The slot past a room's side
export function slotPast(room: { x: number; y: number }, side: number): { x: number; y: number } {
    return { x: room.x + STEP[side].dx, y: room.y + STEP[side].dy };
}

// Whether a room's door on a side opens into a room with a door back
export function isDoorJoined(
    layout: readonly HouseRoomPlace[],
    room: HouseRoomPlace,
    side: number,
): boolean {
    const past = slotPast(room, side);
    const other = roomAt(layout, past.x, past.y);
    return (
        other !== undefined &&
        roomDoors(room).includes(side) &&
        roomDoors(other).includes((side + 2) % 4)
    );
}

// The turn a room of a kind would take on a free slot to join one already there door to door
// (the least, for the same room the same way each time), or undefined if none does
export function fitRotation(
    layout: readonly HouseRoomPlace[],
    kind: string,
    x: number,
    y: number,
): number | undefined {
    for (let rotation = 0; rotation < 4; rotation++) {
        const room = { kind, x, y, rotation };
        if ([0, 1, 2, 3].some((side) => isDoorJoined(layout, room, side))) {
            return rotation;
        }
    }
    return undefined;
}

// A spot of a room's hotspot as the room's turned: its south-west tile in the room, its tiles
// across and up, and its loc's rotation
export function turnSpot(
    spot: { x: number; y: number; rotation: number },
    size: readonly [number, number],
    turns: number,
): { x: number; y: number; sizeX: number; sizeY: number; rotation: number } {
    let [sizeX, sizeY] = turnedSize(size, spot.rotation);
    let { x, y } = spot;
    for (let i = 0; i < turns; i++) {
        [x, y, sizeX, sizeY] = [y, ROOM_TILES - x - sizeX, sizeY, sizeX];
    }
    return { x, y, sizeX, sizeY, rotation: (spot.rotation + turns) % 4 };
}

// Every kind of room, for the map's checks and what the slim cache keeps: one of each, each
// joined door to door on the first free slot that takes it
export const SHOWCASE_LAYOUT: HouseRoomPlace[] = (() => {
    const layout: HouseRoomPlace[] = [{ kind: "garden", ...GARDEN_SLOT, rotation: 0 }];
    for (const kind of HOUSE_ROOM_KINDS.filter((k) => k.id !== "garden")) {
        placing: for (let y = 0; y < HOUSE_GRID; y++) {
            for (let x = 0; x < HOUSE_GRID; x++) {
                const rotation = roomAt(layout, x, y)
                    ? undefined
                    : fitRotation(layout, kind.id, x, y);
                if (rotation !== undefined) {
                    layout.push({ kind: kind.id, x, y, rotation });
                    break placing;
                }
            }
        }
    }
    return layout;
})();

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

// A door that leads nowhere yet, onto a free slot on the grid: its two tiles (in the grid's
// tiles, from the room's south-west), the wall's rotation there, and whether its room has walls
export function getOpenDoors(
    layout: readonly HouseRoomPlace[],
): { room: HouseRoomPlace; side: number; tiles: { x: number; y: number }[]; rotation: number }[] {
    const doors = [];
    for (const room of layout) {
        for (const side of roomDoors(room)) {
            const past = slotPast(room, side);
            if (!isOnGrid(past.x, past.y) || roomAt(layout, past.x, past.y)) {
                continue;
            }
            doors.push({
                room,
                side,
                tiles: DOORWAY.map((i) => edgeTile(side, i)),
                rotation: WALL_ROTATION[side],
            });
        }
    }
    return doors;
}

// A room's tile on a side's edge, i along it
function edgeTile(side: number, i: number): { x: number; y: number } {
    const last = ROOM_TILES - 1;
    return side === NORTH
        ? { x: i, y: last }
        : side === EAST
          ? { x: last, y: i }
          : side === SOUTH
            ? { x: i, y: 0 }
            : { x: 0, y: i };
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
                const at = turnSpot(spot, hotspot.size, room.rotation);
                for (const loc of [hotspot.space, ...hotspot.tiers.map((tier) => tier.loc)]) {
                    ground.place(
                        {
                            id: houseLoc(loc),
                            type: hotspot.type ?? 10,
                            rotation: at.rotation,
                            level: 0,
                            x: x0 + at.x,
                            y: y0 + at.y,
                        },
                        at.sizeX,
                        at.sizeY,
                    );
                }
            }
        }
    }
    placeWalls(ground, layout);
    // The door hotspots, on their doors' walls (or the garden's open edge)
    for (const door of getOpenDoors(layout)) {
        for (const tile of door.tiles) {
            ground.grid.locs.push({
                id: houseLoc(DOOR_HOTSPOT),
                type: LOC_WALL,
                rotation: door.rotation,
                level: 0,
                x: GRID_X0 + door.room.x * ROOM_TILES + tile.x,
                y: GRID_Y0 + door.room.y * ROOM_TILES + tile.y,
            });
        }
    }
    const sealed = sealFrom(ground.grid, context.locs, [REGION], {
        outside: "block",
        label: "the house",
    });
    assertReachable(sealed, POINTS, "the house");
    return ground;
}

// Bits of a tile's walled sides
const SIDE_BIT = [1, 2, 4, 8];

// Round each walled room, on its edge tiles' outer sides, but where a door's joined to another
// room's (an open-air room, the garden, has none)
function placeWalls(ground: Ground, layout: readonly HouseRoomPlace[]): void {
    const sides = new Map<number, number>();
    for (const room of layout) {
        if (!HOUSE_ROOM_BY_ID.get(room.kind)!.walls) {
            continue;
        }
        for (let side = 0; side < 4; side++) {
            const joined = isDoorJoined(layout, room, side);
            for (let i = 0; i < ROOM_TILES; i++) {
                if (joined && DOORWAY.includes(i)) {
                    continue;
                }
                const at = edgeTile(side, i);
                const tile = ground.tile(
                    GRID_X0 + room.x * ROOM_TILES + at.x,
                    GRID_Y0 + room.y * ROOM_TILES + at.y,
                );
                sides.set(tile, (sides.get(tile) ?? 0) | SIDE_BIT[side]);
            }
        }
    }
    const wall = (type: number, rotation: number, x: number, y: number) =>
        ground.grid.locs.push({ id: HOUSE_WALL, type, rotation, level: 0, x, y });
    for (const [tile, mask] of sides) {
        const x = tile % SIZE;
        const y = Math.floor(tile / SIZE);
        const corner = CORNERS.get(mask);
        if (corner !== undefined) {
            wall(LOC_WALL_CORNER, corner, x, y);
            continue;
        }
        for (let side = 0; side < 4; side++) {
            if (mask & SIDE_BIT[side]) {
                wall(LOC_WALL, WALL_ROTATION[side], x, y);
            }
        }
    }
}

// A corner's rotation by its two sides
const CORNERS = new Map([
    [SIDE_BIT[NORTH] | SIDE_BIT[WEST], 0],
    [SIDE_BIT[NORTH] | SIDE_BIT[EAST], 1],
    [SIDE_BIT[SOUTH] | SIDE_BIT[EAST], 2],
    [SIDE_BIT[SOUTH] | SIDE_BIT[WEST], 3],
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
    // A tile of a room (its own tiles from its south-west), in world tiles
    tile: (slot: { x: number; y: number }, x: number, y: number) => ({
        x: WORLD_X + GRID_X0 + slot.x * ROOM_TILES + x,
        y: WORLD_Y + GRID_Y0 + slot.y * ROOM_TILES + y,
    }),
    // The slot a world tile's in (it may be off the grid)
    slotAt: (x: number, y: number) => ({
        x: Math.floor((x - WORLD_X - GRID_X0) / ROOM_TILES),
        y: Math.floor((y - WORLD_Y - GRID_Y0) / ROOM_TILES),
    }),
};
