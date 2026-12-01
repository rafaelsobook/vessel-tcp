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
//   "raid-layout" { n, spots }  the first raider whose cave is built says where its chambers are
//                              (the rock exists only on clients) - the theme's monsters go there
//   "raid-gather"           -> { n, arrived, expected, wakeAt, now } as raiders arrive: the cave stays
//                              still until everyone who signed is in (or GATHER_MS after the first),
//                              then a short calm, then it wakes - sized to who actually came in
//   a raid monster dies     -> "raid-progress" { n, kills, total, bossDown, by } to its raiders
//   all dead, or time up    -> "raid-over" { n, result: "cleared" | "time", ... } and the monsters go
//   "raid-leave" { n }      walks out early
//
// Nothing here trusts a payload's "who am I": a signer is the socket that signed.

import { rollContractRewards, TRank } from "./quests"
import { generateSlimes, generateFireSlimes, generateElectricSlimes, generateDarkSlimes, generateMonoliths,
    generateGhosts, generateStrayWolves, generateStandingWolf, generateIceScorpions } from "../generate-datas/genenemy"

export const RAID_EVERY_MS = 10 * 60 * 1000
export const RAID_LENGTH_MS = 15 * 60 * 1000
export const RAID_PLACE_BASE = 60000
const RAID_PLACE_SPAN = 9000
// the muster's size - past it the horn takes no more names
const RAID_MAX = 12
// spots a layout may name, and how far apart they must be to count as two
const MAX_SPOTS = 10
// THE GATHERING: nothing stirs until every raider is in - or this long after the first, for one who
// never makes it (a slow load) - then a calm to get your bearings, and the cave wakes
const GATHER_MS = 25000
const CALM_MS = 6000
// the master stands out: bigger than its kind
const BOSS_SCALE = 1.35
const CLEARED_SHARE = 0.8
const SPOT_BOUND = 400

