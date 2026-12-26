// COMPANIONS - someone at your side. The client's dev "g" key
// (controllers/inputMovement.js -> "spawn-bot-near-me", index.ts) calls one up
// beside whoever pressed it, sworn to them:
//
//   - a random vessel, a random calling - sword, spear, axe, hammer or staff -
//     and a level from 20 to 30
//   - a FULL set of plate in ONE metal: a helm (any of the seven), a chest
//     (Knight's Scale or Light Armor), pauldrons, gauntlets, kneeguards - all
//     the same of the eleven armour metals (client castles/castleWares.js
//     ARMOR_METALS: iron .. black). There is no phoenix plate - Phoenix
//     crystal is an ore for blades only. Leather boots, the only boots there
//     are. Its weapon is forged of the same metal (a staff is the Wanderer's
//     Staff - the only staff modelled)
//
// It lives in index.ts's `players` (every client draws it with the same
// createCharacter() a player gets) and `bots` (tcp is the authority for its
// hp - it has no client of its own), under the bot_ id prefix the economy,
// the watch and everything else already treat as "not a person". Its kills
// never pay (admin/economy.ts skips bot_ killers); its owner's client takes
// the exp and loot of what it kills (client createEnemy.js enemyIsHit).
//
// What it does - a player's habits, not npcBrain.ts's wanderer:
//   - keeps a spot behind its owner's shoulder at their own pace (a walk
//     when they walk, a run when they run, flat out at a dev sprint), follows
//     the way they walked when the straight way is blocked, and rejoins them
//     in a puff of smoke when it is left far behind
//   - fights what is on its owner first, then what is on it, then what its
//     owner is hitting or swinging at; never chases a fight far from them
//   - melee: in on the far side from its owner, a three-swing chain at its
//     weapon's pace (the third the heavy one: an axe's cleaves, a spear's
//     runs through to the one behind, a hammer's dazes), a step back or
//     aside between chains, a leap, a dash or a running thrust to close
//   - sees blows coming (index.ts's enemyWillAttack asks it first): rolls
//     out of them or takes them on its guard - and answers a blocked blow
//     with one of its own
//   - pulls a monster off its owner when they are hurt
//   - a staff: keeps back behind its owner, bolts from range, rolls away from
//     anything that gets in close, and mends its owner's wounds when they run
//     low (their own client reports them - "companion-owner-vitals")
//   - between fights: sheathes, gets its breath back, kneels by its owner
//     when they sit or rest, and says a word now and then - to its owner only
//
// Client side: client/src/npc/companion.js (its movement, moves, hp bar).

export type CompanionKind = "sword" | "spear" | "axe" | "hammer" | "staff"
export const COMPANION_KINDS: CompanionKind[] = ["sword", "spear", "axe", "hammer", "staff"]

// ── the gear ──────────────────────────────────────────────────────────────────
// client castles/castleWares.js ARMOR_METALS (hand-copied; keep in step)
const ARMOR_METALS: Record<string, { prefix: string, rarity: string, defMult: number, resMult: number, priceMult: number }> = {
    iron:        { prefix: "Iron",        rarity: "common",    defMult: 1.0,  resMult: 1.0, priceMult: 1 },
    bronze:      { prefix: "Bronze",      rarity: "common",    defMult: 1.05, resMult: 1.0, priceMult: 1.2 },
    steel:       { prefix: "Steel",       rarity: "uncommon",  defMult: 1.25, resMult: 1.1, priceMult: 1.8 },
    silver:      { prefix: "Silver",      rarity: "uncommon",  defMult: 1.2,  resMult: 1.6, priceMult: 2.4 },
    gold:        { prefix: "Gold",        rarity: "rare",      defMult: 1.3,  resMult: 1.5, priceMult: 3.5 },
    ruby:        { prefix: "Ruby",        rarity: "rare",      defMult: 1.5,  resMult: 1.5, priceMult: 4.5 },
    mythril:     { prefix: "Mythril",     rarity: "epic",      defMult: 1.8,  resMult: 2.0, priceMult: 7 },
    emerald:     { prefix: "Emerald",     rarity: "epic",      defMult: 1.9,  resMult: 1.9, priceMult: 8 },
    adamantine:  { prefix: "Adamantine",  rarity: "epic",      defMult: 2.2,  resMult: 1.8, priceMult: 9 },
    dragonscale: { prefix: "Dragonscale", rarity: "legendary", defMult: 2.6,  resMult: 2.4, priceMult: 14 },
    black:       { prefix: "Black",       rarity: "mythic",    defMult: 3.0,  resMult: 3.0, priceMult: 20 },
}
export const COMPANION_METALS = Object.keys(ARMOR_METALS)

type Tplate = { name: string, dn: string, itemType: string, def: number, resistance: number, price: number, modelName?: string, hairVisible?: boolean }
// client castles/castleWares.js PLATE (hand-copied; keep in step)
const PLATE: Record<string, Tplate> = {
    knightscale: { name: "knightscale", dn: "Knight's Scale", itemType: "armor", def: 20, resistance: 10, price: 45 },
    lightarmor:  { name: "lightarmor", dn: "Light Armor", itemType: "armor", def: 10, resistance: 5, price: 30 },
    ironpaul:    { name: "ironpaul", dn: "Pauldron", itemType: "pauldron", def: 20, resistance: 0, price: 30 },
    dragonarm:   { name: "dragonarm", dn: "Dragon Pauldron", itemType: "pauldron", def: 24, resistance: 8, price: 38 },
    gauntler:    { name: "gauntler", dn: "Gauntlet", itemType: "gauntlet", def: 20, resistance: 10, price: 22 },
    braveknee:   { name: "braveknee", dn: "Brave Kneeguard", itemType: "kneearmor", def: 12, resistance: 6, price: 26 },
    ironjaw:     { name: "ironjaw", modelName: "ironjaw", dn: "Knight's Helm III", itemType: "helmet", def: 20, resistance: 10, price: 35 },
    orionhelm:   { name: "orionhelm", modelName: "orionhelm", dn: "Orion Helm", itemType: "helmet", def: 20, resistance: 10, price: 32 },
    ironmask:    { name: "ironmask", modelName: "ironmask", dn: "Mask", itemType: "helmet", def: 12, resistance: 5, price: 25, hairVisible: true },
    kraunmask:   { name: "kraunmask", modelName: "kraunmask", dn: "Kraun Mask", itemType: "helmet", def: 18, resistance: 8, price: 30, hairVisible: true },
    darkhelm:    { name: "darkhelm", modelName: "darkhelm", dn: "Dark Helm", itemType: "helmet", def: 24, resistance: 12, price: 40 },
    lonewolfhelm: { name: "lonewolfhelm", modelName: "lonewolfhelm", dn: "Lone Wolf Helm", itemType: "helmet", def: 26, resistance: 13, price: 44 },
    dragonkin:   { name: "dragonkin", modelName: "dragonkin", dn: "Dragonkin Helm", itemType: "helmet", def: 28, resistance: 14, price: 48 },
}
const HELMETS = ["ironjaw", "orionhelm", "ironmask", "kraunmask", "darkhelm", "lonewolfhelm", "dragonkin"]
const CHESTS = ["knightscale", "lightarmor"]
const PAULDRONS = ["ironpaul", "dragonarm"]

// client castles/castleWares.js WEAPON_METALS - a sword's [damage, bronze, rarity] in each metal
const WEAPON_METALS: Record<string, [number, number, string]> = {
    iron:       [18, 70, "common"],
    bronze:     [20, 90, "common"],
    steel:      [24, 140, "uncommon"],
    silver:     [29, 360, "rare"],
    gold:       [31, 410, "rare"],
    ruby:       [35, 500, "rare"],
    mythril:    [41, 740, "epic"],
    emerald:    [43, 790, "epic"],
    adamantine: [47, 860, "epic"],
    dragonscale: [54, 1400, "legendary"],
    black:      [58, 1800, "mythic"],
}
// client castles/castleWares.js WEAPON_KINDS - the part meshes each kind has
// (createweapon.js) and what it adds. Gold fittings on the rarest metals.
const WEAPON_KINDS: Record<string, { dn: string, dmg: number, price: number, parts: (m: string, trim: string) => any }> = {
    sword:  { dn: "Sword",  dmg: 0, price: 1,    parts: (m, trim) => ({ bladeRarity: "rare1", guardRarity: "rare1", handleRarity: "rare1", pommelRarity: "rare1", bladeColor: m, guardColor: trim, handleColor: "leather", pommelColor: trim }) },
    spear:  { dn: "Spear",  dmg: 4, price: 1.05, parts: (m, trim) => ({ bladeRarity: "rare1", guardRarity: "rare1", handleRarity: "rare1", pommelRarity: "rare1", bladeColor: m, guardColor: trim, handleColor: "wood", pommelColor: trim }) },
    hammer: { dn: "Hammer", dmg: 8, price: 1.15, parts: m => ({ bladeRarity: "common1", handleRarity: "common1", bladeColor: m, handleColor: "wood" }) },
    axe:    { dn: "Axe",    dmg: 2, price: 0.95, parts: (m, trim) => ({ bladeRarity: "common1", guardRarity: "common1", handleRarity: "common1", bladeColor: m, guardColor: trim, handleColor: "wood" }) },
}
// client staticRecources/weaponEffects.js - every weapon bashes on a critical;
// a hammer's bash and stun come from its head
const BASH_ON_CRITICAL = { effectName: "bash", distanceKnockback: 4, triggerWhen: "critical", particlesystem: null, texture: null }
const STUN_ON_CRITICAL = { effectName: "stun", stunDuration: 1.5, triggerWhen: "critical", particlesystem: null, texture: null }
const HAMMER_HEADS: Record<string, { distanceKnockback: number, stunDuration: number }> = {
    plain:      { distanceKnockback: 1, stunDuration: 0 },
    adamantine: { distanceKnockback: 4, stunDuration: 2 },
}

const rand = (min: number, max: number) => min + Math.random() * (max - min)
const randInt = (min: number, max: number) => Math.floor(rand(min, max + 1))
const pickOne = <T>(arr: T[]): T => arr[Math.floor(Math.random() * arr.length)]
const round2 = (n: number) => Math.round(n * 100) / 100
const itemId = () => `cmp-${Math.random().toString(36).slice(2, 10)}${Date.now().toString(36).slice(-4)}`

