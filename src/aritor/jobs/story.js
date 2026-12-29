// The storyteller in a harbor tavern: asked for a story, they make it by the market's own episode steps (src/market-episodes.js) with
// Aritor's setting, and it comes out as a job of the city's own shape. Without the AI, a ready-made story picked by the words asked. Pure.
import {makeEpisode} from '../../market-episodes.js';
import {cleanJob,jobFrom,BRIEF,PLACES,fair} from './made.js';
import {hashStr} from '../../lib/rng.js';

const str=(v,n)=>typeof v==='string'?v.replace(/[\u0000-\u001f<>]/g,' ').replace(/\s+/g,' ').trim().slice(0,n):'';
const C=(name,role,want)=>({name,role,want});
const theme=(words,title,hook,place,characters,at,twist,thing)=>({words,title,tone:'mysterious',twist,hook,place,characters,quest:{name:title,goal:'See it through.'},at,thing});
export const THEMES=[
  theme(['bell','ferry','boat','lake','water','island','sail'],'The bell under the landing','Somebody hears a bell from under the far landing every dusk. The ferry hands will not tie up there.','the far quay',
    [C('Jenna Orduson','a ferry hand','to tie up in peace'),C('Old Corvan','a net mender','to be asked about it')],'quay:3','It is a net float with a brass cup caught in it.','coin'),
  theme(['thief','feathers','cat','padayipm','bird','animal','bruskav','basodor','pet','lost'],'The thief on the awnings','Spoons are going missing all along the food market, one a day, and each owner blames the next.','the food market',
    [C('Lusa Goldloom','a soup seller','her spoons back'),C('Tibbet Reedson','a sweeper','to clear their name')],'market:food','A padayipm has been building something very shiny.','purse'),
  theme(['bread','food','cook','recipe','soup','fruit','gobum'],'The recipe nobody wrote down','A cook\'s mother made one sauce that nobody can make again, and the wedding feast is soon.','the cloth market',
    [C('Marit Rowson','a cook','the sauce back'),C('Kellan Potterson','a potter','to be paid for a jar')],'market:cloth','The secret is scratched under the lid of an old jar.','crate'),
  theme(['tune','song','music','ghost','light','dark','night','spooky','strange'],'The tune from the empty stall','A tune is heard at an empty stall after closing, and the neighbors have started leaving it bread.','the Public Square',
    [C('Dorrel Saltson','a stallholder','a night\'s sleep'),C('Pia Wickson','a lamp seller','to hear the tune again')],'square','Somebody practices there, too shy to be seen.','ball'),
];
export const IDEAS=['a bell under the water','a thief on the awnings','a recipe nobody wrote down','a tune from an empty stall'];
export function outline(o){
  const title=str(o?.title,48),hook=str(o?.hook,220);
  const characters=(Array.isArray(o?.characters)?o.characters:[]).map(c=>({name:str(c?.name,30),role:str(c?.role,70),want:str(c?.want,120)})).filter(c=>c.name&&c.role&&fair(c.name+' '+c.role)).slice(0,2);
  if(!title||!hook||!fair(title+' '+hook)||characters.length<2)return null;
  return {title,hook,characters,villain:{name:'nobody'},treasures:[],quest:{name:title,goal:hook},...(o.at?{at:o.at,thing:o.thing,words:o.words}:{})};
}
const folkOf=cast=>({c1:{name:cast[0].name,role:cast[0].role,kind:'townsman',at:'square',off:[-22,-14]},c2:{name:cast[1].name,role:cast[1].role,kind:'townswoman',at:'market:fish',off:[-8,5]}});
function ready(plan,id){
  const o=plan.outline,t=THEMES.find(q=>q.title===o.title)||THEMES[hashStr(plan.idea)%THEMES.length],[a,b]=o.characters;
  return cleanJob({id,title:o.title,paper:o.hook,giver:'f:c1',tier:'Silver',rewards:{skill:'persuasion'},folk:folkOf(o.characters),steps:[
    {kind:'talk',who:'f:c1',text:'Hear '+a.name+' out at the Public Square',say:o.hook+' Ask '+b.name+' by the fish market.'},
    {kind:'check',who:'f:c2',skill:'persuasion',dc:10,text:'Get '+b.name+' to tell what they know',say:'All right. Go and look at '+t.place+', and look low down.',fail:'Why would I tell a stranger?'},
    {kind:'find',at:t.at,off:[7,5],thing:t.thing,text:'Look about '+t.place,say:t.twist},
    {kind:'talk',who:'f:c1',text:'Tell '+a.name+' what you found',say:'So that is all it was. I feel silly and much better. Here.'},
  ]});
}
export const SETTING={
  id:'aritor',themes:THEMES,tasks:{premise:'ariPremise',episode:'ariEpisode'},idea:'something odd at the harbor',outline,
  async build(plan,{tool}){
    const id='tale-'+(plan.seed%1e7).toString(36),cast=plan.outline.characters,folk=folkOf(cast);
    const job=await tool({task:'ariJob',brief:BRIEF,date:'this evening',trouble:plan.premise.conflict+' '+plan.premise.twist,
      cast:cast.map((c,i)=>'c'+(i+1)+' ('+c.name+', '+c.role+')').join('; '),places:Object.entries(PLACES).map(([k,v])=>k+' ('+v+')').join('; ')},
      a=>jobFrom({...a,title:plan.outline.title,hook:plan.outline.hook},{id,tier:'Silver',skill:'persuasion',folk}));
    return {job:job||ready(plan,id),from:job?'ai':'preset',plan};
  },
};
export const makeTale=(prompt,{ask=null,self=null}={})=>makeEpisode(prompt,{ask,setting:SETTING,market:BRIEF,crawler:self?{name:self.name,race:self.people,job:'visitor'}:null});
