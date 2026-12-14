import { describe, expect, it } from "vitest";

import { buildHouseTier, createSave, migrateSave } from "../core/save";
import { PLAYER_HOUSE } from "../scaperune/maps/playerHouse";
import {
    HOUSE_FURNITURE,
    HOUSE_MAP_ID,
    HOUSE_TIER_PRICES,
    getHouseHiddenLocs,
    getHousePieceAt,
    getNextHousePrice,
} from "./house";
import { getMap, isPeaceful } from "./maps";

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
        expect(at(table.tiers[2].loc)).toBe(false);
        expect(at(table.tiers[1].loc)).toBe(true);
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
});
