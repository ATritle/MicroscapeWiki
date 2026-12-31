import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {newPlan,cleanPlan,estimateQueue,queueLevel,queueXpThreshold,encodePlan,decodePlan,activityXpText} from '../docs/queue-model.js';
const c=JSON.parse(await fs.readFile(new URL('../docs/queue-catalog.json',import.meta.url),'utf8'));
const step=(activityId,value=10,goal='actions',extra={})=>({activityId,goal,value,...extra});
let p=newPlan(c);
p.steps=['mining/mine-copper','mining/mine-tin','smithing/smelt-bronze','smithing/forge-bronze-dagger'].map(id=>step(id));
const baseline=structuredClone(p),chain=estimateQueue(p,c);
assert.equal(chain.totalXp,540);assert.equal(chain.seconds,860);assert.deepEqual(chain.starting,{});
assert.equal(chain.stock.bronzeDagger,10);assert.equal(chain.stock.bronzeBar,0);assert.equal(chain.consumed.copperOre,10);
assert.equal(chain.xp.mining,300);assert.equal(chain.xp.smithing,240);assert.deepEqual(p,baseline,'Estimation must not mutate saved plans');
// Superheat awards two skills. Keep both XP pools and their projected levels
// separate while preserving the total and carrying both pools into later steps.
for(const [metal,goodMagicXp,smithingXp,goodMagicLevel,smithingLevel]of [
  ['steel',51840,11520,39,21],['mithril',57600,20160,39,23],['adamantite',138240,55296,41,27]
]){
  const plan=newPlan(c);plan.xp.goodMagic=queueXpThreshold(38);plan.xp.smithing=queueXpThreshold(20);
  plan.steps=[step('goodMagic/superheat-'+metal,576)];
  const saved=structuredClone(plan),result=estimateQueue(plan,c),row=result.rows[0];
  assert.deepEqual(row.skillGains,[
    {skill:'goodMagic',xp:goodMagicXp,startXp:304080,endXp:304080+goodMagicXp,startLevel:38,endLevel:goodMagicLevel},
    {skill:'smithing',xp:smithingXp,startXp:44700,endXp:44700+smithingXp,startLevel:20,endLevel:smithingLevel}
  ],metal+' must name each XP pool and project its own level');
  assert.equal(row.xp,goodMagicXp+smithingXp);assert.equal(result.totalXp,row.xp);
  assert.deepEqual(result.skillGains,[row.skillGains[1],row.skillGains[0]]);assert.deepEqual(plan,saved);
}
p=newPlan(c);p.xp.goodMagic=queueXpThreshold(38);p.xp.smithing=queueXpThreshold(20);
p.steps=[step('goodMagic/superheat-steel',576),step('smithing/smelt-steel',22,'level')];
const sequential=estimateQueue(p,c),smithingStep=sequential.rows[1];
assert.equal(smithingStep.startLevel,21);assert.equal(smithingStep.endLevel,22);
assert.equal(smithingStep.actions,Math.ceil((queueXpThreshold(22)-44700-11520)/20));
assert.equal(sequential.skillGains.find(g=>g.skill==='smithing').xp,11520+smithingStep.xp);
p.steps=[step('goodMagic/superheat-steel',38,'level')];
assert.deepEqual(estimateQueue(p,c).rows[0].skillGains,[],'An already-met goal must not invent skill gains');
p=newPlan(c);p.steps=[step('smithing/smelt-bronze')];p.inventory={copperOre:5};
let r=estimateQueue(p,c);assert.equal(r.starting.copperOre,5);assert.equal(r.starting.tinOre,10);assert.equal(r.stock.bronzeBar,10);
p=newPlan(c);p.steps=[step('mining/mine-copper',2,'level'),step('mining/mine-tin',2,'level')];
r=estimateQueue(p,c);assert.equal(r.rows[0].actions,56);assert.equal(r.rows[0].xp,840);assert.equal(r.rows[0].endLevel,2);assert.equal(r.rows[1].actions,0);assert.equal(r.seconds,56*26);
assert.equal(queueXpThreshold(2),830);assert.equal(queueXpThreshold(99),130344310);assert.equal(queueLevel(830),2);
p=newPlan(c);p.steps=[step('mining/mine-copper',99,'level')];r=estimateQueue(p,c);assert(r.rows[0].actions>1_000_000);assert.equal(r.rows[0].endLevel,99);assert(Number.isFinite(r.seconds)&&!r.partial,'Long level goals must remain finite without per-action simulation');
p=newPlan(c);p.steps=[step('smithing/smelt-bronze',10,'items-gte',{itemId:'bronzeBar'})];r=estimateQueue(p,c);assert.equal(r.rows[0].actions,10);
p.inventory={bronzeBar:10};r=estimateQueue(p,c);assert.equal(r.rows[0].actions,0);assert.equal(r.seconds,0);
p.inventory={tinOre:10};p.steps=[step('smithing/smelt-bronze',0,'items-lte',{itemId:'tinOre'})];r=estimateQueue(p,c);assert.equal(r.rows[0].actions,10);assert.equal(r.stock.tinOre,0);
p.steps=[step('smithing/smelt-bronze',11,'items-gte',{itemId:'tinOre'})];r=estimateQueue(p,c);assert(r.partial);assert.match(r.rows[0].unavailable,/cannot reach/);
p=newPlan(c);p.steps=[step('attack/fight-mouse')];r=estimateQueue(p,c);assert.equal(r.totalXp,80);assert(Math.abs(r.seconds-326.6666666667)<1e-6);
p.steps=[step('attack/fight-mouse',1,'level')];r=estimateQueue(p,c);assert.equal(r.seconds,0);assert.equal(r.totalXp,0);assert(!r.partial);
p.steps=[step('ranged/fight-mouse')];r=estimateQueue(p,c);assert(r.partial);assert.match(r.rows[0].unavailable,/bow and arrows/);
p=newPlan(c);p.steps=[step('mining/mine-copper',1),step('mining/mine-tin',0,'indefinite'),step('smithing/smelt-bronze')];
r=estimateQueue(p,c);assert(r.partial);assert.equal(r.totalXp,15);assert.equal(r.rows[2].actions,0);assert.match(r.rows[2].unavailable,/Follows/);
p=newPlan(c);p.name='My 💚 crafting plan';p.steps=[step('mining/mine-copper')];p.inventory={copperOre:3};
assert.deepEqual(decodePlan(encodePlan(cleanPlan(p,c)),c),cleanPlan(p,c));
assert.throws(()=>decodePlan('broken!!!',c),/invalid/);
assert.throws(()=>encodePlan({text:'a'.repeat(24000)}),/too long/);
assert.throws(()=>cleanPlan({...p,steps:Array(21).fill(p.steps[0])},c),/20 steps/);
assert.throws(()=>cleanPlan({...p,steps:[step('not-an-activity')]},c),/unavailable/);
assert.throws(()=>cleanPlan({...p,steps:[step('mining/mine-copper',-1)]},c),/invalid target/);
assert.throws(()=>cleanPlan({...p,steps:[step('mining/mine-copper',Infinity)]},c),/invalid target/);
assert.throws(()=>cleanPlan({...p,steps:[step('mining/mine-copper',100,'level')]},c),/invalid target/);
assert.throws(()=>cleanPlan({...p,steps:[step('mining/mine-copper',10,'items-gte',{itemId:'__proto__'})]},c),/Choose an item/);
const bad=JSON.parse(JSON.stringify({...p,inventory:{'not-an-item':30},equipment:{'bad-slot':'bronzeDagger'}}));
assert.deepEqual(cleanPlan(bad,c).inventory,{});assert.deepEqual(cleanPlan(bad,c).equipment,{});
assert.equal(c.activities.length,c.coverage.total);assert.equal(new Set(c.activities.map(a=>a.id)).size,c.activities.length);
for(const [skill,count]of Object.entries(c.coverage.expectedBySkill))assert.equal(c.activities.filter(a=>a.skill===skill).length,count,'Complete source coverage for '+skill);
for(const a of c.activities){if(!a.mob){for(const output of a.outputs)assert(output.amount>=1&&c.items[output.id]&&c.items[output.id].slot!=='pet');for(const output of a.randomOutputs||[])assert(output.chance>0&&output.chance<1&&!a.outputs.some(i=>i.id===output.id));}}
for(const a of c.activities.filter(a=>!a.mob)){const plan=newPlan(c);plan.steps=[step(a.id,1,'actions',a.alchemy?{alchemyItemId:'bronzeDagger'}:{})];const estimated=estimateQueue(plan,c);assert(!estimated.partial&&Number.isFinite(estimated.totalXp)&&Number.isFinite(estimated.seconds),'Every noncombat action must have a finite base action estimate: '+a.id);}
const activityCatalog=JSON.parse(await fs.readFile(new URL('../docs/activity-catalog.json',import.meta.url),'utf8'));
assert.deepEqual(c.activities.filter(a=>a.skill==='goodMagic').map(a=>a.id).sort(),[...activityCatalog.activities.filter(a=>a.skill==='goodMagic').map(a=>a.id),'goodMagic/dark-ritual'].sort(),'Every Good Magic activity, including both alchemy tiers, one-cast enchanting and the ritual, must be listed');
p=newPlan(c);p.steps=[step('goodMagic/cast-low-level-alchemy',100,'actions',{alchemyItemId:'bronzeDagger'})];
const alchemyBaseline=structuredClone(c);r=estimateQueue(p,c);
assert.equal(r.totalXp,1200);assert.equal(r.seconds,3000);assert.equal(r.starting.bronzeDagger,100);assert.equal(r.consumed.fireRune,200);assert.equal(r.consumed.natureRune,100);assert.equal(r.stock.coins,300);
assert.deepEqual(decodePlan(encodePlan(cleanPlan(p,c)),c),cleanPlan(p,c),'Selected alchemy items must survive saves and shares');
p.steps=[step('goodMagic/cast-high-level-alchemy',10,'actions',{alchemyItemId:'bronzeDagger'})];r=estimateQueue(p,c);assert.equal(r.totalXp,1800);assert.equal(r.seconds,340);assert.equal(r.stock.coins,40);assert.equal(r.consumed.fireRune,40);assert(r.rows[0].notes.some(n=>/hypothetical/.test(n)));
p.steps=[step('goodMagic/cast-low-level-alchemy',3,'items-gte',{alchemyItemId:'bronzeDagger',itemId:'coins'})];r=estimateQueue(p,c);assert.equal(r.rows[0].actions,1);assert.equal(r.stock.coins,3);
p.inventory={bronzeDagger:10};p.steps=[step('goodMagic/cast-low-level-alchemy',0,'items-lte',{alchemyItemId:'bronzeDagger',itemId:'bronzeDagger'})];r=estimateQueue(p,c);assert.equal(r.rows[0].actions,10);assert(!r.starting.bronzeDagger);
p=newPlan(c);p.steps=[step('smithing/forge-bronze-dagger',10),step('goodMagic/cast-low-level-alchemy',10,'actions',{alchemyItemId:'bronzeDagger'})];r=estimateQueue(p,c);assert.equal(r.stock.bronzeDagger,0);assert(!r.starting.bronzeDagger);
p=newPlan(c);p.steps=[step('goodMagic/cast-low-level-alchemy',1,'actions',{alchemyItemId:'fireRune'})];r=estimateQueue(p,c);assert.equal(r.consumed.fireRune,3);assert.deepEqual(c,alchemyBaseline,'Alchemy must not mutate catalog recipes when the selected item is also a required rune');
for(const alchemyItemId of [undefined,'coins','petAmber','not-an-item','__proto__'])assert.throws(()=>cleanPlan({...p,steps:[step('goodMagic/cast-low-level-alchemy',1,'actions',{alchemyItemId})]},c),/Choose a valid item/);
p=newPlan(c);p.steps=[step('goodMagic/dark-ritual',10)];r=estimateQueue(p,c);assert.equal(r.totalXp,10000);assert.equal(r.xp.evilMagic,10000);assert.equal(r.xp.goodMagic,0);assert.equal(r.seconds,200);assert.equal(r.consumed.deathRune,10);assert(!r.stock.bloodShard);assert(r.rows[0].notes.some(n=>/Death.*Bargain/.test(n)));
assert.deepEqual(r.rows[0].skillGains.map(g=>g.skill),['evilMagic'],'Cross-skill-only XP must not appear under the activity picker skill');
assert.throws(()=>cleanPlan({...p,steps:[step('goodMagic/dark-ritual',2,'level')]},c),/does not award/);
p.steps=[step('goodMagic/enchant-dragonstone-amulet',1)];r=estimateQueue(p,c);assert.equal(r.totalXp,293652);assert.equal(r.consumed.dragonstoneAmulet,1);assert.equal(r.stock.amuletOfProgress,1);assert(r.rows[0].notes.some(n=>/Single action/.test(n)));
for(const [id,xp]of [['crafting/craft-dragonstone-amulet',1006113],['crafting/craft-emberstone',450000],['crafting/craft-heartwood-haft',900000],['firemaking/kindle-everflame-core',900000],['smithing/forge-brimstone-axe-head',900000]]){
  p=newPlan(c);p.steps=[step(id,1)];r=estimateQueue(p,c);assert.equal(r.totalXp,xp);assert(r.rows[0].notes.some(n=>/Single action/.test(n)));
}
p=newPlan(c);p.steps=[step('herblaw/fill-vials',2),step('herblaw/mix-attack-potion',1)];
// Use the actual first potion recipe ID rather than assume a display-name slug.
const potion=c.activities.find(a=>a.skill==='herblaw'&&a.outputs.some(i=>i.id==='attackPotion'));assert(potion);p.steps[1]=step(potion.id,1);r=estimateQueue(p,c);assert.equal(r.consumed.vial,20);assert.equal(r.starting.vialOfWater,undefined);assert.equal(r.stock.vialOfWater,19);assert.equal(r.stock.attackPotion,1);assert.equal(r.rows[0].xp,0);
p=newPlan(c);p.steps=[step('cooking/gather-water-10',2)];r=estimateQueue(p,c);assert.equal(r.totalXp,0);assert.equal(r.stock.waterBucket,20);assert.equal(r.consumed.bucket,20);assert.equal(r.seconds,28);assert.equal(activityXpText(r.rows[0].activity,c),'0 XP');
assert.throws(()=>cleanPlan({...p,steps:[step('cooking/gather-water',2,'level')]},c),/does not award/);
p.steps=[step('crafting/tan-leather',10)];r=estimateQueue(p,c);assert.equal(r.stock.leather,10);assert.equal(r.consumed.coins,30);assert.equal(r.consumed.cowHide,10);assert.equal(r.totalXp,0);
p.steps=[step('piety/jesters-chest-small',10)];r=estimateQueue(p,c);assert.equal(r.consumed.luckyToken,100);assert(!r.stock.foolsHat);assert(r.rows[0].notes.some(n=>/Random rewards/.test(n)));assert.throws(()=>cleanPlan({...p,steps:[step('piety/jesters-chest-small',1,'items-gte',{itemId:'foolsHat'})]},c),/Choose an item/);
p.steps=[step('piety/chest-al-di',2)];r=estimateQueue(p,c);assert.equal(r.stock.coins,100);assert.equal(r.stock.ironOre,16);assert(!r.stock.leatherBoots);assert.equal(r.consumed.sigilAl,2);
p.steps=[step('fishing/sail-to-progryn',1),step('fishing/sail-to-tutabay-atoll',1)];r=estimateQueue(p,c);assert.equal(r.totalXp,0);assert.equal(r.seconds,36);assert.equal(r.consumed.ticketToProgryn,1);assert(r.rows[0].notes.some(n=>/Travel to Fencewell Bridge/.test(n)));assert.deepEqual(decodePlan(encodePlan(cleanPlan(p,c)),c),cleanPlan(p,c));
assert.throws(()=>cleanPlan({...p,steps:[step('fishing/sail-to-progryn',10)]},c),/Travel steps/);assert.throws(()=>cleanPlan({...p,steps:[step('fishing/sail-to-progryn',0,'indefinite')]},c),/Travel steps/);
p.steps=[step('piety/exchange-audience-favor-for-pet-map-otter',1)];r=estimateQueue(p,c);assert.equal(r.consumed.audienceFavor,15);assert.equal(r.stock.petMapOtter,1);assert.equal(r.totalXp,0);assert(r.rows[0].notes.some(n=>/membership/.test(n)));
console.log('Passed: per-skill Superheat XP and projected levels, sequential cross-skill gains, full per-skill coverage, five advanced XP recipes, zero-XP material chains, random reward exclusions, explicit travel steps, membership exchanges and share validation.');
const source=await fs.readFile(new URL('../docs/queue-planner.js',import.meta.url),'utf8');
assert(!/input:game|new WebSocket|socket\.emit|\/server\/ws|dispatchEvent/.test(source),'The planner must not control the game');
console.log('Passed: material chains and inventory shortfalls, sequential level goals, item targets, zero-work goals, combat estimates, unmodeled/indefinite steps, immutable inputs, Unicode sharing, invalid imports, 20-step limit and no game-control code.');
