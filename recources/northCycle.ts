import { randNumString } from "../tools/tools"
import { getWorldDays } from "./dayNight"

// THE NORTH'S CYCLE - seven of the world's days (dayNight.ts), from one dawn
// to the seventh dawn after it.
//
// At the very end of the north road, ten kilometres up it under the Frost
// Crown (Vael, the northern moon), the Sword of Vael stands in its altar,
// sealed in ice. Every night of the seven the Crown pours its fire into it and
// the ice gives way a little more - from anywhere in the world you can see the
// pillar of that fire on the northern horizon, twice as tall each night. On the
// seventh night - THE CROWNING NIGHT - the sword is free, and whoever reaches
// the altar first can draw it. At dawn the ice closes over the altar again and
// a new cycle begins. (The Dawnroot - the tree beside the north road that
// doubles in height every dawn of the seven - is the clients' alone:
// client/src/north/.)
//
// Here: the cycle's arithmetic - a MIRROR of client/src/north/northCycle.js's
// northCycleAt, keep the two identical - and the sword itself: a struck weapon
// (index.ts's struckWeapons, the hidden hoards' kind - the clients draw it and
// offer it like any other) set in the altar when the Crowning Night begins and
// taken back out at dawn if nobody drew it. Whoever draws it is announced to
// everyone ("vael-drawn"), and every client knows it until the cycle ends
// (getNorthState rides on the join snapshot).

export const CYCLE_DAYS = 7
// a cycle runs from a dawn (timeOfDay 0.25) to the seventh dawn after it
const DAWN = 0.25

// where the sword stands: in the altar of the Shrine of Vael, 80 m east of the
// north road's end. MIRROR of client/src/north/northCycle.js's VAEL_SWORD - the
// ground infterrain makes there (terrainHeight(70, 10475) = 2.83), the dais 1.5 m
// over it, the altar's top 1.12 m over that, and the sword - shown a quarter again
// its size there (drawScale) - standing by its grip 1.4 m over the stone, its guard
// 0.8 m clear of it and the rest of the blade sunk in the altar
export const VAEL_SWORD = { x: 70, y: 6.85, z: 10475 }

export type TnorthCycle = {
    index: number      // which cycle since the world's epoch
    c: number          // 0..7 days into it, from its first dawn
    day: number        // 1..7
    dayFrac: number    // 0..1 from that day's dawn: 0.5 is its dusk
    night: boolean     // its dusk to the next dawn
    crowning: boolean  // the seventh night
}

/** Where `worldDays` (dayNight.ts's getWorldDays) falls in the north's cycle. */
export function northCycleAt(worldDays: number): TnorthCycle {
    const t = worldDays - DAWN
    const index = Math.floor(t / CYCLE_DAYS)
    const c = t - index * CYCLE_DAYS
    const day = Math.min(CYCLE_DAYS, Math.floor(c) + 1)
    const dayFrac = c - (day - 1)
    const night = dayFrac >= 0.5
    return { index, c, day, dayFrac, night, crowning: day === CYCLE_DAYS && night }
}

// The sword: mythic, as strong as the best of the hidden hoards' (hiddenHoards.ts's
// Nightwell Reaver) - pale mythril, a grip and pommel of frostshard that carries its
// own cold light, and the Crown's green fire caught in its guard. The clients build
// its look from these parts (createweapon.js / weaponmat.js), as for any weapon.
// MIRROR of the parts in client/src/north/northCycle.js (VAEL_SWORD_PARTS), which
// draws the same sword sealed in the ice on the other nights.
export const VAEL_SWORD_PARTS = {
    bladeRarity: "epic1", guardRarity: "epic1", handleRarity: "epic1", pommelRarity: "epic1",
    bladeColor: "mythril", guardColor: "silver", handleColor: "frostshard", pommelColor: "frostshard",
    epicAccents: { bladeOuterColor: "silver", guardCoreColor: "green", guardOuterColor: "silver" },
}
function vaelSwordItem(cycle: number) {
    return {
        itemId: randNumString(),
        name: "vaelbrand",
        dn: "Vaelbrand, the Crown's Edge",
        itemCateg: "equipable",
        itemType: "weapon",
        weaponType: "sword",
        effectsWhenHit: [
            { effectName: "bash", distanceKnockback: 4, triggerWhen: "critical", particlesystem: null, texture: null },
        ],
        equipAbilities: { dmg: 48, def: 0, magicDmg: 12, plusStr: 0, plusDex: 0, plusInt: 0 },
        consumeAbilities: { plusHp: 0, plusMp: 0, plusSp: 0, plusDmg: 0, plusSpd: 1 },
        equiped: false,
        soulFeed: 0,
        isEnhanceAble: true,
        enhancedLevel: 0,
        slots: [],
        durability: { current: 100, max: 100 },
        price: { coinType: "bronze", pieces: 1000 },
        qnty: 1,
        desc: `Drawn from the altar at the end of the north road on the Crowning Night of the Frost Crown's ${ordinal(cycle + 1)} waxing. Its grip is cold enough to ache, and the Crown's green fire still burns in its guard.`,
        rarity: "mythic",
        parts: VAEL_SWORD_PARTS,
    }
}
function ordinal(n: number){
    const s = n % 100 >= 11 && n % 100 <= 13 ? "th" : ({ 1: "st", 2: "nd", 3: "rd" } as any)[n % 10] ?? "th"
    return `${n}${s}`
}

