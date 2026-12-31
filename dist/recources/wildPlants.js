"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.VILLAGE_PLANTS = exports.plantKind = exports.WILD_PLANTS = exports.PLANT_REGROW_MS = void 0;
const tools_1 = require("../tools/tools");
// WILD PLANTS in the village (placeId 1) - the lotus herb and two flowers, there for the picking (the user,
// 2026-12-30: "pickable items too like grain ... create some of them in Village, and respawn of this is every
// 10mins after they are picked"). Maela, Doran, Halden and Strong ask for them (the client's sidestories/pickings.js).
//
// They ride in the mushrooms' list, as the open world's fallen fruit does (wildFruit.ts): picked, claimed and grown
// back by index.ts's "pickupMushroom" - only what `kind` gives is looked up here. The client draws them from their
// own pictures (assetcreation/createwildplant.js).
const VILLAGE_PLACE_ID = 1;
exports.PLANT_REGROW_MS = 10 * 60 * 1000;
const plant = (name, dn, pieces, rarity, desc) => () => ({
    itemId: (0, tools_1.randNumString)(), name, dn, itemCateg: "crafting", itemType: "material",
    qnty: 1, price: { coinType: "bronze", pieces }, desc, rarity,
});
// near / far: how many patches of it by the market and further out. each: plants in a patch.
// The items are the client's own too (staticRecources/resourceLoot.js, which prices the quests) - change one,
// change the other
exports.WILD_PLANTS = [
    { kind: "lotusherb", near: 3, far: 4, each: [2, 3], item: plant("lotusherb", "Lotus Herb", 3, "common", "Purple spikes over fat green leaves. Boil it for tea, or mash it onto a sore leg.") },
    { kind: "whitedaisy", near: 3, far: 3, each: [2, 3], item: plant("whitedaisy", "White Daisy", 2, "common", "A bunch of white daisies, picked in the village. No use at all, except to the person you give them to.") },
    { kind: "rainbowrose", near: 2, far: 3, each: [1, 2], item: plant("rainbowrose", "Rainbow Rose", 6, "uncommon", "Every petal's a different colour, and nobody planted it. There are never many. Mind the thorns.") },
];
const plantKind = (kind) => exports.WILD_PLANTS.find(p => p.kind === kind);
exports.plantKind = plantKind;
// [x, z] - villageChestSpots.ts's open ground, less what's on a path, within 5 of a villager, or within a patch's
// reach of a rock, a bush or a tree (worked out once from the client's constants/places/village.js, 2026-12-30).
// Change the village's seed or what's in it and these need working out again. The ground is flat (y 0).
// NEAR: within 62 of the market, where a new player first walks
const NEAR_SPOTS = [
    [14, -30], [-22, -10], [22, -14], [-18, -38], [-26, -30], [26, -26], [-34, -22], [14, -46], [14, 14], [-26, -46],
    [-26, 10], [-34, -38], [-18, -54], [26, 10], [38, -18], [22, -54], [6, 26], [-46, -10], [-22, 22], [-46, -34],
    [-6, 30], [-34, -54], [46, -34], [-18, -66], [-34, 22], [38, -50], [-42, 14], [30, 22], [50, -22], [50, -10],
    [22, 30], [-18, 34], [-50, -46], [26, -66], [6, 38], [38, -62], [-62, -10], [-10, 42], [-34, -70], [-14, -78],
];
const FAR_SPOTS = [
    [-42, 30], [58, -38], [-62, 10], [-50, -66], [-66, -42], [-26, -82], [22, -82], [66, -10], [42, 38], [-6, 54],
    [46, -74], [58, 26], [-6, -94], [62, -62], [-82, -22], [78, -30], [-54, 46], [-74, -62], [18, -102], [22, 66],
    [-30, 66], [-34, -102], [-58, -90], [90, -14], [-82, 30], [78, 30], [46, -98], [66, 46], [90, -46], [-10, 78],
    [94, 6], [-74, 54], [66, -94], [82, -78], [-98, -58], [-106, -22], [6, -122], [-54, 74], [50, 74], [10, 90],
    [-106, 14], [34, 86], [-38, 86], [34, -122], [-38, -122], [110, -18], [86, 54], [-102, 38], [62, -114], [-114, -46],
    [-14, 98], [-98, -86], [102, 38], [-66, -118], [110, -58], [-94, 58], [114, 14], [-58, 94], [-94, -106], [98, -98],
    [74, 86], [110, -82], [42, 106], [-34, 110], [-122, -74], [14, 114], [82, -122], [-114, 58], [98, 74], [-14, 118],
    [-86, 94], [114, 62], [70, 106], [-122, -98], [-110, 82], [-62, 118], [-114, -118], [110, -118], [94, 106], [-82, 122],
    [114, 98], [-110, 110], [110, 122],
];
// how far a patch's plants stand from its middle - the supply chest can turn up on the middle itself
const PATCH_RADIUS = { min: 0.9, max: 1.4 };
const round2 = (n) => Math.round(n * 100) / 100;
function shuffled(list) {
    const out = list.slice();
    for (let i = out.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [out[i], out[j]] = [out[j], out[i]];
    }
    return out;
}
function patch(kind, [x, z], each) {
    const n = each[0] + Math.floor(Math.random() * (each[1] - each[0] + 1));
    const turn = Math.random() * Math.PI * 2;
    return Array.from({ length: n }, (_, i) => {
        // round the middle, so no two stand in each other
        const a = turn + i / n * Math.PI * 2, r = PATCH_RADIUS.min + Math.random() * (PATCH_RADIUS.max - PATCH_RADIUS.min);
        return {
            mushroomId: (0, tools_1.randNumString)(), kind, currentPlaceId: VILLAGE_PLACE_ID, regrowMs: exports.PLANT_REGROW_MS,
            pos: { x: round2(x + Math.cos(a) * r), y: 0, z: round2(z + Math.sin(a) * r) },
        };
    });
}
// fresh spots every server start; what's picked comes back on its own spot
function plantVillage() {
    const near = shuffled(NEAR_SPOTS), far = shuffled(FAR_SPOTS);
    return exports.WILD_PLANTS.flatMap(({ kind, near: n, far: f, each }) => [...near.splice(0, n), ...far.splice(0, f)].flatMap(spot => patch(kind, spot, each)));
}
exports.VILLAGE_PLANTS = plantVillage();
