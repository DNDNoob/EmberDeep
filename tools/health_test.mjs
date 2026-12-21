// node tools/health_test.mjs  -- health as hit points, as in the DnD app (src/health.js): 25 HP to start, HP_STEP more a Vitality rank,
// damage dice in range, every creature's hit inside the limits, the HUD bar, and no heart counting left in the rooms that share the
// player's health. No browser.
import {readFileSync} from 'node:fs';
import * as H from '../src/health.js';
import {MOB_DEFS} from '../src/mobs/index.js';
import {mulberry32} from '../src/lib/rng.js';
const fails=[];const ok=(c,m)=>{if(!c)fails.push(m)};
ok(H.HP_START===25&&H.maxHpFor()===25&&H.maxHpFor({vitality:3})===25+3*H.HP_STEP&&H.maxHpFor({vitality:1,bonus:1,titan:true})===25+3*H.HP_STEP,'max HP: 25, and a step a rank');
const rng=mulberry32(5);let lo=99,hi=0;for(let i=0;i<2000;i++){const n=H.roll(H.HIT,rng);lo=Math.min(lo,n);hi=Math.max(hi,n)}
ok(lo===5&&hi===10,'an ordinary hit is 5 to 10 ('+lo+' to '+hi+')');
ok(H.avgOf(H.HEAL)===9&&H.diceLabel(H.HEAL)==='2d4+4','a mending heals 2d4+4');
for(const d of MOB_DEFS){const h=d.hit||H.HIT;ok(H.avgOf(h)<H.HP_START,d.id+': one hit can\'t take a new crawler from full ('+H.diceLabel(h)+')')}
ok(H.avgOf(MOB_DEFS.find(d=>d.id==='troll').hit)>H.avgOf(H.HIT),'the troll hits harder than most');
ok(H.hpText(17.2,25)==='18 / 25 HP'&&H.hpText(-3,25)==='0 / 25 HP','the HP text');
ok(/width:40\.0%/.test(H.hpBar(10,25))&&H.hpBar(2,25).includes('#ff4d4d'),'the bar fills to the share left, red near death');
// the game's own health: hearts are gone from the player's health code
const game=readFileSync(new URL('../src/game.js',import.meta.url),'utf8');
ok(!/P\.hp(\+\+|--|[-+]=1\b)/.test(game),'nothing in game.js counts the player\'s health a heart at a time');
ok(/const maxHp=\(\)=>25\+HP_STEP/.test(game),'game.js max HP is 25 plus steps');
for(const f of ['hud/hearts.js','ship-intro.js'])ok(!/♥/.test(readFileSync(new URL('../src/'+f,import.meta.url),'utf8')),f+' shows HP, not hearts');
if(fails.length){console.log('health_test FAILED');for(const f of fails)console.log(' - '+f);process.exit(1)}
console.log('health_test ok: '+MOB_DEFS.length+' creatures\' hits checked');
