// The saved day of the city (docs/aritor-trade.md "One market, and the day goes on"): save 'ariDay', the city's day as one decimal number on
// the scale of skyState(...).t (hours.js). It only goes forward. The room's own load and save are handed in. Pure.
//   createClock({load,save}) -> {loadDay() -> the saved day, or null, saveDay(t) -> writes t unless a later or equal day is stored}
export const SAVE_KEY='ariDay';
const MOST_DAY=1e7;
// a saved day is untrusted: whatever is not a sensible number is no day
export const validTime=t=>typeof t==='number'&&Number.isFinite(t)&&t>=0&&t<MOST_DAY;

export function createClock({load=()=>null,save=()=>{}}={}){
  const loadDay=()=>{const t=load(SAVE_KEY,null);return validTime(t)?t:null};
  return {
    loadDay,
    saveDay(t){const was=loadDay();if(validTime(t)&&(was===null||t>was))save(SAVE_KEY,t)},
  };
}
