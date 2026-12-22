# 10 · Loading experience and adaptive quality

**Status:** todo

## Acceptance criteria
- [ ] A branded, light loading state while the 3D chunk loads (no spinner), then the world fades in with the character dropping onto the island.
- [ ] Quality tiers (low, medium, high) chosen from device hints and a live frame-time monitor: shadows, DPR, foliage count, water detail.
- [ ] iOS Low Power Mode (detected via sustained low frame rate) drops to low tier.
- [ ] The 3D chunk size is recorded in the log, with a budget written here once measured.
- [ ] No long tasks over 200 ms after load on the Pixel 7 profile (Playwright trace).
