import type { Box } from "../core/world/ArenaGrid";
import { tr } from "../i18n";
import { HouseHotspot, isOnWall } from "../scaperune/maps/houseRooms";
import {
    DOORWAY,
    GARDEN_SLOT,
    HOUSE_GRID,
    HOUSE_ROOM_BY_ID,
    HOUSE_ROOM_KINDS,
    HouseRoomKind,
    HouseRoomPlace,
    PLAYER_HOUSE,
    ROOM_TILES,
    START_LAYOUT,
    houseLoc,
    turnedSize,
} from "../scaperune/maps/playerHouse";
import { PET_BY_ID, getFoundPets } from "./pets";
import { TROPHY_BY_ID } from "./trophies";
import { MapDef } from "./types";

// The player-owned house (docs/design/player-owned-house.md): banked coins into rooms and their
// furniture, tier by tier, with no power in any of it. The rooms' kinds and hotspots are
// scaperune/maps/houseRooms.ts; a house is its rooms where they stand and what's built at each
// hotspot of each, keyed `x,y:hotspot` by its room's slot.

export { HOUSE_ROOM_KINDS };
export type { HouseHotspot, HouseRoomKind, HouseRoomPlace };

export const HOUSE_MAP_ID = "player_house";

export type HouseState = {
    rooms: HouseRoomPlace[];
    built: Record<string, number>;
};

export const EMPTY_HOUSE: HouseState = { rooms: START_LAYOUT, built: {} };

// What a hotspot's tiers cost: the ladder's first to its last, whatever its number of tiers,
// so every piece tops out at the same. Steep, as it's for coins with nothing left to buy (about
// 10,000 a raid with everything bought).
export const HOUSE_TIER_PRICES = [2_500, 10_000, 37_500, 125_000, 300_000, 750_000];

export function getHouseTierPrice(tier: number, tiers: number): number {
    const last = HOUSE_TIER_PRICES.length - 1;
    const step = tiers <= 1 ? last : Math.round((tier * last) / (tiers - 1));
    return HOUSE_TIER_PRICES[step];
}

// How near a hotspot (tiles, from its edge) its prompt shows, and a doorway's
export const HOUSE_REACH = 1.5;
const DOOR_REACH = 1.5;

export const HOUSE_MAP: MapDef = {
    id: HOUSE_MAP_ID,
    name: "Your house",
    description: "Your own house, to build and furnish with what you've banked.",
    // House teleport tablet
    iconObjId: 8013,
    arena: PLAYER_HOUSE.arena,
    spawn: PLAYER_HOUSE.spawn,
    spawnFacing: { x: 0, y: 1 },
    difficulty: { hp: 1, damage: 1 },
    waves: [],
    events: [],
    finalBossWarning: "",
    victoryText: "",
    scaperune: true,
    fun: {
        bosses: { pool: [], firstAt: Infinity, every: [Infinity, Infinity] },
        explore: true,
    },
    house: true,
};

export function houseRoomName(kind: HouseRoomKind): string {
    return tr(`house.room.${kind.id}.name`, kind.name);
}

export function houseRoomDescription(kind: HouseRoomKind): string {
    return tr(`house.room.${kind.id}.desc`, kind.description);
}

export function houseHotspotName(hotspot: HouseHotspot): string {
    return tr(`house.${hotspot.id}.name`, hotspot.name);
}

export function houseTierName(hotspot: HouseHotspot, tier: number): string {
    return tr(`house.${hotspot.id}.tier.${tier + 1}`, hotspot.tiers[tier].name);
}

// A hotspot's key in a house's `built`: its room's slot and its id
export function hotspotKey(room: { x: number; y: number }, hotspotId: string): string {
    return `${room.x},${room.y}:${hotspotId}`;
}

// The room at a slot, if any
export function getHouseRoom(house: HouseState, x: number, y: number): HouseRoomPlace | undefined {
    return house.rooms.find((room) => room.x === x && room.y === y);
}

// A hotspot of a room in the house, by its key
export function getHouseHotspot(
    house: HouseState,
    key: string,
): { room: HouseRoomPlace; hotspot: HouseHotspot } | undefined {
    const match = /^(\d+),(\d+):([a-z_]+)$/.exec(key);
    const room = match && getHouseRoom(house, Number(match[1]), Number(match[2]));
    const hotspot =
        room && HOUSE_ROOM_BY_ID.get(room.kind)!.hotspots.find((h) => h.id === match[3]);
    return room && hotspot ? { room, hotspot } : undefined;
}

