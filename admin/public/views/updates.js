import { el, clear, chip, button, field, select, confirmDialog, toast, fmtDateTime } from "../ui.js"

// UPDATES - what's new in the game, for the home page (client/src/updates/): a card on it that opens into
// a big picture with a character standing in front.
//
// The pictures live in Google Drive, in the vesselsoulimages folder: one folder inside it per update
// (update_1, update_2...) with a picture named "cover" and a cut-out named "icon". The list on the left is
// those folders and everything already written; a folder with nothing written yet opens as an empty form
// with its pictures already in. Everything else about an update is written here and kept by the REST server.

// the REST server says which: server/routes/updateAdminR.js
const STATES = {
    live: ["Live", "good"],
    sealed: ["Sealed", "gold"],
    waiting: ["Waiting", "warn"],
    draft: ["Draft", ""],
}
// client/src/updates/icons.js draws these
const ICONS = ["star", "sword", "flame", "bolt", "shield", "crown", "coin", "skull", "book", "hammer", "party", "map", "castle", "gift", "moon"]
const SPOTS = [{ value: "right", label: "Bottom right" }, { value: "left", label: "Bottom left" }, { value: "middle", label: "Middle" }]
const AIRS = [{ value: "embers", label: "Embers" }, { value: "snow", label: "Snow" }, { value: "rain", label: "Rain" }, { value: "fireflies", label: "Fireflies" }]
const TAGS = ["Major update", "Event", "New raid", "New skills", "Balance changes", "Early Access"]
const MAX_HIGHLIGHTS = 6
const EMPTY = { title: "", tag: "", tagline: "", description: "", highlights: [], coverImage: "", characterImage: "", characterSpot: "right", accent: "#f0cc80", air: "embers", trailer: "", linkLabel: "", linkUrl: "", releaseAt: null, teaser: false, published: false }
// a first draft of the first update's words, offered until one is saved
const FIRST = {
    title: "Official Early Access",
    tag: "Early Access",
    tagline: "The gates are open. Come and make a name for yourself.",
    description: "Vessel is officially in Early Access. It's free, it runs in your browser, and there's nothing to download. New places, skills and monsters are on the way, so this is a good time to get ahead.",
    highlights: [
        { icon: "cosmiceater", title: "New God Tier skill: Cosmic Eater", text: "A galaxy opens and a shark made of the night sky swims out. It eats whoever's in its way, and everywhere it swims turns into space." },
        { icon: "bolt", title: "141 skills", text: "From your first tricks to God tier magic." },
        { icon: "party", title: "Raids every ten minutes", text: "Up to twelve hunters. Kill the master and everyone gets paid." },
        { icon: "skull", title: "The fog", text: "When it comes in, the dead get up and look for you." },
        { icon: "coin", title: "Kills that pay", text: "Registered hunters earn real money from certain monsters." },
    ],
}
// where players see it: the game's own dev server when this page is the local one
const HOME = /^(localhost|127\.|192\.168\.|10\.)/.test(location.hostname) ? `http://${location.hostname}:5173` : "https://www.vesselsoul.com"

const numberIn = slug => Number(slug.match(/(\d+)$/)?.[1] ?? 0)
// a Drive link's picture, for this page only - players get theirs from the REST server (server/lib/drive.js)
function pictureOf(link, width) {
    const id = /google\.com/.test(link) && (link.match(/\/d\/([\w-]{20,})/) ?? link.match(/[?&]id=([\w-]{20,})/))?.[1]
    return id ? `https://lh3.googleusercontent.com/d/${id}=w${width}-rw` : link
}
// <input type="datetime-local"> speaks the clock on the wall, the server speaks UTC
const toLocalInput = iso => {
    if (!iso) return ""
    const d = new Date(iso)
    return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16)
}

