import { PET_BY_ID, PetDef } from "../content/pets";
import { walkSpeed, walkToward } from "../core/PlayerMovement";
import { PLAYER_SPEED, Sim } from "../core/Sim";
import { moveCircle } from "../core/world/Collision";

// Pets follow their players about, a tick at a time on the sim's ticks, but only on screen: the
// sim knows nothing of where they are, so they can't change a run or a co-op party's agreement on
// it. A fighting pet's leap (PetDef.power) is the sim's; here it's only shown, the pet flying to
// where it landed (leap) and walking back after.
// Each walks to just behind its player as they're drawn (a co-op guest's own hero is drawn ahead
// of the sim, where prediction has them), inside the thralls (which stand fanned out to either
// side further back), and keeps clear of them.

// Tiles behind the player a pet stands
export const PET_FOLLOW_DISTANCE = 1.3;
// A bit quicker than its player, however fast they're going, so it catches up
const PET_SPEED = 1.15;
// Left this far behind (stuck behind a wall, or the party moved), it's back beside its player
export const PET_LEASH = 12;
export const PET_RADIUS = 0.3;
// How close a pet comes to a thrall before it's pushed aside
export const PET_THRALL_GAP = 0.9;
// How far short of its spot it stops
const PET_STOP = 0.25;
// Moved less than this in a tick, it's standing: pressed against a wall it can't get through,
// it doesn't walk on the spot
const PET_STILL = 0.01;
// Ticks caught up at once: past this (the tab was away), they're put back beside their players
const MAX_CATCH_UP = 20;
// A leap's ticks in the air, and then stood where it landed before walking back
const LEAP_TICKS = 4;
const LEAP_STAND = 6;
// A pet living in the house (a resident) ambles to a new spot this near its own every so often,
// at this share of a player's walk
const WANDER_REACH = 1.5;
const WANDER_TICKS = 60;
const WANDER_SPEED = 0.4;

// Where a player is drawn, and the way they face (RS yaw)
export type PetLeader = { x: number; y: number; yaw: number };

export type PetFollower = {
    def: PetDef;
    // Its hero, or -1 for a resident of the house, which follows no one and stays by home
    hero: number;
    home?: { x: number; y: number };
    // Where a resident's ambling to
    goal?: { x: number; y: number };
    // Ticks its animation runs ahead, so pets side by side don't move as one
    phase: number;
    x: number;
    y: number;
    prevX: number;
    prevY: number;
    yaw: number;
    moving: boolean;
    // A fighting pet's leap (PetDef.power): from where, to where, and the tick it began
    leap?: { fromX: number; fromY: number; toX: number; toY: number; start: number };
};

export class PetFollowers {
    pets: PetFollower[] = [];
    private tick = -1;

    // Each hero's pet id (or none), in the run's hero order. An id this game doesn't know is
    // left out: another player's newer game could send one.
    // residents: the house's pets (content/house.ts), each at its home spot
    setPets(
        petIds: readonly (string | undefined)[],
        residents: readonly { id: string; x: number; y: number }[] = [],
    ): void {
        this.pets = [];
        this.tick = -1;
        petIds.forEach((id, hero) => {
            const def = id === undefined ? undefined : PET_BY_ID.get(id);
            if (def) {
                this.pets.push({
                    def,
                    hero,
                    x: 0,
                    y: 0,
                    prevX: 0,
                    prevY: 0,
                    yaw: 0,
                    moving: false,
                    phase: hero * 5,
                });
            }
        });
        residents.forEach(({ id, x, y }, i) => {
            const def = PET_BY_ID.get(id);
            if (def) {
                const home = { x, y };
                this.pets.push({
                    def,
                    hero: -1,
                    home,
                    x,
                    y,
                    prevX: x,
                    prevY: y,
                    yaw: 0,
                    moving: false,
                    phase: i * 7,
                });
            }
        });
    }

    // Up to the sim's tick, following each hero where they're drawn (by default, the sim's
    // players)
    update(
        sim: Sim,
        leader: (hero: number) => PetLeader | undefined = (hero) => sim.heroes[hero]?.player,
    ): void {
        if (this.tick === -1 || sim.tick < this.tick || sim.tick - this.tick > MAX_CATCH_UP) {
            for (const pet of this.pets) {
                if (!pet.home) {
                    this.place(sim, pet, leader(pet.hero));
                }
            }
            this.tick = sim.tick;
            return;
        }
        for (; this.tick < sim.tick; this.tick++) {
            for (const pet of this.pets) {
                if (pet.home) {
                    this.wander(sim, pet, pet.home, this.tick);
                } else {
                    this.step(sim, pet, leader(pet.hero), this.tick);
                }
            }
        }
    }

    // A hero's fighting pet leaps onto x, y (the sim's petLeap)
    leap(hero: number, x: number, y: number, tick: number): void {
        const pet = this.pets.find((p) => p.hero === hero);
        if (pet) {
            pet.leap = { fromX: pet.x, fromY: pet.y, toX: x, toY: y, start: tick };
            pet.yaw = yawToward(x - pet.x, y - pet.y, pet.yaw);
        }
    }

