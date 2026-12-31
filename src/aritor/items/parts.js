// What Ari's made things are put together from (docs/aritor-items.md): the shapes, what they are made of, what sets one apart, where it came from
// and the words for all of it. make.js rolls and reads them. Every key is two letters and is saved inside an item's id: never rename, reuse or
// drop one; add new ones freely. Pure data, and it imports nothing.
//
// A shape: {n: its name, s: slot (null: only to keep or sell), k: the kind it is filed under, g: the groups of stuff it can be made of, p: setil for a
//   plain one, t: trades that deal in it, cost: points of its rarity the shape itself takes (so its lowest rarity), and what a plain one does:
//   w: [dice sides, weapon type, look, ranged], ar: armor, st: a stat (+1), slow: DEX -1. pl: its name is a plural}
// The points a rarity gives, the stats a slot may carry and the caps are in make.js.
const F=(n,s,k,g,p,t,more={})=>({n,s,k,g:g.split(' '),p,t:t.split(' '),cost:0,...more});
export const FORMS={
  // ---- weapons ----
  kn:F('knife','weapon','weapon','metal',34,'arms tools',{w:[4,'Light weapons','sword']}),
  dg:F('dagger','weapon','weapon','metal',52,'arms armor',{w:[4,'Light weapons','sword']}),
  sw:F('short sword','weapon','weapon','metal',120,'arms armor',{w:[6,'Light weapons','sword']}),
  sc:F('scimitar','weapon','weapon','metal',126,'arms armor',{w:[6,'Light weapons','sword']}),
  bs:F('broadsword','weapon','weapon','metal',138,'arms armor',{w:[8,'Heavy weapons','sword'],cost:1}),
  ax:F('axe','weapon','weapon','metal',84,'arms smith',{w:[6,'Heavy weapons','axe']}),
  ba:F('war axe','weapon','weapon','metal',132,'arms smith',{w:[8,'Heavy weapons','axe'],cost:1}),
  mc:F('mace','weapon','weapon','metal',90,'arms smith',{w:[6,'Heavy weapons','hammer']}),
  wh:F('warhammer','weapon','weapon','metal',116,'arms smith',{w:[8,'Heavy weapons','hammer'],cost:1}),
  mu:F('maul','weapon','weapon','metal bone',124,'arms smith',{w:[10,'Heavy weapons','hammer'],cost:2,slow:1}),
  cb:F('club','weapon','weapon','wood bone',14,'arms tools',{w:[4,'Heavy weapons','club']}),
  sp:F('spear','weapon','weapon','metal bone',72,'arms smith',{w:[6,'Polearms','spear']}),
  bp:F('battle spear','weapon','weapon','metal',118,'arms armor',{w:[8,'Polearms','spear'],cost:1}),
  st:F('walking staff','weapon','weapon','wood',30,'tools books',{w:[6,'Polearms','staff']}),
  hb:F('hunting bow','weapon','weapon','wood',88,'arms',{w:[6,'Bows','bow',true]}),
  lb:F('longbow','weapon','weapon','wood',124,'arms',{w:[8,'Bows','bow',true],cost:1}),
  xb:F('crossbow','weapon','weapon','wood',136,'arms smith',{w:[8,'Crossbows','bow',true],cost:1}),
  // ---- armor ----
  cp:F('cap','head','armor','metal leather',30,'armor smith',{ar:1}),
  hm:F('helmet','head','armor','metal',58,'armor smith',{ar:1}),
  jk:F('jerkin','chest','armor','leather',42,'armor cloth',{ar:1}),
  vt:F('scale vest','chest','armor','leather metal',88,'armor',{ar:2,cost:1}),
  ml:F('mail shirt','chest','armor','metal',112,'armor smith',{ar:2,cost:1}),
  bt:F('breastplate','chest','armor','metal',128,'armor smith',{ar:2,cost:1}),
  gv:F('greaves','legs','armor','metal leather',44,'armor smith',{pl:1,ar:1}),
  bk:F('buckler','leftHand','armor','metal wood leather',36,'armor arms',{ar:1}),
  rs:F('round shield','leftHand','armor','metal wood leather',86,'armor arms',{ar:2,cost:1}),
  sb:F('shod boots','feet','armor','leather',40,'armor secondhand',{pl:1,ar:1}),
  // ---- clothing ----
  ht:F('broad hat','head','clothing','cloth leather',16,'cloth',{st:'CON'}),
  hd:F('hood','head','clothing','cloth',14,'cloth',{st:'INT'}),
  cr:F('circlet','head','jewelry','metal',70,'jewels',{st:'INT'}),
  ct:F('coat','chest','clothing','cloth leather',32,'cloth secondhand',{st:'CON'}),
  ck:F('cloak','chest','clothing','cloth',36,'cloth secondhand',{st:'CON'}),
  rb:F('robe','chest','clothing','cloth',40,'cloth books',{st:'CHA'}),
  tn:F('tunic','chest','clothing','cloth',22,'cloth',{st:'CHA'}),
  sa:F('sash','legs','clothing','cloth',18,'cloth',{st:'CON'}),
  be:F('belt','legs','clothing','leather',20,'cloth armor',{st:'STR'}),
  tr:F('trousers','legs','clothing','leather cloth',24,'cloth secondhand',{pl:1,st:'STR'}),
  sn:F('sandals','feet','clothing','leather',12,'cloth secondhand',{pl:1,st:'DEX'}),
  bo:F('boots','feet','clothing','leather',34,'cloth secondhand',{pl:1,st:'DEX'}),
  sl:F('slippers','feet','clothing','cloth',16,'cloth',{pl:1,st:'DEX'}),
  // ---- rings, and what is held ----
  ri:F('ring','ringFinger','jewelry','metal bone stone',74,'jewels',{st:'CHA'}),
  sg:F('signet','ringFinger','jewelry','metal stone',82,'jewels',{st:'INT'}),
  bd:F('band','ringFinger','jewelry','metal wood bone',60,'jewels',{st:'DEX'}),
  la:F('hand lamp','rightHand','light','metal clay',38,'lanterns',{st:'INT'}),
  pb:F('prayer beads','rightHand','curio','stone wood bone',28,'jewels books',{pl:1,st:'CHA'}),
  cm:F('charm','rightHand','curio','metal wood bone stone',26,'jewels secondhand',{st:'CHA'}),
  bl:F('hand bell','rightHand','curio','metal',34,'secondhand smith',{st:'CHA'}),
  fl:F('flute','rightHand','curio','wood bone',30,'secondhand books',{st:'CHA'}),
  ty:F('astrolabe','rightHand','curio','metal',96,'books jewels',{st:'INT'}),
  // ---- things only to keep, or to sell ----
  no:F('notebook',null,'paper','paper',18,'books'),
  mp:F('chart',null,'paper','paper',26,'books'),
  bn:F('ballad sheet',null,'paper','paper',8,'books'),
  br:F('brooch',null,'jewelry','metal stone bone',58,'jewels'),
  nk:F('necklace',null,'jewelry','metal stone',72,'jewels'),
  er:F('pair of earrings',null,'jewelry','metal stone bone',50,'jewels'),
  fg:F('carved figure',null,'curio','wood bone stone clay',16,'secondhand'),
  cu:F('cup',null,'curio','metal clay wood',14,'secondhand'),
  bx:F('puzzle box',null,'curio','wood metal',30,'secondhand tools'),
  dc:F('set of dice',null,'curio','bone wood stone',12,'secondhand'),
  tl:F('mosaic tile',null,'clay','clay stone',10,'secondhand'),
  to:F('toy skotter',null,'curio','wood clay cloth',9,'secondhand'),
  mk:F('festival mask',null,'curio','wood leather clay',22,'secondhand cloth'),
  ho:F('horn',null,'trophy','horn',34,'secondhand arms'),
  th:F('great tooth',null,'trophy','tooth',30,'secondhand arms'),
  se:F('scale',null,'trophy','scale',24,'secondhand armor'),
};

