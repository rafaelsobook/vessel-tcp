// RAIDS - every ten minutes a cave opens, and everyone who signed the muster is taken into it.
//
// The clock decides everything a client can show without asking: raid number n starts at
// n * RAID_EVERY_MS (so every ten minutes on the ten, the same for everyone), runs RAID_LENGTH_MS,
// and its theme, its seed (the cave is generated on each client from it - the cavelon module - so
// no two raids are the same cave) and its place come straight from n. The client's
// raids/raidData.js is the same arithmetic - change one, change the other.
//
//   "raid-hello"            -> "raid-state" { now, next: { n, signed }, mine, live }
//   "raid-sign" { join }    -> the muster for the NEXT raid; "raid-roster" { n, signed } to everyone
//   at n's start            -> "raid-begin" { n, theme, seed, placeId, endsAt, now, roster } to each signer
//   "raid-layout" { n, spots, caches }  the first raider whose cave is built says where its chambers
//                              are (the rock exists only on clients) - the theme's monsters go there -
//                              and where its passages end: a chest goes on each (raidCaches.ts)
//   "raid-gather"           -> { n, arrived, expected, wakeAt, now } as raiders arrive: the cave stays
//                              still until everyone who signed is in (or GATHER_MS after the first),
//                              then a short calm, then it wakes - sized to who actually came in
//   a raid monster dies     -> "raid-progress" { n, kills, total, bossDown, by } to its raiders
//   the master dies, or time up -> "raid-over" { n, result: "cleared" | "time", ... } and the monsters
//                              go, and the chests nobody opened
//   "raid-leave" { n }      walks out early
//
// A CROSSING (a theme in COURSES - "skysea", the client's scenes/skySeaPlace.js) has no cave and no monsters: no
// layout comes, the gathering ends in the way opening ("raid-progress" { woke, course }), and each raider who stands
// on the goal says so - "raid-goal" { n }. Where the server last heard they were (index.ts "emitLoc" sets player.pos)
// must be on it, and no sooner than the course's minMs after it opened: then their own "raid-over" (cleared, their
// spoils, their place) and the others hear who got across. Whoever's still out there when the time goes gets "time".
//
// Nothing here trusts a payload's "who am I": a signer is the socket that signed.

import { rollContractRewards, TRank } from "./quests"
import { makeKrakenBrain, TkrakenBrain, KRAKEN_TICK_MS } from "./kraken"
import { raidCacheChest, TcacheSpot } from "./raidCaches"
import { generateSlimes, generateFireSlimes, generateElectricSlimes, generateDarkSlimes, generateMonoliths,
    generateGhosts, generateStrayWolves, generateStandingWolf, generateIceScorpions, generateAntScorpions, generateScorpionBoss,
    generateMythicBeast } from "../generate-datas/genenemy"

export const RAID_EVERY_MS = 10 * 60 * 1000
export const RAID_LENGTH_MS = 15 * 60 * 1000
export const RAID_PLACE_BASE = 60000
const RAID_PLACE_SPAN = 9000
// the muster's size - past it the horn takes no more names
const RAID_MAX = 12
// RAIDS FROM LEVEL 5 (the owner, 2026-12-12): a newer character can't sign - the client's raids/raidData.js
// RAID_MIN_LEVEL is the same (change both); there the button, the call and the count wait for it too
export const RAID_MIN_LEVEL = 5
// spots a layout may name, and how far apart they must be to count as two
const MAX_SPOTS = 10
// chests a layout may ask for (the client's raids/raidCaches.js MAX_CACHES)
const MAX_CACHES = 8
// THE GATHERING: nothing stirs until every raider is in - or this long after the first, for one who
// never makes it (a slow load) - then a calm to get your bearings, and the cave wakes
const GATHER_MS = 25000
const CALM_MS = 6000
// the master stands out: bigger than its kind (not one already exported at a master's size - a scorpion
// boss's keepScale, genenemy.ts)
const BOSS_SCALE = 1.35
const SPOT_BOUND = 400
// MINING NOISE (the user, 2026-12-11): a pick on a cave crystal rings through the rock - every blow
// a raider lands ("raid-dig", components/caveCrystals.js) has a NOISE_CHANCE of rousing one more of
// whatever lives in the nearest chamber, NOISE_POWER times as strong (hp and damage), and it comes
// for the miner. Rolled here, not on the client. A raider is heard at most once per NOISE_GAP_MS,
// and no more than NOISE_MAX_ALIVE roused ones live in a cave at once
const NOISE_CHANCE = 0.2
const NOISE_POWER = 2
const NOISE_GAP_MS = 700
const NOISE_MAX_ALIVE = 8

// the rotation (the client's raidData.js RAID_THEMES, same order)
// (the scorpion nests - emberpit on - each its own scorpion master, client enemies/scorpionBoss.js)
// (skysea, the sky crossing, joined last - a new length reshuffles every raid from then on: deploy with the client)
// (twinhorn, the twin beasts' lair, after it - 2026-12-23 - the same: this and the client's go out together)
export const RAID_THEMES = ["slimesink", "stoneheart", "crypt", "frostbrood", "wolfden", "emberpit", "voidhollow", "stormnest", "stonebrood", "gildedhive", "skysea", "twinhorn"] as const
export type TraidTheme = typeof RAID_THEMES[number]

