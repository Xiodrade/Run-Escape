// The balance bot's Chambers of Xeric puzzle rooms (RaidRoomDef.puzzle), as a person who knows
// them plays: the Ice demon's kindling from the saplings to the braziers, each icefiend headed for
// one caught on its way; the crabs' orb read ahead, and the crab it's to turn off held in the
// colour its crystal wants; the Tightrope crossed between volleys; Thieving's chests searched
// (never one that drips poison) and the grubs taken to the trough. It only moves (weapons fire on their own); once the puzzle's done the
// usual steering fights the boss. Nothing here touches the DOM or Node (the dev menu's Auto play
// runs it too).
import {
    type CrabsRoom,
    type Sim,
    TICKS_PER_SECOND,
    type ThievingRoom,
    type TightropeRoom,
} from "../../src/game/core/Sim";
import { findFreeSpot } from "../../src/game/core/world/Collision";
import { walkTo } from "./tombsBot";

type Point = { x: number; y: number };

// Hurt this badly, it leaves the puzzle to the usual steering a while, to fight off what's on it
const HURT = 0.35;
// An icefiend this near the brazier it's after is worth stepping over to
const FIEND_NEAR = 7;
// Tiles a second it counts on crossing the rope at, a little under a hero's pace, and the tiles it
// keeps to spare past the guards' stretch of it
const ROPE_PACE = 3;
const ROPE_SPARE = 1.2;

// Each hero's errand: cutting kindling till it's full, or feeding it in till it's gone
const feeding = new WeakMap<Sim, Map<number, boolean>>();

export function coxMove(sim: Sim): Point | undefined {
    const puzzle = sim.raidPuzzle;
    const player = sim.player;
    // Nothing on the Tightrope to fight off but its guards, out of reach
    if (puzzle?.kind === "tightrope") {
        return tightropeMove(sim, puzzle);
    }
    if (!puzzle || player.hp < player.maxHp * HURT) {
        return undefined;
    }
    if (puzzle.kind === "crabs") {
        return crabsMove(sim, puzzle);
    }
    if (puzzle.kind === "thieving") {
        return thievingMove(sim, puzzle);
    }
    const cold = sim.cold;
    const info = sim.iceDemonInfo;
    if (!cold || !info) {
        return undefined;
    }
    const tick = sim.tick;
    const { kindling } = puzzle.def;
    const burn = kindling.burn * TICKS_PER_SECOND;
    const most = kindling.most * TICKS_PER_SECOND;
    // An icefiend nearly at its brazier: after it
    for (const enemy of sim.enemies) {
        const goal = enemy.goal;
        if (enemy.dead || !goal || enemy.def.id !== puzzle.def.icefiends.enemyId) {
            continue;
        }
        if (Math.hypot(enemy.x - goal.x, enemy.y - goal.y) < FIEND_NEAR) {
            return near(sim, enemy.x, enemy.y, 1);
        }
    }
    let errands = feeding.get(sim);
    if (!errands) {
        errands = new Map();
        feeding.set(sim, errands);
    }
    const hero = sim.heroes.findIndex((h) => h.player === player);
    let feed = errands.get(hero) ?? false;
    if (info.kindling >= info.carry) {
        feed = true;
    } else if (info.kindling === 0) {
        feed = false;
    }
    errands.set(hero, feed);
    // The brazier to feed: the one that runs out soonest of those with room for more
    const open = cold.braziers.filter((b) => Math.max(b.litUntil, tick) + burn - tick <= most);
    const soonest = (open.length > 0 ? open : cold.braziers).reduce((a, b) =>
        b.litUntil < a.litUntil ? b : a,
    );
    if (feed) {
        return near(sim, soonest.midX, soonest.midY, 1.6);
    }
    // To the sapling nearest the braziers, for the shortest way back
    const midX = cold.braziers.reduce((sum, b) => sum + b.midX, 0) / cold.braziers.length;
    const midY = cold.braziers.reduce((sum, b) => sum + b.midY, 0) / cold.braziers.length;
    const sapling = puzzle.def.saplings.reduce((a, b) =>
        Math.hypot(b.x - midX, b.y - midY) < Math.hypot(a.x - midX, a.y - midY) ? b : a,
    );
    return near(sim, sapling.x, sapling.y, 1.1);
}

