"use strict";
// WHO WALKS IN - what "join-world" brings is what every other client builds this player's body from, and what index.ts
// reads about them from then on. Their own client writes it, so it's looked over here, once, before anybody else gets
// it. One that came without a hair colour used to stop every client in that place half way through building it (client
// sockets/worldsocket.js reCreateMeshesInScene): its monsters never appeared, for anyone there. One without a place
// would have done that everywhere at once.
Object.defineProperty(exports, "__esModule", { value: true });
exports.mendJoiner = mendJoiner;
// what the character creator starts everyone off with (client scenes/setupcharacterscene.js toSave)
const PLAIN = {
    name: "Nameless",
    hairColor: { r: 0, g: 0, b: 0 },
    clothColor: { r: 0.42, g: 0.3, b: 0.16 },
    pantsColor: { r: 0.22, g: 0.13, b: 0.05 },
    skinColor: "skin1", cloth: "style1", pants: "style1", hair: "style1",
};
const isNumber = (v) => typeof v === "number" && Number.isFinite(v);
const isColor = (c) => isNumber(c?.r) && isNumber(c?.g) && isNumber(c?.b);
const isSpot = (p) => isNumber(p?.x) && isNumber(p?.y) && isNumber(p?.z);
const isText = (v) => typeof v === "string" && v.length > 0 && v.length <= 80;
/**
 * Puts right, in `data` itself, what can't be used as it came. Returns the names of what that was ([] for a sound
 * record) - or null for one that doesn't say which place they're in: there's nobody it could be shown to.
 */
function mendJoiner(data) {
    if (!isNumber(data?.currentPlace?.placeId))
        return null;
    const mended = [];
    const mend = (field, isSound, instead) => {
        if (isSound)
            return;
        data[field] = instead;
        mended.push(field);
    };
    mend("name", isText(data.name), PLAIN.name);
    mend("hairColor", isColor(data.hairColor), { ...PLAIN.hairColor });
    mend("clothColor", isColor(data.clothColor), { ...PLAIN.clothColor });
    mend("pantsColor", isColor(data.pantsColor), { ...PLAIN.pantsColor });
    mend("skinColor", isText(data.skinColor), PLAIN.skinColor);
    mend("cloth", isText(data.cloth), PLAIN.cloth);
    mend("pants", isText(data.pants), PLAIN.pants);
    mend("hair", isText(data.hair), PLAIN.hair);
    mend("pos", isSpot(data.pos), { x: 0, y: 1, z: 0 });
    // (a bag or a book with a hole in it is as bad as none: each thing in it is read)
    for (const field of ["items", "skills"]) {
        const list = Array.isArray(data[field]) ? data[field].filter((entry) => entry && typeof entry === "object") : [];
        mend(field, Array.isArray(data[field]) && list.length === data[field].length, list);
    }
    return mended;
}
