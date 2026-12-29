# Handover: Cornerfold drives more kindly

For whoever next has main. Rebase this branch, merge it, and delete this file.

- **Why:** Cameron liked the kart game but found the driving "kind of hard" (Dec 22).
- **What a player notices:** drifts hold the bend instead of cutting into the grass, the road nudges a kart back from its edge, and small slides or taps make small turns.
- **Files:** only `src/games/racer/` and its tests. Nothing else to connect. The reviewer's keyboard finding was already fixed on main.
- **Measured** with stand-in players who react late and wobble: a beginner spent 19 to 27% of a race off the road, and now 3 to 8%. Bumps into the edge went from 6 to 10 a race to about 1 or none. Steering alone still can't win gold, and holding full lock still hits the edge.
- **Medals:** gold and silver are a little quicker, because everyone is. Bronze is unchanged. Best laps already saved still count.
- **Cameron tried it on Dec 28 and said it "feels right".** No need to ask again. The strength of the help is `DRIFT_HELP` in `sim.ts`.
