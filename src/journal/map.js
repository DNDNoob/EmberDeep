// The Map tab: one sheet across both pages (maps/view.js). Its bookmark shows only once there is a place with a map that the player has
// been to (maps/index.js), so nothing hints at one before.
import {mapById} from './maps/index.js';
import {mountMap} from './maps/view.js';

export default {id:'map',name:'Map',order:25,
  visible:data=>!!data.maps?.length,
  blocks:()=>[],
  full:(host,api)=>mountMap(host,api,mapById(api.data.maps[0])),
};
