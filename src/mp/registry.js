// The multiplayer message registry: every message kind that travels between players is declared here by the feature that owns it,
// instead of as a `case` in src/game.js. A feature file calls defineMessages(feature,{kind:{from,handle,...}}) once; game.js's mpRecv
// works out who sent the message and where we are, then hands it to handleMessage. Workflow and field list: docs/multiplayer.md.
//
// A definition declares:
//   from      who may send it, checked before the handler runs (a message that fails is dropped without a sound):
//               'host'  only the room's host (a snapshot, an order or a result the host decided; ctx.fromHost)
//               'peer'  only to the host, from any player (a request the host judges and answers; we must be the host, MP.host)
//               'any'   no rule here: every player's broadcast, or a message whose own rules the handler checks itself
//   handle(m,from,ctx)   runs the message. m is the wire object, from the sender's id. ctx is MP_CTX in game.js with the per-message
//                        values added: ctx.p (the sender's peer record), ctx.fromHost, ctx.inRun (we are in a run) and ctx.here
//                        (m.d is our floor). Everything else the handler needs from game.js is read from ctx, never imported
//   validate  optional (m)=>boolean, run after the from rule: false drops the message. For a shape check that does not belong in the body
//   liftQueue true: while this player rides the shared lift to the message's floor, keep it and replay it on landing (floor progress)
// The wire format is the message object itself ({k:kind,...fields}); a new field must stay optional so older clients still work.
const FROM=new Set(['any','host','peer']);
const MESSAGES=new Map();

export function defineMessages(feature,defs){
  for(const [kind,def] of Object.entries(defs)){
    if(!FROM.has(def.from))throw new Error(`message '${kind}' (${feature}): from must be 'any', 'host' or 'peer'`);
    if(typeof def.handle!=='function')throw new Error(`message '${kind}' (${feature}): handle(m,from,ctx) is required`);
    if(MESSAGES.has(kind))throw new Error(`message '${kind}' is defined twice (${MESSAGES.get(kind).feature} and ${feature})`);
    MESSAGES.set(kind,{kind,feature,from:def.from,validate:def.validate,liftQueue:!!def.liftQueue,handle:def.handle});
  }
}

/** Runs the handler for m.k. Returns false when the kind is unknown or the from/validate rule dropped it. */
export function handleMessage(m,from,ctx){
  const def=MESSAGES.get(m.k);
  if(!def)return false;
  if(def.from==='host'&&!ctx.fromHost)return false;
  if(def.from==='peer'&&!ctx.MP.host)return false;
  if(def.validate&&!def.validate(m))return false;
  def.handle(m,from,ctx);
  return true;
}

/** True when this kind of message is kept for replay while the player rides the lift down to its floor. */
export const queuedInLift=kind=>!!MESSAGES.get(kind)?.liftQueue;

/** Every registered kind, for tools: [{kind,feature,from,liftQueue}] in registration order. */
export const listMessages=()=>[...MESSAGES.values()].map(({kind,feature,from,liftQueue})=>({kind,feature,from,liftQueue}));
