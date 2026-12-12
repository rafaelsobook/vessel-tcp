"use strict";
// Server-owned world clock - ONE time of day for the whole world, like the
// weather (recources/weather.ts). Only openworld and village show it; rooms,
// dungeons and duel arenas aren't lit by the sky, which the CLIENT decides
// (components/dayNightSystem.js), since only it knows which place its own
// player is standing in.
//
// The clock runs continuously off server time. Clients get the current
// timeOfDay (0..1) plus the day length and advance it themselves with their own
// clock, so no per-frame traffic - getDayNightState rides on every userJoined
// snapshot and a periodic resync in index.ts, which also corrects drift.
Object.defineProperty(exports, "__esModule", { value: true });
exports.WORLD_CLOCK_EPOCH = exports.DAY_NIGHT_SYNC_INTERVAL_MS = exports.DAY_LENGTH_MS = void 0;
exports.getWorldDays = getWorldDays;
exports.getTimeOfDay = getTimeOfDay;
exports.getDayNightState = getDayNightState;
exports.isNightTime = isNightTime;
exports.setTimeOfDay = setTimeOfDay;
// one full day/night cycle in real time
exports.DAY_LENGTH_MS = 24 * 60 * 1000;
// how often index.ts re-broadcasts the clock to correct client drift
exports.DAY_NIGHT_SYNC_INTERVAL_MS = 60 * 1000;
// timeOfDay: 0 = midnight, 0.25 = sunrise, 0.5 = noon, 0.75 = sunset.
//
// THE WORLD'S DAYS. The clock runs off one fixed moment - the world's first
// midnight, 2026-12-01 00:00 UTC - not off when this server started, so a
// restart or a deploy never sets the world back to morning, and every day
// since has a number: getDayNightState's `day`. The clients count from the
// same epoch (client/src/components/dayNightSystem.js), and the north's
// seven-day cycle (northCycle.ts - the Dawnroot growing, the Sword of Vael
// waking) needs every client and this server to agree on WHICH day it is.
// (It used to start each boot at 0.3, a morning, with no day count.)
//
// WORLD_CLOCK_SHIFT_DAYS (env, a number of days, may be fractional) moves the
// whole clock - for a test server, to stand in any day of the cycle.
exports.WORLD_CLOCK_EPOCH = Date.UTC(2026, 11, 1);
let clockOrigin = exports.WORLD_CLOCK_EPOCH - (Number(process.env.WORLD_CLOCK_SHIFT_DAYS) || 0) * exports.DAY_LENGTH_MS;
/** Days since the epoch, the fraction the time of day: 12.5 = the 13th day's noon. */
function getWorldDays() {
    return (Date.now() - clockOrigin) / exports.DAY_LENGTH_MS;
}
function getTimeOfDay() {
    const d = getWorldDays();
    return d - Math.floor(d);
}
function getDayNightState() {
    const d = getWorldDays();
    return { timeOfDay: d - Math.floor(d), dayLengthMs: exports.DAY_LENGTH_MS, day: Math.floor(d) };
}
// Whether it is night - MIRROR of client/src/components/dayNightSystem.js's
// isNightNow (its sunState and SUN_SET_HEIGHT/SUN_UP_HEIGHT): the sun well
// down, a quarter of full daylight or less. Keep the two identical, or the
// server will call it night (the undead rising twice as strong) while every
// client still shows dusk.
const SUN_SET_HEIGHT = -0.08;
const SUN_UP_HEIGHT = 0.3;
function isNightTime() {
    const height = Math.sin((getTimeOfDay() - 0.25) * Math.PI * 2);
    const t = Math.min(1, Math.max(0, (height - SUN_SET_HEIGHT) / (SUN_UP_HEIGHT - SUN_SET_HEIGHT)));
    return t * t * (3 - 2 * t) < 0.25;
}
// debug/admin path - jumps the world clock to timeOfDay (0..1). Returns null
// for anything outside that range, since the caller passes a client-supplied
// value through.
function setTimeOfDay(timeOfDay) {
    if (typeof timeOfDay !== "number" || !(timeOfDay >= 0 && timeOfDay < 1))
        return null;
    // the same day, at that time of it
    const day = Math.floor(getWorldDays());
    clockOrigin = Date.now() - (day + timeOfDay) * exports.DAY_LENGTH_MS;
    return timeOfDay;
}
