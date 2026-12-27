// A crawler already made, put in a test page's save so that the Aritor room opens straight onto the beach instead of the threshold
// (docs/aritor.md "The threshold"). Every browser check that walks the city uses this one: await seedCrawler(page) before page.goto.
import {surprise,fillIn,cleanSelf,SELF_KEY} from '../src/aritor/self/self.js';
import {mulberry32} from '../src/lib/rng.js';

export async function seedCrawler(page,seed=1){
  const rng=mulberry32(seed),self=await fillIn(surprise(rng),{rng});
  self.made=true;self.at=1;
  if(!cleanSelf(self))throw new Error('the seeded crawler is not a whole one');
  await page.addInitScript(([key,value])=>localStorage.setItem('emberdeep.'+key,value),[SELF_KEY,JSON.stringify(self)]);
}
