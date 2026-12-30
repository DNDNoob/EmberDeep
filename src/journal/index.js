// The journal's tab registry: one file per tab in this folder, like the HUD panels in src/hud/. See docs/journal.md.
//
// A tab ({...} default export) declares:
//   id, name      unique id and the word on its bookmark
//   order         tab order, ascending (leave gaps)
//   visible(data) true when the bookmark should be there; data is journalData() (data.js), and data.scope says what is shown (scope.js)
//   blocks(data)  an array of small HTML strings, every dynamic string escaped; the book flows them into pages and never cuts one
//   mount(el,api) optional: called for each block's element, to add fields and buttons
import you from './you.js';
import quests from './quests.js';
import people from './people.js';
import reputation from './reputation.js';
import trade from './trade.js';
import discoveries from './discoveries.js';
import notes from './notes.js';
import map from './map.js';
import nature from './nature.js';
import news from './news.js';
import talks from './talks.js';

export const JOURNAL_TABS=[you,quests,map,people,talks,nature,reputation,news,trade,discoveries,notes].sort((a,b)=>a.order-b.order);
export {journalData,cleanNotes,NOTES_KEY} from './data.js';
export {createJournal} from './book.js';
export {SCOPES,SHOWN} from './scope.js';
