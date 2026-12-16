import assert from "node:assert/strict";
import fs from "node:fs/promises";
import {parseHTML} from "linkedom";
import {renderAchievementsBook} from "../docs/achievements-book.js";
import {tomeAchievementIcons} from "../docs/tome-icons.js";
const catalog=JSON.parse(await fs.readFile(new URL("../docs/reference.json",import.meta.url),"utf8"));
const byId=new Map(catalog.map(e=>[e.id,e]));
assert.equal(Object.keys(tomeAchievementIcons).length,196);assert(tomeAchievementIcons['achievement-milestone-first-weapon'].includes('/loggingAxe-'));
const previous={window:globalThis.window,document:globalThis.document,fetch:globalThis.fetch};
const {window,document}=parseHTML("<html><body><main></main></body></html>");
window.location=new URL("http://localhost:8071/achievements/");window.history={replaceState(_state,_title,url){window.location=new URL(url,window.location);}};
globalThis.window=window;globalThis.document=document;globalThis.fetch=()=>{throw Error("Book browsing must not request a player profile or game state");};
const e=(tag,attrs={},...children)=>{const n=document.createElement(tag);for(const [key,value] of Object.entries(attrs))n.setAttribute(key,value);n.append(...children);return n;};
const main=document.querySelector('main');
const entryLink=(id,label)=>e('a',{href:'/'+byId.get(id).category+'/'+id+'/'},label||byId.get(id).title);
const renderTable=table=>e('table',{},e('caption',{},table.title),...table.rows.map(row=>e('tr',{},...row.map(value=>e('td',{},value)))));
const render=params=>{main.replaceChildren();renderAchievementsBook({main,element:e,crumbs:()=>e('nav'),footer:()=>e('footer'),byId,entryLink,renderTable,initialParams:params});};
try {
 render('');assert.equal(document.querySelectorAll('.tome-category').length,11);assert.equal(document.querySelectorAll('[data-achievement]').length,196);assert.equal(document.querySelectorAll('.tome-category[open]').length,0);assert(!main.textContent.includes('Not published'));assert(!main.textContent.includes('Design preview'));
 for(const id of ['achievement-mastery-gurgle','achievement-milestone-first-weapon','achievement-pet-blue-lobster','achievement-ability-stoneskin']){
  document.querySelector('[data-achievement="'+id+'"]').click();const selected=byId.get(id),pane=document.querySelector('.tome-left');
  assert.equal(pane.querySelector('h2').textContent,selected.title);assert.equal(pane.querySelectorAll('dt').length,selected.facts.length);assert.equal(pane.querySelectorAll('table').length,selected.tables.length);
  for(const [heading,text] of selected.sections){assert(pane.textContent.includes(heading));assert(pane.textContent.includes(text));}
  assert.equal(document.querySelector('[data-achievement="'+id+'"]').getAttribute('aria-current'),'true');assert.equal(document.querySelectorAll('[data-achievement][aria-current]').length,1);assert(window.location.search.includes('achievement='+id));
 }
 const search=document.querySelector('[aria-label="Search the Tome"]');search.value='Stoneskin';search.dispatchEvent(new window.Event('input'));assert.equal(document.querySelectorAll('[data-achievement]').length,1);
 search.value='unfindable-achievement';search.dispatchEvent(new window.Event('input'));assert.equal(document.querySelectorAll('[data-achievement]').length,0);assert(document.querySelector('.tome-empty'));
 [...document.querySelectorAll('button')].find(n=>n.textContent==='All categories').click();assert.equal(document.querySelectorAll('[data-achievement]').length,196);assert.equal(document.querySelector('.tome-left h2').textContent,'Achievements');
 render('achievement=achievement-mastery-gurgle');assert.equal(document.querySelector('.tome-left h2').textContent,'Gurgle Mastery');assert(document.querySelector('[data-tome-category="boss-mastery"]').hasAttribute('open'));
 render('achievement=not-an-achievement');assert.equal(document.querySelector('.tome-left h2').textContent,'Achievements');
 console.log('Passed: 196 book entries, 11 categories, selectable regular achievements and feats, complete details/rewards/links, search, reset, deep links and no live-player requests.');
}finally{Object.assign(globalThis,previous);}
