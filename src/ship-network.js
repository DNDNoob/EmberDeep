const stages=['bunk','rising','ship','surface','hangar'];
const vector=(value,length)=>Array.isArray(value)&&value.length===length&&value.every(Number.isFinite);
const unit=value=>Number.isFinite(value)&&value>=0&&value<=1;

export function validShipPresence(pose){
  return pose&&stages.includes(pose.stage)&&vector([pose.x,pose.y,pose.z,pose.yaw,pose.pitch],5)&&
    Math.abs(pose.x)<410&&Math.abs(pose.y)<410&&Math.abs(pose.z)<410&&Math.abs(pose.yaw)<1e6&&Math.abs(pose.pitch)<=1.3&&
    Number.isInteger(pose.hearts)&&pose.hearts>=0&&pose.hearts<=3&&typeof pose.suited==='boolean'&&typeof pose.geared==='boolean';
}

export function validShipWorld(state){
  return state&&vector([state.elapsed,state.lateral,state.yaw,state.pitch,state.orbitClock],5)&&state.elapsed>=0&&state.elapsed<=180&&
    (state.robotPowered===undefined||typeof state.robotPowered==='boolean')&&
    Math.abs(state.lateral)<=3&&Math.abs(state.pitch)<=1.4&&state.orbitClock>=0&&unit(state.bayPressure)&&vector(state.position,3)&&
    state.gate&&unit(state.gate.open)&&Number.isFinite(state.gate.seconds)&&state.gate.seconds>=0&&state.gate.seconds<=4&&
    typeof state.gate.holder==='string'&&state.gate.holder.length<=80&&typeof state.gate.sealed==='boolean'&&
    Array.isArray(state.passed)&&state.passed.every(id=>typeof id==='string'&&id.length<=80)&&
    (!state.site||Number.isInteger(state.site.id)&&vector(state.site.position,3)&&vector([state.site.yaw,state.site.pitch],2))&&
    (!state.surface||['','landing','launching'].includes(state.surface.motion)&&unit(state.surface.progress))&&
    state.tablet&&typeof state.tablet.open==='boolean'&&typeof state.tablet.crewPage==='boolean'&&
    Number.isInteger(state.tablet.article)&&state.tablet.article>=-1&&state.tablet.article<6&&typeof state.tabletUser==='string'&&
    state.computer&&['log','scope','cargo','atmosphere','fuel','liftoff','launch','obera','hail'].includes(state.computer.mode)&&
    Number.isInteger(state.computer.calls)&&['scope','projected','queued'].every(key=>typeof state.computer[key]==='boolean');
}
