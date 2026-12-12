import { createTreasure } from "./treasures"
import { rollRation, rollGear, TRank } from "./quests"
import { rollSupplies, TsupplyRoll } from "./craftingSupplies"

// RAID CACHES - the chests at a raid cave's dead ends (the user, 2026-12-04: "place them on the dead
// ends of the cave"). Where they stand comes from the first raider's client (raids/raidCaches.js: the
// end of every passage that goes nowhere, and every hollow behind a narrow hole) with the layout;
// raids.ts puts them out when the cave wakes and takes back whatever's unopened when the raid ends.
//
// What's inside. treasure.glb holds three chests, and the best thing in one picks which it is (the
// client's createtreasure.js, by rarity - so the contents are sorted best first):
//   plain  treasure1 (common/uncommon)  a ration and crafting supplies - now and then a light piece of
//                                       iron, bronze, steel or silver gear
//   fine   treasure2 (rare/epic)        a piece of gold or ruby gear - mythril or adamantine deeper
//                                       down - and a ration
//   grand  treasure3 (legendary)        a piece of dragonscale, and a ration
// The harder the raid (its tier) the likelier the better chests, and a hollow - off the map, behind a
// hole you have to notice - rolls as if the raid were a tier harder. Never coin (gold is rare), never
// a skill tome (those stay where skillTomes.ts says they're found).

type Tdepth = { everyday: TRank, fine: number, grand: number, fineMetals: Record<string, number> }
// by depth: the raid's tier (1-4), +1 in a hollow. everyday: the guild rank (quests.ts RANK_TERMS)
// of every chest's ration and a plain chest's gear - never above D, whose rations are all plain fare
// (C's Duskmire is a rare one: it would dress a plain chest as a fine one, and food's stats stay
// with you). fine / grand: the odds of a fine / grand chest; fineMetals: what a fine one's gear is
const DEPTHS: Record<number, Tdepth> = {
    1: { everyday: "e", fine: 0.10, grand: 0,     fineMetals: { gold: 70, ruby: 30 } },
    2: { everyday: "e", fine: 0.16, grand: 0.003, fineMetals: { gold: 60, ruby: 40 } },
    3: { everyday: "d", fine: 0.22, grand: 0.006, fineMetals: { gold: 40, ruby: 40, mythril: 20 } },
    4: { everyday: "d", fine: 0.28, grand: 0.012, fineMetals: { gold: 30, ruby: 35, mythril: 25, adamantine: 10 } },
    5: { everyday: "d", fine: 0.35, grand: 0.02,  fineMetals: { ruby: 50, mythril: 30, adamantine: 20 } },
}
// a plain chest's: what the dungeons' supply chests hold, a little less of it
const PLAIN_SUPPLIES: TsupplyRoll[] = [["nail", 1, 3], ["leather", 1, 2, 0.6], ["cloth", 1, 2, 0.5]]
const PLAIN_GEAR_CHANCE = 0.25

const RARITY_ORDER = ["normal", "common", "uncommon", "rare", "epic", "legendary", "mythic"]
const rarityRank = (item: any) => Math.max(0, RARITY_ORDER.indexOf(item?.rarity))

function pickWeighted(weights: Record<string, number>): string {
    const keys = Object.keys(weights)
    let roll = Math.random() * keys.reduce((sum, k) => sum + weights[k], 0)
    for (const k of keys) {
        roll -= weights[k]
        if (roll < 0) return k
    }
    return keys[0]
}

/** One chest's contents, best first. depth: the raid's tier, +1 in a hollow. */
export function rollCacheContents(depth: number): any[] {
    const row = DEPTHS[Math.max(1, Math.min(5, Math.round(depth)))]
    const roll = Math.random()
    let items: any[]
    // (a metal named: any piece that can be made of it - quests.ts rollGear)
    if (roll < row.grand) items = [rollGear(row.everyday, "dragonscale"), rollRation(row.everyday)]
    else if (roll < row.grand + row.fine) items = [rollGear(row.everyday, pickWeighted(row.fineMetals)), rollRation(row.everyday)]
    else {
        items = [rollRation(row.everyday), ...rollSupplies(PLAIN_SUPPLIES)]
        if (Math.random() < PLAIN_GEAR_CHANCE) items.push(rollGear(row.everyday))
    }
    return items.sort((a, b) => rarityRank(b) - rarityRank(a))
}

export type TcacheSpot = { x: number, y: number, z: number, rotY: number, hollow: boolean }

/** A raid's chest at one of its cave's dead ends - a world treasure like any other (index.ts `treasures`). */
export function raidCacheChest(spot: TcacheSpot, placeId: number, tier: number, raidN: number) {
    const [first, ...rest] = rollCacheContents(tier + (spot.hollow ? 1 : 0))
    return {
        ...createTreasure({ x: spot.x, y: spot.y, z: spot.z }, placeId, first, rest),
        // which way its front faces (the client's createtreasure.js) - back the way you came
        rotY: spot.rotY,
        raid: raidN,
    }
}
