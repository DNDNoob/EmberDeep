import * as THREE from 'three';

const articles=[
  {section:'OBERA / POLICY',title:'Obera Council votes to guarantee universal afterlife insurance',body:[
    'The council voted to guarantee baseline afterlife coverage for every resident, regardless of their employer or income.',
    'Implementation now moves to the registrar. Coverage will carry across colonies and habitats, including Obera citizens posted off-world.'
  ]},
  {section:'YURON / TRANSPORT',title:'Yuron ferry adds a late shift for dock crews',body:[
    'Port dispatch has added a third departure after the night shift. The trial starts next rotation and tickets are valid on either ferry.',
    'A courier missed the press briefing after trying to board the new service a day early.'
  ]},
  {section:'SOLLEL / SCIENCE',title:'Sollel observatory logs its thousandth binary eclipse',body:[
    'The observatory marked the milestone by releasing its archive of light curves. The first entry was recorded before the outer relay came online.',
    'Researchers are inviting schools across the system to compare the two stars against their own observations.'
  ]},
  {section:'ADVERTISEMENT',sponsored:true,title:'Waypoint Fuel Co-op · Refuel before the long haul',body:[
    'Running on fumes? Waypoint Fuel Co-op serves registered passenger and cargo ships at participating ports.',
    'Ask your dock attendant about the next available fuel slot. Service depends on local supply.'
  ]},
  {section:'OBERA / LOCAL',title:'Fermentation co-op recalls a batch of pear soda',body:[
    'Batch 47 should be kept cold and opened only at the return counter. The co-op says a faulty regulator left the bottles overpressurized.',
    'Replacement vouchers will be available at the next market.'
  ]},
  {section:'SYSTEM / FREIGHT',title:'Outer-route couriers test new relay beacons',body:[
    'The beacons store short messages when a direct transmission is blocked, then forward them when a relay passes into view.',
    'The trial is open to registered cargo ships on the outer routes.'
  ]}
];

export function createShipTablet(parent,display,box,metal){
  const group=new THREE.Group();group.name='News tablet';parent.add(group);
  const casing=metal(0x202c34),bumper=metal(0x607479);
  box(group,casing,0,0,0,0.87,1.07,0.049);
  box(group,bumper,0,-0.523,0.002,0.83,0.077,0.051);
  box(group,bumper,0,0.523,0.002,0.83,0.077,0.051);
  for(const side of [-1,1]){
    box(group,bumper,side*0.423,0,0.002,0.038,1.01,0.052);
    box(group,casing,side*0.434,0.33,0.004,0.025,0.106,0.031);
  }
  const screen=display(group,0,0.014,0.033,0.799,0.947,720,880);
  const rowStart=162,rowHeight=101;
  let open=false,article=-1,crewPage=false,crew={};
  function draw(){
    const {text,rect,wrap}=screen;
    rect(0,0,720,880,'#122127');rect(0,0,720,113,'#253e46');
    text(crewPage?'CREW LINK':'THE OBERA REGISTER',30,57,39,'#f0e7d6',700);
    text(crewPage?'EMBARKATION TERMINAL':'SYSTEM NEWS FEED',32,91,23,'#9bc4c2',700);
    if(crewPage){
      text(crew.code?'ROOM '+crew.code:'PRIVATE SHIP SESSION',33,173,30,'#f0e7d6',700);
      wrap(crew.code?`${crew.count} aboard. Share the invite to bring your crew onto the ship.`:
        'Host the ship here, then share the invite with your crew.',33,255,28,645,'#ccdfdc',40);
      if(crew.code&&crew.link)wrap(crew.link,33,387,18,645,'#8db6bd',32);
      rect(32,504,655,84,'#315158');
      text(crew.code?'COPY CREW INVITE':'HOST THIS SHIP',54,557,29,'#fff1d2',700);
    }else if(article<0){
      text('LATEST HEADLINES',30,147,23,'#ffbc83',700);
      articles.forEach(({section,title,sponsored},i)=>{
        const y=rowStart+i*rowHeight;
        rect(19,y,682,rowHeight-7,sponsored?'#4d3927':i===0?'#315158':i%2?'#263d46':'#203741');
        if(sponsored)rect(19,y,5,rowHeight-7,'#e8b16b');
        text(section,34,y+22,19,sponsored?'#ffd391':'#aed0cd',700);
        wrap(title,34,y+52,26,596,'#fcf1db',27);
        text('›',659,y+60,36,'#ffcb96',700);
      });
    }else{
      const {section,title,body,sponsored}=articles[article];
      if(sponsored)rect(0,113,720,6,'#e8b16b');
      text(section,30,156,24,'#ffbc83',700);
      const bottom=wrap(title,30,218,38,655,'#fff1d2',48);
      rect(30,bottom+29,657,2,'#66888c');
      let y=bottom+79;
      for(const paragraph of body)y=wrap(paragraph,30,y,26,654,'#ccdfdc',36)+59;
    }
    rect(19,787,article<0&&!crewPage?330:682,69,'#3b575b');
    text(article<0&&!crewPage?'CLOSE TABLET':'‹ BACK TO HEADLINES',34,829,24,'#f4e6cf',700);
    if(article<0&&!crewPage){rect(362,787,339,69,'#3b575b');text('CREW LINK ›',385,829,24,'#f4e6cf',700)}
    screen.changed();
  }
  function action(uv){
    if(!open)return {kind:'tablet',label:'Open news tablet'};
    const y=(1-uv.y)*880;
    if(crewPage){
      if(y>=787&&y<=856)return {kind:'crewBack',label:'Back to headlines'};
      if(y>=504&&y<=588)return {kind:'crewHost',label:crew.code?'Copy crew invite':'Host ship for friends'};
      return null;
    }
    if(article<0&&y>=787&&y<=856&&uv.x>.50)return {kind:'crewPage',label:'Open Crew Link'};
    if(y>=787&&y<=856)return {kind:article<0?'close':'back',label:article<0?'Close tablet':'Back to headlines'};
    const row=Math.floor((y-rowStart)/rowHeight);
    if(article<0&&articles[row])return {kind:'article',index:row,label:articles[row].sponsored?'View advertisement':'Read headline'};
    return null;
  }
  function setOpen(value){
    open=value;article=-1;crewPage=false;
    if(open){group.position.set(2.43,1.54,1.57);group.rotation.set(-0.13,-Math.PI/2,0,'YXZ')}
    else{group.position.set(2.18,1.009,1.58);group.rotation.set(-Math.PI/2,0,Math.PI/2)}
    draw();
  }
  function select(index){article=index;draw()}
  function showCrew(value,page=true){
    if(!page&&value.code===crew.code&&value.count===crew.count&&value.link===crew.link)return;
    crew=value;
    if(page)crewPage=true;
    if(crewPage)draw();
  }
  function back(){crewPage=false;draw()}
  function sync(state){
    if(open!==state.open)setOpen(state.open);
    if(article===state.article&&crewPage===state.crewPage)return;
    article=state.article;crewPage=state.crewPage;draw();
  }
  setOpen(false);
  return {mesh:screen.mesh,action,setOpen,select,showCrew,back,sync,snapshot:()=>({open,article,crewPage})};
}
