// The journal's two hands, inlined by build.mjs from fonts/*.woff2 (Apache-2.0, see docs/licenses.md). Without them (node tests, a
// browser that refuses them) the book falls back to its serif.
export const HAND="'JournalHand', 'Segoe Script', cursive";
export const TITLE="'JournalTitle', 'Segoe Script', cursive";
let ready=null;
export function loadFonts(){
  if(ready)return ready;
  const files=typeof __JOURNAL_FONTS__!=='undefined'?__JOURNAL_FONTS__:{};
  ready=Promise.all(Object.entries(files).map(([family,data])=>{
    try{const f=new FontFace(family,'url(data:font/woff2;base64,'+data+')');document.fonts.add(f);return f.load().catch(()=>null)}catch{return null}
  }));
  return ready;
}
