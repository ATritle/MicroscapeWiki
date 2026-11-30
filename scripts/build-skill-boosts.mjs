import fs from "node:fs/promises";

const referenceUrl = new URL("../docs/reference.json", import.meta.url);
const pages = JSON.parse(await fs.readFile(referenceUrl, "utf8"));
const release = JSON.parse(await fs.readFile(new URL("../docs/assets/game-data/release-2026-11-19.json", import.meta.url), "utf8")).definitions;
const equipment = JSON.parse(await fs.readFile(new URL("../docs/assets/game-data/equipment-2026-11-24.json", import.meta.url), "utf8")).definitions;
const items = {...release.items, ...equipment.items};
const abilities = {...release.abilities, ...equipment.abilities};
const potions = JSON.parse(await fs.readFile(new URL("../docs/loadout-reference.json", import.meta.url), "utf8")).potions;
const skills = pages.filter(page => page.category === "skills");
const nonCombat = skills.filter(page => page.group !== "Combat").map(page => page.gameId);
const melee = ["attack", "strength", "defense"];
const combat = [...melee, "ranged", "evilMagic"];
// Match the action affected, not just a required skill or an ability category.
// Mudwright grants Crafting XP while mining; Coal Keeper also supports Superheat.
const affectedSkills = {
  baker:["cooking"], saltCure:["cooking"], greenThumb:["cooking", "crafting"],
  coalKeeper:["smithing", "goodMagic"], drosswork:["smithing"], quench:["smithing"],
  flameGlutton:["firemaking"], fletchersEye:["fletching"], gemcraft:["crafting"],
  shepherd:["crafting"], mudwright:["crafting", "mining"],
  bountyHook:["fishing"], ironGut:["mining"], pulverizeIron:["mining"],
  sweetTooth:["fishing"], sourStomach:["woodcutting"], bleedingEdge:nonCombat,
  conserveAir:["evilMagic", "goodMagic"], conserveFire:["evilMagic", "goodMagic"],
  deathsBargain:["evilMagic", "goodMagic"],
  clarityOfThought:["attack", "piety"], burstOfStrength:["strength", "piety"],
  thickSkin:["defense", "piety"], rapidHeal:["defense", "piety"],
  paralyzeMonster:["defense", "piety"], protectorOfProgryn:["piety"],
  penance:["piety"], sacredMarch:["piety"]
};
const categories = {meleeCombat:melee, rangedCombat:["ranged"], magicCombat:["evilMagic"], evilMagic:["evilMagic"], generalCombat:combat};
const itemPages = pages.filter(page => page.category === "items" && items[page.gameId]);
const abilityPage = id => pages.find(page => page.category === "abilities" && page.gameId === id);
const fact = (page, label) => page.facts?.find(([key]) => key === label)?.[1];
const counts = {};

for (const skill of skills) {
  const links = new Map();
  const link = page => {links.set(page.title, page.id); return page.title;};
  const relevant = Object.values(abilities).filter(ability => ability.onItem && ability.id !== "illOmen" &&
    (affectedSkills[ability.id] || ability.relatedItemsSkills || categories[ability.category] || []).includes(skill.gameId));
  const rows = [];
  for (const page of itemPages) {
    if (potions[page.gameId]) continue;
    const bonus = page.tables?.find(table => table.title === "Equipped bonuses")?.rows
      .find(([stat, value]) => stat === skill.title && /^\+\d/.test(value));
    const attached = relevant.filter(ability => ability.onItem === page.gameId);
    if (!bonus && !attached.length) continue;
    const effects = [];
    if (bonus) effects.push(bonus[2]);
    const requirement = new Set(["Equip: " + (fact(page, "Equip requirements") || "None")]);
    const names = attached.map(ability => {
      const target = abilityPage(ability.id);
      if (!target) throw Error("Missing ability page: " + ability.id);
      const row = page.tables?.find(table => table.title === "Ability effects")?.rows.find(([name]) => name === target.title);
      effects.push(target.title + ": " + (row?.[1] || target.summary));
      const required = Object.entries(ability.requiredSkills || {}).map(([id, level]) =>
        (skills.find(page => page.gameId === id)?.title || id) + " " + level);
      if (required.length) requirement.add(target.title + ": " + required.join(", "));
      const supplies = Object.entries(ability.requiredItems || {}).filter(([,amount]) => amount < 0)
        .map(([id, amount]) => Math.abs(amount) + " " + (itemPages.find(page => page.gameId === id)?.title || id));
      if (supplies.length) requirement.add(target.title + " uses " + supplies.join(", "));
      return link(target);
    });
    rows.push([link(page), bonus ? bonus[1] : "Ability effect only", names.join(" · ") || "None", effects.join(" "), [...requirement].join(". ")]);
  }
  rows.sort((a,b) => (parseFloat(b[1]) || 0) - (parseFloat(a[1]) || 0) || a[0].localeCompare(b[0]));
  const potionRows = Object.entries(potions).filter(([,potion]) => potion.skill === skill.gameId).map(([id,potion]) => {
    const page = itemPages.find(page => page.gameId === id);
    if (!page) throw Error("Missing potion page: " + id);
    return [link(page), potion.description];
  });
  skill.tables = [
    {title:"Items that boost this skill", generatedSkillBoosts:true, showItemIcons:true,
      description:"Equipment points improve this skill’s effective stats; they are not a fixed percentage XP boost and do not grant trained levels or bypass requirements. Ability effects are separate: equip the source item and enable the ability, or permanently unlock it. Scaling effects depend on ability level; maximum-power values are labeled. Items sharing a slot are alternatives. Click an item for its slot, acquisition details and full stats.",
      columns:["Item", skill.title + " bonus", "Related ability", "What it helps with", "Requirements / supplies"],
      rows, links:[...links], listColumns:[2], empty:"No skill-specific boosting equipment or item abilities are documented in the checked game data."},
    {title:"Temporary skill boosts", generatedSkillBoosts:true, showItemIcons:true,
      description:"Potion effects are temporary and separate from direct equipment bonuses. See each item for details.",
      columns:["Item", "Effect"], rows:potionRows, links:[...links]},
    ...(skill.tables || []).filter(table => !table.generatedSkillBoosts)
  ];
  const source = ["Equipment bonuses and item abilities · November 24, 2026", "./assets/game-data/equipment-2026-11-24.json"];
  skill.sources = [source, ...(skill.sources || []).filter(([,url]) => url !== source[1])];
  counts[skill.title] = {items:rows.length, potions:potionRows.length};
}
await fs.writeFile(referenceUrl, JSON.stringify(pages, null, 2) + "\n");
console.log(JSON.stringify(counts));
