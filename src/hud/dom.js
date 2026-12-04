// The HUD's DOM writers. Each one remembers what it last wrote and touches the page only when the value changes, so drawing every frame is cheap.
// game.js and the panels in this folder share the one cache (it is keyed by element id).
const $=id=>document.getElementById(id);
export const hudCache={};
export function setText(id,v){if(hudCache[id]!==v){hudCache[id]=v;$(id).textContent=v}}
export function setHTML(id,v){if(hudCache[id]!==v){hudCache[id]=v;$(id).innerHTML=v}}
export function setW(id,p){const v=Math.round(p)+'%';if(hudCache[id]!==v){hudCache[id]=v;$(id).style.width=v}}
// g, the first argument of every panel's draw(g,ctx): the writers above plus the page's body and element lookup.
export const hudG={$,setText,setHTML,setW,get body(){return document.body}};
