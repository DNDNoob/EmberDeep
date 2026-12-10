// The 14 ingredients found in the maze (and dropped by a few creatures): id, name, color, and where they turn up. The recipes that use them are on
// the tier-1 potion descriptors (src/items/potions/), the blends in src/potions.js.
export const INGREDIENTS = [
  {id: 'glowcap', name: 'Glowcap', col: [0.55, 1.0, 0.7], where: 'everywhere'},
  {id: 'moss', name: 'Cave Moss', col: [0.35, 0.7, 0.25], where: 'everywhere, most in mossy halls'},
  {id: 'ember', name: 'Ember Salt', col: [1.0, 0.45, 0.15], where: 'the Cinder Warrens'},
  {id: 'frost', name: 'Frost Lichen', col: [0.6, 0.85, 1.0], where: 'the Frostvault'},
  {id: 'bone', name: 'Bone Meal', col: [0.92, 0.88, 0.78], where: 'the Bone Galleries'},
  {id: 'rust', name: 'Rust Flakes', col: [0.65, 0.3, 0.12], where: 'the Rustworks'},
  {id: 'glimmer', name: 'Glimmer Crystal', col: [0.75, 0.45, 1.0], where: 'the Glimmer Veins'},
  {id: 'silk', name: 'Spider Silk', col: [0.95, 0.95, 0.95], where: 'dead ends'},
  {id: 'water', name: 'Still Water', col: [0.3, 0.55, 0.9], where: 'everywhere, most on wet floors'},
  {id: 'bat', name: 'Bat Wing', col: [0.3, 0.22, 0.25], where: 'anywhere, rare'},
  {id: 'shade', name: 'Shade Dust', col: [0.5, 0.3, 0.7], where: 'flash a shade'},
  {id: 'wisp', name: 'Wisp Essence', col: [0.4, 0.65, 1.0], where: 'flash a wisp'},
  {id: 'statue', name: 'Statue Chip', col: [0.7, 0.68, 0.62], where: 'flash a pale statue'},
  {id: 'pretzel', name: 'Pretzel Crumbs', col: [0.75, 0.45, 0.15], where: 'the Crunch Gremlin drops them'},
];
