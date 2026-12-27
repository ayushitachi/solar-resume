// The wormhole gate and what it runs on.

/** The fuel. Every world of the first system fills one cell with it, the first time someone lands there. */
export const FUEL = 'Hexalume';

export const GATE_WORDS = {
  /** `left` is how many cells are still empty. */
  empty: (left: number, all: number) =>
    left === all
      ? `The gate runs on ${FUEL}, and all ${all} of its cells are empty. Land on a world to fill one.`
      : `${all - left} of ${all} cells hold ${FUEL}. Land on ${left === 1 ? 'one more world' : `${left} more worlds`} to open the gate.`,
  full: `All of its cells are full of ${FUEL}, and the way is open.`,
  shut: `The gate is dark. It needs ${FUEL}, and you earn that by landing on all six worlds.`,
  arrived: 'The second system. Its worlds have no stories yet, so just explore. The gate behind you leads home.',
};
