export const bayPressureCycle=6;
export const cabinPressure=101.3;
export const breathableOxygen=20.9;
export const stationDesignation='Obera Post-Arcology Station - XY489';

export const hangarFuel=[
  {bay:'01',stock:'OFFLINE',access:'DEPOT UNRESPONSIVE'},
  {bay:'02',stock:'18%',access:'SERVICE ACCESS ONLY'},
  {bay:'03',stock:'EMPTY',access:'CURRENT BAY'},
  {bay:'04',stock:'76%',access:'TRANSFER ROUTE SEALED'},
  {bay:'05',stock:'UNKNOWN',access:'NO TELEMETRY'}
];

export function hangarAtmosphere(progress){
  return {
    status:progress===1?'BREATHABLE':progress>0?'PRESSURIZING':'VACUUM',
    pressure:(cabinPressure*progress).toFixed(1)+' kPa',
    oxygen:(progress>0?breathableOxygen:0).toFixed(1)+'% O₂'
  };
}
