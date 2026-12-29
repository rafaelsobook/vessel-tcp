"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.MYTHIC_BEASTS = exports.FLEE_AT_MAX = exports.FLEE_AT_MIN = exports.scaledExp = exports.ENEMY_EXP_SCALE = exports.scaledHp = exports.ENEMY_HP_SCALE = exports.SCORPION_BOSSES = void 0;
exports.rollFleeAt = rollFleeAt;
exports.generateSlimes = generateSlimes;
exports.generateFireSlimes = generateFireSlimes;
exports.generateElectricSlimes = generateElectricSlimes;
exports.generateDarkSlimes = generateDarkSlimes;
exports.generateMonoliths = generateMonoliths;
exports.generateForestDeer = generateForestDeer;
exports.generateJasferDeer = generateJasferDeer;
exports.generateLuminaDeer = generateLuminaDeer;
exports.generateNightmareDeer = generateNightmareDeer;
exports.generateScorchDeer = generateScorchDeer;
exports.generateWisfDeer = generateWisfDeer;
exports.generateWildDeer = generateWildDeer;
exports.generateLesserDemons = generateLesserDemons;
exports.generateGhosts = generateGhosts;
exports.generateStrayWolves = generateStrayWolves;
exports.generateStandingWolf = generateStandingWolf;
exports.generateIceScorpions = generateIceScorpions;
exports.generateAntScorpions = generateAntScorpions;
exports.generateScorpionBoss = generateScorpionBoss;
exports.generateMythicBeast = generateMythicBeast;
const tools_1 = require("../tools/tools");
const coreDetails_1 = require("../recources/coreDetails");
const castles_1 = require("../recources/castles");
const crags_1 = require("../recources/crags");
const witchTowers_1 = require("../recources/witchTowers");
const safeZones_1 = require("../recources/safeZones");
const meatLoots_1 = require("../recources/meatLoots");
const enemyAttacks_1 = require("../recources/enemyAttacks");
// clear ground kept around each openworld castle when placing enemies - see
// generateEnemies
const CASTLE_SPAWN_MARGIN = 10;
const slimeBase = {
    maxDistance: 0.5,
    name: "waterslime",
    dn: "Slime",
    modelStyle: "slime",
    elementType: "water",
    stats: {
        dmg: 5,
        magDmg: 1,
        spd: 2.5,
        atkSpd: 2,
        accuracy: 1,
        critical: 1.4,
    },
    lvl: 1,
    hp: 1000,
    maxHp: 1000,
    // reverted from a leftover TEMP DEBUG value (999999 - bumped way up to
    // make a since-fixed "other player also gets exp" multiplayer bug easy
    // to reproduce, never reverted after). This is waterslime's OWN real
    // value now - the weakest slime variant, so the smallest exp - not just
    // a shared fallback: fireSlimeBase/electricSlimeBase/darkSlimeBase below
    // all override this explicitly with their own higher amount instead of
    // inheriting it.
    expToGain: 50,
    bodyHeight: 1.15,
    bodyWidenes: 0.9,
    effects: [
        { effectType: 'spdrain', chance: 10, permanent: false, dn: 'SP Drained', spcost: 20, hpcost: 0, mpcost: 0, hungercost: 4, energycost: 0 },
    ],
    effectsWhenHit: [
        { effectType: 'spdrain', chance: 10, permanent: false, dn: 'SP Drained', spcost: 20, hpcost: 0, mpcost: 0, hungercost: 4, energycost: 0 },
    ],
    titles: ['slime'],
    // tidalspikeSkill (client/src/staticRecources/skillsData.js) - element
    // "water", skillrank:1 ("Elite Skill"), same tier/stat shape
    // fireSlimeBase's own flamebrand and electricSlimeBase's own
    // lightningbolt already sit at (castDuration:2, skillCoolDown:1500, mp
    // demand:15, plusDmg:70) - waterslime was the only one of the four
    // slime variants with no skill at all until now. canDodge:true to match
    // (client/src/enemies/createEnemy.js's own dodge-detection interval
    // gates on this flag, same as the other three).
    skills: ['tidalspike'],
    canDodge: true,
    // ducks a plain close-range swing now and then (its "dock" clip - the
    // swing misses outright, createEnemy.js's atkCollider handler): the
    // smallest share of the slime family's. The variants spreading this set
    // their own - electric 0.5, dark 0.8 - or none (fire, below)
    dockChance: 0.2,
    aptitude: ['water'],
    blessings: [],
    status: [],
    regens: { sp: 1, hp: 1, mana: 1 },
    monsSoul: 1,
    race: "monster",
    characterType: "enemy",
    actionType: "chasing",
    _isMoving: false,
    _targetId: false,
    _dirTarg: { x: 0, y: 0, z: 0 },
    _attacking: false,
    _canAttack: true,
    _disabled: false, // skill.enemyBind - see index.ts's enemyBind handler
    _cursed: false, // dark magic's curse - see index.ts's enemyCurse handler
    weaponBlocking: false,
    magicBlocking: false,
    IsInVulnerable: false,
    loots: [coreDetails_1.waterslimeCoreLoot],
    // 10s - matching enemyInterface's own respawnTime (enemyDetails.ts) now,
    // so village and openworld slimes respawn at the same rate instead of
    // this being 15s while the village ones were 5s for no particular reason
    respawnDetails: {
        willRespawn: true,
        respawnTime: 10 * 1000,
    },
};
// fire/electric variants of slimeBase - same body/stats template, just the
// element/loot/skill swapped in, same pattern enemyDetails.ts's own
// standalone fireslime/electricslime entries (village, placeId 1) already
// use: skills: [elementSkill] (createEnemy.js's enemy skill-casting
// interval resolves this name to the real skill object client-side via
// SKILLS_BY_NAME) and canDodge: true (createEnemy.js's own dodge-detection
// interval). Both still spread via generateEnemies/scatterPosition exactly
// like generateSlimes does - only the base template differs.
const fireSlimeBase = {
    ...slimeBase,
    name: "fireslime",
    dn: "Fire Slime",
    elementType: "fire",
    titles: ['fire slime'],
    aptitude: ['fire'],
    skills: ['flamebrand'],
    canDodge: true,
    // no ducking - not the water slime's 0.2 (slimeBase) either
    dockChance: 0,
    // a ranged attack beside its skill (client/src/enemies/rangeAttack.js):
    // past melee reach it puffs up and lobs a fireball at where its target
    // is headed - a ring on the ground shows where it'll come down. Caught in
    // the blast, they're thrown back burnt to a crisp (effects/scorch.js).
    // color: red, blue, green, purple, white or any "#rrggbb" (effects/fireball.js)
    rangeAtkDetails: { range: 15, modelName: false, projectileDet: { pType: "fireball", color: "red" }, soundWhenHit: "firehit", victimAnimation: "hit_struct1" },
    // now and then a melee attack is a body slam instead: it knocks the
    // player back and leaves them stunned (recources/enemyAttacks.ts)
    additionalAttacks: [enemyAttacks_1.SLIME_BASH_ATTACK],
    loots: [coreDetails_1.fireslimeCoreLoot],
    expToGain: 200,
    hp: 2500,
    maxHp: 2500,
};
const electricSlimeBase = {
    ...slimeBase,
    name: "electricslime",
    dn: "Electric Slime",
    // "lightning" not "electric" - matches the game's own established
    // element vocabulary, same reasoning as enemyDetails.ts's own
    // standalone electricslime entry
    elementType: "lightning",
    titles: ['electric slime'],
    aptitude: ['lightning'],
    skills: ['lightningbolt', 'voltstep'],
    canDodge: true,
    // ducks a plain close-range swing (its "dock" clip) - this share of
    // them miss outright (createEnemy.js's atkCollider handler)
    dockChance: 0.5,
    // a ranged attack beside its skill (client/src/enemies/rangeAttack.js):
    // past melee reach it charges, then strikes a lightning bolt at its
    // target - the victim lit up to the bones (effects/electrocute.js)
    rangeAtkDetails: { range: 15, modelName: false, projectileDet: { pType: "lightning", color: "yellow" }, soundWhenHit: "electrichit", victimAnimation: "electrified" },
    // the body slam, same as fireSlimeBase's
    additionalAttacks: [enemyAttacks_1.SLIME_BASH_ATTACK],
    loots: [coreDetails_1.electricslimeCoreLoot],
    expToGain: 500,
    hp: 3000,
    maxHp: 3000,
};
// darkslime - the enemy filling OPENWORLD_SLIME_TERRITORY's far edge (past
// electricslime's own 600-1000 band, see enemyDetails.ts's withTerritory
// call for this one), so it's deliberately built as the toughest of the
// slime family rather than just another same-strength recolor: real stat
// bumps on top of slimeBase's own (lvl 1/hp 2580/dmg 5), not just a palette
// swap. shadowbolt (skillsData.js - element: "dark") already exists and is
// already enemy-usable (lesserDemonBase above casts it too), so reused
// as-is instead of inventing a new skill. elementType: "dark" resolves to
// the purple/black palette added in client/src/enemies/skins.js.
//
// Its fury cutters (rangeAtkDetails below) open you up: every cutter that
// lands leaves you bleeding - the standing wolves' bleed (client's
// characterstate.js tickBleed: 2% of max hp a second, lethal, until a cure
// lifts it), only certain rather than their claws' 25%. Its own copy rather
// than standingWolfBase's bleedEffect - that one's declared further down,
// after this object is already built.
const cutterBleedEffect = { effectType: 'bleed', chance: 100, permanent: true, dn: 'Bleeding', spcost: 0, hpcost: 0, mpcost: 0, hungercost: 0, energycost: 0 };
const darkSlimeBase = {
    ...slimeBase,
    name: "darkslime",
    dn: "Dark Slime",
    elementType: "dark",
    stats: {
        dmg: 10,
        magDmg: 10,
        spd: 3.5,
        atkSpd: 3,
        accuracy: 1.2,
        critical: 1.5,
    },
    lvl: 5,
    hp: 4200,
    maxHp: 4200,
    // bodyHeight/bodyWidenes intentionally NOT overridden here anymore -
    // used to be bigger (1.3/1.1) than slimeBase's own 1/0.9 to read as
    // visibly heftier at a glance, matching its higher stats, but all four
    // slime types are unified to the same size now - "toughest of the
    // family" is still true (stats above), just not telegraphed by size
    titles: ['dark slime'],
    aptitude: ['dark'],
    skills: ['shadowbolt'],
    canDodge: true,
    // ducks a plain close-range swing (its "dock" clip) - this share of
    // them miss outright (createEnemy.js's atkCollider handler)
    dockChance: 0.8,
    // a ranged attack beside its skill (client/src/enemies/rangeAttack.js):
    // past melee reach it draws itself in, a glint flashes off it, lanes light
    // up fanned out at its target, and it throws 2-3 crescents of its own dark
    // liquid down them (models/projectiles/crescent.glb - effects/darkSlash.js),
    // one after another. Every one that cuts you hits for its dmg and leaves
    // you bleeding (effects, on top of its own melee effects - the client's
    // landOnMe). Cut, you're shoved back and stagger (effects/slashed.js).
    // color: purple or any "#rrggbb". Its sounds are made in code, darkCutS
    // among them (effects/darkSlashSounds.js).
    rangeAtkDetails: { range: 15, modelName: false, projectileDet: { pType: "darkslash", color: "purple", slashes: [2, 3] }, soundWhenHit: "darkCutS", victimAnimation: "hit_struct1", effects: [cutterBleedEffect] },
    loots: [coreDetails_1.darkslimeCoreLoot],
    expToGain: 2000,
};
const monolithBase = {
    // was 4.5 - way past melee reach (renderer.js's chase loop stops
    // advancing once dist < maxDistance, and createEnemy.js's attack()
    // uses the same field for its own range check), so it stopped and
    // "attacked" from 4.5 units out with nothing ever visually connecting.
    // 0.7 is a real melee reach, roughly matching slimeBase's own
    // maxDistance-to-bodyWidenes ratio (0.5/0.9) with a little extra for
    // this enemy's taller frame (bodyHeight 2). Its reach past that is
    // rangeAtkDetails below - the sonic boom.
    maxDistance: 0.7,
    elementType: "earth",
    name: "orangelith",
    dn: "Orange Lith",
    modelStyle: "monolith",
    // see client/src/enemies/createEnemy.js's own dodge-detection interval
    canDodge: true,
    // was dmg:2/magDmg:1/accuracy:1/critical:1.4 - identical to or actually
    // LOWER than slimeBase's own dmg:5 despite monolith being lvl 10 vs
    // slime's lvl 1 and having 5700 hp vs 2580. Bumped so monolith is
    // genuinely tougher than electricSlimeBase (which spreads slimeBase's
    // stats unchanged) in melee dmg/magDmg/accuracy/critical too, not just
    // hp/spd/atkSpd.
    stats: {
        dmg: 12,
        magDmg: 4,
        spd: 7,
        atkSpd: 2.9,
        accuracy: 1.3,
        critical: 1.6,
    },
    lvl: 10,
    hp: 5700,
    maxHp: 5700,
    expToGain: 600,
    bodyHeight: 2,
    bodyWidenes: 1.1,
    actionType: "chasing",
    // a ranged attack beside its skill (client/src/enemies/rangeAttack.js):
    // past melee reach it hums itself up, the lane it'll fire down lights up
    // on the ground, and a sonic boom tears down it (effects/sonicBoom.js).
    // Caught in it, they're thrown down the lane, ears ringing
    // (effects/concussed.js). Its sounds are made in code, sonichit among
    // them (effects/sonicSounds.js).
    // color: orange, blue, purple, green, white or any "#rrggbb"
    rangeAtkDetails: { range: 15, modelName: false, projectileDet: { pType: "sonic", color: "orange" }, soundWhenHit: "sonichit", victimAnimation: "hit_struct1" },
    deathSound: "beeS",
    encounterSound: "beeS",
    effects: [
        { effectType: 'poisoned', chance: 10, permanent: true, dn: 'Venom Extracted', spcost: 20, hpcost: 10, mpcost: 0, hungercost: 4, energycost: 0, soundPlayPerDmg: 'dmgpm' },
    ],
    effectsWhenHit: [],
    titles: ['stinger'],
    // stoneshard (skillsData.js - earth, projectileStyle "blade", same
    // safe-for-enemies style flamebrand/lightningbolt already use) -
    // resolved client-side via SKILLS_BY_NAME, same generic det.skills-
    // driven casting interval fireslime/electricslime already use
    // (createEnemy.js)
    skills: ['stoneshard'],
    aptitude: ['poison'],
    blessings: [],
    status: [],
    regens: { sp: 1, hp: 1, mana: 1 },
    monsSoul: 2,
    race: "monster",
    characterType: "enemy",
    _isMoving: false,
    _targetId: false,
    _dirTarg: { x: 0, y: 0, z: 0 },
    _attacking: false,
    _canAttack: true,
    _disabled: false, // skill.enemyBind - see index.ts's enemyBind handler
    _cursed: false, // dark magic's curse - see index.ts's enemyCurse handler
    weaponBlocking: false,
    magicBlocking: false,
    IsInVulnerable: false,
    // its own core now, not the generic small one (coreDetails.ts)
    loots: [coreDetails_1.orangelithCoreLoot],
    respawnDetails: {
        willRespawn: true,
        respawnTime: 30 * 1000,
    },
};
// forestdeer - modelStyle "deer" (models/monsters/deer.glb, already on disk,
// with real idle1/walking/running1/attack1/death clips - confirmed by
// grepping the glb's own text, not assumed) needs its own loadMonsterRoot
// call + switch case wired in client-side (containers.js/worldsocket.js/
// createEnemy.js) before this actually renders, same as every other
// modelStyle here. Also still needs a real body texture at
// images/textures/enemy/deer/forestdeer.jpg (createMonsterMaterial's own
// path convention, see monolith/goblin's existing texture folders) - not
// something this file can provide.
//
// deerBase (spread in below) is kept as its own object rather than inlined
// - stats.walkSpd is the one field here that's genuinely new (no other
// enemy base has it): renderer.js's own wander/roam movement branch reads
// it to move at a slower pace and play the real "walking" clip above while
// idly roaming, instead of always sprinting everywhere on "running" the way
// every walkSpd-less enemy (slime/monolith/lesserdemon) still does.
const deerBase = {
    canDodge: true,
    elementType: "none",
    // elemental weakness (client's creations/skillEffects.js's own
    // getElementDamageMultiplier reads this off det.weakness) - a player
    // skill whose own element matches this deals bonus damage. Not the
    // same field as elementType above (that one's purely cosmetic - which
    // SLIME_ELEMENT_COLORS palette a slime's shared material uses,
    // client's enemies/skins.js - deer don't even use that material).
    weakness: "fire",
    maxDistance: 0.7,
    modelStyle: "deer",
    stats: {
        dmg: 40,
        magDmg: 4,
        spd: 8,
        walkSpd: 3,
        atkSpd: 5,
        accuracy: 1.3,
        critical: 1.6,
    },
    effects: [
    // { effectType: 'poisoned', chance: 10, permanent: true, dn: 'Venom Extracted', spcost: 20, hpcost: 10, mpcost: 0, hungercost: 4, energycost: 0, soundPlayPerDmg: 'dmgpm' },
    ],
};
const forestDeer = {
    ...deerBase,
    name: "forestdeer",
    dn: "Forest Deer",
    lvl: 20,
    hp: 5700,
    maxHp: 5700,
    expToGain: 1000,
    bodyHeight: 3,
    bodyWidenes: 1.1,
    actionType: "chasing",
    effectsWhenHit: [],
    skills: [],
    blessings: [],
    status: [],
    regens: { sp: 1, hp: 1, mana: 1 },
    monsSoul: 2,
    race: "monster",
    characterType: "enemy",
    weaponBlocking: false,
    magicBlocking: false,
    IsInVulnerable: false,
    // required - createEnemy.js's own death handler does `loots.length` with
    // no guard, so an enemy base missing this crashes the client on death.
    // simpleCoreLoot, not mediumCoreLoot, to match its lvl/hp tier (lesserdemon
    // lvl30/hp12000 uses simpleCoreLoot too - mediumCoreLoot is reserved for
    // much bigger enemies)
    loots: [coreDetails_1.simpleCoreLoot],
    respawnDetails: {
        willRespawn: true,
        respawnTime: 30 * 1000,
    },
};
// jasfer/lumina/nightmare/scorch/wisf - pure texture recolors of forestDeer
// (images/textures/enemy/deer/<name>.jpg, all 6 already on disk, confirmed).
// Same modelStyle "deer" (one shared deer.glb), same combat stats/loot/
// effects as forestDeer - only name/dn differ, since that's what
// createMonsterMaterial's own ${modelStyle}/${name}.jpg path convention
// keys its texture lookup on. Not elementally distinct yet (no
// aptitude/skill changes) - can be split apart the same way
// fireSlimeBase/electricSlimeBase diverge from slimeBase if these are
// meant to play differently later, not just look different.
const jasferDeer = { ...forestDeer, elementType: "none", name: "jasferdeer", dn: "Jasfer Deer" };
const luminaDeer = { ...forestDeer, elementType: "none", name: "luminadeer", dn: "Lumina Deer" };
const nightmareDeer = { ...forestDeer, elementType: "none", name: "nightmaredeer", dn: "Nightmare Deer" };
const scorchDeer = { ...forestDeer, elementType: "none", name: "scorchdeer", dn: "Scorch Deer" };
const wisfDeer = { ...forestDeer, elementType: "none", name: "wisfdeer", dn: "Wisf Deer" };
const lesserDemonBase = {
    // was 7.5, same "stops and swings from way too far away" issue as
    // monolithBase above - this one has no rangeAtkDetails at all backing
    // it, just an oversized value. 1.0 is a real melee reach, scaled up
    // from slimeBase's own maxDistance-to-bodyWidenes ratio (0.5/0.9) for
    // this enemy's much larger frame (bodyWidenes 1.5, bodyHeight 3.5).
    maxDistance: 1.0,
    name: "lesserdemon",
    dn: "Demon",
    modelStyle: "lesserdemon",
    stats: {
        dmg: 0,
        magDmg: 1,
        spd: 5.5,
        atkSpd: 2.5,
        accuracy: 4,
        critical: 1.4,
    },
    deathSound: false,
    encounterSound: false,
    lvl: 30,
    hp: 12000,
    maxHp: 12000,
    expToGain: 600,
    bodyHeight: 3.5,
    bodyWidenes: 1.5,
    effects: [
        { effectType: 'spdrain', chance: 10, permanent: false, dn: 'SP Drained', spcost: 20, hpcost: 0, mpcost: 0, hungercost: 4, energycost: 0 },
    ],
    effectsWhenHit: [
        { effectType: 'spdrain', chance: 10, permanent: false, dn: 'SP Drained', spcost: 20, hpcost: 0, mpcost: 0, hungercost: 4, energycost: 0 },
    ],
    titles: [],
    // no skills of its own any more: a boss's attacks (client enemies/demonBoss.js, user 2026-12-10) -
    // rays out of its mouth, thorns out of the floor, and below 60% of its life the doom circle. They
    // ride the same enemyWillCastSkill relay a skill does (skillName demonzoltraak/demonthorns/demondoom)
    skills: [],
    aptitude: ['dark'],
    blessings: [],
    status: [],
    regens: { sp: 1, hp: 1, mana: 1 },
    monsSoul: 2,
    race: "monster",
    characterType: "enemy",
    // "stationary" - it never walks toward anyone, and no longer blinks in next to them either: it
    // holds its dais and fights from it (client enemies/demonBoss.js). renderer.js only walks an enemy
    // forward when its actionType is "chasing", so anything else stands still
    actionType: "stationary",
    _isMoving: false,
    _targetId: false,
    _dirTarg: { x: 0, y: 0, z: 0 },
    _attacking: false,
    _canAttack: true,
    _disabled: false, // skill.enemyBind - see index.ts's enemyBind handler
    _cursed: false, // dark magic's curse - see index.ts's enemyCurse handler
    weaponBlocking: false,
    magicBlocking: false,
    IsInVulnerable: false,
    loots: [coreDetails_1.lesserdemonCoreLoot],
    respawnDetails: {
        willRespawn: true,
        respawnTime: 5000 * 1000,
    },
};
// ghost - modelStyle "ghost" (models/monsters/ghost.glb, with real
// idle1/running1/attack1/attack2/hit1/hit2/death clips - confirmed by
// reading the glb's own animation list). Rendered client-side by
// containers.js's ghostRoot + createEnemy.js's "ghost" case, textured by
// images/textures/enemy/ghost/ghost.jpg (createMonsterMaterial's
// convention).
//
// A graveyard-only enemy - generateGhosts (below) is called from
// enemyDetails.ts once per graveYards entry (localroomdb.js), scattered
// through that graveyard's own square footprint via scatterPosition's
// "square" branch, not one of the openworld radial bands every other
// openworld enemy above uses. weakness: "light" - the classic
// undead-vs-holy-magic matchup (client's skillEffects.js's own
// getElementDamageMultiplier reads this the same way deerBase's own
// weakness:"fire" already does), giving a light-element caster a reason to
// visit.
//
// skills - createEnemy.js's casting interval picks one at random per cast.
// blinkstrike goes through skillEffects.js's triggerEnemyBlinkstrike (a
// telegraphed teleport + one boosted melee hit: (stats.dmg + the skill's
// plusDmg 100) x1.5 guaranteed crit = 165 before the player's defense).
// darkorb goes through the generic enemy projectile path (its custom orb
// and stick-and-grow hit both work on a player target): the skill's
// plusDmg 260 + magDmg x20 - see magDmg below.
const ghostBase = {
    maxDistance: 0.6,
    name: "ghost",
    dn: "Restless Spirit",
    modelStyle: "ghost",
    elementType: "dark",
    weakness: "light",
    // weapons and fists pass straight through it - tcp/index.ts's
    // applyDamageToEnemy zeroes any hit whose dmgDetails.isPhysicalDmg is
    // true (a real swing, a thrown weapon, dashstrike/blinkstrike, a melee
    // bot) and tells every client to pop "miss" instead of a damage number
    // (createEnemy.js's enemyIsHit). Skills and burn ticks still land
    // normally - they never set isPhysicalDmg.
    physicalImmune: true,
    // the Purification skill destroys it outright - applyDamageToEnemy
    // (tcp/index.ts) turns a dmgDetails.isPurify hit into its full remaining
    // hp. Only enemies with this flag; anything else a purify hit lands on
    // takes nothing.
    purifiable: true,
    stats: {
        dmg: 10,
        // was 16 - fireEnemySkillProjectile scales an enemy's spell by
        // plusDmg + magDmg x20, so 16 added 320 to every cast (a 580 darkorb
        // against a lvl 13 player's 330 hp). 2 -> darkorb 300, still the
        // ghost's big hit, telegraphed by its own 4s cast circle.
        magDmg: 2,
        spd: 3.6,
        atkSpd: 2.2,
        accuracy: 1.2,
        critical: 1.5,
    },
    skills: ['blinkstrike', 'darkorb'],
    canDodge: true,
    lvl: 5,
    hp: 1800,
    maxHp: 1800,
    expToGain: 350,
    // ghost.glb hovers - its mesh spans y 0.56..1.68 above its own origin,
    // which createEnemy.js always puts at ground level regardless of
    // bodyHeight. 1.8 (not the 1.6 first tried) keeps createHpBar's
    // bodyHeight/2+0.1 offset clear of the top of the head instead of
    // sitting right on it.
    bodyHeight: 1.8,
    bodyWidenes: 0.8,
    effects: [
        { effectType: 'spdrain', chance: 10, permanent: false, dn: 'SP Drained', spcost: 20, hpcost: 0, mpcost: 0, hungercost: 4, energycost: 0 },
    ],
    effectsWhenHit: [
        { effectType: 'spdrain', chance: 10, permanent: false, dn: 'SP Drained', spcost: 20, hpcost: 0, mpcost: 0, hungercost: 4, energycost: 0 },
    ],
    titles: ['haunt'],
    aptitude: ['dark'],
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
    _canAttack: true,
    _disabled: false, // skill.enemyBind - see index.ts's enemyBind handler
    _cursed: false, // dark magic's curse - see index.ts's enemyCurse handler
    weaponBlocking: false,
    magicBlocking: false,
    IsInVulnerable: false,
    loots: [coreDetails_1.ghostCoreLoot],
    // between slimeBase's 10s and monolithBase's 30s - a graveyard "elite",
    // not a trash mob, but still a themed area meant to be farmed a bit
    respawnDetails: {
        willRespawn: true,
        respawnTime: 20 * 1000,
    },
};
// giant scorpion - modelStyle "giantscorpion" (models/monsters/giantscorpion.glb,
// idle1/running1/attack1/attack2/hit1/death - the same clip names ghost.glb
// uses, so createEnemy.js plays it with no special cases). ONE rig for every
// kind of scorpion: a kind is a copy of this base with its own `name`, which
// picks its skin (images/textures/enemy/giantscorpion/<name>.jpg -
// createMonsterMaterial's convention), plus stats/element/loot.
//
// modelScale/modelYaw (createEnemy.js applies both): as exported the model is
// ~3x too big (a 4.6-wide body, tail curling 12+ up) and faces -z - 0.38
// makes it ~2.5 wide and ~5 tall tail-up, a real giant next to a 1.5-tall
// player that still fits a dungeon's 4-unit cells; Math.PI turns it to face
// the way it walks.
const giantScorpionBase = {
    // reach - its tail strikes well ahead of it
    maxDistance: 1.4,
    name: "giantscorpion",
    dn: "Giant Scorpion",
    modelStyle: "giantscorpion",
    modelScale: 0.38,
    modelYaw: Math.PI,
    elementType: "earth",
    stats: {
        dmg: 22,
        magDmg: 1,
        spd: 3.0,
        atkSpd: 2.0,
        accuracy: 1.2,
        critical: 1.5,
    },
    lvl: 6,
    hp: 3200,
    maxHp: 3200,
    expToGain: 420,
    // the hp bar and name sit over its back, below the raised tail
    bodyHeight: 2.0,
    bodyWidenes: 1.6,
    // the sting - same "poisoned" shape the venomous enemies use, lifted
    // by the same cures (lunaraqum's cure: ["poisoned"])
    effects: [
        { effectType: 'poisoned', chance: 15, permanent: true, dn: 'Scorpion Venom', spcost: 10, hpcost: 15, mpcost: 0, hungercost: 2, energycost: 0 },
    ],
    effectsWhenHit: [],
    titles: ['scorpion'],
    aptitude: ['earth'],
    skills: [],
    canDodge: false,
    blessings: [],
    status: [],
    regens: { sp: 1, hp: 1, mana: 1 },
    monsSoul: 3,
    race: "monster",
    characterType: "enemy",
    actionType: "chasing",
    _isMoving: false,
    _targetId: false,
    _dirTarg: { x: 0, y: 0, z: 0 },
    _attacking: false,
    _canAttack: true,
    _disabled: false, // skill.enemyBind - see index.ts's enemyBind handler
    _cursed: false, // dark magic's curse - see index.ts's enemyCurse handler
    weaponBlocking: false,
    magicBlocking: false,
    IsInVulnerable: false,
    loots: [coreDetails_1.simpleCoreLoot],
    respawnDetails: {
        willRespawn: true,
        respawnTime: 30 * 1000,
    },
};
// the first kind - icy, crystal-skinned (images/textures/enemy/giantscorpion/
// icescorpion.jpg). skin: "crystal" gives it the client's crystal material
// (enemies/skins.js's createCrystalMat - glints and a cold rim glow) instead
// of a plain textured one. Ice melts: weak to fire.
const iceScorpionBase = {
    ...giantScorpionBase,
    name: "icescorpion",
    dn: "Frost Scorpion",
    elementType: "water",
    weakness: "fire",
    skin: "crystal",
    titles: ['frost scorpion'],
    aptitude: ['water'],
    loots: [coreDetails_1.icescorpionCoreLoot, coreDetails_1.celestineOreLoot],
};
// THE SCORPIONS - modelStyle "scorpion" (models/monsters/scorpion.glb: idle1/running1/attack1/attack2/
// attack3/hit1/death). ONE rig, seven skins, seven enemies (images/textures/enemy/scorpion/<name>.jpg -
// createMonsterMaterial's convention): the ant scorpion is the common one, the way the stray wolf is to the
// standing wolves - a quarter of the size, in packs - and the other six are bosses, each with its own
// element and its own attacks (the client's enemies/scorpionBoss.js plays them: what each one's sting does
// to you, and the skills it casts through "enemyWillCastSkill").
//
// The rig is BIG as exported - 8.5 m tall with its tail up, 11 m long, the claws 2.6 m ahead of its middle
// and the sting coming down ~6 m ahead - and the bosses keep that size (keepScale: raids.ts adds nothing to
// it). Its three swings (client worldsocket.js lands each at its own impact frames): attack1 the tail
// stinging down twice, attack2 rearing up - both claws slam, then two stings - attack3 a hop and one claw
// smash. Facing: the glTF's front is -z, which createEnemy.js's root turn makes +z - no modelYaw.
const scorpionBase = {
    maxDistance: 4.2,
    name: "scorpion",
    dn: "Scorpion",
    modelStyle: "scorpion",
    // the exported size - raids.ts's BOSS_SCALE leaves it alone
    keepScale: true,
    // a nest's master fights to its end: no last stand ("enemyWillFlee", client enemies/morale.js)
    neverFlees: true,
    elementType: "earth",
    stats: {
        dmg: 62,
        magDmg: 2,
        spd: 7,
        atkSpd: 2.6,
        accuracy: 1.5,
        critical: 1.6,
    },
    lvl: 32,
    hp: 15000,
    maxHp: 15000,
    expToGain: 3200,
    // the box players' blows land on: its carapace and claws (the tail rises well over it); the hp bar sits
    // over its back
    bodyHeight: 5.2,
    bodyWidenes: 4.6,
    // notices you across a cave's hall
    detectRange: 26,
    effects: [],
    effectsWhenHit: [],
    titles: ['scorpion'],
    aptitude: [],
    skills: [],
    canDodge: false,
    blessings: [],
    status: [],
    regens: { sp: 1, hp: 1, mana: 1 },
    monsSoul: 4,
    race: "monster",
    characterType: "enemy",
    actionType: "chasing",
    _isMoving: false,
    _targetId: false,
    _dirTarg: { x: 0, y: 0, z: 0 },
    _attacking: false,
    _canAttack: true,
    _disabled: false, // skill.enemyBind - see index.ts's enemyBind handler
    _cursed: false, // dark magic's curse - see index.ts's enemyCurse handler
    weaponBlocking: false,
    magicBlocking: false,
    IsInVulnerable: false,
    loots: [coreDetails_1.mediumCoreLoot],
    respawnDetails: {
        willRespawn: true,
        respawnTime: 5 * 60 * 1000,
    },
};
// the ant scorpion - red-brown chitin, a quarter of the rig's size (2 m tall tail-up, under 3 m long). The
// common one: packs of them, quick, and all its sting does is poison you. The client draws it baked
// (enemies/scorpionBake.js - no skeleton of its own, one draw for the whole pack).
const antScorpionBase = {
    ...scorpionBase,
    name: "antscorpion",
    dn: "Ant Scorpion",
    modelScale: 0.25,
    keepScale: false,
    neverFlees: false,
    maxDistance: 0.9,
    elementType: "earth",
    weakness: "fire",
    stats: {
        dmg: 26,
        magDmg: 1,
        spd: 7.5,
        atkSpd: 3,
        accuracy: 1.3,
        critical: 1.4,
    },
    lvl: 16,
    hp: 3800,
    maxHp: 3800,
    expToGain: 700,
    bodyHeight: 1.1,
    bodyWidenes: 1.1,
    detectRange: 16,
    // a swarm: once one is on you, the rest within this of it come too (and take sides round you -
    // the client's packTactics.js)
    packRange: 18,
    // its sting - the venomous enemies' "poisoned" (lunaraqum's cure lifts it)
    effects: [
        { effectType: 'poisoned', chance: 35, permanent: true, dn: 'Ant Venom', spcost: 5, hpcost: 12, mpcost: 0, hungercost: 1, energycost: 0 },
    ],
    titles: ['ant scorpion'],
    aptitude: [],
    monsSoul: 2,
    loots: [coreDetails_1.simpleCoreLoot],
    respawnDetails: {
        willRespawn: true,
        respawnTime: 60 * 1000,
    },
};
// WHAT A MONSTER DRINKS - `absorbs` (the user, 2026-12-25: Vaelron "can absorb fire magic and electrical magic and
// turn it into his life (whatever the total skill damage of that skill)"). A spell of one of these elements doesn't
// hurt it: index.ts's applyDamageToEnemy gives it the whole of that damage as life instead. Magic only - a blade that
// carries fire still cuts it. It's on the KIND, so it goes wherever the monster does - its raid, the village, the open
// world. The masters below and the standing wolves drink their own element; never their weakness.
//
// the six bosses - each its own sting (what a hit of it does to you, on the client) and its own two attacks
// (scorpionBoss.js). Their damage over time rides here, where every client's deductHp reads it; the rest
// (the freeze, the shock, the stagger, the gilding, the curse) is played by the client.
exports.SCORPION_BOSSES = {
    // ice-blue: its sting freezes you into a crystal for 5 s; spits ice shards, and blooms ice out of the floor
    glacialscorpion: {
        ...scorpionBase,
        name: "glacialscorpion",
        dn: "Ice Scorpion",
        elementType: "water",
        weakness: "fire",
        absorbs: ['water'],
        aptitude: ['water'],
        titles: ['ice scorpion'],
        loots: [coreDetails_1.mediumCoreLoot, coreDetails_1.icescorpionCoreLoot, coreDetails_1.celestineOreLoot],
    },
    // molten: its sting sets you burning; rains magma, and splits the floor with fire
    magmascorpion: {
        ...scorpionBase,
        name: "magmascorpion",
        dn: "Magma Scorpion",
        elementType: "fire",
        weakness: "water",
        absorbs: ['fire'],
        aptitude: ['fire'],
        titles: ['magma scorpion'],
        stats: { ...scorpionBase.stats, dmg: 66 },
        effects: [
            // characterstate.js's startBurnDamage - dmgPm off your hp each tick for duration ms
            { effectType: 'burn', chance: 55, permanent: false, dn: 'Molten Venom', dmgPm: 32, duration: 6000, soundPlayPerDmg: 'dmgpm' },
        ],
        loots: [coreDetails_1.mediumCoreLoot, coreDetails_1.fireslimeCoreLoot],
    },
    // violet crystal: its sting curses you (your blows at 40%) and drains you; comes up out of the ground
    // under you, and drives lances of night up through the floor
    darkscorpion: {
        ...scorpionBase,
        name: "darkscorpion",
        dn: "Dark Scorpion",
        elementType: "dark",
        weakness: "light",
        absorbs: ['dark'],
        aptitude: ['dark'],
        titles: ['dark scorpion'],
        stats: { ...scorpionBase.stats, spd: 7.4 },
        effects: [
            { effectType: 'spdrain', chance: 30, permanent: false, dn: 'SP Drained', spcost: 30, hpcost: 0, mpcost: 0, hungercost: 3, energycost: 0 },
        ],
        loots: [coreDetails_1.mediumCoreLoot, coreDetails_1.darkslimeCoreLoot],
    },
    // black, gold at the joints and the sting's tip: its sting electrocutes you; chains lightning from its
    // tail, and calls it down out of the dark
    yellowtipscorpion: {
        ...scorpionBase,
        name: "yellowtipscorpion",
        dn: "Yellowtip Scorpion",
        elementType: "lightning",
        weakness: "earth",
        absorbs: ['lightning'],
        aptitude: ['lightning'],
        titles: ['yellowtip scorpion'],
        stats: { ...scorpionBase.stats, spd: 7.8, atkSpd: 3 },
        loots: [coreDetails_1.mediumCoreLoot, coreDetails_1.electricslimeCoreLoot],
    },
    // brown stone: its claws knock you off your feet; throws boulders, and tears fault lines open
    rockscorpion: {
        ...scorpionBase,
        name: "rockscorpion",
        dn: "Rock Scorpion",
        elementType: "earth",
        weakness: "water",
        absorbs: ['earth'],
        aptitude: ['earth'],
        titles: ['rock scorpion'],
        stats: { ...scorpionBase.stats, dmg: 72, spd: 6.2, atkSpd: 2.2 },
        hp: 18000,
        maxHp: 18000,
        loots: [coreDetails_1.mediumCoreLoot, coreDetails_1.orangelithCoreLoot],
    },
    // gold and amethyst: its sting gilds you - a gold statue for a moment; decrees pillars of light down on
    // everyone, and fires an amethyst prism's beams
    majesticscorpion: {
        ...scorpionBase,
        name: "majesticscorpion",
        dn: "Majestic Scorpion",
        elementType: "light",
        weakness: "dark",
        absorbs: ['light'],
        aptitude: ['light'],
        titles: ['majestic scorpion'],
        stats: { ...scorpionBase.stats, dmg: 64, magDmg: 3 },
        hp: 16500,
        maxHp: 16500,
        expToGain: 3800,
        loots: [coreDetails_1.mediumCoreLoot, coreDetails_1.celestineOreLoot],
    },
};
// stray wolf - modelStyle "wolf" (models/monsters/wolf.glb, idle1/running1/
// attack1/attack2/hit1/hit2/death - the same clip names ghost.glb and
// giantscorpion.glb use, so createEnemy.js plays it with no special cases),
// skinned by images/textures/enemy/wolf/straywolf.jpg (createMonsterMaterial's
// convention). A fast hunter: spd 9 out-runs everything else here (deer 8,
// monolith 7) but stays under the player's sprint (inputMovement.js's
// sprintSpeed 10) - you can still get away from one, just barely. No walkSpd:
// the model has no walking clip, so it lopes everywhere on running1. They
// roam the openworld's outermost band, past the forest deer (enemyDetails.ts's
// OPENWORLD_ENEMY_BANDS), so they sit just above the deer's tier: a touch
// more level, a little less hp, quicker, lighter bites.
const strayWolfBase = {
    maxDistance: 0.8,
    name: "straywolf",
    dn: "Stray Wolf",
    // a hunter, not a grazer - sees you coming from this far off and runs
    // you down (createEnemy.js's det.detectRange poll, same as the standing
    // wolves; no roar clip, so it just comes)
    detectRange: 20,
    // and hunts as a pack: once one of them is after you, every other stray
    // wolf within this far of it joins in (createEnemy.js, same poll) - and
    // the pack takes roles round you: the alpha holds your front, flankers
    // come at your sides when you're not facing them, the harrier hits and
    // runs from behind (client enemies/packTactics.js)
    packRange: 25,
    modelStyle: "wolf",
    elementType: "none",
    weakness: "fire",
    stats: {
        dmg: 36,
        magDmg: 1,
        spd: 9,
        atkSpd: 4,
        accuracy: 1.4,
        critical: 1.6,
    },
    lvl: 22,
    hp: 5200,
    maxHp: 5200,
    expToGain: 1100,
    // the hp bar clears its ears (head top ~1.55 when it stands up)
    bodyHeight: 1.6,
    bodyWidenes: 1.0,
    effects: [],
    effectsWhenHit: [],
    titles: ['wolf'],
    aptitude: [],
    skills: [],
    canDodge: true,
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
    _canAttack: true,
    _disabled: false, // skill.enemyBind - see index.ts's enemyBind handler
    _cursed: false, // dark magic's curse - see index.ts's enemyCurse handler
    weaponBlocking: false,
    magicBlocking: false,
    IsInVulnerable: false,
    // required - createEnemy.js's death handler reads loots.length unguarded
    loots: [coreDetails_1.straywolfCoreLoot, meatLoots_1.wolfRibLoot],
    respawnDetails: {
        willRespawn: true,
        respawnTime: 60 * 1000,
    },
};
// standing wolves - modelStyle "standingwolf" (models/monsters/standingwolf.glb),
// four named werewolves on ONE rig: each one's `name` picks its skin
// (images/textures/enemy/standingwolf/<name>.jpg, createMonsterMaterial's
// convention), and its element and loot follow that skin. The village's
// elites, in rising order: Vargoth (plain brown - the brawler, pounces),
// Zareth (crimson, ember-veined - fire), Morvane (black-marked - dark) and
// Skallgrim (frost-white - the strongest).
//
// NOTE the glb only has an idle1 clip so far - no running1/attack1/hit/death.
// createEnemy.js/renderer.js skip missing clips quietly, so until those are
// added a standing wolf glides after you in its idle pose and vanishes on
// death without a death animation. Add the clips under those names and they
// play with no code change.
//
// Their claws make you bleed - client's characterstate.js tickBleed: 2% of
// max hp every second, lethal, until a cure lifts it (Purification, the
// healing circle, Vesper). Every wolf below keeps it, including the ones with
// their own effects list. Costs all 0 - the drain is the tick, not the hit.
const bleedEffect = { effectType: 'bleed', chance: 25, permanent: true, dn: 'Bleeding', spcost: 0, hpcost: 0, mpcost: 0, hungercost: 0, energycost: 0 };
const standingWolfBase = {
    hitmarks: [
        {
            attackType: "normal",
            animationName: "attack2",
            hitmarkTexture: "claw.webp"
        }
    ],
    maxDistance: 1.3,
    // sight - notices a player this far off, any direction (createEnemy.js's
    // det.detectRange poll), roars at them (its roar1 clip) and comes for
    // them. Most other enemies only notice you once you bump into it or hit it
    // (the stray wolves have sight too).
    detectRange: 24,
    modelStyle: "standingwolf",
    elementType: "none",
    weakness: "light",
    stats: {
        dmg: 45,
        magDmg: 2,
        // faster than the stray wolf (9) - the bigger hunter - but still
        // under the player's sprint (inputMovement.js's sprintSpeed 10), so
        // a sprinting player can still pull away, slowly
        spd: 9.6,
        atkSpd: 3,
        accuracy: 1.4,
        critical: 1.6,
    },
    lvl: 18,
    hp: 7000,
    maxHp: 7000,
    expToGain: 1400,
    // ~2.9 tall in its crouch, about twice the player - 3.0 keeps the hp bar
    // just over its ears
    bodyHeight: 3.0,
    bodyWidenes: 1.6,
    effects: [bleedEffect],
    effectsWhenHit: [],
    titles: ['werewolf'],
    // every attack is these clips back to back, its damage split across the
    // swings (client's worldsocket.js "enemy-attacked"). 1.33s each - the
    // pair just fits atkSpd 3's 2.7s between attacks (createEnemy.js); a
    // quicker atkSpd (skallgrim's 2.6) plays them a little faster to fit
    attackCombo: ["attack1", "attack2"],
    aptitude: [],
    // claws and the pounce only, no spells - blinkstrike: a telegraphed
    // leap to you and one boosted swipe (skillEffects.js's
    // triggerEnemyBlinkstrike). Every standing wolf but Zareth has it.
    skills: ['blinkstrike'],
    canDodge: true,
    blessings: [],
    status: [],
    regens: { sp: 1, hp: 1, mana: 1 },
    monsSoul: 3,
    race: "monster",
    characterType: "enemy",
    actionType: "chasing",
    _isMoving: false,
    _targetId: false,
    _dirTarg: { x: 0, y: 0, z: 0 },
    _attacking: false,
    _canAttack: true,
    _disabled: false, // skill.enemyBind - see index.ts's enemyBind handler
    _cursed: false, // dark magic's curse - see index.ts's enemyCurse handler
    weaponBlocking: false,
    magicBlocking: false,
    IsInVulnerable: false,
    loots: [coreDetails_1.mediumCoreLoot, meatLoots_1.beastMeatLoot],
    respawnDetails: {
        willRespawn: true,
        respawnTime: 60 * 1000,
    },
};
// the brawler
const vargoth = {
    ...standingWolfBase,
    name: "vargoth",
    dn: "Vargoth",
    weakness: "lightning",
    loots: [coreDetails_1.vargothCoreLoot, meatLoots_1.beastMeatLoot],
};
// ember-veined - claws that burn, drops a fire core
const zareth = {
    ...standingWolfBase,
    name: "zareth",
    dn: "Zareth",
    elementType: "fire",
    weakness: "water",
    absorbs: ['fire'],
    aptitude: ['fire'],
    // no pounce - the one wolf that never had it; his claws burn instead
    skills: [],
    stats: { ...standingWolfBase.stats, dmg: 50, magDmg: 3 },
    lvl: 22,
    hp: 8500,
    maxHp: 8500,
    expToGain: 1800,
    effects: [
        // characterstate.js's startBurnDamage - dmgPm off your hp each tick for duration ms
        { effectType: 'burn', chance: 15, permanent: false, dn: 'Scorched', dmgPm: 20, duration: 4000, soundPlayPerDmg: 'dmgpm' },
        bleedEffect,
    ],
    loots: [coreDetails_1.zarethCoreLoot, coreDetails_1.fireslimeCoreLoot, meatLoots_1.beastMeatLoot],
};
// black-marked - claws that drain you
const morvane = {
    ...standingWolfBase,
    name: "morvane",
    dn: "Morvane",
    elementType: "dark",
    weakness: "light",
    absorbs: ['dark'],
    aptitude: ['dark'],
    stats: { ...standingWolfBase.stats, dmg: 48, magDmg: 3, spd: 9.8 },
    lvl: 25,
    hp: 9500,
    maxHp: 9500,
    expToGain: 2100,
    effects: [
        { effectType: 'spdrain', chance: 15, permanent: false, dn: 'SP Drained', spcost: 30, hpcost: 0, mpcost: 0, hungercost: 4, energycost: 0 },
        bleedEffect,
    ],
    loots: [coreDetails_1.morvaneCoreLoot, coreDetails_1.darkslimeCoreLoot, meatLoots_1.beastMeatLoot],
};
// frost-white - the pack's strongest: the heaviest blows; drops an icy
// celestine shard like the frost scorpion
const skallgrim = {
    ...standingWolfBase,
    name: "skallgrim",
    dn: "Skallgrim",
    elementType: "water",
    weakness: "fire",
    absorbs: ['water'],
    aptitude: ['water'],
    stats: { ...standingWolfBase.stats, dmg: 60, magDmg: 3, atkSpd: 2.6 },
    lvl: 28,
    hp: 11000,
    maxHp: 11000,
    expToGain: 2600,
    loots: [coreDetails_1.skallgrimCoreLoot, coreDetails_1.celestineOreLoot, meatLoots_1.beastMeatLoot],
};
function scatterPosition(areaType, half, minRadius, maxRadius) {
    let x, z;
    if (areaType === "fixed") {
        // no scatter - lands exactly at (centerX, centerZ), for lone/boss-style spawns
        x = 0;
        z = 0;
    }
    else if (areaType === "ring") {
        // Scatter in an annulus [minRadius, maxRadius] around (centerX, centerZ),
        // surrounding an inner area rather than filling a square/border band
        const angle = Math.random() * Math.PI * 2;
        const dist = minRadius + Math.random() * (maxRadius - minRadius);
        x = Math.cos(angle) * dist;
        z = Math.sin(angle) * dist;
    }
    else if (areaType === "village") {
        // Border band: outer 20% of each half (e.g. areaSize=300 → 120–150 range on each axis)
        const borderMin = half * 0.8;
        const borderMax = half * 0.97;
        const band = borderMax - borderMin;
        // Pick a random side (north/south/east/west) and scatter within that border strip
        const side = Math.floor(Math.random() * 4);
        if (side === 0) {
            // north strip: z positive border
            x = (Math.random() * 2 - 1) * half;
            z = borderMin + Math.random() * band;
        }
        else if (side === 1) {
            // south strip: z negative border
            x = (Math.random() * 2 - 1) * half;
            z = -(borderMin + Math.random() * band);
        }
        else if (side === 2) {
            // east strip: x positive border
            x = borderMin + Math.random() * band;
            z = (Math.random() * 2 - 1) * half;
        }
        else {
            // west strip: x negative border
            x = -(borderMin + Math.random() * band);
            z = (Math.random() * 2 - 1) * half;
        }
    }
    else {
        // "square" (generateGhosts, below - scatter anywhere through the
        // whole fenced graveyard plot rather than hugging its border the
        // way "village" does) and any other/unrecognized areaType: spread
        // anywhere within the square area centered on (centerX, centerZ).
        x = (Math.random() * 2 - 1) * half;
        z = (Math.random() * 2 - 1) * half;
    }
    return { x, z };
}
// keepOut (optional): a spot it returns true for is rolled again, like the
// castles' - how the dark slimes stay away from the witch towers
// Every enemy's hp is its template's (the bases above) times this, as it's made.
// The templates were tuned when a player's weapon blow counted the weapon stat
// x10 - each Strength point was +100 a swing; it counts x1.15 now (the client's
// constants.js WEAPON_STAT_DMG), so a mid-level character hits about a fifth
// as hard, and every enemy has a fifth of its old hp: a swing takes as many
// swings as it did. Spells were never part of that scale (a flat 70-260 or so),
// so they now count for something against them. Change it here, not in each base.
exports.ENEMY_HP_SCALE = 0.2;
const scaledHp = (hp) => Math.max(1, Math.round(hp * exports.ENEMY_HP_SCALE));
exports.scaledHp = scaledHp;
// And the exp each one gives, as it's made. A water slime's 50 becomes 18, so
// the client's level curve (characterstate.js's expToNextLevel - 100 to reach
// level 2, 2,000 for level 3) means about six slimes for level 2 and about a
// hundred more for level 3. Every enemy scales together, so the climb can't be
// skipped by killing a few of a richer kind instead.
exports.ENEMY_EXP_SCALE = 0.36;
const scaledExp = (exp) => Math.max(1, Math.round(exp * exports.ENEMY_EXP_SCALE));
exports.scaledExp = scaledExp;
// THE LAST STAND - every enemy breaks and runs once a blow leaves it under its
// own fleeAt share of its hp: rolled per enemy (and again each respawn - index.ts
// respawnLater), anywhere from 3% to 10%. Client enemies/morale.js asks for it on
// that blow, index.ts's "enemyWillFlee" checks it against the real hp.
exports.FLEE_AT_MIN = 0.03;
exports.FLEE_AT_MAX = 0.10;
function rollFleeAt() {
    return Math.round((exports.FLEE_AT_MIN + Math.random() * (exports.FLEE_AT_MAX - exports.FLEE_AT_MIN)) * 1000) / 1000;
}
function generateEnemies(base, total, placeId, areaSize, areaType, centerX, centerZ, minRadius, maxRadius, keepOut) {
    const half = areaSize / 2;
    const enemies = [];
    for (let i = 0; i < total; i++) {
        let { x, z } = scatterPosition(areaType, half, minRadius, maxRadius);
        // recenters the whole scatter around (centerX, centerZ) instead of world
        // origin - needed for areas like openworld where the actual playable/spawn
        // region isn't at (0,0) (infterrain's own SPAWN_X/SPAWN_Z is (0, 500))
        x += centerX;
        z += centerZ;
        // openworld castles (castles.ts) - a spot in or beside one is rolled
        // again. The margin is more than index.ts's WANDER_RADIUS (8), which is
        // all an enemy ever strays from its spawn on its own, so wandering
        // never walks one into a castle wall either. "fixed" spawns are
        // placed on purpose and left alone.
        // A safe zone (safeZones.ts - the Leadale guard post) is kept clear
        // the same way, in any place.
        // (nor inside one of infterrain's crags - solid rock to the client - recources/crags.ts)
        const rollAgain = () => (placeId === 888 && ((0, castles_1.isNearCastle)(x, z, CASTLE_SPAWN_MARGIN) || (0, crags_1.isInCrag)(x, z, 6) || keepOut?.(x, z))) || (0, safeZones_1.isInSafeSpawnZone)(placeId, x, z);
        for (let tries = 0; areaType !== "fixed" && rollAgain() && tries < 20; tries++) {
            const again = scatterPosition(areaType, half, minRadius, maxRadius);
            x = again.x + centerX;
            z = again.z + centerZ;
        }
        const y = 0;
        const template = base;
        enemies.push({
            ...base,
            // the template's hp, scaled (ENEMY_HP_SCALE above)
            ...(template.maxHp != null ? { hp: (0, exports.scaledHp)(template.hp ?? template.maxHp), maxHp: (0, exports.scaledHp)(template.maxHp) } : {}),
            // and its exp (ENEMY_EXP_SCALE above)
            ...(template.expToGain != null ? { expToGain: (0, exports.scaledExp)(template.expToGain) } : {}),
            _id: `${(0, tools_1.randNumString)()}`,
            currentPlaceId: placeId,
            x,
            y,
            z,
            origPos: { x, y, z },
            fleeAt: rollFleeAt(),
        });
    }
    return enemies;
}
function generateSlimes(total = 10, placeId = 1, areaSize = 300, areaType = "village", centerX = 0, centerZ = 0, minRadius = 0, maxRadius = 0) {
    return generateEnemies(slimeBase, total, placeId, areaSize, areaType, centerX, centerZ, minRadius, maxRadius);
}
function generateFireSlimes(total = 10, placeId = 1, areaSize = 300, areaType = "village", centerX = 0, centerZ = 0, minRadius = 0, maxRadius = 0) {
    return generateEnemies(fireSlimeBase, total, placeId, areaSize, areaType, centerX, centerZ, minRadius, maxRadius);
}
function generateElectricSlimes(total = 10, placeId = 1, areaSize = 300, areaType = "village", centerX = 0, centerZ = 0, minRadius = 0, maxRadius = 0) {
    return generateEnemies(electricSlimeBase, total, placeId, areaSize, areaType, centerX, centerZ, minRadius, maxRadius);
}
function generateDarkSlimes(total = 10, placeId = 1, areaSize = 300, areaType = "village", centerX = 0, centerZ = 0, minRadius = 0, maxRadius = 0) {
    // the strongest of the slimes - kept off the witch towers' doorsteps
    return generateEnemies(darkSlimeBase, total, placeId, areaSize, areaType, centerX, centerZ, minRadius, maxRadius, (x, z) => (0, witchTowers_1.isNearWitchTower)(x, z));
}
function generateMonoliths(total = 5, placeId = 1, areaSize = 300, areaType = "village", centerX = 0, centerZ = 0, minRadius = 0, maxRadius = 0) {
    return generateEnemies(monolithBase, total, placeId, areaSize, areaType, centerX, centerZ, minRadius, maxRadius);
}
function generateForestDeer(total = 10, placeId = 1, areaSize = 300, areaType = "village", centerX = 0, centerZ = 0, minRadius = 0, maxRadius = 0) {
    return generateEnemies(forestDeer, total, placeId, areaSize, areaType, centerX, centerZ, minRadius, maxRadius);
}
function generateJasferDeer(total = 10, placeId = 1, areaSize = 300, areaType = "village", centerX = 0, centerZ = 0, minRadius = 0, maxRadius = 0) {
    return generateEnemies(jasferDeer, total, placeId, areaSize, areaType, centerX, centerZ, minRadius, maxRadius);
}
function generateLuminaDeer(total = 10, placeId = 1, areaSize = 300, areaType = "village", centerX = 0, centerZ = 0, minRadius = 0, maxRadius = 0) {
    return generateEnemies(luminaDeer, total, placeId, areaSize, areaType, centerX, centerZ, minRadius, maxRadius);
}
function generateNightmareDeer(total = 10, placeId = 1, areaSize = 300, areaType = "village", centerX = 0, centerZ = 0, minRadius = 0, maxRadius = 0) {
    return generateEnemies(nightmareDeer, total, placeId, areaSize, areaType, centerX, centerZ, minRadius, maxRadius);
}
function generateScorchDeer(total = 10, placeId = 1, areaSize = 300, areaType = "village", centerX = 0, centerZ = 0, minRadius = 0, maxRadius = 0) {
    return generateEnemies(scorchDeer, total, placeId, areaSize, areaType, centerX, centerZ, minRadius, maxRadius);
}
function generateWisfDeer(total = 10, placeId = 1, areaSize = 300, areaType = "village", centerX = 0, centerZ = 0, minRadius = 0, maxRadius = 0) {
    return generateEnemies(wisfDeer, total, placeId, areaSize, areaType, centerX, centerZ, minRadius, maxRadius);
}
// the openworld's deer band (enemyDetails.ts's OPENWORLD_ENEMY_BANDS) - each
// one spawned is any of the six deer, rolled per deer, so a herd out there is
// a mix of every coat
const DEER_VARIANTS = [forestDeer, jasferDeer, luminaDeer, nightmareDeer, scorchDeer, wisfDeer];
function generateWildDeer(total = 10, placeId = 1, areaSize = 300, areaType = "village", centerX = 0, centerZ = 0, minRadius = 0, maxRadius = 0) {
    return Array.from({ length: total }, () => {
        const variant = DEER_VARIANTS[Math.floor(Math.random() * DEER_VARIANTS.length)];
        return generateEnemies(variant, 1, placeId, areaSize, areaType, centerX, centerZ, minRadius, maxRadius)[0];
    });
}
function generateLesserDemons(total = 1, placeId = 1, areaSize = 300, areaType = "fixed", centerX = 0, centerZ = 0, minRadius = 0, maxRadius = 0) {
    return generateEnemies(lesserDemonBase, total, placeId, areaSize, areaType, centerX, centerZ, minRadius, maxRadius);
}
// areaType defaults to "square" (not "village"/"ring"/"fixed" like every
// generator above) - a graveyard is a small fenced square, not a radial
// territory or a border band, so its own enemy should scatter through the
// whole plot instead. Call with the graveyard's own position/areaSize
// (localroomdb.js's graveYards entries, creations/creategraveyard.js's own
// same areaSize convention) as centerX/centerZ/areaSize.
function generateGhosts(total = 5, placeId = 1, areaSize = 10, areaType = "square", centerX = 0, centerZ = 0, minRadius = 0, maxRadius = 0) {
    return generateEnemies(ghostBase, total, placeId, areaSize, areaType, centerX, centerZ, minRadius, maxRadius);
}
function generateStrayWolves(total = 5, placeId = 1, areaSize = 300, areaType = "village", centerX = 0, centerZ = 0, minRadius = 0, maxRadius = 0) {
    return generateEnemies(strayWolfBase, total, placeId, areaSize, areaType, centerX, centerZ, minRadius, maxRadius);
}
// one of the four standing wolves by name ("vargoth", "zareth", "morvane",
// "skallgrim") - each is a single named elite, so total defaults to 1 and
// areaType to "fixed" (exactly at centerX, centerZ)
const STANDING_WOLVES = { vargoth, zareth, morvane, skallgrim };
function generateStandingWolf(name, total = 1, placeId = 1, areaSize = 300, areaType = "fixed", centerX = 0, centerZ = 0, minRadius = 0, maxRadius = 0) {
    return generateEnemies(STANDING_WOLVES[name], total, placeId, areaSize, areaType, centerX, centerZ, minRadius, maxRadius);
}
function generateIceScorpions(total = 1, placeId = 1, areaSize = 10, areaType = "square", centerX = 0, centerZ = 0, minRadius = 0, maxRadius = 0) {
    return generateEnemies(iceScorpionBase, total, placeId, areaSize, areaType, centerX, centerZ, minRadius, maxRadius);
}
function generateAntScorpions(total = 4, placeId = 1, areaSize = 10, areaType = "square", centerX = 0, centerZ = 0, minRadius = 0, maxRadius = 0) {
    return generateEnemies(antScorpionBase, total, placeId, areaSize, areaType, centerX, centerZ, minRadius, maxRadius);
}
function generateScorpionBoss(name, total = 1, placeId = 1, areaSize = 10, areaType = "fixed", centerX = 0, centerZ = 0, minRadius = 0, maxRadius = 0) {
    return generateEnemies(exports.SCORPION_BOSSES[name], total, placeId, areaSize, areaType, centerX, centerZ, minRadius, maxRadius);
}
// THE TWIN BEASTS (the user, 2026-12-23: "they should be in a raid, Eldrys's power is more ancient, and Vaelron
// is more demonic") - modelStyle "mythicalbeast" (models/monsters/mythicalbeast.glb: one rig, two bodies -
// body_eldrys/eyes_eldrys and body_vaelron/eyes_vaelron - the kind is det.name, which keeps its own body and
// drops the other; idle, walk, running1, attack1, eating, death). The masters of the Twinhorn Deep (raids.ts),
// fought together: whoever is left when the other falls goes mad with it (the client's enemies/mythicBeasts.js
// plays their attacks through "enemyWillCastSkill", and what their horns and fire do besides).
//
// The rig stands 2.9 m to its horn tips as exported, about 2.5 m long; at MYTHIC_BEAST_SCALE a master is ~4.6 m
// to the horns and ~4 m nose to tail - kept (keepScale: raids.ts's BOSS_SCALE adds nothing). Its glTF front is
// -z, which createEnemy.js's root turn makes +z: no modelYaw. Light and dark: each is the other's weakness, so a
// party wants both.
const MYTHIC_BEAST_SCALE = 1.6;
const mythicBeastBase = {
    maxDistance: 2.4,
    name: "mythicbeast",
    dn: "Mythic Beast",
    modelStyle: "mythicalbeast",
    modelScale: MYTHIC_BEAST_SCALE,
    keepScale: true,
    // a master fights to its end: no last stand ("enemyWillFlee", client enemies/morale.js)
    neverFlees: true,
    elementType: "light",
    stats: {
        dmg: 64,
        magDmg: 3,
        spd: 7.4,
        atkSpd: 2.6,
        accuracy: 1.5,
        critical: 1.6,
    },
    lvl: 34,
    // (twice what they had - the user, 2026-12-26: "make those mythical beast x2 their lives")
    hp: 26000,
    maxHp: 26000,
    expToGain: 3600,
    // the box players' blows land on: its chest and flanks (the horns rise over it); the hp bar over its back
    bodyHeight: 3.4,
    bodyWidenes: 2.4,
    detectRange: 26,
    effects: [],
    effectsWhenHit: [],
    titles: ['mythic beast'],
    aptitude: [],
    skills: [],
    canDodge: false,
    blessings: [],
    status: [],
    regens: { sp: 1, hp: 1, mana: 1 },
    monsSoul: 4,
    race: "monster",
    characterType: "enemy",
    actionType: "chasing",
    _isMoving: false,
    _targetId: false,
    _dirTarg: { x: 0, y: 0, z: 0 },
    _attacking: false,
    _canAttack: true,
    _disabled: false, // skill.enemyBind - see index.ts's enemyBind handler
    _cursed: false, // dark magic's curse - see index.ts's enemyCurse handler
    weaponBlocking: false,
    magicBlocking: false,
    IsInVulnerable: false,
    loots: [coreDetails_1.mediumCoreLoot, meatLoots_1.beastMeatLoot],
    respawnDetails: {
        willRespawn: false,
        respawnTime: 5 * 60 * 1000,
    },
};
exports.MYTHIC_BEASTS = {
    // the elder: cream fur, its marks old gold light. Slow, and every blow lands like the mountain did - its horns
    // knock you down (client). Gallops its herd's ghosts at you, and wakes the oldest seal under the floor
    eldrys: {
        ...mythicBeastBase,
        name: "eldrys",
        dn: "Eldrys",
        elementType: "light",
        weakness: "dark",
        // light and earth are what it was made of: it takes both back (absorbs, above SCORPION_BOSSES)
        absorbs: ['light', 'earth'],
        aptitude: ['light'],
        titles: ['eldrys', 'the elder horn'],
        stats: { ...mythicBeastBase.stats, dmg: 72, spd: 6.8, atkSpd: 2.2 },
        hp: 29000,
        maxHp: 29000,
        loots: [coreDetails_1.mediumCoreLoot, coreDetails_1.celestineOreLoot, meatLoots_1.beastMeatLoot],
    },
    // the other one: dark hide veined with red fire, the brands on it burning. Quicker, and its blows set you
    // alight; it looks at you with hellfire, and brands the floor under everyone
    vaelron: {
        ...mythicBeastBase,
        name: "vaelron",
        dn: "Vaelron",
        elementType: "dark",
        weakness: "light",
        // fire and lightning feed the one burning in it (absorbs, above SCORPION_BOSSES)
        absorbs: ['fire', 'lightning'],
        aptitude: ['dark'],
        titles: ['vaelron', 'the brand of the deep'],
        stats: { ...mythicBeastBase.stats, dmg: 58, spd: 8.2, atkSpd: 3 },
        hp: 24000,
        maxHp: 24000,
        effects: [
            // characterstate.js's startBurnDamage - dmgPm off your hp each tick for duration ms
            { effectType: 'burn', chance: 40, permanent: false, dn: 'Hellbrand', dmgPm: 28, duration: 5000, soundPlayPerDmg: 'dmgpm' },
        ],
        loots: [coreDetails_1.mediumCoreLoot, coreDetails_1.darkslimeCoreLoot, meatLoots_1.beastMeatLoot],
    },
};
function generateMythicBeast(name, total = 1, placeId = 1, areaSize = 10, areaType = "fixed", centerX = 0, centerZ = 0, minRadius = 0, maxRadius = 0) {
    return generateEnemies(exports.MYTHIC_BEASTS[name], total, placeId, areaSize, areaType, centerX, centerZ, minRadius, maxRadius);
}