function platePiece(pieceName: string, metal: string){
    const piece = PLATE[pieceName], tier = ARMOR_METALS[metal]
    return {
        itemId: itemId(),
        name: piece.name,
        modelName: piece.modelName,
        dn: `${tier.prefix} ${piece.dn}`,
        itemCateg: "equipable",
        itemType: piece.itemType,
        weaponType: undefined,
        equipAbilities: {
            dmg: 0,
            def: Math.round(piece.def * tier.defMult),
            resistance: Math.round(piece.resistance * tier.resMult),
            magicDmg: 0, plusStr: 0, plusDex: 0, plusInt: 0,
        },
        consumeAbilities: { plusHp: 0, plusMp: 0, plusSp: 0, plusDmg: 0, plusSpd: 0 },
        equiped: true,
        soulFeed: 0,
        isEnhanceAble: true,
        enhancedLevel: 0,
        slots: [],
        durability: { current: 100, max: 100 },
        price: { coinType: "bronze", pieces: Math.round(piece.price * tier.priceMult) },
        qnty: 1,
        desc: undefined,
        rarity: tier.rarity,
        metalColor: metal,
        hairVisible: piece.hairVisible,
    }
}

function weaponOf(kind: CompanionKind, metal: string){
    if(kind === "staff"){
        // client charactersystem/inventory.js's wanderersstaff - staff_wood is
        // the only staff mesh there is (createweapon.js createWholeMeshWeapon)
        return {
            itemId: itemId(),
            name: "wanderersstaff",
            dn: "Wanderer's Staff",
            itemCateg: "equipable",
            itemType: "weapon",
            weaponType: "staff",
            effectsWhenHit: [{ ...BASH_ON_CRITICAL }],
            equipAbilities: { dmg: 10, def: 0, magicDmg: 12, plusStr: 0, plusDex: 0, plusInt: 0 },
            consumeAbilities: { plusHp: 0, plusMp: 0, plusSp: 0, plusDmg: 0, plusSpd: 0 },
            equiped: true,
            soulFeed: 0,
            isEnhanceAble: true,
            enhancedLevel: 0,
            slots: [],
            durability: { current: 100, max: 100 },
            price: { coinType: "bronze", pieces: 12 },
            qnty: 1,
            desc: "Wanderer's Staff, a simple staff carved whole from a single piece of wood.",
            rarity: "common",
            parts: { handleColor: "wood" },
        }
    }
    const [dmg, bronze, rarity] = WEAPON_METALS[metal] ?? WEAPON_METALS.iron
    const def = WEAPON_KINDS[kind]
    const trim = ["gold", "adamantine", "dragonscale", "black"].includes(metal) ? "gold" : "iron"
    const parts = def.parts(metal, trim)
    let effectsWhenHit: any[] = [{ ...BASH_ON_CRITICAL }]
    if(kind === "hammer"){
        const head = HAMMER_HEADS[metal] ?? HAMMER_HEADS.plain
        effectsWhenHit = [{ ...BASH_ON_CRITICAL, distanceKnockback: head.distanceKnockback }]
        if(head.stunDuration > 0) effectsWhenHit.push({ ...STUN_ON_CRITICAL, stunDuration: head.stunDuration })
    }
    const tier = ARMOR_METALS[metal]?.prefix ?? "Iron"
    return {
        itemId: itemId(),
        // the model is cached by name (createcharacter.js equipSword) - one name per look
        name: `companion_${kind}_${metal}`,
        dn: `${tier} ${def.dn}`,
        itemCateg: "equipable",
        itemType: "weapon",
        weaponType: kind,
        effectsWhenHit,
        equipAbilities: { dmg: dmg + def.dmg, def: 0, magicDmg: 0, plusStr: 0, plusDex: 0, plusInt: 0 },
        consumeAbilities: { plusHp: 0, plusMp: 0, plusSpd: 0, plusSp: 0, plusDmg: 0 },
        equiped: true,
        soulFeed: 0,
        isEnhanceAble: true,
        enhancedLevel: 0,
        slots: [],
        durability: { current: 100, max: 100 },
        price: { coinType: "bronze", pieces: Math.round(bronze * def.price) },
        qnty: 1,
        desc: `${tier}, forged for the one who carries it.`,
        rarity,
        parts,
    }
}

export type CompanionLoadout = {
    kind: CompanionKind
    metal: string
    lvl: number
    items: any[]
    weapon: any
    maxHp: number
    maxExp: number
}

export const companionMaxHp = (lvl: number) => 500 + lvl * 45
const companionMaxExp = (lvl: number) => 6 + lvl

/** A calling, a level and a full set in one metal - all rolled. */
export function buildCompanionLoadout(): CompanionLoadout {
    const kind = pickOne(COMPANION_KINDS)
    const metal = pickOne(COMPANION_METALS)
    const lvl = randInt(20, 30)
    const weapon = weaponOf(kind, metal)
    const items = [
        platePiece(pickOne(HELMETS), metal),
        platePiece(pickOne(CHESTS), metal),
        platePiece(pickOne(PAULDRONS), metal),
        platePiece("gauntler", metal),
        platePiece("braveknee", metal),
        {
            itemId: itemId(),
            name: "leatherboots",
            modelName: undefined,
            dn: "Leather Boots",
            itemCateg: "equipable",
            itemType: "boots",
            weaponType: undefined,
            equipAbilities: { dmg: 0, def: 0, resistance: 5, magicDmg: 0, plusStr: 0, plusDex: 0, plusInt: 0 },
            consumeAbilities: { plusHp: 0, plusMp: 0, plusSp: 0, plusDmg: 0, plusSpd: 0 },
            equiped: true,
            soulFeed: 0,
            isEnhanceAble: true,
            enhancedLevel: 0,
            slots: [],
            durability: { current: 100, max: 100 },
            price: { coinType: "bronze", pieces: 9 },
            qnty: 1,
            rarity: "common",
            metalColor: undefined,
        },
        weapon,
    ]
    return { kind, metal, lvl, items, weapon, maxHp: companionMaxHp(lvl), maxExp: companionMaxExp(lvl) }
}

// ── how each calling fights ──────────────────────────────────────────────────
type Swing = { clip: string, lenMs: number, impactAt: number, mult: number }
type Style = {
    // how far its blow carries past a monster's edge
    reach: number
    // its swings' pace: attack()'s clip speed is 0.8 + atkSpd (attackingSystem.js)
    speed: number
    // chances to roll out of / take on its guard a blow it sees coming
    dodge: number
    block: number
    crit: number
    // how hard its blow shoves (client staticRecources/enemyMass.js KIND_FORCE)
    force: number
    // how it closes the distance
    closer: "dash" | "charge" | "leap" | null
    combo: Swing[]
}
// Clip lengths are avatar.glb's; impactAt is where hand.R moves fastest, by
// forward kinematics (the method client charactersystem/meleeCombat.js
// IMPACT_AT was measured with, less its ~0.03 high read)
const SWORD: Swing[] = [
    { clip: "swordattack1", lenMs: 1042, impactAt: 0.26, mult: 1.0 },
    { clip: "swordattack2", lenMs: 833, impactAt: 0.32, mult: 1.1 },
    { clip: "swordattack3", lenMs: 1583, impactAt: 0.32, mult: 1.45 },
]
const SPEAR: Swing[] = [
    { clip: "spearattack1", lenMs: 1250, impactAt: 0.26, mult: 1.0 },
    { clip: "spearattack2", lenMs: 1042, impactAt: 0.29, mult: 1.1 },
    { clip: "spearattack3", lenMs: 1917, impactAt: 0.46, mult: 1.5 },
]
const AXE: Swing[] = [
    { clip: "axeattack1", lenMs: 833, impactAt: 0.33, mult: 1.0 },
    { clip: "axeattack2", lenMs: 625, impactAt: 0.34, mult: 1.05 },
    { clip: "axeattack3", lenMs: 958, impactAt: 0.31, mult: 1.4 },
]
const HAMMER: Swing[] = [
    { clip: "axeattack1", lenMs: 833, impactAt: 0.33, mult: 1.0 },
    { clip: "axeattack2", lenMs: 625, impactAt: 0.34, mult: 1.1 },
    { clip: "axeattack3", lenMs: 958, impactAt: 0.31, mult: 1.55 },
]
const STAFF: Swing[] = [
    { clip: "staffattack1", lenMs: 1042, impactAt: 0.29, mult: 1.0 },
    { clip: "staffattack2", lenMs: 1083, impactAt: 0.23, mult: 1.0 },
]
const STYLES: Record<CompanionKind, Style> = {
    sword:  { reach: 1.9,  speed: 1.05, dodge: 0.18, block: 0.38, crit: 0.15, force: 0.95, closer: "dash",   combo: SWORD },
    spear:  { reach: 2.6,  speed: 1.0,  dodge: 0.22, block: 0.30, crit: 0.14, force: 1.0,  closer: "charge", combo: SPEAR },
    axe:    { reach: 1.8,  speed: 1.0,  dodge: 0.16, block: 0.28, crit: 0.16, force: 1.15, closer: "leap",   combo: AXE },
    hammer: { reach: 1.95, speed: 0.88, dodge: 0.10, block: 0.26, crit: 0.14, force: 1.37, closer: "leap",   combo: HAMMER },
    staff:  { reach: 1.7,  speed: 1.0,  dodge: 0.34, block: 0.10, crit: 0.10, force: 1.0,  closer: null,     combo: STAFF },
}