// A house as a save or a co-op host sent it, made clean: the garden where it always is, rooms of
// kinds there are on free slots of the grid, each beside one before it (so all are joined up),
// and a tier each for hotspots those rooms have, within their tiers. Undefined for none.
export function cleanHouse(value: unknown): HouseState | undefined {
    if (!value || typeof value !== "object" || !Array.isArray((value as HouseState).rooms)) {
        return undefined;
    }
    const rooms: HouseRoomPlace[] = [{ kind: "garden", ...GARDEN_SLOT }];
    for (const room of (value as HouseState).rooms.slice(0, HOUSE_GRID * HOUSE_GRID)) {
        const { kind, x, y } = (room ?? {}) as Partial<HouseRoomPlace>;
        if (
            typeof kind === "string" &&
            kind !== "garden" &&
            HOUSE_ROOM_BY_ID.has(kind) &&
            Number.isInteger(x) &&
            Number.isInteger(y) &&
            isOnGrid(x!, y!) &&
            !rooms.some((r) => r.x === x && r.y === y) &&
            rooms.some((r) => Math.abs(r.x - x!) + Math.abs(r.y - y!) === 1)
        ) {
            rooms.push({ kind, x: x!, y: y! });
        }
    }
    const house: HouseState = { rooms, built: {} };
    const built = (value as HouseState).built;
    if (built && typeof built === "object") {
        for (const [key, tier] of Object.entries(built)) {
            const found = getHouseHotspot(house, key);
            if (found && Number.isInteger(tier) && tier >= 0) {
                house.built[key] = Math.min(tier, found.hotspot.tiers.length - 1);
            }
        }
    }
    return house;
}

function isOnGrid(x: number, y: number): boolean {
    return x >= 0 && y >= 0 && x < HOUSE_GRID && y < HOUSE_GRID;
}

// What the first house (one hall of furniture keyed by piece, before rooms) cost, to give back:
// the house it was is gone
export function getOldHouseRefund(value: unknown): number {
    if (!value || typeof value !== "object" || "rooms" in value) {
        return 0;
    }
    let coins = 0;
    for (const tier of Object.values(value)) {
        if (Number.isInteger(tier) && tier >= 0) {
            for (let i = 0; i <= Math.min(tier, HOUSE_TIER_PRICES.length - 1); i++) {
                coins += HOUSE_TIER_PRICES[i];
            }
        }
    }
    return coins;
}

// The tier a hotspot is built to, -1 for none
export function getHouseTier(house: HouseState | undefined, key: string): number {
    return house?.built[key] ?? -1;
}

// What building a hotspot's next tier costs, or undefined once it's at its last (or it isn't one)
export function getNextHousePrice(house: HouseState, key: string): number | undefined {
    const found = getHouseHotspot(house, key);
    const next = getHouseTier(house, key) + 1;
    return found && next < found.hotspot.tiers.length
        ? getHouseTierPrice(next, found.hotspot.tiers.length)
        : undefined;
}

// Every hotspot spot of a house, in world tiles: its room, the hotspot, the spot's south-west
// tile and its tiles across and up
function* eachSpot(house: HouseState) {
    for (const room of house.rooms) {
        const origin = PLAYER_HOUSE.room(room);
        for (const hotspot of HOUSE_ROOM_BY_ID.get(room.kind)!.hotspots) {
            for (const spot of hotspot.spots) {
                const [sizeX, sizeY] = turnedSize(hotspot.size, spot.rotation);
                yield {
                    room,
                    hotspot,
                    key: hotspotKey(room, hotspot.id),
                    x: origin.x + spot.x,
                    y: origin.y + spot.y,
                    sizeX,
                    sizeY,
                };
            }
        }
    }
}

// The renderer's hidden locs for a house (world x, world y, loc id): every tier but the one
// built, and the placeholder unless it's build mode with nothing built there
export function getHouseHiddenLocs(house: HouseState, buildMode: boolean): number[] {
    const hidden: number[] = [];
    for (const { hotspot, key, x, y } of eachSpot(house)) {
        const built = getHouseTier(house, key);
        if (built >= 0 || !buildMode) {
            hidden.push(x, y, houseLoc(hotspot.space));
        }
        hotspot.tiers.forEach((tier, i) => {
            if (i !== built) {
                hidden.push(x, y, houseLoc(tier.loc));
            }
        });
    }
    return hidden;
}

// What blocks in a house (world tiles): each built hotspot's spots. Nothing's placed that
// blocks (houseLoc), so an empty spot is open floor.
export function getHouseBoxes(house: HouseState): Box[] {
    const boxes: Box[] = [];
    for (const { hotspot, key, x, y, sizeX, sizeY } of eachSpot(house)) {
        // What hangs on a wall blocks nothing
        if (getHouseTier(house, key) >= 0 && !isOnWall(hotspot)) {
            boxes.push({ x0: x, y0: y, x1: x + sizeX, y1: y + sizeY });
        }
    }
    return boxes;
}