// The Tightrope: to the keystone, and back with it to the barrier, onto the guards' stretch of the
// rope only with the time to get past it before their next volley
function tightropeMove(sim: Sim, puzzle: TightropeRoom): Point | undefined {
    const player = sim.player;
    const hero = sim.heroes.findIndex((h) => h.player === player);
    if (puzzle.done || (puzzle.carrier !== -1 && puzzle.carrier !== hero)) {
        return undefined;
    }
    const { def } = puzzle;
    const goal = puzzle.carrier === hero ? def.barrier : def.keystone;
    let x0 = Infinity;
    let x1 = -Infinity;
    def.guards.forEach((guard, i) => {
        if (sim.enemies.some((e) => e.uid === puzzle.guards[i].uid && !e.dead)) {
            const [a, b] = sim.tightropeLane(guard);
            x0 = Math.min(x0, a);
            x1 = Math.max(x1, b);
        }
    });
    const byRope =
        Math.abs(player.y - def.rope.y) < 1.5 &&
        player.x > def.rope.x0 - 2 &&
        player.x < def.rope.x1 + 2;
    // On the rope, or at its end, with the far side still to get to: along it, kept to its middle
    // by a nudge as big as it's off by (a tile-by-tile walk overshoots the one-tile rope when its
    // steps come late, and goes back and forth at its end without ever getting on)
    const east = goal.x > player.x;
    const onRope =
        Math.abs(player.y - def.rope.y) < 1.5 &&
        player.x > def.rope.x0 - 1 &&
        player.x < def.rope.x1 + 1 &&
        (east ? player.x < def.rope.x1 : player.x > def.rope.x0);
    const lineUp = Math.max(-1, Math.min(1, def.rope.y - player.y));
    // Waiting at the stretch's edge, not back at the rope's end: from there a crossing barely fits
    // between volleys
    const toStretch = east ? x0 - player.x : player.x - x1;
    if (x0 < x1 && byRope && toStretch > 0.4 && toStretch < 1) {
        const across = east ? x1 - player.x : player.x - x0;
        const needs = ((across + ROPE_SPARE) / ROPE_PACE) * TICKS_PER_SECOND;
        if (across > 0 && puzzle.nextVolleyTick - sim.tick < needs) {
            return { x: 0, y: onRope ? lineUp : 0 };
        }
    }
    if (onRope) {
        const x = east ? 1 : -1;
        const length = Math.hypot(x, lineUp);
        return { x: x / length, y: lineUp / length };
    }
    return walkTo(sim, goal.x, goal.y);
}

// Thieving: grubs from the nearest chest that has some or isn't opened yet, and doesn't drip
// poison, then to the trough once it's carrying all it can, or all the scavenger still wants
function thievingMove(sim: Sim, puzzle: ThievingRoom): Point | undefined {
    if (puzzle.done) {
        return undefined;
    }
    const player = sim.player;
    const hero = sim.heroes.findIndex((h) => h.player === player);
    const { def } = puzzle;
    const grubs = puzzle.grubs[hero] ?? 0;
    const chests = def.chests.filter((_, i) => {
        const chest = puzzle.chests[i];
        return chest.open ? chest.grubs > 0 : chest.holds !== "poison";
    });
    if (
        grubs > 0 &&
        (grubs >= def.grubs.carry || grubs >= puzzle.goal - puzzle.fed || chests.length === 0)
    ) {
        return near(sim, def.trough.x, def.trough.y, 1.3);
    }
    const chest = chests.reduce<Point | undefined>(
        (a, b) =>
            !a ||
            Math.hypot(b.x - player.x, b.y - player.y) < Math.hypot(a.x - player.x, a.y - player.y)
                ? b
                : a,
        undefined,
    );
    return chest ? walkTo(sim, chest.x, chest.y) : undefined;
}

