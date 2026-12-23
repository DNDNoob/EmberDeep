// CREDITS.md is the one source for the lobby's Credits screen: build.mjs parses it into __CREDITS__.
// `## ` headings start a section and `- ` bullets (with indented continuation lines) are its items; the rest is developer notes.
export function parseCredits(markdown){
  const sections=[];
  let items=null,open=false;
  for(const line of markdown.split(/\r?\n/)){
    const heading=line.match(/^## +(.*)/),bullet=line.match(/^- +(.*)/);
    if(heading){items=[];sections.push({title:heading[1],items});open=false}
    else if(bullet&&items){items.push(bullet[1]);open=true}
    else if(open&&/^\s+\S/.test(line))items[items.length-1]+=' '+line;
    else open=false;
  }
  if(!sections.length)throw new Error('CREDITS.md has no sections');
  const clean=text=>text.replace(/`/g,'').replace(/\s+/g,' ').trim();
  return sections.map(({title,items})=>{
    if(!items.length)throw new Error(`CREDITS.md section "${title}" is empty`);
    return {title:clean(title),items:items.map(clean)};
  });
}
