/**
 * Feature switches for staged roll-out. Turn a feature on with an env var once it exists for real.
 * - replays: video replays from the FlyBY camera. Off in v1 (no replay capture yet).
 */
export const features = {
  get replays() { return process.env.FEATURE_REPLAYS === "true"; },
};