// ── the clock's arithmetic (mirrored in the client's raids/raidData.js) ───────────────────
function mulberry(seed: number){
    let a = seed >>> 0
    return () => {
        a = (a + 0x6D2B79F5) >>> 0
        let t = a
        t = Math.imul(t ^ (t >>> 15), t | 1)
        t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296
    }
}
// each run through the themes is in an order of its own; never the same one twice in a row
function cycleOrder(cycle: number): number[] {
    const L = RAID_THEMES.length
    const order = RAID_THEMES.map((_, i) => i)
    const rand = mulberry(cycle * 7919 + 17)
    for(let i = L - 1; i > 0; i--){
        const j = Math.floor(rand() * (i + 1))
        const t = order[i]; order[i] = order[j]; order[j] = t
    }
    return order
}
export function raidThemeOf(n: number): TraidTheme {
    const L = RAID_THEMES.length
    const cycle = Math.floor(n / L), i = n % L
    const order = cycleOrder(cycle)
    if(cycle > 0){
        const before = cycleOrder(cycle - 1)
        if(order[0] === before[L - 1]){ const t = order[0]; order[0] = order[1]; order[1] = t }
    }
    return RAID_THEMES[order[i]]
}
export const raidNumberAt = (t: number) => Math.floor(t / RAID_EVERY_MS)
export const raidStartOf = (n: number) => n * RAID_EVERY_MS
export const raidSeedOf = (n: number) => (Math.imul(n, 2654435761) >>> 0) % 999983 + 1
export const raidPlaceOf = (n: number) => RAID_PLACE_BASE + (n % RAID_PLACE_SPAN)
export const isRaidPlace = (placeId: number) => placeId >= RAID_PLACE_BASE && placeId < RAID_PLACE_BASE + RAID_PLACE_SPAN

// ── what waits in each cave ───────────────────────────────────────────────────────────────
// pack(count, placeId, x, z): that many around a spot; boss(placeId, x, z): the one at the deepest
// spot. perSpot: a pack's size; tier: what it pays by (the client's raidData.js shows it as skulls)
// (size: the side of the square they're scattered over - a tunnel's is small)
// boss may stand more than one master in the deepest hall (twinhorn's two beasts): the cave is cleared when the
// last of them falls. keepBossNames: each keeps its own name (bossDn is what the raid calls them together).
// packPower: the packs' melee blows, times this (a lair whose monsters hit softer than its tier on their own - their
// hp and their spells stay as they are: a dark slime's shadowbolt is already dark's x2.5)
// bossAbsorbs: the element its master drinks, where the common ones of its kind don't (genenemy.ts absorbs)
type Tgen = (count: number, placeId: number, x: number, z: number, size: number) => any[]
const around = (generate: (...args: any[]) => any[]): Tgen => (count, placeId, x, z, size) => generate(count, placeId, size, "square", x, z)
const ROSTERS: Record<TraidTheme, { tier: number, perSpot: number, packs: Tgen[], boss: (placeId: number, x: number, z: number) => any[], bossHp: number, bossDn: string, keepBossNames?: boolean, packPower?: number, bossAbsorbs?: string[] }> = {
    slimesink:  { tier: 1, perSpot: 4, packs: [around(generateSlimes), around(generateFireSlimes), around(generateElectricSlimes)],
        boss: (placeId, x, z) => generateDarkSlimes(1, placeId, 4, "fixed", x, z), bossHp: 6, bossDn: "The Sour One", bossAbsorbs: ["dark"] },
    stoneheart: { tier: 2, perSpot: 2, packs: [around(generateMonoliths)],
        boss: (placeId, x, z) => generateMonoliths(1, placeId, 4, "fixed", x, z), bossHp: 4, bossDn: "The Old Stone", bossAbsorbs: ["earth"] },
    crypt:      { tier: 3, perSpot: 3, packs: [around(generateGhosts)],
        boss: (placeId, x, z) => generateGhosts(1, placeId, 4, "square", x, z), bossHp: 5, bossDn: "The Unquiet" },
    // the ant scorpions swarm it now, the old frost scorpions among them, and the Ice Scorpion is its master
    frostbrood: { tier: 4, perSpot: 3, packs: [around(generateAntScorpions), around(generateIceScorpions)],
        boss: (placeId, x, z) => generateScorpionBoss("glacialscorpion", 1, placeId, 4, "fixed", x, z), bossHp: 1.2, bossDn: "The Broodmother" },
    wolfden:    { tier: 4, perSpot: 3, packs: [around(generateStrayWolves)],
        boss: (placeId, x, z) => generateStandingWolf("vargoth", 1, placeId, 4, "fixed", x, z), bossHp: 1, bossDn: "The Den Alpha" },
    // THE SCORPION NESTS - ant scorpions in every chamber, and one of the six scorpion masters at the bottom
    emberpit:   { tier: 4, perSpot: 4, packs: [around(generateAntScorpions)],
        boss: (placeId, x, z) => generateScorpionBoss("magmascorpion", 1, placeId, 4, "fixed", x, z), bossHp: 1.2, bossDn: "The Cinder Queen" },
    voidhollow: { tier: 4, perSpot: 4, packs: [around(generateAntScorpions)],
        boss: (placeId, x, z) => generateScorpionBoss("darkscorpion", 1, placeId, 4, "fixed", x, z), bossHp: 1.2, bossDn: "The Hollow Queen" },
    stormnest:  { tier: 4, perSpot: 4, packs: [around(generateAntScorpions)],
        boss: (placeId, x, z) => generateScorpionBoss("yellowtipscorpion", 1, placeId, 4, "fixed", x, z), bossHp: 1.2, bossDn: "The Storm Tail" },
    stonebrood: { tier: 4, perSpot: 4, packs: [around(generateAntScorpions)],
        boss: (placeId, x, z) => generateScorpionBoss("rockscorpion", 1, placeId, 4, "fixed", x, z), bossHp: 1, bossDn: "The Old Carapace" },
    gildedhive: { tier: 4, perSpot: 4, packs: [around(generateAntScorpions)],
        boss: (placeId, x, z) => generateScorpionBoss("majesticscorpion", 1, placeId, 4, "fixed", x, z), bossHp: 1.2, bossDn: "The Gilded Sovereign" },
    // a crossing - nothing to fight (COURSES)
    skysea:     { tier: 2, perSpot: 0, packs: [], boss: () => [], bossHp: 1, bossDn: "The Far Rock" },
    // THE TWINHORN DEEP (the user, 2026-12-23): Eldrys, the elder, and Vaelron, the demonic one, together in the
    // deepest hall, a little apart. The old stones Eldrys woke and the dark slimes that drip from Vaelron's brands
    // hold the halls on the way down - hitting harder than they do up top (packPower: an ant scorpion's blows)
    twinhorn:   { tier: 4, perSpot: 3, packs: [around(generateMonoliths), around(generateDarkSlimes)], packPower: 2,
        boss: (placeId, x, z) => [...generateMythicBeast("eldrys", 1, placeId, 4, "fixed", x - 2.6, z), ...generateMythicBeast("vaelron", 1, placeId, 4, "fixed", x + 2.6, z)],
        bossHp: 1, bossDn: "Eldrys and Vaelron", keepBossNames: true },
}
// THE CROSSINGS: where each one ends (the client's raidData.js course.goal - x, z, its top), how near its middle a
// raider must be heard (r: the goal rock's top is about 16 m across, and a little more for the last report on the
// run in) and how high (minY: under the top by a body and some), and the least time after it opens anyone could
// get there (a sprint is 4 m/s, the course 600 m and more)
type Tcourse = { goal: { x: number, z: number, r: number, minY: number }, minMs: number }
const COURSES: Partial<Record<TraidTheme, Tcourse>> = {
    skysea: { goal: { x: 0, z: -680, r: 24, minY: 14 }, minMs: 90000 },
}
export const isCourse = (theme: TraidTheme) => !!COURSES[theme]
// what a cleared raid pays each raider, in bronze (gold is rare - never more than a handful of silver's worth)
const SPOILS_BRONZE = [0, 40, 60, 80, 100]
// UNKNOWN SPOILS - about one raid in three, the panel can't say what it pays (raidSpoilsHidden, the
// client's raidData.js the same): each raider's cache is rolled on its own when the cave is cleared -
// the bronze anywhere from half to one and a half times the known pay, and what a guild contract of
// the cave's rank pays besides (a ration, and gear or a second ration - quests.ts rollContractRewards)
const HIDDEN_SPOILS_SHARE = 0.34
const HIDDEN_SPOILS_RANK: TRank[] = ["f", "e", "d", "c", "b"]
export const raidSpoilsHidden = (n: number) => mulberry(n * 97 + 13)() < HIDDEN_SPOILS_SHARE
function rollSpoils(n: number, tier: number){
    const known = SPOILS_BRONZE[tier] ?? 40
    if(!raidSpoilsHidden(n)) return { bronze: known, rations: 2, items: [], hidden: false }
    const bronze = Math.round(known * (0.5 + Math.random()) / 5) * 5
    return { bronze, rations: 0, items: rollContractRewards(HIDDEN_SPOILS_RANK[tier] ?? "e"), hidden: true }
}

