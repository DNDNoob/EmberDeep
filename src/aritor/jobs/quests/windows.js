// the hymn's seven lines, one to a window (spots.js windows:n, in the hymn's order), each in that god's own temple
const at=(n,say)=>({at:'windows:'+n,say,lang:'koshid'});
export default {id:'windows',title:'The seven windows',tier:'Gold',giver:'priest',side:true,rewards:{skill:'religion'},
  paper:'A hymn for seven windows. Someone to stand before each and match it to its line. Eloyra, priest of Gado.',
  steps:[
    {kind:'talk',who:'priest',text:'Ask Eloyra about the hymn',say:'"In shining brilliance as Gado!" That is how it starts. There is a temple in this city for every line, seven of them, and a great window in each. Go and stand under all seven.'},
    {kind:'find',text:'Stand before all seven windows, each in its own temple',
      each:[at(0,'In shining brilliance as Gado!'),at(1,'Tega as his strength!'),at(2,'The power to end as Kalon!'),at(3,'Ari as his power to give life!'),at(4,'Vando as his foresight!'),at(5,'Tomah-like, watching!'),at(6,'Granting freedom as Freya!')]},
    {kind:'check',who:'priest',skill:'religion',dc:10,text:'Tell Eloyra you have seen all seven',fail:'And which line was in Tomah\'s window? No. Think on them, and tell me again.',say:'Then you have heard the whole hymn without anybody singing it.'},
  ]};
