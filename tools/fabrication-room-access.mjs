import {createHash} from 'node:crypto';

const digestPattern=/^[a-f0-9]{64}$/;
const sessionPattern=/^[a-f0-9]{32}$/;
const leaseMs=15000;

export function createFabricationRoomAccess(){
  const retired=new Set();
  let room,timer;
  function end(id){
    if(!sessionPattern.test(id||''))return false;
    if(retired.size>=128)retired.delete(retired.values().next().value);
    retired.add(id);
    if(room?.id===id){
      clearTimeout(timer);
      for(const member of room.members.values())member.controller.abort();
      room=null;
    }
    return true;
  }
  function sync({id,code,members}={}){
    if(!sessionPattern.test(id||'')||!(/^[A-Z0-9]{6,8}$/).test(code||'')||retired.has(id)||
      !Array.isArray(members)||members.length>24||
      !members.every(member=>typeof member?.peer==='string'&&/^[\w-]{1,128}$/.test(member.peer)&&digestPattern.test(member.digest))||
      new Set(members.map(member=>member.peer)).size!==members.length||
      new Set(members.map(member=>member.digest)).size!==members.length)return false;
    if(room&&room.id!==id)end(room.id);
    if(room&&room.code!==code)return false;
    const previous=room?.members??new Map();
    const active=new Map();
    for(const {peer,digest} of members){
      const old=previous.get(digest);
      if(old?.peer===peer)active.set(digest,old);
      else active.set(digest,{peer,roomId:id,controller:new AbortController()});
    }
    for(const [digest,member] of previous){
      if(active.get(digest)!==member)member.controller.abort();
    }
    const assets=room?.assets??new Set();
    room={id,code,members:active,assets,until:Date.now()+leaseMs};
    clearTimeout(timer);
    timer=setTimeout(()=>{
      // Retirement is reserved for explicit departures, so a restored host can renew a lease.
      if(room?.id===id){
        for(const member of room.members.values())member.controller.abort();
        room.members.clear();
      }
    },leaseMs).unref();
    return true;
  }
  function authorize(proof,code){
    if(!room||room.until<=Date.now()||room.code!==code||!digestPattern.test(proof||''))return null;
    return room.members.get(createHash('sha256').update(proof).digest('hex'))??null;
  }
  function remember(id,asset){
    if(room?.id!==id)return;
    if(room.assets.size>=1024)room.assets.delete(room.assets.values().next().value);
    room.assets.add(asset);
  }
  return {sync,end,authorize,remember,
    activeId:code=>room&&room.code===code?room.id:null,
    hasAsset:(id,asset)=>room?.id===id&&room.assets.has(asset),
    close(){if(room)end(room.id)}};
}