type Tsock = { emit: (event: string, data?: any) => void }
type Tio = { to: (socketId: string) => Tsock, emit: (event: string, data?: any) => void }
type Tplayer = { owner: string, name: string, lvl: number, socketId: string, currentPlace?: { placeId: number }, pos?: { x: number, y: number, z: number } }
type Tsigner = { socketId: string, owner: string, name: string, lvl: number }
type Traid = {
    n: number, theme: TraidTheme, seed: number, placeId: number, startsAt: number, endsAt: number,
    members: Map<string, Tsigner & { kills: number, arrived: boolean, lastDig?: number, done?: boolean }>,
    spawned: boolean, total: number, kills: number, bossId: string | null, bossDown: boolean, over: boolean,
    // every master of it (bossId is the first), and the ones still alive - it's cleared when that's empty
    bossIds: string[], bossesLeft: Set<string>,
    // the cave's halls, from the first raider in; when the first arrived; when it wakes
    layout: { x: number, y: number, z: number, r: number }[] | null, firstIn: number | null, wakeAt: number | null, raiders: number,
    // where its passages end (a chest each when it wakes), and how many went out
    caches: TcacheSpot[], chests: number,
    // the ones mining noise roused that are still alive (their ids)
    noise: Set<string>,
    // a crossing: when its way opened, and who's got across, in order (ms: from the opening)
    wokeAt: number | null, finishers: { owner: string, name: string, ms: number }[],
    // the sky-sea crossing's kraken (kraken.ts) and its clock; the blows each raider's sent it this second (a cap)
    kraken?: TkrakenBrain | null, krakenTimer?: ReturnType<typeof setInterval> | null, blows?: Map<string, { at: number, n: number }>,
}
type Thooks = {
    io: Tio
    players: () => Tplayer[]
    /** puts monsters in the world and tells every client */
    addEnemies: (list: any[]) => void
    /** takes every monster of a place out of the world and tells every client */
    clearPlace: (placeId: number) => void
    /** puts chests in the world and tells every client */
    addTreasures?: (list: any[]) => void
    /** sets a monster on a player (index.ts registerTargetIfNone + "enemy-chasing") */
    hunt?: (enemyId: string, owner: string, at: { x: number, y: number, z: number }) => void
    /** takes every chest of a place out of the world and tells every client */
    clearTreasures?: (placeId: number) => void
    now?: () => number
    log?: (text: string) => void
    /** a dev server: "raid-sign" { now: true } starts the raid at once (index.ts - a local tcp only) */
    devNow?: () => boolean
}