export function create(app) {
    const root = el("div", { class: "view" })
    let saved = []          // what the REST server has
    let folders = []        // what's in Drive
    let skills = []         // [{ name, dn, tier }]: a line can show one of these instead of a sign
    let folderLink = ""
    let open = null         // { slug, before (the saved one, or null), source }
    let form = null         // the open one's inputs, as { read(), ... }
    let clean = ""          // the form as it was opened, to know when it's changed

    // ── the list ─────────────────────────────────────────────────────────────
    const list = el("div", { class: "watch-list", style: "max-height:none" })
    const driveNote = el("div", { class: "hint" })
    const side = el("div", { class: "panel watch-side" },
        el("div", { class: "panel-head", style: "margin-bottom:6px" }, el("h2", { text: "Updates" }), el("span", { class: "grow" }), button("Refresh", () => refresh(), { small: true })),
        driveNote, list)
    const editor = el("div", { class: "stack", style: "gap:16px" })
    root.append(el("div", { class: "watch-shell" }, side, editor))

    function drawNote(problem) {
        clear(driveNote)
        if (problem) return driveNote.append(el("span", { class: "fail", text: `Google Drive: ${problem}` }))
        driveNote.append("To add one: make a folder in ",
            folderLink ? el("a", { href: folderLink, target: "_blank", rel: "noopener noreferrer", style: "color:var(--gold-bright)", text: "vesselsoulimages" }) : "vesselsoulimages",
            ` (update_${Math.max(0, ...folders.map(f => numberIn(f.slug)), ...saved.map(u => numberIn(u.slug))) + 1}), put in a picture named "cover" and a cut-out named "icon", and press Refresh.`)
    }

    const allSlugs = () => [...new Set([...folders.map(f => f.slug), ...saved.map(u => u.slug)])].sort((a, b) => numberIn(b) - numberIn(a) || a.localeCompare(b))

    function drawList(empty = "Nothing yet.") {
        clear(list)
        if (!allSlugs().length) return list.append(el("div", { class: "empty", text: empty }))
        for (const slug of allSlugs()) {
            const update = saved.find(u => u.slug === slug), folder = folders.find(f => f.slug === slug)
            const cover = update?.coverImage || folder?.coverImage
            const [label, kind] = update ? STATES[update.state] : ["Not written yet", ""]
            list.append(el("button", { class: `watch-card upd-row ${open?.slug === slug ? "active" : ""}`, type: "button", onclick: () => edit(slug) },
                cover ? el("img", { src: pictureOf(cover, 320), alt: "", referrerpolicy: "no-referrer" }) : null,
                el("b", { text: update?.title ?? slug }),
                el("span", {}, chip(label, kind), update ? chip(`${update.hype ?? 0} hyped`) : null),
                el("span", { class: "small muted", text: update?.releaseAt && update.state !== "live" ? `out ${fmtDateTime(update.releaseAt)}` : slug })))
        }
    }

    // what an open form was filled in from
    const sourceOf = slug => JSON.stringify([saved.find(u => u.slug === slug), folders.find(f => f.slug === slug)])

    async function refresh() {
        if (!list.firstChild) list.append(el("div", { class: "empty", text: "Asking the server. It can take a minute to wake up." }))
        // two askings: a Drive that won't answer mustn't hide what's written
        const [written, drive] = await Promise.allSettled([app.cmd("updates.list"), app.cmd("updates.folders")])
        if (written.status === "fulfilled") { saved = written.value.updates; skills = written.value.skills ?? [] }
        else toast(written.reason.message, "fail")
        if (drive.status === "fulfilled") { folders = drive.value.folders; folderLink = drive.value.link }
        drawNote(drive.status === "rejected" && written.status === "fulfilled" ? drive.reason.message : "")
        drawList(written.status === "rejected" ? "Couldn't get the list." : undefined)

        const slug = open?.slug ?? allSlugs()[0]
        if (!slug) return clear(editor)
        if (form && open.source === sourceOf(slug)) return
        if (!dirty()) {
            form = null
            return edit(slug)
        }
        // changed by hand, so it's left alone - but a new one still gets the pictures put in its folder since
        if (!open.before) form.takePictures(folders.find(f => f.slug === slug), false)
    }

    // ── one of them ──────────────────────────────────────────────────────────
    const dirty = () => form && JSON.stringify(form.read()) !== clean

    async function edit(slug) {
        if (open?.slug === slug && form) return
        if (dirty() && !await confirmDialog("You've changed this one and haven't saved it. Leave it?", "Leave it")) return
        const before = saved.find(u => u.slug === slug) ?? null
        const folder = folders.find(f => f.slug === slug)
        open = { slug, before, source: sourceOf(slug) }
        const start = before ?? { ...EMPTY, ...(slug === "update_1" ? FIRST : {}), coverImage: folder?.coverImage ?? "", characterImage: folder?.characterImage ?? "" }
        drawForm({ ...EMPTY, ...start }, folder)
        drawList()
        // its colour, from its own character
        if (!before && start.characterImage) form.pickColour(true)
    }

    function drawForm(u, folder) {
        const { slug, before } = open
        const input = (value, attrs = {}) => el("input", { type: "text", value, ...attrs })
        const f = {
            title: input(u.title, { maxlength: 80 }),
            tag: input(u.tag, { maxlength: 30, list: "updTags" }),   // suggestions, anything goes
            tagline: input(u.tagline, { maxlength: 140 }),
            description: el("textarea", { maxlength: 1200, style: "font:inherit;min-height:110px", value: u.description }),
            coverImage: input(u.coverImage),
            characterImage: input(u.characterImage),
            characterSpot: select(SPOTS, { value: u.characterSpot }),
            accent: el("input", { type: "color", value: u.accent, class: "upd-colour" }),
            air: select(AIRS, { value: u.air }),
            trailer: input(u.trailer, { placeholder: "https://youtu.be/..." }),
            linkLabel: input(u.linkLabel, { maxlength: 30, placeholder: "Read the docs" }),
            linkUrl: input(u.linkUrl, { placeholder: "/docs/ or https://..." }),
            releaseAt: el("input", { type: "datetime-local", value: toLocalInput(u.releaseAt), class: "upd-when" }),
            teaser: el("input", { type: "checkbox", checked: u.teaser }),
        }

        // ── what's new, line by line ─────────────────────────────────────────
        const lines = []
        const linesBox = el("div", { class: "stack" })
        // what can stand in front of a line. One this page doesn't know stays in the list: left out, it would be
        // saved as a star
        function fronts(now) {
            const options = [...ICONS.map(name => ({ value: name, label: name, group: "A sign" })), ...skills.map(s => ({ value: s.name, label: s.dn, group: `${s.tier} skill` }))]
            return options.some(o => o.value === now) ? options : [...options, { value: now, label: now, group: "A skill" }]
        }
        const addLine = button("Add a line", () => { newLine(); changed() }, { small: true })
        function newLine(h = { icon: "star", title: "", text: "" }) {
            const line = { icon: select(fronts(h.icon), { value: h.icon, onchange: named }), title: input(h.title, { maxlength: 60, placeholder: "141 skills" }), text: input(h.text, { maxlength: 160, placeholder: "What it means for a player" }) }
            const row = el("div", { class: "upd-line" }, line.icon, line.title, line.text, button("×", () => { lines.splice(lines.indexOf(line), 1); row.remove(); changed() }, { small: true, title: "Take it out" }))
            // a skill picked for a line names itself, unless something else is written there
            function named() {
                const titleOf = s => `New ${s.tier} skill: ${s.dn}`
                const skill = skills.find(s => s.name === line.icon.value), title = line.title.value
                if (skill && (!title || skills.some(s => titleOf(s) === title))) line.title.value = titleOf(skill)
            }
            lines.push(line)
            linesBox.append(row)
        }
        u.highlights.forEach(newLine)

        // ── how it'll look, roughly ──────────────────────────────────────────
        const look = {
            cover: el("img", { alt: "", referrerpolicy: "no-referrer" }), character: el("img", { alt: "", referrerpolicy: "no-referrer", class: "upd-char" }),
            tag: el("span"), title: el("b"), tagline: el("i"),
        }
        const preview = el("div", { class: "upd-look" }, look.cover, look.character, el("div", { class: "upd-says" }, look.tag, look.title, look.tagline))
        function drawLook() {
            const now = form.read()
            preview.dataset.spot = now.characterSpot
            preview.style.setProperty("--accent", now.accent)
            for (const [img, link, width] of [[look.cover, now.coverImage, 1200], [look.character, now.characterImage, 800]]) {
                const src = link ? pictureOf(link, width) : ""
                if (img.getAttribute("src") !== src) src ? img.setAttribute("src", src) : img.removeAttribute("src")
            }
            look.tag.textContent = now.tag
            look.title.textContent = now.title || slug
            look.tagline.textContent = now.tagline
        }

        // ── the buttons ──────────────────────────────────────────────────────
        const status = el("span", { class: "muted" })
        const saveBtn = button(before?.published ? "Save" : "Save the draft", () => save(before?.published ?? false))
        const publishBtn = before?.published
            ? button("Take it off the home page", async () => await confirmDialog("Players won't see it any more. Its words stay here as a draft.", "Take it off") && save(false))
            : button("Publish", () => save(true), { kind: "primary" })
        const seeBtn = button("See it on the home page", see)
        const removeBtn = before ? button("Delete", remove, { kind: "danger" }) : null
        const usesDrive = folder && (!folder.coverImage || f.coverImage.value === folder.coverImage) && (!folder.characterImage || f.characterImage.value === folder.characterImage)

        const mine = form = {
            read: () => ({
                title: f.title.value, tag: f.tag.value, tagline: f.tagline.value, description: f.description.value,
                highlights: lines.map(line => ({ icon: line.icon.value, title: line.title.value, text: line.text.value })),
                coverImage: f.coverImage.value, characterImage: f.characterImage.value, characterSpot: f.characterSpot.value,
                accent: f.accent.value, air: f.air.value, trailer: f.trailer.value, linkLabel: f.linkLabel.value, linkUrl: f.linkUrl.value,
                releaseAt: f.releaseAt.value ? new Date(f.releaseAt.value).toISOString() : null, teaser: f.teaser.checked,
            }),
            // quiet: nobody asked for it, so it isn't a change of theirs
            async pickColour(quiet) {
                const colour = await mainColour(pictureOf(f.characterImage.value, 320))
                if (form !== mine) return
                if (!colour) return quiet || toast("Couldn't read the character's picture", "fail")
                const untouched = !dirty()
                f.accent.value = colour
                if (quiet && untouched) clean = JSON.stringify(form.read())
                changed()
            },
            // the folder's pictures: only where there's none yet, or instead of what's there
            takePictures(from, instead) {
                for (const key of ["coverImage", "characterImage"]) if (from?.[key] && (instead || !f[key].value)) f[key].value = from[key]
                changed()
            },
        }
        function changed() {
            addLine.disabled = lines.length >= MAX_HIGHLIGHTS
            status.textContent = before && !dirty() ? `Saved ${fmtDateTime(before.updatedAt)}` : "Not saved yet"
            drawLook()
        }

        clear(editor).append(
            el("datalist", { id: "updTags" }, TAGS.map(value => el("option", { value }))),
            el("div", { class: "panel", oninput: changed, onchange: changed },
                el("div", { class: "panel-head" }, el("h2", { text: before?.title ?? slug }), before ? chip(...STATES[before.state]) : chip("Not written yet"), el("span", { class: "muted mono", text: slug }), el("span", { class: "grow" }), status, saveBtn, seeBtn, publishBtn),
                preview,
                el("div", { class: "stack", style: "margin-top:14px;gap:14px" },
                    el("div", { class: "row top" }, field("Title", f.title, { cls: "wide" }), field("Small words over it", f.tag, { hint: "Major update, Event..." })),
                    field("The hook - one line under the title", f.tagline),
                    field("Description", f.description),
                    el("div", {}, el("label", { text: "What's new - up to six lines" }), linesBox, el("div", { style: "margin-top:8px" }, addLine),
                        el("div", { class: "hint", text: "Pick a skill instead of a sign, and players see its own picture, big and first. What you write before a colon goes small over its name." })),
                    el("div", { class: "row top" },
                        field("The character stands", f.characterSpot), field("In the air", f.air),
                        field("Colour", el("div", { style: "display:flex;gap:8px" }, f.accent, button("Pick it from the character", () => form.pickColour(false), { small: true })))),
                    el("div", { class: "row top" }, field("Cover - a Drive link or any https link", f.coverImage, { cls: "wide" }), field("Character - a cut-out with nothing behind it", f.characterImage, { cls: "wide" })),
                    folder && !usesDrive ? el("div", {}, button("Use the pictures in its Drive folder", () => form.takePictures(folder, true), { small: true })) : null,
                    el("div", { class: "row top" },
                        field("Out on (your time)", f.releaseAt, { hint: "Empty: as soon as you publish it." }),
                        field("Until then", el("label", { class: "check", style: "padding:7px 0" }, f.teaser, "Show it sealed"), { cls: "wide", hint: "Players see the character as a black shape, the hook and a countdown, and nothing else. Off: they see nothing until it's out." })),
                    el("div", { class: "row top" }, field("Trailer (YouTube)", f.trailer, { cls: "wide" }), field("Second button says", f.linkLabel), field("...and goes to", f.linkUrl)),
                    removeBtn ? el("div", {}, removeBtn) : null)))
        clean = JSON.stringify(form.read())
        changed()
    }

    // ── what the buttons do ──────────────────────────────────────────────────
    async function save(published) {
        const { slug } = open
        const result = await app.run("updates.save", { slug, update: { ...form.read(), published } },
            r => ({ live: "It's on the home page", sealed: "Players see it sealed now, with the countdown", waiting: "Saved. Players will see it when its time comes", draft: "Draft saved" })[r.state])
        if (!result) return false
        form = null
        await refresh()
        return true
    }
    async function see() {
        const { slug, before } = open
        if (dirty() && before?.published) return toast("Save it first. It's live, so saving changes what players see.", "fail")
        // opened now, while it's still the click that asked - a browser blocks it later
        const tab = window.open("", "_blank")
        const ready = (before && !dirty()) || await save(false)
        const pass = ready ? await app.run("updates.preview", { slug }) : null
        if (!pass) return tab?.close()
        const url = `${HOME}/?update=${slug}&preview=${pass.token}`
        if (!tab) return toast(`Your browser blocked the new tab. Open ${url}`, "fail")
        tab.opener = null
        tab.location.href = url
    }
    async function remove() {
        const { slug, before } = open
        if (!await confirmDialog(`Delete "${before.title}"${before.hype ? ` and its ${before.hype} hypes` : ""}? Its pictures stay in Drive.`, "Delete")) return
        if (!await app.run("updates.remove", { slug }, "Deleted")) return
        form = open = null
        await refresh()
    }

    return { id: "updates", title: "Updates", root, onShow: () => refresh() }
}

