// What the temples' descriptors are written with (temples.js, temple-kalon.js, temple-tomah.js, temple-fraya.js): openings, pews, people, hours. Pure.
import {kit} from '../../assets/aritor-civic-kit.js';
import {GODS7} from '../sacred.js';
export const PI=Math.PI,TAU=PI*2;
const OUT={l:[-1,0],r:[1,0],b:[0,1],f:[0,-1]},along=side=>side==='l'||side==='r'?'z':'x';
// how likely people are there: morning and midday, noon, night, late, sunset, dusk
export const DAY=[0.9,0.6,0,0.9,1,1],SOME=[0.7,0.35,0,0.8,0.6,0.5],FEW=[0.45,0.25,0,0.6,0.35,0.3],RITE=[1,0.8,0,1,0.8,0.7],WATCH=[0.6,1,1,0.5,0.4,0.4],SWEEP=[0.3,1,0,0,0.2,0.4];
// a window: side l r b f, at (x,z) on the middle of the wall, h high; a god's glass is drawn three times as high as wide
export const god=(pane,side,x,z,h,sill,o)=>({pane,x,z,axis:along(side),w:h/3,sill,head:sill+h,t:0.6,out:OUT[side],...o});
// the other six down the two sides, smaller than the house's own: names from the door in, first on the left then on the right
export const six=(own,at)=>GODS7.filter(g=>g!==own).map((g,i)=>at(g,i));
// a tall pale light in a god's color (sacred.js LIGHTS)
export const light=(g,side,x,z,h,sill,o)=>god('light-'+g,side,x,z,h,sill,o);
export const rose=(side,x,z,d,sill,o)=>({pane:'eloyan',x,z,axis:along(side),w:d,sill,head:sill+d,t:0.6,out:OUT[side],...o});
export const plain=(side,x,z,h,sill,o)=>({pane:o?.cool?'plain2':'plain',x,z,axis:along(side),w:h*2/3,sill,head:sill+h,t:0.6,out:OUT[side],...o});
export const door=(x,z,axis,w,h,o)=>({x,z,axis,w,h,t:0.6,...o});
export const S=(act,x,z,yaw,who,chance,o)=>({act,x,z,yaw,who:who==='commoner'?(x+z*3|0)%2?'townswoman':'townsman':who,chance,...o});
export const pews=(xs,z0,z1,step,w,o={})=>{const L=[];for(let z=z0;z<=z1+1e-6;z+=step)for(const x of xs)L.push({k:'pew',x,z,yaw:PI,w,...o});return L};
export const FURN=kit('thing','lectern','bookcase','rug','washstand','wardrobe');
export const TILE=[0.30,0.085,0.038];
