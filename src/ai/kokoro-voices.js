/* ---------- Which Kokoro voice each NPC uses in the browser ----------
   Kokoro has fixed preset voices and can't copy or design one, so each speaker in tools/voice/voices.json gets the
   closest preset by hand: [voice, speed]. A speaker that isn't listed gets a steady pick by its name. */
export const KOKORO_VOICES={
  narrator:['bm_fable',1],keeper:['bm_george',0.9],ilse:['af_sarah',1.05],brakk:['am_onyx',0.92],pat:['am_puck',1.08],
  smith:['am_fenrir',0.9],brewer:['bm_lewis',0.95],salesman:['am_eric',1.15],crunch_gremlin:['am_echo',1.15],
  tickle_monster:['af_sky',1.12],granny:['bf_isabella',0.9],theater_teens:['af_nova',1.1],riddler:['bm_fable',0.82],
  honey_runner:['am_michael',0.9],ship_computer:['af_alloy',1],system_ai:['af_kore',1.02],boss_ratbag:['am_puck',1.15],boss_boogie:['am_liam',1.05],
  boss_gloop:['am_onyx',0.8],boss_dill:['am_adam',0.95],boss_tallow:['af_nicole',0.88],boss_mimic:['am_echo',1.1],
  boss_suckalot:['bm_daniel',0.95],boss_cuckoo:['af_jessica',1.15],boss_heart:['am_fenrir',0.78],
  walmart_shopper:['bf_emma',0.92],walmart_cashier:['af_river',0.95],dmv_intercom:['am_michael',1],dmv_clerk:['bm_lewis',0.85],
  birth_doctor:['am_liam',1.05],birth_nurse:['af_bella',1],ad_announcer:['am_puck',1.2],
  bazaar_scribe:['bm_daniel',0.95],bazaar_ossi:['af_aoede',1.08],bazaar_teb:['bm_lewis',0.88],bazaar_ketch:['bf_alice',0.95],
  bazaar_gravel:['am_fenrir',1],bazaar_vernon:['bm_daniel',0.85],
  bazaar_sabra:['bf_emma',0.9],bazaar_dorrin:['am_liam',1.08],
  bazaar_narrator:['bm_fable',0.95],bazaar_pib:['am_puck',1.18],bazaar_grukka:['am_onyx',0.9],bazaar_purrline:['af_nicole',0.9],bazaar_rosa:['af_bella',1.1],bazaar_quillon:['am_echo',1.15],bazaar_barley:['bm_george',0.8],bazaar_palm:['bm_fable',0.75],bazaar_pellam:['bm_lewis',0.8],
};
const SPARE=['am_michael','af_heart','bm_george','af_bella','am_adam','bf_emma','am_liam','af_kore'];
// Aritor's townspeople ('aritor:<id>', or 'aritor:f:<id>' / 'aritor:m:<id>' when it is known which voice fits): too many
// for the table or the voice server, so Kokoro alone speaks them, with a steady pick from the fitting half.
const HALF={
  f:['af_heart','af_bella','bf_emma','af_kore','af_sarah','af_nova','bf_isabella','af_river','bf_alice','af_aoede'],
  m:['am_michael','bm_george','am_adam','am_liam','am_fenrir','bm_lewis','bm_daniel','am_echo','am_eric','bm_fable'],
};
export const browserOnly=speaker=>String(speaker).startsWith('aritor:');
export function kokoroVoice(speaker){
  const s=String(speaker||'narrator');
  if(KOKORO_VOICES[s])return KOKORO_VOICES[s];
  let h=0;for(const c of s)h=(h*31+c.charCodeAt(0))>>>0;
  const list=HALF[/^aritor:([fm]):/.exec(s)?.[1]]||SPARE;
  return [list[h%list.length],1];
}
