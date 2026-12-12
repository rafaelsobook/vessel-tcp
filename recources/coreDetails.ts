import { randNumString } from "../tools/tools"

export const simpleCoreLoot = {
    itemId: randNumString(),
    name: "smallcore",
    dn: "small core",
    itemCateg: "crafting",
    itemType: "core",
    weaponType: false,
    equipAbilities: {
        dmg: 10, def: 10, magicDmg: 10, plusStr: 0, plusDex: 0, plusInt: 0,
        plusDurability: 30
    },
    equiped: false,
    price: { coinType: "bronze", pieces: 50 },
    qnty: 1,
    desc: "core that can be found on almost any small monsters, can be useful for enhancing items",
    rarity: "normal"
}

export const waterslimeCoreLoot = {
    itemId: randNumString(),
    name: "waterslimecore",
    dn: "water slime core",
    itemCateg: "crafting",
    itemType: "core",
    weaponType: false,
    equipAbilities: {
        dmg: 10, def: 10, magicDmg: 10, plusStr: 0, plusDex: 0, plusInt: 0,
        plusDurability: 30
    },
    equiped: false,
    price: { coinType: "bronze", pieces: 50 },
    qnty: 1,
    desc: "a gelatinous core taken from a water slime, useful for enhancing items",
    rarity: "normal"
}

export const fireslimeCoreLoot = {
    itemId: randNumString(),
    name: "fireslimecore",
    dn: "fire slime core",
    itemCateg: "crafting",
    itemType: "core",
    weaponType: false,
    equipAbilities: {
        dmg: 10, def: 10, magicDmg: 10, plusStr: 0, plusDex: 0, plusInt: 0,
        plusDurability: 30
    },
    equiped: false,
    price: { coinType: "bronze", pieces: 50 },
    qnty: 1,
    desc: "a smoldering core taken from a fire slime, useful for enhancing items",
    rarity: "normal"
}

export const electricslimeCoreLoot = {
    itemId: randNumString(),
    name: "electricslimecore",
    dn: "electric slime core",
    itemCateg: "crafting",
    itemType: "core",
    weaponType: false,
    equipAbilities: {
        dmg: 10, def: 10, magicDmg: 10, plusStr: 0, plusDex: 0, plusInt: 0,
        plusDurability: 30
    },
    equiped: false,
    price: { coinType: "bronze", pieces: 50 },
    qnty: 1,
    desc: "a crackling core taken from an electric slime, useful for enhancing items",
    rarity: "normal"
}

export const darkslimeCoreLoot = {
    itemId: randNumString(),
    name: "darkslimecore",
    dn: "dark slime core",
    itemCateg: "crafting",
    itemType: "core",
    weaponType: false,
    equipAbilities: {
        dmg: 10, def: 10, magicDmg: 10, plusStr: 0, plusDex: 0, plusInt: 0,
        plusDurability: 30
    },
    equiped: false,
    price: { coinType: "bronze", pieces: 50 },
    qnty: 1,
    desc: "a shadow-wreathed core taken from a dark slime, useful for enhancing items",
    rarity: "normal"
}

// the orange lith's own core (genenemy.ts's monolithBase) - its icon,
// images/items/crafting/orangelithcore.webp, was already in the client
export const orangelithCoreLoot = {
    itemId: randNumString(),
    name: "orangelithcore",
    dn: "orange lith core",
    itemCateg: "crafting",
    itemType: "core",
    weaponType: false,
    equipAbilities: {
        dmg: 10, def: 10, magicDmg: 10, plusStr: 0, plusDex: 0, plusInt: 0,
        plusDurability: 30
    },
    equiped: false,
    price: { coinType: "bronze", pieces: 60 },
    qnty: 1,
    desc: "a heavy, ember-veined core broken out of an orange lith, useful for enhancing items",
    rarity: "normal"
}

