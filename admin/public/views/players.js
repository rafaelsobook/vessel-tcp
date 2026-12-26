import { el, clear, field, select, button, chip, emptyRow, openModal, confirmDialog, toast, setOptions, fmtPos } from "../ui.js"
import { TITLES } from "../titles.js"

// Who's online, with the tools for helping them: lift or move a player who's
// stuck, tell them something, send them away - and, for a character that isn't
// online, change the position they'll log in at.

export function create(app) {
    const root = el("div", { class: "view" })

    // ── online players ───────────────────────────────────────────────────────
    const filter = el("input", { type: "text", placeholder: "Filter by name or place...", oninput: () => render() })
    const body = el("tbody")
    const onlineCount = el("span", { class: "muted" })

    // ── registration requests (online or not) ────────────────────────────────
    const regBody = el("tbody")
    const regCount = el("span", { class: "muted" })
    let requests = []

    // ── characters that aren't online ────────────────────────────────────────
    const searchInput = el("input", { type: "text", placeholder: "Character name...", maxlength: 60, onkeydown: event => { if (event.key === "Enter") search() } })
    const savedBody = el("tbody")
    const savedHint = el("div", { class: "hint", text: "Looks a character up in the database. Use this when someone can't get into the game or keeps landing in the same bad spot: their next login starts where you put them." })

    root.append(
        el("div", { class: "panel" },
            el("div", { class: "panel-head" }, el("h2", { text: "Registration requests" }), regCount, el("span", { class: "grow" }), button("Refresh", () => loadRequests(), { small: true })),
            el("div", { class: "hint", text: "Players who pressed \"Send request\" on their VesselPay card. Check their message in Discord, then Register - they get a player ID and their card turns green." }),
            el("div", { class: "table-wrap", style: "margin-top:10px" }, el("table", { onclick: onRegClick },
                el("thead", {}, el("tr", {}, ["Account", "Asked", ""].map(text => el("th", { text })))),
                regBody))),
        el("div", { class: "panel" },
            el("div", { class: "panel-head" }, el("h2", { text: "Online" }), onlineCount, el("span", { class: "grow" }), el("div", { style: "width:260px" }, filter)),
            el("div", { class: "table-wrap" }, el("table", { onclick: onTableClick },
                el("thead", {}, el("tr", {}, ["Name", "Lvl", "Place", "Position (x, z)", "Mode", "", "", "Registered"].map(text => el("th", { text })))),
                body))),
        el("div", { class: "panel" },
            el("div", { class: "panel-head" }, el("h2", { text: "Characters not online" }), el("span", { class: "grow" }),
                el("div", { style: "width:260px" }, searchInput), button("Search", search, { kind: "primary" })),
            savedHint,
            el("div", { class: "table-wrap", style: "margin-top:10px" }, el("table", { onclick: onSavedClick },
                el("thead", {}, el("tr", {}, ["Name", "Lvl", "Saved place", "Saved position (x, z)", ""].map(text => el("th", { text })))),
                savedBody))))

    let players = []

    function render() {
        const needle = filter.value.trim().toLowerCase()
        const rows = players.filter(player => !needle || player.name.toLowerCase().includes(needle) || player.place.toLowerCase().includes(needle))
        onlineCount.textContent = `${players.filter(p => !p.bot).length} players, ${players.filter(p => p.bot).length} bots`
        clear(body)
        if (!rows.length) return body.append(emptyRow(8, players.length ? "Nothing matches the filter" : "Nobody is in the world"))
        rows.forEach(player => {
            const watch = player.watch
            const status = [
                player.bot ? chip("bot", "gold") : null,
                // the login check and the anti-cheat flags (tcp's admin/watch.ts)
                !player.bot && watch?.session === "valid" ? chip("login checked", "good") : null,
                !player.bot && watch?.session === "missing" ? chip("no login token", "warn") : null,
                !player.bot && watch?.session === "invalid" ? chip("bad login", "bad") : null,
                watch?.isGuest ? chip("guest") : null,
                watch?.flags ? chip(`${watch.flags} flag${watch.flags > 1 ? "s" : ""}`, watch.worst === "bad" ? "bad" : "warn") : null,
                player.purse?.frozen ? chip("frozen", "warn") : null,
                player.seated ? chip("sitting") : null,
                player.tired ? chip("tired", "warn") : null,
                player.bleeding ? chip("bleeding", "bad") : null,
            ]
            const actions = player.bot
                ? el("td", { class: "actions muted", text: "" })
                : el("td", { class: "actions" },
                    button("Watch", null, { small: true, title: "What they're doing, live - and their anti-cheat flags" }),
                    button("Lift", null, { small: true, title: "Raise 4 units straight up - for someone stuck in a wall or the ground" }),
                    button("Move...", null, { small: true }),
                    button("Message", null, { small: true }),
                    button("Title...", null, { small: true, title: "Bestow or remove their titles" }),
                    button("Kick", null, { small: true, kind: "danger" }))
            actions.querySelectorAll("button").forEach(btn => { btn.dataset.owner = player.owner; btn.dataset.act = btn.textContent.replace("...", "").toLowerCase() })
            body.append(el("tr", {},
                el("td", {}, player.name, " ", status),
                el("td", { text: player.lvl ?? "-" }),
                el("td", { text: player.place }),
                el("td", { class: "mono", text: fmtPos(player.pos) }),
                el("td", { text: player.mode ?? "-" }),
                el("td", {}, player.hp != null ? chip(`hp ${Math.round(player.hp)}/${player.maxHp}`) : null),
                actions,
                el("td", { class: "actions" }, registrationCell(player))))
        })
    }

    // Registered Player: green with its ID, a crimson "Requesting - register" button, or not
    function registrationCell(player) {
        if (player.bot) return null
        const reg = player.purse?.registration
        if (reg?.status === "registered") return chip(reg.playerId || "registered", "good")
        if (reg?.status === "requesting") {
            const b = button("Requesting - register", null, { small: true, kind: "danger", title: "They asked on their VesselPay card - check Discord, then grant it" })
            b.dataset.reg = player.owner
            b.dataset.name = player.name
            return b
        }
        return chip("not registered")
    }

    async function register(owner, name) {
        const ok = await confirmDialog(`Register ${name} as a player? They get a unique player ID and their VesselPay card turns green.`, "Register", false)
        if (!ok) return
        const result = await app.run("accounts.register", { owner }, r => `${r.username} registered - ${r.playerId}`)
        if (result) loadRequests()
    }

    async function loadRequests() {
        clear(regBody).append(emptyRow(3, "Loading..."))
        const result = await app.run("accounts.registrations", { status: "requesting" })
        requests = result?.players ?? []
        regCount.textContent = requests.length ? `${requests.length} waiting` : ""
        clear(regBody)
        if (!result) return regBody.append(emptyRow(3, "Couldn't load them"))
        if (!requests.length) return regBody.append(emptyRow(3, "Nobody is waiting"))
        requests.forEach(req => {
            const online = players.some(p => p.owner === req.owner)
            const b = button("Register", null, { small: true, kind: "primary" })
            b.dataset.reg = req.owner
            b.dataset.name = req.username
            regBody.append(el("tr", {},
                el("td", {}, req.username, " ", online ? chip("online", "good") : null),
                el("td", { text: req.requestedAt ? new Date(req.requestedAt).toLocaleString() : "-" }),
                el("td", { class: "actions" }, b)))
        })
    }

    function onRegClick(event) {
        const btn = event.target.closest("button[data-reg]")
        if (btn) register(btn.dataset.reg, btn.dataset.name)
    }

    function playerOf(owner) { return players.find(player => player.owner === owner) }

    function onTableClick(event) {
        const regBtn = event.target.closest("button[data-reg]")
        if (regBtn) return register(regBtn.dataset.reg, regBtn.dataset.name)
        const btn = event.target.closest("button[data-act]")
        if (!btn) return
        const player = playerOf(btn.dataset.owner)
        if (!player) return toast("That player has left", "fail")
        if (btn.dataset.act === "watch") return app.goto("watch", { owner: player.owner })
        if (btn.dataset.act === "lift") app.run("players.teleport", { owner: player.owner, lift: 4 }, `${player.name} lifted`)
        if (btn.dataset.act === "move") openMove(player)
        if (btn.dataset.act === "message") openMessage(player)
        if (btn.dataset.act === "kick") openKick(player)
        if (btn.dataset.act === "title") openTitle(player)
    }

    // ── dialogs ──────────────────────────────────────────────────────────────
    const numberInput = placeholder => el("input", { type: "number", step: "any", placeholder })
    const placeOptions = () => app.catalog.places.map(place => ({ value: place.placeId, label: place.name }))

    function openMove(player) {
        let mode = "place"
        const placeSel = select(placeOptions(), { value: player.placeId })
        const x = numberInput("x"), z = numberInput("z"), y = numberInput("y")
        const others = players.filter(other => other.owner !== player.owner)
        const otherSel = select(others.map(other => ({ value: other.owner, label: `${other.name} - ${other.place}` })))
        const placeBtn = el("button", { class: "pill active", type: "button", onclick: () => setMode("place") }, "To a place")
        const playerBtn = el("button", { class: "pill", type: "button", onclick: () => setMode("player") }, "To another player")
        const placeBox = el("div", { class: "stack" },
            el("div", { class: "row" }, field("Place", placeSel, { cls: "wide" })),
            el("div", { class: "row" }, field("X", x), field("Z", z), field("Y (optional)", y, { cls: "narrow" })),
            el("div", { class: "row" }, button("Use map pick", () => {
                if (!app.pick) return toast("Click a spot on the Map tab first", "fail")
                placeSel.value = String(app.pick.placeId); x.value = app.pick.x; z.value = app.pick.z
            }, { small: true })),
            el("div", { class: "hint", text: "Leave X and Z empty to send them to the place's spawn point. In a dungeon the spot is moved onto the nearest floor." }))
        const playerBox = el("div", { class: "stack", hidden: true }, field("Player", otherSel), el("div", { class: "hint", text: "They'll appear next to that player, even in another place." }))
        function setMode(next) {
            mode = next
            placeBtn.classList.toggle("active", mode === "place"); playerBtn.classList.toggle("active", mode === "player")
            placeBox.hidden = mode !== "place"; playerBox.hidden = mode !== "player"
        }
        openModal({
            title: `Move ${player.name}`,
            body: el("div", { class: "stack" }, el("div", { class: "tabs-inner" }, placeBtn, playerBtn), placeBox, playerBox),
            actions: [
                { label: "Cancel", onclick: close => close() },
                {
                    label: "Move", kind: "primary", onclick: async close => {
                        const payload = { owner: player.owner }
                        if (mode === "player") {
                            if (!otherSel.value) return toast("Pick a player", "fail")
                            payload.toPlayer = otherSel.value
                        } else {
                            payload.placeId = Number(placeSel.value)
                            if (x.value === "" || z.value === "") payload.toSpawn = true
                            else { payload.x = x.value; payload.z = z.value; if (y.value !== "") payload.y = y.value }
                        }
                        const result = await app.run("players.teleport", payload, r => `${r.player} sent to ${r.to}`)
                        if (result) close()
                    },
                },
            ],
        })
    }

    function openMessage(player) {
        const text = el("textarea", { maxlength: 300, placeholder: "What to tell them..." })
        openModal({
            title: `Message ${player.name}`,
            body: el("div", { class: "stack" }, field("Message", text), el("div", { class: "hint", text: "Appears on their screen for a few seconds." })),
            actions: [
                { label: "Cancel", onclick: close => close() },
                { label: "Send", kind: "primary", onclick: async close => { if (await app.run("players.message", { owner: player.owner, text: text.value }, "Sent")) close() } },
            ],
        })
    }

    // a title on them (admin/commands.ts players.title): online, the Title Acquired banner plays on their screen at
    // once; offline, it waits in their save and plays when they next enter the world. The ids are the game's
    // (../titles.js, made from the client's list) - "Other" takes any id and the name to show
    function openTitle(player) {
        const pick = select([...TITLES.map(t => ({ value: t.titleId, label: t.dn, group: t.group })), { value: "", label: "Other..." }], { value: "379_majestichalf" })
        const id = el("input", { type: "text", maxlength: 60, placeholder: "title id, like 379_majestichalf" })
        const name = el("input", { type: "text", maxlength: 60, placeholder: "the name they'll see" })
        const other = el("div", { class: "row", hidden: true }, field("Title id", id), field("Name", name))
        pick.addEventListener("change", () => { other.hidden = pick.value !== "" })
        // what they hold already, each with its Remove
        const held = el("div", { class: "stack", style: "max-height:220px;overflow:auto" }, el("div", { class: "hint", text: "Loading..." }))
        async function loadHeld() {
            const result = await app.run("players.titles", { owner: player.owner })
            clear(held)
            if (!result) return held.append(el("div", { class: "hint", text: "Couldn't load them" }))
            if (!result.titles.length) return held.append(el("div", { class: "hint", text: "None" }))
            result.titles.forEach(t => {
                // asked twice on the button itself: a second dialog would close this one
                let sure = false
                const b = button("Remove", async () => {
                    if (!sure) { sure = true; b.textContent = "Really remove?"; setTimeout(() => { if (b.isConnected && !b.disabled) { sure = false; b.textContent = "Remove" } }, 4000); return }
                    b.disabled = true
                    if (await app.run("players.untitle", { owner: player.owner, titleId: t.titleId, dn: t.dn }, r => `${r.title} removed from ${r.player}`)) row.remove()
                    else { b.disabled = false; sure = false; b.textContent = "Remove" }
                }, { small: true, kind: "danger" })
                const row = el("div", { class: "row", style: "justify-content:space-between;align-items:center" }, el("span", { text: t.dn }), b)
                held.append(row)
            })
        }
        loadHeld()
        openModal({
            title: `${player.name}'s titles`,
            body: el("div", { class: "stack" }, el("strong", { text: "Holds" }), held,
                el("div", { class: "hint", text: "As last saved. A removed title doesn't come back by itself, even if they still meet its condition - bestow it again to undo." }),
                el("strong", { text: "Bestow another" }), field("Title", pick, { cls: "wide" }), other,
                el("div", { class: "hint", text: player.online === false
                    ? "They're offline: it's saved to their character, and the Title Acquired banner plays the next time they enter the world."
                    : "The Title Acquired banner plays on their screen right away. If they've gone offline, it waits for their next login instead." })),
            actions: [
                { label: "Cancel", onclick: close => close() },
                {
                    label: "Bestow", kind: "primary", onclick: async close => {
                        const preset = TITLES.find(t => t.titleId === pick.value)
                        const payload = { owner: player.owner, titleId: preset?.titleId ?? id.value.trim(), dn: preset?.dn ?? name.value.trim() }
                        if (!payload.titleId || !payload.dn) return toast("Give the title's id and name", "fail")
                        if (await app.run("players.title", payload, r => `${r.title} bestowed on ${r.player} - ${r.delivered}`)) close()
                    },
                },
            ],
        })
    }

    async function openKick(player) {
        const reason = el("input", { type: "text", maxlength: 200, placeholder: "Reason (they'll see it)" })
        openModal({
            title: `Disconnect ${player.name}`,
            body: el("div", { class: "stack" }, el("p", { style: "margin:0", text: "They're taken out of the game and have to reload the page to come back." }), field("Reason", reason)),
            actions: [
                { label: "Cancel", onclick: close => close() },
                { label: "Disconnect", kind: "danger", onclick: async close => { if (await app.run("players.kick", { owner: player.owner, reason: reason.value }, `${player.name} disconnected`)) close() } },
            ],
        })
    }

    // ── saved characters ─────────────────────────────────────────────────────
    let found = []

    async function search() {
        const q = searchInput.value.trim()
        if (!q) return toast("Type part of a character's name", "fail")
        clear(savedBody).append(emptyRow(5, "Searching... (the first lookup can take a minute if the database server is waking up)"))
        const result = await app.run("saved.find", { q })
        found = result?.characters ?? []
        clear(savedBody)
        if (!result) return savedBody.append(emptyRow(5, "The search failed"))
        if (!found.length) return savedBody.append(emptyRow(5, "No character with that name"))
        found.forEach(character => {
            const place = character.currentPlace ?? {}
            savedBody.append(el("tr", {},
                el("td", {}, character.name, " ", character.online ? chip("online now", "good") : null),
                el("td", { text: character.lvl ?? "-" }),
                el("td", { text: place.placeId != null ? app.placeName(place.placeId) : "?" }),
                el("td", { class: "mono", text: fmtPos(character) }),
                el("td", { class: "actions" }, el("button", { class: "btn small", type: "button", dataset: { owner: character.owner }, disabled: character.online, title: character.online ? "They're online - use Move on the Online list instead" : "" }, "Move..."),
                    el("button", { class: "btn small", type: "button", dataset: { owner: character.owner, title: "1" } }, "Title..."))))
        })
    }

    function onSavedClick(event) {
        const btn = event.target.closest("button[data-owner]")
        if (!btn) return
        const character = found.find(c => c.owner === btn.dataset.owner)
        if (character && btn.dataset.title) return openTitle({ owner: character.owner, name: character.name, online: !!character.online })
        if (character) openReposition(character)
    }

    function openReposition(character) {
        const placeSel = select(placeOptions(), { value: 1 })
        const x = numberInput("x"), z = numberInput("z"), y = numberInput("y")
        openModal({
            title: `Where ${character.name} logs in`,
            body: el("div", { class: "stack" },
                el("p", { style: "margin:0", class: "muted", text: `Saved now: ${character.currentPlace?.placeId != null ? app.placeName(character.currentPlace.placeId) : "?"} (${fmtPos(character)})` }),
                el("div", { class: "row" }, field("Place", placeSel, { cls: "wide" })),
                el("div", { class: "row" }, field("X", x), field("Z", z), field("Y (optional)", y, { cls: "narrow" })),
                el("div", { class: "hint", text: "Leave X and Z empty to use the place's spawn point. This only works while they're offline - if they come online first, their own game would save its position over this." })),
            actions: [
                { label: "Cancel", onclick: close => close() },
                {
                    label: "Save position", kind: "primary", onclick: async close => {
                        const payload = { owner: character.owner, placeId: Number(placeSel.value) }
                        if (x.value !== "") payload.x = x.value
                        if (z.value !== "") payload.z = z.value
                        if (y.value !== "") payload.y = y.value
                        const result = await app.run("saved.reposition", payload, r => `${r.character} will log in at ${r.to}`)
                        if (result) { close(); search() }
                    },
                },
            ],
        })
    }

    let lastAsking = ""
    function onSnapshot(snapshot) {
        players = snapshot.players
        const asking = players.filter(p => p.purse?.registration?.status === "requesting").map(p => p.owner).sort().join()
        if (asking !== lastAsking && !root.hidden) loadRequests()
        lastAsking = asking
        if (!root.hidden) render()
    }

    return {
        id: "players", title: "Players", root, onSnapshot,
        onShow: () => { render(); loadRequests() },
        badge: snapshot => snapshot?.world.players,
    }
}