/* ---------- what it is made of ---------- */
// n: the word before the shape. g: group. min: the lowest rarity it is used for. x: times the price. gives: what the stuff itself does, for one
// point of the rarity. free: what the stuff does by the slot, from Uncommon on, at no cost in points. not: shapes it is never used for. only: the one kind of shape it is used for
// Ari's own metals (ari:1) are what the finer weapons and armor are made of (roll in make.js), each with something of its own: by: what it does, by the
// slot (and it is used for no other). for: the only shapes it is used for. say: what is told of the metal. kept: no longer found, but things of it are
// owned, so it stays as it was; it names the metal that took its place
// (which the workbench falls back on, craftOne in make.js). The books' own words for each metal, and what is made up, are in docs/aritor-items.md
const M=(n,g,x,more={})=>({n,g,x,min:0,...more});
// the same thing done on each of these slots; and a resistance on anything worn that is not a weapon
const on=(fx,slots)=>Object.fromEntries(slots.split(' ').map(s=>[s,fx]));
const wards=type=>on(['resist',type],'head chest legs feet leftHand rightHand ringFinger');
export const STUFF={
  ir:M('iron','metal',1),
  co:M('copper','metal',0.95,{not:'sw sc bs ba bp',free:{weapon:['type','Electric'],...wards('Electric')},
    say:['The copper in it takes a spark and leads it off somewhere harmless.','It is good red copper, and sparks would sooner run along it than go through.']}),
  br:M('bronze','metal',1.05,{free:{weapon:['type','Poison'],...wards('Poison')},
    say:['The bronze has a green bloom in the hollows that no rubbing shifts.','Old bronze, gone green at the joins, and poison seems to know its own.']}),
  ag:M('silver','metal',1.35,{min:1,only:'jewelry curio light',free:wards('Spiritual'),
    say:['The silver is kept bright, and bad dreams are said to slide off it.','Silver, rubbed thin in one place by somebody who was often afraid.']}),
  tt:M('trostium','metal',1.35,{ari:1,min:1,for:'ax ba mc wh mu sp bp bs gv',by:{weapon:['dice'],legs:['stat','STR']},
    say:['Trostium hits harder than it should, and must never be dropped on stone.','It is trostium, Tega\'s own gray metal, which would sooner shatter than bend.']}),
  fe:M('festra','metal',1.55,{ari:1,min:1,for:'kn dg sw sc sp bp',by:{weapon:['stat','DEX']},
    say:['Festra, the light alloy that metal dragons are skinned in.','There is frolt in the metal, and it weighs half of what the hand expects.']}),
  fs:M('firesteel','metal',2.4,{ari:1,min:2,only:'weapon',gives:['type','Fire'],
    say:['Firesteel is faddras, tonac and iron, and it never goes cold.','The firesteel glows a dull red, and brighter near an eclipse.']}),
  tk:M('tomatite','metal',1.5,{ari:1,min:1,for:'cp hm vt ml bt bk rs',by:{head:['ar'],chest:['red'],leftHand:['red']},
    say:['Tomatite, the shield-metal: it drinks up a blow and hums a little afterward.','The tomatite is gray until the light catches it, and then it is purple.']}),
  wb:M('wiver-bound','metal',1.3,{ari:1,min:1,for:'cp hm bt bk rs',by:{head:['resist','Fire'],chest:['resist','Fire'],leftHand:['resist','Fire']},
    say:['A band of wiver runs round it, soft and blue. Water will not stay on it, and sparks go out.','The wiver in it came out of an old well. It still feels wet, and fire does not care for it.']}),
  gs:M('gadinium-sighted','wood',2.2,{ari:1,min:2,for:'hb lb xb',by:{weapon:['hit']},
    say:['A ring of gadinium sits above the grip, and what one aims at looks nearer through it.','The pale gold ring on it is gadinium. A scholar would call it half a gadoscope.']}),
  ts:M('trostium','metal',1.15,{kept:'tt',min:1,only:'weapon'}),
  tm:M('tomatite','metal',1.3,{kept:'tk',min:2,only:'armor',on:'chest leftHand',gives:['red']}),
  wi:M('wiver','metal',1.25,{min:1,only:'jewelry curio',free:wards('Fire'),
    say:['The soft blue wiver in it is always a little damp, and embers go out on it.','It is wiver, blue and soft. A hot coal hisses and dies against it.']}),
  fa:M('faddras','metal',1.2,{min:1,only:'light jewelry curio',free:{head:['ar'],...on(['stat','INT'],'rightHand ringFinger')},
    say:['The faddras gives off a warm little light that is good to think by.','There is faddras in it, warm and tough, and a knock seems to slide off it.']}),
  fl:M('frolt','metal',1.3,{min:1,only:'jewelry curio',free:{head:['stat','CON'],rightHand:['stat','CHA'],ringFinger:['stat','DEX']},
    say:['The frolt is so light that one forgets it, and moves the easier for it.','Nefar frolt, pale and light. Whoever wears it seldom seems tired of it.']}),
  wv:M('wiver','metal',1.25,{kept:'wi',min:1,only:'jewelry curio'}),
  fd:M('faddras','metal',1.2,{kept:'fa',min:1,only:'light jewelry curio'}),
  fr:M('frolt','metal',1.3,{kept:'fl',min:1,only:'jewelry curio'}),
  cp:M('copper','metal',0.95,{kept:'co',not:'sw sc bs ba bp'}),bz:M('bronze','metal',1.05,{kept:'br'}),
  sv:M('silver','metal',1.35,{kept:'ag',min:1,only:'jewelry curio light'}),
  gd:M('gadinium','metal',1.9,{min:2,only:'jewelry curio light'}),
  bh:M('bruskav hide','leather',1),sh:M('skotter hide','leather',1.15,{min:1}),
  zh:M('skizat hide','leather',1.2,{min:1}),
  cs:M('codov scale','leather',1.3,{min:1,only:'armor',free:wards('Fire'),
    say:['The codov scales overlap like roof tiles, and flame runs off them.','Codov scale from the Reshav, where a beast has to stand a great deal of heat.']}),
  cv:M('codov scale','leather',1.3,{kept:'cs',min:1,only:'armor'}),
  dw:M('shoda wool','cloth',0.95,{free:wards('Electric'),
    say:['Shoda wool, dry and springy. A spark gets lost in it.','The shoda wool is thick enough that a spark never finds the skin.']}),
  ow:M('shoagt wool','cloth',1.05,{free:wards('Fire'),
    say:['Shoagt wool, still a little greasy, which is why it will not catch.','Good shoagt wool. It smolders when it should burn, and then thinks better of it.']}),
  sd:M('shoda wool','cloth',0.95,{kept:'dw'}),so:M('shoagt wool','cloth',1.05,{kept:'ow'}),li:M('linen','cloth',0.9),
  sc:M('sailcloth','cloth',0.85),
  ns:M('Nandooran silk','cloth',1.7,{min:1,free:wards('Poison'),
    say:['The silk is woven so close that a sting cannot find its way through.','Nandooran silk, the kind merchants wear to dinners they do not trust.']}),
  sk:M('Nandooran silk','cloth',1.7,{kept:'ns',min:1}),
  hw:M('heartwood','wood',1),sn:M('snakewood','wood',1.1),tc:M('trestocur root','wood',0.9),
  vk:M('vrak wood','wood',1.1,{min:1}),sb:M('sketorn bark','wood',1.25,{min:1}),sr:M('skideram wood','wood',0.95),
  bn:M('bruskav bone','bone',0.9),hn:M('skotter horn','bone',1.15,{min:1}),
  gg:M('colored glass','stone',0.9),fb:M('frolt bead','stone',1.1),pr:M('sheken pearl','stone',1.5,{min:1}),
  wr:M('wiverrock','stone',1.2,{min:1}),am:M('amber glass','stone',1),
  cy:M('fired clay','clay',0.9),gz:M('glazed clay','clay',1.1),
  pp:M('Nandooran paper','paper',1.1),rg:M('rag paper','paper',0.9),
  ks:M('skotter','horn',1),kw:M('woolly skotter','horn',1.3,{min:1}),kg:M('shoagt','horn',0.9),kz:M('bull skizat','horn',1.4,{min:2}),
  tp:M('Majan panther','tooth',1.4,{min:2}),tj:M('jecooth','tooth',0.7),tg:M('rabascat','tooth',1.1,{min:1}),
  lc:M('codov','scale',1),ld:M('shed dragon','scale',1.8,{min:2}),lz:M('skizat','scale',1.1),
};

