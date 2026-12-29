// Languages in Aritor: what a crawler follows (their people's tongue, Koshan, and every one learned from a book), and how a line in another
// looks to them. The tongues and the scrambling are the market's (src/market-languages.js) with Aritor's setting.
import {seen,languageName,ARITOR_SETTING,ARITOR_TOMES,ARITOR_LANGUAGES} from '../../market-languages.js';

export const TONGUES_KEY='ariLanguages';
export function createTongues({saved=null,save=()=>{},self=null}={}){
  const ids=new Set(ARITOR_LANGUAGES.map(l=>l.id));
  const learned=new Set(saved?.v===1&&Array.isArray(saved.known)?saved.known.filter(id=>ids.has(id)):[]);
  const knows=id=>id==='koshan'||id==='worldspeech'||id===self?.language||learned.has(id);
  const setting={...ARITOR_SETTING,knows};
  return {
    knows,get known(){return ARITOR_LANGUAGES.filter(l=>knows(l.id)).map(l=>l.id)},
    learn(id){if(!ids.has(id)||knows(id))return false;learned.add(id);save({v:1,known:[...learned]});return true},
    // the tomes still of use
    tomes:()=>ARITOR_TOMES.filter(t=>!knows(t.language)),
    // {line, note ('' for Koshan), understood}
    read:(text,lang)=>seen(null,{text},lang,setting),
    name:languageName,
  };
}