// The hotspot whose spot the player's by, if any: the nearest within HOUSE_REACH of a spot's edge
export function getHouseHotspotAt(
    house: HouseState,
    x: number,
    y: number,
): { key: string; hotspot: HouseHotspot } | undefined {
    let best: { key: string; hotspot: HouseHotspot } | undefined;
    let bestDistance = HOUSE_REACH;
    for (const spot of eachSpot(house)) {
        // To its nearest edge, so a long table's reach runs along it
        const dx = Math.max(spot.x - x, 0, x - (spot.x + spot.sizeX));
        const dy = Math.max(spot.y - y, 0, y - (spot.y + spot.sizeY));
        const distance = Math.hypot(dx, dy);
        if (distance < bestDistance) {
            best = { key: spot.key, hotspot: spot.hotspot };
            bestDistance = distance;
        }
    }
    return best;
}

// The empty slot a doorway the player's in leads to, if any: by the middle of a side of the
// room they're in, with nothing built on the other side (and the grid going on)
export function getHouseDoorAt(
    house: HouseState,
    x: number,
    y: number,
): { x: number; y: number } | undefined {
    const slot = PLAYER_HOUSE.slotAt(x, y);
    if (!getHouseRoom(house, slot.x, slot.y)) {
        return undefined;
    }
    const origin = PLAYER_HOUSE.room(slot);
    const localX = x - origin.x;
    const localY = y - origin.y;
    // Across the doorway's own tiles (the client puts this before a hotspot's prompt)
    const middle = (DOORWAY[0] + DOORWAY[DOORWAY.length - 1] + 1) / 2;
    const along = (v: number) => Math.abs(v - middle) <= DOORWAY.length / 2;
    const sides = [
        { dx: 0, dy: 1, near: ROOM_TILES - localY <= DOOR_REACH && along(localX) },
        { dx: 1, dy: 0, near: ROOM_TILES - localX <= DOOR_REACH && along(localY) },
        { dx: 0, dy: -1, near: localY <= DOOR_REACH && along(localX) },
        { dx: -1, dy: 0, near: localX <= DOOR_REACH && along(localY) },
    ];
    for (const { dx, dy, near } of sides) {
        const to = { x: slot.x + dx, y: slot.y + dy };
        if (near && isOnGrid(to.x, to.y) && !getHouseRoom(house, to.x, to.y)) {
            return to;
        }
    }
    return undefined;
}

// Adds a room to a house at a free slot beside one, or undefined if it can't go there
export function withHouseRoom(
    house: HouseState,
    kind: string,
    x: number,
    y: number,
): HouseState | undefined {
    const next = cleanHouse({ ...house, rooms: [...house.rooms, { kind, x, y }] })!;
    return next.rooms.length > house.rooms.length ? next : undefined;
}

// What the house's built displays show (world tiles, a spot's middle, and the item's height
// over the floor): a Collection log find each, the newest first, pets left out (they live in
// the menagerie). found: a save's trophies, oldest first (a co-op host's could be anything).
export function getHouseDisplays(
    house: HouseState,
    found: unknown,
): { objId: number; x: number; y: number; top: number }[] {
    const finds = (Array.isArray(found) ? [...new Set(found)] : []).reverse().flatMap((id) => {
        const trophy = typeof id === "string" && !PET_BY_ID.has(id) && TROPHY_BY_ID.get(id);
        return trophy ? [trophy.objId] : [];
    });
    const displays: { objId: number; x: number; y: number; top: number }[] = [];
    for (const spot of eachSpot(house)) {
        const top = spot.hotspot.tiers[getHouseTier(house, spot.key)]?.top;
        if (top !== undefined && displays.length < finds.length) {
            displays.push({
                objId: finds[displays.length],
                x: spot.x + spot.sizeX / 2,
                y: spot.y + spot.sizeY / 2,
                top,
            });
        }
    }
    return displays;
}

// The pets a save would have living in its house: every one it's found
export function getHousePets(trophies: readonly string[]): string[] {
    return getFoundPets(trophies).map((pet) => pet.id);
}

// Where the house's pets stand (world tiles, a spot's middle): those of found (a co-op host's
// could be anything) that the game knows and that aren't following anyone in the party, a spot
// each in its menageries
export function getHouseResidents(
    house: HouseState,
    found: unknown,
    following: readonly (string | undefined)[],
): { id: string; x: number; y: number }[] {
    const spots = house.rooms.flatMap((room) => {
        const origin = PLAYER_HOUSE.room(room);
        return (HOUSE_ROOM_BY_ID.get(room.kind)!.petSpots ?? []).map((spot) => ({
            x: origin.x + spot.x + 0.5,
            y: origin.y + spot.y + 0.5,
        }));
    });
    const ids = Array.isArray(found) ? found : [];
    return [...new Set(ids)]
        .filter((id): id is string => typeof id === "string" && PET_BY_ID.has(id))
        .filter((id) => !following.includes(id))
        .slice(0, spots.length)
        .map((id, i) => ({ id, ...spots[i] }));
}