/* ---------- what sets one apart ---------- */
// fx: what it does: ['stat',STAT], ['ar'], ['red'], ['resist',TYPE], ['hit'], ['dice'], ['type',TYPE]. pre: words before the shape; of: words after
// "of". say: what is told of it. tag: a tag it brings. g: only for things of these groups
const K=(fx,pre,of,say,more={})=>({fx,pre,of,say,...more});
export const MARKS={
  // the seven worlds, by the names the priests use
  tg:K(['stat','STR'],'Tega-blessed','Tega\'s strength',['A priest spoke Tega\'s name over it.','It was held up to Tega\'s ring on a clear night.'],{tag:'blessed'}),
  fr:K(['stat','DEX'],'Fraya-blessed','Fraya\'s freedom',['Blessed in Fraya\'s name, and it has not sat still since.','The blessing was Fraya\'s. It feels lighter than it is.'],{tag:'blessed'}),
  ai:K(['stat','CON'],'Ari-blessed','Ari\'s patience',['It was left a night in an arispring, for Ari\'s blessing.','Blessed in Ari\'s name by somebody who meant it.'],{tag:'blessed'}),
  gd:K(['stat','INT'],'Gado-blessed','Gado\'s sight',['It lay on a temple roof from sunrise to sunset, for Gado to see.','Blessed in Gado\'s name. The priest charged double.'],{tag:'blessed'}),
  kg:K(['stat','CHA'],'Kagasti-touched','Kagasti\'s mischief',['It is said to be Kagasti\'s, and to go missing at the best moments.','Kagasti\'s mark is on it, or was a moment ago.'],{tag:'blessed'}),
  to:K(['ar'],'Tomah-blessed','Tomah\'s watch',['Blessed under a full Tomah, for whoever stands watch.','Tomah\'s eye is scratched on the inside.'],{tag:'blessed'}),
  va:K(['hit'],'Vando-blessed','Vando\'s foresight',['Blessed in Vando\'s name. It is often already there.','A bead of blue glass is set in it, very small, where nobody would look.'],{tag:'blessed'}),
  ka:K(['dice'],'Kalon-blessed','Kalon\'s ending',['Blessed in Kalon\'s name, which is not done lightly.','The priest who blessed it asked for it to be taken away.'],{tag:'blessed'}),
  // strength
  sk:K(['stat','STR'],'Wrestler\'s','the skotter ring',['It belonged to somebody who wrestled skotters and mostly won.','Made for a wrestler in Spadilla. The skotter has not said.']),
  dk:K(['stat','STR'],'Dockhand\'s','the long quay',['A dockhand wore it for eleven years and never once asked for help.','It smells of rope, and of hard work.']),
  ox:K(['stat','STR'],'Carter\'s','the deep rut',['It came with a story about a cart, a ditch and no bruskav.','A carter had it made after the third broken axle.']),
  // quickness
  ro:K(['stat','DEX'],'Roof-runner\'s','the high tiles',['Whoever had it before knew the rooftops of the Old Town.','It makes no sound on tile. Somebody has checked.']),
  pd:K(['stat','DEX'],'Padayipm','the quick paw',['A padayipm stole it twice, which is how one knows it is good.','Light, quiet, and a little too fond of shiny things.']),
  rc:K(['stat','DEX'],'Racer\'s','the last lap',['It won a skizat race at Reshav, or was in one.','A racer\'s, from the days before the bend was fenced.']),
  // hardiness
  dw:K(['stat','CON'],'Diver\'s','the cold deep',['A diver swore by it, and came back up every time.','It has been to the bottom of the harbor and does not complain.']),
  mo:K(['stat','CON'],'Shepherd\'s','the high pass',['Made for nights in the Maja Mountains with nothing but goats for company.','It has slept out more often than in.']),
  lg:K(['stat','CON'],'Long-lived','the long night',['The last three to own it all died old and annoyed.','Winter does not seem to have been told about it.']),
  // wits
  sl:K(['stat','INT'],'Scholar\'s','the late candle',['A scholar kept it through nine years of exams.','There are sums in the lining, or what would be the lining.']),
  nv:K(['stat','INT'],'Navigator\'s','the fixed point',['It belonged to a pilot who never once asked the way.','Turn it round three times and it still seems to face the harbor.']),
  jg:K(['stat','INT'],'Judge\'s','the fair answer',['A magistrate had it on for every hard case and none of the easy ones.','It is said to grow heavy when somebody lies. It is quite heavy.']),
  // charm
  ac:K(['stat','CHA'],'Player\'s','the full house',['An actor wore it the night the whole gallery stood.','It turns up in three plays and was stolen from all of them.']),
  mc:K(['stat','CHA'],'Merchant\'s','the good price',['The one who had it before never paid full price for anything.','People keep their hands out of their pockets a moment too long around it.']),
  am:K(['stat','CHA'],'Envoy\'s','the open door',['It has been to four courts and was asked back to three.','An envoy left it behind as an apology.']),
  // armor
  th:K(['ar'],'Thickset','the long wall',['Somebody asked for it twice as thick as it needed to be, and was right.','There is a dent in it, on the outside only.'],{g:'metal leather wood'}),
  gt:K(['ar'],'Gatekeeper\'s','the west gate',['It stood a hundred nights at the West Gate.','A guard wore it for twenty years and has the grandchildren to show for it.'],{g:'metal leather wood cloth'}),
  qu:K(['ar'],'Quilted','the soft answer',['There is more sewn into it than it lets on.','Seven layers, and somebody\'s initials in the fourth.'],{g:'cloth'}),
  // taking the force out of a blow
  dm:K(['red'],'Tomatite-lined','the quiet blow',['A blow lands on it and seems to forget why.','Lined with tomatite, so that it hums instead of ringing.'],{g:'metal leather wood'}),
  // against one kind of harm
  he:K(['resist','Fire'],'Kiln','the cooled ember',['It was made for a glassblower who was tired of being singed.','Leave it in a hearth and it comes out sooty and offended.']),
  ec:K(['resist','Electric'],'Storm-shy','the still air',['A sercie tested it with a spark, and then with a larger one.','The hair on one\'s arms lies flat around it.']),
  po:K(['resist','Poison'],'Taster\'s','the second cup',['It belonged to a taster in a noble house, who retired.','It turns faintly green near bad fish. So do most things.']),
  so:K(['resist','Spiritual'],'Quiet','the kept secret',['Whispers stop at it, or so the old man said, whispering.','It is very hard to be frightened with it on.']),
  // to hit
  ke:K(['hit'],'True','the straight line',['It goes where it is looked.','Whoever balanced it had nowhere else to be that week.']),
  hu:K(['hit'],'Hunter\'s','the held breath',['A hunter in the Greenwood carried it and ate well.','It is patient, for a thing with an edge.']),
  // more harm
  jj:K(['dice'],'Jagged','the second thought',['Something bit it once. It has been the better for it.','The edge was meant to be straight. Nobody has asked for the money back.']),
  tr:K(['dice'],'Heavy-handed','the last word',['It hits harder than it should, and knows it.','Made by somebody in a temper, who then felt much better.']),
  // another kind of harm
  em:K(['type','Fire'],'Ember','the banked fire',['There is a seam of faddras in it that warms when it swings.','It is warm in the hand, even at night.']),
  sp:K(['type','Electric'],'Sparking','the dry crackle',['It snaps at doorknobs.','A scholar explained why it sparks. It took an afternoon.']),
  vn:K(['type','Poison'],'Beetle-green','the beetle flower',['Rubbed with something from the valleys west of Overn\'s Canal. Do not lick it.','The green does not wash off. It has been tried.']),
  wh:K(['type','Spiritual'],'Mourning','the empty chair',['It was carried behind a funeral, and something of the day stayed in it.','It is quiet in the hand, and then it is not.']),
};
export const NO_MARK='oo';

