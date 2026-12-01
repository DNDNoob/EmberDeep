import assert from 'node:assert/strict';
import {creditResearch,newResearchArchive,readResearchArchive,researchMob} from '../src/mob-research.js';

const archive=newResearchArchive('legacy-run');
const {events,...legacy}=archive[0];
legacy.counts[6]=3;
legacy.photos=[{encounter:'1/0/0',depth:1,image:'data:image/jpeg;base64,AAAA'}];

for(const wire of [legacy,[legacy,archive[1]],[legacy,...archive.slice(1)]]){
  const research=readResearchArchive(wire)[0];
  assert.deepEqual(research.events,[]);
  assert.equal(research.counts[6],1);
  assert.ok(creditResearch(researchMob(0),research,'record',{kind:'sound',depth:1,time:2}));
  assert.equal(research.counts[6],2);
}
assert.equal(legacy.events,undefined);
assert.equal(legacy.counts[6],3);
console.log('Legacy research records can still earn recording credit.');
