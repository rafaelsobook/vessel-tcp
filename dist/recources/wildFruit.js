"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.OPENWORLD_FRUIT = exports.fruitKind = exports.WILD_FRUIT = void 0;
const tools_1 = require("../tools/tools");
const fruitSpots_1 = require("./fruitSpots");
const crags_1 = require("./crags");
const safeZones_1 = require("./safeZones");
// FALLEN FRUIT in the open world (placeId 888) - the fruit Maela sells in the village (the client's npcDetails.js:
// etherpearl, sylfple, lunaraqum), lying in the grass. After dark a pair of wisps circles every one of these spots
// (the user, 2026-12-26: "like two wisps circulating one spot either because there's an etherpearl (or any fruit foods
// or mushrooms there)"; the client's components/nightWisps.js) - so at night you can find them by the light.
//
// They ride in the mushrooms' list and are picked, claimed and grown back exactly as those are (index.ts
// "pickupMushroom"); only what `kind` gives is looked up here. The client draws them from the item's own picture
// (assetcreation/createwildfruit.js).
const OPENWORLD_PLACE_ID = 888;
// how many of fruitSpots.ts's spots have fruit on them (dry, level ground up to 2000 m from the spawn, listed by
// generate-datas/genFruitSpots.mjs - tcp itself knows no rivers)
const SPOTS = 24;
const FRUIT_PER_SPOT = { min: 1, max: 3 };
const SPOT_RADIUS = 0.8;
// the walls of a castle, the shelter's ward and the guard post: this far clear of them
const SAFE_MARGIN = 10;
const fruit = (name, dn, pieces, desc, stats) => () => ({
    itemId: (0, tools_1.randNumString)(), name, dn, itemCateg: "consumable", itemType: "food",
    consumeAbilities: { plusHp: 0, plusMp: 0, plusSp: 0, plusDmg: 0, plusSpd: 0, fillHunger: 0, fillTireness: 0, cure: [], ...stats },
    price: { coinType: "bronze", pieces }, qnty: 1, desc, rarity: "normal",
});
// what each gives is Maela's own (npcDetails.js) - change one, change the other
exports.WILD_FRUIT = [
    { kind: "etherpearl", weight: 6, item: fruit("etherpearl", "Etherpearl", 1, "A rare, luminous fruit that shimmers with a soft, otherworldly glow. ", { plusHp: 100, fillHunger: 15 }) },
    { kind: "sylfple", weight: 3, item: fruit("sylfple", "Sylfple", 2, "A delicate, green-skinned fruit, with soft, velvety flesh that emits a fresh, herbal fragrance.", { plusHp: 200, fillHunger: 25 }) },
    { kind: "lunaraqum", weight: 1.5, item: fruit("lunaraqum", "Lunaraqum", 3, "A striking fruit with a deep crimson skin that glimmers like molten metal under moonlight. Its content can even cure poisons", { plusHp: 400, fillHunger: 30, fillTireness: 10, cure: ["poisoned"] }) },
];
const fruitKind = (kind) => exports.WILD_FRUIT.find(f => f.kind === kind);
exports.fruitKind = fruitKind;
const round2 = (n) => Math.round(n * 100) / 100;
function rollFruit() {
    let roll = Math.random() * exports.WILD_FRUIT.reduce((sum, f) => sum + f.weight, 0);
    return exports.WILD_FRUIT.find(f => (roll -= f.weight) < 0) ?? exports.WILD_FRUIT[0];
}
function scatter() {
    const out = [];
    // a fresh draw of the spots every start, in a random order
    const spots = fruitSpots_1.FRUIT_SPOTS.filter(([x, z]) => !(0, safeZones_1.isInSafeSpawnZone)(OPENWORLD_PLACE_ID, x, z, SAFE_MARGIN) && !(0, crags_1.isInCrag)(x, z, SPOT_RADIUS + 2));
    for (let i = spots.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [spots[i], spots[j]] = [spots[j], spots[i]];
    }
    spots.slice(0, SPOTS).forEach(([x, z]) => {
        const angle = Math.random() * Math.PI * 2;
        const { kind } = rollFruit();
        const n = FRUIT_PER_SPOT.min + Math.floor(Math.random() * (FRUIT_PER_SPOT.max - FRUIT_PER_SPOT.min + 1));
        for (let i = 0; i < n; i++) {
            // round the middle, not on top of each other
            const a = angle + i / n * Math.PI * 2, r = n === 1 ? 0 : SPOT_RADIUS * (0.55 + Math.random() * 0.45);
            out.push({
                mushroomId: (0, tools_1.randNumString)(), kind, currentPlaceId: OPENWORLD_PLACE_ID,
                pos: { x: round2(x + Math.cos(a) * r), y: 0, z: round2(z + Math.sin(a) * r) }, wisps: { x, z },
            });
        }
    });
    return out;
}
exports.OPENWORLD_FRUIT = scatter();
