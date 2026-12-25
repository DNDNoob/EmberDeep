// The Aritor dial: the dates it steps through and the sky at each. node tools/aritor_hours_test.mjs
import assert from 'node:assert/strict';
import {skyState,HOUR_NAMES} from '../src/aritor/hours.js';
import {dayNumber,quarterLine,QUARTER_MEANINGS,LARGE_YEAR} from '../src/aritor/agravosk-system.js';
import {drawnSizes,SUN_HALF} from '../src/aritor/hours.js';
import {OPENING} from '../src/aritor/config.js';

const a=skyState(0);
assert.equal(a.title,'17th day of Sufin, the winter month');   // the day after that month's eclipse
assert.equal(a.small,'the winter month of Dowan');
assert.equal(QUARTER_MEANINGS.length,4);
assert.equal(quarterLine(dayNumber({year:3854,month:0,day:1})),'Luvagad begins');
assert.equal(quarterLine(dayNumber({year:3854,month:2,between:1})),'in Dowan');
assert.match(a.year,/Fifty-Third Year/);
assert.deepEqual(a.date,OPENING);
assert.ok(a.sun.el>1.2&&a.sun.el<3.2,'sunset sun height '+a.sun.el);
assert.ok(Math.abs(a.sun.az-270)<3,'sunset in the west');
assert.equal(a.eclipse,0,'no eclipse at the arrival sunset');
assert.ok(a.shade>0.6&&a.shade<0.9,'Kalon still glows from yesterday: shades three quarters down, got '+a.shade);

const d=skyState(1),tomah=d.bodies.tomah.dir;
assert.equal(d.date.day,17);
assert.equal(d.sun.el,-7);
assert.ok(tomah[1]>Math.sin(2*Math.PI/180)&&tomah[1]<Math.sin(8*Math.PI/180)&&tomah[0]>0.9,'Tomah low in the east at dusk '+tomah);

const e=skyState(3);
assert.ok(e.eclipse>=0.98,'total eclipse');
assert.ok(e.sun.el>20,'by day');
assert.ok(e.winter&&e.date.day>=15&&e.date.day<=17);
assert.ok(e.shade>0.98,'shades fully down');

let was=null;
const t0=Date.now();
for(let i=0;i<40;i++){
  const s=skyState(i),n=dayNumber(s.date);
  assert.equal(s.hour,i%6);assert.equal(s.name,HOUR_NAMES[i%6]);
  if(was){
    assert.ok(s.t>was.t,'time moves on at step '+i);
    const turns=s.hour===3||s.hour===4;
    assert.equal(n!==dayNumber(was.date),turns,'the date turns over only with the day, step '+i);
    assert.ok(n>=dayNumber(was.date));
  }
  if(s.hour===3)assert.ok(s.winter&&s.eclipse>=0.98&&s.sun.el>20,'eclipse at step '+i);
  if(s.hour===4)assert.ok(!s.winter&&s.date.day===16&&s.sun.el>70,'summer midday at step '+i);
  if(s.hour===2)assert.ok(s.sun.el<-40&&s.gush===1);
  assert.ok(Math.abs(s.tide)<=0.6+1e-9);
  for(const b of Object.values(s.bodies)){assert.ok(Math.abs(Math.hypot(...b.dir)-1)<1e-6&&Math.abs(Math.hypot(...b.litDir)-1)<1e-6&&b.diamDeg>0)}
  was=s;
}
for(let i=0;i<8;i++){const s=skyState(i);console.log(i,s.name.padEnd(15),s.title.padEnd(40),'sun',s.sun.el.toFixed(1).padStart(6),'ecl',s.eclipse.toFixed(2),'glow',s.kalonGlow.toFixed(2),'shade',s.shade.toFixed(2),'tide',s.tide.toFixed(2),'tomah',(Math.asin(s.bodies.tomah.dir[1])*180/Math.PI).toFixed(0))}
// Kalon is drawn wider than Gado by the same measure as in the sky, at every step of two years, and hides it in the dark hour with room to spare
{let n=0,lo=9,hi=0,wedan=0;const end=skyState(0).t+2*LARGE_YEAR;
  for(let i=0;;i++){const s=skyState(i);if(s.t>end)break;const d=drawnSizes(s),r=d.kalon/d.gado;lo=Math.min(lo,r);hi=Math.max(hi,r);n++;
    assert.ok(r>=1.55&&r<=1.65,'ratio '+r+' at step '+i);assert.ok(d.gado>=SUN_HALF-1e-9&&d.gado<=SUN_HALF*1.6+1e-9);
    if(s.hour===3){assert.ok(d.kalon-d.gado>0.36*d.gado+0.15*d.gado,'Kalon covers Gado with a margin');if(s.date.month===7){wedan++;assert.match(s.small,/^The Wedan Eclipse\n/)}else assert.doesNotMatch(s.small,/Wedan Eclipse/)}}
  console.log('drawn Kalon/Gado over',n,'steps of two years:',lo.toFixed(3),'to',hi.toFixed(3),' Wedan eclipses',wedan)}
console.log('aritor hours ok ('+(Date.now()-t0)+' ms for 40 steps)');
