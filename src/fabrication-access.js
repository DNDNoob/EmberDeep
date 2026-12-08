import {FABRICATION_API,FABRICATION_PAGES_URL} from './fabrication-protocol.js';

const digestPattern=/^[a-f0-9]{64}$/;
const hex=bytes=>Array.from(new Uint8Array(bytes),byte=>byte.toString(16).padStart(2,'0')).join('');
let accessHeaders,accessOrigin;
export function fetchFabrication(path,options){
  if(!accessHeaders)return fetch(FABRICATION_API+path,options);
  const headers=new Headers(options?.headers);
  for(const [name,value] of Object.entries(accessHeaders))headers.set(name,value);
  const crossOrigin=accessOrigin?{credentials:'omit',redirect:'error'}:{};
  return fetch((accessOrigin||'')+FABRICATION_API+path,{...options,...crossOrigin,headers});
}

export function createHostedFabricationClient({roomInfo,send,inviteChanged,accessChanged}){
  const pages=new URL(FABRICATION_PAGES_URL);
  const onPages=location.origin===pages.origin&&location.pathname.startsWith(pages.pathname);
  let publicOrigin,inviteUrl,guestPage=onPages,host,guest,keyRoom,keyHost;
  const sendRoomState=(state,keepalive=false)=>fetchFabrication('/host-room',{
    method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(state),keepalive,
  });
  const roster=new Map();
  function clearGuest(){
    const hadAccess=guest?.admitted;
    guest=null;keyRoom=null;keyHost=null;
    if(guestPage)accessHeaders=null;
    accessOrigin=null;
    if(hadAccess)accessChanged();
  }
  function clearHost(){
    if(!host)return;
    const {id}=host;
    host=null;roster.clear();accessHeaders=null;
    void sendRoomState({id,end:true},true).catch(()=>{});
  }
  function syncHost(info){
    if(!host||host.room!==info.room){
      clearHost();
      host={id:hex(crypto.getRandomValues(new Uint8Array(16))),room:info.room,code:info.code,pending:false,dirty:true,next:0};
      accessHeaders={'X-EmberDeep-Room':info.code};
    }
    const session=host;
    if(session.pending||(!session.dirty&&performance.now()<session.next))return;
    const allowed=new Set(info.peers);
    const members=[];
    for(const [peer,digest] of roster){
      if(allowed.has(peer))members.push({peer,digest});
      else roster.delete(peer);
    }
    session.pending=true;session.dirty=false;session.next=performance.now()+3000;
    void sendRoomState({id:session.id,code:session.code,members}).then(response=>{
      if(response.ok&&host===session){
        for(const {peer,digest} of members)send({k:'fabricationRoomReady',digest,code:session.code,origin:publicOrigin},peer);
      }
    }).catch(()=>{}).finally(()=>{
      session.pending=false;
      if(host===session&&session.dirty)tick();
    });
  }
  function syncGuest(info){
    if(!info.hostId||!info.room){clearGuest();return}
    if(keyRoom!==info.room||keyHost!==info.hostId){
      clearGuest();
      keyRoom=info.room;keyHost=info.hostId;
      const session={room:info.room,hostId:info.hostId,proof:hex(crypto.getRandomValues(new Uint8Array(32))),next:0,admitted:false};
      guest=session;
      if(!onPages)accessHeaders={'X-EmberDeep-Room':info.code,'X-EmberDeep-Proof':session.proof};
      void crypto.subtle.digest('SHA-256',new TextEncoder().encode(session.proof)).then(digest=>{
        if(guest!==session)return;
        session.digest=hex(digest);tick();
      }).catch(()=>clearGuest());
    }
    if(guest?.digest&&performance.now()>=guest.next){
      guest.next=performance.now()+3000;
      send({k:'fabricationRoomProof',digest:guest.digest},info.hostId);
    }
  }
  function tick(){
    const info=roomInfo();
    if(publicOrigin&&info.room&&info.ownHost&&!info.local)syncHost(info);
    else clearHost();
    if(guestPage)syncGuest(info);
  }
  if(!onPages)void fetchFabrication('/status').then(response=>response.ok?response.json():null).then(config=>{
    if(!config)return;
    publicOrigin=config.shareOrigin;guestPage=config.hostRoomRequired===true;
    inviteUrl=config.pagesUrl||publicOrigin;
    if(publicOrigin)inviteChanged();
    tick();
  }).catch(()=>{});
  const timer=setInterval(tick,2200);
  addEventListener('pagehide',()=>{clearInterval(timer);clearHost();clearGuest()});
  return {
    get inviteOrigin(){return inviteUrl},
    tick,
    leave(){clearHost();clearGuest()},
    peerLeft(peer){
      if(roster.delete(peer)&&host){host.dirty=true;tick()}
      if(guest?.hostId===peer)clearGuest();
    },
    receive(message,peer){
      const info=roomInfo();
      if(message.k==='fabricationRoomProof'){
        if(!host||!info.ownHost||!info.peers.includes(peer)||!digestPattern.test(message.digest||'')||
          (roster.size>=24&&!roster.has(peer)))return;
        if(roster.get(peer)!==message.digest){
          roster.set(peer,message.digest);host.dirty=true;tick();
        }
      }else if(message.k==='fabricationRoomReady'&&guest&&peer===info.hostId&&message.digest===guest.digest&&!guest.admitted){
        if(onPages){
          if(message.code!==info.code||guest.room!==info.room||typeof message.origin!=='string')return;
          const endpoint=URL.parse(message.origin);
          if(!endpoint||endpoint.protocol!=='https:'||endpoint.origin!==message.origin||endpoint.origin===pages.origin)return;
          accessOrigin=endpoint.origin;
          accessHeaders={'X-EmberDeep-Room':info.code,'X-EmberDeep-Proof':guest.proof};
        }
        guest.admitted=true;accessChanged();
      }
    },
  };
}
