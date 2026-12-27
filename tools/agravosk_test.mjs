// Checks the Agravosk math against Andrew's notes. In the repo: put agravosk-system.js in src/aritor/ and run node tools/agravosk_test.mjs.
import * as A from '../src/aritor/agravosk-system.js';
let fails=0; const ok=(c,msg)=>{if(!c){fails++;console.log('FAIL',msg)}};
const S=A.summary();
ok(Math.abs(S.kalonVsMoon-1.92)<0.1,'Kalon is about twice the Moon');
ok(S.kalonVsGado>1,'Kalon covers Gado fully at an eclipse');
ok(Math.abs(S.sunlightVsEarth-1)<0.05,'Ari gets Earth-like sunlight');
ok(Math.abs(S.reluctanceMinutesPerYear-32.5)<1,"Kalon's Reluctance is about half an hour a year");
const y=3853, t=A.dayNumber({year:y,month:3,day:32});
ok(A.dateLine(t+1)==='The 1st of Yad Jadan','32 Sufin is followed by 1 Yad');
ok(A.yearLine(3854).startsWith('In the Third Millennium, Eighth Century, and Fifty-Fourth Year'),'year line matches the books');
for(let m=1;m<8;m+=2){
  let best=[1e9,0];
  for(let d=10;d<=22;d++)for(let h=0;h<1;h+=1/96){const tt=A.dayNumber({year:y,month:m,day:d})+h;const v=A.skyAt(tt).kalon.fromGadoDeg;if(v<best[0])best=[v,tt];}
  const day=A.dateOf(best[1]).day; ok(day>=15&&day<=17,A.MONTHS[m]+' eclipse falls mid-month (day '+day+')');
}
const tq=q=>A.dayNumber({year:y,month:2*q,day:32})+1;
ok(Math.abs(A.skyAt(tq(0)).tomah.fromGadoDeg-90)<20,'Tomah 90 deg from Gado in the first quarter');
ok(A.skyAt(tq(1)).tomah.fromGadoDeg>150,'Tomah opposite Gado in the second quarter (Year of Light)');
ok(A.skyAt(tq(3)).tomah.fromGadoDeg<30,'Tomah near Gado in the fourth quarter (no charging)');
ok(A.skyAt(A.dayNumber({year:y,month:2,day:16})+0.5).kalon.lit>0.99,'Kalon is full mid-summer');
let bad=0;for(let d=-5000;d<5000;d++){const D=A.dateOf(d);if(D.month!==undefined&&A.dayNumber(D)!==d)bad++;} ok(bad===0,'calendar round trip');
console.log(fails?fails+' failed':'all Agravosk checks pass');
process.exit(fails?1:0);
