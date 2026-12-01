"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.UNDEAD_REACH = exports.PLAYER_FEET_BELOW = void 0;
exports.sameGroundRough = sameGroundRough;
exports.dungeonLineOfSight = dungeonLineOfSight;
exports.withinUndeadReach = withinUndeadReach;
const dungeonLayouts_1 = require("../recources/dungeonLayouts");
// WHAT AN ENEMY CAN REACH - the server's cut (2026-11-30). The clients decide it properly, against
// the physics world (client/src/enemies/reach.js): an enemy's blow only lands on someone on the same
// ground as it, with nothing solid between them; its spells and shots only fly a clear line. The
// server has no world to look at, so this is the part it CAN check, on what it's told:
//  - a blow: how far apart in height the enemy and its target stand, against how far apart they
//    are across the ground - up on a floor above, a ledge, the bridge over a chasm: no;
//  - inside a dungeon, its walls: the grid is known here (dungeonLayouts.ts builds the same one the
//    clients render), so nothing is relayed through one;
//  - the fog's undead (undead.ts), which only the server moves: they walk the terrain, so a player
//    standing well above it (a castle wall, a big rock) or below it (a grotto) is out of their reach.
// Anything it can't tell (no height reported, a bot with no real height) is let through - the
// target's own client still has the last word, and a missing number mustn't take a fight away.
// a player's capsule: its middle over its feet (client effects/comicHit.js's feetOf)
exports.PLAYER_FEET_BELOW = 0.74;
// a blow: how much higher or lower its target's feet may be than its own - this much near it, more
// further off (a hillside), up to a cap. The open world's enemies stand at a coarse terrain height
// (up to ~1.7 off on a hillside, client tools/groundHeight.js), so it gets more slack there
const SAME_GROUND = { near: 2.2, perMetre: 0.7, cap: 4, openworldSlack: 1.5 };
// the undead: a target's feet this far over (or under) the bare terrain is out of their reach - a
// jump stays inside it
exports.UNDEAD_REACH = 1.6;
/**
 * Could a blow from an enemy whose body's middle is at enemyY (its bodyHeight tall) reach someone
 * whose body's middle is at playerY, `flat` metres away across the ground? The server's rough cut.
 */
function sameGroundRough(enemyY, bodyHeight, playerY, flat, openworld) {
    if (![enemyY, playerY, flat].every(Number.isFinite))
        return true;
    const enemyFeet = enemyY - (Number.isFinite(bodyHeight) ? bodyHeight : 1) / 2 - 0.05;
    const playerFeet = playerY - exports.PLAYER_FEET_BELOW;
    const allowed = Math.min(SAME_GROUND.cap, SAME_GROUND.near + SAME_GROUND.perMetre * Math.max(0, flat)) + (openworld ? SAME_GROUND.openworldSlack : 0);
    return Math.abs(playerFeet - enemyFeet) <= allowed;
}
/**
 * Does a straight line between two points (x, z) stay off a dungeon's walls? true anywhere that
 * isn't one of DUNGEONS. Every grid cell the line passes through, in order (a DDA walk) - the same
 * walk as the client's tools/dungeonSight.js, on the same grid.
 */
function dungeonLineOfSight(placeId, from, to) {
    const layout = dungeonLayouts_1.DUNGEONS.get(placeId)?.layout;
    if (!layout?.grid || !from || !to)
        return true;
    if (![from.x, from.z, to.x, to.z].every(Number.isFinite))
        return true;
    const grid = layout.grid;
    const cs = layout.cellSize;
    const isWall = (cx, cz) => (grid[cz]?.[cx] ?? 0) === 0;
    let cx = Math.floor(from.x / cs), cz = Math.floor(from.z / cs);
    const endX = Math.floor(to.x / cs), endZ = Math.floor(to.z / cs);
    const dx = to.x - from.x, dz = to.z - from.z;
    const stepX = Math.sign(dx), stepZ = Math.sign(dz);
    let tMaxX = stepX > 0 ? ((cx + 1) * cs - from.x) / dx : stepX < 0 ? (cx * cs - from.x) / dx : Infinity;
    let tMaxZ = stepZ > 0 ? ((cz + 1) * cs - from.z) / dz : stepZ < 0 ? (cz * cs - from.z) / dz : Infinity;
    const tDeltaX = stepX ? cs / Math.abs(dx) : Infinity;
    const tDeltaZ = stepZ ? cs / Math.abs(dz) : Infinity;
    const maxSteps = Math.abs(endX - cx) + Math.abs(endZ - cz) + 1;
    for (let i = 0; i <= maxSteps; i++) {
        if (isWall(cx, cz))
            return false;
        if (cx === endX && cz === endZ)
            return true;
        if (tMaxX < tMaxZ) {
            cx += stepX;
            tMaxX += tDeltaX;
        }
        else {
            cz += stepZ;
            tMaxZ += tDeltaZ;
        }
    }
    return true;
}
/** Is a player (their body's middle at playerY, the terrain under them at terrainY) within the undead's reach? */
function withinUndeadReach(playerY, terrainY) {
    if (!Number.isFinite(playerY) || terrainY == null || !Number.isFinite(terrainY))
        return true;
    return Math.abs(playerY - exports.PLAYER_FEET_BELOW - terrainY) <= exports.UNDEAD_REACH;
}
