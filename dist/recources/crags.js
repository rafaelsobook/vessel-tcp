"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.CRAGS = void 0;
exports.isInCrag = isInCrag;
exports.CRAGS = [
    { kind: "butte", x: 270.5, z: 1263.5, r: 40.8 },
    { kind: "spire", x: -627.7, z: -523.9, r: 39.9 },
    { kind: "arch", x: 1385.7, z: 581.3, r: 54.5 },
    { kind: "mesa", x: -924, z: 1744, r: 73.2 },
    { kind: "butte", x: -639.4, z: -1043.6, r: 36.7 },
    { kind: "spire", x: -631.6, z: 2090, r: 37.7 },
    { kind: "arch", x: 1278.4, z: 1674.4, r: 42.5 },
    { kind: "spire", x: -200.8, z: -1236.6, r: 41.8 },
    { kind: "butte", x: 1772.2, z: 263.2, r: 52.3 },
    { kind: "butte", x: -1745.3, z: 110.8, r: 44.7 },
    { kind: "spire", x: -1735.2, z: 958.1, r: 48.2 },
    { kind: "butte", x: -965.5, z: 2151.5, r: 45.8 },
    { kind: "mesa", x: -220.8, z: 2411.7, r: 66.5 },
    { kind: "butte", x: 1356.7, z: -937.4, r: 48.1 },
    { kind: "canyon", x: -1297.1, z: 2026.1, r: 89.6 },
    { kind: "arch", x: 1700.1, z: -571.4, r: 48.6 },
    { kind: "butte", x: 884.3, z: -1369.7, r: 44.7 },
    { kind: "spire", x: -912.1, z: -1357.1, r: 38.2 },
    { kind: "butte", x: 2074.7, z: 660.3, r: 38.3 },
    { kind: "butte", x: -1658.7, z: 1773.5, r: 45.5 },
    { kind: "arch", x: -518, z: 2534.3, r: 65.8 },
    { kind: "arch", x: -157.9, z: -1651.3, r: 62.7 },
    { kind: "spire", x: 1621.2, z: -924.2, r: 41.5 },
    { kind: "butte", x: 1378.5, z: 2167, r: 44.1 },
    { kind: "spire", x: -2008.3, z: 1402.8, r: 42.2 },
    { kind: "butte", x: 868.4, z: 2535.9, r: 39.1 },
    { kind: "mesa", x: -1691.3, z: 2010.9, r: 61.5 },
    { kind: "butte", x: 2031.1, z: -541.2, r: 35.1 },
    { kind: "mesa", x: -1711.4, z: -1029.2, r: 63.9 },
    { kind: "spire", x: -2017.6, z: 1706.4, r: 37.3 },
    { kind: "spire", x: 990.3, z: -1645, r: 44.6 },
    { kind: "spire", x: -551.4, z: 2829.6, r: 40.8 },
    { kind: "mesa", x: 2398, z: 112.8, r: 61.9 },
    { kind: "arch", x: 279.1, z: -1995.3, r: 57.6 },
    { kind: "canyon", x: -230.6, z: -2068.7, r: 60.2 },
    { kind: "butte", x: -2487.9, z: 1391.7, r: 41 },
    { kind: "spire", x: 125.6, z: 3233.1, r: 35.1 },
    { kind: "butte", x: -664.4, z: 3159.3, r: 46.2 },
    { kind: "butte", x: 956.3, z: 3173.3, r: 56.2 },
    { kind: "spire", x: -2859.8, z: 243.4, r: 40.3 },
    { kind: "butte", x: -1789.2, z: 2796, r: 36.7 },
    { kind: "butte", x: 2942.7, z: 187.7, r: 45.7 },
];
/** True if (x, z) lies within `margin` of a crag's rock (the open world, placeId 888). */
function isInCrag(x, z, margin = 0) {
    for (const c of exports.CRAGS) {
        const reach = c.r + margin;
        const dx = x - c.x, dz = z - c.z;
        if (dx * dx + dz * dz < reach * reach)
            return true;
    }
    return false;
}
