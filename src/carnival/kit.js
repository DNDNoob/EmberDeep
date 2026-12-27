// Two small things every carnival game's rules use.
/** How many of the ascending marks a number reaches: the usual 0-10 ticket ladder. */
export const ladder=(n,marks)=>{let k=0;while(k<marks.length&&n>=marks[k])k++;return k};
export const done=(G,tickets,line)=>{G.over=true;G.phase='done';G.tickets=tickets;G.line=line||''};