// The crabs: by the crab the orb's to turn off first (or once it's past, the next orb's) once it
// shows the colour that crystal wants (standing there holds it), and just out of its reach till
// then, so it cycles on: both on its side away from the others, as a hero holds only the crab
// nearest them
function crabsMove(sim: Sim, puzzle: CrabsRoom): Point | undefined {
    const path = sim.crabsNextPath;
    if (puzzle.done || path?.crab === undefined) {
        return undefined;
    }
    const reach = puzzle.def.crabs.reach;
    // In a party the first player up works the crabs, and the rest keep off them: two holding at
    // once undid each other's colours till the raid timed out
    const leader = sim.heroes.find((hero) => !hero.down && !hero.left);
    if (leader && leader.player !== sim.player) {
        const close = puzzle.crabs.find(
            (c) => !c.lit && Math.hypot(sim.player.x - c.x, sim.player.y - c.y) < reach + 1,
        );
        return close && near(sim, close.x, close.y, reach + 1.5, true);
    }
    const crab = puzzle.crabs[path.crab];
    const others = puzzle.crabs.filter((c) => c !== crab && !c.lit);
    const open = (x: number, y: number) => !sim.grid.isSolid(Math.floor(x), Math.floor(y));
    let side = { x: 0, y: 1 };
    let bestGap = -1;
    for (let i = 0; i < 8; i++) {
        const dx = Math.cos((i * Math.PI) / 4);
        const dy = Math.sin((i * Math.PI) / 4);
        const x = crab.x + dx * reach * 0.6;
        const y = crab.y + dy * reach * 0.6;
        const gap = Math.min(...others.map((c) => Math.hypot(c.x - x, c.y - y)), 99);
        const far = reach + 0.8;
        if (open(x, y) && open(crab.x + dx * far, crab.y + dy * far) && gap > bestGap) {
            side = { x: dx, y: dy };
            bestGap = gap;
        }
    }
    const player = sim.player;
    if (crab.colour !== puzzle.def.crystals[path.crab].wants) {
        // Out of its reach the shortest way, not round it (passing by would hold it)
        const away = Math.hypot(player.x - crab.x, player.y - crab.y);
        if (away > reach + 0.4 && away < reach + 2) {
            return { x: 0, y: 0 };
        }
        if (away < reach + 0.4) {
            // Straight out can be a wall (a crab by the north wall wedged it in the corner,
            // holding the wrong colour): the open way out nearest it
            const outs = Array.from({ length: 8 }, (_, i) => ({
                x: crab.x + Math.cos((i * Math.PI) / 4) * (reach + 1),
                y: crab.y + Math.sin((i * Math.PI) / 4) * (reach + 1),
            })).filter((p) => open(p.x, p.y));
            const out = outs.sort(
                (a, b) =>
                    Math.hypot(a.x - player.x, a.y - player.y) -
                    Math.hypot(b.x - player.x, b.y - player.y),
            )[0];
            if (out) {
                return walkTo(sim, out.x, out.y);
            }
        }
        return near(sim, crab.x, crab.y, reach + 1, away < reach + 0.4);
    }
    const x = crab.x + side.x * reach * 0.6;
    const y = crab.y + side.y * reach * 0.6;
    if (Math.hypot(player.x - x, player.y - y) < 0.25) {
        return { x: 0, y: 0 };
    }
    // Round a crab in the way (they don't budge), past its side nearer the goal
    for (const c of puzzle.crabs) {
        if (c.lit || Math.hypot(c.x - x, c.y - y) < 0.5 || !inWay(player, { x, y }, c)) {
            continue;
        }
        const dx = x - player.x;
        const dy = y - player.y;
        const length = Math.hypot(dx, dy) || 1;
        const sides = [1, -1]
            .map((k) => ({ x: c.x - (dy / length) * k * 1.3, y: c.y + (dx / length) * k * 1.3 }))
            .filter((p) => open(p.x, p.y));
        const round = sides.sort(
            (a, b) => Math.hypot(a.x - x, a.y - y) - Math.hypot(b.x - x, b.y - y),
        )[0];
        if (round) {
            return walkTo(sim, round.x, round.y);
        }
    }
    return walkTo(sim, x, y);
}

// Whether c is within a tile of the way from a to b, ahead of a
function inWay(a: Point, b: Point, c: Point): boolean {
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const length2 = dx * dx + dy * dy || 1;
    const t = ((c.x - a.x) * dx + (c.y - a.y) * dy) / length2;
    if (t <= 0 || t >= 1) {
        return false;
    }
    return Math.hypot(a.x + dx * t - c.x, a.y + dy * t - c.y) < 0.9;
}

// To open ground beside x, y (a sapling's or a brazier's tile is solid), on the bot's side of it
// (out: off from it even when nearer)
function near(sim: Sim, x: number, y: number, off: number, out = false): Point {
    const player = sim.player;
    const dx = player.x - x;
    const dy = player.y - y;
    const length = Math.hypot(dx, dy) || 1;
    if (length <= off + 0.3 && !out) {
        return { x: 0, y: 0 };
    }
    const spot = findFreeSpot(
        sim.grid,
        x + (dx / length) * off,
        y + (dy / length) * off,
        player.radius,
        (tx, ty) => !sim.grid.isSolid(tx, ty),
    );
    return walkTo(sim, spot.x, spot.y);
}
