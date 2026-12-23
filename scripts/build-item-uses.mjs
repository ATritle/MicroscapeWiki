import fs from "node:fs/promises";
import {createHash} from "node:crypto";
import {fileURLToPath} from "node:url";
import {title} from "./release-tools.mjs";

// Reads extracted literals only. Never executes the game client.
const [dataFile, clientFile, sourceFile] = process.argv.slice(2);
if (!sourceFile) throw Error("Pass extracted game JSON, client JS, and source metadata JSON.");
const read = async file => JSON.parse(await fs.readFile(file, "utf8"));
const game = await read(dataFile);
const source = await read(sourceFile);
const date = source.checkedAt?.slice(0, 10);
if (!/^\d{4}-\d{2}-\d{2}$/.test(date || "")) throw Error("Missing checked date");
const root = new URL("../", import.meta.url);
const referenceFile = new URL("docs/reference.json", root);
const pages = await read(referenceFile);
const pageMap = new Map(pages.filter(p => p.gameId).map(p => [p.category + "/" + p.gameId, p]));
const pageFor = (category, id) => pageMap.get(category + "/" + id);
const evidenceUrl = `./assets/game-data/item-uses-${date}.json`;
const uses = new Map();
const evidence = {schemaVersion:1, source:{...source,
  sha256:createHash("sha256").update(await fs.readFile(clientFile)).digest("hex")},
  definitions:{foes:{}, activities:{}, abilities:{}, pets:{}, locations:{}, skills:{}}};
const pick = (value, fields) => Object.fromEntries(fields.filter(k => value[k] !== undefined).map(k => [k, value[k]]));
const locationPages = entity => Object.entries(game.locations).filter(([, location]) => location.entities?.[entity])
  .map(([id]) => pageFor("locations", id)).filter(Boolean);
const linksFor = pages => pages.map(p => [p.title, p.id]);
function add(item, use) {
  if (!game.items[item]) throw Error("Unknown required item: " + item);
  const page = pageFor("items", item);
  if (!page) throw Error("Missing item page: " + item);
  const entries = uses.get(item) || [];
  if (entries.some(entry => entry.key === use.key)) throw Error("Duplicate item use: " + item + " " + use.key);
  entries.push(use);
  uses.set(item, entries);
}
function destination(category, id) {
  const page = pageFor(category, id);
  if (!page) throw Error("Missing destination page: " + category + "/" + id);
  return page;
}
function where(entity) {
  const places = locationPages(entity);
  return {text:places.map(p => p.title).join(" · ") || game.entities[entity]?.name || "See linked page",
    links:linksFor(places)};
}

// Foe requirements are inventory gates. The public definition does not give a
// consumption amount/rate, so do not label these "one per attack" or "per kill".
for (const [id, foe] of Object.entries(game.foes)) {
  if (!foe.requiredItem) continue;
  const target = destination("foes", id), place = where(id);
  add(foe.requiredItem, {key:"foe/" + id, kind:"combat", name:target.title, target:target.id,
    amount:"Required in inventory", where:place.text, links:place.links,
    details:"Required to fight this enemy." + (foe.minimumCombatLevel ? ` Minimum combat level: ${foe.minimumCombatLevel}.` : "")});
  evidence.definitions.foes[id] = pick(foe, ["id", "name", "requiredItem", "minimumCombatLevel"]);
}

// Include exchanges and zero-XP actions as well as normal training recipes.
// Outputs, drops, icon mappings and relatedItems are not ingredient requirements.
for (const [key, activity] of Object.entries(game.activities)) {
  if (activity.mob || activity.softDeleted) continue;
  const inputs = Object.entries(activity.inventoryChanges || {}).filter(([, n]) => Number.isFinite(n) && n < 0);
  if (!inputs.length) continue;
  const skill = key.split("/")[0], skillPage = destination("skills", skill);
  const outputs = Object.entries(activity.inventoryChanges || {}).filter(([, n]) => Number.isFinite(n) && n >= 1)
    .map(([id]) => pageFor("items", id)).filter(Boolean);
  // A single product has a useful item page; exchanges without a single product
  // link to the skill page rather than guessing from an icon or a rare pet drop.
  const target = outputs.length === 1 ? outputs[0] : skillPage;
  const station = game.entities[activity.entity]?.name || title(activity.entity);
  const place = where(activity.entity);
  const notes = [`${skillPage.title} ${activity.level || 1}`, station];
  if (activity.exp === 0 || activity.exp === undefined && !activity.otherExp) notes.push("0 base XP");
  if (activity.deprecated) notes.push("Deprecated; still listed");
  if (activity.requiresMembership) notes.push("Membership required");
  if (activity.requiresAbility) notes.push("Requires " + destination("abilities", activity.requiresAbility).title);
  const name = `${title(activity.name)} (${skillPage.title})`;
  for (const [item, n] of inputs) add(item, {key, kind:"activity", name, target:target.id,
    amount:`${new Intl.NumberFormat("en").format(-n)} per action`, where:place.text, links:place.links,
    details:notes.join(" · ")});
  evidence.definitions.activities[key] = {...pick(activity, ["id", "name", "entity", "level", "exp", "otherExp", "requiresMembership", "requiresAbility", "deprecated"]),
    inputs:Object.fromEntries(inputs.map(([id, n]) => [id, -n]))};
}

