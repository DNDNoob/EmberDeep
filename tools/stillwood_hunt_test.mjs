import assert from 'node:assert/strict';
import {createFoxHunt,stepFoxHunt} from '../src/stillwood-hunt.js';

const patrol={x:0,z:0};
const open=()=>true;
const run=(hunt,prey,until)=>{
  const modes=new Set();
  for(let i=0;i<1080&&!until();i++){
    stepFoxHunt(hunt,1/60,patrol,prey(),open);
    modes.add(hunt.mode);
  }
  return modes;
};
for(const kind of ['red-squirrel','woodland-rabbit','bird']){
  const fox=createFoxHunt(0,0,0);
  let caught=0,fled=0;
  const p={key:{},kind,x:0,z:5.2,
    flee(){fled++;if(fled<20)p.z+=0.018},
    caught(){caught++}
  };
  const modes=run(fox,()=>[p],()=>caught===1);
  for(const mode of ['stalk','chase','pounce','rest'])assert.ok(modes.has(mode),kind+' '+mode);
  assert.ok(fled>0,kind+' reacts when chased');
  assert.equal(fox.catches,1,kind+' pounce');
}
const fox=createFoxHunt(0,0,0);
let airborne=false;
const bird={key:{},kind:'bird',x:0,z:5.4,flee(){airborne=true},caught(){assert.fail('fox caught a flying bird')}};
run(fox,()=>airborne?[]:[bird],()=>airborne&&fox.mode==='rest');
assert.equal(fox.mode,'rest');
assert.equal(fox.catches,0);
console.log('Still Wood fox hunts ok');
