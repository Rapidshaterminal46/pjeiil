export interface SeededRandom {
  next(): number;
  nextSigned(): number;
}

export const createSeededRandom = (seed: number): SeededRandom => {
  if (!Number.isSafeInteger(seed)) {
    throw new Error("seed must be a safe integer.");
  }

  let state = seed >>> 0;
  const next = (): number => {
    state = (state + 0x6d2b79f5) | 0;
    let value = state;
    value = Math.imul(value ^ (value >>> 15), value | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    return ((value ^ (value >>> 14)) >>> 0) / 4_294_967_296;
  };

  return {
    next,
    nextSigned: () => next() * 2 - 1,
  };
};
