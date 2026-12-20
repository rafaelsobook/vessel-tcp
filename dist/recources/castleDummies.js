"use strict";
// THE CASTLES' TRAINING DUMMIES - three in each castle's drill yard, in front
// of its barracks (client creations/createcastle.js buildBailey: the sockets
// they stand in, spots.dummy0..2). Asked for 2026-12-16: the straw men in the
// yards should be something you can fight, and that fights back.
//
// A dummy is a stake-and-plank figure (client models/monsters/dummy.glb:
// 0Idle, attack0, attack1, death), quickened the way the March's recruits learn
// to take a blow - it swings its arms at whoever comes close. It never walks:
// actionType "stationary" (client renderer.js only walks a "chasing" enemy),
// and `rooted` keeps tcp's idle tick from sending it to wander or eat
// (index.ts) and the client from knocking it out of its socket. It never runs
// at low hp either (neverFlees - respawnLater). Broken, a fresh one is set in
// the socket a minute later.
//
// Vireholt's are the "quickened posts" of the courier's round: Ser Aubrec
// sends you to break one (client castles/aubrec.js - a story quest that counts
// a "wooddummy" kill).
//
// WHERE: world (x, z), placeId 888 - tcp can't import the client's castle
// layout, so this is its output, pasted. Re-run it whenever a castle moves
// (constants/castles.js and castles.ts here) or the barracks yard changes:
//     cd client && node scripts/castleDummySpots.mjs
// The height is the client's (its castle surface, tools/groundHeight.js).
Object.defineProperty(exports, "__esModule", { value: true });
exports.CASTLE_DUMMY_SPOTS = void 0;
exports.castleDummies = castleDummies;
const tools_1 = require("../tools/tools");
const genenemy_1 = require("../generate-datas/genenemy");
exports.CASTLE_DUMMY_SPOTS = [
    { castle: "castle_hub", slot: 0, x: 24.52, z: 681.62, faceX: 31.19, faceZ: 682.95 },
    { castle: "castle_hub", slot: 1, x: 25.5, z: 676.72, faceX: 32.17, faceZ: 678.05 },
    { castle: "castle_hub", slot: 2, x: 26.48, z: 671.81, faceX: 33.15, faceZ: 673.15 },
    { castle: "castle_north", slot: 0, x: 122.91, z: 1534.68, faceX: 122.46, faceZ: 1527.9 },
    { castle: "castle_north", slot: 1, x: 117.92, z: 1535.01, faceX: 117.47, faceZ: 1528.23 },
    { castle: "castle_north", slot: 2, x: 112.93, z: 1535.34, faceX: 112.48, faceZ: 1528.56 },
    { castle: "castle_south", slot: 0, x: 123.41, z: -534.05, faceX: 123.41, faceZ: -527.25 },
    { castle: "castle_south", slot: 1, x: 128.41, z: -534.05, faceX: 128.41, faceZ: -527.25 },
    { castle: "castle_south", slot: 2, x: 133.41, z: -534.05, faceX: 133.41, faceZ: -527.25 },
    { castle: "castle_east", slot: 0, x: 1103.91, z: 344.22, faceX: 1110.71, faceZ: 344.23 },
    { castle: "castle_east", slot: 1, x: 1103.92, z: 339.22, faceX: 1110.72, faceZ: 339.23 },
    { castle: "castle_east", slot: 2, x: 1103.92, z: 334.22, faceX: 1110.72, faceZ: 334.23 },
    { castle: "castle_west", slot: 0, x: -913.86, z: 465.62, faceX: -907.06, faceZ: 465.59 },
    { castle: "castle_west", slot: 1, x: -913.87, z: 460.62, faceX: -907.07, faceZ: 460.59 },
    { castle: "castle_west", slot: 2, x: -913.89, z: 455.62, faceX: -907.09, faceZ: 455.59 },
];
// tougher than a slime (1000 hp, 5 a blow), well short of anything out past the
// fields: a level-3 courier breaks one in a good minute and walks away bruised
const dummyBase = {
    // its arms' reach past its body (createEnemy.js: it swings once you're within this + 1.3)
    maxDistance: 0.7,
    name: "wooddummy",
    dn: "Quickened Dummy",
    // client: models/monsters/dummy.glb, skinned with images/textures/enemy/dummy/wooddummy.jpg
    modelStyle: "dummy",
    stats: { dmg: 8, magDmg: 1, spd: 0, atkSpd: 1.6, accuracy: 1, critical: 1.3 },
    canDodge: false,
    lvl: 2,
    hp: 1400,
    maxHp: 1400,
    expToGain: (0, genenemy_1.scaledExp)(90),
    bodyHeight: 1.7,
    bodyWidenes: 0.9,
    // as heavy as anything gets (client staticRecources/enemyMass.js) - it rocks, it doesn't fly
    mass: 12,
    effects: [],
    effectsWhenHit: [],
    titles: [],
    skills: [],
    aptitude: [],
    blessings: [],
    status: [],
    regens: { sp: 1, hp: 1, mana: 1 },
    monsSoul: 1,
    race: "construct",
    characterType: "enemy",
    actionType: "stationary",
    rooted: true,
    neverFlees: true,
    fleeAt: 0,
    _isMoving: false,
    _targetId: false,
    _dirTarg: { x: 0, y: 0, z: 0 },
    _attacking: false,
    _canAttack: true,
    _disabled: false,
    _cursed: false,
    weaponBlocking: false,
    magicBlocking: false,
    IsInVulnerable: false,
    // splinters and straw - nothing worth carrying off
    loots: [],
    respawnDetails: {
        willRespawn: true,
        respawnTime: 60 * 1000,
    },
};
/** Every castle's dummies, standing in their sockets, facing the barracks. */
function castleDummies() {
    return exports.CASTLE_DUMMY_SPOTS.map(spot => ({
        ...dummyBase,
        stats: { ...dummyBase.stats },
        _id: `${(0, tools_1.randNumString)()}`,
        currentPlaceId: 888,
        castle: spot.castle,
        x: spot.x,
        y: 0,
        z: spot.z,
        origPos: { x: spot.x, y: 0, z: spot.z },
        _dirTarg: { x: spot.faceX, y: 0, z: spot.faceZ },
    }));
}