let hooks: Thooks
let nowMs: () => number = () => Date.now()
let musterFor = 0
const muster = new Map<string, Tsigner>()
const live = new Map<number, Traid>()

const brief = (s: Tsigner) => ({ owner: s.owner, name: s.name, lvl: s.lvl })
const rosterOf = () => [...muster.values()].map(brief)
const say = (text: string) => hooks.log?.(`[raid] ${text}`)
const toRaid = (raid: Traid, event: string, data: any) => raid.members.forEach(m => hooks.io.to(m.socketId).emit(event, data))
// (not one they've finished - a crossing's, where each is done when they reach the far end)
const raidOfSocket = (socketId: string) => [...live.values()].find(raid => !raid.over && [...raid.members.values()].some(m => m.socketId === socketId && !m.done))

export function setupRaids(theHooks: Thooks){
    hooks = theHooks
    nowMs = theHooks.now ?? (() => Date.now())
    // tests only: RAID_TEST_START_IN_MS=8000 skews this server's clock so the next horn is 8 s away
    // (the clients take their clock from "raid-state", so they follow); RAID_TEST_HIDDEN=1 aims it at
    // the next raid whose spoils are unknown
    const startIn = Number(process.env.RAID_TEST_START_IN_MS)
    if(Number.isFinite(startIn) && startIn > 0){
        const real = Date.now()
        let target = raidNumberAt(real) + 1
        if(process.env.RAID_TEST_HIDDEN === "1") while(!raidSpoilsHidden(target)) target++
        const skew = raidStartOf(target) - real - startIn
        nowMs = () => Date.now() + skew
    }
    musterFor = raidNumberAt(nowMs()) + 1
    setInterval(tick, 1000)
}

function tick(){
    const now = nowMs()
    // the horn: the muster's raid has come due
    if(now >= raidStartOf(musterFor)){
        begin(musterFor)
        musterFor = raidNumberAt(now) + 1
        muster.clear()
        hooks.io.emit("raid-roster", { n: musterFor, signed: [] })
    }
    live.forEach(raid => {
        if(raid.over) return
        if(now >= raid.endsAt) return finish(raid, "time")
        if(COURSES[raid.theme]){
            // a crossing: the way opens when the gathering's done; it's over when everyone still in it is across
            if(!raid.spawned && raid.wakeAt != null && now >= raid.wakeAt) openCourse(raid)
            if(raid.spawned && raid.members.size && [...raid.members.values()].every(m => m.done)) finish(raid, "cleared")
            return
        }
        // the cave wakes
        if(!raid.spawned && raid.layout && raid.wakeAt != null && now >= raid.wakeAt) spawn(raid, raid.layout)
    })
}

// who's in, of who's coming - and so when it wakes; told to the raiders whenever it changes
const arrivedCount = (raid: Traid) => [...raid.members.values()].filter(m => m.arrived).length
function gather(raid: Traid){
    if(raid.over || raid.spawned) return
    const arrived = arrivedCount(raid)
    const expected = raid.members.size
    if(!arrived) return
    const now = nowMs()
    raid.firstIn ??= now
    // everyone's in: a short calm; still waiting on someone: until they come, or GATHER_MS after the first
    const wakeAt = arrived >= expected ? Math.min(now + CALM_MS, raid.firstIn + GATHER_MS) : raid.firstIn + GATHER_MS
    if(raid.wakeAt == null || wakeAt < raid.wakeAt) raid.wakeAt = wakeAt
    toRaid(raid, "raid-gather", { n: raid.n, arrived, expected, wakeAt: raid.wakeAt, now })
}

// startsAt: the horn's own time - or now, for a dev server's sign-and-go ("raid-sign" { now })
function begin(n: number, startsAt = raidStartOf(n)){
    // (a signer who disconnected left the muster then - raidOnDisconnect)
    const going = [...muster.values()]
    if(!going.length) return
    // (a dev sign-and-go of this same raid still running: the horn's late signers would take its place)
    const running = live.get(n)
    if(running && !running.over){ say(`#${n} is running already (a dev start) - ${going.length} signed for it left out`); return }
    const raid: Traid = {
        n, theme: raidThemeOf(n), seed: raidSeedOf(n), placeId: raidPlaceOf(n), startsAt, endsAt: startsAt + RAID_LENGTH_MS,
        members: new Map(going.map(s => [s.socketId, { ...s, kills: 0, arrived: false }])),
        spawned: false, total: 0, kills: 0, bossId: null, bossDown: false, over: false, bossIds: [], bossesLeft: new Set(),
        layout: null, firstIn: null, wakeAt: null, raiders: 0, caches: [], chests: 0, noise: new Set(),
        wokeAt: null, finishers: [],
    }
    live.set(n, raid)
    // a place left over from 9000 raids ago, or a restart: nothing of its own stands there
    hooks.clearPlace(raid.placeId)
    hooks.clearTreasures?.(raid.placeId)
    say(`#${n} ${raid.theme} begins with ${going.length}: ${going.map(s => s.name).join(", ")}`)
    toRaid(raid, "raid-begin", { n, theme: raid.theme, seed: raid.seed, placeId: raid.placeId, startsAt, endsAt: raid.endsAt, now: nowMs(), roster: going.map(brief) })
}

