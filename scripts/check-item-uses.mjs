import assert from "node:assert/strict";
import fs from "node:fs/promises";
import {parseHTML} from "linkedom";
import {entryPath} from "../docs/seo.js";

const docs = new URL("../docs/", import.meta.url);
const read = async name => JSON.parse(await fs.readFile(new URL(name, docs), "utf8"));
const pages = await read("reference.json"), byId = new Map(pages.map(page => [page.id, page]));
const updated = pages.filter(page => page.tables?.some(table => table.generatedItemUses));
const citations = new Set(updated.flatMap(page => page.sources.map(([, url]) => url))
  .filter(url => /^\.\/assets\/game-data\/item-uses-.*\.json$/.test(url)));
assert.equal(citations.size, 1, "All item-use tables cite the same checked build");
const evidence = await read([...citations][0]);
const game = evidence.definitions;
assert.equal(updated.length, evidence.summary.itemPagesUpdated);
assert.equal(Object.keys(evidence.itemUses).length, evidence.summary.distinctRequiredItems);
assert(evidence.summary.gameItemsAudited >= 450, "Audit the full item catalog");
assert.match(evidence.source.url, /^https:\/\/microscape\.cc\/play\/assets\/index-.*\.js$/);
assert.match(evidence.source.sha256, /^[a-f0-9]{64}$/);
const itemPage = id => pages.find(page => page.category === "items" && page.gameId === id);
const usesOf = id => evidence.itemUses[id] || [];
const tableOf = id => itemPage(id)?.tables.find(table => table.generatedItemUses);

// Independent acceptance cases: the enemies consume/drop different items, so a
// mistaken drop-to-requirement inversion must not pass.
for (const [item, foe] of [["blueFlame", "mothman"], ["snakeEggs", "cockatrice"],
  ["cockatriceCarcass", "sandworm"], ["grain", "turkey"],
  ["dungeonKey", "gurgle"], ["dungeonKey", "king-onyx-dragon"], ["dungeonKey", "morvane"]]) {
  const target = pages.find(page => page.category === "foes" && page.gameId === foe);
  assert(usesOf(item).some(use => use.kind === "combat" && use.target === target.id), item + " required for " + foe);
  assert(tableOf(item).links.some(([label, id]) => label === target.title && id === target.id));
}
assert(!usesOf("blueFlame").some(use => use.target === "ghost"), "A drop source is not an item requirement");
assert(!usesOf("vialOfPoison").some(use => use.kind === "combat" && use.target === "sandworm"), "Related items are not mandatory bait");
assert(!usesOf("spiritRune").some(use => use.key === "ability/sacredMarch"), "An ability producing a rune does not require it");
assert(!usesOf("magicCarp").some(use => use.key === "ability/anglersLuck"), "Rare outputs are not inputs");

for (const [foe, definition] of Object.entries(game.foes)) {
  assert(usesOf(definition.requiredItem).some(use => use.key === "foe/" + foe));
}
for (const [key, activity] of Object.entries(game.activities)) {
  for (const [item, quantity] of Object.entries(activity.inputs)) {
    const row = usesOf(item).find(use => use.key === key);
    assert(row, item + " → " + key);
    assert.equal(row.amount, new Intl.NumberFormat("en").format(quantity) + " per action");
  }
}
for (const [id, ability] of Object.entries(game.abilities)) {
  for (const item of Object.keys(ability.requiredItems)) assert(usesOf(item).some(use => use.key === "ability/" + id));
}
for (const [id, pet] of Object.entries(game.pets)) assert(usesOf(pet.requiredItemToObtain).some(use => use.key === "pet/" + id));
for (const [id, location] of Object.entries(game.locations)) assert(usesOf(location.requiredItem).some(use => use.key === "location/" + id));
for (const page of updated) {
  const tables = page.tables.filter(table => table.generatedItemUses);
  assert.equal(tables.length, 1, "One usage section per item");
  const table = tables[0], links = new Map(table.links);
  assert.equal(table.rows.length, usesOf(page.gameId).length);
  for (const row of table.rows) {
    assert.equal(row.length, table.columns.length);
    assert(row.every(cell => typeof cell === "string" && cell.length > 0));
    assert(byId.has(links.get(row[0])), "Clickable activity/foe: " + page.id + " → " + row[0]);
  }
  for (const [, id] of table.links) assert(byId.has(id), "Valid item-use destination: " + id);
  // The shared renderer must emit actual page links in searchable static HTML.
  const output = new URL("../.seo-site" + entryPath(page) + "index.html", import.meta.url);
  const {document} = parseHTML(await fs.readFile(output, "utf8"));
  const section = [...document.querySelectorAll("main section")].find(section => section.querySelector("h2")?.textContent === "Required for");
  assert(section, "Rendered usage section: " + page.id);
  assert.equal(section.querySelectorAll("tbody tr").length, table.rows.length);
  for (const row of table.rows) {
    const target = byId.get(links.get(row[0]));
    assert([...section.querySelectorAll("a")].some(link => link.getAttribute("href") === entryPath(target) && link.textContent === row[0]), "Rendered target: " + row[0]);
  }
}
console.log(`Passed: ${evidence.summary.gameItemsAudited} game items audited; ${updated.length} item pages with linked requirements; all seven enemy gates, recipe quantities, spell/prayer supplies, pet maps and location keys verified.`);
