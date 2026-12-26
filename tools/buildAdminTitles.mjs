// The admin page's title picker: every title in the game, read from the client's own list. Run again after adding a
// title:  node tcp/tools/buildAdminTitles.mjs   (from the gl folder, the client beside tcp)
import fs from "fs"
import path from "path"
import { fileURLToPath, pathToFileURL } from "url"
const here = path.dirname(fileURLToPath(import.meta.url))
const src = path.join(here, "../../client/src/staticRecources")
const tmp = fs.mkdtempSync(path.join(here, ".titles-"))
try {
    fs.writeFileSync(path.join(tmp, "featTitles.mjs"), fs.readFileSync(path.join(src, "featTitles.js")))
    fs.writeFileSync(path.join(tmp, "titlesData.mjs"), fs.readFileSync(path.join(src, "titlesData.js"), "utf8").replaceAll("./featTitles.js", "./featTitles.mjs"))
    const { titlesData, featTitles } = await import(pathToFileURL(path.join(tmp, "titlesData.mjs")))
    const feats = new Set(featTitles.map(t => t.titleId))
    const rows = titlesData.map(t => ({ titleId: t.titleId, dn: t.dn, group: feats.has(t.titleId) ? "Feats" : t.shared ? "Stories" : "One holder (first to win it)" }))
    fs.writeFileSync(path.join(here, "../admin/public/titles.js"),
        `// made by tcp/tools/buildAdminTitles.mjs from the client's titlesData.js - don't edit by hand\nexport const TITLES = [\n${rows.map(r => "    " + JSON.stringify(r)).join(",\n")},\n]\n`)
    console.log(rows.length, "titles")
} finally { fs.rmSync(tmp, { recursive: true, force: true }) }
