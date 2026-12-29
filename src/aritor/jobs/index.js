// Every ready-made job and side quest, by id. Made jobs (the day's, the storyteller's) are data in the save, in the same shape.
import READY from './ready/index.js';
import QUESTS from './quests/index.js';

export const JOBS=[...QUESTS,...READY];
const BY=new Map(JOBS.map(j=>[j.id,j]));
export const jobDef=id=>BY.get(id)||null;
export {READY,QUESTS};
