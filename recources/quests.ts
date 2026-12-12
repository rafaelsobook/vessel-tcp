import { randNumString } from "../tools/tools";
import { WARBRINGER_ITEMS, buildEquipableItem } from "./botItems";

// ============================================================
// GUILD BOARD CONTRACTS
// ============================================================
// The guild hall has two boards (client/public/models/indors/guildboard.glb,
// placed by the client's constants/places/guildHall.js): guildboard1 carries
// the F, E and D contracts, guildboard2 - right of it - the C, B, A and S ones.
// A contract's `board` says which one its marker hangs on, `pos` where on it.

// the Guild House, where both boards hang (client constants/places/guildHall.js,
// placeId 9) - board changes are sent to whoever stands there, wherever the
// player who caused them is
export const GUILD_HOUSE_PLACE_ID = 9

// the client's characterstate.js rankOrder - a rank's number is its index
const RANK_ORDER = ["f", "e", "d", "c", "b", "a", "s"] as const
export type TRank = typeof RANK_ORDER[number]
type TBoard = "guildboard1" | "guildboard2"

// Each board's paper area, in the board's local space - x is the paper's
// surface (the marker sits just in front of it), y up, z across. guildboard1
// is 3.78 tall and 4.99 wide (Z -2.495 to 2.495), guildboard2 4.68 tall and
// 5.41 wide (Z -2.706 to 2.706) - read from the glb's POSITION accessors. These
// trim off each board's frame, pillars, arch and bottom ledge. Their paper
// (raycast in the guild hall) is at x 0.13 on guildboard1 and 0.00 on
// guildboard2, under an arch from y 3 and between pillars from z +-2.1.
const BOARDS: Record<TBoard, { yMin: number, yMax: number, zMin: number, zMax: number, x: number }> = {
    guildboard1: { yMin: 0.5, yMax: 2.6, zMin: -2.1, zMax: 2.1, x: -0.01 },
    guildboard2: { yMin: 0.8, yMax: 2.85, zMin: -1.85, zMax: 1.85, x: -0.04 },
}

// The ranks of the contracts on each board, one entry per marker - 10 on the
// first board, 8 on the second. A claimed contract is replaced by a new one of
// the same rank in the same spot - F and E at once, the higher ranks after a
// while (index.ts's restock, RESTOCK_DELAY_MS) - so this mix holds for as long
// as the server runs.
const BOARD_SLOTS: Record<TBoard, TRank[]> = {
    guildboard1: ["f", "f", "f", "f", "e", "e", "e", "e", "d", "d"],
    guildboard2: ["c", "c", "c", "b", "b", "b", "a", "a"],
}
function boardOfRank(rank: TRank): TBoard {
    return RANK_ORDER.indexOf(rank) <= RANK_ORDER.indexOf("d") ? "guildboard1" : "guildboard2"
}