    // Whether it's drawn: not once its player's left the party (a resident always is)
    shown(sim: Sim, pet: PetFollower): boolean {
        if (pet.home) {
            return true;
        }
        const hero = sim.heroes[pet.hero];
        return hero !== undefined && !hero.left;
    }

    // A resident: now and then a new spot near home (its own time, by its phase), walked to slowly
    private wander(sim: Sim, pet: PetFollower, home: { x: number; y: number }, tick: number): void {
        pet.prevX = pet.x;
        pet.prevY = pet.y;
        if ((tick + pet.phase) % WANDER_TICKS === 0) {
            pet.goal = {
                x: home.x + (wanderRoll(tick, pet.phase) * 2 - 1) * WANDER_REACH,
                y: home.y + (wanderRoll(tick, pet.phase + 1) * 2 - 1) * WANDER_REACH,
            };
        }
        if (pet.goal) {
            const speed = PLAYER_SPEED * WANDER_SPEED;
            walkToward(sim.grid, pet, pet.goal.x, pet.goal.y, PET_STOP, speed, PET_RADIUS);
        }
        pet.moving = Math.hypot(pet.x - pet.prevX, pet.y - pet.prevY) > PET_STILL;
    }

    private place(sim: Sim, pet: PetFollower, leader: PetLeader | undefined): void {
        if (!leader) {
            return;
        }
        const [x, y] = goal(leader);
        // Out from where its player stands, so it's never put in a wall or on the far side of one
        pet.x = leader.x;
        pet.y = leader.y;
        moveCircle(sim.grid, pet, x - leader.x, y - leader.y, PET_RADIUS);
        pet.prevX = pet.x;
        pet.prevY = pet.y;
        pet.yaw = leader.yaw;
        pet.moving = false;
    }

    private step(sim: Sim, pet: PetFollower, leader: PetLeader | undefined, tick: number): void {
        pet.prevX = pet.x;
        pet.prevY = pet.y;
        const hero = sim.heroes[pet.hero];
        if (!leader || !hero) {
            return;
        }
        const leap = pet.leap;
        if (leap) {
            // Through the air, straight there (it's only drawn), then a moment where it landed
            const t = Math.min(1, (tick + 1 - leap.start) / LEAP_TICKS);
            pet.x = leap.fromX + (leap.toX - leap.fromX) * t;
            pet.y = leap.fromY + (leap.toY - leap.fromY) * t;
            pet.moving = t < 1;
            if (tick + 1 - leap.start < LEAP_TICKS + LEAP_STAND) {
                return;
            }
            pet.leap = undefined;
        }
        let [goalX, goalY] = goal(leader);
        // Out of a thrall's way
        for (const thrall of sim.thralls) {
            const dx = goalX - thrall.x;
            const dy = goalY - thrall.y;
            const apart = Math.hypot(dx, dy);
            if (apart < PET_THRALL_GAP) {
                const push = (PET_THRALL_GAP - apart) / Math.max(apart, 0.01);
                goalX += apart > 0.01 ? dx * push : PET_THRALL_GAP;
                goalY += apart > 0.01 ? dy * push : 0;
            }
        }
        // As fast as its player can go (the sled, boots, a potion), and never slower than walking
        const playerSpeed = walkSpeed({
            baseSpeed: PLAYER_SPEED,
            moveSpeed: hero.stats.moveSpeed,
            tick,
            sledEndTick: hero.sledEndTick,
            sledSpeed: hero.sledSpeed,
        });
        const speed = Math.max(PLAYER_SPEED, playerSpeed) * PET_SPEED;
        walkToward(sim.grid, pet, goalX, goalY, PET_STOP, speed, PET_RADIUS);
        pet.moving = Math.hypot(pet.x - pet.prevX, pet.y - pet.prevY) > PET_STILL;
        if (!pet.moving) {
            pet.yaw = leader.yaw;
        }
        if (Math.hypot(leader.x - pet.x, leader.y - pet.y) > PET_LEASH) {
            this.place(sim, pet, leader);
        }
    }
}

// 0 to 1, the same for the same tick and seed: where a resident ambles is only drawn, but this way
// it's the same each time it's watched
function wanderRoll(tick: number, seed: number): number {
    const n = Math.imul((tick + 1) ^ Math.imul(seed + 1, 0x9e3779b1), 0x85ebca6b);
    return ((n ^ (n >>> 13)) >>> 0) / 0x100000000;
}

// RS yaw facing along dx, dy (0 south, 512 west), or the same as before for no way at all
function yawToward(dx: number, dy: number, yaw: number): number {
    if (Math.hypot(dx, dy) < 0.01) {
        return yaw;
    }
    return Math.round((Math.atan2(-dx, -dy) / (2 * Math.PI)) * 2048 + 2048) % 2048;
}

// Just behind the player, from the way they're facing: yaw 0 faces south (0, -1), 512 west
function goal(leader: PetLeader): [number, number] {
    const angle = (leader.yaw / 2048) * 2 * Math.PI;
    const facingX = -Math.sin(angle);
    const facingY = -Math.cos(angle);
    return [leader.x - facingX * PET_FOLLOW_DISTANCE, leader.y - facingY * PET_FOLLOW_DISTANCE];
}