// ── its pace and its judgement ───────────────────────────────────────────────
const TICK_MS = 100
const DECIDE_MS = 300
// following its owner
const FOLLOW = {
    // how far behind them it keeps, by calling (a staff stands further back)
    melee: 2.3,
    staff: 3.1,
    // off their heading: behind, to one side (radians)
    sideAngle: 2.45,
    // close enough to its spot to stop
    arrive: 0.45,
    walk: 1.25,
    run: 4.2,
    // the dev sprint is 12 (inputMovement.js devSpeed)
    max: 13.5,
    // extra pace for every metre it is behind its spot
    catchUp: 1.6,
    // ...and how much past its owner's own pace it may go for every metre behind
    sprintPerM: 0.6,
    // the most it runs to a spot its owner is standing at
    stoppedMax: 10,
    // further than this from them, it rejoins them in a puff of smoke
    rejoin: 38,
    rejoinCooldownMs: 3000,
    // a breadcrumb every this many metres they walk - the way round what's in the way
    crumb: 0.8,
    crumbs: 80,
}
const COMBAT = {
    // monsters this close to its owner (or to itself) are its business
    fromOwner: 16,
    fromSelf: 11,
    // it lets a fight go this far from its owner
    leash: 26,
    // a new target has to score this much better than the one it's on
    stickiness: 25,
    run: 4.4,
    // sideways or backing off, eyes on it (inputMovement.js: half a sprint)
    strafe: 2.4,
    // its owner swinging or casting this recently counts as "in a fight"
    ownerFightingMs: 6000,
    // what its owner hits counts as an order this long
    orderMs: 9000,
    // how long after the last fight it keeps its weapon out
    sheatheAfterMs: 6500,
}
// blows it sees coming (enemyWillAttack)
const GUARD = {
    keep: 0.15,
    blockMs: 750,
    blockCooldownMs: 1600,
    dodgeMs: 450,
    dodgeDist: 2.3,
    dodgeCooldownMs: 2800,
    invulnMs: 520,
    // answering a blocked blow: this long before the guard would come down
    counterLeadMs: 150,
    counterMult: 1.3,
}
const CLOSERS = {
    dash:   { min: 3.2, max: 8.5, durationMs: 520, mult: 1.5, clip: "dashstrike" },
    charge: { min: 3.2, max: 8.5, durationMs: 560, mult: 1.45, clip: "running_spear1", impactAt: 0.25, clipMs: 625 },
    leap:   { min: 3.4, max: 8.0, durationMs: 800, mult: 1.6, clip: "weaponjumpattack" },
    chance: 0.55,
    cooldownMs: [7000, 10500] as [number, number],
    retryMs: 1200,
}
const HAMMER_SLAM = { mult: 1.9, stunSeconds: 1.6 }
const STEP = { chance: 0.55, back: 1.4, side: 1.5, durationMs: 430 }
// a staff's spells
const CAST = { range: 13, near: 6.5, far: 10.5, cooldownMs: [650, 1250] as [number, number], tooClose: 3.0 }
const HEAL = { ownerBelow: 0.55, ownerShare: 0.22, ownerPerLvl: 3, ownerCooldownMs: 9000, range: 16, castMs: 1100, landMs: 950,
    // all but gone: a quick word, not the whole rite
    urgentBelow: 0.3, urgentCastMs: 600, urgentLandMs: 380 }
// a staff's bolt is two or three seconds stood still with its hands full - with a monster on its
// owner it won't stand there that long: the same bolt, hurried, at less force, so it's free to
// mend them before the next blow lands
const HURRIED = { castShare: 0.5, minMs: 900, dmgShare: 0.65, ownerHurtBelow: 0.7 }
const SELF_HEAL = { below: 0.45, share: 0.28, cooldownMs: 14000, castMs: 1100, landMs: 900 }
const SECOND_WIND = { below: 0.35, share: 0.3, cooldownMs: 45000, castMs: 1000, landMs: 800 }
const TAUNT = { ownerBelow: 0.5, cooldownMs: 9000, chance: 0.2, chanceCooldownMs: 12000 }
// its breath back out of a fight
const REGEN = { afterMs: 5000, perSecond: 0.03 }
const BODY_PAD = 0.45

type Vec = { x: number, z: number }
type Obstacle = { x: number, z: number, radius: number }
// element: a bolt's own ("fire") - a monster that drinks it is healed by it (genenemy.ts absorbs)
export type CompanionHit = { isCritical: boolean, isPhysical: boolean, effectsWhenHit?: any[], weaponType: string, element?: string }
type Target = { kind: "enemy" | "undead", id: string, x: number, z: number, radius: number, hp: number, maxHp: number, raw: any }

/** What a companion needs of the world, handed in by index.ts. */
export type CompanionWorld = {
    // its owner's entry in index.ts's players (pos, dirTarg, mode, _moving, currentPlace), or null while they're gone
    owner: () => any | null
    // the monsters in its place, as tcp has them (tcpEnemies)
    enemies: () => any[]
    // the fog's undead standing in its place (recources/undead.ts list()), [] elsewhere
    undead: () => any[]
    obstacles: () => Obstacle[]
    // a blow or a bolt on a monster: tcp's own applyDamageToEnemy - true when it killed it
    hitEnemy: (enemyId: string, dmg: number, hit: CompanionHit) => boolean
    hitUndead: (undeadOwner: string, dmg: number, hit: CompanionHit) => void
    // the monster turns on it (a taunt)
    pullAggro: (enemyId: string) => void
    // dazed a while (a hammer's slam) - index.ts's enemy bind, shape "stun"
    stunEnemy: (enemyId: string, seconds: number) => void
    // its words - to its owner only
    say: (text: string) => void
    // mending its owner: their own client takes it (their hp lives there)
    healOwner: (amount: number, from: Vec) => void
    // a swing the fog's undead may roll out of (undead.ts onPlayerSwing)
    swingSeen: (pos: Vec, dirTarg: Vec, animName: string) => void
    // index.ts's BOT_CAST_SKILLS and BOT_CASTER_STATS
    castSkills: any[]
    casterStats: any
}

// every companion's events go out through this (index.ts's io.emit)
let emitAll: (event: string, data: any) => void = () => {}
export function initCompanions(emit: (event: string, data: any) => void){
    emitAll = emit
}

// ── its words ────────────────────────────────────────────────────────────────
// Short, and only now and then (LINE_GAP_MS between any two, and each kind
// of line has its own longer wait) - a real player's quick chat, not a radio
const LINE_GAP_MS = 12000
const LINES: Record<string, string[]> = {
    "greet.sword": ["Steel's out and I'm yours. Lead, I'll keep your back.", "Sworn to you till you send me off. Where to?"],
    "greet.spear": ["I'll hold the reach. Whatever comes at you meets my point first.", "Point the way. Where you go, my spear goes."],
    "greet.axe": ["Show me what needs cutting down.", "Axe is sharp, arms are fresh. Lead on."],
    "greet.hammer": ["Heavy work's my trade. Show me something that needs breaking.", "I swing slow and I swing once. Lead on."],
    "greet.staff": ["I'll stand behind you and keep you on your feet. Stay where I can see you.", "Keep them busy up front. I'll do the rest from back here."],
    "greet.skeleton": ["Bones don't tire, so set whatever pace you like."],
    "greet.treebody": ["Bark mends slow. Keep the fire off me if you can."],
    "engage.melee": ["Got its flank.", "Going round the other side of it.", "Keep it looking at you."],
    "engage.staff": ["Hold it there, I'm casting.", "Keep it busy up front."],
    "heal": ["Hold still, I'm closing that.", "You're bleeding a lot. Mending it."],
    "taunt": ["Hey! Me. Not them.", "Over here - leave them be."],
    "hurt": ["I'm cut up - give me a moment.", "Not much left in me. Careful."],
    "bigkill": ["That one'll be a story at the Shelter tonight.", "Heavy one. Glad it's down."],
    "levelup": ["Feeling quicker. That's level {lvl}.", "Level {lvl}. The plate feels lighter already."],
    "ownerdown": ["Get up... come on, get up.", "No. Not like this."],
    "idle": [
        "Crown in the north, gold in the east, fire in the south, the eye in the west. My mother made me say it every night.",
        "Seryth's eye is on us again. I swear it follows.",
        "Quiet. I don't trust quiet out here.",
        "They call us Hollow. Funny - I've never felt so full of somewhere to be.",
    ],
    "death": ["Tell the Shelter I held...", "Bury me facing Vael..."],
    "farewell": ["Road's yours from here. Call if it turns ugly.", "Go well. Mind your back without me."],
}
const LINE_COOLDOWN_MS: Record<string, number> = {
    engage: 45000, heal: 30000, taunt: 30000, hurt: 40000, bigkill: 30000, idle: 240000,
}

// ── the brain ────────────────────────────────────────────────────────────────
const brains = new Set<CompanionBrain>()
let loop: ReturnType<typeof setInterval> | null = null
function ensureLoop(){
    if(loop) return
    loop = setInterval(() => {
        if(!brains.size){ clearInterval(loop!); loop = null; return }
        const now = Date.now()
        const moves: any[] = []
        brains.forEach(brain => {
            try { brain.tick(now, moves) } catch(err){ console.error("[companion] tick failed", err) }
        })
        if(moves.length) emitAll("companion-moves", { moves })
    }, TICK_MS)
}

const angleDiff = (a: number, b: number) => {
    let d = a - b
    while(d > Math.PI) d -= Math.PI * 2
    while(d < -Math.PI) d += Math.PI * 2
    return d
}
const dist = (ax: number, az: number, bx: number, bz: number) => Math.hypot(bx - ax, bz - az)

// the first obstacle on the line a -> b (circles grown by pad), or null
function blockerOn(ax: number, az: number, bx: number, bz: number, obstacles: Obstacle[], pad: number): Obstacle | null {
    const dx = bx - ax, dz = bz - az
    const len2 = dx * dx + dz * dz
    for(const o of obstacles){
        const r = o.radius + pad
        let t = len2 > 0 ? ((o.x - ax) * dx + (o.z - az) * dz) / len2 : 0
        t = Math.max(0, Math.min(1, t))
        const cx = ax + dx * t - o.x, cz = az + dz * t - o.z
        if(cx * cx + cz * cz < r * r) return o
    }
    return null
}

type Mode = "idle" | "fighting" | "casting" | "resting"
const MODE_CODE: Record<Mode, number> = { idle: 0, fighting: 1, casting: 2, resting: 3 }
const STRAFE_CODE = { none: 0, left: 1, right: 2, back: 3 }

export class CompanionBrain {
    readonly id: string
    readonly ownerId: string
    readonly kind: CompanionKind
    readonly style: Style
    alive = true

    private player: any
    private world: CompanionWorld
    private weapon: any
    private metal: string
    private x: number
    private z: number
    private yaw = 0
    private speed = 0
    private moving = false
    private run = false
    private strafe = 0
    private mode: Mode = "idle"
    private sent = { m: 0, md: 0, st: 0, r: 0, yaw: 0 }
    private busyUntil = 0
    // standing for its greeting till then - unless its owner sets off (tick)
    private greetingUntil = 0
    // bumped by a teleport, a rejoin or its leaving - drops anything still waiting to land
    private gen = 0
    private nextDecisionAt = 0

