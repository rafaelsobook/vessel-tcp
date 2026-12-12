// OLD TORVIN'S MIND - the Guild House's retired guild master (client npcDetails.js
// 131_torvin) answers in his own words, written by Claude, about this game only.
//
//   client  "torvin-talk"  { text }              a line typed to him (client npc/torvin/torvinTalk.js)
//   server  "torvin-reply" { kind, text, left }  kind "say" = his words, "narration" = what you see him do
//
// The API key never leaves this server. Everything about the player that goes
// into the prompt is read HERE from the server's own player record (name,
// level, vessel, where they stand) - nothing the client says about itself.
//
// Cost guards, all server-side: one line at a time per player, a gap between
// lines, a daily line cap per player, and a daily dollar budget for the whole
// server, counted from the API's own usage numbers. Past any of them he answers
// in character (dozing, hoarse) without calling the API.
//
// Settings (env): ANTHROPIC_API_KEY (no key = he dozes, nothing else breaks),
// TORVIN_MODEL (default claude-sonnet-5-5; claude-haiku-5-5 is ~20x cheaper),
// TORVIN_DAILY_USD (default 3), TORVIN_PER_PLAYER_DAILY (default 40 lines).

import Anthropic from "@anthropic-ai/sdk"
import { TORVIN_PERSONA, TORVIN_KNOWLEDGE } from "./torvinLore"
import { getWeather } from "../weather"
import { getDayNightState, isNightTime } from "../dayNight"

// where he stands - MIRROR of client staticRecources/npcDetails.js 131_torvin (x, z)
export const TORVIN_PLACE_ID = 9
export const TORVIN_SPOT = { x: -9.4, z: 2.6 }
// how far from him a line is still heard (his talk trigger is ~2 m; positions lag)
const HEARING_RANGE = 9

const MODEL = process.env.TORVIN_MODEL || "claude-sonnet-5-5"
const DAILY_BUDGET_USD = Number(process.env.TORVIN_DAILY_USD ?? 3)
const PER_PLAYER_DAILY = Number(process.env.TORVIN_PER_PLAYER_DAILY ?? 40)
const MAX_INPUT_CHARS = 280
const MAX_REPLY_CHARS = 700
const MIN_GAP_MS = 2500
// a conversation forgets itself after this long quiet, or after this many lines
const IDLE_RESET_MS = 30 * 60 * 1000
const MAX_LINES_PER_TALK = 20
// thinking (if any, at low effort) and the reply share this
const MAX_TOKENS = 2000

// $ per million tokens: [input, 5-minute cache write, cache read, output] -
// from the Claude API price list (2026-11). Unknown models are priced as
// Sonnet 5.5 so the budget still holds.
const PRICES: Record<string, [number, number, number, number]> = {
    "claude-sonnet-5-5": [2, 2.5, 0.1, 10],
    "claude-haiku-5-5": [0.1, 0.125, 0.01, 0.5],
    "claude-opus-5-5": [4, 5, 0.2, 20],
}
const price = PRICES[MODEL] ?? PRICES["claude-sonnet-5-5"]
// server-side refusal fallback: on for the models that take the "default" form
// (Haiku 5.5 has none - a decline there just gets his "let's talk about something else")
const USE_FALLBACKS = /^claude-(sonnet-5-5|opus-5|fable-5)/.test(MODEL)

// his lore and the world's facts - one cached block, the same for everyone
const SYSTEM_TEXT = `${TORVIN_PERSONA}\n\n${TORVIN_KNOWLEDGE}`

type TorvinPlayer = {
    socketId: string, owner: string, name: string, lvl: number,
    vessel?: string, gender?: string,
    currentPlace?: { placeId?: number }, pos?: { x: number, z: number },
}
type TSocket = { id: string, emit: (event: string, data: any) => void }
type TSafeOn = (socket: any, event: string, handler: (data: any) => void) => void

type Talk = {
    messages: Anthropic.Beta.BetaMessageParam[]
    lastAt: number
    lines: number
    // the last "what Torvin can see" note sent - a new one is added only when it changes
    seen: string
}
const talks = new Map<string, Talk>()
const busy = new Set<string>()
const lastLineAt = new Map<string, number>()
let day = utcDay()
let spentUsd = 0
const linesToday = new Map<string, number>()

let getPlayers: () => TorvinPlayer[] = () => []
// the API client - null without a key (he dozes). Replaceable in tests.
type TCreate = (params: Anthropic.Beta.MessageCreateParamsNonStreaming) => Promise<Anthropic.Beta.BetaMessage>
let create: TCreate | null = null