// The colour a picture is about: its pixels by hue, the strong ones counting most, and the winner made
// bright enough to write with on a dark page. null when it can't be read.
async function mainColour(src) {
    const img = new Image()
    img.crossOrigin = "anonymous"
    img.referrerPolicy = "no-referrer"
    img.src = src
    try {
        await img.decode()
        const canvas = el("canvas"), size = 96
        canvas.width = canvas.height = size
        const g = canvas.getContext("2d")
        g.drawImage(img, 0, 0, size, size)
        const { data } = g.getImageData(0, 0, size, size)
        const hues = Array.from({ length: 24 }, () => ({ weight: 0, x: 0, y: 0 }))
        for (let i = 0; i < data.length; i += 4) {
            const r = data[i] / 255, gr = data[i + 1] / 255, b = data[i + 2] / 255, a = data[i + 3] / 255
            const max = Math.max(r, gr, b), min = Math.min(r, gr, b), chroma = max - min
            if (a < 0.5 || chroma < 0.15) continue
            const hue = (max === r ? (gr - b) / chroma + 6 : max === gr ? (b - r) / chroma + 2 : (r - gr) / chroma + 4) % 6 / 6
            const bin = hues[Math.floor(hue * 24) % 24], weight = chroma * max * a
            bin.weight += weight
            bin.x += Math.cos(hue * 2 * Math.PI) * weight
            bin.y += Math.sin(hue * 2 * Math.PI) * weight
        }
        const best = hues.reduce((a, b) => b.weight > a.weight ? b : a)
        if (!best.weight) return null
        const hue = (Math.atan2(best.y, best.x) / (2 * Math.PI) + 1) % 1
        // hsl(hue, 100%, 66%) as #rrggbb
        const channel = n => { const k = (n + hue * 12) % 12; return Math.round(255 * (0.66 - 0.34 * Math.max(-1, Math.min(k - 3, 9 - k, 1)))).toString(16).padStart(2, "0") }
        return `#${channel(0)}${channel(8)}${channel(4)}`
    } catch {
        return null
    }
}