// What a contract can be for. names are the enemies' own names
// (genenemy.ts) - a kill of any of them counts (the client's
// storyQuestSystem.js). image is images/modeltex/quest/<image>.webp, shown on
// the board and in the contract. Where they live, for picking requiredNum:
// enemyDetails.ts's openworld bands, the graveyards and the dungeons.
type TContractKind = { rank: TRank, names: string[], image: string, targetDn: string, qTtle: string, desc: string, requiredNum: number }
const CONTRACT_KINDS: TContractKind[] = [
    // F - water slimes, 100-150 from the village
    { rank: "f", names: ["waterslime"], image: "slime", targetDn: "Water Slime", requiredNum: 2,
        qTtle: "Hunt Water Slimes",
        desc: "These pesky water slimes are all over town and keep on coming. We need someone to get rid of them." },
    // E - fire slimes 150-450, electric slimes 450-850, orangeliths 850-950
    { rank: "e", names: ["fireslime"], image: "slime", targetDn: "Fire Slime", requiredNum: 3,
        qTtle: "Hunt Fire Slimes",
        desc: "Fire slimes have been scorching the fields past the village. Put them out before they burn the harvest." },
    { rank: "e", names: ["electricslime"], image: "slime", targetDn: "Electric Slime", requiredNum: 3,
        qTtle: "Hunt Electric Slimes",
        desc: "Electric slimes are crackling through the far plains, and no traveller wants to cross them. Clear them out." },
    { rank: "e", names: ["orangelith"], image: "monolith", targetDn: "Orangelith", requiredNum: 2,
        qTtle: "Topple the Orangeliths",
        desc: "Living stone has been seen walking the ridge beyond the plains. Orangeliths are slow but they hit like a landslide. Bring two of them down." },
    // D - dark slimes, 950-2000
    { rank: "d", names: ["darkslime"], image: "slime", targetDn: "Dark Slime", requiredNum: 3,
        qTtle: "Purge the Dark Slimes",
        desc: "Dark slimes are oozing out of the deep wilds, and the ground they cross turns sour. Purge them before the rot spreads." },
    // C - ghosts in the graveyards and dungeons; deer (any coat) 2000-2600
    { rank: "c", names: ["ghost"], image: "ghost", targetDn: "Ghost", requiredNum: 3,
        qTtle: "Lay the Restless Dead",
        desc: "The graveyards won't stay quiet. Ghosts have been seen drifting between the stones at night - put them to rest." },
    { rank: "c", names: ["forestdeer", "jasferdeer", "luminadeer", "nightmaredeer", "scorchdeer", "wisfdeer"], image: "fantasydeer", targetDn: "Wild Deer", requiredNum: 2,
        qTtle: "Cull the Wild Herd",
        desc: "The wild deer of the far forest are no ordinary game - they bite back. A trader's caravan wants the herd thinned before it passes." },
    // B - stray wolves 2600-3400; scorpions in the dungeons (the ice
    // scorpion is the giant scorpion's dungeon variant - the plain one isn't
    // spawned anywhere yet, so the contract takes either)
    { rank: "b", names: ["straywolf"], image: "straywolf", targetDn: "Stray Wolf", requiredNum: 3,
        qTtle: "Break the Wolf Pack",
        desc: "Stray wolves are hunting in packs at the edge of the world, and they've started following travellers home. Break the pack." },
    { rank: "b", names: ["giantscorpion", "icescorpion"], image: "giantscorpion", targetDn: "Giant Scorpion", requiredNum: 2,
        qTtle: "Giant Scorpions Below",
        desc: "Delvers keep coming back from the dungeons with frostbitten stings - or not coming back at all. Kill the giant scorpions down there." },
    // A - the four standing wolves, one named elite each
    { rank: "a", names: ["vargoth", "zareth", "morvane", "skallgrim"], image: "standingwolf", targetDn: "Standing Wolf", requiredNum: 1,
        qTtle: "Hunt a Standing Wolf",
        desc: "Vargoth, Zareth, Morvane, Skallgrim - the werewolves that walk on two legs. Bring down any one of them. Go prepared, or don't go at all." },
]

// WHAT A CONTRACT PAYS AND COSTS - in bronze (10 bronze = 1 silver, 100 = 1
// gold - the client's currencySystem.js). Every contract pays its rank's bronze,
// a ration, and either gear or a second ration.
//
// The rules (tcp/tools/checkContractTerms.ts checks them - run it after any change):
//  1. Everything climbs with rank, strictly: the bronze, the odds the second
//     reward is gear, the metal that gear is made of, the fee, and what you
//     keep once the fee is paid.
//  2. Gear metal follows rank. A rank draws from a band of at most three
//     neighbouring metals on botItems.ts's METAL_TIERS ladder (iron, bronze,
//     steel, silver, gold, ruby, mythril, adamantine, dragonscale, black), and
//     the band only moves up: F is plain iron and bronze, steel starts at E,
//     silver at D, gold at C, ruby at B, mythril at A, dragonscale only at S.
//  3. The fee is a share of what a contract of that rank is worth on average
//     (contractWorth: its bronze + its ration + its gear odds x that gear's
//     average sell price). The share starts at FEE_SHARE_F and rises
//     FEE_SHARE_STEP a rank: a high contract is a bigger stake, and the fee
//     isn't refunded on cancel, so it is also what keeps a fresh adventurer
//     from tying up a contract they can't finish. It never takes more than a
//     quarter of the pay.
//
// coins: what it pays (client/src/sidestories/worth.js GUILD_PAY scales the
// side stories by these - change one, change the other). gearChance: the odds
// the second reward is gear. bestGear: the full plate and helms too, not only
// the light pieces. metals: what that gear can be made of, weighted.
type TRankTerms = { coins: number, gearChance: number, bestGear: boolean, metals: Record<string, number> }
export const RANK_TERMS: Record<TRank, TRankTerms> = {
    f: { coins: 100,  gearChance: 0.3,  bestGear: false, metals: { iron: 60, bronze: 40 } },
    e: { coins: 150,  gearChance: 0.45, bestGear: false, metals: { iron: 30, bronze: 50, steel: 20 } },
    d: { coins: 220,  gearChance: 0.55, bestGear: false, metals: { bronze: 20, steel: 50, silver: 30 } },
    c: { coins: 320,  gearChance: 0.65, bestGear: true,  metals: { steel: 25, silver: 45, gold: 30 } },
    b: { coins: 450,  gearChance: 0.75, bestGear: true,  metals: { silver: 15, gold: 45, ruby: 40 } },
    a: { coins: 700,  gearChance: 0.9,  bestGear: true,  metals: { ruby: 25, mythril: 45, adamantine: 30 } },
    s: { coins: 1000, gearChance: 1,    bestGear: true,  metals: { adamantine: 50, dragonscale: 42, black: 8 } },
}
export const FEE_SHARE_F = 0.1
export const FEE_SHARE_STEP = 0.025