// the rotation (the client's raidData.js RAID_THEMES, same order)
export const RAID_THEMES = ["slimesink", "stoneheart", "crypt", "frostbrood", "wolfden"] as const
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
type Tgen = (count: number, placeId: number, x: number, z: number, size: number) => any[]
const around = (generate: (...args: any[]) => any[]): Tgen => (count, placeId, x, z, size) => generate(count, placeId, size, "square", x, z)
const ROSTERS: Record<TraidTheme, { tier: number, perSpot: number, packs: Tgen[], boss: (placeId: number, x: number, z: number) => any[], bossHp: number, bossDn: string }> = {
    slimesink:  { tier: 1, perSpot: 4, packs: [around(generateSlimes), around(generateFireSlimes), around(generateElectricSlimes)],
        boss: (placeId, x, z) => generateDarkSlimes(1, placeId, 4, "fixed", x, z), bossHp: 6, bossDn: "The Sour One" },
    stoneheart: { tier: 2, perSpot: 2, packs: [around(generateMonoliths)],
        boss: (placeId, x, z) => generateMonoliths(1, placeId, 4, "fixed", x, z), bossHp: 4, bossDn: "The Old Stone" },
    crypt:      { tier: 3, perSpot: 3, packs: [around(generateGhosts)],
        boss: (placeId, x, z) => generateGhosts(1, placeId, 4, "square", x, z), bossHp: 5, bossDn: "The Unquiet" },
    frostbrood: { tier: 3, perSpot: 2, packs: [around(generateIceScorpions)],
        boss: (placeId, x, z) => generateIceScorpions(1, placeId, 4, "square", x, z), bossHp: 4, bossDn: "The Broodmother" },
    wolfden:    { tier: 4, perSpot: 3, packs: [around(generateStrayWolves)],
        boss: (placeId, x, z) => generateStandingWolf("vargoth", 1, placeId, 4, "fixed", x, z), bossHp: 1, bossDn: "The Den Alpha" },
}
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
type Tplayer = { owner: string, name: string, lvl: number, socketId: string, currentPlace?: { placeId: number } }
type Tsigner = { socketId: string, owner: string, name: string, lvl: number }
type Traid = {
    n: number, theme: TraidTheme, seed: number, placeId: number, startsAt: number, endsAt: number,
    members: Map<string, Tsigner & { kills: number, arrived: boolean }>,
    spawned: boolean, total: number, kills: number, bossId: string | null, bossDown: boolean, over: boolean,
    // the cave's halls, from the first raider in; when the first arrived; when it wakes
    layout: { x: number, y: number, z: number, r: number }[] | null, firstIn: number | null, wakeAt: number | null, raiders: number,
}
type Thooks = {
    io: Tio
    players: () => Tplayer[]
    /** puts monsters in the world and tells every client */
    addEnemies: (list: any[]) => void
    /** takes every monster of a place out of the world and tells every client */
    clearPlace: (placeId: number) => void
    now?: () => number
    log?: (text: string) => void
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
const raidOfSocket = (socketId: string) => [...live.values()].find(raid => !raid.over && [...raid.members.values()].some(m => m.socketId === socketId))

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

function begin(n: number){
    // (a signer who disconnected left the muster then - raidOnDisconnect)
    const going = [...muster.values()]
    if(!going.length) return
    const startsAt = raidStartOf(n)
    const raid: Traid = {
        n, theme: raidThemeOf(n), seed: raidSeedOf(n), placeId: raidPlaceOf(n), startsAt, endsAt: startsAt + RAID_LENGTH_MS,
        members: new Map(going.map(s => [s.socketId, { ...s, kills: 0, arrived: false }])),
        spawned: false, total: 0, kills: 0, bossId: null, bossDown: false, over: false,
        layout: null, firstIn: null, wakeAt: null, raiders: 0,
    }
    live.set(n, raid)
    // a place left over from 9000 raids ago, or a restart: nothing of its own stands there
    hooks.clearPlace(raid.placeId)
    say(`#${n} ${raid.theme} begins with ${going.length}: ${going.map(s => s.name).join(", ")}`)
    toRaid(raid, "raid-begin", { n, theme: raid.theme, seed: raid.seed, placeId: raid.placeId, startsAt, endsAt: raid.endsAt, now: nowMs(), roster: going.map(brief) })
}

function finish(raid: Traid, result: "cleared" | "time" | "empty"){
    if(raid.over) return
    raid.over = true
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
    // kept a little while: a late "raid-leave" or a kill in flight finds it, and does nothing
    setTimeout(() => live.delete(raid.n), 60000)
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
    const settle = (enemy: any, spot: { y: number }, boss = false) => {
        enemy.y = spot.y
        enemy.origPos = { x: enemy.x, y: spot.y, z: enemy.z }
        enemy.respawnDetails = { ...(enemy.respawnDetails ?? {}), willRespawn: false }
        enemy.raid = raid.n
        const scale = hpScale * (boss ? roster.bossHp : 1)
        if(typeof enemy.maxHp === "number"){ enemy.maxHp = Math.round(enemy.maxHp * scale); enemy.hp = enemy.maxHp }
        if(boss){
            enemy.raidBoss = true
            enemy.dn = roster.bossDn
            enemy.modelScale = (enemy.modelScale ?? 1) * BOSS_SCALE
            if(typeof enemy.bodyWidenes === "number") enemy.bodyWidenes *= 1.15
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
    raid.total = list.length
    raid.spawned = true
    hooks.addEnemies(list)
    say(`#${raid.n} ${raid.theme} wakes for ${raiders}: ${list.length} monsters over ${spots.length} chambers (hp x${hpScale.toFixed(2)})`)
    toRaid(raid, "raid-progress", { n: raid.n, kills: 0, total: raid.total, bossDown: false, woke: true, raiders, bossId: raid.bossId })
}

/** index.ts applyDamageToEnemy: a monster died - if it was a raid's, the raid counts it. */
export function raidOnEnemyKilled(enemy: any, killerOwner: string){
    const raid = typeof enemy?.raid === "number" ? live.get(enemy.raid) : undefined
    if(!raid || raid.over) return
    raid.kills++
    const killer = [...raid.members.values()].find(m => m.owner === killerOwner)
    if(killer) killer.kills++
    if(enemy._id === raid.bossId || enemy.raidBoss) raid.bossDown = true
    toRaid(raid, "raid-progress", { n: raid.n, kills: raid.kills, total: raid.total, bossDown: raid.bossDown, by: killer?.name ?? null, boss: !!enemy.raidBoss })
    // cleared: the master dead and the cave all but empty - one monster nobody can find or reach
    // (it's the clients' rock, not the server's) must not hold the whole raid to the clock
    if(raid.bossDown && raid.kills >= Math.ceil(raid.total * CLEARED_SHARE)) finish(raid, "cleared")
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
                arrived: arrivedCount(mine), expected: mine.members.size, wakeAt: mine.spawned ? null : mine.wakeAt, bossId: mine.bossId, raiders: mine.raiders } : null,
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
        muster.set(socket.id, { socketId: socket.id, owner, name, lvl: Math.max(1, Math.min(999, Math.floor(Number(me?.lvl ?? data?.lvl) || 1))) })
        hooks.io.emit("raid-roster", { n: musterFor, signed: rosterOf() })
        socket.emit("raid-state", state())
    })

    safeOn(socket, "raid-layout", data => {
        const raid = live.get(Number(data?.n))
        if(!raid || raid.over || raid.spawned || raid.layout || !raid.members.has(socket.id)) return
        const spots = (Array.isArray(data?.spots) ? data.spots : [])
            // r: how far round the spot there's floor (1.2 - 4.5 m; a tunnel is narrow)
            .map((s: any) => ({ x: Number(s?.x), y: Number(s?.y), z: Number(s?.z), r: Math.max(1.2, Math.min(4.5, Number(s?.r) || 2)) }))
            .filter((s: any) => [s.x, s.y, s.z].every(v => Number.isFinite(v) && Math.abs(v) <= SPOT_BOUND))
            .slice(0, MAX_SPOTS)
        if(spots.length < 2) return
        // kept until the cave wakes (tick) - or now, if its time has already come
        raid.layout = spots
        if(raid.wakeAt != null && nowMs() >= raid.wakeAt) spawn(raid, spots)
    })

    safeOn(socket, "raid-leave", () => {
        const raid = raidOfSocket(socket.id)
        if(!raid) return
        raid.members.delete(socket.id)
        if(!raid.members.size) return finish(raid, "empty")
        gather(raid)
    })
}
