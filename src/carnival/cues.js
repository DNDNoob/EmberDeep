// Which sounds a game makes: compares the rules' state with the last frame's and plays the difference (src/sfx/carnival.js).
import {HOLLER} from './rules.js';

export function createCues(o){
  let q=null;
  const snd=(n,p)=>o.snd(n,p);
  return {
    reset(){q=null},
    play(id,G,I){
      const was=q,ph=G.phase;
      q={ph,left:G.left,n:G.n,at:G.at,sec:Math.ceil(G.wait??0),rang:G.h>=1,hit:G.last,beat:q?.beat||0,half:G.ft>0.5,tick:G.b?.tick||0,clink:G.clink||0,leaned:G.leaned,shot:G.shot,mult:G.mult||1,bite:G.bite,landed:G.landed,gain:G.gain,fell:G.score,air:G.air?.length||0,tickle:G.tickle,thump:Math.floor((G.t||0)/HOLLER.beat),heard:G.heard,none:G.none>0,round:G.round,strain:G.shake>0,g:{ring:G.ring,pulled:G.pulled,mode:G.mode,stepAt:G.stepAt,slip:G.slip,shout:G.shout,moved:G.moved,gave:G.gave,thud:G.thud,yank:G.yank,bonk:G.bonk,id:G.id,bit:G.bit,gulped:G.gulped,choked:G.choked,got:G.got,walk:G.walk||0},buck:G.buck?.t,ft:G.ft,n2:G.birds?.length||0,sp:G.splash===undefined?9:G.t-G.splash,t:G.t};
      if(!was){if(id==='fortune')snd('carnMystic');return}
      const go=was.ph!==ph;
      if(I.mash&&(id==='striker'&&(ph==='mash'||ph==='ready')||id==='hang'&&ph==='hang'))snd('carnMash',{r:G.rate});
      const ev=k=>G[k]!==undefined&&G[k]!==was.g[k],first=k=>G.last&&G.last!==was.hit&&(!k||k(G.last));
      if(ph==='ready'&&q.sec!==was.sec)snd('carnCount');if(was.ph==='ready'&&go)snd('carnGo');
      if(id==='bull'){if(G.buck&&G.buck.t>0.42&&!(was.buck>0.42))snd('carnBuck');if(G.buck&&!was.buck)snd('carnSnort');if(go&&ph==='fall')snd('carnFall')}
      else if(id==='cannon'){if(go&&ph==='load')snd('carnWind');if(go&&ph==='fuse')snd('carnFuse');if(go&&ph==='fly'){snd('carnBlast');o.rumble?.(500,1,1)}if(ev('ring'))snd('carnRingOn');if(go&&ph==='land')snd(G.last.id==='dirt'?'carnThump':G.last.id==='pool'?'carnSplash':'carnSpring')}
      else if(id==='tug'){if(ev('pulled'))snd(G.good>0?'carnHeave':'carnThud');if(G.mode!==was.g.mode&&G.mode==='heave')snd('carnRoar');if(go&&ph==='end')snd('carnSplat')}
      else if(id==='log'){if(ev('stepAt'))snd('carnStep');if(ev('slip'))snd('carnThud');if((ph==='fall'||ph==='win')&&G.ft>0.42&&!(was.ft>0.42))snd('carnSplash')}
      else if(id==='rope'){if(ev('shout'))snd('carnHey');if((G.birds?.length||0)>was.n2)snd('carnFlap');if(go&&ph==='fall')snd('carnFall');if(ph==='fall'&&G.ft>0.95&&!(was.ft>0.95))snd('carnSpring');if(ph==='go'&&(q.beat+=1)>44){q.beat=0;snd('carnCreak',{v:Math.abs(G.tilt)})}}
      else if(id==='pole'){if(I.mash&&ph==='go')snd('carnMash',{r:3});if(ev('moved'))snd('carnReach');if(ev('gave'))snd('carnSlip')}
      else if(id==='bumper'){if(ev('thud'))snd('carnBump',{v:Math.min(1,G.thud.v/6)});if(ph==='go'&&(q.beat+=1)>14){q.beat=0;snd('carnMotor')}}
      else if(id==='dunk'){if(go&&ph==='fly')snd('carnThrow');if(ev('yank'))snd('carnReach');if(first()){snd(G.last.hit?'carnRingOn':'carnThud');if(!G.last.hit)snd('carnJeer')}if(G.splash!==undefined&&G.t-G.splash>0.32&&!(was.sp>0.32))snd('carnSplash')}
      else if(id==='mole'){if(first(l=>l.kind!=='miss'))snd(G.last.pts?'carnSqueak':'carnClink');else if(first())snd('carnThud');if(ev('bonk')){snd('carnThump');o.rumble?.(250,1,0.6)}if(G.id>was.g.id)snd('carnPopUp')}
      else if(id==='eat'){if(ev('bit'))snd('carnMunch');if(ev('gulped'))snd('carnGulp');if(ev('choked'))snd('carnCough')}
      else if(id==='hall'){if(ev('got'))snd('carnShriek');if(Math.floor(G.walk/0.8)!==Math.floor(was.g.walk/0.8))snd('step');if(G.him?.on&&G.him.dist<4&&(q.beat+=1)>24+G.him.dist*14){q.beat=0;snd('carnBeat')}}
      else if(id==='range'){if(first()){snd('carnShot');const k=G.last.kind;if(k==='bell')snd('carnBell');else if(k!=='miss')snd(k==='steel'?'carnZing':k==='hood'?'carnThud':'carnTin');if(G.last.to&&k!=='bell')snd('carnZing')}}
      else if(id==='knives'){if(G.shot&&!was.shot)snd('carnThrow');if(first())snd({her:'carnYelp',knife:'carnClink',wood:'carnStick',gold:'carnStick'}[G.last.what]);if(first(l=>l.what==='gold'))snd('carnRingOn')}
      else if(id==='guess'){if(go&&ph==='say')snd('carnMutter');if(I.left||I.right)snd('carnPress');if(go&&ph==='tell')snd(G.last.won?'carnRingOn':'carnNone')}
      else if(id==='fortune'){if(go||G.t>1.4&&!(was.t>1.4)||G.t>2.8&&!(was.t>2.8))snd('carnMystic')}
      else if(id==='skee'){
        if(go&&ph==='power')snd('carnLock');if(go&&ph==='roll')snd('carnRoll');if(go&&ph==='board')snd('carnThud');if(ph==='board'&&q.tick>was.tick)snd('carnTock');
        if(G.last&&G.last!==was.hit)snd(G.last.pts?G.last.pts>=50?'carnRingOn':'carnHole':'carnThud');
      }else if(id==='darts'){
        if(G.shot&&!was.shot)snd('carnThrow',{v:0.6});if(G.last&&G.last!==was.hit)snd(G.last.hit?'carnPop':'carnThud');
        if(q.mult>was.mult)snd('carnRingOn');if(G.last&&G.last!==was.hit&&G.last.pts<0)snd('carnNone');
      }else if(id==='bottles'){
        if(go&&ph==='wind')snd('carnWind');if(q.strain&&(q.beat+=1)>7){q.beat=0;snd('carnCreak',{v:G.shake})}if(go&&ph==='fly')snd('carnThrow');
        if(G.last&&G.last!==was.hit)snd(G.last.falls.length?'carnClatter':G.last.hit?'carnClink':'carnThud');if(q.round>was.round)snd('carnRingOn');
      }else if(id==='rings'){
        if(go&&ph==='fly')snd('carnThrow');if(q.clink!==was.clink)snd('carnClink');if(q.leaned!==was.leaned)snd('carnReach');
        if(G.last&&G.last!==was.hit)snd(G.last.pts?'carnRingOn':'carnPlop');
      }else if(id==='pusher'){
        if(q.air>was.air)snd('carnPress');if(q.landed!==was.landed)snd('carnClink');if(q.gain!==was.gain)snd(G.gained>=5?'carnRingOn':'carnChink');
      }else if(id==='striker'){
        if(go&&ph==='swing')snd('carnSwing');
        if(go&&ph==='rise'){snd('carnThump');snd('carnRise',{d:0.6});o.rumble?.(220,0.8,0.6)}
        if(G.h>=1&&!was.rang)snd('carnBell');
      }else if(id==='ladder'){
        if(I.left||I.right)snd('carnPress');if((q.beat+=1)>38&&ph==='go'){q.beat=0;snd('carnCreak',{v:Math.abs(G.tilt)})}
        if(go&&ph==='fall')snd('carnFall');if(ph==='done'&&go&&G.p>=1)snd('carnBell');
      }else if(id==='ducks'){
        if(go&&ph==='fly')snd('carnThrow');
        if(G.last&&G.last!==was.hit){if(G.last.pts){snd('carnRingOn');snd('carnQuack')}else snd('carnPlop')}if(q.bite!==was.bite)snd('carnChomp');
      }else if(id==='hang'||id==='sack'){
        
        if(q.tickle&&!was.tickle)snd('carnGiggle');if(go&&ph==='fall')snd('carnFall');if(id==='sack'&&I.mash&&ph==='race')snd('carnHop');
      }else if(id==='claw'){
        if(ph==='move'&&(I.ax||I.ay)&&(q.beat+=1)>8){q.beat=0;snd('carnMotor')}
        if(go&&ph==='lift')snd('carnGrab');if(G.slipped&&!G.told){G.told=true;snd('carnSlip')}
      }else if(id==='pigs'){
        if(go&&ph==='race'){snd('carnGate');snd('carnOink')}
        if(ph==='race'&&G.first<0&&q.thump!==was.thump)snd('carnBeat');if(q.heard!==was.heard)snd(G.good?'carnHoller':'carnNone');
        if(ph==='race'&&(q.beat+=1)>9){q.beat=0;snd('carnHooves');if(Math.random()<0.07)snd('carnOink',{v:0.6})}
      }else if(id==='cups'){
        if(ph==='mix'&&G.at!==was.at)snd('carnCup',{r:G.round});if(go&&ph==='reveal')snd(G.right?'carnRingOn':'carnThud');if(ph==='pick'&&(I.left||I.right))snd('carnPress');
      }else if(id==='wall'){
        if(go&&ph==='reach')snd('carnReach');if(go&&ph==='charge')snd('carnWind');if(go&&ph==='leap')snd('carnHop');if(was.ph==='leap'&&ph==='hold')snd('carnGrab');
        if(go&&ph==='fall')snd('carnFall');if(ph==='fall'&&q.half&&!was.half)snd('carnRope');if(q.none&&!was.none)snd('carnThud');
      }
    }};
}
