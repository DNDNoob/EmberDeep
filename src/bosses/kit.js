// What every boss descriptor shares and that needs nothing from the game: the little state machine a boss runs on (a numbered state it
// stays in for t seconds, which the host counts down), two distances, and the shape of an open arena.

// put a boss in a state for t seconds
export function bSet(s,st,t){s.state=st;s.t=t||0}
export const bDist=(s,t)=>Math.hypot(t.x-s.x,t.z-s.z);
export const bAim=(s,t)=>Math.atan2(t.z-s.z,t.x-s.x);
// arena layouts (17 x 17: '#' a wall, 'o' a column, '.' open; you come in at the bottom, the way down is at the top): an open room with
// a column at each [x,y] given
export const B_OPEN=c=>{const L=[];for(let y=0;y<17;y++){let r='';for(let x=0;x<17;x++)r+=x===0||y===0||x===16||y===16?'#':c.some(q=>q[0]===x&&q[1]===y)?'o':'.';L.push(r)}return L};
