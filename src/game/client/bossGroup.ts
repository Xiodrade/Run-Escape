import { getEnemy } from "../content/enemies";
import type { Sim } from "../core/Sim";
import type { Enemy } from "../core/entities";
import type { BossGroupView, HudNumbers } from "./GameStore";

// A raid room's bosses and puzzles for the HUD: what GameClient.updateHud reads off the sim

// What a raid puzzle wants of the hero now, for the HUD's line (its spot is the hint arrow's)
export function getPuzzleHintView(sim: Sim): HudNumbers["puzzleHint"] {
    const hint = sim.puzzleHint;
    return hint && { kind: hint.kind, colour: hint.kind === "crab" ? hint.colour : undefined };
}

// The bosses a raid room's bar has seen (getRaidBossGroup), so one that's down keeps its bar,
// empty: by run, room and the Olm's phase (his claws come again each), each by its group's id
export type BossGroupSeen = { sim?: Sim; key: string; bars: { id: string; name: string }[] };

// A raid room's bosses for the HUD, when it has more than one or goes in phases: a playtester
// couldn't tell two shamans apart on one bar, nor how far through the Great Olm's claws he was,
// nor why the Muttadile's bar didn't move while he fought the small one. A co-op encounter's
// copies are one bar. Read only, but for seen.
export function getRaidBossGroup(sim: Sim, seen: BossGroupSeen): BossGroupView | undefined {
    const raid = sim.map.raid;
    if (!raid) {
        return undefined;
    }
    const room = raid.rooms[sim.raidRoom];
    const olm = sim.olm;
    const head = olm && sim.enemies.find((e) => e.uid === olm.uid && !e.dead);
    const olmDef = head?.def.boss?.olm;
    const key = `${sim.raidRoom}:${olmDef ? olm!.phase : 0}`;
    if (seen.sim !== sim || seen.key !== key) {
        seen.sim = sim;
        seen.key = key;
        seen.bars = [];
    }
    const up = new Map<string, Enemy[]>();
    // This room's: the last room's boss still dying as this one began showed in its bars (a
    // playtest's Vasa among the mystics). The Olm's claws are in his walls, so a tile's grace
    const { chamber } = room;
    const inRoom = (e: Enemy) =>
        e.x >= chamber.minX - 2 &&
        e.x <= chamber.maxX + 2 &&
        e.y >= chamber.minY - 2 &&
        e.y <= chamber.maxY + 2;
    for (const enemy of sim.enemies) {
        if (!enemy.boss || enemy.dead || !inRoom(enemy)) {
            continue;
        }
        const id = enemy.encounter !== undefined ? `e${enemy.encounter}` : `u${enemy.uid}`;
        const copies = up.get(id);
        if (copies) {
            copies.push(enemy);
        } else {
            up.set(id, [enemy]);
            if (!seen.bars.some((bar) => bar.id === id)) {
                seen.bars.push({ id, name: enemy.def.name });
            }
        }
    }
    let phase: BossGroupView["phase"];
    if (olmDef) {
        const hands = sim.hard ? (olmDef.hardHandPhases ?? olmDef.handPhases) : olmDef.handPhases;
        phase = { phase: Math.min(olm!.phase, hands) + 1, phases: hands + 1 };
    } else {
        // A boss that comes up as another once its partner's dead (the big Muttadile)
        const ids = [room.boss, ...(room.others ?? []).map((other) => other.boss)];
        const rises = ids.find((id) => id && getEnemy(id).boss?.enrage?.partner?.into);
        if (rises) {
            const before = sim.enemies.some((e) => !e.dead && e.def.id === rises);
            phase = { phase: before ? 1 : 2, phases: 2 };
        }
    }
    if (seen.bars.length < 2 && !phase) {
        return undefined;
    }
    const bars = seen.bars.map(({ id, name }) => {
        const copies = up.get(id);
        if (!copies) {
            return { name, fraction: 0, shielded: false, waits: false, down: true };
        }
        const hp = copies.reduce((sum, e) => sum + Math.max(0, e.hp), 0);
        const maxHp = copies.reduce((sum, e) => sum + e.maxHp, 0);
        const first = copies[0];
        return {
            name: first.def.name,
            fraction: maxHp > 0 ? hp / maxHp : 0,
            shielded: first.def.unhittable === true || first.shieldEnd > sim.tick,
            // Out of reach till the others are down (the Olm's head, the big Muttadile under her
            // pool), not for a moment (a mystic faded: a playtester read the line as all of them)
            waits: first.def.unhittable === true || first.shieldEnd === Infinity,
            down: false,
        };
    });
    const waiting = bars.some((bar) => !bar.down && !bar.shielded)
        ? bars.find((bar) => bar.waits)?.name
        : undefined;
    return { title: room.name, phase, bars: bars.map(({ waits: _, ...bar }) => bar), waiting };
}
