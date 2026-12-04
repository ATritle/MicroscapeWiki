import fs from "node:fs/promises";

const referenceUrl = new URL("../docs/reference.json", import.meta.url);
const pages = JSON.parse(await fs.readFile(referenceUrl, "utf8"));
const release = JSON.parse(await fs.readFile(new URL("../docs/assets/game-data/release-2026-11-19.json", import.meta.url), "utf8"));
const equipment = JSON.parse(await fs.readFile(new URL("../docs/assets/game-data/equipment-2026-11-24.json", import.meta.url), "utf8"));
const definitions = {...release.definitions.abilities, ...equipment.definitions.abilities};
const sourcePath = "./assets/game-data/item-limit-breaks-2026-12-04.json";
const number = new Intl.NumberFormat("en");
const grouped = new Map();
const roundedLevel = (level, fraction) => {
  const step = level >= 20 ? 5 : 1;
  return Math.round(level * fraction / step) * step;
};
let abilityCount = 0, breakCount = 0;
for (const ability of Object.values(definitions)) {
  if (!ability.onItem || !(ability.investmentTier > 0)) continue;
  const item = pages.find(page => page.category === "items" && page.gameId === ability.onItem);
  const page = pages.find(page => page.category === "abilities" && page.gameId === ability.id);
  if (!item || !page) throw Error("Missing wiki item or ability: " + ability.id);
  const existing = page.tables?.find(table => table.title === "Limit breaks");
  const breaks = Math.min(ability.investmentTier, 2);
  const perBreak = ability.investmentTier / breaks;
  if (!Number.isSafeInteger(breaks) || !Number.isSafeInteger(perBreak)) throw Error("Unexpected investment rule: " + ability.id);
  const caps = [roundedLevel(ability.permanentUnlockLevel, .25), roundedLevel(ability.permanentUnlockLevel, .75)];
  if (!existing || existing.rows.length !== breaks) throw Error("Ability reference does not match the client: " + ability.id);
  const rows = Array.from({length:breaks}, (_,index) => {
    // Validate the existing ability pages against the public client's rules.
    if (Number(existing.rows[index][1]) !== caps[index] || Number(existing.rows[index][2].replaceAll(",", "")) !== perBreak) {
      throw Error("Ability breakpoint or copy cost needs review: " + ability.id);
    }
    return [page.title, (index + 1) + " of " + breaks, number.format(caps[index]), number.format(perBreak), number.format(perBreak * (index + 1))];
  });
  if (!grouped.has(item.id)) grouped.set(item.id, []);
  grouped.get(item.id).push({page, rows});
  abilityCount++;
  breakCount += breaks;
}

for (const [id, abilities] of grouped) {
  const item = pages.find(page => page.id === id);
  const table = {
    title:"Ability limit-break costs", generatedItemLimitBreaks:true,
    description:"Copies of " + item.title + " listed below are consumed for each ability limit break. The total is per ability and excludes any copy you keep equipped. Each ability has its own investment; paying for one does not pay for another. Limit breaks raise the ability’s level cap, rather than the item’s stats, and do not grant ability XP. You can invest before reaching the displayed cap; keep leveling afterward to learn the ability permanently.",
    columns:["Ability", "Limit break", "Level cap before break", "Copies consumed for this break", "Total copies consumed"],
    rows:abilities.flatMap(({rows}) => rows),
    links:abilities.map(({page}) => [page.title, page.id])
  };
  item.tables = (item.tables || []).filter(table => !table.generatedItemLimitBreaks);
  const effectIndex = item.tables.findIndex(table => table.title === "Ability effects");
  item.tables.splice(effectIndex >= 0 ? effectIndex + 1 : 0, 0, table);
  item.sources = [["Item limit-break costs and client rules · December 4, 2026", sourcePath], ...(item.sources || []).filter(([,url]) => url !== sourcePath)];
}

const evidence = {
  checkedAt:"2026-12-04", officialGame:release.officialGame,
  clientBuild:release.clientBuild, clientSha256:release.clientSha256,
  verification:"The public game client retrieved December 4 has the same SHA-256 as the archived client. Investment rules and item/ability definitions match that build. No signed-in connection or character actions were used.",
  rules:{
    limitBreaks:"min(investmentTier, 2); investmentTier 0 has no paid break",
    copiesPerBreak:"investmentTier / number of limit breaks",
    levelCaps:"First at one quarter, second at three quarters of permanentUnlockLevel; round to nearest 5 for unlock levels 20+, otherwise nearest integer, using JavaScript Math.round.",
    totals:"Cumulative copies spent on this ability, excluding any copy kept equipped. Separate abilities require separate investments.",
    investmentTiming:"The client allows investing copies before reaching the current level cap. Investments raise the XP cap; ability XP must still be earned."
  },
  abilities:Object.values(definitions).filter(ability => ability.onItem && ability.investmentTier > 0).map(({id,name,onItem,investmentTier,permanentUnlockLevel}) => ({id,name,onItem,investmentTier,permanentUnlockLevel}))
};
await fs.writeFile(new URL("../docs/" + sourcePath, import.meta.url), JSON.stringify(evidence, null, 2) + "\n");
await fs.writeFile(referenceUrl, JSON.stringify(pages, null, 2) + "\n");
console.log(JSON.stringify({itemPages:grouped.size, abilities:abilityCount, limitBreaks:breakCount}));