function finish(raid: Traid, result: "cleared" | "time" | "empty"){
    if(raid.over) return
    raid.over = true
    if(COURSES[raid.theme]) return finishCourse(raid, result)
    const members = [...raid.members.values()]
    const best = members.slice().sort((a, b) => b.kills - a.kills)[0]
    const tier = ROSTERS[raid.theme].tier
    say(`#${raid.n} ${raid.theme} over: ${result}, ${raid.kills}/${raid.total} in ${Math.round((nowMs() - raid.startsAt) / 1000)} s`)
    const shared = {
        n: raid.n, result, kills: raid.kills, total: raid.total, bossDown: raid.bossDown,
        ms: Math.min(RAID_LENGTH_MS, nowMs() - raid.startsAt),
        best: best && best.kills > 0 ? { name: best.name, kills: best.kills } : null,
        tally: members.map(m => ({ owner: m.owner, name: m.name, kills: m.kills })),
    }
    // each raider's own spoils (an unknown cache is rolled for each)
    members.forEach(m => hooks.io.to(m.socketId).emit("raid-over", { ...shared, spoils: result === "cleared" ? rollSpoils(raid.n, tier) : null }))
    hooks.clearPlace(raid.placeId)
    // the chests nobody got to go with the cave
    hooks.clearTreasures?.(raid.placeId)
    // kept a little while: a late "raid-leave" or a kill in flight finds it, and does nothing
    // (only if it is still this raid there: a dev server can run the same number again inside the minute)
    setTimeout(() => { if(live.get(raid.n) === raid) live.delete(raid.n) }, 60000)
}

// ── A CROSSING ──────────────────────────────────────────────────────────────────────────────
// (kills: the arms each cut off the kraken)
const finishersOf = (raid: Traid) => raid.finishers.map(f => ({ owner: f.owner, name: f.name, ms: f.ms, kills: raid.kraken?.severs(f.owner) ?? 0 }))
function openCourse(raid: Traid){
    raid.raiders = Math.max(1, arrivedCount(raid))
    raid.spawned = true
    raid.wokeAt = nowMs()
    say(`#${raid.n} ${raid.theme} opens for ${raid.raiders}`)
    toRaid(raid, "raid-progress", { n: raid.n, kills: 0, total: 0, bossDown: false, woke: true, course: true, raiders: raid.raiders })
    if(raid.theme === "skysea") wakeKraken(raid)
}
// THE KRAKEN (kraken.ts): it goes for whoever is still crossing, in this place, where the server last heard they were
function wakeKraken(raid: Traid){
    const raiders = () => [...raid.members.values()].filter(m => m.arrived && !m.done).map(m => {
        const p = hooks.players().find(pl => pl.socketId === m.socketId)
        const pos = p?.currentPlace?.placeId === raid.placeId && p.pos && [p.pos.x, p.pos.y, p.pos.z].every(Number.isFinite) ? p.pos : null
        return { owner: m.owner, name: m.name, lvl: m.lvl, pos }
    })
    raid.kraken = makeKrakenBrain({ now: nowMs, send: (event, data) => toRaid(raid, event, { n: raid.n, ...data }), raiders })
    raid.blows = new Map()
    raid.kraken.open()
    raid.krakenTimer = setInterval(() => {
        if(raid.over) return sleepKraken(raid)
        try { raid.kraken?.tick() } catch(error){ say(`#${raid.n} the kraken: ${error?.message ?? error}`) }
    }, KRAKEN_TICK_MS)
}
function sleepKraken(raid: Traid){
    if(raid.krakenTimer) clearInterval(raid.krakenTimer)
    raid.krakenTimer = null
}
// whoever got across had theirs then ("raid-goal"); the time's run out on the rest
function finishCourse(raid: Traid, result: "cleared" | "time" | "empty"){
    sleepKraken(raid)
    const members = [...raid.members.values()]
    say(`#${raid.n} ${raid.theme} over: ${result}, ${raid.finishers.length} across of ${raid.raiders || members.length}`)
    const shared = {
        n: raid.n, result: "time", kills: 0, total: 0, bossDown: false, place: null,
        ms: Math.min(RAID_LENGTH_MS, nowMs() - (raid.wokeAt ?? raid.startsAt)), raiders: raid.raiders || members.length, tally: finishersOf(raid),
    }
    if(result !== "empty") members.filter(m => !m.done).forEach(m => hooks.io.to(m.socketId).emit("raid-over", { ...shared, spoils: null }))
    // (only if it is still this raid there: a dev server can run the same number again inside the minute)
    setTimeout(() => { if(live.get(raid.n) === raid) live.delete(raid.n) }, 60000)
}
/** A raider says they're on a crossing's goal (registerRaidSocket "raid-goal"): true when it holds. */
function reachGoal(raid: Traid, socketId: string, player: Tplayer | undefined): boolean {
    const course = COURSES[raid.theme]
    const me = raid.members.get(socketId)
    if(!course || !me || raid.over || !raid.spawned || !me.arrived || me.done) return false
    const t = nowMs()
    if(raid.wokeAt == null || t - raid.wokeAt < course.minMs){ say(`#${raid.n} ${me.name} claims the goal ${Math.round((t - (raid.wokeAt ?? t)) / 1000)} s after it opened - too soon`); return false }
    const pos = player?.pos
    if(!pos || player?.currentPlace?.placeId !== raid.placeId || ![pos.x, pos.y, pos.z].every(v => Number.isFinite(v))) return false
    if(Math.hypot(pos.x - course.goal.x, pos.z - course.goal.z) > course.goal.r || pos.y < course.goal.minY){
        say(`#${raid.n} ${me.name} claims the goal from ${pos.x.toFixed(1)}, ${pos.y.toFixed(1)}, ${pos.z.toFixed(1)} - not on it`)
        return false
    }
    me.done = true
    const ms = t - raid.wokeAt
    raid.finishers.push({ owner: me.owner, name: me.name, ms })
    const place = raid.finishers.length
    say(`#${raid.n} ${me.name} crosses - ${place} in ${Math.round(ms / 1000)} s`)
    hooks.io.to(socketId).emit("raid-over", { n: raid.n, result: "cleared", kills: 0, total: 0, bossDown: false, ms, place,
        raiders: raid.raiders, tally: finishersOf(raid), spoils: rollSpoils(raid.n, ROSTERS[raid.theme].tier) })
    raid.members.forEach(m => { if(m.socketId !== socketId) hooks.io.to(m.socketId).emit("raid-progress", { n: raid.n, finished: place, place, by: me.name }) })
    return true
}

