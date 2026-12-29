import { randNumString } from "../tools/tools"

// SKILL TOMES IN THE WORLD (the user, 2026-11-18): the witches sell books only up to Elite (skillrank 0-1,
// the client's npcDetails.js shelves). Everything above is FOUND, and the higher the rank the harder the
// place:
//   High (rank 2)        dungeon armory chests, the hidden places' chests (wells, falls, grottos)
//   Legendary (rank 3)   the hidden chests at falls and grottos (the further out, the likelier),
//                        a grotto maze's end, a dungeon boss's hoard
//   God (rank 4)         only a grotto maze's end, and now and then a dungeon boss's hoard
// A tome is the client's skillBooks.js makeSkillBook shape - the client fills in its description when
// it's picked up (inventory.js addItemToCharState), so only the name and the rank travel from here.

export type TtomeRarity = "rare" | "epic" | "legendary" | "mythic"

// [the client's skillsData.js name, its displayName, its skillrank] - EVERY skill above Elite: with the
// shelves stopping at Elite, a skill missing here could never be had (keep in step with skillsData.js)
export const TOME_SKILLS: [string, string, number][] = [
    ["thunderstrike", "Thunderstrike", 2], ["lightpierce", "Lightpierce", 2], ["radiantjudgment", "Radiant Judgment", 2],
    ["shadowbolt", "Shadowbolt", 2], ["voidrend", "Voidrend", 2], ["pyroclasm", "Pyroclasm", 2],
    ["solarcataclysm", "Solar Cataclysm", 2], ["tsunamiwrath", "Tsunami Wrath", 2], ["abyssalcurrent", "Abyssal Current", 2],
    ["continentalrend", "Continental Rend", 2], ["seismicjudgment", "Seismic Judgment", 2], ["celestialverdict", "Celestial Verdict", 2],
    ["seraphicascension", "Seraphic Ascension", 2], ["voidcurse", "Void Curse", 2], ["abyssaldamnation", "Abyssal Damnation", 2],
    ["zoltraak", "Zoltraak", 2], ["glacialprison", "Glacial Prison", 2], ["gravityslam", "Gravity Slam", 2],
    ["soulwisps", "Soul Wisps", 2], ["bloodrite", "Blood Rite", 2], ["thornsnare", "Thorn Snare", 2], ["cyclone", "Cyclone", 2],
    // a God tier until the user demoted it to High (2026-12-22): a rare printing now, and no longer one of the three a world
    ["darkorb", "Dark Orb", 2],
    ["burstshots", "Burst Shots", 3], ["disintegration", "Disintegration", 3], ["mjolnir", "Mjolnir", 3],
    ["wellspring", "Wellspring", 3], ["purification", "Purification", 3], ["crescenthowl", "Crescent Howl", 3],
    ["shadowlegion", "Shadow Legion", 3], ["chainsofdawn", "Chains of Dawn", 3], ["stormwyrm", "Storm Wyrm", 3],
    ["mirrorveil", "Mirror Veil", 3], ["sanctum", "Sanctum of Ruin", 3], ["excalibur", "Excalibur", 3],
    // the Majestic Sword's fire (cinematic 4) woken in any weapon (client skills/mechanics/rave.js)
    ["rave", "Rave", 3],
    // the spear charged five seconds on the sky and the land, thrown like a shooting star (client
    // skills/mechanics/slingshot.js) - Legendary since 2026-12-08, off the witches' shelves
    ["slingshot", "Lancelot", 3],
    // its dark twin (2026-12-09): the eye at the point that drinks the place in, thrown like a black star (client
    // skills/mechanics/drownedlance.js)
    ["drownedlance", "Drowned Lancelot", 3],
    // Dawn of Orrun (2026-12-15 - client skills/mechanics/orrundawn.js): Orrun's Seal behind you, lances of gold
    ["orrundawn", "Dawn of Orrun", 3],
    ["astralrain", "Astral Rain", 4], ["multicast", "Multicast", 4],
    ["massivedisintegration", "Massive Disintegration", 4], ["meteor", "Meteor", 4], ["thunderclap", "Thunderclap", 4],
    ["singularity", "Purple Flower", 4], ["zerohour", "Zero Hour", 4],
    // the God tiers of 2026-12 (client skills/godkit.js) - 3 copies each a world, like every rank 4 (tomeSupply.ts)
    ["blacksun", "Black Sun", 4], ["firmament", "Seal of the Firmament", 4], ["aurora", "Aurora Requiem", 4],
    ["phoenix", "Phoenix Apotheosis", 4], ["genesis", "Genesis Tree", 4],
    // cinematic 4's red ray from the sky, as a skill (client skills/mechanics/ruinzoltraak.js)
    ["ruinzoltraak", "Zoltraak of Ruin", 4],
    // the sky-bending God tiers: they take the weather and the hour (client skills/skyBend.js)
    ["tempest", "Eye of the Tempest", 4], ["sundial", "Sundial of Ages", 4], ["moontide", "Moontide", 4],
    ["turningyear", "The Turning Year", 4], ["highnoon", "High Noon", 4],
    // the High and Legendary skills of 2026-12-05 (client skills/moves.js) - the ten Basic ones are on the
    // witches' shelves (client npcDetails.js)
    ["prismlance", "Prism Lance", 2], ["pendulum", "The Gaze of Seryth", 2], ["lodestone", "Lodestone", 2],
    ["crowmurder", "Murder of Crows", 2], ["avalanche", "Avalanche", 2], ["stonesonata", "Stone Sonata", 2],
    ["wildfire", "Wildfire Seed", 2], ["thunderdrum", "Seryth's Hound", 2], ["riptide", "Riptide", 2],
    ["grapple", "Grappling Chain", 2],
    ["checkmate", "The Fallen Eight", 3], ["cometlasso", "Comet Lasso", 3], ["glasscathedral", "Glass Cathedral", 3],
    ["thousandcranes", "Thousand Cranes", 3], ["constellation", "Constellation", 3], ["lavasurf", "Lava Surf", 3],
    ["guillotine", "Dawnroot's Hold", 3], ["puppeteer", "The Puppeteer", 3], ["whalefall", "Sharkfall", 3],
    ["skyanchor", "Kharos Falling", 3],
    // the halo of swords (client skills/mechanics/bladehalo.js) - a God tier, 3 copies a world like every rank 4
    ["bladehalo", "Halo of Blades", 4],
    // the High skills of 2026-12-06 (the ten Elite ones of that day are on the witches' shelves) - jacobsladder and
    // fireworks are Celestial Ram and Frost Sword Rain since 2026-12-07 (same ids, new skills), and gearworks, mandala,
    // trebuchet and brushstroke Phantom Sword Saint, Sevenfold Elemental Cannon, Flame Pentagram and Hellflame Prison
    ["faultline", "Fault Line", 2], ["jacobsladder", "Celestial Ram", 2], ["fireworks", "Frost Sword Rain", 2],
    ["gearworks", "Phantom Sword Saint", 2], ["mandala", "Sevenfold Elemental Cannon", 2], ["trebuchet", "Flame Pentagram", 2],
    ["brushstroke", "Hellflame Prison", 2], ["smokering", "Smoke Ring", 2], ["crystalbloom", "Crystal Bloom", 2],
    ["phalanx", "Golden Phalanx", 2],
    // ...and the five Legendary ones of that day (four of them other skills under the same ids since 2026-12-07)
    ["lasttrain", "Thunder Wyvern", 3], ["sandworm", "The Sandworm", 3], ["orrery", "Seraph's Wings", 3],
    ["archimedes", "Blood Moon Lycan", 3], ["titanstep", "Demon Avatar", 3],
    // Empty Vessel (2026-12-22 - client skills/mechanics/invisible.js): unseen by players and the low beasts
    ["invisible", "Empty Vessel", 2],
    // Lifemana (2026-12-25 - client skills/mechanics/lifemana.js): half your life for nearly all your mana
    ["lifemana", "Lifemana", 2],
    // Tether of the Still Moons (2026-12-24 - client skills/mechanics/moontether.js): a God tier chain that drags
    ["moontether", "Tether of the Still Moons", 4],
    // Cosmic Eater (2026-12-25 - client skills/mechanics/cosmiceater.js): a shark that swims the place into the universe
    ["cosmiceater", "Cosmic Eater", 4],
]
// a printing's rarity rides on the skill's rank (rare: 2, epic: 3, legendary: 4); a rank-4 one can turn up mythic
export const TOME_RANK: Record<TtomeRarity, number> = { rare: 2, epic: 3, legendary: 4, mythic: 4 }
// the client's skillBooks.js SKILLBOOK_PRICE_BY_RANK, and a mythic printing above it
const TOME_PRICE: Record<TtomeRarity, number> = { rare: 220, epic: 500, legendary: 1100, mythic: 1600 }

