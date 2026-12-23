// Pixel letters for signs in voxel scenes: a font 5 pixels tall, mostly 3 wide (N is 4, M and W are 5 so they can't be mistaken for H), painted onto a canvas at load time (no bitmaps; docs/procedural-art.md).
// pixelText(g,'CLUB',x,y,{scale,color,keepCase}) draws from the top left; pixelWidth('CLUB',scale,keepCase) measures. Each letter is followed by
// a 1 pixel gap, so text drawn after `a` starts at x+pixelWidth(a,scale,keepCase)+scale. A row is one base-32 digit, its high bit on the left.
const GLYPHS={
  A:'25755',B:'65656',C:'34443',D:'65556',E:'74647',F:'74644',G:'34553',H:'55755',I:'72227',J:'11152',K:'55655',L:'44447',M:'hrlhh',
  N:'9ddb9',O:'25552',P:'65644',Q:'25573',R:'65655',S:'34216',T:'72222',U:'55557',V:'55552',W:'hhlrh',X:'55255',Y:'55222',Z:'71247',
  0:'75557',1:'26227',2:'61247',3:'61216',4:'55711',5:'74616',6:'34652',7:'71222',8:'75757',9:'25316',
  ' ':'00000',':':'02020','-':'00700','+':'02720','/':'11244','>':'42124','<':'12421','.':'00002','?':'61202','!':'22202',
  '↑':'27222','↓':'22272','←':'24742','→':'21712',
};
// small letters, for element symbols and formulas (CO is not Co): used with {keepCase:true}
const SMALL={a:'03553',b:'46556',c:'03443',d:'13553',e:'02563',f:'12722',g:'35316',h:'46555',i:'20222',k:'45665',l:'62227',m:'0qlll',
  n:'06555',o:'02552',p:'65564',r:'05644',s:'03636',t:'27223',u:'05553',v:'05552',w:'0hlla',y:'55316'};
// the letters that are not 3 wide
const WIDTHS={N:4,M:5,W:5,m:5,w:5};
function glyph(ch,keepCase){
  const key=keepCase&&SMALL[ch]?ch:GLYPHS[ch.toUpperCase()]?ch.toUpperCase():'?';
  return{rows:SMALL[key]||GLYPHS[key],w:WIDTHS[key]||3};
}
export const pixelWidth=(text,scale=1,keepCase=false)=>Math.max(0,[...String(text)].reduce((n,ch)=>n+glyph(ch,keepCase).w+1,0)-1)*scale;
export function pixelText(g,text,x,y,{scale=1,color='#fff',keepCase=false}={}){
  g.fillStyle=color;
  let at=0;
  for(const ch of String(text)){
    const {rows,w}=glyph(ch,keepCase);
    for(let r=0;r<5;r++){const bits=parseInt(rows[r],32);for(let c=0;c<w;c++)if(bits&(1<<(w-1-c)))g.fillRect(x+(at+c)*scale,y+r*scale,scale,scale)}
    at+=w+1;
  }
}