// a pack's monster hitting `power` times as hard (a roster's packPower): its melee blows only
function empower(enemy: any, power = 1){
    if(!(power > 0) || power === 1) return
    if(enemy.stats && typeof enemy.stats.dmg === "number") enemy.stats = { ...enemy.stats, dmg: Math.round(enemy.stats.dmg * power) }
}

// the monsters, where the first raider's cave says its chambers are
function spawn(raid: Traid, spots: { x: number, y: number, z: number, r: number }[]){
    const roster = ROSTERS[raid.theme]
    // sized to who actually came in, not who signed
    const raiders = Math.max(1, arrivedCount(raid))
    raid.raiders = raiders
    // more raiders, tougher monsters - but not one-for-one, a full muster should still feel it has the numbers
    const hpScale = 1 + 0.3 * (raiders - 1)
    // and more of them: one more to a pack for every two raiders past the first
    const perSpot = roster.perSpot + Math.min(4, Math.floor((raiders - 1) / 2))
    const list: any[] = []
    const settle = (enemy: any, spot: { x: number, y: number, z: number, r: number }, boss = false) => {
        enemy.y = spot.y
        enemy.origPos = { x: enemy.x, y: spot.y, z: enemy.z }
        // its hall or tunnel: index.ts's wander keeps it inside (r is well within the walls)
        enemy.raidSpot = { x: spot.x, z: spot.z, r: spot.r }
        enemy.respawnDetails = { ...(enemy.respawnDetails ?? {}), willRespawn: false }
        enemy.raid = raid.n
        const scale = hpScale * (boss ? roster.bossHp : 1)
        if(typeof enemy.maxHp === "number"){ enemy.maxHp = Math.round(enemy.maxHp * scale); enemy.hp = enemy.maxHp }
        if(!boss) empower(enemy, roster.packPower)
        if(boss){
            enemy.raidBoss = true
            if(!roster.keepBossNames) enemy.dn = roster.bossDn
            if(roster.bossAbsorbs) enemy.absorbs = [...roster.bossAbsorbs]
            if(!enemy.keepScale){
                enemy.modelScale = (enemy.modelScale ?? 1) * BOSS_SCALE
                if(typeof enemy.bodyWidenes === "number") enemy.bodyWidenes *= 1.15
            }
        }
        list.push(enemy)
    }
    // the last spot (the deepest - the client sorts them by how far in they are) is the master's
    const bossSpot = spots[spots.length - 1]
    spots.slice(0, -1).forEach((spot, i) => {
        const pack = roster.packs[i % roster.packs.length]
        pack(perSpot, raid.placeId, spot.x, spot.z, spot.r * 2).forEach(enemy => settle(enemy, spot))
    })
    const boss = roster.boss(raid.placeId, bossSpot.x, bossSpot.z)
    boss.forEach(enemy => settle(enemy, bossSpot, true))
    // the master keeps a guard about it
    roster.packs[0](Math.max(1, perSpot - 1), raid.placeId, bossSpot.x, bossSpot.z, bossSpot.r * 2).forEach(enemy => settle(enemy, bossSpot))
    raid.bossId = boss[0]?._id ?? null
    raid.bossIds = boss.map(enemy => enemy._id).filter(Boolean)
    raid.bossesLeft = new Set(raid.bossIds)
    raid.total = list.length
    raid.spawned = true
    hooks.addEnemies(list)
    // and a chest at the end of every passage that goes nowhere (raidCaches.ts)
    if(raid.caches.length && hooks.addTreasures){
        const chests = raid.caches.map(spot => raidCacheChest(spot, raid.placeId, roster.tier, raid.n))
        hooks.addTreasures(chests)
        raid.chests = chests.length
    }
    say(`#${raid.n} ${raid.theme} wakes for ${raiders}: ${list.length} monsters over ${spots.length} chambers (hp x${hpScale.toFixed(2)}), ${raid.chests} chests`)
    toRaid(raid, "raid-progress", { n: raid.n, kills: 0, total: raid.total, bossDown: false, woke: true, raiders, bossId: raid.bossId, bossIds: raid.bossIds, caches: raid.chests })
}

/** index.ts applyDamageToEnemy: a monster died - if it was a raid's, the raid counts it. */
export function raidOnEnemyKilled(enemy: any, killerOwner: string){
    const raid = typeof enemy?.raid === "number" ? live.get(enemy.raid) : undefined
    if(!raid || raid.over) return
    raid.kills++
    raid.noise.delete(enemy._id)
    const killer = [...raid.members.values()].find(m => m.owner === killerOwner)
    if(killer) killer.kills++
    // a master: the cave is won when the last of them is down (most caves have one; the twin beasts' has two)
    const isBoss = enemy._id === raid.bossId || !!enemy.raidBoss
    if(isBoss){
        raid.bossesLeft.delete(enemy._id)
        if(!raid.bossesLeft.size) raid.bossDown = true
    }
    toRaid(raid, "raid-progress", { n: raid.n, kills: raid.kills, total: raid.total, bossDown: raid.bossDown, by: killer?.name ?? null, boss: isBoss,
        bossName: isBoss ? (enemy.dn ?? null) : null, bossFell: isBoss ? enemy._id : null, bossesLeft: raid.bossesLeft.size })
    // cleared: the master is dead - the raid is won there and then (the user, 2026-12-04), whatever is
    // still alive down there; finish clears the place, so the rest go with it
    if(raid.bossDown) finish(raid, "cleared")
}

