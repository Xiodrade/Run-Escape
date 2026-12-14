import { describe, expect, it } from "vitest";

import { Sim } from "../core/Sim";
import { applyAction, cleanAction } from "../core/lockstep";
import { buildHouseTier, createSave, migrateSave } from "../core/save";
import { makeGrid } from "../core/world/testGrid";
import { PLAYER_HOUSE, houseLoc } from "../scaperune/maps/playerHouse";
import {
    HOUSE_FURNITURE,
    HOUSE_MAP_ID,
    HOUSE_TIER_PRICES,
    cleanHouse,
    getHouseHiddenLocs,
    getHousePieceAt,
    getHouseResidents,
    getNextHousePrice,
} from "./house";
import { getMap, isPeaceful } from "./maps";
import { PETS } from "./pets";
import { emptyStats } from "./types";

const table = HOUSE_FURNITURE.find((p) => p.id === "table")!;

describe("the player-owned house", () => {
    it("is a map to walk round, with nothing on it", () => {
        const map = getMap(HOUSE_MAP_ID);
        expect(map.house).toBe(true);
        expect(isPeaceful(map)).toBe(true);
    });

    it("has a price for every tier of every piece", () => {
        for (const piece of HOUSE_FURNITURE) {
            expect(piece.tiers.length).toBeLessThanOrEqual(HOUSE_TIER_PRICES.length);
            expect(new Set(piece.tiers.map((t) => t.loc)).size).toBe(piece.tiers.length);
        }
    });

    it("builds a piece a tier at a time, for its price, up to its last", () => {
        const save = createSave();
        save.coins = HOUSE_TIER_PRICES[0] + HOUSE_TIER_PRICES[1] - 1;
        expect(buildHouseTier(save, "table")).toBe(true);
        expect(save.house).toEqual({ table: 0 });
        expect(save.coins).toBe(HOUSE_TIER_PRICES[1] - 1);
        // A coin short of the next
        expect(buildHouseTier(save, "table")).toBe(false);
        save.coins = 1e9;
        while (buildHouseTier(save, "table"));
        expect(save.house!.table).toBe(table.tiers.length - 1);
        expect(getNextHousePrice(save.house, table)).toBe(undefined);
        expect(buildHouseTier(save, "no such piece")).toBe(false);
    });

    it("hides every tier but the one built", () => {
        const all = getHouseHiddenLocs(undefined);
        const tiers = HOUSE_FURNITURE.reduce((n, p) => n + p.tiers.length * p.spots.length, 0);
        expect(all.length).toBe(tiers * 3);
        const hidden = getHouseHiddenLocs({ table: 2 });
        const { x, y } = PLAYER_HOUSE.spot(table.spots[0]);
        const at = (loc: number) =>
            hidden.some(
                (_, i) =>
                    i % 3 === 0 && hidden[i] === x && hidden[i + 1] === y && hidden[i + 2] === loc,
            );
        expect(at(houseLoc(table.tiers[2]))).toBe(false);
        expect(at(houseLoc(table.tiers[1]))).toBe(true);
        expect(hidden.length).toBe(all.length - 3);
    });

    it("prompts by a piece, along its edge, and nowhere far from one", () => {
        const { x, y } = PLAYER_HOUSE.spot(table.spots[0]);
        // Beside the table's far end (it's 4 tiles long)
        expect(getHousePieceAt(x + 3.5, y - 0.5)?.id).toBe("table");
        expect(getHousePieceAt(PLAYER_HOUSE.spawn.x + 40, PLAYER_HOUSE.spawn.y)).toBe(undefined);
    });

    it("keeps a save's house, its tiers held to what each piece has", () => {
        const save = createSave();
        const loaded = migrateSave({
            ...save,
            house: { table: 99, wardrobe: 1, gone: 3, cape_rack: -1, benches: "2" },
        });
        expect(loaded.house).toEqual({ table: table.tiers.length - 1, wardrobe: 1 });
        expect(migrateSave({ ...save, house: {} }).house).toBe(undefined);
    });

    it("puts each found pet not following anyone on a spot of its own on the floor", () => {
        const residents = getHouseResidents(
            ["lil_bloat", "orion", "lil_bloat", "no such pet", 3, "lil_zik"],
            ["lil_zik"],
        );
        expect(residents.map((r) => r.id)).toEqual(["lil_bloat", "orion"]);
        expect(residents[1]).toEqual({ id: "orion", ...PLAYER_HOUSE.petSpots[1] });
        expect(getHouseResidents("nonsense", [])).toEqual([]);
        // Every spot's clear of the furniture and the start, and they're all apart
        const spots = PLAYER_HOUSE.petSpots;
        expect(new Set(spots.map((s) => `${s.x},${s.y}`)).size).toBe(spots.length);
        for (const spot of spots) {
            for (const piece of HOUSE_FURNITURE) {
                for (const at of piece.spots) {
                    const turned = at.rotation % 2 === 1;
                    const [w, h] = turned ? [piece.size[1], piece.size[0]] : piece.size;
                    const { x, y } = PLAYER_HOUSE.spot(at);
                    const inside = spot.x > x && spot.x < x + w && spot.y > y && spot.y < y + h;
                    expect(inside).toBe(false);
                }
            }
            expect(
                Math.hypot(spot.x - PLAYER_HOUSE.spawn.x, spot.y - PLAYER_HOUSE.spawn.y),
            ).toBeGreaterThan(1);
        }
        expect(spots.length).toBeGreaterThanOrEqual(PETS.length);
    });

    it("blocks a spot only once its piece is built, and moves anyone standing there off it", () => {
        const origin = PLAYER_HOUSE.spot({ x: -2, y: -2 });
        const rows = Array.from({ length: 16 }, () => ".".repeat(20));
        const spot = PLAYER_HOUSE.spot(table.spots[0]);
        const sim = new Sim({
            grid: makeGrid(rows, origin.x, origin.y),
            mapId: HOUSE_MAP_ID,
            characterId: "warrior",
            metaStats: emptyStats(),
            seed: 1,
            spawnX: spot.x + 1.5,
            spawnY: spot.y + 0.5,
        });
        // In the table's empty spot, and it's open floor
        expect(sim.grid.isSolid(spot.x + 1, spot.y)).toBe(false);
        sim.house = { table: 0 };
        for (let x = 0; x < table.size[0]; x++) {
            for (let y = 0; y < table.size[1]; y++) {
                expect(sim.grid.isSolid(spot.x + x, spot.y + y)).toBe(true);
            }
        }
        const benches = HOUSE_FURNITURE.find((p) => p.id === "benches")!;
        const bench = PLAYER_HOUSE.spot(benches.spots[0]);
        expect(sim.grid.isSolid(bench.x, bench.y)).toBe(false);
        // Stood where it went up: put by it, not in it
        const { x, y } = sim.player;
        expect(
            x < spot.x || x > spot.x + table.size[0] || y < spot.y || y > spot.y + table.size[1],
        ).toBe(true);
    });

    it("builds the host's house on every co-op copy, as a cleaned action", () => {
        expect(cleanAction({ kind: "house", id: "table", tier: 99 })).toEqual({
            kind: "house",
            id: "table",
            tier: table.tiers.length - 1,
        });
        expect(cleanAction({ kind: "house", id: "gone", tier: 0 })).toBe(undefined);
        expect(cleanAction({ kind: "house", id: "table", tier: -1 })).toBe(undefined);
        expect(cleanAction({ kind: "house", id: "table", tier: "1" })).toBe(undefined);
        // Only on the house's map, and a new object each time (the client's hidden locs key on it)
        const sim = { map: getMap(HOUSE_MAP_ID), house: {} } as unknown as Sim;
        sim.buildHouse = Sim.prototype.buildHouse;
        const before = sim.house;
        expect(applyAction(sim, { kind: "house", id: "table", tier: 1 })).toBe(true);
        expect(sim.house).toEqual({ table: 1 });
        expect(sim.house).not.toBe(before);
        const elsewhere = { map: getMap("lumbridge"), house: {} } as unknown as Sim;
        elsewhere.buildHouse = Sim.prototype.buildHouse;
        expect(applyAction(elsewhere, { kind: "house", id: "table", tier: 1 })).toBe(false);
        // A host's start, made clean as a save is
        expect(cleanHouse({ table: 1, gone: 2 })).toEqual({ table: 1 });
        expect(cleanHouse("nonsense")).toBe(undefined);
    });
});