for (const [id, ability] of Object.entries(game.abilities)) {
  if (!ability.requiredItems) continue;
  const target = destination("abilities", id), spell = game.spells[id];
  for (const [item, n] of Object.entries(ability.requiredItems)) {
    if (!Number.isFinite(n) || n === 0) throw Error("Unresolved ability requirement: " + id + "/" + item);
    const details = spell ? "Base rune cost per cast. Rune-saving abilities can reduce consumption."
      : "Required while using this ability; see its page for trigger and consumption rules.";
    add(item, {key:"ability/" + id, kind:"ability", name:target.title, target:target.id,
      amount:`${Math.abs(n)} ${spell ? "per cast (base)" : "per listed trigger"}`,
      where:"See ability page", links:[], details});
  }
  evidence.definitions.abilities[id] = pick(ability, ["id", "name", "description", "requiredItems", "requiredSkills", "combatSpending"]);
}
// Guard against newly added spells whose requiredItems have not been mirrored
// into an ability definition. Do not silently omit their rune costs.
for (const [id, spell] of Object.entries(game.spells)) {
  for (const [item, amount] of Object.entries(spell.runes || {})) {
    if (Math.abs(game.abilities[id]?.requiredItems?.[item] ?? 0) !== Math.abs(amount)) {
      throw Error("Spell and ability requirements disagree: " + id + "/" + item);
    }
  }
}

for (const [id, pet] of Object.entries(game.pets)) {
  if (!pet.requiredItemToObtain) continue;
  const target = destination("pets", id);
  add(pet.requiredItemToObtain, {key:"pet/" + id, kind:"pet", name:`Obtain ${target.title}`, target:target.id,
    amount:"Required pet map", where:"See pet's eligible activities", links:[],
    details:"Have this Pet Map before attempting eligible activities for this pet. The map does not guarantee a drop."});
  evidence.definitions.pets[id] = pick(pet, ["id", "name", "requiredItemToObtain"]);
}
for (const [id, location] of Object.entries(game.locations)) {
  if (!location.requiredItem) continue;
  const target = destination("locations", id);
  add(location.requiredItem, {key:"location/" + id, kind:"access", name:target.title, target:target.id,
    amount:"Required for access", where:target.title, links:[[target.title, target.id]],
    details:"Key-item requirement for entering this location."});
  evidence.definitions.locations[id] = pick(location, ["name", "requiredItem"]);
}
for (const [id, skill] of Object.entries(game.skills)) {
  for (const tag of skill.requiredItemTags || []) {
    const target = destination("skills", id);
    for (const [item, definition] of Object.entries(game.items)) if (definition.tags?.includes(tag)) {
      add(item, {key:"skill/" + id + "/" + tag, kind:"ammunition", name:`${target.title} combat (ammunition)`, target:target.id,
        amount:`An item tagged “${tag}”`, where:"Ranged combat activities", links:[],
        details:"This item meets the skill's ammunition-tag requirement. The specific ammunition type is a choice."});
    }
    evidence.definitions.skills[id] = pick(skill, ["id", "name", "requiredItemTags"]);
  }
}

const order = ["combat", "activity", "ability", "pet", "access", "ammunition"];
let total = 0, updated = 0;
for (const page of pages.filter(p => p.category === "items")) {
  // Idempotent regeneration also removes stale rows if a requirement disappears.
  if (page.tables) page.tables = page.tables.filter(table => !table.generatedItemUses);
  if (page.sources) page.sources = page.sources.filter(([, url]) => !/^\.\/assets\/game-data\/item-uses-\d{4}-\d{2}-\d{2}\.json$/.test(url));
  const rows = uses.get(page.gameId);
  if (!rows?.length) continue;
  rows.sort((a, b) => order.indexOf(a.kind) - order.indexOf(b.kind) || a.name.localeCompare(b.name));
  const links = new Map();
  for (const use of rows) for (const [label, id] of [[use.name, use.target], ...use.links]) {
    if (links.has(label) && links.get(label) !== id) throw Error("Ambiguous item-use link: " + label);
    links.set(label, id);
  }
  page.tables ||= [];
  const description = [`Activities that require this item, checked ${date}.`];
  if (rows.some(row => row.kind === "activity" || row.kind === "ability")) description.push("Quantities are base costs before item-saving effects.");
  page.tables.unshift({title:"Required for", generatedItemUses:true,
    description:description.join(" "),
    columns:["Activity or encounter", "Item requirement", "Where", "Details"], listColumns:[2],
    rows:rows.map(use => [use.name, use.amount, use.where, use.details]), links:[...links]});
  page.sources ||= [[page.sourceTitle + " on Miraheze", page.sourceUrl]];
  page.sources.unshift([`Item and activity requirements verified ${date}`, evidenceUrl]);
  total += rows.length;
  updated++;
}
evidence.itemUses = Object.fromEntries([...uses].map(([id, rows]) => [id, rows.map(({links, ...row}) => row)]));
evidence.summary = {gameItemsAudited:Object.keys(game.items).length, distinctRequiredItems:uses.size, itemPagesUpdated:updated, uses:total,
  requiredEncounters:Object.keys(evidence.definitions.foes).length};
await fs.writeFile(new URL("docs/" + evidenceUrl.slice(2), root), JSON.stringify(evidence, null, 2) + "\n");
await fs.writeFile(referenceFile, JSON.stringify(pages, null, 2) + "\n");
console.log(JSON.stringify({...evidence.summary, evidence:fileURLToPath(new URL("docs/" + evidenceUrl.slice(2), root))}));