function leave(socketId: string){
    if(muster.delete(socketId)) hooks.io.emit("raid-roster", { n: musterFor, signed: rosterOf() })
    const raid = raidOfSocket(socketId)
    if(!raid) return
    raid.members.delete(socketId)
    if(!raid.members.size) return finish(raid, "empty")
    // one fewer to wait for
    gather(raid)
}
/** index.ts on disconnect. */
export function raidOnDisconnect(socketId: string){
    leave(socketId)
}
/** index.ts join-world: a raider who has arrived and then turns up anywhere else has walked out. */
export function raidOnPlace(socketId: string, placeId: number){
    const raid = raidOfSocket(socketId)
    const me = raid?.members.get(socketId)
    if(!raid || !me) return
    if(placeId === raid.placeId){
        if(!me.arrived){ me.arrived = true; gather(raid) }
        return
    }
    if(me.arrived){
        raid.members.delete(socketId)
        if(!raid.members.size) return finish(raid, "empty")
        gather(raid)
    }
}

/** Wires one socket's raid events. `safeOn` is index.ts's own (a throw in a handler doesn't take the server down). */
export function registerRaidSocket(socket: { id: string, data?: any, emit: (event: string, data?: any) => void }, safeOn: (socket: any, event: string, handler: (data: any) => void) => void){
    const known = () => hooks.players().find(p => p.socketId === socket.id)
    const state = () => {
        const mine = raidOfSocket(socket.id)
        return {
            now: nowMs(),
            next: { n: musterFor, signed: rosterOf() },
            mine: muster.has(socket.id),
            live: mine ? { n: mine.n, theme: mine.theme, seed: mine.seed, placeId: mine.placeId, startsAt: mine.startsAt, endsAt: mine.endsAt,
                kills: mine.kills, total: mine.total, bossDown: mine.bossDown, roster: [...mine.members.values()].map(brief),
                arrived: arrivedCount(mine), expected: mine.members.size, wakeAt: mine.spawned ? null : mine.wakeAt, bossId: mine.bossId, raiders: mine.raiders,
                bossIds: mine.bossIds, bossesDown: mine.bossIds.filter(id => !mine.bossesLeft.has(id)),
                // a crossing: whether its way is open, and how many are across
                ...(COURSES[mine.theme] ? { opened: mine.spawned, finished: mine.finishers.length } : {}) } : null,
        }
    }

    safeOn(socket, "raid-hello", () => socket.emit("raid-state", state()))

    safeOn(socket, "raid-sign", data => {
        if(data?.join === false){
            if(muster.delete(socket.id)) hooks.io.emit("raid-roster", { n: musterFor, signed: rosterOf() })
            return socket.emit("raid-state", state())
        }
        if(raidOfSocket(socket.id)) return socket.emit("raid-notice", { text: "You're in a raid already." })
        if(!muster.has(socket.id) && muster.size >= RAID_MAX) return socket.emit("raid-notice", { text: "The muster is full. The next horn is in ten minutes." })
        // who they are: the player this socket joined the world as - or, somewhere the world doesn't
        // follow (a room of their own), what they say, for the muster's list only
        const me = known()
        const owner = String(me?.owner ?? socket.data?.owner ?? data?.owner ?? "").slice(0, 64)
        const name = String(me?.name ?? data?.name ?? "").slice(0, 24).trim()
        if(!owner || !name) return
        // one name on the muster per account, whatever sockets it has open
        for(const [id, s] of muster) if(s.owner === owner && id !== socket.id) muster.delete(id)
        const lvl = Math.max(1, Math.min(999, Math.floor(Number(me?.lvl ?? data?.lvl) || 1)))
        // the level this socket joined the world at (index.ts) - the payload's only where the world doesn't follow
        if(lvl < RAID_MIN_LEVEL) return socket.emit("raid-notice", { text: `Raids open at level ${RAID_MIN_LEVEL}.` })
        muster.set(socket.id, { socketId: socket.id, owner, name, lvl })
        // DEV (the user, 2026-12-12): a client in dev mode asks to go now, not at the horn - and a dev server
        // (index.ts devNow: a local tcp, or DEBUG_COMMANDS=on) sounds it for this muster at once. The same raid
        // the panel shows (the clients read its number off the clock); it runs its full length from now.
        // The live server ignores the ask - the sign stands, for the horn
        if(data?.now === true && hooks.devNow?.()){
            say(`#${musterFor} sounded early (a dev sign-and-go) by ${name}`)
            begin(musterFor, nowMs())
            muster.clear()
            hooks.io.emit("raid-roster", { n: musterFor, signed: [] })
            return socket.emit("raid-state", state())
        }
        hooks.io.emit("raid-roster", { n: musterFor, signed: rosterOf() })
        socket.emit("raid-state", state())
    })

    safeOn(socket, "raid-layout", data => {
        const raid = live.get(Number(data?.n))
        if(!raid || raid.over || raid.spawned || raid.layout || !raid.members.has(socket.id) || COURSES[raid.theme]) return
        const spots = (Array.isArray(data?.spots) ? data.spots : [])
            // r: how far round the spot there's floor (1.2 - 4.5 m; a tunnel is narrow)
            .map((s: any) => ({ x: Number(s?.x), y: Number(s?.y), z: Number(s?.z), r: Math.max(1.2, Math.min(4.5, Number(s?.r) || 2)) }))
            .filter((s: any) => [s.x, s.y, s.z].every(v => Number.isFinite(v) && Math.abs(v) <= SPOT_BOUND))
            .slice(0, MAX_SPOTS)
        if(spots.length < 2) return
        // where a chest goes - the end of a passage that goes nowhere, or a hollow behind a narrow hole
        // (it rolls better there: raidCaches.ts). rotY: which way it faces
        raid.caches = (Array.isArray(data?.caches) ? data.caches : [])
            .map((c: any) => ({ x: Number(c?.x), y: Number(c?.y), z: Number(c?.z), rotY: Number(c?.rotY) || 0, hollow: c?.kind === "hollow" }))
            .filter((c: TcacheSpot) => [c.x, c.y, c.z, c.rotY].every(v => Number.isFinite(v) && Math.abs(v) <= SPOT_BOUND))
            .slice(0, MAX_CACHES)
        // kept until the cave wakes (tick) - or now, if its time has already come
        raid.layout = spots
        if(raid.wakeAt != null && nowMs() >= raid.wakeAt) spawn(raid, spots)
    })

    // a pick landed on a cave crystal (see NOISE_CHANCE)
    safeOn(socket, "raid-dig", data => {
        const raid = raidOfSocket(socket.id)
        const me = raid?.members.get(socket.id)
        if(!raid || !me || !me.arrived || raid.over || !raid.spawned || !raid.layout?.length) return
        const t = nowMs()
        if(t - (me.lastDig ?? 0) < NOISE_GAP_MS) return
        me.lastDig = t
        const x = Number(data?.x), y = Number(data?.y), z = Number(data?.z)
        if(![x, y, z].every(v => Number.isFinite(v) && Math.abs(v) <= SPOT_BOUND)) return
        if(Math.random() >= NOISE_CHANCE || raid.noise.size >= NOISE_MAX_ALIVE) return
        // the chamber it rings through, and what lives there (spawn's own pack for that spot - the
        // master's hall has its guard's kind)
        const spots = raid.layout
        let i = 0
        spots.forEach((spot, k) => { if(Math.hypot(spot.x - x, spot.y - y, spot.z - z) < Math.hypot(spots[i].x - x, spots[i].y - y, spots[i].z - z)) i = k })
        const spot = spots[i]
        const roster = ROSTERS[raid.theme]
        const pack = i === spots.length - 1 ? roster.packs[0] : roster.packs[i % roster.packs.length]
        const enemy = pack(1, raid.placeId, spot.x, spot.z, spot.r * 1.2)[0]
        if(!enemy) return
        enemy.y = spot.y
        enemy.origPos = { x: enemy.x, y: spot.y, z: enemy.z }
        enemy.raidSpot = { x: spot.x, z: spot.z, r: spot.r }
        enemy.respawnDetails = { ...(enemy.respawnDetails ?? {}), willRespawn: false }
        enemy.raid = raid.n
        enemy.roused = true
        // as tough as the cave's own (sized to who came in), twice over - and hits twice as hard
        const scale = (1 + 0.3 * (Math.max(1, raid.raiders) - 1)) * NOISE_POWER
        if(typeof enemy.maxHp === "number"){ enemy.maxHp = Math.round(enemy.maxHp * scale); enemy.hp = enemy.maxHp }
        empower(enemy, roster.packPower)
        if(enemy.stats) enemy.stats = { ...enemy.stats,
            ...(typeof enemy.stats.dmg === "number" ? { dmg: enemy.stats.dmg * NOISE_POWER } : {}),
            ...(typeof enemy.stats.magDmg === "number" ? { magDmg: enemy.stats.magDmg * NOISE_POWER } : {}) }
        raid.noise.add(enemy._id)
        raid.total++
        hooks.addEnemies([enemy])
        say(`#${raid.n} ${me.name}'s pick rouses a ${enemy.dn ?? enemy.name} (${raid.noise.size} roused)`)
        toRaid(raid, "raid-noise", { n: raid.n, x, y, z, owner: me.owner, name: me.name, enemyId: enemy._id, dn: enemy.dn ?? enemy.name })
        toRaid(raid, "raid-progress", { n: raid.n, kills: raid.kills, total: raid.total, bossDown: raid.bossDown })
        // once every client has it built
        setTimeout(() => { if(!raid.over) hooks.hunt?.(enemy._id, me.owner, { x, y, z }) }, 400)
    })

    // standing on a crossing's goal (see COURSES)
    safeOn(socket, "raid-goal", data => {
        const raid = live.get(Number(data?.n))
        if(!raid || !COURSES[raid.theme]) return
        reachGoal(raid, socket.id, known())
    })

    // THE KRAKEN (kraken.ts): a raider's own client on its arms - only a raider of this raid, in it, still crossing
    const crossing = (data: any) => {
        const raid = live.get(Number(data?.n))
        const me = raid?.members.get(socket.id)
        return raid && !raid.over && raid.kraken && me?.arrived && !me.done ? { raid, me } : null
    }
    safeOn(socket, "kraken-hit", data => {
        const c = crossing(data)
        if(!c) return
        // (no hand lands more than this many blows a second)
        const t = nowMs(), b = c.raid.blows.get(socket.id)
        if(b && t - b.at < 1000){ if(++b.n > 12) return }
        else c.raid.blows.set(socket.id, { at: t, n: 1 })
        c.raid.kraken.hit(c.me.owner, c.me.name, data)
    })
    safeOn(socket, "kraken-caught", data => { const c = crossing(data); if(c) c.raid.kraken.caught(c.me.owner, data) })
    safeOn(socket, "kraken-free", data => { const c = crossing(data); if(c) c.raid.kraken.free(c.me.owner, data) })
    safeOn(socket, "kraken-safe", data => { const c = crossing(data); if(c) c.raid.kraken.safe(c.me.owner, data) })

    safeOn(socket, "raid-leave", () => {
        const raid = raidOfSocket(socket.id)
        if(!raid) return
        raid.members.delete(socket.id)
        if(!raid.members.size) return finish(raid, "empty")
        gather(raid)
    })
}
