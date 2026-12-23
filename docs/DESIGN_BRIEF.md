# Design brief

- **Fantasy:** riding your own motorcycle through a railway town and out into the paddies.
- **Loop:** ride, find places or hit checkpoints, earn a medal, try another bike.
- **Look:** clear daylight, painted shopfronts with Bangla signs, wet green fields. Interface built like Bangladeshi highway signs: bottle green, white keyline, marigold for the main action.
- **Feel:** quick to lean, forgiving to correct. Mud and rain cut grip, the handbrake slides the rear.
- **Target:** 1280×720 at 45 fps or better on an Intel UHD 620 laptop, medium quality.

## Decisions

| Choice | Why |
| --- | --- |
| Custom fixed-step physics (120 Hz), not Rapier | A bike that balances itself is an arcade vehicle model. A rigid-body engine would add about 2 MB and still need this code on top. |
| Three.js directly, not React Three Fiber | One loop owns bike, traffic and camera in a fixed order. React draws only the interface. |
| Everything procedural | No model, texture or audio files, no licences, no service keys. |
| Traffic follows lanes and books junctions | Vehicles cannot cross paths, so collisions between them do not need solving. |