// CONTRACT REWARDS - food every time, plus either gear or a second food.
// Hand-mirrored from the client's own definitions (staticRecources/foodItems.js's
// jerky, npcDetails.js's shop stock) since tcp can't import from client/ -
// name is also the icon, images/items/consumable/<name>.webp. minRank keeps the
// pricier food for the harder contracts.
const REWARD_FOODS = [
    { name: "jerky", dn: "Jerky", itemType: "food", maxQnty: 3, rarity: "normal", minRank: "f",
        consumeAbilities: { plusHp: 50, plusMp: 0, plusSp: 10, plusDmg: 0, plusSpd: 0, fillHunger: 30, fillTireness: 0, cure: [] },
        price: 5, desc: "Strips of dried, salted meat - tough to chew, but it keeps for weeks on the road. A guild ration for new members." },
    { name: "commonale", dn: "Traveler's Ale", itemType: "food", maxQnty: 2, rarity: "normal", minRank: "f",
        consumeAbilities: { plusHp: 150, plusMp: 0, plusSp: 0, plusDmg: 0, plusSpd: 1, fillHunger: 20, fillTireness: 5, cure: [] },
        price: 4, desc: "Thin, bitter, and exactly what every guide on a long road swears by. Keeps your feet moving after the sun's given up." },
    { name: "etherpearl", dn: "Etherpearl", itemType: "food", maxQnty: 3, rarity: "normal", minRank: "f",
        consumeAbilities: { plusHp: 100, plusMp: 0, plusSp: 0, plusDmg: 0, plusSpd: 0, fillHunger: 15, fillTireness: 0, cure: [] },
        price: 1, desc: "A rare, luminous fruit that shimmers with a soft, otherworldly glow." },
    { name: "sylfple", dn: "Sylfple", itemType: "food", maxQnty: 2, rarity: "normal", minRank: "f",
        consumeAbilities: { plusHp: 200, plusMp: 0, plusSp: 0, plusDmg: 0, plusSpd: 0, fillHunger: 25, fillTireness: 0, cure: [] },
        price: 2, desc: "A delicate, green-skinned fruit, with soft, velvety flesh that emits a fresh, herbal fragrance." },
    { name: "lunaraqum", dn: "Lunaraqum", itemType: "food", maxQnty: 1, rarity: "normal", minRank: "f",
        consumeAbilities: { plusHp: 400, plusMp: 0, plusSp: 0, plusDmg: 0, plusSpd: 0, fillHunger: 30, fillTireness: 10, cure: ["poisoned"] },
        price: 3, desc: "A striking fruit with a deep crimson skin that glimmers like molten metal under moonlight. Its content can even cure poisons" },
    { name: "embergale", dn: "Embergale", itemType: "food", maxQnty: 1, rarity: "normal", minRank: "f",
        consumeAbilities: { plusHp: 300, plusMp: 0, plusSp: 0, plusDmg: 5, plusSpd: 0, fillHunger: 25, fillTireness: 10, cure: [] },
        price: 10, desc: "Brewed with enough fire-pepper to warm you through before a dangerous stretch of road. Zerech won't set out without one in hand." },
    { name: "duskmire", dn: "Duskmire", itemType: "food", maxQnty: 2, rarity: "rare", minRank: "c",
        consumeAbilities: { plusHp: 900, plusMp: 200, plusSp: 200, plusDmg: 10, plusSpd: 0, fillHunger: 60, fillTireness: 15, cure: [] },
        price: 13, desc: "Its rarity stems from the fact that it only grows in the heart of enchanted swamps, blooming at dusk under the watchful eye of ancient spirits." },
]