export const mediumCoreLoot = {
    itemId: randNumString(),
    name: "mediumcore",
    dn: "medium core",
    itemCateg: "crafting",
    itemType: "core",
    weaponType: false,
    equipAbilities: {
        dmg: 30, def: 30, magicDmg: 30, plusStr: 0, plusDex: 0, plusInt: 0,
        plusDurability: 60
    },
    equiped: false,
    price: { coinType: "bronze", pieces: 150 },
    qnty: 1,
    desc: "core found on larger monsters, useful for enhancing stronger items",
    rarity: "uncommon"
}

// not a core - the same "Celestine Ore" the client's resourceLoot.js mints
// (name "celestineore", so it stacks with any already mined, and shows that
// item's icon). The frost scorpion (genenemy.ts) drops it: an icy crystal
// shard off a crystal-skinned monster.
export const celestineOreLoot = {
    itemId: randNumString(),
    name: "celestineore",
    dn: "Celestine Ore",
    itemCateg: "crafting",
    itemType: "material",
    qnty: 1,
    price: { coinType: "bronze", pieces: 15 },
    desc: "A shard of Celestine Ore, prized by enchanters.",
    hardness: 28, // resourceLoot.js celestineore
    rarity: "rare"
}

// ── each monster's own core ──────────────────────────────────────────────────
// Every kind with its own icon (client images/items/crafting/<name>.webp)
// drops its own core in place of the generic one it used to (genenemy.ts),
// the way the slimes do - at that generic core's strength, so swapping it
// changed no balance: SMALL_CORE is simpleCoreLoot's, MEDIUM_CORE
// mediumCoreLoot's. The frost scorpion never dropped a core (only its
// celestine shard) - it gets a small one now, the shard still with it.
const SMALL_CORE = {
    equipAbilities: { dmg: 10, def: 10, magicDmg: 10, plusStr: 0, plusDex: 0, plusInt: 0, plusDurability: 30 },
    pieces: 50,
    rarity: "normal",
}
const MEDIUM_CORE = {
    equipAbilities: { dmg: 30, def: 30, magicDmg: 30, plusStr: 0, plusDex: 0, plusInt: 0, plusDurability: 60 },
    pieces: 150,
    rarity: "uncommon",
}
function ownCore(name: string, dn: string, desc: string, tier: typeof SMALL_CORE){
    return {
        itemId: randNumString(),
        name,
        dn,
        itemCateg: "crafting",
        itemType: "core",
        weaponType: false,
        equipAbilities: { ...tier.equipAbilities },
        equiped: false,
        price: { coinType: "bronze", pieces: tier.pieces },
        qnty: 1,
        desc,
        rarity: tier.rarity,
    }
}

export const straywolfCoreLoot = ownCore("straywolfcore", "stray wolf core", "a small core cut from a stray wolf, still warm from the hunt, useful for enhancing items", SMALL_CORE)
export const ghostCoreLoot = ownCore("ghostcore", "ghost core", "a pale core left behind when a ghost came apart - it drifts a little in your palm, useful for enhancing items", SMALL_CORE)
export const lesserdemonCoreLoot = ownCore("lesserdemoncore", "lesser demon core", "a core torn out of a demon, still smouldering, useful for enhancing items", SMALL_CORE)
// the frost scorpion is "icescorpion" to the code, as its core is
export const icescorpionCoreLoot = ownCore("icescorpioncore", "frost scorpion core", "a frost-rimed core out of a frost scorpion, cold enough to sting, useful for enhancing items", SMALL_CORE)
export const vargothCoreLoot = ownCore("vargothcore", "Vargoth core", "the brawler's core, heavy as a fist, taken from Vargoth - useful for enhancing stronger items", MEDIUM_CORE)
export const zarethCoreLoot = ownCore("zarethcore", "Zareth core", "an ember-veined core out of Zareth, hot to hold, useful for enhancing stronger items", MEDIUM_CORE)
export const morvaneCoreLoot = ownCore("morvanecore", "Morvane core", "a black-marked core out of Morvane that seems to drink the light, useful for enhancing stronger items", MEDIUM_CORE)
export const skallgrimCoreLoot = ownCore("skallgrimcore", "Skallgrim core", "a frost-white core out of Skallgrim, the oldest of the pack, useful for enhancing stronger items", MEDIUM_CORE)
