// the hymn's seven lines, one to a window (spots.js windows:n, in the hymn's order), in the four temples of the Celestion
const at=(n,say)=>({at:'windows:'+n,say,lang:'koshid'});
export default {id:'windows',title:'The seven windows',tier:'Gold',giver:'priest',side:true,rewards:{skill:'religion'},
  paper:'A hymn for seven windows. Someone to stand before each and match it to its line. Eloyra, priest of Gado.',
  steps:[
    {kind:'talk',who:'priest',text:'Ask Eloyra about the hymn',say:'"In shining brilliance as Gado!" That is how it starts. The houses of the Celestion have a window for every line, shared among four temples. Go and stand under each.'},
    {kind:'find',text:'Stand before all seven windows, in the four temples',
      each:[at(0,'In shining brilliance as Gado!'),at(1,'Tega as his strength!'),at(2,'The power to end as Kalon!'),at(3,'Ari as his power to give life!'),at(4,'Vando as his foresight!'),at(5,'Tomah-like, watching!'),at(6,'Granting freedom as Freya!')]},
    {kind:'talk',who:'priest',text:'Tell Eloyra you have seen all seven',say:'Then you have heard the whole hymn without anybody singing it.'},
  ]};