    // its owner
    private side = Math.random() < 0.5 ? 1 : -1
    private ownerSpeed = 0
    private ownerHeading = 0
    private lastOwner: { x: number, z: number, at: number } | null = null
    private trail: Vec[] = []
    private ownerVitals: { hp: number, maxHp: number, at: number } | null = null
    private ownerFightingAt = 0
    private order: { id: string, at: number } | null = null
    private nextRejoinAt = 0
    private ownerWasDown = false

    // fighting
    private target: Target | null = null
    private flank = rand(-0.55, 0.55)
    private combo = 0
    private nextSwingAt = 0
    private nextCloserAt = 0
    private nextBlockAt = 0
    private nextDodgeAt = 0
    private invulnUntil = 0
    private blockingUntil = 0
    private swingingUntil = 0
    private nextTauntAt = 0
    private nextCastAt = 0
    private nextHealAt = 0
    private nextSelfHealAt = 0
    private nextSecondWindAt = 0
    private lastFightAt = 0
    private lastHurtAt = 0
    private drawn = false
    private hotbar: any[] = []
    private nextSpell = 0
    // it knows a blow when it sees it again: blows from one monster in a row
    private read: { id: string, count: number, at: number } | null = null

    // its words
    private lastLineAt = 0
    private lineAt: Record<string, number> = {}
    private nextIdleLineAt = Date.now() + rand(150000, 300000)
    private lastHpSentAt = 0
    private hpDirty = false
    private obstacles: Obstacle[] = []
    private idleSince = Date.now()
    private nextGlanceAt = Date.now() + rand(6000, 12000)
    private glanceUntil = 0
    private glanceYaw = 0

    constructor(player: any, ownerId: string, kind: CompanionKind, metal: string, world: CompanionWorld){
        this.player = player
        this.id = player.owner
        this.ownerId = ownerId
        this.kind = kind
        this.metal = metal
        this.style = STYLES[kind]
        this.world = world
        this.weapon = player.items?.find((itm: any) => itm.itemType === "weapon" && itm.equiped)
        this.x = player.pos.x
        this.z = player.pos.z
        this.yaw = player.dirYaw ?? 0
        if(kind === "staff"){
            // two or three of the bolts it knows, its own for life
            const spells = [...(world.castSkills ?? [])].sort(() => Math.random() - 0.5)
            this.hotbar = spells.slice(0, randInt(2, 3))
        }
        brains.add(this)
        ensureLoop()
    }

    // ── what index.ts calls (npcBrain.ts's Brain shape) ──
    updateObstacles(list: Obstacle[]){ this.obstacles = Array.isArray(list) ? list : [] }
    // a companion is sworn for life: dismissed, it leaves (index.ts removes it)
    setFollowOwner(_ownerId: string | null){}
    // its owner hit this monster - an order
    commandAttack(enemyId: string){
        if(!enemyId) return
        this.order = { id: enemyId, at: Date.now() }
        this.ownerFightingAt = Date.now()
    }
    notifyAttackedBy(_attackerId: string){}
    notifyDamaged(){
        const now = Date.now()
        this.lastHurtAt = now
        this.lastFightAt = now
        this.pushHp(true)
        const hp = this.player.hp ?? 0
        if(hp <= 0){
            this.say("death", true)
            return
        }
        if(hp < (this.player.maxHp ?? 1) * 0.3) this.say("hurt")
    }
    teleport(x: number, z: number){
        this.gen++
        this.x = x
        this.z = z
        this.player.pos.x = x
        this.player.pos.z = z
        this.target = null
        this.trail = []
        this.lastOwner = null
        this.busyUntil = 0
        this.moving = false
        this.sent.m = -1
    }
    pause(){}
    resume(){}
    destroy(){
        this.alive = false
        this.gen++
        brains.delete(this)
    }

    // ── what index.ts tells it ──
    /** Its owner's own hp, from their client. */
    setOwnerVitals(hp: number, maxHp: number){
        if(!(maxHp > 0) || !Number.isFinite(hp)) return
        this.ownerVitals = { hp: Math.max(0, hp), maxHp, at: Date.now() }
    }
    /** Its owner swung or cast - they're in a fight. */
    noteOwnerAttack(){ this.ownerFightingAt = Date.now() }
    /** Its owner fell. */
    noteOwnerDied(){
        this.ownerWasDown = true
        this.say("ownerdown", true)
        // whatever felled them is still about: that comes first (waitForOwner kneels after)
        if(this.liveTarget()) return
        this.target = null
        this.setMode("resting")
    }
    // just called up: a word and a nod to its owner, once every screen has its body
    greet(vessel: string){
        const line = this.pickLine(`greet.${this.kind}`)
        const extra = LINES[`greet.${vessel}`] && Math.random() < 0.5 ? ` ${this.pickLine(`greet.${vessel}`)}` : ""
        this.lastLineAt = Date.now()
        this.busyUntil = Date.now() + 2600
        this.greetingUntil = this.busyUntil
        this.later(700, () => {
            const owner = this.world.owner()
            // (still standing for it - not already off after them)
            if(owner?.pos && this.greetingUntil > Date.now()) this.yaw = Math.atan2(owner.pos.x - this.x, owner.pos.z - this.z)
            // the rite it arrives by, on every screen, either way
            this.emitAction("greet", { durationMs: 1800 })
        })
        this.later(1500, () => this.world.say(line + extra))
    }
    farewell(){ this.say("farewell", true) }

    /**
     * A monster's blow on its way to it (index.ts's enemyWillAttack). It may roll
     * out of it ("evade": nothing lands) or take it on its guard ("block": a
     * little lands) - if it isn't in the middle of a swing of its own.
     */
    onIncomingBlow(enemy: any): "evade" | "block" | "hit" {
        if(!this.alive) return "hit"
        const now = Date.now()
        if(now < this.invulnUntil) return "evade"
        if(now < this.blockingUntil) return "block"
        // mid-swing (or mid-leap) - it's committed
        if(now < this.swingingUntil || now < this.busyUntil) return "hit"
        const id = enemy?._id ?? ""
        // the same monster's blows, again and again: it learns their rhythm
        const repeat = this.read && this.read.id === id && now - this.read.at < 4000
        this.read = { id, count: repeat ? this.read!.count + 1 : 1, at: now }
        const learned = Math.min(0.18, (this.read.count - 1) * 0.04)
        const roll = Math.random()
        const dodge = this.style.dodge + learned * 0.5
        const block = this.style.block + learned
        if(now >= this.nextDodgeAt && roll < dodge){
            this.dodgeFrom({ x: enemy?.x ?? this.x, z: enemy?.z ?? this.z }, now)
            return "evade"
        }
        if(now >= this.nextBlockAt && roll < dodge + block){
            this.blockFrom({ x: enemy?.x ?? this.x, z: enemy?.z ?? this.z }, enemy?._id, now)
            return "block"
        }
        return "hit"
    }
    get blockKeep(){ return GUARD.keep }

    // ── the loop ──
    tick(now: number, moves: any[]){
        if(!this.alive) return
        this.regen(now)
        if(this.hpDirty && now - this.lastHpSentAt > 1000) this.pushHp(true)

        const owner = this.world.owner()
        const ownerHere = !!owner?.pos && owner.currentPlace?.placeId === this.player.currentPlace?.placeId
        if(ownerHere) this.trackOwner(owner, now)
        if(ownerHere && this.ownerWasDown){
            this.ownerWasDown = false
            if(this.mode === "resting") this.setMode("idle")
        }
        // its greeting gives way the moment its owner sets off
        if(now < this.greetingUntil && this.ownerSpeed > 0.8){
            this.greetingUntil = 0
            this.busyUntil = 0
        }
        if(now < this.busyUntil) return

        if(now >= this.nextDecisionAt){
            this.nextDecisionAt = now + DECIDE_MS
            this.decide(ownerHere ? owner : null, now)
            if(now < this.busyUntil) return
        }

        if(this.target) this.fight(ownerHere ? owner : null, now)
        else if(ownerHere) this.follow(owner, now)
        else this.waitForOwner(now)

        this.player.pos.x = this.x
        this.player.pos.z = this.z
        this.player.dirYaw = this.yaw
        this.player.mode = this.mode
        this.player._moving = this.moving
        this.pushMove(moves)
    }

    private trackOwner(owner: any, now: number){
        const p = owner.pos
        if(this.lastOwner){
            const dt = (now - this.lastOwner.at) / 1000
            if(dt > 0.05){
                const d = dist(this.lastOwner.x, this.lastOwner.z, p.x, p.z)
                // a jump across the map (a teleport) isn't a pace
                let inst = d > 25 ? 0 : d / dt
                if(!owner._moving && d < 0.05) inst = 0
                this.ownerSpeed = this.ownerSpeed * 0.5 + inst * 0.5
                if(this.ownerSpeed < 0.08) this.ownerSpeed = 0
                if(d > 0.12 && d < 25){
                    const h = Math.atan2(p.x - this.lastOwner.x, p.z - this.lastOwner.z)
                    this.ownerHeading = this.ownerHeading + angleDiff(h, this.ownerHeading) * 0.45
                }
                this.lastOwner = { x: p.x, z: p.z, at: now }
            }
        } else this.lastOwner = { x: p.x, z: p.z, at: now }
        const last = this.trail[this.trail.length - 1]
        if(!last || dist(last.x, last.z, p.x, p.z) >= FOLLOW.crumb){
            if(last && dist(last.x, last.z, p.x, p.z) > 25) this.trail = []
            this.trail.push({ x: p.x, z: p.z })
            if(this.trail.length > FOLLOW.crumbs) this.trail.shift()
        }
    }

    // the way its owner faces: where they're going, or standing, where they look
    private ownerFacing(owner: any){
        if(this.ownerSpeed > 0.3) return this.ownerHeading
        const d = owner.dirTarg
        if(d && Number.isFinite(d.x) && Number.isFinite(d.z)){
            const fx = d.x - owner.pos.x, fz = d.z - owner.pos.z
            if(Math.hypot(fx, fz) > 0.01) return Math.atan2(fx, fz)
        }
        return this.ownerHeading
    }

