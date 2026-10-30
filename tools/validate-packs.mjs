// Pre-flight validator for the Rigger Black Book packs. No Foundry: checks JSON,
// required keys, _key form, dup _ids. Run: node tools/validate-packs.mjs
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
const ROOT = "packs-src";
const COLLECTION = { "pae-critters": "actors" };
let problems = 0;
const note = (m) => { console.error("  ✗ " + m); problems++; };
let packs;
try { packs = readdirSync(ROOT).filter((p) => statSync(join(ROOT, p)).isDirectory()); }
catch { console.error(`no ${ROOT}/ directory`); process.exit(1); }
// NPC alternate forms: NPCData's flat contract (sr2e module/data/actor-data.mjs); weapon tags must name a form.
const INT0 = ["body", "quickness", "strength", "charisma", "intelligence", "willpower", "ballistic", "impact"];
function checkForms(where, doc) {
  const keys = new Set();
  for (const f of doc.system?.forms ?? []) {
    for (const k of ["key", "name", "img"]) if (typeof f[k] !== "string") note(`${where}: form ${k} not a string`);
    if (!f.key || keys.has(f.key)) note(`${where}: form key "${f.key}" blank or duplicate`);
    keys.add(f.key);
    for (const k of INT0) if (!Number.isInteger(f[k]) || f[k] < 0) note(`${where}: form ${f.key}.${k} = ${f[k]}`);
    if (!Number.isInteger(f.initiativeDice) || f.initiativeDice < 1) note(`${where}: form ${f.key}.initiativeDice = ${f.initiativeDice}`);
    if (!Number.isInteger(f.reactionMod)) note(`${where}: form ${f.key}.reactionMod = ${f.reactionMod}`);
  }
  if (doc.system?.activeForm && !keys.has(doc.system.activeForm)) note(`${where}: activeForm "${doc.system.activeForm}" unknown`);
  const ids = new Set();
  for (const i of doc.items ?? []) {
    if (ids.has(i._id)) note(`${where}: duplicate embedded _id ${i._id}`); ids.add(i._id);
    if (i.system?.form && !keys.has(i.system.form)) note(`${where} → ${i.name}: tagged "${i.system.form}", no such form`);
  }
}

for (const pack of packs.sort()) {
  const dir = join(ROOT, pack);
  const files = readdirSync(dir).filter((f) => f.endsWith(".json"));
  const ids = new Map();
  const collection = COLLECTION[pack];
  if (!collection) { note(`${pack}: unknown pack`); continue; }
  console.log(`\n${pack}  (${files.length} docs, expecting !${collection}!…)`);
  for (const f of files) {
    let doc;
    try { doc = JSON.parse(readFileSync(join(dir, f), "utf8")); }
    catch (e) { note(`${f}: invalid JSON — ${e.message}`); continue; }
    for (const k of ["_id", "_key", "name", "type", "system"]) if (doc[k] === undefined) note(`${f}: missing "${k}"`);
    if (doc._id && doc._key && doc._key !== `!${collection}!${doc._id}`) note(`${f}: _key "${doc._key}" should be "!${collection}!${doc._id}"`);
    if (doc._id) { if (ids.has(doc._id)) note(`${f}: duplicate _id with ${ids.get(doc._id)}`); else ids.set(doc._id, f); }
    if (doc.type === "npc") checkForms(f, doc);
    // NPCData derives Reaction from Q, I and mod; the stored value is the printed one and must match.
    const sy = doc.system ?? {};
    if (doc.type === "npc" && sy.reaction?.value != null && Math.floor((Math.max(1, sy.quickness?.base ?? 1) + Math.max(1, sy.intelligence?.base ?? 1)) / 2) + (sy.reaction.mod ?? 0) !== sy.reaction.value)
      note(`${f}: Reaction derives to a different value than the printed ${sy.reaction.value} (set reaction.mod)`);
  }
}
if (problems) { console.error(`\n${problems} problem(s) found.`); process.exit(1); }
console.log("\nAll packs valid.");
