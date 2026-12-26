// What a body needs besides its shapes: the space it fills, and which bones may pull on which skin.

// A leg never pulls on the skin of the other one.
const allow = (bone, x) => {
  if (bone < 3 || bone > 8) return 1;
  const side = bone % 2 ? x : -x;
  return side < -0.004 ? 1e-4 : 0.15 + 0.85 * Math.min(1, Math.max(0, side / 0.03));
};
// Which bone each one grows from.
const PERSON = [0, 0, 1, 0, 0, 3, 4, 5, 6, 1, 1, 9, 10, 0, 0, 1],
  BEAST = [0, 0, 1, 0, 0, 0, 0, 3, 4, 5, 6, 0],
  meet = (tree) => (a, b) =>
    tree[a] === b || tree[b] === a || (tree === PERSON && a > 12 && b > 12 && a < 15 && b < 15);
/** The room and the rules for a person, and for a four-legged animal. */
export const body = { allow, kin: meet(PERSON), lo: [-0.27, -0.02, -0.26], hi: [0.27, 1.05, 0.26] },
  beast = { kin: meet(BEAST), lo: [-0.36, -0.03, -0.62], hi: [0.36, 1.45, 1.0] };