    // what's in the way: what its owner's client reported (sockets/botSensor.js),
    // less what can't be solid - anything they or it stand inside, and the huge
    // spheres of whole buildings
    private solid(owner: any | null): Obstacle[] {
        const list = this.obstacles.length ? this.obstacles : (this.world.obstacles() ?? [])
        return list.filter(o => o.radius > 0.05 && o.radius < 12
            && dist(o.x, o.z, this.x, this.z) > o.radius + 0.1
            && (!owner?.pos || dist(o.x, o.z, owner.pos.x, owner.pos.z) > o.radius + 0.1))
    }

    private stepToward(gx: number, gz: number, maxStep: number, solid: Obstacle[]){
        let dx = gx - this.x, dz = gz - this.z
        const d = Math.hypot(dx, dz)
        if(d < 1e-4) return 0
        dx /= d; dz /= d
        const step = Math.min(maxStep, d)
        let nx = this.x + dx * step, nz = this.z + dz * step
        const hit = solid.find(o => dist(o.x, o.z, nx, nz) < o.radius + BODY_PAD)
        if(hit){
            // round its edge: the tangent nearest the way it wanted to go
            const ox = this.x - hit.x, oz = this.z - hit.z
            const ol = Math.hypot(ox, oz) || 1
            const t1 = { x: -oz / ol, z: ox / ol }, t2 = { x: oz / ol, z: -ox / ol }
            const t = t1.x * dx + t1.z * dz >= t2.x * dx + t2.z * dz ? t1 : t2
            nx = this.x + t.x * step
            nz = this.z + t.z * step
            const px = nx - hit.x, pz = nz - hit.z, pl = Math.hypot(px, pz) || 1
            const r = hit.radius + BODY_PAD
            if(pl < r){ nx = hit.x + px / pl * r; nz = hit.z + pz / pl * r }
        }
        const moved = dist(this.x, this.z, nx, nz)
        this.x = nx
        this.z = nz
        return moved
    }

    // ── following ──
    private follow(owner: any, now: number){
        const op = owner.pos
        const toOwner = dist(this.x, this.z, op.x, op.z)
        if(toOwner > FOLLOW.rejoin && now >= this.nextRejoinAt) return this.rejoin(owner, now)

        // sat down, resting, asleep - it takes a knee near them
        const ownerResting = owner.mode === "sitting" || owner.mode === "resting" || owner.mode === "sleeping" || !!owner.seat
        const facing = this.ownerFacing(owner)
        const back = this.kind === "staff" ? FOLLOW.staff : FOLLOW.melee
        let ang = facing + this.side * FOLLOW.sideAngle
        let slot = { x: op.x + Math.sin(ang) * back, z: op.z + Math.cos(ang) * back }
        const solid = this.solid(owner)
        // its side is in a wall or a tree: the other side
        if(solid.some(o => dist(o.x, o.z, slot.x, slot.z) < o.radius + BODY_PAD)){
            this.side = -this.side
            ang = facing + this.side * FOLLOW.sideAngle
            slot = { x: op.x + Math.sin(ang) * back, z: op.z + Math.cos(ang) * back }
        }
        // the straight way, or the way they walked
        let goal: Vec = slot
        if(blockerOn(this.x, this.z, slot.x, slot.z, solid, BODY_PAD * 0.8)){
            for(let i = this.trail.length - 1; i >= 0; i--){
                const c = this.trail[i]
                if(!blockerOn(this.x, this.z, c.x, c.z, solid, BODY_PAD * 0.8)){ goal = c; break }
            }
        }
        // never through them: round them, on its own side
        if(goal === slot && toOwner < 3.2){
            const ex = slot.x - this.x, ez = slot.z - this.z
            const el = Math.hypot(ex, ez)
            if(el > 0.5){
                const t = Math.max(0, Math.min(1, ((op.x - this.x) * ex + (op.z - this.z) * ez) / (el * el)))
                const cx = this.x + ex * t - op.x, cz = this.z + ez * t - op.z
                if(Math.hypot(cx, cz) < 0.9 && t > 0.05 && t < 0.95){
                    goal = { x: op.x + Math.sin(facing + this.side * Math.PI / 2) * 1.4, z: op.z + Math.cos(facing + this.side * Math.PI / 2) * 1.4 }
                }
            }
        }

        const gd = dist(this.x, this.z, goal.x, goal.z)
        const ownerMoving = this.ownerSpeed > 0.35 || (owner._moving && this.ownerSpeed > 0.1)
        if(!ownerMoving && gd < FOLLOW.arrive){
            this.stop()
            if(ownerResting){
                if(this.mode !== "resting"){ this.yaw = Math.atan2(op.x - this.x, op.z - this.z); this.setMode("resting") }
                return
            }
            if(this.mode === "resting") this.setMode("idle")
            this.idleLook(owner, facing, now)
            return
        }
        if(this.mode === "resting") this.setMode("idle")
        this.idleSince = now

        let spd: number
        if(ownerMoving){
            // their pace, and quicker the further back it is - well back, a flat-out
            // sprint to catch them up (it was held to half again their pace: 10 m
            // behind a running owner took it five seconds to close)
            spd = this.ownerSpeed + Math.max(0, gd - 0.6) * FOLLOW.catchUp
            spd = Math.min(spd, Math.max(this.ownerSpeed * 1.5, FOLLOW.run + 1, this.ownerSpeed + gd * FOLLOW.sprintPerM), FOLLOW.max)
            if(gd < 0.6) spd = Math.min(spd, this.ownerSpeed)
        } else {
            spd = gd > 3 ? Math.min(FOLLOW.run + Math.max(0, gd - 3) * FOLLOW.sprintPerM, FOLLOW.stoppedMax) : FOLLOW.walk
        }
        spd = Math.max(spd, 0.6)
        const heading = Math.atan2(goal.x - this.x, goal.z - this.z)
        this.moveTo(goal, spd, solid)
        if(gd > 0.15) this.yaw = this.yaw + angleDiff(heading, this.yaw) * 0.6
        this.strafe = STRAFE_CODE.none
        // weapon away once things are quiet
        if(this.drawn && now - this.lastFightAt > COMBAT.sheatheAfterMs) this.sheathe()
    }

    // standing about: watching where its owner watches, glancing round now and then
    private idleLook(owner: any, facing: number, now: number){
        if(this.drawn && now - this.lastFightAt > COMBAT.sheatheAfterMs) return this.sheathe()
        if(now >= this.nextGlanceAt){
            this.nextGlanceAt = now + rand(7000, 14000)
            this.glanceUntil = now + rand(1400, 2600)
            this.glanceYaw = rand(-1.1, 1.1)
        }
        const want = facing + (now < this.glanceUntil ? this.glanceYaw : 0)
        this.yaw = this.yaw + angleDiff(want, this.yaw) * 0.18
        if(now - this.idleSince > 20000 && now >= this.nextIdleLineAt){
            this.nextIdleLineAt = now + rand(240000, 420000)
            this.say("idle")
        }
    }

    private moveTo(goal: Vec, spd: number, solid: Obstacle[]){
        const moved = this.stepToward(goal.x, goal.z, spd * TICK_MS / 1000, solid)
        this.moving = moved > 0.005
        this.speed = this.moving ? spd : 0
        this.run = spd > 2.0
    }

    private stop(){
        this.moving = false
        this.speed = 0
        this.strafe = STRAFE_CODE.none
    }

    // its owner isn't in this place - gone through a door (index.ts brings it along), or fallen:
    // then it keeps its vigil where it stands, back on one knee once the fight's over
    private waitForOwner(now: number){
        this.stop()
        if(!this.ownerWasDown || this.mode === "resting" || now - this.lastFightAt < 1200) return
        if(this.drawn) return this.sheathe()
        this.setMode("resting")
    }

    // left far behind (a sprint it couldn't match, a door it didn't see): back at their side
    private rejoin(owner: any, now: number){
        this.nextRejoinAt = now + FOLLOW.rejoinCooldownMs
        this.gen++
        const facing = this.ownerFacing(owner)
        const ang = facing + this.side * FOLLOW.sideAngle
        const back = this.kind === "staff" ? FOLLOW.staff : FOLLOW.melee
        const to = { x: round2(owner.pos.x + Math.sin(ang) * back), z: round2(owner.pos.z + Math.cos(ang) * back) }
        const from = { x: round2(this.x), z: round2(this.z) }
        this.x = to.x
        this.z = to.z
        this.yaw = facing
        this.stop()
        this.sent.m = -1
        this.busyUntil = now + 450
        this.trail = []
        this.emitAction("blink", { from, to, toYaw: facing, vanishMs: 280 })
    }

    // ── choosing a fight ──
    private targets(owner: any | null): Target[] {
        const list: Target[] = []
        this.world.enemies().forEach(e => {
            if(!e || !(e.hp > 0) || !Number.isFinite(e.x) || !Number.isFinite(e.z)) return
            // a ghost shrugs off steel - only a staff's bolts reach it
            if(e.physicalImmune && this.kind !== "staff") return
            list.push({ kind: "enemy", id: e._id, x: e.x, z: e.z, radius: Math.max(0.4, Math.min(3, (e.bodyWidenes ?? 1) / 2)), hp: e.hp, maxHp: e.maxHp ?? e.hp, raw: e })
        })
        this.world.undead().forEach(u => {
            if(!u?.pos || !(u.hp > 0)) return
            list.push({ kind: "undead", id: u.owner, x: u.pos.x, z: u.pos.z, radius: 0.45 * (u.scale ?? 1), hp: u.hp, maxHp: u.maxHp ?? u.hp, raw: u })
        })
        return list
    }

