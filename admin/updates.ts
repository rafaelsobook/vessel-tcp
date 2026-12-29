import { fail } from "./types"
import type { Command } from "./commands"
import { requestRest, restConfigured } from "./persistence"
import { TOME_SKILLS } from "../recources/skillTomes"

// THE HOME PAGE'S UPDATES - what the admin page's Updates tab (public/views/updates.js)
// asks for. They live with the REST server (server/routes/updateAdminR.js), which checks
// every field; this only passes them on. The client shows them (client/src/updates/).

// The REST server can be asleep, and Google Drive is read folder by folder: a little less
// than the 90 seconds the admin page waits
const PATIENCE_MS = 80_000

async function ask(method: string, path: string, body?: unknown) {
    if (!restConfigured()) return fail("the REST server isn't set up for the admin (ADMIN_PERSIST is off)")
    try {
        return await requestRest(method, `/admin/updates${path}`, body, PATIENCE_MS)
    } catch (error: any) {
        const message = String(error?.message ?? error)
        return fail(message.endsWith("answered 404") ? "the REST server doesn't know about updates yet - it has to be restarted (or deployed) with the new code" : message)
    }
}
// a line of an update can show off a skill, with its own picture: every one above Elite, the strongest first
const TIER: Record<number, string> = { 2: "High", 3: "Legendary", 4: "God Tier" }
const SKILLS = [...TOME_SKILLS].sort((a, b) => b[2] - a[2] || a[1].localeCompare(b[1])).map(([name, dn, rank]) => ({ name, dn, tier: TIER[rank] }))
const one = (p: any) => `/${encodeURIComponent(String(p.slug ?? ""))}`

export const UPDATE_COMMANDS: Record<string, Command> = {
    "updates.list": { audit: false, run: async () => ({ ...await ask("GET", ""), skills: SKILLS }) },
    // the folders in Drive and the pictures found in each
    "updates.folders": { audit: false, run: () => ask("GET", "/folders") },
    "updates.save": { audit: true, run: (ctx, p) => ask("PUT", one(p), { update: p.update }), describe: (p, r) => `${r.created ? "wrote" : "changed"} ${r.slug} "${r.title}" - ${r.state}` },
    "updates.remove": { audit: true, run: (ctx, p) => ask("DELETE", one(p)), describe: (p, r) => `deleted ${r.slug} "${r.title}"` },
    // a token that shows it on the home page, published or not
    "updates.preview": { audit: false, run: (ctx, p) => ask("POST", `${one(p)}/preview`, {}) },
}