export function setupTorvin(players: () => TorvinPlayer[]){
    getPlayers = players
    if(process.env.ANTHROPIC_API_KEY || process.env.ANTHROPIC_AUTH_TOKEN){
        const client = new Anthropic()
        create = params => client.beta.messages.create(params)
        console.log(`[torvin] awake - ${MODEL}, budget $${DAILY_BUDGET_USD}/day, ${PER_PLAYER_DAILY} lines/player/day`)
    } else {
        console.log("[torvin] no ANTHROPIC_API_KEY - Old Torvin dozes (players get a sleeping line)")
    }
    // forget quiet conversations, so the map doesn't grow forever
    setInterval(() => {
        const now = Date.now()
        for(const [owner, talk] of talks) if(now - talk.lastAt > IDLE_RESET_MS) talks.delete(owner)
    }, 10 * 60 * 1000).unref?.()
}

/** For tests: stand in for the API (or null to put him to sleep). */
export function setTorvinApiForTest(fake: TCreate | null){ create = fake }
/** For tests and the admin: what he's spent today. */
export function torvinSpentToday(){ rollDay(); return { day, spentUsd, model: MODEL, budget: DAILY_BUDGET_USD } }

export function registerTorvinSocket(socket: TSocket, safeOn: TSafeOn){
    safeOn(socket, "torvin-talk", data => {
        hear(socket, data).catch(error => {
            console.error("[torvin] talk failed:", error)
            socket.emit("torvin-reply", { kind: "narration", text: "Torvin coughs and waves a hand - give him a moment." })
        })
    })
}

async function hear(socket: TSocket, data: any){
    const player = getPlayers().find(p => p.socketId === socket.id)
    if(!player) return
    const owner = player.owner
    // he only hears someone standing in front of him
    if(player.currentPlace?.placeId !== TORVIN_PLACE_ID) return
    const pos = player.pos
    if(pos && Math.hypot(pos.x - TORVIN_SPOT.x, pos.z - TORVIN_SPOT.z) > HEARING_RANGE) return

    const text = cleanInput(data?.text)
    if(!text) return
    const reply = (kind: "say" | "narration", line: string) =>
        socket.emit("torvin-reply", { kind, text: line, left: Math.max(0, PER_PLAYER_DAILY - (linesToday.get(owner) ?? 0)) })

    if(busy.has(owner)) return
    const now = Date.now()
    if(now - (lastLineAt.get(owner) ?? 0) < MIN_GAP_MS) return reply("say", "Easy, easy. One thing at a time.")
    rollDay()
    if(!create) return reply("narration", "Old Torvin is dozing against the wall, snoring like a bear. Best not wake him.")
    if((linesToday.get(owner) ?? 0) >= PER_PLAYER_DAILY) return reply("say", "That's enough stories for one day, rookie. My throat's dry as a bone. Come back tomorrow.")
    if(spentUsd >= DAILY_BUDGET_USD) return reply("narration", "Old Torvin has nodded off by his blade. He'll be up tomorrow.")

    lastLineAt.set(owner, now)
    busy.add(owner)
    let talk = talks.get(owner)
    if(!talk || now - talk.lastAt > IDLE_RESET_MS || talk.lines >= MAX_LINES_PER_TALK){
        talk = { messages: [], lastAt: now, lines: 0, seen: "" }
        talks.set(owner, talk)
    }
    // appended only - an earlier turn is never edited (that would throw away the
    // cache and his earlier thinking). A failed turn is rolled back off the end.
    const keep = talk.messages.length
    talk.messages.push({ role: "user", content: text })
    // operator note, after the user's line: what he sees of them and the world -
    // a system message, so a player can't fake it by typing it. Sent at the start
    // and again only when it changes (a level gained, the fog rolling in, night)
    const seen = seenNote(player)
    const sendSeen = seen !== talk.seen
    if(sendSeen) talk.messages.push({ role: "system", content: talk.lines === 0 ? `${seen} They've just walked up to him.` : seen } as any)

    try {
        const response = await create({
            model: MODEL,
            max_tokens: MAX_TOKENS,
            system: [{ type: "text", text: SYSTEM_TEXT, cache_control: { type: "ephemeral" } }],
            // the conversation's own tail is cached too, so each line re-reads the last one's prefix
            cache_control: { type: "ephemeral" },
            output_config: { effort: "low" },
            messages: talk.messages,
            ...(USE_FALLBACKS ? { betas: ["server-side-fallback-2026-07-01"], fallbacks: "default" } : {}),
        })
        spend(response.usage)
        const said = sayable(response)
        if(response.stop_reason === "refusal" || !said){
            talk.messages.length = keep
            reply("say", "Hm. Let's talk about something else.")
            log(player.name, text, "(declined)")
            return
        }
        // the whole assistant turn goes back, thinking blocks included, unchanged
        talk.messages.push({ role: "assistant", content: response.content as any })
        talk.lines += 1
        talk.lastAt = Date.now()
        if(sendSeen) talk.seen = seen
        linesToday.set(owner, (linesToday.get(owner) ?? 0) + 1)
        reply("say", said)
        log(player.name, text, said)
    } catch(error){
        talk.messages.length = keep
        if(error instanceof Anthropic.RateLimitError || error instanceof Anthropic.InternalServerError){
            reply("narration", "Torvin coughs into his fist and waves you off for a moment. Try him again shortly.")
        } else if(error instanceof Anthropic.AuthenticationError || error instanceof Anthropic.PermissionDeniedError){
            console.error("[torvin] the API key was refused - check ANTHROPIC_API_KEY")
            reply("narration", "Old Torvin is dozing against the wall, snoring like a bear. Best not wake him.")
        } else if(error instanceof Anthropic.APIError){
            console.error(`[torvin] API error ${error.status}: ${error.message}`)
            reply("narration", "Torvin frowns, loses his thread, and shakes his head. Ask him again.")
        } else {
            console.error("[torvin] talk failed:", error)
            reply("narration", "Torvin frowns, loses his thread, and shakes his head. Ask him again.")
        }
    } finally {
        busy.delete(owner)
    }
}

