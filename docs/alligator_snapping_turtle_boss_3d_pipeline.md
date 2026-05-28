# Alligator Snapping Turtle Boss 3D Pipeline

This document defines the production path for a commercial-style `alligator_snapping_turtle_boss` in this project.

## Goal

Build the boss with a true 3D source asset, then convert it into stable 2D game resources for the current Cocos 2D runtime.

Pipeline:

`true 3D model -> lighting/render setup -> layered 2D outputs -> Cocos skeleton/sequences -> config hookup -> preview verification`

## Runtime Constraint

The current game runtime does **not** use realtime 3D fish rendering.

The boss must enter the game as:

- layered PNG parts for pseudo-skeleton animation
- PNG swim sequence frames
- PNG die sequence frames
- PNG icon

So the 3D model is the **source of truth**, while the shipped game asset is still 2D.

## Stage 1: True 3D Asset Requirements

These parts should be true 3D and should not be faked with a single painted image:

- base model shape
- shell sculpt
- head and beak form
- neck volume
- tail form
- front and rear limbs
- materials and roughness response
- final lighting reference poses

### Modeling Notes

Target silhouette:

- low, broad, heavy body
- oversized hooked head
- thick armored shell
- shell spikes/ridges readable at small size
- short but heavy tail
- thick front limbs with weight-bearing feel

Avoid:

- cartoon baby proportions
- crocodile-like long body
- turtle shell that reads too smooth or generic
- tiny head relative to shell

## Stage 2: Material Requirements

Required material breakup:

- shell top: dark olive-brown to muddy bronze, hard reflective peaks
- shell underside edge: darker shadow band
- skin: rough reptile folds, lower gloss than shell
- claws: brighter sharp highlights
- mouth/beak: darker, worn, predatory
- optional eye accent: subtle warm red or amber

Avoid:

- plastic toy gloss
- flat matte shell
- saturated fantasy colors in the base version
- noisy high-frequency dirt that breaks silhouette

## Stage 3: Render Setup

Use one stable production render rig for all outputs.

### Camera

- side view only
- facing right
- full body visible
- slight forward motion pose
- no top-down angle
- no dramatic perspective distortion

### Lighting

- strong readable key light from upper front
- cool rim from back/top
- controlled shadow under shell volume
- no environment reflections
- no ground plane shadow baked into final shipping sprites

### Background

Use flat chroma background for extraction only:

- pale cyan or green
- no gradient
- no floor
- no vignette
- no particles

## Stage 4: Required 3D Output Renders

Render these from the true 3D asset before game integration.

### Primary source renders

- `main_side.png`
- `bite_pose.png`
- `rage_pose.png`
- `icon_pose.png`

### Layer extraction renders

These should match the same camera and canvas:

- `body.png`
- `head.png`
- `tail.png`
- `front_leg.png`
- `rear_leg.png`
- optional `shell_spikes.png`

### Sequence renders

- `swim_01..06.png`
- `die_01..05.png`
- optional `hit_01..03.png`

## Stage 5: What Must Become 2D

These are the assets that actually go into this repo:

- `assets/resources/sprites/fish/ai/alligator_snapping_turtle_boss/skeleton/*.png`
- `assets/resources/sprites/fish/ai/alligator_snapping_turtle_boss/swim/*.png`
- `assets/resources/sprites/fish/ai/alligator_snapping_turtle_boss/die/*.png`
- `assets/resources/ui/icon/fish/ai/fish_alligator_snapping_turtle_boss_icon.png`

## Stage 6: Cocos Skeleton Layout

Minimum acceptable first pass:

- `body`
- `head`
- `tail`

Commercial target pass:

- `body`
- `head`
- `tail`
- `front_leg`
- `rear_leg`
- optional `shell_spikes`

### Motion Design

This boss should **not** move like a shark.

Desired motion:

- slow body heave
- neck thrust / retract
- small tail drag
- front-leg weight pulse
- rear-leg push support
- occasional short armored lunge

Avoid:

- wide fish-like tail swing
- fast side-to-side wiggle
- jelly-like full-body bend

## Stage 7: Project Integration Targets

Files already prepared in this repo for the current sample boss:

- `buyudaren/assets/resources/config/fish.json`
- `buyudaren/assets/resources/config/boss_phases.json`
- `buyudaren/assets/resources/config/scene_themes.json`
- `buyudaren/assets/resources/config/spawn_waves.json`
- `buyudaren/assets/resources/config/ui.json`
- `buyudaren/assets/scripts/game/FishController.ts`

The current runtime already supports:

- skeleton parts
- head pivot
- tail pivot
- custom `motionProfile`

So the next production improvement should focus on **better source asset quality**, not replacing the runtime.

## Stage 8: File Naming Standard

Use this naming scheme:

```text
alligator_snapping_turtle_boss_master.glb
alligator_snapping_turtle_boss_main_side.png
alligator_snapping_turtle_boss_bite_pose.png
alligator_snapping_turtle_boss_rage_pose.png
alligator_snapping_turtle_boss_icon_pose.png

body.png
head.png
tail.png
front_leg.png
rear_leg.png
shell_spikes.png

fish_alligator_snapping_turtle_boss_swim_01.png
fish_alligator_snapping_turtle_boss_swim_02.png
...
fish_alligator_snapping_turtle_boss_die_01.png
...
fish_alligator_snapping_turtle_boss_icon.png
```

## Stage 9: Acceptance Gates

Do not treat the asset as final until all of these pass:

- source silhouette is readable on dark and bright backgrounds
- no baked floor shadow remains
- body/head/tail connection does not gap during motion
- head thrust reads as bite pressure, not head wobble
- tail motion is small and heavy
- no piece looks detached or sticker-like
- icon matches in-game boss identity
- `npm run check` passes
- local preview shows the boss in map 1

## Stage 10: Recommended Immediate Next Task

The best next execution step is:

1. Build or import a true 3D `alligator_snapping_turtle_boss` source model.
2. Render one clean `main_side.png` with no floor shadow.
3. Export matching `body/head/tail/front_leg/rear_leg` layer renders.
4. Replace the current image-derived sample assets with these rendered outputs.
5. Extend `FishController.ts` one more step so front and rear legs can pulse separately under the existing `armored` motion profile.

## Definition Of Done

The boss is done when:

- the source asset is true 3D
- the game asset is clean 2D
- the movement reads heavy and armored
- the boss is visible and believable in `reef_day`
- the current sample placeholder feel is gone