/* ---------- where it came from ---------- */
// a: the people's word for it (before the shape). k: groups it is known for ('' for all). say: what is told of the making
const O=(a,k,say)=>({a,k:k?k.split(' '):null,say});
export const ORIGINS={
  gu:O('Guild','metal',['Stamped by the Smithing Guild of Aritor.','Made on the hook\'s southern tip, where the hammers start before the bells.','Guild work, and priced like it.']),
  at:O('Attarian','',['Attarian work: plain, strong, and finished on the inside too.','It came in from Attaria under a load of grain.','Made in Attaria by somebody who measures twice.']),
  sp:O('Spadillite','leather metal cloth horn bone',['Made in Spada, on the shore of the Wivera.','Spadillite work, with more stitching than it needs.','It came up from the bruskav plains of Spadilla.']),
  bk:O('Braskite','metal clay stone',['Braskite work, dark with the smoke of its own forge.','Made in the south of Braskil, within sight of Mount Narabal.','The maker was from Braskil and signed it with a thumb.']),
  mj:O('Majan','cloth horn wood bone leather tooth',['Majan work. It does not often come down from the mountains.','Made in the Maja Mountains, where the pines hold up the snow.','A Majan pattern runs along the edge, green on green.']),
  rs:O('Reshavi','leather scale metal cloth horn stone wood',['Made in the Reshav, where shade is worth more than coin.','Reshavi work, worn smooth by sand.','It crossed the desert on a skizat and was glad to arrive.']),
  nd:O('Nandooran','cloth paper clay wood stone',['Made in Nandoora, the City of Gardens.','Nandooran work, so fine that the joins must be taken on trust.','It came over the Snake Sea wrapped in tea.']),
  nf:O('Nefarian','stone metal wood bone tooth',['It came in at the harbor from Nefar, on a string of floats.','Nefarian work. Hold it to the ear and it sounds like the tide.','Made on Sobel, where the tides are as tall as towers.']),
  md:O('Maradell','cloth wood clay stone paper',['Made on Maradell, among the padorak trees.','Maradell work, light and quick and a little salty.','An old islander made it between one ferry and the next.']),
  co:O('College','paper metal stone wood',['Made at the College to settle an argument.','A scholar made it, badly, and then a joiner made it again.','It has a shelf number on it, crossed out.']),
  lk:O('Lake','wood cloth bone tooth clay',['Made on one of the floating farms, out of what the lake brought.','Lake work: nothing in it was bought.','Somebody on the basket island makes six of these a year.']),
  sa:O('Sakoshik','metal stone',['The metal is out of the mines at Sakoshik.','Made in Sakoshik, a mining village that keeps its best for itself.']),
  gr:O('Grooda','tooth leather scale wood clay',['It came from the Land of Unending Springs and still feels damp.','Made in Grooda, where the toads are as tall as a door.']),
  lb:O('Lebrinath','cloth paper wood leather metal',['Bought off a ship from Lebrinath, no questions asked or answered.','Made in Lebrinath, at the bottom of the peninsula, where everything is for sale.']),
  sf:O('Saph','cloth wood leather clay',['Made in Saph, a village with one street and strong opinions.','A farmer in Saph made it one winter to pass the dark hours.']),
  bz:O('Arena','metal leather bone',['It has been on the sand of the Barbitseum, and came off it again.','Out of the cells under the Barbitseum, by way of a guard.']),
  // (the crawler's own bench, ../craft/: never rolled for anybody else)
  me:{...O('Aritor-made','',['Your own work.']),own:true},
};

