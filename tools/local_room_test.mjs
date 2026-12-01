import assert from 'node:assert/strict';
import {setTimeout as delay} from 'node:timers/promises';
import {openRoom,newRoomCode} from '../src/net.js';

const page=new EventTarget();
globalThis.addEventListener=page.addEventListener.bind(page);
globalThis.removeEventListener=page.removeEventListener.bind(page);

const code=newRoomCode();
const observer=openRoom(code,true);
const joins=[];
observer.onPeerJoin=id=>joins.push(id);
try{
  const leaving=openRoom(code,true);
  leaving.leave();
  leaving.leave();
  await delay(80);
  page.dispatchEvent(new Event('pagehide'));
  assert.deepEqual(joins,[]);
}finally{
  observer.leave();
}
console.log('Leaving a local room before its first announcement cancels the announcement.');
