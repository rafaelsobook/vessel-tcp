// THE CROSSROADS WARD - no enemy gets into the open world's spawn (the user, 2026-12-26: "make that no enemies can enter
// inside it... a magical barrier every time a slime or any enemy gets near it that would slam the barrier").
//
// A circle round the Crossroads Shelter, just outside its palisade (logs at 34, the wagons' ring road at 45).
// MIRROR of client/src/shelter/wardRing.js (tcp can't import client code) - move one, move the other.
//
//   the clients    move every wild enemy, so they hold them out, and play the slams (client shelter/ward.js)
//   tcp            moves the fog's dead, so undead.ts holds those out; refuses any blow, spell or shot across the ward
//                  (index.ts blowCanReach, lineToTargetIsClear); spawns nothing in it (safeZones.ts); and calls off
//                  whatever has been at it too long (index.ts)
//
// It isn't a safe zone (safeZones.ts): stepping into one lets every enemy go there and then, and nothing would ever come
// up to the ward. Here they keep after you, and meet it.
export const SHELTER_WARD = { placeId: 888, x: 0, z: 500, r: 38 }

type Tspot = { x: number, z: number }

/** How far outside the ward's light (x, z) is - negative inside it. Infinity in a place that has none. */
export function wardGap(placeId: number, p: Tspot): number {
    if(placeId !== SHELTER_WARD.placeId) return Infinity
    return Math.hypot(p.x - SHELTER_WARD.x, p.z - SHELTER_WARD.z) - SHELTER_WARD.r
}

/** Within the ward (or `margin` metres of it)? */
export function insideWard(placeId: number, p: Tspot, margin = 0): boolean {
    return wardGap(placeId, p) < margin
}

/** Does the ward stand between a and b - one of them in it and the other not, or the line between them through it? */
export function wardBetween(placeId: number, a: Tspot, b: Tspot): boolean {
    if(placeId !== SHELTER_WARD.placeId) return false
    const aIn = insideWard(placeId, a), bIn = insideWard(placeId, b)
    if(aIn || bIn) return aIn !== bIn
    const dx = b.x - a.x, dz = b.z - a.z
    const len2 = dx * dx + dz * dz
    if(len2 < 1e-6) return false
    const t = Math.max(0, Math.min(1, ((SHELTER_WARD.x - a.x) * dx + (SHELTER_WARD.z - a.z) * dz) / len2))
    return insideWard(placeId, { x: a.x + dx * t, z: a.z + dz * t })
}

/** (x, z), or if that's nearer the ward than `margin`, the nearest spot that isn't. */
export function outsideWard(placeId: number, p: Tspot, margin = 0): Tspot {
    const short = margin - wardGap(placeId, p)
    if(!(short > 0)) return { x: p.x, z: p.z }
    let dx = p.x - SHELTER_WARD.x, dz = p.z - SHELTER_WARD.z
    const d = Math.hypot(dx, dz)
    if(d < 0.01){ dx = 0; dz = 1 } else { dx /= d; dz /= d }
    const r = SHELTER_WARD.r + margin
    return { x: SHELTER_WARD.x + dx * r, z: SHELTER_WARD.z + dz * r }
}

// how far round it is looked at a time, radians, and how much wider than `margin` the way round is walked
const ROUND_STEP = 0.35
const ROUND_WIDER = 1.5

/**
 * Where to walk to get from p to `to`: `to` itself - or, both of them outside with the ward in the way, the next spot
 * round it, on the shorter side. margin: how near the ward it can stand.
 */
export function roundWard(placeId: number, p: Tspot, to: Tspot, margin = 0): Tspot {
    if(insideWard(placeId, p) || insideWard(placeId, to) || !wardBetween(placeId, p, to)) return to
    const a = Math.atan2(p.x - SHELTER_WARD.x, p.z - SHELTER_WARD.z)
    const b = Math.atan2(to.x - SHELTER_WARD.x, to.z - SHELTER_WARD.z)
    const turn = Math.atan2(Math.sin(b - a), Math.cos(b - a))
    const next = a + Math.max(-ROUND_STEP, Math.min(ROUND_STEP, turn))
    const r = SHELTER_WARD.r + margin + ROUND_WIDER
    return { x: SHELTER_WARD.x + Math.sin(next) * r, z: SHELTER_WARD.z + Math.cos(next) * r }
}
