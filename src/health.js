// Health as hit points, as in the DnD app: a crawler starts with 25 HP, a creature's hit takes a roll of its damage dice, healing gives
// back a roll or a set amount, and 0 HP is down. One "rank" of health (the Vitality upgrade, a run bonus, the Titan's Draught) is
// HP_STEP more max HP. Every room and the maze use these, so a wound means the same thing everywhere. Pure: no DOM, no Three.js.
export const HP_START=25;           // the DnD app's NEW_CRAWLER_HP
export const HP_STEP=8;             // max HP from one Vitality rank, a run bonus or the Titan's Draught
export const LOW_HP=0.1;            // below 10% of max is near death, as the DnD app counts it
// damage dice: [count, sides, bonus]. HIT is a creature's ordinary hit when it names none (5 to 10, about a third of a new crawler)
export const HIT=[1,6,4];
export const HEAL=[2,4,4];          // a mending: 6 to 12
export const roll=([n,s,b=0],rng=Math.random)=>{let t=b;for(let i=0;i<n;i++)t+=1+Math.floor(rng()*s);return t};
export const diceLabel=([n,s,b=0])=>n+'d'+s+(b?'+'+b:'');
export const avgOf=([n,s,b=0])=>n*(s+1)/2+b;
export function maxHpFor({vitality=0,bonus=0,titan=false}={}){return HP_START+HP_STEP*((vitality|0)+(bonus|0)+(titan?1:0))}
// "18 / 25 HP"
export const hpText=(hp,max)=>Math.max(0,Math.ceil(hp))+' / '+max+' HP';
// a little HP bar as HTML: its fill shows the share left, red when near death
export function hpBar(hp,max,{width=110,label=true}={}){
  const f=Math.max(0,Math.min(1,hp/Math.max(1,max))),col=f<=LOW_HP?'#ff4d4d':f<0.4?'#ffb04d':'#7be07b';
  return '<span class="hp-bar" style="display:inline-block;vertical-align:middle;width:'+width+'px;height:9px;border-radius:5px;background:rgba(0,0,0,.45);overflow:hidden">'+
    '<span style="display:block;height:100%;width:'+(f*100).toFixed(1)+'%;background:'+col+'"></span></span>'+(label?' <b>'+hpText(hp,max)+'</b>':'');
}