    private decide(owner: any | null, now: number){
        const anchor = owner?.pos ?? { x: this.x, z: this.z }
        const leash = owner ? COMBAT.leash : 10
        const ownerFighting = now - this.ownerFightingAt < COMBAT.ownerFightingMs
        let best: Target | null = null
        let bestScore = -Infinity
        this.targets(owner).forEach(t => {
            const dOwner = dist(anchor.x, anchor.z, t.x, t.z)
            const dMe = dist(this.x, this.z, t.x, t.z)
            if(dOwner > leash) return
            const on = t.kind === "enemy" ? t.raw._targetId : t.raw.targetId
            let score: number
            if(on && on === this.ownerId) score = 100
            else if(on && on === this.id) score = 75
            else if(this.order && this.order.id === t.id && now - this.order.at < COMBAT.orderMs) score = 70
            else if(ownerFighting && dOwner < 9) score = 35
            else return
            if(dOwner > COMBAT.fromOwner && dMe > COMBAT.fromSelf && score < 70) return
            score -= dMe * 1.5
            score += (1 - t.hp / Math.max(1, t.maxHp)) * 12
            if(this.target && this.target.id === t.id) score += COMBAT.stickiness
            if(score > bestScore){ bestScore = score; best = t }
        })
        const had = this.target
        this.target = best
        if(best){
            this.lastFightAt = now
            if(!had){
                this.flank = rand(-0.55, 0.55)
                this.combo = 0
                this.nextSwingAt = Math.max(this.nextSwingAt, now + 250)
                this.say(this.kind === "staff" ? "engage.staff" : "engage.melee", false, "engage", 0.35)
                if(!this.drawn) this.draw(now)
            }
        }
        // mends and taunts don't wait for a target change
        if(owner) this.support(owner, now)
    }

    private support(owner: any, now: number){
        const v = this.ownerVitals
        const ownerFrac = v && now - v.at < 6000 ? v.hp / Math.max(1, v.maxHp) : 1
        const myFrac = (this.player.hp ?? 0) / Math.max(1, this.player.maxHp ?? 1)
        if(now < this.busyUntil) return
        if(this.kind === "staff"){
            if(ownerFrac > 0 && ownerFrac < HEAL.ownerBelow && now >= this.nextHealAt && dist(this.x, this.z, owner.pos.x, owner.pos.z) < HEAL.range){
                return this.healOwner(owner, v!, now)
            }
            if(myFrac < SELF_HEAL.below && now >= this.nextSelfHealAt) return this.mendSelf(SELF_HEAL, now)
            return
        }
        if(myFrac < SECOND_WIND.below && now >= this.nextSecondWindAt) return this.mendSelf(SECOND_WIND, now)
        // pull what's on its owner onto itself - when they're hurt, or now and then as a matter of course
        if(now < this.nextTauntAt || myFrac < 0.4) return
        const onOwner = this.world.enemies().filter(e => e?._targetId === this.ownerId && e.hp > 0
            && dist(e.x, e.z, this.x, this.z) < 7 && !(e.physicalImmune))
        if(!onOwner.length) return
        const hurt = ownerFrac < TAUNT.ownerBelow
        if(!hurt && Math.random() > TAUNT.chance){ this.nextTauntAt = now + TAUNT.chanceCooldownMs; return }
        const e = onOwner.sort((a, b) => dist(a.x, a.z, this.x, this.z) - dist(b.x, b.z, this.x, this.z))[0]
        this.taunt(e, now, hurt)
    }

    // ── fighting ──
    private liveTarget(): Target | null {
        const t = this.target
        if(!t) return null
        if(t.kind === "enemy"){
            const e = this.world.enemies().find(en => en?._id === t.id)
            if(!e || !(e.hp > 0)) return null
            t.x = e.x; t.z = e.z; t.hp = e.hp; t.raw = e
            return t
        }
        const u = this.world.undead().find(un => un?.owner === t.id)
        if(!u?.pos || !(u.hp > 0)) return null
        t.x = u.pos.x; t.z = u.pos.z; t.hp = u.hp; t.raw = u
        return t
    }

    private fight(owner: any | null, now: number){
        const t = this.liveTarget()
        if(!t){
            this.target = null
            this.combo = 0
            return this.stop()
        }
        this.lastFightAt = now
        if(!this.drawn) return this.draw(now)
        // back on its feet - a vigil over its fallen owner (noteOwnerDied) doesn't
        // hold through a monster's blows (a cast keeps its own "casting")
        if(this.mode === "resting" || this.mode === "idle") this.setMode("fighting")
        if(this.kind === "staff") return this.fightFromBack(owner, t, now)
        this.fightUpClose(owner, t, now)
    }

    private fightUpClose(owner: any | null, t: Target, now: number){
        const solid = this.solid(owner)
        const d = dist(this.x, this.z, t.x, t.z)
        const stand = t.radius + this.style.reach - 0.35
        // closing the distance in one go
        if(now >= this.nextCloserAt && this.style.closer && d > stand + 1.2){
            const c = CLOSERS[this.style.closer]
            if(d >= c.min && d <= c.max && !blockerOn(this.x, this.z, t.x, t.z, solid, 0.3)){
                if(Math.random() < CLOSERS.chance) return this.closeIn(t, d, stand, now)
                this.nextCloserAt = now + CLOSERS.retryMs
            }
        }
        // its spot round the monster - the far side from its owner, so the two
        // of them have it between them
        const here = Math.atan2(this.x - t.x, this.z - t.z)
        let want = here
        if(owner?.pos && dist(owner.pos.x, owner.pos.z, t.x, t.z) < 7){
            want = Math.atan2(t.x - owner.pos.x, t.z - owner.pos.z) + this.flank
        }
        // round it, not through it
        const ang = here + Math.max(-0.45, Math.min(0.45, angleDiff(want, here)))
        const spot = { x: t.x + Math.sin(ang) * stand, z: t.z + Math.cos(ang) * stand }
        const toSpot = dist(this.x, this.z, spot.x, spot.z)
        const inReach = d <= t.radius + this.style.reach + 0.25
        const faceIt = Math.atan2(t.x - this.x, t.z - this.z)

        if(inReach && now >= this.nextSwingAt) return this.swing(t, now)

        if(toSpot > 0.4 && !(inReach && toSpot < 1.1)){
            const heading = Math.atan2(spot.x - this.x, spot.z - this.z)
            // circling in close: eyes on it, the legs strafing at a fighter's pace
            const circling = d < 4.5
            const strafe = circling ? this.strafeFor(heading) : STRAFE_CODE.none
            const spd = strafe !== STRAFE_CODE.none ? COMBAT.strafe : d > 6 ? COMBAT.run + 0.6 : COMBAT.run
            this.moveTo(spot, spd, solid)
            this.yaw = this.yaw + angleDiff(circling ? faceIt : heading, this.yaw) * 0.7
            this.strafe = strafe
            return
        }
        this.stop()
        this.yaw = this.yaw + angleDiff(faceIt, this.yaw) * 0.7
    }

    // the strafe clip for moving along `moveAng` while facing this.yaw
    // (inputMovement.js lockedStep: +90 deg off the facing is "movingright")
    private strafeFor(moveAng: number){
        const diff = angleDiff(moveAng, this.yaw)
        const a = Math.abs(diff)
        if(a <= Math.PI / 4) return STRAFE_CODE.none
        if(a >= Math.PI * 3 / 4) return STRAFE_CODE.back
        return diff > 0 ? STRAFE_CODE.right : STRAFE_CODE.left
    }

    private swing(t: Target, now: number, opts: { mult?: number, crit?: number, clip?: Swing } = {}){
        const combo = this.style.combo
        const step = opts.clip ?? combo[this.combo % combo.length]
        const finisher = !opts.clip && this.combo % combo.length === combo.length - 1
        const speed = this.style.speed
        const lenMs = step.lenMs / speed
        const impactMs = step.lenMs * step.impactAt / speed
        this.stop()
        this.yaw = Math.atan2(t.x - this.x, t.z - this.z)
        this.swingingUntil = now + impactMs + 80
        this.busyUntil = now + lenMs * 0.62
        this.emitAction("swing", { animName: step.clip, atkSpd: round2(speed - 0.8), impactMs: Math.round(impactMs), weaponName: this.weapon?.name, weaponType: this.kind })
        const dirTarg = { x: this.x + Math.sin(this.yaw) * 2, z: this.z + Math.cos(this.yaw) * 2 }
        this.world.swingSeen({ x: this.x, z: this.z }, dirTarg, step.clip)
        if(opts.clip){
            this.nextSwingAt = now + lenMs * 0.85
        } else if(finisher){
            this.combo = 0
            this.nextSwingAt = now + lenMs + rand(650, 1100)
            this.later(lenMs * 0.66, () => this.footwork())
        } else {
            this.combo++
            this.nextSwingAt = now + lenMs * 0.8
        }
        const kindOpts = finisher ? {
            cleave: this.kind === "axe",
            pierce: this.kind === "spear",
            stun: this.kind === "hammer" ? 1.2 : 0,
            crit: this.kind === "sword" ? 0.25 : this.kind === "hammer" ? 0.14 : 0,
        } : {}
        this.later(impactMs, () => this.landMelee(step.mult * (opts.mult ?? 1), (opts.crit ?? 0) + (kindOpts.crit ?? 0), kindOpts))
    }

    // a step back or aside between chains, eyes still on it
    private footwork(){
        const t = this.liveTarget()
        if(!t || Math.random() > STEP.chance || Date.now() < this.busyUntil) return
        const now = Date.now()
        const away = Math.atan2(this.x - t.x, this.z - t.z)
        const hurt = (this.player.hp ?? 0) < (this.player.maxHp ?? 1) * 0.5
        const backStep = hurt || Math.random() < 0.4
        const ang = backStep ? away : away + (Math.random() < 0.5 ? 1 : -1) * 1.25
        const len = backStep ? STEP.back : STEP.side
        const solid = this.solid(this.world.owner())
        const to = { x: this.x + Math.sin(ang) * len, z: this.z + Math.cos(ang) * len }
        if(solid.some(o => dist(o.x, o.z, to.x, to.z) < o.radius + BODY_PAD)) return
        const from = { x: round2(this.x), z: round2(this.z) }
        this.yaw = Math.atan2(t.x - this.x, t.z - this.z)
        const strafe = backStep ? "movingback" : this.strafeFor(ang) === STRAFE_CODE.right ? "movingright" : "movingleft"
        this.x = round2(to.x)
        this.z = round2(to.z)
        this.busyUntil = now + STEP.durationMs + 60
        this.sent.m = -1
        this.emitAction("step", { from, to: { x: this.x, z: this.z }, durationMs: STEP.durationMs, strafe })
    }

