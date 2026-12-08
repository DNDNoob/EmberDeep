// Sound table: the lift and the stairs. A sound is a list of steps t(freq,dur,type,vol,when,slide,pan) / n(dur,vol,freq,q,when), or a function (play,opts) for
// sounds that read parameters. Add yours here or in the file for your feature (docs/sound.md); names are unique across src/sfx/.

export const LIFT={
  descend:({tone})=>{[440,330,247,165].forEach((f,i)=>tone(f,0.6,'triangle',0.14,i*0.12))},
};
