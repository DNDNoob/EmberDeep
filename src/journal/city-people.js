// The people of Aritor for the journal's People tab, in the same shape as the market's (data.js). Read from the city's save
// ('aritor') and the small copy of its book kept there; every id is prefixed, so it can't collide with a market one. Only those met.
import {gossipWeb,cleanGossip} from '../gossip.js';
import {reputationView,firstFeeling} from '../reputation.js';
import {moodOf} from '../bazaar-rules.js';
import {savedBook} from '../aritor/people/book.js';
import {cleanFaces,faceLook} from './faces-data.js';

const ID='aritor:';

// faces: the save 'aritorFaces' (faces-data.js); someone with none there has no portrait yet
export function cityPeople(saved,name,faces){
  if(saved?.v!==1)return null;
  const book=savedBook(saved.book),web=gossipWeb(book,cleanGossip(saved.gossip,book),{crawler:()=>name||'the Delver'});
  const map=web.web();if(!map.nodes.length)return null;
  // nobody here keeps a feeling apart from what the town thinks of the player
  const feel=firstFeeling(reputationView(saved.rep,book,{name}).standing.score),mood=moodOf(feel);
  const seen=cleanFaces(faces);
  const people=map.nodes.map(({id})=>{
    const p=web.profile(id),face=seen.get(id);
    return {...(face&&{look:faceLook(face)}),id:ID+id,name:p.name,role:p.role,met:p.met,learned:[...p.details,...p.notes],secret:'',feel,mood,
      traits:p.traits.map(t=>({name:t.name,score:t.score})),ties:p.ties.map(t=>({line:t.line,note:t.note})),more:p.more>0,
      rumors:Object.entries(web.G.heard).filter(([,who])=>who===id).map(([n])=>web.G.news[n]?.t).filter(Boolean).reverse()};
  });
  return {people,web:{nodes:map.nodes.map(n=>({id:ID+n.id,name:n.name})),
    edges:map.edges.map(e=>({...e,a:ID+e.a,b:ID+e.b}))}};
}