    private closeIn(t: Target, d: number, stand: number, now: number){
        const kind = this.style.closer!
        const c = CLOSERS[kind]
        this.nextCloserAt = now + rand(CLOSERS.cooldownMs[0], CLOSERS.cooldownMs[1])
        const k = Math.max(0, d - stand) / Math.max(d, 0.01)
        const from = { x: round2(this.x), z: round2(this.z) }
        const to = { x: round2(this.x + (t.x - this.x) * k), z: round2(this.z + (t.z - this.z) * k) }
        this.yaw = Math.atan2(t.x - this.x, t.z - this.z)
        this.stop()
        this.sent.m = -1
        this.busyUntil = now + c.durationMs + 260
        this.swingingUntil = now + c.durationMs + 120
        this.x = to.x
        this.z = to.z
        this.combo = 0
        this.nextSwingAt = now + c.durationMs + 520
        const extra: any = { from, to, durationMs: c.durationMs, weaponName: this.weapon?.name, weaponType: this.kind }
        if(kind === "charge"){ extra.clipStartMs = Math.max(0, c.durationMs - CLOSERS.charge.impactAt * CLOSERS.charge.clipMs) }
        const slam = this.kind === "hammer"
        if(slam) extra.slam = true
        this.emitAction(kind, extra)
        this.world.swingSeen(from, to, c.clip)
        this.later(c.durationMs, () => {
            if(slam) this.landMelee(HAMMER_SLAM.mult, 0.05, { stun: HAMMER_SLAM.stunSeconds, bash: true })
            else this.landMelee(c.mult, 0.08, {})
        })
    }

    // a blow landing - if it still reaches
    private landMelee(mult: number, extraCrit: number, opts: { cleave?: boolean, pierce?: boolean, stun?: number, bash?: boolean }){
        const t = this.liveTarget()
        if(!t) return
        const d = dist(this.x, this.z, t.x, t.z)
        if(d > t.radius + this.style.reach + 0.6) return
        const isCritical = Math.random() < this.style.crit + extraCrit
        const dmg = this.blowDamage(mult) * (isCritical ? 1.6 : 1)
        const effects = this.blowEffects(isCritical, !!opts.bash)
        const survived = this.deal(t, dmg, { isCritical, isPhysical: true, effectsWhenHit: effects, weaponType: this.kind })
        if(opts.stun && survived && t.kind === "enemy") this.world.stunEnemy(t.id, opts.stun)
        // an axe's last swing goes through everything in front of it; a spear's
        // last thrust runs on into whatever stands behind
        if(opts.cleave || opts.pierce){
            const fx = Math.sin(this.yaw), fz = Math.cos(this.yaw)
            this.targets(null).forEach(o => {
                if(o.id === t.id) return
                const ox = o.x - this.x, oz = o.z - this.z
                const od = Math.hypot(ox, oz)
                const along = ox * fx + oz * fz
                if(opts.cleave && od <= o.radius + this.style.reach + 0.7 && along > od * 0.35){
                    this.deal(o, dmg * 0.6, { isCritical: false, isPhysical: true, effectsWhenHit: this.blowEffects(false, false), weaponType: this.kind })
                }
                if(opts.pierce && along > 0 && along <= d + 3.2 && Math.abs(ox * fz - oz * fx) <= o.radius + 0.6){
                    this.deal(o, dmg * 0.7, { isCritical: false, isPhysical: true, effectsWhenHit: this.blowEffects(false, false), weaponType: this.kind })
                }
            })
        }
    }

    // its blow: its level, its metal, the swing's weight, a little give either way
    private blowDamage(mult: number){
        const lvl = this.player.lvl ?? 20
        const weaponDmg = this.weapon?.equipAbilities?.dmg ?? 20
        const base = (34 + lvl * 2.6) * 0.55 + weaponDmg
        return Math.round(base * mult * rand(0.9, 1.1))
    }
    // what rides on the blow (client staticRecources/weaponEffects.js, enemyMass.js):
    // its weapon's own bash and stun on a critical, and every blow's shove
    private blowEffects(isCritical: boolean, bash: boolean){
        const own = Array.isArray(this.weapon?.effectsWhenHit) ? this.weapon.effectsWhenHit.map((e: any) => ({ ...e })) : []
        if(bash) own.forEach((e: any) => { if(e.effectName === "bash") e.triggerWhen = "always" })
        own.push({ effectName: "push", force: round2(this.style.force * 1.05) })
        return own
    }

    // true when it's still standing after
    private deal(t: Target, dmg: number, hit: CompanionHit): boolean {
        if(!(dmg > 0)) return true
        if(t.kind === "undead"){
            this.world.hitUndead(t.id, dmg, hit)
            return true
        }
        const lethal = this.world.hitEnemy(t.id, dmg, hit)
        if(lethal) this.onKill(t)
        return !lethal
    }

    private onKill(t: Target){
        if(this.target?.id === t.id) this.target = null
        this.combo = 0
        if((t.maxHp ?? 0) >= 4000) this.say("bigkill", false, "bigkill", 0.6)
        this.player.exp = (this.player.exp ?? 0) + ((t.maxHp ?? 0) >= 4000 ? 3 : 1)
        if(this.player.exp >= (this.player.maxExp ?? companionMaxExp(this.player.lvl ?? 20))) this.levelUp()
    }

    private levelUp(){
        this.player.lvl = (this.player.lvl ?? 20) + 1
        this.player.exp = 0
        this.player.maxExp = companionMaxExp(this.player.lvl)
        this.player.maxHp = companionMaxHp(this.player.lvl)
        this.player.hp = this.player.maxHp
        this.pushHp(true)
        this.emitAction("levelup", { lvl: this.player.lvl })
        this.say("levelup", true)
    }

    // a staff: from behind its owner, bolts at range
    private fightFromBack(owner: any | null, t: Target, now: number){
        const solid = this.solid(owner)
        const d = dist(this.x, this.z, t.x, t.z)
        const faceIt = Math.atan2(t.x - this.x, t.z - this.z)
        // something in close - roll out of its reach, or, if it's after it and the roll
        // isn't ready, crack it with the staff; one busy with someone else it just
        // steps back from, to its spot below
        if(d < CAST.tooClose + t.radius){
            if(now >= this.nextDodgeAt){
                this.dodgeFrom({ x: t.x, z: t.z }, now)
                return
            }
            const onMe = t.raw?._targetId === this.id || t.raw?.targetId === this.id
            if(onMe && now >= this.nextSwingAt) return this.swing(t, now)
        }
        // where it wants to be: behind its owner as seen from the monster, off to one side
        let spot: Vec
        if(owner?.pos){
            const ox = owner.pos.x - t.x, oz = owner.pos.z - t.z
            const ol = Math.hypot(ox, oz) || 1
            const ux = ox / ol, uz = oz / ol
            const want = Math.max(CAST.near, Math.min(CAST.far, ol + 3))
            spot = { x: t.x + ux * want + -uz * this.side * 1.6, z: t.z + uz * want + ux * this.side * 1.6 }
        } else {
            const ax = this.x - t.x, az = this.z - t.z
            const al = Math.hypot(ax, az) || 1
            const want = Math.max(CAST.near, Math.min(CAST.far, al))
            spot = { x: t.x + ax / al * want, z: t.z + az / al * want }
        }
        const toSpot = dist(this.x, this.z, spot.x, spot.z)
        const inRange = d <= CAST.range && d >= CAST.near * 0.6
        if(inRange && now >= this.nextCastAt && !blockerOn(this.x, this.z, t.x, t.z, solid, 0.2)) return this.cast(t, now)
        if(toSpot > 1.0){
            const heading = Math.atan2(spot.x - this.x, spot.z - this.z)
            const watching = d < 11
            const strafe = watching ? this.strafeFor(heading) : STRAFE_CODE.none
            this.moveTo(spot, strafe !== STRAFE_CODE.none ? COMBAT.strafe : COMBAT.run, solid)
            this.yaw = this.yaw + angleDiff(watching ? faceIt : heading, this.yaw) * 0.7
            this.strafe = strafe
            return
        }
        this.stop()
        this.yaw = this.yaw + angleDiff(faceIt, this.yaw) * 0.7
    }

    private cast(t: Target, now: number){
        if(!this.hotbar.length) return
        // it knows better than to feed one that drinks an element (genenemy.ts absorbs - Vaelron fire and lightning,
        // Eldrys light and earth): what's left of its own bolts, or any other it can call up
        const feeds = (spell: any) => Array.isArray(t.raw?.absorbs) && t.raw.absorbs.includes(spell.element)
        let bolts = this.hotbar.filter(spell => !feeds(spell))
        if(!bolts.length) bolts = (this.world.castSkills ?? []).filter(spell => !feeds(spell))
        if(!bolts.length) return
        const hurried = this.ownerPressed(now)
        // the heavy bolt on a fresh monster, the quick ones to finish
        const picked = !hurried && t.hp / Math.max(1, t.maxHp) > 0.5
            ? bolts.reduce((a, b) => (b.castDuration ?? 2) > (a.castDuration ?? 2) ? b : a)
            : bolts[this.nextSpell++ % bolts.length]
        const fullMs = (picked.castDuration ?? 2) * 1000
        const castMs = hurried ? Math.max(HURRIED.minMs, fullMs * HURRIED.castShare) : fullMs
        // every screen times its circle and its bolt by the castDuration it's sent
        const spell = hurried ? { ...picked, castDuration: castMs / 1000 } : picked
        this.stop()
        this.yaw = Math.atan2(t.x - this.x, t.z - this.z)
        this.setMode("casting")
        this.busyUntil = now + castMs + 250
        this.swingingUntil = now + castMs
        this.nextCastAt = now + castMs + rand(CAST.cooldownMs[0], CAST.cooldownMs[1])
        this.sent.m = -1
        // every client's own cast engine draws it (the same "skillactivated" a
        // player's cast rides - a per-companion name, see BOT_CAST_SKILLS in
        // index.ts for why); the damage is this server's, as the bolt lands
        emitAll("skillactivated", {
            ownerId: this.id,
            skill: { ...spell, name: `${spell.name}_${this.id}` },
            currentPlaceId: this.player.currentPlace.placeId,
            casterStats: this.world.casterStats,
            dirYaw: this.yaw,
            weaponName: this.weapon?.name,
            parts: this.weapon?.parts,
            weaponType: this.weapon?.weaponType,
            metalColor: this.weapon?.metalColor,
        })
        this.emitAction("cast", { durationMs: castMs })
        this.later(castMs, () => {
            this.setMode("fighting")
            const live = this.liveTarget()
            if(!live) return
            if(dist(this.x, this.z, live.x, live.z) > CAST.range + 4) return
            const lvl = this.player.lvl ?? 20
            const plus = spell.effects?.[0]?.plusDmg ?? 80
            const isCritical = Math.random() < this.style.crit
            const dmg = Math.round((40 + lvl * 4.2) * (plus / 80) * rand(0.9, 1.1) * (isCritical ? 1.5 : 1) * (hurried ? HURRIED.dmgShare : 1))
            this.deal(live, dmg, { isCritical, isPhysical: false, weaponType: "staff", element: spell.element })
        })
    }

