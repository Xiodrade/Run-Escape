import { describe, expect, it } from "vitest";

import { Sim } from "../core/Sim";
import { applyAction, cleanAction } from "../core/lockstep";
import { addHouseRoom, buildHouseTier, createSave, migrateSave } from "../core/save";
import { makeGrid } from "../core/world/testGrid";
import { isOnWall } from "../scaperune/maps/houseRooms";
import {
    DOORWAY,
    HOUSE_ROOM_BY_ID,
    PLAYER_HOUSE,
    ROOM_TILES,
    START_LAYOUT,
    houseLoc,
    turnedSize,
} from "../scaperune/maps/playerHouse";
import {
    EMPTY_HOUSE,
    HOUSE_MAP_ID,
    HOUSE_ROOM_KINDS,
    HOUSE_TIER_PRICES,
    HouseState,
    cleanHouse,
    getHouseDisplays,
    getHouseDoorAt,
    getHouseHiddenLocs,
    getHouseHotspotAt,
    getHouseResidents,
    getHouseTierPrice,
    getNextHousePrice,
    hotspotKey,
    withHouseRoom,
} from "./house";
import { getMap, isPeaceful } from "./maps";
import { emptyStats } from "./types";

// The start's garden and parlour, with a dining room north of the parlour
const DINING = { x: 3, y: 2 };
const house = (): HouseState => withHouseRoom(EMPTY_HOUSE, "dining_room", DINING.x, DINING.y)!;
const table = HOUSE_ROOM_BY_ID.get("dining_room")!.hotspots.find((h) => h.id === "table")!;
const TABLE = hotspotKey(DINING, "table");