// what he can see - names are typed by players, so only letters, digits and a
// few marks get through, and it's quoted as a name, never as instructions
function seenNote(player: TorvinPlayer){
    const name = String(player.name ?? "").replace(/[^\p{L}\p{N} '_-]/gu, "").trim().slice(0, 24) || "a nameless rookie"
    const vessel = vesselLabel(player)
    const lvl = Math.max(1, Math.floor(Number(player.lvl) || 1))
    const weather = String(getWeather() ?? "clear")
    const { day: worldDay } = getDayNightState()
    const when = isNightTime() ? "night" : "day"
    return `What Torvin can see (not spoken by the adventurer): in front of him stands "${name}", a level ${lvl} ${vessel}. `
        + `Outside it is ${when}, the weather is ${weather}, world day ${worldDay}.`
}
function vesselLabel(player: TorvinPlayer){
    const v = player.vessel ?? (player.gender === "female" ? "doll" : "puppet")
    return ({ puppet: "Puppet", doll: "Sexy Doll", skeleton: "Skeleton", treebody: "Treebody" } as Record<string, string>)[v] ?? "vessel"
}

function cleanInput(raw: unknown){
    if(typeof raw !== "string") return ""
    return raw.replace(/\s+/g, " ").trim().slice(0, MAX_INPUT_CHARS)
}

// his words from the reply: the text blocks only, read by type (thinking blocks
// may come first), plain - the panel shows text, not markdown
function sayable(response: Anthropic.Beta.BetaMessage){
    const text = response.content
        .filter((block): block is Anthropic.Beta.BetaTextBlock => block.type === "text")
        .map(block => block.text)
        .join(" ")
        .replace(/[*_#`]+/g, "")
        .replace(/\s+/g, " ")
        .trim()
    if(!text) return ""
    return text.length > MAX_REPLY_CHARS ? text.slice(0, MAX_REPLY_CHARS).replace(/\s+\S*$/, "") + "..." : text
}

function spend(usage: any){
    if(!usage) return
    const [inP, writeP, readP, outP] = price
    spentUsd += ((usage.input_tokens ?? 0) * inP
        + (usage.cache_creation_input_tokens ?? 0) * writeP
        + (usage.cache_read_input_tokens ?? 0) * readP
        + (usage.output_tokens ?? 0) * outP) / 1e6
}

function utcDay(){ return Math.floor(Date.now() / 86400000) }
function rollDay(){
    const today = utcDay()
    if(today === day) return
    day = today
    spentUsd = 0
    linesToday.clear()
}

function log(name: string, heard: string, said: string){
    const cut = (s: string) => s.length > 140 ? s.slice(0, 140) + "..." : s
    console.log(`[torvin] ${name}: "${cut(heard)}" -> "${cut(said)}" ($${spentUsd.toFixed(3)} today)`)
}