// the gear a contract can pay in - botItems.ts's own templates (real meshes and
// icons). The light pieces at every rank; the full plate and the helms only
// where RANK_TERMS says bestGear.
const LIGHT_GEAR_NAMES = ["lightarmor", "ironpaul", "gauntler", "braveknee", "ironmask", "leatherboots"]
const LIGHT_GEAR = WARBRINGER_ITEMS.filter(t => LIGHT_GEAR_NAMES.includes(t.name))
const ALL_METAL_GEAR = WARBRINGER_ITEMS.filter(t => t.metalTinted)

function pickOne<T>(arr: T[]): T {
    return arr[Math.floor(Math.random() * arr.length)]
}
function pickWeighted(weights: Record<string, number>): string {
    const keys = Object.keys(weights)
    let roll = Math.random() * keys.reduce((sum, k) => sum + weights[k], 0)
    for(const k of keys){
        roll -= weights[k]
        if(roll < 0) return k
    }
    return keys[0]
}
function rankAtLeast(rank: TRank, min: string){
    return RANK_ORDER.indexOf(rank) >= RANK_ORDER.indexOf(min as TRank)
}
function makeRewardFood(food: typeof REWARD_FOODS[number]) {
    return {
        itemId: randNumString(),
        name: food.name,
        dn: food.dn,
        itemCateg: "consumable",
        itemType: food.itemType,
        consumeAbilities: food.consumeAbilities,
        price: { coinType: "bronze", pieces: food.price },
        qnty: 1 + Math.floor(Math.random() * food.maxQnty),
        desc: food.desc,
        rarity: food.rarity,
    }
}
// (also a raid's unknown spoils - recources/raids.ts)
export function rollContractRewards(rank: TRank): any[] {
    const terms = RANK_TERMS[rank]
    const foods = rationsFor(rank)
    const firstFood = pickOne(foods)
    const rewards: any[] = [makeRewardFood(firstFood)]
    if(Math.random() < terms.gearChance){
        const pool = terms.bestGear ? ALL_METAL_GEAR : LIGHT_GEAR
        rewards.push(buildEquipableItem(pickOne(pool), pickWeighted(terms.metals)))
    } else {
        rewards.push(makeRewardFood(pickOne(foods.filter(f => f !== firstFood))))
    }
    return rewards
}
// a raid's chests (recources/raidCaches.ts) - one of a rank's rations, and one
// piece of its gear (in a metal of its band - or the one asked for, on a piece
// that can be made of it: leather boots can't be gold)
export function rollRation(rank: TRank) {
    return makeRewardFood(pickOne(rationsFor(rank)))
}
export function rollGear(rank: TRank, metal?: string) {
    const terms = RANK_TERMS[rank]
    const pool = metal || terms.bestGear ? ALL_METAL_GEAR : LIGHT_GEAR
    return buildEquipableItem(pickOne(pool), metal ?? pickWeighted(terms.metals))
}

// ── what a contract is worth, and so what it costs ──────────────────────────
// Selling is at full price, so a reward is worth its price.
function rationsFor(rank: TRank) {
    return REWARD_FOODS.filter(f => rankAtLeast(rank, f.minRank))
}
/** one ration's average worth - makeRewardFood gives 1..maxQnty of it */
function avgRationWorth(rank: TRank) {
    const foods = rationsFor(rank)
    return foods.reduce((sum, f) => sum + f.price * (1 + f.maxQnty) / 2, 0) / foods.length
}
/** the gear's average sell price, over the rank's pieces and its metal weights */
export function avgGearWorth(rank: TRank) {
    const terms = RANK_TERMS[rank]
    const pool = terms.bestGear ? ALL_METAL_GEAR : LIGHT_GEAR
    const totalWeight = Object.values(terms.metals).reduce((sum, w) => sum + w, 0)
    let worth = 0
    for(const template of pool){
        for(const [metal, weight] of Object.entries(terms.metals)){
            worth += buildEquipableItem(template, metal).price.pieces * weight / totalWeight / pool.length
        }
    }
    return worth
}
/** what a contract of this rank pays on average, in bronze */
export function contractWorth(rank: TRank) {
    const terms = RANK_TERMS[rank]
    return terms.coins + avgRationWorth(rank)
        + terms.gearChance * avgGearWorth(rank) + (1 - terms.gearChance) * avgRationWorth(rank)
}
export function feeShare(rank: TRank) {
    return FEE_SHARE_F + FEE_SHARE_STEP * RANK_ORDER.indexOf(rank)
}
/** what taking a contract of this rank costs - its share of the worth, rounded DOWN to 5 (never in the guild's favour) */
export const RANK_FEES = Object.fromEntries(RANK_ORDER.map(rank =>
    [rank, Math.max(5, Math.floor(contractWorth(rank) * feeShare(rank) / 5) * 5)]
)) as Record<TRank, number>

