// The Delver's head and cloak trim, shared by the avatar (player.js), the mirror portrait (rigs.js) and the jacket preview: the face shape, hair, beard,
// tattoo and accessory choices of src/player-appearance.js. Moved here unchanged from src/game.js. ctx is AVATAR_CTX (see src/avatars/index.js).
import {appearanceChoice,appearanceField} from '../player-appearance.js';

/** The color a look picks for a field (cloak, skin, hairColor, eyes, trim), or null when the field has no color for that choice (the default cloak). */
export const appearanceColor=(look,field)=>field.colors[appearanceChoice(look,field)];
export function playerHead(ctx,H,look,skin,cloak,cloakD,blink){
  const {ball,seg,slab,face,rX}=ctx;
  const {face:shape,hair:hairStyle,hairColor,beard:facialHair,tattoo:ink,eyes,accessory}=appearanceField;
  const scales=shape.scales[appearanceChoice(look,shape)];
  const head=scales===shape.scales[0]?H:{p:H.p,R:H.R.map((value,i)=>value*scales[i%3])};
  const hair=appearanceChoice(look,hairStyle),color=appearanceColor(look,hairColor);
  face(head,{skin,blink,iris:appearanceColor(look,eyes),brow:color,browH:0.006,eyeS:1.1,ears:hair!==0,
    nose:[0.012,0.013,0.011],mouth:[0.6,0.32,0.3],mouthW:0.022});
  if(hair===0){
    ball(head,[-0.03,0.1,0],[0.088,0.1,0.094],cloak);
    ball(head,[-0.05,0.04,0],[0.07,0.07,0.09],cloakD,true);
  }else if(hair!==4){
    ball(head,[-0.024,0.111,0],[0.068,0.075,0.083],color);
    ball(head,[0.009,0.155,0],[0.071,0.037,0.082],color);
    if(hair===2){
      ball(head,[0.033,0.177,-0.018],[0.055,0.039,0.065],color);
      ball(head,[0.05,0.151,0.047],[0.022,0.033,0.027],color,true);
    }
    if(hair===3)for(const side of [-1,1]){
      for(let i=0;i<6;i++)ball(head,[0.007+0.005*(i%2),0.109-i*0.026,side*(0.073+0.004*(i%2))],
        [0.019,0.023,0.019],color,true);
      ball(head,[0.007,-0.027,side*0.075],[0.014,0.009,0.014],cloak,true);
    }
  }
  const beard=appearanceChoice(look,facialHair);
  if(beard===1)ball(head,[0.052,0.026,0],[0.029,0.021,0.056],color,true);
  if(beard===2||beard===3)for(const side of [-1,1]){
    seg(head,[0.089,0.047,0],[0.073,0.035,side*0.035],0.008,0.004,color);
  }
  if(beard===3)ball(head,[0.05,0.011,0],[0.039,0.038,0.061],color);
  if(beard===4)ball(head,[0.075,0.013,0],[0.019,0.027,0.026],color,true);
  const tattoo=appearanceChoice(look,ink),pigment=[0.045,0.16,0.18,1];
  if(tattoo===1){
    seg(head,[0.079,0.064,-0.039],[0.068,0.049,-0.05],0.003,0.0025,pigment);
    seg(head,[0.073,0.063,-0.049],[0.062,0.049,-0.058],0.003,0.0025,pigment);
  }
  if(tattoo===2)slab(head,[0.074,0.058,-0.044],[0.006,0.016,0.016],pigment,rX(Math.PI/4));
  if(tattoo===3)for(let i=0;i<3;i++)ball(head,[0.078-i*0.005,0.059,-0.036-i*0.009],0.0035,pigment,true);
  const adornment=appearanceChoice(look,accessory),gold=[0.69,0.49,0.25,4],dark=[0.08,0.055,0.035,3];
  if(adornment===1){
    for(const side of [-1,1]){
      const z=side*.039;
      for(let i=0;i<8;i++){
        const a=i*Math.PI/4,b=a+Math.PI/4;
        seg(head,[.096,.088+Math.cos(a)*.026,z+Math.sin(a)*.028],[.096,.088+Math.cos(b)*.026,z+Math.sin(b)*.028],.0024,.0024,gold);
      }
      seg(head,[.096,.089,side*.067],[-.019,.09,side*.083],.0025,.002,gold);
    }
    seg(head,[.098,.092,-.012],[.098,.092,.012],.0025,.0025,gold);
  }else if(adornment===2){
    ball(head,[.085,.102,-.039],[.015,.026,.031],dark,true);
    seg(head,[.084,.119,-.052],[-.025,.129,-.087],.004,.004,dark);
    seg(head,[.090,.096,-.012],[.069,.084,.054],.004,.004,dark);
  }else if(adornment===3)for(const side of [-1,1]){
    for(let i=0;i<8;i++){
      const a=i*Math.PI/4,b=a+Math.PI/4;
      seg(head,[.003+Math.sin(a)*.012,.057+Math.cos(a)*.015,side*.087],[.003+Math.sin(b)*.012,.057+Math.cos(b)*.015,side*.087],.003,.003,gold);
    }
  }
}
export function playerCloakTrim(ctx,frame,v,look){
  const {seg,ball}=ctx;
  const trim=appearanceColor(look,appearanceField.trim);
  if(!trim)return;
  for(const side of [-1,1])seg(frame,v(.057,.243,side*.045),v(.068,.106,side*.066),.009,.006,trim);
  ball(frame,v(.072,.196,0),v(.016,.018,.019),trim,true);
}
