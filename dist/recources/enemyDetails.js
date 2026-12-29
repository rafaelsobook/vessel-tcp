"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.OPENWORLD_ENEMY_BANDS = exports.OPENWORLD_SLIME_TERRITORY = void 0;
const tools_1 = require("../tools/tools");
const coreDetails_1 = require("./coreDetails");
const graveyards_1 = require("./graveyards");
const enemiesInDungeon_1 = require("./enemiesInDungeon");
const castleDummies_1 = require("./castleDummies");
const enemyAttacks_1 = require("./enemyAttacks");
const genenemy_1 = require("../generate-datas/genenemy");
const genenemy_2 = require("../generate-datas/genenemy");
// the twin beasts' field in the village (placeId 1) - see the list below
const VILLAGE_BEASTS_AT = { x: -44, z: -68 };
const VILLAGE_BEAST_RESPAWN_MS = 3 * 60 * 1000;
function villageBeasts() {
    const { x, z } = VILLAGE_BEASTS_AT;
    return [
        ...(0, genenemy_2.generateMythicBeast)("eldrys", 1, 1, 4, "fixed", x - 3, z),
        ...(0, genenemy_2.generateMythicBeast)("vaelron", 1, 1, 4, "fixed", x + 3, z),
    ].map(beast => ({ ...beast, respawnDetails: { willRespawn: true, respawnTime: VILLAGE_BEAST_RESPAWN_MS } }));
}
// and in the open world (placeId 888; the user, 2026-12-26: "place the two mythical beasts in openworld"): the flat, dry
// clearing off the north-east road, 870 m out - 65 m from the road, 100+ from the nearest graveyard, no castle, crag,
// river or hidden place near it. They stand 28 m apart, a little past how far each one sees (26): you can start on one
// without the other, till it hears its twin fall. Five minutes after it falls, each is back
const OPENWORLD_BEASTS_AT = { x: 625, z: 1125 };
const OPENWORLD_BEAST_RESPAWN_MS = 5 * 60 * 1000;
function openworldBeasts() {
    const { x, z } = OPENWORLD_BEASTS_AT;
    return [
        ...(0, genenemy_2.generateMythicBeast)("eldrys", 1, 888, 4, "fixed", x - 10, z + 10),
        ...(0, genenemy_2.generateMythicBeast)("vaelron", 1, 888, 4, "fixed", x + 10, z - 10),
    ].map(beast => ({ ...beast, respawnDetails: { willRespawn: true, respawnTime: OPENWORLD_BEAST_RESPAWN_MS } }));
}
let monolithBodyHeight = 2;
// openworld (placeId 888) enemy territory - every enemy placed there (both
// the static OPENWORLD_ENEMY_BANDS population below AND any index.ts spawns
// dynamically topped up on top of them) carries this same object on
// .territory, a shared reference rather than a fresh copy per enemy.
// Centered on infterrain's own SPAWN_X/SPAWN_Z (0, 500) - same center every
// band below is already scattered around. maxDist (3400) matches
// OPENWORLD_ENEMY_BANDS' own outermost band (straywolf, ...-3400) exactly -
// see that table further down for the real per-type radius breakdown; kept
// as its own separate constant here only because this whole object needs to
// exist before withTerritory (right below) can reference it, and
// withTerritory itself needs to exist before OPENWORLD_ENEMY_BANDS' own
// static population uses it. Keep these two in sync if either end of the
// outermost band ever changes.
exports.OPENWORLD_SLIME_TERRITORY = { center: { x: 0, y: 0, z: 500 }, minDist: 0, maxDist: 3400 };
// applies OPENWORLD_SLIME_TERRITORY to every enemy a generator call
// produced - .map() instead of baking .territory into the shared
// slimeBase/fireSlimeBase/electricSlimeBase templates themselves
// (genenemy.ts), since those generators are generic/reusable for any
// future placeId, not just this openworld population
function withTerritory(enemies) {
    return enemies.map(enem => ({ ...enem, territory: exports.OPENWORLD_SLIME_TERRITORY }));
}
const enemyInterface = {
    currentPlaceId: 1,
    _id: `${(0, tools_1.randNumString)()}`,
    encounterSound: false,
    // reverted from a leftover TEMP DEBUG value (999999 - bumped way up to
    // make a since-fixed "other player also gets exp" multiplayer bug easy
    // to reproduce, never reverted after). The three live entries that
    // spread this (waterslime/fireslime/electricslime below) all set their
    // own real expToGain explicitly now anyway - this is just a sane
    // fallback default for anything else built from enemyInterface without
    // its own override, not a value anything currently actually relies on.
    expToGain: 50,
    // was 1.8 - unified to match genenemy.ts's own slimeBase (openworld
    // waterslime/fireslime/electricslime), so the same-named slime is the
    // same size everywhere instead of visibly taller in the village than
    // in the open world
    bodyHeight: 1,
    bodyWidenes: .9,
    origPos: { x: 3.6, y: 0, z: 130 },
    effects: [
        { effectType: 'spdrain', chance: 10, permanent: false, dn: 'SP Drained', spcost: 20, hpcost: 0, mpcost: 0, hungercost: 4, energycost: 0 },
    ],
    effectsWhenHit: [
        { effectType: 'spdrain', chance: 10, permanent: false, dn: 'SP Drained', spcost: 20, hpcost: 0, mpcost: 0, hungercost: 4, energycost: 0 }
    ],
    titles: ['human killer'],
    skills: [],
    aptitude: ['light'],
    blessings: [],
    status: [],
    regens: { sp: 1, hp: 1, mana: 1 },
    monsSoul: 2,
    race: "monster",
    characterType: "enemy",
    actionType: "chasing",
    _isMoving: false,
    _targetId: false,
    _dirTarg: { x: 0, y: 0, z: 0 },
    _attacking: false,
    _canAttack: true, // If stunned turn to false
    _disabled: false, // skill.enemyBind - see index.ts's enemyBind handler
    _cursed: false, // dark magic's curse - see index.ts's enemyCurse handler
    weaponBlocking: false,
    magicBlocking: false,
    IsInVulnerable: false,
    loots: [coreDetails_1.simpleCoreLoot],
    // 10s - matching slimeBase's own respawnTime (genenemy.ts) now, so
    // village and openworld slimes respawn at the same rate instead of
    // this being 5s while openworld's own slimeBase was 15s for no
    // particular reason
    respawnDetails: {
        willRespawn: true,
        respawnTime: 10 * 1000,
    }
};
// --- OPENWORLD (placeId 888) RADIAL BANDING ---
// Single source of truth for "how far from center does each enemy type
// spawn," centered on OPENWORLD_SLIME_TERRITORY's own (0, 500) (infterrain's
// SPAWN_X/SPAWN_Z, also the player's own openworld spawn point). Ordered
// nearest-to-farthest, matching the intended difficulty progression a
// player walking straight out from spawn should actually encounter:
// waterslime -> fireslime -> electricslime -> orangelith -> darkslime ->
// deer (all six coats) -> straywolf (the wild, far out - a big pack). Bands are contiguous and non-overlapping by construction (each
// one's minDist is the previous one's maxDist) - keep them that way when
// tuning, or two types end up sharing ground again.
//
// Used for BOTH the static population below (one flatMap instead of six
// hand-typed withTerritory(generateX(...)) calls that could silently drift
// out of sync with each other - which is exactly what had happened here:
// the six calls used to be typed in a completely different order than their
// own radius numbers actually put them in, so reading the file top-to-bottom
// never matched what a player walking outward actually ran into) AND
// index.ts's own dynamic top-up interval, which used to pick a generator
// UNIFORMLY AT RANDOM across all five types regardless of the player's
// actual distance from center - see that file's own comment on
// OPENWORLD_ENEMY_BANDS for the full "why" this was the real bug behind
// seeing the wrong monsters near spawn. The static rings below were always
// correctly banded; the dynamic top-up that keeps the world populated as
// players roam/kill things was not, and it runs far more often (every 500ms,
// per player) than the one-time static build.
//
// areaSize (unused by "ring" scatter itself, kept only because
// generateEnemies' own signature still takes one) is derived here as
// maxDist*2, same "roughly 2x maxRadius" convention this file's own
// generator calls always used by hand.
exports.OPENWORLD_ENEMY_BANDS = [
    { generator: genenemy_1.generateSlimes, name: "waterslime", count: 15, minDist: 100, maxDist: 150 },
    { generator: genenemy_1.generateFireSlimes, name: "fireslime", count: 50, minDist: 150, maxDist: 450 },
    { generator: genenemy_1.generateElectricSlimes, name: "electricslime", count: 50, minDist: 450, maxDist: 850 },
    { generator: genenemy_1.generateMonoliths, name: "orangelith", count: 5, minDist: 850, maxDist: 950 },
    { generator: genenemy_1.generateDarkSlimes, name: "darkslime", count: 50, minDist: 950, maxDist: 2000 },
    { generator: genenemy_1.generateWildDeer, name: "deer", count: 18, minDist: 2000, maxDist: 2600 },
    { generator: genenemy_1.generateStrayWolves, name: "straywolf", count: 40, minDist: 2600, maxDist: 3400 },
];
exports.default = [
    // openworld (placeId 888) - the six bands above, in the exact same
    // nearest-to-farthest order they're declared in (see that table's own
    // header comment). 50/50/50 for the three common trash-mob bands (down
    // from an initial 250/250 - static population is deliberately sparse
    // now, index.ts's own dynamic top-up interval tops territory up near
    // whichever players are actually out there instead of pre-building the
    // whole area upfront - see client/src/sockets/renderer.js's own
    // OPENWORLD_PLACE_ID distance-based mesh hiding for how the client keeps
    // this affordable regardless of how many end up alive at once), 5/10 for
    // the two rarer/tougher single-type bands (orangelith/deer).
    ...exports.OPENWORLD_ENEMY_BANDS.flatMap(band => withTerritory(band.generator(band.count, 888, band.maxDist * 2, "ring", 0, 500, band.minDist, band.maxDist))),
    // graveyard ghosts (placeId 888, openworld) - one group per plot in
    // graveyards.ts (the mirror of the client's constants/graveyards.js).
    // 0.8x each plot's areaSize as the scatter square keeps every ghost
    // comfortably inside creategraveyard.js's fence line instead of right
    // on top of it. ghostsForGraveyard scales the count by plot area -
    // sparse and elite, not one of the OPENWORLD_ENEMY_BANDS' trash-mob
    // fields. The client only builds an openworld enemy within 300 units
    // (worldsocket.js's OPENWORLD_ENEMY_CREATE_DIST), so ghosts at plots
    // nobody is near cost nothing there.
    ...graveyards_1.OPENWORLD_GRAVEYARDS.flatMap(plot => (0, genenemy_1.generateGhosts)((0, graveyards_1.ghostsForGraveyard)(plot.areaSize), 888, plot.areaSize * 0.8, "square", plot.position.x, plot.position.z)),
    // the four standing wolves (genenemy.ts's standingWolfBase) - far too
    // strong for the village, so they live out in the stray wolves' band
    // (2600-3400 from the openworld centre (0, 500)), one to a direction,
    // the stronger the farther out: Vargoth NE ~2700, Zareth S ~2900,
    // Morvane SW ~3100, Skallgrim NW ~3300. Each spot was picked off the real
    // terrain - dry (above the river/water level) and flat for a few units
    // around.
    ...(0, genenemy_1.generateStandingWolf)("vargoth", 1, 888, 300, "fixed", 1350, 2838),
    ...(0, genenemy_1.generateStandingWolf)("zareth", 1, 888, 300, "fixed", 751, -2301),
    ...(0, genenemy_1.generateStandingWolf)("morvane", 1, 888, 300, "fixed", -2192, -1692),
    ...(0, genenemy_1.generateStandingWolf)("skallgrim", 1, 888, 300, "fixed", -2858, 2150),
    // Eldrys and Vaelron, off the north-east road (above)
    ...openworldBeasts(),
    // single lesserdemon - removed for now (was at (85, 585), ~120 units
    // from the true openworld center (0, 500), inside waterslime's own
    // 100-150 band - see git history/prior comment here for the full
    // "was (-34, 70), nowhere near center" fix this position itself was).
    // Re-add with `...generateLesserDemons(1, 888, 300, "fixed", 85, 585),`
    // if/when this comes back.
    { ...enemyInterface,
        _id: `${(0, tools_1.randNumString)()}`,
        maxDistance: 0.5,
        x: 3.6,
        y: 0,
        z: 130,
        name: "waterslime",
        dn: "Slime",
        modelStyle: "slime",
        elementType: "water",
        aptitude: ['water'],
        // ducks a fifth of the plain close-range swings - genenemy.ts's slimeBase
        dockChance: 0.2,
        stats: {
            dmg: 5,
            magDmg: 1,
            spd: 3.3,
            atkSpd: 2,
            accuracy: 1,
            critical: 1.4,
        },
        lvl: 1,
        // placed by hand, so scaled here (genenemy.ts's ENEMY_HP_SCALE) - 580 before
        hp: (0, genenemy_1.scaledHp)(580),
        maxHp: (0, genenemy_1.scaledHp)(580),
        loots: [coreDetails_1.waterslimeCoreLoot],
        // own explicit value now, not enemyInterface's shared 999999 debug
        // leftover - weakest slime variant, so the smallest exp
        expToGain: (0, genenemy_1.scaledExp)(50),
        // deathSound: "slimedeath",
    },
    // fireslime/electricslime - same spot/stats as the waterslime above,
    // just spaced a few units apart along x (3.6/6.6/9.6) so all three spawn
    // side by side instead of overlapping, placeId 1 (village) - see
    // enemyInterface's own currentPlaceId. Client-side, modelStyle "slime"
    // reuses the exact same slime.glb as waterslime (see client/src/enemies/
    // createEnemy.js), and elementType now actually picks the material's
    // color too (SLIME_ELEMENT_COLORS in skins.js - orange-red for fire,
    // yellow for electric, the original green for water/anything else).
    { ...enemyInterface,
        _id: `${(0, tools_1.randNumString)()}`,
        maxDistance: 0.5,
        x: 6.6,
        y: 0,
        z: 130,
        name: "fireslime",
        dn: "Fire Slime",
        modelStyle: "slime",
        elementType: "fire",
        aptitude: ['fire'],
        // Elite Skill (skillrank 1) matching its element - see createEnemy.js's
        // enemy skill-casting setInterval (SKILLS_BY_NAME resolves this name
        // to the real skill object client-side)
        skills: ['flamebrand'],
        // see createEnemy.js's own dodge-detection interval
        canDodge: true,
        // a ranged attack beside its skill (client/src/enemies/rangeAttack.js):
        // past melee reach it puffs up and lobs a fireball at where its target
        // is headed - a ring on the ground shows where it'll come down. Caught in
        // the blast, they're thrown back burnt to a crisp (effects/scorch.js).
        // color: red, blue, green, purple, white or any "#rrggbb" (effects/fireball.js)
        rangeAtkDetails: { range: 15, modelName: false, projectileDet: { pType: "fireball", color: "red" }, soundWhenHit: "firehit", victimAnimation: "hit_struct1" },
        // the body slam - knockback and stun (recources/enemyAttacks.ts)
        additionalAttacks: [enemyAttacks_1.SLIME_BASH_ATTACK],
        stats: {
            dmg: 5,
            magDmg: 1,
            spd: 3.3,
            atkSpd: 2,
            accuracy: 1,
            critical: 1.4,
        },
        lvl: 1,
        // placed by hand, so scaled here (genenemy.ts's ENEMY_HP_SCALE) - 580 before
        hp: (0, genenemy_1.scaledHp)(580),
        maxHp: (0, genenemy_1.scaledHp)(580),
        loots: [coreDetails_1.fireslimeCoreLoot],
        expToGain: (0, genenemy_1.scaledExp)(200),
        // deathSound: "slimedeath",
    },
    { ...enemyInterface,
        _id: `${(0, tools_1.randNumString)()}`,
        maxDistance: 0.5,
        x: 9.6,
        y: 0,
        z: 130,
        name: "electricslime",
        dn: "Electric Slime",
        modelStyle: "slime",
        // "lightning" not "electric" - matches the game's own established
        // element vocabulary (see npcDetails.js's crystal NPC dialogue:
        // "Fire, water, wind, earth, lightning, light, dark...") and every
        // other aptitude entry in this codebase, none of which ever use
        // "electric"
        elementType: "lightning",
        aptitude: ['lightning'],
        // Elite Skill (skillrank 1) matching its element - see
        // client/src/staticRecources/skillsData.js's lightningboltSkill
        skills: ['lightningbolt', 'voltstep'],
        // see createEnemy.js's own dodge-detection interval
        canDodge: true,
        // ducks half of the plain close-range swings - genenemy.ts's
        // electricSlimeBase
        dockChance: 0.5,
        // a ranged attack beside its skill (client/src/enemies/rangeAttack.js):
        // past melee reach it charges, then strikes a lightning bolt at its
        // target - the victim lit up to the bones (effects/electrocute.js)
        rangeAtkDetails: { range: 15, modelName: false, projectileDet: { pType: "lightning", color: "yellow" }, soundWhenHit: "electrichit", victimAnimation: "electrified" },
        // the body slam - knockback and stun (recources/enemyAttacks.ts)
        additionalAttacks: [enemyAttacks_1.SLIME_BASH_ATTACK],
        stats: {
            dmg: 5,
            magDmg: 1,
            spd: 3.3,
            atkSpd: 2,
            accuracy: 1,
            critical: 1.4,
        },
        lvl: 1,
        // placed by hand, so scaled here (genenemy.ts's ENEMY_HP_SCALE) - 580 before
        hp: (0, genenemy_1.scaledHp)(580),
        maxHp: (0, genenemy_1.scaledHp)(580),
        loots: [coreDetails_1.electricslimeCoreLoot],
        expToGain: (0, genenemy_1.scaledExp)(500),
        // deathSound: "slimedeath",
    },
    // the deer and the stray wolf that ended this row live in the openworld
    // now (OPENWORLD_ENEMY_BANDS - all six deer coats mixed, genenemy.ts's
    // generateWildDeer; the wolves out past them, hunting in packs)
    // no ghosts in the village's graveyard (localroomdb.js's graveYards entry,
    // (55, 10)) any more - taken out on request; ghosts haunt the openworld's
    // graveyards (above) and the dungeons only
    // procedural dungeons (placeId 12) - ghosts through the rooms, a lesser
    // demon boss on the dais; placement lives in enemiesInDungeon.ts
    ...enemiesInDungeon_1.DUNGEON_ENEMIES,
    // the castles' training dummies (openworld, placeId 888) - three in every drill yard; they swing back
    ...(0, castleDummies_1.castleDummies)(),
    // ELDRYS AND VAELRON in the village (placeId 1; the user, 2026-12-23: "put the two mythical beast in the
    // Village I want to fight them"), side by side in the open field south-west of the spawn, ~72 m out:
    // generateArea's houses and trees (seed 12365) stand 26+ m off, the village's people near the spawn. The
    // client loads their glb here (containers.js MYTHIC_BEAST_PLACES). Unlike the Twinhorn Deep's pair they come
    // back, each 3 min after it falls (index.ts respawnLater)
    ...villageBeasts(),
    // {...enemyInterface,
    //     _id: `${randNumString()}`,
    //     x: 3.6,
    //     y: 0,
    //     z: 130,
    //     name: "dirtGoblin",
    //     dn: "dirt goblin",
    //     modelStyle: "goblin",
    // },
    // {...enemyInterface,
    //     _id: `${randNumString()}`,
    //     x: -3.6,
    //     y: 0,
    //     z: 130,
    //     name: "orangelith",
    //     dn: "Monolith",
    //     modelStyle: "monolith",
    // },
    // dummy on training hall
    // {
    //     ...enemyInterface,
    //     _id: `${randNumString()}`,
    //     x: 0,
    //     z: 5,
    //     origPos: { x: 0, z: 5 },
    //     currentPlace: "churchTrainingHall",
    //     actionType: "idle",
    //     name: "wooddummy",
    //     dn: "Wood Dummy",
    //     modelStyle: "dummy",
    //     deathSound: "brokenWoodS",
    //     hp: 300,
    //     maxHp: 300,
    //     stats: { dmg: 1, magDmg: 1, accuracy: 0, critical: 1.4, spd: 3, atkSpd: 1 },
    //     loots: []
    // },
    // {
    //     ...enemyInterface,
    //     _id: `${randNumString()}`,
    //     x: -3,
    //     z: 5,
    //     origPos: { x: -3, z: 5 },
    //     currentPlace: "churchTrainingHall",
    //     actionType: "idle",
    //     name: "wooddummy",
    //     dn: "Wood Dummy",
    //     modelStyle: "dummy",
    //     deathSound: "brokenWoodS",
    //     hp: 30,
    //     maxHp: 30,
    //     stats: { dmg: 1, magDmg: 1, accuracy: 0, critical: 1.4, spd: 3, atkSpd: 1 },
    //     loots: []
    // },
    // {
    //     ...enemyInterface,
    //     _id: `${randNumString()}`,
    //     x: 1,
    //     z: 5,
    //     origPos: { x: 1, z: 5 },
    //     currentPlace: "churchTrainingHall",
    //     actionType: "idle",
    //     name: "wooddummy",
    //     dn: "Wood Dummy",
    //     modelStyle: "dummy",
    //     deathSound: "brokenWoodS",
    //     hp: 30,
    //     maxHp: 30,
    //     stats: { dmg: 1, magDmg: 1, accuracy: 0, critical: 1.4, spd: 3, atkSpd: 1 },
    //     loots: []
    // },
    // // goblins - afterWarScene
    // { ...enemyInterface, _id: `${randNumString()}`, x: -30, z: -30, origPos: { x: -30, z: -30 }, currentPlace: "afterWarScene" },
    // { ...enemyInterface, _id: `${randNumString()}`, x: 1, z: 55, origPos: { x: 1, z: 55 }, currentPlace: "afterWarScene" },
    // { ...enemyInterface, _id: `${randNumString()}`, x: 10, z: 40, origPos: { x: 10, z: 40 }, currentPlace: "afterWarScene" },
    // { ...enemyInterface, _id: `${randNumString()}`, x: -12, z: -34, origPos: { x: -12, z: -34 }, currentPlace: "afterWarScene" },
    // { ...enemyInterface, _id: `${randNumString()}`, x: -20, z: -38, origPos: { x: -12, z: -34 }, currentPlace: "afterWarScene" },
    // // monolith - afterWarScene
    // {
    //     ...enemyInterface,
    //     _id: `${randNumString()}`,
    //     x: -5,
    //     z: 45,
    //     bodyHeight: monolithBodyHeight,
    //     origPos: { x: -5, z: 45 },
    //     currentPlace: "afterWarScene",
    //     actionType: "dynamic",
    //     rangeAtkDetails: { range: 15, modelName: "sting", soundWhenHit: "struckS" },
    //     name: "orangelith",
    //     dn: "Orange Lith",
    //     modelStyle: "monolith",
    //     deathSound: "beeS",
    //     encounterSound: "beeS",
    //     hp: 5700,
    //     maxHp: 5700,
    //     stats: { dmg: 40, magDmg: 1, accuracy: 1, critical: 1.4, spd: 3, atkSpd: 2.9 },
    //     loots: [simpleCoreLoot],
    //     respawnDetails: { willRespawn: true, respawnTime: 30 * 1000 },
    //     effects: [{ effectType: 'poisoned', chance: 10, permanent: true, dn: 'Venom Extracted', spcost: 20, hpcost: 10, mpcost: 0, hungercost: 4, energycost: 0 }],
    // },
    // // goblins - ogresforest
    // { ...enemyInterface, _id: `${randNumString()}`, x: -12, z: -34, origPos: { x: -12, z: -34 }, currentPlace: "ogresforest" },
    // { ...enemyInterface, _id: `${randNumString()}`, x: -20, z: -38, origPos: { x: -12, z: -34 }, currentPlace: "ogresforest" },
    // // monoliths - ogresforest
    // {
    //     ...enemyInterface,
    //     _id: `${randNumString()}`,
    //     x: -5,
    //     z: 45,
    //     bodyHeight: monolithBodyHeight,
    //     origPos: { x: -5, z: 45 },
    //     currentPlace: "ogresforest",
    //     actionType: "dynamic",
    //     rangeAtkDetails: { range: 15, modelName: "sting", soundWhenHit: "struckS" },
    //     name: "orangelith",
    //     dn: "Orange Lith",
    //     modelStyle: "monolith",
    //     deathSound: "beeS",
    //     encounterSound: "beeS",
    //     hp: 5700,
    //     maxHp: 5700,
    //     stats: { dmg: 40, magDmg: 1, accuracy: 1, critical: 1.4, spd: 3, atkSpd: 2.9 },
    //     loots: [simpleCoreLoot],
    //     respawnDetails: { willRespawn: true, respawnTime: 30 * 1000 },
    //     effects: [{ effectType: 'poisoned', chance: 10, permanent: true, dn: 'Venom Extracted', spcost: 20, hpcost: 10, mpcost: 0, hungercost: 4, energycost: 0 }],
    // },
    // {
    //     ...enemyInterface,
    //     _id: `${randNumString()}`,
    //     x: 5,
    //     z: 40,
    //     bodyHeight: monolithBodyHeight,
    //     origPos: { x: -5, z: 45 },
    //     currentPlace: "ogresforest",
    //     actionType: "dynamic",
    //     rangeAtkDetails: { range: 15, modelName: "sting", soundWhenHit: "struckS" },
    //     name: "orangelith",
    //     dn: "Orange Lith",
    //     modelStyle: "monolith",
    //     deathSound: "beeS",
    //     encounterSound: "beeS",
    //     hp: 5700,
    //     maxHp: 5700,
    //     stats: { dmg: 40, magDmg: 1, accuracy: 1, critical: 1.4, spd: 3, atkSpd: 2.9 },
    //     loots: [simpleCoreLoot],
    //     respawnDetails: { willRespawn: true, respawnTime: 30 * 1000 },
    //     effects: [{ effectType: 'poisoned', chance: 10, permanent: true, dn: 'Venom Extracted', spcost: 20, hpcost: 10, mpcost: 0, hungercost: 4, energycost: 0 }],
    // },
    // {
    //     ...enemyInterface,
    //     _id: `${randNumString()}`,
    //     x: -5,
    //     z: -35,
    //     bodyHeight: monolithBodyHeight,
    //     origPos: { x: -5, z: 45 },
    //     currentPlace: "ogresforest",
    //     actionType: "dynamic",
    //     rangeAtkDetails: { range: 15, modelName: "sting", soundWhenHit: "struckS" },
    //     name: "orangelith",
    //     dn: "Orange Lith",
    //     modelStyle: "monolith",
    //     deathSound: "beeS",
    //     encounterSound: "beeS",
    //     hp: 5700,
    //     maxHp: 5700,
    //     stats: { dmg: 40, magDmg: 1, accuracy: 1, critical: 1.4, spd: 3, atkSpd: 2.9 },
    //     loots: [simpleCoreLoot],
    //     respawnDetails: { willRespawn: true, respawnTime: 30 * 1000 },
    //     effects: [{ effectType: 'poisoned', chance: 10, permanent: true, dn: 'Venom Extracted', spcost: 20, hpcost: 10, mpcost: 0, hungercost: 4, energycost: 0 }],
    // },
    // {
    //     ...enemyInterface,
    //     _id: `${randNumString()}`,
    //     x: 6,
    //     z: -35,
    //     bodyHeight: monolithBodyHeight,
    //     origPos: { x: -5, z: 45 },
    //     currentPlace: "ogresforest",
    //     actionType: "dynamic",
    //     rangeAtkDetails: { range: 15, modelName: "sting", soundWhenHit: "struckS" },
    //     name: "orangelith",
    //     dn: "Orange Lith",
    //     modelStyle: "monolith",
    //     deathSound: "beeS",
    //     encounterSound: "beeS",
    //     hp: 5700,
    //     maxHp: 5700,
    //     stats: { dmg: 40, magDmg: 1, accuracy: 1, critical: 1.4, spd: 3, atkSpd: 2.9 },
    //     loots: [simpleCoreLoot],
    //     respawnDetails: { willRespawn: true, respawnTime: 30 * 1000 },
    //     effects: [{ effectType: 'poisoned', chance: 10, permanent: true, dn: 'Venom Extracted', spcost: 20, hpcost: 10, mpcost: 0, hungercost: 4, energycost: 0 }],
    // },
    // // woodbane - ogresforest
    // {
    //     ...enemyInterface,
    //     _id: `${randNumString()}`,
    //     x: 0,
    //     z: 50,
    //     bodyHeight: 4.1,
    //     origPos: { x: -5, z: 45 },
    //     currentPlace: "ogresforest",
    //     actionType: "dynamic",
    //     rangeAtkDetails: { range: 25, modelName: "rock", soundWhenHit: "rockSmashS" },
    //     deathSound: "giantencounter",
    //     encounterSound: "giantencounter",
    //     name: "woodbane",
    //     dn: "Wood Bane",
    //     modelStyle: "woodbane",
    //     hp: 26700,
    //     maxHp: 26700,
    //     stats: { dmg: 90, magDmg: 1, accuracy: 4, critical: 1.4, spd: 3.6, atkSpd: 2.4 },
    //     loots: [mediumCoreLoot],
    //     respawnDetails: { willRespawn: true, respawnTime: 30 * 1000 },
    //     effects: [
    //         { effectType: 'spdrain', chance: 10, permanent: false, dn: 'SP Drained', spcost: 20, hpcost: 0, mpcost: 0, hungercost: 4, energycost: 0 },
    //     ],
    // },
];