// ── who may take what ───────────────────────────────────────────────────────
// A contract can be taken up to CONTRACT_RANKS_ABOVE ranks above your own, and
// at any rank below. Finishing one adds its rankPoints (its rank's number + 1)
// to your rank (the client's characterstate.js evaluateRank). The client's
// guildQuest.js mirrors this to grey out the button; index.ts's emitClaimQuest
// is what holds. Someone not yet ranked (never registered) counts as F.
export const CONTRACT_RANKS_ABOVE = 1
// how many contracts one player holds at once (index.ts's emitClaimQuest). The
// client's guildQuest.js mirrors it, and charges the second three times its fee
export const MAX_CONTRACTS = 2
export function canTakeContract(playerRank: string | undefined, contractRank: TRank) {
    const mine = Math.max(0, RANK_ORDER.indexOf(playerRank as TRank))
    return RANK_ORDER.indexOf(contractRank) <= mine + CONTRACT_RANKS_ABOVE
}

// A new contract of this rank, hung at pos on its rank's board. Any of the
// rank's kinds (CONTRACT_KINDS); a rank with none yet (S) gets nothing.
export function createContract(rank: TRank, pos: { x: number, y: number, z: number }) {
    const kinds = CONTRACT_KINDS.filter(k => k.rank === rank)
    if(!kinds.length) return null
    const kind = pickOne(kinds)
    const terms = RANK_TERMS[rank]
    return {
        questId: randNumString(),
        qName: "guildContract",
        qTtle: kind.qTtle,
        desc: kind.desc,
        // name is the first of names, for anything that still reads only that
        questRequirements: { reqType: "monster", modelStyle: kind.image, name: kind.names[0], names: kind.names, targetDn: kind.targetDn,
            current: 0, requiredNum: kind.requiredNum, completed: false },
        reward: { receiveRewardType: "bronze", rewardItems: rollContractRewards(rank), rewardCoin: terms.coins },
        rankPoints: RANK_ORDER.indexOf(rank) + 1, // added to your rank when you report it
        requiredRank: { rankNumber: RANK_ORDER.indexOf(rank), rankLabel: rank },
        board: boardOfRank(rank),
        pos,
        claimed: false,
        // owner id of whoever holds it - MAX_CONTRACTS per player (index.ts's emitClaimQuest)
        claimedBy: null as string | null,
        // when it was claimed (Date.now()) - index.ts's settleContractClaims
        // leaves a claim this fresh alone: the contract may not be in the bag yet
        claimedAt: null as number | null,
        // what taking the contract costs - paid by the client once the claim succeeds
        price: { coinType: "bronze", pieces: RANK_FEES[rank] },
    }
}
export type TContract = NonNullable<ReturnType<typeof createContract>>

// Scatters quests across a jittered grid instead of pure random positions.
// Plain Math.random() on both axes had no guardrail against two quests
// landing near the same spot — that's what caused the stacking. Splitting
// the board area into count-sized cells and jittering within each one keeps
// the scattered look while guaranteeing no two markers can collide.
function scatterPositions(board: TBoard, count: number) {
    const { yMin, yMax, zMin, zMax, x } = BOARDS[board]
    const cols = Math.ceil(Math.sqrt(count))
    const rows = Math.ceil(count / cols)
    const cellHeight = (yMax - yMin) / rows
    const cellWidth = (zMax - zMin) / cols

    const cells: { row: number, col: number }[] = []
    for (let row = 0; row < rows; row++) {
        for (let col = 0; col < cols; col++) {
            cells.push({ row, col })
        }
    }
    // shuffle so quests don't always fill the grid in the same reading order
    for (let i = cells.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [cells[i], cells[j]] = [cells[j], cells[i]]
    }

    return cells.slice(0, count).map(({ row, col }) => {
        const jitterY = (Math.random() - 0.5) * cellHeight * 0.6
        const jitterZ = (Math.random() - 0.5) * cellWidth * 0.6
        return {
            x,
            y: yMin + cellHeight * (row + 0.5) + jitterY,
            z: zMin + cellWidth * (col + 0.5) + jitterZ,
        }
    })
}

function fillBoard(board: TBoard): TContract[] {
    const ranks = BOARD_SLOTS[board]
    const positions = scatterPositions(board, ranks.length)
    return ranks.map((rank, i) => createContract(rank, positions[i])).filter((q): q is TContract => !!q)
}

export default [...fillBoard("guildboard1"), ...fillBoard("guildboard2")]