const pick = <T>(arr: T[]): T => arr[Math.floor(Math.random() * arr.length)]

// which skills a chest may still roll - tomeSupply.ts says (Legendary and God tier ones run out)
let available: (skillName: string) => boolean = () => true
export function setTomeAvailability(fn: (skillName: string) => boolean) { available = fn }
const STEP_DOWN: Record<TtomeRarity, TtomeRarity | null> = { mythic: "legendary", legendary: "epic", epic: "rare", rare: null }

export function tomeItem(rarity: TtomeRarity): any {
    const pool = TOME_SKILLS.filter(([name, , rank]) => rank === TOME_RANK[rarity] && available(name))
    // every copy of this rank found: the rank below (High never runs out)
    if (!pool.length) return STEP_DOWN[rarity] ? tomeItem(STEP_DOWN[rarity]!) : tomeItem("rare")
    const [skillName, displayName] = pick(pool)
    return {
        itemId: randNumString(),
        // the skill's own name, as every skill book's (it stacks with its copies)
        name: skillName,
        skillName,
        dn: `Tome of ${displayName}`,
        itemCateg: "skillbook",
        itemType: "skillbook",
        price: { coinType: "bronze", pieces: TOME_PRICE[rarity] },
        qnty: 1,
        rarity,
    }
}

/** A tome of a skill of this rank (2 High, 3 Legendary, 4 God) - a god tier one mythic now and then. */
export function tomeOfRank(rank: 2 | 3 | 4, mythicChance = 0.15) {
    const rarity: TtomeRarity = rank === 2 ? "rare" : rank === 3 ? "epic" : Math.random() < mythicChance ? "mythic" : "legendary"
    return tomeItem(rarity)
}
