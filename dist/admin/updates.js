"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.UPDATE_COMMANDS = void 0;
const types_1 = require("./types");
const persistence_1 = require("./persistence");
const skillTomes_1 = require("../recources/skillTomes");
// THE HOME PAGE'S UPDATES - what the admin page's Updates tab (public/views/updates.js)
// asks for. They live with the REST server (server/routes/updateAdminR.js), which checks
// every field; this only passes them on. The client shows them (client/src/updates/).
// The REST server can be asleep, and Google Drive is read folder by folder: a little less
// than the 90 seconds the admin page waits
const PATIENCE_MS = 80000;
async function ask(method, path, body) {
    if (!(0, persistence_1.restConfigured)())
        return (0, types_1.fail)("the REST server isn't set up for the admin (ADMIN_PERSIST is off)");
    try {
        return await (0, persistence_1.requestRest)(method, `/admin/updates${path}`, body, PATIENCE_MS);
    }
    catch (error) {
        const message = String(error?.message ?? error);
        return (0, types_1.fail)(message.endsWith("answered 404") ? "the REST server doesn't know about updates yet - it has to be restarted (or deployed) with the new code" : message);
    }
}
// a line of an update can show off a skill, with its own picture: every one above Elite, the strongest first
const TIER = { 2: "High", 3: "Legendary", 4: "God Tier" };
const SKILLS = [...skillTomes_1.TOME_SKILLS].sort((a, b) => b[2] - a[2] || a[1].localeCompare(b[1])).map(([name, dn, rank]) => ({ name, dn, tier: TIER[rank] }));
const one = (p) => `/${encodeURIComponent(String(p.slug ?? ""))}`;
exports.UPDATE_COMMANDS = {
    "updates.list": { audit: false, run: async () => ({ ...await ask("GET", ""), skills: SKILLS }) },
    // the folders in Drive and the pictures found in each
    "updates.folders": { audit: false, run: () => ask("GET", "/folders") },
    "updates.save": { audit: true, run: (ctx, p) => ask("PUT", one(p), { update: p.update }), describe: (p, r) => `${r.created ? "wrote" : "changed"} ${r.slug} "${r.title}" - ${r.state}` },
    "updates.remove": { audit: true, run: (ctx, p) => ask("DELETE", one(p)), describe: (p, r) => `deleted ${r.slug} "${r.title}"` },
    // a token that shows it on the home page, published or not
    "updates.preview": { audit: false, run: (ctx, p) => ask("POST", `${one(p)}/preview`, {}) },
};
