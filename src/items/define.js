// Small helpers shared by item descriptors.
// A weapon's path levels L[0..4]: how many ranks the player has in each of its five paths (missing = 0).
export const lv = (L, i) => L[i] | 0;
