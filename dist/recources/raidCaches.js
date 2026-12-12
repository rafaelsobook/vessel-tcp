"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.rollCacheContents = rollCacheContents;
exports.raidCacheChest = raidCacheChest;
const treasures_1 = require("./treasures");
const quests_1 = require("./quests");
const craftingSupplies_1 = require("./craftingSupplies");
// by depth: the raid's tier (1-4), +1 in a hollow. everyday: the guild rank (quests.ts RANK_TERMS)
// of every chest's ration and a plain chest's gear - never above D, whose rations are all plain fare
// (C's Duskmire is a rare one: it would dress a plain chest as a fine one, and food's stats stay
// with you). fine / grand: the odds of a fine / grand chest; fineMetals: what a fine one's gear is
const DEPTHS = {
    1: { everyday: "e", fine: 0.10, grand: 0, fineMetals: { gold: 70, ruby: 30 } },
    2: { everyday: "e", fine: 0.16, grand: 0.003, fineMetals: { gold: 60, ruby: 40 } },
    3: { everyday: "d", fine: 0.22, grand: 0.006, fineMetals: { gold: 40, ruby: 40, mythril: 20 } },
    4: { everyday: "d", fine: 0.28, grand: 0.012, fineMetals: { gold: 30, ruby: 35, mythril: 25, adamantine: 10 } },
    5: { everyday: "d", fine: 0.35, grand: 0.02, fineMetals: { ruby: 50, mythril: 30, adamantine: 20 } },
};
// a plain chest's: what the dungeons' supply chests hold, a little less of it
const PLAIN_SUPPLIES = [["nail", 1, 3], ["leather", 1, 2, 0.6], ["cloth", 1, 2, 0.5]];
const PLAIN_GEAR_CHANCE = 0.25;
const RARITY_ORDER = ["normal", "common", "uncommon", "rare", "epic", "legendary", "mythic"];
const rarityRank = (item) => Math.max(0, RARITY_ORDER.indexOf(item?.rarity));
function pickWeighted(weights) {
    const keys = Object.keys(weights);
    let roll = Math.random() * keys.reduce((sum, k) => sum + weights[k], 0);
    for (const k of keys) {
        roll -= weights[k];
        if (roll < 0)
            return k;
    }
    return keys[0];
}
/** One chest's contents, best first. depth: the raid's tier, +1 in a hollow. */
function rollCacheContents(depth) {
    const row = DEPTHS[Math.max(1, Math.min(5, Math.round(depth)))];
    const roll = Math.random();
    let items;
    // (a metal named: any piece that can be made of it - quests.ts rollGear)
    if (roll < row.grand)
        items = [(0, quests_1.rollGear)(row.everyday, "dragonscale"), (0, quests_1.rollRation)(row.everyday)];
    else if (roll < row.grand + row.fine)
        items = [(0, quests_1.rollGear)(row.everyday, pickWeighted(row.fineMetals)), (0, quests_1.rollRation)(row.everyday)];
    else {
        items = [(0, quests_1.rollRation)(row.everyday), ...(0, craftingSupplies_1.rollSupplies)(PLAIN_SUPPLIES)];
        if (Math.random() < PLAIN_GEAR_CHANCE)
            items.push((0, quests_1.rollGear)(row.everyday));
    }
    return items.sort((a, b) => rarityRank(b) - rarityRank(a));
}
/** A raid's chest at one of its cave's dead ends - a world treasure like any other (index.ts `treasures`). */
function raidCacheChest(spot, placeId, tier, raidN) {
    const [first, ...rest] = rollCacheContents(tier + (spot.hollow ? 1 : 0));
    return {
        ...(0, treasures_1.createTreasure)({ x: spot.x, y: spot.y, z: spot.z }, placeId, first, rest),
        // which way its front faces (the client's createtreasure.js) - back the way you came
        rotY: spot.rotY,
        raid: raidN,
    };
}