/* ---------- plain words ---------- */
export const RARITIES=['Common','Uncommon','Rare','Epic','Legendary'];
// what a plain one is called, by the state it is in: new, used, or out of the lake
export const PLAIN={n:['Plain','Sturdy','Neat','Honest','Simple','Good','Solid','New','Well-made','Everyday','Handy','Trim'],
  u:['Worn','Patched','Old','Mended','Faded','Scratched','Borrowed','Dented','Hand-me-down','Tired','Twice-sold','Weathered'],
  d:['Drowned','Lake-worn','Waterlogged','Washed-up','Barnacled','Bleached','Drifting','Weed-hung'],
  h:['Plain','Honest','Home-made','Sturdy','Simple','Hand-worked','Careful','Straightforward']};
export const DYES=['madder red','moss green','ink blue','ocher','plum','smoke gray','saffron','undyed cream','chestnut','lake green','black','dusk violet'];
// the last line of a thing that has no mark on it, or that has room for one more
export const QUIRKS={
  weapon:['The grip has been wrapped again in string.','It has a notch for something, though nobody will say what.','It sits well in either hand.','The balance is better than the price.','There is a name on it, filed off.','It rings a clear note when set down.','The last owner sold it to pay a fine.','It has cut more bread than anything else.','Somebody has scratched a very small fish on it.','It is older than it looks and younger than the seller says.'],
  armor:['It fits better than it has any right to.','One strap is new.','The padding smells of apples.','There is a coin sewn into it. It is not much of a coin.','It creaks when one is trying to be polite.','Somebody has polished one half of it.','It has turned aside a pitchfork, at least.','A child\'s drawing is tucked inside.','The buckles do not match and do not care.','It has been let out twice.'],
  clothing:['There is one more pocket than one can find.','The hem has been let down.','It has been to a wedding.','The buttons came off something grander.','It keeps its shape, and one\'s secrets.','It is warm where it should be.','It was somebody\'s second best.','A moth has been, and thought better of it.','It swings nicely on a staircase.','The stitching goes wrong once and then right again.'],
  jewelry:['It catches the light and gives most of it back.','There are two initials inside, and a third added later.','It is a little too large, as if on purpose.','It came in a box that was worth more.','It was a gift that was returned.','It leaves a faint mark, in the shape of a leaf.','The clasp is stubborn and loyal.','It has been pawned and fetched back at least twice.'],
  curio:['It is warm on one side.','Nobody has worked out which way up it goes.','It rattles, very faintly.','It is missing a piece that is not missed.','It smells of cedar and somebody\'s grandmother.','It was in a window for nine years.','It seems to look at the door.','It is good company on a shelf.','It has a twin somewhere.','It is no use at all, and hard to put down.'],
  paper:['The last page is torn out.','Somebody has written "no" in the margin, eleven times.','It smells of lamp oil.','A pressed gaton flower falls out of it.','It is signed by three people who do not agree.','Half of it is a shopping list.','The best part is on the back.','It ends in the middle of a word.'],
  trophy:['The one it came from is said to have been larger.','It is heavier than one would think.','It was found, not taken, and there is a paper that says so.','Hold it up and dogs leave the room.','Somebody has started to carve it and stopped.','It would make a fine handle for something.'],
};
QUIRKS.light=QUIRKS.curio;QUIRKS.clay=QUIRKS.curio;
// and what is said of a thing by the state it is in
export const STATES={n:{x:1},u:{x:0.72,tag:'old',say:['It has had other owners.','It came in with the contents of a house.','Second-hand, or fifth.']},
  d:{x:0.5,tag:'lake find',say:['The lake had it for a while.','It came in with the tide.','There is still sand in it.']},
  // the crawler's own work. (A keeper pays a little less for it than for a guild stamp.)
  h:{x:0.8,tag:'own work',say:['You made it yourself.','Your own work, from the first cut to the last.','Made with your own two hands.','It has your thumbprint on the inside.']}};