// the struck weapon in the altar - the shape index.ts's struckWeapons holds. exactY: the clients
// stand it on the altar's top, not the ground; drawLabel/drawSeconds/drawReach: what its pickup bar
// says, how long the draw takes, and how far its walk-up box reaches past the altar's edge (client
// assetcreation/creategroundweapon.js)
function vaelSword(cycle: number) {
    const item = vaelSwordItem(cycle)
    const pos = { ...VAEL_SWORD }
    return {
        itemId: item.itemId, pos, currentPlaceId: 888,
        itemDetail: { ...item, lootPosition: pos, drawLabel: "Drawing the Sword of Vael", drawSeconds: 4, drawReach: 2.2, drawScale: 1.25 },
        ownerId: "vael", exactY: true, vael: cycle,
    }
}

type Tsetup = {
    io: any
    struck: () => any[]
    addStruck: (weapon: any) => void
    removeStruck: (itemId: string) => void
    players: () => any[]
    log: (...a: any[]) => void
}
let setup: Tsetup | null = null
// the cycle the sword was last set in the altar for (so a draw doesn't bring a second one)
let setFor = -1
// who drew it, this cycle
let drawnBy: { cycle: number, owner: string, name: string } | null = null

/** Starts the north's clock: the sword set in at the Crowning Night's dusk, taken out at dawn. */
export function setupNorthCycle(s: Tsetup){
    setup = s
    const tick = () => {
        try {
            const now = northCycleAt(getWorldDays())
            const inAltar = s.struck().find(w => w.vael !== undefined)
            if(now.crowning){
                if(!inAltar && setFor !== now.index && drawnBy?.cycle !== now.index){
                    setFor = now.index
                    s.addStruck(vaelSword(now.index))
                    s.io.emit("north-crowning", { cycle: now.index })
                    s.log(`[north] the Crowning Night of cycle ${now.index}: the Sword of Vael stands free in its altar`)
                }
            } else if(inAltar){
                // dawn: the ice closes over the altar again
                s.removeStruck(inAltar.itemId)
                s.log(`[north] dawn - the Sword of Vael of cycle ${inAltar.vael} was not drawn; the ice has it again`)
            }
            if(drawnBy && drawnBy.cycle !== now.index) drawnBy = null
        } catch(error){
            s.log("[north] tick failed", error)
        }
    }
    tick()
    setInterval(tick, 2000)
}

/** index.ts's "pickup-struck-weapon": `taken` was just taken out of struckWeapons by this socket. */
export function northOnStruckTaken(socketId: string, taken: any){
    if(!setup || taken?.vael === undefined) return
    const player = setup.players().find(p => p.socketId === socketId)
    drawnBy = { cycle: taken.vael, owner: player?.owner ?? "", name: player?.name ?? "Someone" }
    setup.io.emit("vael-drawn", drawnBy)
    setup.log(`[north] ${drawnBy.name} drew the Sword of Vael (cycle ${taken.vael})`)
}

/** For the join snapshot: who has drawn the sword this cycle, if anyone. */
export function getNorthState(){
    return { drawnBy }
}
