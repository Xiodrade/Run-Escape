import type { Box } from "../core/world/ArenaGrid";
import { tr } from "../i18n";
import {
    HOUSE_FURNITURE,
    HouseFurniture,
    PLAYER_HOUSE,
    houseLoc,
} from "../scaperune/maps/playerHouse";
import { PET_BY_ID, getFoundPets } from "./pets";
import { MapDef } from "./types";

// The player-owned house (docs/design/player-owned-house.md): banked coins into furniture, tier
// by tier, with no power in any of it. Its pieces and their tiers are the map's
// (scaperune/maps/playerHouse.ts), as every tier stands on its spot there.

export { HOUSE_FURNITURE };
export type { HouseFurniture };

export const HOUSE_MAP_ID = "player_house";

// What each tier costs, the same ladder for every piece: steep, as it's for coins with nothing
// left to buy (about 10,000 a raid with everything bought)
export const HOUSE_TIER_PRICES = [2_500, 10_000, 37_500, 125_000, 300_000, 750_000];

export type HouseTiers = Record<string, number>;

// How near a piece's spot (tiles, from its edge) its prompt shows
export const HOUSE_REACH = 2;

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

export function houseFurnitureName(piece: HouseFurniture): string {
    return tr(`house.${piece.id}.name`, piece.name);
}

export function houseTierName(piece: HouseFurniture, tier: number): string {
    return tr(`house.${piece.id}.tier.${tier + 1}`, piece.tiers[tier].name);
}

// A house as a save or a co-op host sent it, made clean: a tier each for pieces there are,
// within their tiers. Undefined when nothing's built.
export function cleanHouse(value: unknown): HouseTiers | undefined {
    if (!value || typeof value !== "object") {
        return undefined;
    }
    const house: HouseTiers = {};
    for (const piece of HOUSE_FURNITURE) {
        const tier = (value as Record<string, unknown>)[piece.id];
        if (Number.isInteger(tier) && (tier as number) >= 0) {
            house[piece.id] = Math.min(tier as number, piece.tiers.length - 1);
        }
    }
    return Object.keys(house).length > 0 ? house : undefined;
}

// The tier a piece is built to, -1 for none
export function getHouseTier(house: Readonly<Record<string, number>> | undefined, id: string) {
    return house?.[id] ?? -1;
}

// What building a piece's next tier costs, or undefined once it's at its last
export function getNextHousePrice(
    house: Readonly<Record<string, number>> | undefined,
    piece: HouseFurniture,
): number | undefined {
    const next = getHouseTier(house, piece.id) + 1;
    return next < piece.tiers.length ? HOUSE_TIER_PRICES[next] : undefined;
}

// The renderer's hidden locs for a house (world x, world y, loc id): every tier but the one built
export function getHouseHiddenLocs(house: Readonly<Record<string, number>> | undefined): number[] {
    const hidden: number[] = [];
    for (const piece of HOUSE_FURNITURE) {
        const built = getHouseTier(house, piece.id);
        for (const spot of piece.spots) {
            const { x, y } = PLAYER_HOUSE.spot(spot);
            piece.tiers.forEach((tier, i) => {
                if (i !== built) {
                    hidden.push(x, y, houseLoc(tier));
                }
            });
        }
    }
    return hidden;
}

// What blocks in a house (world tiles): each built piece's spots. Nothing's placed that blocks
// (houseLoc), so an empty spot is open floor.
export function getHouseBoxes(house: Readonly<Record<string, number>> | undefined): Box[] {
    const boxes: Box[] = [];
    for (const piece of HOUSE_FURNITURE) {
        if (getHouseTier(house, piece.id) < 0) {
            continue;
        }
        for (const spot of piece.spots) {
            const turned = spot.rotation % 2 === 1;
            const [sizeX, sizeY] = turned ? [piece.size[1], piece.size[0]] : piece.size;
            const { x, y } = PLAYER_HOUSE.spot(spot);
            boxes.push({ x0: x, y0: y, x1: x + sizeX, y1: y + sizeY });
        }
    }
    return boxes;
}

// The pets a save would have living in its house: every one it's found
export function getHousePets(trophies: readonly string[]): string[] {
    return getFoundPets(trophies).map((pet) => pet.id);
}

// Where the house's pets stand (world tiles): those of found (a co-op host's could be anything)
// that the game knows and that aren't following anyone in the party, a spot each
export function getHouseResidents(
    found: unknown,
    following: readonly (string | undefined)[],
): { id: string; x: number; y: number }[] {
    const ids = Array.isArray(found) ? found : [];
    return [...new Set(ids)]
        .filter((id): id is string => typeof id === "string" && PET_BY_ID.has(id))
        .filter((id) => !following.includes(id))
        .slice(0, PLAYER_HOUSE.petSpots.length)
        .map((id, i) => ({ id, ...PLAYER_HOUSE.petSpots[i] }));
}

// The piece whose spot the player's by, if any: the nearest within HOUSE_REACH of a spot's edge
export function getHousePieceAt(x: number, y: number): HouseFurniture | undefined {
    let best: HouseFurniture | undefined;
    let bestDistance = HOUSE_REACH;
    for (const piece of HOUSE_FURNITURE) {
        for (const spot of piece.spots) {
            const turned = spot.rotation % 2 === 1;
            const [sizeX, sizeY] = turned ? [piece.size[1], piece.size[0]] : piece.size;
            const at = PLAYER_HOUSE.spot(spot);
            // To its nearest edge, so a long table's reach runs along it
            const dx = Math.max(at.x - x, 0, x - (at.x + sizeX));
            const dy = Math.max(at.y - y, 0, y - (at.y + sizeY));
            const distance = Math.hypot(dx, dy);
            if (distance < bestDistance) {
                best = piece;
                bestDistance = distance;
            }
        }
    }
    return best;
}
