// The invitation uses the game room. Accepted calls use a separate, two-member audio room.
export function createPhoneCalls({getPeer,peers,identity,send,makeCode,openRoom,voice,notice,changed}){
  let call=null,lastStatus='',deadline=0,mediaStarting=false,callRoom=null,remoteId=null,heard=false;
  const signal=(action,c=call)=>send(c.peer,{k:'phoneCall',id:c.id,action});
  const label=id=>getPeer(id)?.name||'Teammate';
  function hangup(message='',action='end'){
    if(!call)return;
    const c=call;
    call=null;lastStatus=message;deadline=0;
    if(action)signal(action,c);
    if(remoteId)voice.detach(remoteId);
    remoteId=null;heard=false;
    if(callRoom)callRoom.leave();
    callRoom=null;voice.disable();
    changed();
  }
  async function connect(c){
    c.state='connecting';deadline=performance.now()+25000;changed();
    mediaStarting=true;
    const started=await voice.enable('open');
    mediaStarting=false;
    if(call!==c){voice.disable();changed();return}
    if(!started){hangup('Microphone permission is needed for a voice call.');return}
    let room;
    try{room=openRoom(c.id)}catch{hangup('Could not open the voice connection.');return}
    callRoom=room;
    room.onPeerJoin=id=>{
      if(call!==c||remoteId)return;
      remoteId=id;room.addStream(voice.send,id);
    };
    room.onPeerStream=(stream,id)=>{
      if(call!==c||id!==remoteId)return;
      voice.attach(id,stream);
      voice.place(id,{gain:1,pan:0,muffle:false});
      heard=true;c.state='active';deadline=0;voice.transmit(true);changed();
    };
    room.onPeerLeave=id=>{if(id===remoteId)hangup('Call disconnected.')};
  }
  function action(type,id){
    if(type==='dial'&&!call&&!mediaStarting&&identity()&&getPeer(id)){
      call={id:makeCode()+makeCode()+makeCode(),peer:id,state:'outgoing'};
      deadline=performance.now()+30000;lastStatus='';signal('offer');changed();
    }else if(type==='accept'&&call?.state==='incoming'){
      signal('accept');connect(call);
    }else if(type==='decline'&&call?.state==='incoming')hangup('Call declined.','decline');
    else if(type==='end'&&call)hangup('Call ended.');
  }
  function receive(msg,from){
    if(typeof msg.id!=='string'||!/^[A-Z2-9]{18}$/.test(msg.id)||!getPeer(from)||!identity())return;
    if(msg.action==='offer'){
      if(call||mediaStarting){
        if(call?.peer===from&&call.state==='outgoing'&&identity()>from){
          hangup('',null);
        }else{send(from,{k:'phoneCall',id:msg.id,action:'busy'});return}
      }
      call={id:msg.id,peer:from,state:'incoming'};deadline=performance.now()+30000;
      notice('Incoming call from '+label(from));changed();return;
    }
    if(call?.id!==msg.id||call.peer!==from)return;
    if(msg.action==='accept'&&call.state==='outgoing')connect(call);
    else if(['decline','busy','end'].includes(msg.action))
      hangup(msg.action==='busy'?label(from)+' is busy.':msg.action==='decline'?'Call declined.':'Call ended.',null);
  }
  return {receive,action,
    get incoming(){return call?.state==='incoming'},
    get active(){return call?.state==='active'},
    get usingMic(){return !!call&&['connecting','active'].includes(call.state)},
    present(){
      if(!identity())return {status:'Join a multiplayer run to call teammates.',peers:[],actions:[]};
      if(!call){const list=mediaStarting?[]:peers();return {status:lastStatus||(list.length?'Choose a teammate to call.':'No teammates are connected.'),peers:list,actions:[]}}
      const name=label(call.peer);
      const status={incoming:'Incoming call from ',outgoing:'Calling ',connecting:'Connecting to ',active:'In call with '}[call.state]+name;
      return {status,peers:[],actions:call.state==='incoming'?[['Accept','accept'],['Decline','decline']]:
        [[heard?'End call':'Cancel','end']]};
    },
    tick(){if(call&&deadline&&performance.now()>=deadline)hangup('Call timed out.')},
    peerLeft(id){if(call?.peer===id)hangup('Teammate disconnected.',null)},
    reset(){if(call)hangup('',null);lastStatus=''}
  };
}