    // a monster (or an undead) is on its owner right now, or they're hurt and still in it
    private ownerPressed(now: number): boolean {
        if(this.world.enemies().some(e => e && e.hp > 0 && e._targetId === this.ownerId)) return true
        if(this.world.undead().some(u => u && u.hp > 0 && u.targetId === this.ownerId)) return true
        const v = this.ownerVitals
        return !!v && now - v.at < 6000 && v.hp / Math.max(1, v.maxHp) < HURRIED.ownerHurtBelow
            && now - this.ownerFightingAt < COMBAT.ownerFightingMs
    }

    private healOwner(owner: any, v: { hp: number, maxHp: number }, now: number){
        this.nextHealAt = now + HEAL.ownerCooldownMs
        const urgent = v.hp / Math.max(1, v.maxHp) < HEAL.urgentBelow
        const castMs = urgent ? HEAL.urgentCastMs : HEAL.castMs
        this.stop()
        this.yaw = Math.atan2(owner.pos.x - this.x, owner.pos.z - this.z)
        this.busyUntil = now + castMs
        this.sent.m = -1
        const amount = Math.round(v.maxHp * HEAL.ownerShare + (this.player.lvl ?? 20) * HEAL.ownerPerLvl)
        this.emitAction("heal", { targetId: this.ownerId, durationMs: castMs })
        this.say("heal", false, "heal", 0.7)
        this.later(urgent ? HEAL.urgentLandMs : HEAL.landMs, () => {
            this.world.healOwner(amount, { x: this.x, z: this.z })
            if(this.ownerVitals) this.ownerVitals.hp = Math.min(this.ownerVitals.maxHp, this.ownerVitals.hp + amount)
        })
    }

    private mendSelf(how: { share: number, cooldownMs: number, castMs: number, landMs: number }, now: number){
        if(how === SELF_HEAL) this.nextSelfHealAt = now + how.cooldownMs
        else this.nextSecondWindAt = now + how.cooldownMs
        this.stop()
        this.busyUntil = now + how.castMs
        this.sent.m = -1
        this.emitAction("mend", { targetId: this.id, durationMs: how.castMs, staff: this.kind === "staff" })
        this.later(how.landMs, () => {
            const maxHp = this.player.maxHp ?? 1
            this.player.hp = Math.min(maxHp, (this.player.hp ?? 0) + Math.round(maxHp * how.share))
            this.pushHp(true)
        })
    }

    private taunt(e: any, now: number, hurt: boolean){
        this.nextTauntAt = now + (hurt ? TAUNT.cooldownMs : TAUNT.chanceCooldownMs)
        this.stop()
        this.yaw = Math.atan2(e.x - this.x, e.z - this.z)
        this.busyUntil = now + 650
        this.sent.m = -1
        this.emitAction("taunt", { enemyId: e._id, durationMs: 650 })
        this.world.pullAggro(e._id)
        if(hurt) this.say("taunt", false, "taunt", 0.8)
        // and that's its fight now
        this.target = { kind: "enemy", id: e._id, x: e.x, z: e.z, radius: Math.max(0.4, Math.min(3, (e.bodyWidenes ?? 1) / 2)), hp: e.hp, maxHp: e.maxHp ?? e.hp, raw: e }
    }

    // ── its guard ──
    private dodgeFrom(from: Vec, now: number){
        const ax = this.x - from.x, az = this.z - from.z
        const al = Math.hypot(ax, az) || 1
        // back and off to one side - never straight back into the next swing
        const sideways = (Math.random() < 0.5 ? 1 : -1) * 1.0
        let ang = Math.atan2(ax / al, az / al) + sideways
        const solid = this.solid(this.world.owner())
        let to = { x: this.x + Math.sin(ang) * GUARD.dodgeDist, z: this.z + Math.cos(ang) * GUARD.dodgeDist }
        if(solid.some(o => dist(o.x, o.z, to.x, to.z) < o.radius + BODY_PAD)){
            ang = Math.atan2(ax / al, az / al) - sideways
            to = { x: this.x + Math.sin(ang) * GUARD.dodgeDist, z: this.z + Math.cos(ang) * GUARD.dodgeDist }
        }
        const start = { x: round2(this.x), z: round2(this.z) }
        this.x = round2(to.x)
        this.z = round2(to.z)
        this.yaw = Math.atan2(from.x - this.x, from.z - this.z)
        this.invulnUntil = now + GUARD.invulnMs
        this.busyUntil = now + GUARD.dodgeMs + 100
        this.nextDodgeAt = now + GUARD.dodgeCooldownMs
        this.stop()
        this.sent.m = -1
        this.emitAction("dodge", { from: start, to: { x: this.x, z: this.z }, durationMs: GUARD.dodgeMs })
    }

    private blockFrom(from: Vec, enemyId: string | undefined, now: number){
        this.yaw = Math.atan2(from.x - this.x, from.z - this.z)
        this.blockingUntil = now + GUARD.blockMs
        this.busyUntil = this.blockingUntil
        this.nextBlockAt = now + GUARD.blockCooldownMs
        this.stop()
        this.sent.m = -1
        this.emitAction("block", { durationMs: GUARD.blockMs })
        // a blow taken on the guard is answered as the guard comes down (not with a staff)
        if(this.kind === "staff") return
        const t = this.target
        if(!t || t.id !== enemyId) return
        this.later(GUARD.blockMs - GUARD.counterLeadMs, () => {
            const live = this.liveTarget()
            if(!live || live.id !== enemyId) return
            if(dist(this.x, this.z, live.x, live.z) > live.radius + this.style.reach + 0.25) return
            this.blockingUntil = 0
            this.busyUntil = 0
            this.swing(live, Date.now(), { mult: GUARD.counterMult, crit: 0.15, clip: this.style.combo[1] })
        })
    }

    // ── its weapon ──
    private draw(now: number){
        this.drawn = true
        this.setMode("fighting")
        this.stop()
        this.busyUntil = now + 380
        this.sent.m = -1
        this.emitAction("draw", { weaponName: this.weapon?.name })
    }
    private sheathe(){
        this.drawn = false
        this.setMode("idle")
        this.busyUntil = Date.now() + 500
        this.sent.m = -1
        this.emitAction("sheathe", { weaponName: this.weapon?.name, tired: (this.player.hp ?? 0) < (this.player.maxHp ?? 1) * 0.6 })
    }

    private setMode(mode: Mode){
        this.mode = mode
        this.player.mode = mode
    }

    // ── its hp ──
    private regen(now: number){
        const hp = this.player.hp ?? 0
        const maxHp = this.player.maxHp ?? 1
        if(hp <= 0 || hp >= maxHp) return
        if(now - this.lastHurtAt < REGEN.afterMs || this.target) return
        this.player.hp = Math.min(maxHp, hp + maxHp * REGEN.perSecond * TICK_MS / 1000)
        this.hpDirty = true
    }
    private pushHp(force = false){
        const now = Date.now()
        if(!force && now - this.lastHpSentAt < 1000){ this.hpDirty = true; return }
        this.lastHpSentAt = now
        this.hpDirty = false
        emitAll("companion-hp", { ownerId: this.id, hp: Math.max(0, Math.round(this.player.hp ?? 0)), maxHp: this.player.maxHp ?? 1, lvl: this.player.lvl })
    }

    // ── the wire ──
    private emitAction(kind: string, extra: any = {}){
        // where it is as tcp has it - for anyone whose screen builds it later
        this.player.pos.x = this.x
        this.player.pos.z = this.z
        this.player.dirYaw = this.yaw
        this.player._moving = false
        emitAll("companion-action", { ownerId: this.id, kind, x: round2(this.x), z: round2(this.z), yaw: Math.round(this.yaw * 1000) / 1000, ...extra })
    }

    private pushMove(moves: any[]){
        const m = this.moving ? 1 : 0
        const md = MODE_CODE[this.mode]
        const st = this.moving ? this.strafe : 0
        const r = this.run ? 1 : 0
        const turned = Math.abs(angleDiff(this.yaw, this.sent.yaw)) > 0.08
        if(!m && !this.sent.m && md === this.sent.md && st === this.sent.st && !turned) return
        this.sent = { m, md, st, r, yaw: this.yaw }
        moves.push({ o: this.id, x: round2(this.x), z: round2(this.z), y: Math.round(this.yaw * 1000) / 1000, m, s: round2(this.speed), md, st, r })
    }

    // gen-guarded: a teleport, a rejoin or its leaving drops it
    private later(ms: number, fn: () => void){
        const gen = this.gen
        setTimeout(() => {
            if(!this.alive || this.gen !== gen) return
            try { fn() } catch(err){ console.error("[companion] later failed", err) }
        }, Math.max(0, ms))
    }

    private pickLine(key: string){
        const pool = LINES[key] ?? []
        return (pool.length ? pickOne(pool) : "").replace("{lvl}", String(this.player.lvl ?? ""))
    }
    // key: the LINES entry; force: past every wait; cooldownKey/chance: how often
    private say(key: string, force = false, cooldownKey?: string, chance = 1){
        const now = Date.now()
        const ck = cooldownKey ?? key.split(".")[0]
        if(!force){
            if(now - this.lastLineAt < LINE_GAP_MS) return
            const cd = LINE_COOLDOWN_MS[ck] ?? 30000
            if(now - (this.lineAt[ck] ?? 0) < cd) return
            if(Math.random() > chance){ this.lineAt[ck] = now - cd / 2; return }
        }
        const line = this.pickLine(key)
        if(!line) return
        this.lastLineAt = now
        this.lineAt[ck] = now
        this.world.say(line)
    }
}
