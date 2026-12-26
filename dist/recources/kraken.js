"use strict";
// THE KRAKEN OF THE ENDLESS SEA - its mind, on the raid's server (the sky-sea crossing: raids.ts openCourse starts it,
// finishCourse stops it). The client's raids/kraken/krakenBrain.js is this, line for line - its dev crossing alone runs
// that copy in the page - and raids/kraken/krakenData.js has the arm's timings (KRAKEN_TIMES below): change them together.
//
// It only picks: a raider, a kind of strike, a side, a moment (t0, this server's clock). Every raider's client plays each
// arm out from that the same way (raids/kraken/kraken.js) and judges only whether it got ITS OWN raider. Back here:
//   "kraken-hit"    { n, id, dmg }   a raider's blow on an arm -> "kraken-hp", or cut off: "kraken-sever"
//   "kraken-caught" { n, id }        its chosen one says the grab got them -> "kraken-caught" { id, owner }
//   "kraken-free"   { n, id, how }   they broke free ("broke") or it took them under ("drowned") -> "kraken-free"
//   "kraken-safe"   { n, safe }      whether they stand where it can't reach (a broad rock, the start, the low chain...)
// Out: "kraken-arm" { n, id, kind, victim, tx, tz, side, sweepSign, t0, life, scale, hp, maxHp, caught }, "kraken-hp",
// "kraken-sever" { id, owner, by, held }, "kraken-caught", "kraken-free" { id, owner, how, by }, "kraken-finale".
//
// The pace (the user, 2026-12-23: "every bit is much fun, no boring part, but not exaggerated"):
//   - it wakes when the way opens: one arm rises far ahead and stays a while, watching (a loom - the teaser)
//   - then it strikes in waves: WAVE_ON of it, WAVE_OFF of a still sea - the time to make a run for it
//   - each raider on their own clock (GAPS): far apart near the start, closer the further they get
//   - slams first; sweeps from a sixth of the way; grabs past a third
//   - the last stretch: two arms stand guard by the Far Rock, and it comes for you as fast as it can
//   - the broad rocks, the start, the Far Rock, the low chain and the sea are out of its reach
//   - cutting an arm off buys whoever did it a breather (BREATHER_MS)
Object.defineProperty(exports, "__esModule", { value: true });
exports.progressOf = exports.MAX_BLOW_SHARE = exports.FREE_SHARE = exports.FREE_HITS = exports.LOOM_HP = exports.armHpFor = exports.TRACK_MS = exports.AIM_MAX = exports.AIM_AHEAD_S = exports.MAX_ARMS = exports.LEAD_MS = exports.FINALE_AT = exports.GRAB_EVERY_MS = exports.BREATHER_MS = exports.FIRST_STRIKE_MS = exports.GAPS = exports.COURSE_TO_Z = exports.COURSE_FROM_Z = exports.WAVE_OFF_MS = exports.WAVE_ON_MS = exports.KRAKEN_TICK_MS = exports.KRAKEN_TIMES = void 0;
exports.lifeOf = lifeOf;
exports.makeKrakenBrain = makeKrakenBrain;
exports.KRAKEN_TIMES = {
    slam: { rise: 1.0, windup: 2.3, impact: 2.55, lie: 4.3, gone: 5.6 },
    sweep: { rise: 0.9, windup: 1.95, sweep: 2.5, follow: 2.95, gone: 4.2 },
    grab: { rise: 0.9, aim: 1.85, stalk: 2.2, catch: 2.5, miss: 3.0, gone: 4.2, wrap: 0.35, hold: 5.0, drag: 0.95 },
    loom: { rise: 1.4, sink: 1.5 },
    sever: { thrash: 0.75, sink: 1.35 },
};
const T = exports.KRAKEN_TIMES;
exports.KRAKEN_TICK_MS = 250;
exports.WAVE_ON_MS = 30000;
exports.WAVE_OFF_MS = 8000;
exports.COURSE_FROM_Z = 0;
exports.COURSE_TO_Z = -680;
exports.GAPS = [[0.25, 6500, 8500], [0.5, 5500, 7000], [0.82, 4500, 6000], [2, 3800, 5000]];
exports.FIRST_STRIKE_MS = 7000;
exports.BREATHER_MS = 8000;
exports.GRAB_EVERY_MS = 16000;
exports.FINALE_AT = 0.82;
exports.LEAD_MS = 700;
exports.MAX_ARMS = 6;
// it leads a raider on the move: where they'll be when the strike lands (see the client's krakenBrain.js)
exports.AIM_AHEAD_S = { slam: 3.25, sweep: 2.9, grab: 2.55 };
exports.AIM_MAX = 20;
exports.TRACK_MS = 1500;
const armHpFor = (raiders, avgLvl) => Math.round((380 + 48 * Math.max(1, avgLvl)) * (1 + 0.45 * Math.max(0, raiders - 1)));
exports.armHpFor = armHpFor;
exports.LOOM_HP = 1.8;
exports.FREE_HITS = 3;
exports.FREE_SHARE = 0.1;
exports.MAX_BLOW_SHARE = 0.5;
const clamp01 = (t) => Math.max(0, Math.min(1, t));
const progressOf = (z) => clamp01((exports.COURSE_FROM_Z - z) / (exports.COURSE_FROM_Z - exports.COURSE_TO_Z));
exports.progressOf = progressOf;
function lifeOf(kind, life = 0) {
    if (kind === "slam")
        return T.slam.gone;
    if (kind === "sweep")
        return T.sweep.gone;
    if (kind === "grab")
        return T.grab.gone;
    return T.loom.rise + life + T.loom.sink;
}
function makeKrakenBrain({ now, send, raiders, random = Math.random }) {
    const arms = new Map();
    const who = new Map();
    let nextId = 1, opened = false, openedAt = 0, finaleSeen = false, guardsUntil = 0;
    const pick = (a, b) => a + (b - a) * random();
    const sign = () => random() < 0.5 ? -1 : 1;
    const stateOf = (owner) => {
        let s = who.get(owner);
        if (!s)
            who.set(owner, s = { nextAt: 0, safe: true, lastGrabAt: -Infinity, severs: 0, track: [] });
        return s;
    };
    function follow(s, pos, t) {
        const last = s.track[s.track.length - 1];
        if (last && Math.hypot(pos.x - last.x, pos.z - last.z) > 15)
            s.track.length = 0;
        s.track.push({ t, x: pos.x, z: pos.z });
        while (s.track.length > 2 && t - s.track[0].t > exports.TRACK_MS)
            s.track.shift();
    }
    function aimFor(s, pos, kind) {
        const tr = s.track, a = tr[0], b = tr[tr.length - 1];
        const dt = a && b ? (b.t - a.t) / 1000 : 0;
        if (dt < 0.4)
            return { x: pos.x, z: pos.z };
        const vx = (b.x - a.x) / dt, vz = (b.z - a.z) / dt;
        const speed = Math.hypot(vx, vz);
        if (speed < 1.5)
            return { x: pos.x, z: pos.z };
        const ahead = Math.min(exports.AIM_MAX, speed * (exports.AIM_AHEAD_S[kind] ?? 3)) / speed;
        // (never led past the Far Rock's approach - nor back from it, for one already on it)
        return { x: pos.x + vx * ahead, z: Math.max(Math.min(pos.z, exports.COURSE_TO_Z + 30), Math.min(exports.COURSE_FROM_Z - 8, pos.z + vz * ahead)) };
    }
    const average = (list) => list.length ? list.reduce((sum, r) => sum + (Number(r.lvl) || 1), 0) / list.length : 1;
    const brief = (a) => ({ id: a.id, kind: a.kind, victim: a.victim, tx: a.tx, tz: a.tz, side: a.side, sweepSign: a.sweepSign, t0: a.t0, life: a.life, scale: a.scale, hp: a.hp, maxHp: a.maxHp, caught: a.caught });
    function spawn(kind, { victim = null, tx, tz, life = 0, scale = 1 }) {
        const list = raiders();
        const maxHp = Math.round((0, exports.armHpFor)(list.length, average(list)) * (kind === "loom" ? exports.LOOM_HP : 1));
        const t0 = now() + exports.LEAD_MS;
        const arm = { id: nextId++, kind, victim, tx, tz, side: sign(), sweepSign: sign(), t0, life, scale, hp: maxHp, maxHp,
            endsAt: t0 + lifeOf(kind, life) * 1000 + 400, caught: null, gripHits: 0, gripDmg: 0, sentHpAt: 0 };
        arms.set(arm.id, arm);
        send("kraken-arm", brief(arm));
        return arm;
    }
    function kindFor(p, s, t) {
        const grabOk = t - s.lastGrabAt > exports.GRAB_EVERY_MS;
        if (p < 0.12)
            return "slam";
        const r = random();
        if (p < 0.35)
            return r < 0.6 ? "slam" : "sweep";
        if (r < 0.4)
            return "slam";
        if (r < 0.7 || !grabOk)
            return "sweep";
        return "grab";
    }
    const gapFor = (p) => { const [, a, b] = exports.GAPS.find(([upTo]) => p <= upTo); return pick(a, b); };
    const waveOn = (t) => (t - openedAt - exports.FIRST_STRIKE_MS) % (exports.WAVE_ON_MS + exports.WAVE_OFF_MS) < exports.WAVE_ON_MS;
    return {
        arms,
        open() {
            if (opened)
                return;
            opened = true;
            openedAt = now();
            raiders().forEach(r => { stateOf(r.owner).nextAt = openedAt + exports.FIRST_STRIKE_MS + pick(0, 2500); });
            spawn("loom", { tx: 0, tz: -46, life: 9, scale: 1.3 });
        },
        tick() {
            const t = now();
            arms.forEach((arm, id) => { if (t > arm.endsAt)
                arms.delete(id); });
            if (!opened)
                return;
            const list = raiders();
            for (const r of list)
                if (r.pos)
                    follow(stateOf(r.owner), r.pos, t);
            const live = [...arms.values()];
            const inFinale = list.filter(r => r.pos && !stateOf(r.owner).safe && (0, exports.progressOf)(r.pos.z) > exports.FINALE_AT);
            if (inFinale.length && t > guardsUntil && live.length <= exports.MAX_ARMS - 2) {
                if (!finaleSeen) {
                    finaleSeen = true;
                    send("kraken-finale", {});
                }
                const life = 40;
                spawn("loom", { tx: -3, tz: exports.COURSE_TO_Z + 42, life, scale: 1.25 });
                spawn("loom", { tx: 3, tz: exports.COURSE_TO_Z + 22, life, scale: 1.15 });
                guardsUntil = t + (T.loom.rise + life) * 1000;
            }
            if (!waveOn(t))
                return;
            for (const r of list) {
                if (!r.pos || arms.size >= exports.MAX_ARMS)
                    continue;
                const s = stateOf(r.owner);
                if (s.safe || t < s.nextAt)
                    continue;
                const p = (0, exports.progressOf)(r.pos.z);
                const mine = [...arms.values()].filter(a => a.victim === r.owner);
                if (mine.some(a => a.caught === r.owner) || mine.length >= (p > exports.FINALE_AT ? 2 : 1))
                    continue;
                let kind = kindFor(p, s, t);
                if (kind === "grab" && mine.length)
                    kind = "slam";
                if (mine.some(a => a.kind === kind))
                    kind = kind === "slam" ? "sweep" : "slam";
                if (kind === "grab")
                    s.lastGrabAt = t;
                const aim = aimFor(s, r.pos, kind);
                spawn(kind, { victim: r.owner, tx: aim.x, tz: aim.z });
                s.nextAt = t + gapFor(p);
            }
        },
        hit(owner, name, data) {
            const arm = arms.get(Number(data?.id));
            const dmg = Number(data?.dmg);
            const t = now();
            if (!arm || arm.hp <= 0 || !(dmg > 0) || !Number.isFinite(dmg) || t < arm.t0)
                return null;
            arm.hp = Math.max(0, arm.hp - Math.min(dmg, arm.maxHp * exports.MAX_BLOW_SHARE));
            if (arm.hp <= 0) {
                arm.endsAt = t + (T.sever.thrash + T.sever.sink) * 1000 + 300;
                const s = stateOf(owner);
                s.severs++;
                s.nextAt = Math.max(s.nextAt, t + exports.BREATHER_MS);
                send("kraken-sever", { id: arm.id, owner, by: name, held: arm.caught });
                arm.caught = null;
                return { severed: true };
            }
            if (arm.caught && arm.caught !== owner) {
                arm.gripHits++;
                arm.gripDmg += dmg;
                if (arm.gripHits >= exports.FREE_HITS || arm.gripDmg >= arm.maxHp * exports.FREE_SHARE) {
                    const held = arm.caught;
                    arm.caught = null;
                    arm.endsAt = t + 2200;
                    send("kraken-free", { id: arm.id, owner: held, how: "freed", by: name });
                }
            }
            if (t - arm.sentHpAt > 120) {
                arm.sentHpAt = t;
                send("kraken-hp", { id: arm.id, hp: arm.hp, maxHp: arm.maxHp });
            }
            return { severed: false };
        },
        caught(owner, data) {
            const arm = arms.get(Number(data?.id));
            const t = now();
            if (!arm || arm.kind !== "grab" || arm.victim !== owner || arm.caught || arm.hp <= 0)
                return;
            const at = (t - arm.t0) / 1000;
            if (at < T.grab.stalk || at > T.grab.miss + 0.6)
                return;
            arm.caught = owner;
            arm.gripHits = 0;
            arm.gripDmg = 0;
            arm.endsAt = t + (T.grab.wrap + T.grab.hold + T.grab.drag) * 1000 + 3000;
            send("kraken-caught", { id: arm.id, owner });
        },
        free(owner, data) {
            const arm = arms.get(Number(data?.id));
            if (!arm || arm.caught !== owner)
                return;
            arm.caught = null;
            arm.endsAt = now() + 2200;
            const how = data?.how === "drowned" ? "drowned" : "broke";
            send("kraken-free", { id: arm.id, owner, how });
        },
        safe(owner, data) { stateOf(owner).safe = !!data?.safe; },
        severs: (owner) => who.get(owner)?.severs ?? 0,
        live: () => [...arms.values()].filter(a => a.hp > 0).map(brief),
    };
}