describe("the player-owned house", () => {
    it("is a map to walk round, with nothing on it", () => {
        const map = getMap(HOUSE_MAP_ID);
        expect(map.house).toBe(true);
        expect(isPeaceful(map)).toBe(true);
    });

    it("keeps each room's hotspots inside it, apart, and off its doorways", () => {
        const shared = new Map<string, string>();
        for (const kind of HOUSE_ROOM_KINDS) {
            const taken = new Set<string>();
            for (const hotspot of kind.hotspots) {
                // A hotspot several rooms share is the same everywhere (its text is once)
                const same = JSON.stringify(hotspot);
                expect(shared.get(hotspot.id) ?? same, hotspot.id).toBe(same);
                shared.set(hotspot.id, same);
                const locs = [hotspot.space, ...hotspot.tiers.map((t) => t.loc)];
                expect(new Set(locs).size, hotspot.id).toBe(locs.length);
                for (const spot of hotspot.spots) {
                    const [w, h] = turnedSize(hotspot.size, spot.rotation);
                    for (let x = spot.x; x < spot.x + w; x++) {
                        for (let y = spot.y; y < spot.y + h; y++) {
                            const where = `${kind.id} ${hotspot.id} ${x},${y}`;
                            expect(
                                x >= 0 && y >= 0 && x < ROOM_TILES && y < ROOM_TILES,
                                where,
                            ).toBe(true);
                            // What hangs on a wall shares its tile with what stands there
                            const slot = isOnWall(hotspot) ? `${x},${y},wall` : `${x},${y}`;
                            expect(taken.has(slot), where).toBe(false);
                            taken.add(slot);
                            if (isOnWall(hotspot)) {
                                // On a north or east wall, the room's own
                                const north = spot.rotation === 1 && y === ROOM_TILES - 1;
                                const east = spot.rotation === 2 && x === ROOM_TILES - 1;
                                expect(north || east, where).toBe(true);
                            }
                            // Not on a doorway, nor the tile in from one
                            const edge = (v: number) => v <= 1 || v >= ROOM_TILES - 2;
                            const door = (v: number) => DOORWAY.includes(v);
                            expect((edge(y) && door(x)) || (edge(x) && door(y)), where).toBe(false);
                        }
                    }
                }
            }
            for (const spot of kind.petSpots ?? []) {
                expect(taken.has(`${spot.x},${spot.y}`), `${kind.id} pet ${spot.x},${spot.y}`).toBe(
                    false,
                );
            }
        }
    });

    it("prices every hotspot's tiers from the ladder's first to its last", () => {
        for (const tiers of [1, 3, 4, 5, 6, 8]) {
            expect(getHouseTierPrice(tiers - 1, tiers)).toBe(HOUSE_TIER_PRICES.at(-1));
            if (tiers > 1) {
                expect(getHouseTierPrice(0, tiers)).toBe(HOUSE_TIER_PRICES[0]);
            }
        }
    });

    it("builds a hotspot a tier at a time, for its price, up to its last", () => {
        const save = createSave();
        save.house = house();
        save.coins = HOUSE_TIER_PRICES[0];
        expect(buildHouseTier(save, TABLE)).toBe(true);
        expect(save.house.built).toEqual({ [TABLE]: 0 });
        expect(save.coins).toBe(0);
        // Not a coin to the next
        expect(buildHouseTier(save, TABLE)).toBe(false);
        save.coins = 1e9;
        while (buildHouseTier(save, TABLE));
        expect(save.house.built[TABLE]).toBe(table.tiers.length - 1);
        expect(getNextHousePrice(save.house, TABLE)).toBe(undefined);
        // No dining room there, no such hotspot
        expect(buildHouseTier(save, hotspotKey({ x: 3, y: 1 }, "table"))).toBe(false);
        expect(buildHouseTier(save, "nonsense")).toBe(false);
    });

    it("adds a room for its price beside one, on a free slot on the grid", () => {
        const save = createSave();
        const price = HOUSE_ROOM_BY_ID.get("dining_room")!.price;
        save.coins = price;
        // Cut off from the rest, or taken
        expect(addHouseRoom(save, "dining_room", 3, 3)).toBe(false);
        expect(addHouseRoom(save, "dining_room", 3, 1)).toBe(false);
        // Not a second garden, nor a kind there isn't
        expect(addHouseRoom(save, "garden", 3, 2)).toBe(false);
        expect(addHouseRoom(save, "nonsense", 3, 2)).toBe(false);
        expect(addHouseRoom(save, "dining_room", DINING.x, DINING.y)).toBe(true);
        expect(save.coins).toBe(0);
        expect(save.house!.rooms).toEqual([...START_LAYOUT, { kind: "dining_room", ...DINING }]);
        save.coins = 1e9;
        expect(addHouseRoom(save, "parlour", 3, 7)).toBe(false);
    });

    it("keeps a save's house clean, and gives the first house's coins back", () => {
        const loaded = cleanHouse({
            rooms: [
                { kind: "parlour", x: 3, y: 1 },
                { kind: "dining_room", x: 3, y: 2 },
                // Cut off, unknown, on a taken slot, off the grid
                { kind: "parlour", x: 0, y: 6 },
                { kind: "nonsense", x: 2, y: 1 },
                { kind: "parlour", x: 3, y: 2 },
                { kind: "parlour", x: 3, y: -1 },
            ],
            built: { [TABLE]: 99, "3,1:table": 1, "3,2:seating": "2", nonsense: 1 },
        })!;
        expect(loaded.rooms).toEqual([{ kind: "garden", x: 3, y: 0 }, ...house().rooms.slice(1)]);
        expect(loaded.built).toEqual({ [TABLE]: table.tiers.length - 1 });
        expect(cleanHouse("nonsense")).toBe(undefined);
        // The first house, a hall of pieces: gone, and what it cost back
        const save = createSave();
        const migrated = migrateSave({ ...save, coins: 0, house: { table: 1, wardrobe: 0 } });
        expect(migrated.house).toBe(undefined);
        expect(migrated.coins).toBe(HOUSE_TIER_PRICES[0] * 2 + HOUSE_TIER_PRICES[1]);
    });

    it("shows a hotspot's placeholder in build mode until it's built, and only the tier built", () => {
        const at = (hidden: number[], loc: number) => {
            const { x, y } = PLAYER_HOUSE.room(DINING);
            const spot = table.spots[0];
            return hidden.some(
                (_, i) =>
                    i % 3 === 0 &&
                    hidden[i] === x + spot.x &&
                    hidden[i + 1] === y + spot.y &&
                    hidden[i + 2] === houseLoc(loc),
            );
        };
        const empty = house();
        expect(at(getHouseHiddenLocs(empty, false), table.space)).toBe(true);
        expect(at(getHouseHiddenLocs(empty, true), table.space)).toBe(false);
        const built = { ...empty, built: { [TABLE]: 2 } };
        for (const build of [false, true]) {
            const hidden = getHouseHiddenLocs(built, build);
            expect(at(hidden, table.space)).toBe(true);
            expect(at(hidden, table.tiers[2].loc)).toBe(false);
            expect(at(hidden, table.tiers[1].loc)).toBe(true);
        }
    });

    it("prompts by a hotspot, and at a doorway to an empty slot", () => {
        const { x, y } = PLAYER_HOUSE.room(DINING);
        const spot = table.spots[0];
        // Beside the table's far end (it's 4 tiles long)
        expect(getHouseHotspotAt(house(), x + spot.x + 3.5, y + spot.y - 0.5)?.key).toBe(TABLE);
        expect(getHouseHotspotAt(house(), x + 0.5, y + 3.5)).toBe(undefined);
        // The parlour's north doorway leads to the dining room, its east to nothing yet
        const parlour = PLAYER_HOUSE.room({ x: 3, y: 1 });
        expect(getHouseDoorAt(EMPTY_HOUSE, parlour.x + 4, parlour.y + 7.5)).toEqual(DINING);
        expect(getHouseDoorAt(house(), parlour.x + 4, parlour.y + 7.5)).toBe(undefined);
        expect(getHouseDoorAt(EMPTY_HOUSE, parlour.x + 7.5, parlour.y + 4)).toEqual({ x: 4, y: 1 });
        // Not along a wall away from its doorway
        expect(getHouseDoorAt(EMPTY_HOUSE, parlour.x + 0.5, parlour.y + 7.5)).toBe(undefined);
    });

    it("puts found pets not following anyone in its menageries, a spot each", () => {
        expect(getHouseResidents(EMPTY_HOUSE, ["lil_bloat"], [])).toEqual([]);
        const menagerie = HOUSE_ROOM_KINDS.find((kind) => kind.petSpots);
        if (!menagerie) {
            return;
        }
        const withPets = withHouseRoom(EMPTY_HOUSE, menagerie.id, 4, 1)!;
        const residents = getHouseResidents(
            withPets,
            ["lil_bloat", "orion", "lil_bloat", "no such pet", 3, "lil_zik"],
            ["lil_zik"],
        );
        expect(residents.map((r) => r.id)).toEqual(["lil_bloat", "orion"]);
        const origin = PLAYER_HOUSE.room({ x: 4, y: 1 });
        const spot = menagerie.petSpots![1];
        expect(residents[1]).toEqual({
            id: "orion",
            x: origin.x + spot.x + 0.5,
            y: origin.y + spot.y + 0.5,
        });
    });

    it("blocks a hotspot only once it's built, and moves anyone standing there off it", () => {
        const origin = PLAYER_HOUSE.room({ x: 2, y: 0 });
        const rows = Array.from({ length: 32 }, () => ".".repeat(32));
        const spot = { x: PLAYER_HOUSE.room(DINING).x + 2, y: PLAYER_HOUSE.room(DINING).y + 3 };
        const sim = new Sim({
            grid: makeGrid(rows, origin.x, origin.y),
            mapId: HOUSE_MAP_ID,
            characterId: "warrior",
            metaStats: emptyStats(),
            seed: 1,
            spawnX: spot.x + 1.5,
            spawnY: spot.y + 0.5,
        });
        sim.house = house();
        // In the table's empty spot, and it's open floor
        expect(sim.grid.isSolid(spot.x + 1, spot.y)).toBe(false);
        expect(applyAction(sim, { kind: "house", id: TABLE, tier: 0 })).toBe(true);
        for (let x = 0; x < table.size[0]; x++) {
            for (let y = 0; y < table.size[1]; y++) {
                expect(sim.grid.isSolid(spot.x + x, spot.y + y)).toBe(true);
            }
        }
        // Stood where it went up: put by it, not in it
        const { x, y } = sim.player;
        expect(
            x < spot.x || x > spot.x + table.size[0] || y < spot.y || y > spot.y + table.size[1],
        ).toBe(true);
        // A key the house hasn't, and one off the house's map
        expect(applyAction(sim, { kind: "house", id: "3,5:table", tier: 0 })).toBe(false);
        const elsewhere = { map: getMap("lumbridge"), house: house() } as unknown as Sim;
        elsewhere.buildHouse = Sim.prototype.buildHouse;
        expect(applyAction(elsewhere, { kind: "house", id: TABLE, tier: 1 })).toBe(false);
    });

    it("shows the newest Collection log finds on the built displays, pets left out", () => {
        const hall = withHouseRoom(EMPTY_HOUSE, "trophy_hall", DINING.x, DINING.y)!;
        const display = hotspotKey(DINING, "trophy_display");
        const finds = ["jar_of_dreams", "lil_zik", "green_halloween_mask", "nonsense", 7];
        expect(getHouseDisplays(hall, finds)).toEqual([]);
        const built = { ...hall, built: { [display]: 1 } };
        const shown = getHouseDisplays(built, finds);
        // The mask (found last) first, then the jar; no pet, nothing the game doesn't know
        expect(shown.map((d) => d.objId)).toEqual([1053, 24495]);
        const hotspot = HOUSE_ROOM_BY_ID.get("trophy_hall")!.hotspots.find(
            (h) => h.id === "trophy_display",
        )!;
        const origin = PLAYER_HOUSE.room(DINING);
        expect(shown[0]).toEqual({
            objId: 1053,
            x: origin.x + hotspot.spots[0].x + 0.5,
            y: origin.y + hotspot.spots[0].y + 0.5,
            top: hotspot.tiers[1].top,
        });
        expect(getHouseDisplays(built, "nonsense")).toEqual([]);
    });

    it("takes a build as a cleaned co-op action", () => {
        expect(cleanAction({ kind: "house", id: TABLE, tier: 99 })).toEqual({
            kind: "house",
            id: TABLE,
            tier: 15,
        });
        expect(cleanAction({ kind: "house", id: "table", tier: 0 })).toBe(undefined);
        expect(cleanAction({ kind: "house", id: TABLE, tier: -1 })).toBe(undefined);
        expect(cleanAction({ kind: "house", id: TABLE, tier: "1" })).toBe(undefined);
    });
});