// what is told of the crawler's own work, by what sets it apart (a mark's fx) and by what kind of thing it is: MARKS and QUIRKS speak of earlier owners
export const OWN={
  'stat:STR':['It sits so that the back does the lifting.','It is made for carrying more than one should.'],'stat:DEX':['You kept taking weight off it until it stopped feeling like anything.','It moves when you do, and not after.'],
  'stat:CON':['You made it to be used in bad weather and never thought about.','It will outlast you, which was the idea.'],'stat:INT':['Every line on it is there for a reason, and you can give the reason.','You measured it three times, and it seems to have stuck.'],
  'stat:CHA':['People ask where you had it made.','You spent an extra hour on the part that everybody looks at.'],
  ar:['You made it thicker where it counts.','There is a second layer where nobody would look for one.'],red:['You lined it so that a knock dies in it.','It hums when it is struck, and that is the end of the matter.'],
  'resist:Fire':['You tempered it until it stopped minding the fire.'],'resist:Electric':['You left the sparks nowhere to go.'],'resist:Poison':['You sealed every seam with wax and patience.'],'resist:Spiritual':['You sang while you made it, and it is quiet around it now.'],
  hit:['You filed at the balance until it pointed by itself.','It goes where you look.'],dice:['You put the weight where it hurts.','It lands harder than it looks, which is how you wanted it.'],
  'type:Fire':['You folded a thread of faddras into it, and it never quite cools.'],'type:Electric':['It crackles. You are almost sure you meant it to.'],'type:Poison':['The green came off a beetle flower. You wore gloves.'],'type:Spiritual':['You were thinking of somebody while you made it.'],
  weapon:['The grip took you two tries.','You tried it on a fence post. The post lost.','There is one tool mark you left in on purpose.'],armor:['The first strap was too short. This is the second.','It fits, because you kept getting up to check.','You hit it with a mallet to be sure.'],
  clothing:['One seam wanders a little, and comes back.','The best part was an afterthought.','You unpicked the hem twice.'],jewelry:['You lost it on the workbench once, and found it with your sleeve.','It has a flaw that only you know.','You held your breath for most of it.'],
  other:['It took longer than you would tell anybody.','The second one would be easier.','It works, and you know why.'],
};
// a keepsake does nothing, so a fine one has a tale instead: names for it (before the shape), and what is told of it
export const TALES={pre:['Broken-hearted','Prizewinning','Royal','Seven-times-stolen','Haunted','Lucky','Famous','Forbidden','Wedding','Midnight','Founder\'s','Pilgrim\'s','Orphan\'s','Second Son\'s','Smuggler\'s','Lighthouse'],
  of:['the lost ferry','the last feast','the long night','the empty throne','the first eclipse','the drowned bell','the two brothers','the good year','the sleeping queen','the wrong bride','the locked room','the ninth guest'],
  say:['A collector in the noble quarter has been asking after it for years.','There is a ballad about it, with a verse nobody sings in company.','Two families each say it was taken from them.','It was buried with its first owner, and then it was not.','A scholar has written a short, angry book about it.','It was the only thing saved from the fire.','It was won in a game that lasted three days.','The pair to it is in the Palace, behind glass.','It has crossed the Kost Sea four times and been paid for once.','Whoever has it is said to be told one true thing a year.','Nobody has ever been able to copy it.','It was on the table when the treaty was signed, under somebody\'s elbow.']};
// names for the very best things: one of each, run together
export const NAMED={
  weapon:[['Salt','Gate','Lamp','Bell','Horn','Dusk','Reed','Stone','Night','Tide','Ash','Thorn','Oath','Frost','Copper','Storm'],['biter','singer','breaker','splitter','keeper','widow','caller','wake','fang','reaver','spur','song']],
  armor:[['Stone','Gate','Harbor','Winter','Bell','Night','Anvil','Ember','Tide','Moon','Iron','Oak'],['ward','wall','hold','keep','shell','watch','husk','stand','mantle','guard']],
  other:[['Dusk','Lantern','River','Silver','Harbor','Winter','Orchard','Velvet','Honey','Moth','Feather','Lake','Ember','Quiet'],['light','whisper','promise','mirror','song','crown','thread','secret','dance','hour','step','wing']],
};
