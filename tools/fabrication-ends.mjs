export const fabricationBoreModes=['through','start','tip','both'];

export const fabricationBoreRadius=radius=>Math.max(.012,radius-Math.max(.025,radius*.24));
export const fabricationSocketDepth=radius=>Math.max(.035,radius*.55);

export function fabricationEndRequest(text){
  const elbows=/\b(?:right[ -]angl(?:e|ed)|90[ -]degree|elbow)\b/i.test(text);
  const through=/\b(?:open (?:passage|at both ends|both ends)|(?:both ends|ends) (?:are )?open|through[ -](?:bore|hole|passage)|hollow (?:pipe|tube|elbow))\b/i.test(text);
  const underside=/\b(?:open (?:underneath|below|at the bottom)|open[ -]bottom|bottom opening)\b/i.test(text);
  const lens=/\b(?:recessed (?:[a-z]+ ){0,2}(?:lenses|lens|insert|disc|disk)|lenses at both ends)\b/i.test(text);
  const rim=/\b(?:rims?|collars?)\b/i.test(text);
  return {elbows,through,underside,lens,rim};
}
