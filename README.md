# Palletizing Cell

[![CI](https://github.com/AbdelilahElghalem/palletizing-cell/actions/workflows/ci.yml/badge.svg)](https://github.com/AbdelilahElghalem/palletizing-cell/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)

A palletizing cell with a 4-axis SCARA-type robot, by Abdel-ilah El ghalem. The robot takes boxes of oil bottles from a conveyor, stacks 18 of them on a Euro pallet, and fetches the empty pallets by itself with the same gripper.

**Live animation:** https://abdelilahelghalem.github.io/palletizing-cell/

The public page is one `index.html`. Everything is inside the file, so it also runs offline: download it and open it.

![The palletizing cell: box conveyor, robot, pallet magazine and pallet conveyor](images/station.jpg)

## What the animation shows

1. **The robot:** it comes apart into its five assemblies, and each one is explained
2. **The station at work:** one full pallet, with a live map, the sensors, the program line by line, the four joints and the pneumatic circuit

Drag to look around, click a sensor to fly to it, click a program line to jump to it, and press space to pause.

![Control room with live station map, program and joint values](images/control-room.jpg)

## The design

| Cell | |
|---|---|
| Box | 330 × 250 × 285 mm, 12 kg (design for 15 kg) |
| Pallet | EPAL 800 × 1200 mm, 18 boxes in 3 layers of 6 |
| Time for one box | about 8.7 s, so about 6 boxes per minute (calculated) |

| Robot | |
|---|---|
| Type | 4 axes, RPRR: column turns, lift, elbow, wrist |
| Size | 2.8 m high, arm 800 + 850 mm |
| Weight on the lift | 177 kg, balanced by a 150 kg counterweight |
| Motors | 1.5 kW column, 2.2 kW lift, 1.1 kW elbow, 0.4 kW wrist |

![The five assemblies of the robot](images/assemblies.jpg)

| Gripper | Job |
|---|---|
| Six suction cups, 60 mm, in two circuits | hold the box from above |
| Two side plates with rubber | hold the box if the suction fails; a spring closes them, air opens them |
| Four swinging clamps | carry the empty pallets |

![The gripper takes a box from the conveyor](images/gripper.jpg)

| Sensors | Job |
|---|---|
| Two on the box conveyor | box ready to pick, and next box waiting |
| Two on the pallet conveyor | pallet in place, and full pallet at the exit |
| Two on the pallet magazine | empty pallets left, and time to refill |
| Vacuum and position switches | is the box really held, and are the clamps open or closed? |

![Pneumatic circuit while the robot carries a box](images/pneumatics.jpg)

## Strength and motion results

| Finite element test | Bending at the gripper | Safety factor (target 2) |
|---|---|---|
| Column, steel | 0.24 mm | 52 |
| Inner arm, aluminium | 0.29 mm | 18 |
| Outer arm, aluminium | 0.21 mm | 22 |
| Together | 0.74 mm (target 1 mm) | |

All with the arm at the top, stretched out, and a wet pallet of 30 kg.

**Column**, lying on its side

![Stress in the column](images/strength-column.jpg)

**Inner arm**

![Stress in the inner arm](images/strength-inner-arm.jpg)

**Outer arm**

![Stress in the outer arm](images/strength-outer-arm.jpg)

| Robot model in Simscape | Result |
|---|---|
| Position of the gripper against the formulas, 1501 points | same, 0.0000 mm difference |
| Inverse kinematics, all 18 boxes and the pick-up point | reached |
| Force to hold the lift still, empty gripper | 1734 N, of which the counterweight takes 1475 N |

## Good to know

This is a concept. Nothing has been built, and there is no controller program yet. The motion, the sensors and the pneumatic circuit in the animation follow a fixed schedule. They are not a physics simulation, and one box takes about 10.5 s there.

The strength results are estimated passes. Floor anchors, gearboxes, rails, the big bearing, welds and emergency stops were not tested. Friction, grip on cardboard and vacuum are typical values, not measured ones.

**The safety part is not finished.** The fence, the light curtain and the door switches are not shown, and a first check found problems that are still open. Have a qualified machine safety engineer check the design before you build anything.

## Suggested next steps

1. **Calculate the real robot path** with a box in Simscape, for the cycle time and the motor torques.
2. **Check the motors again.** They were chosen for a heavier arm, so the lift motor is probably too large.
3. **Give the side plates a middle position.** Between two boxes they may open only a few millimetres.
4. **Finish the safety part:** fence, light curtain, restart, and a new safety check.

## Checks

```sh
npm run build                # bundle src/ into index.html
npm test                     # boxes, stopper, stack, robot formulas, joint limits, program, sensors, strength
npm run test:perturb         # the stopper never goes down: the stopper check must fail
```

In MATLAB, `check_robot_ik` tests the formulas, and `check_robot_model` compares them with the Simscape model.

## Layout

| Path | Content |
|---|---|
| `index.html` | the generated page. Do not edit it by hand |
| `src/page.html` | page shell and styles |
| `src/js/10-logic.js` | timing, positions, robot formulas, program and sensors, also used by the tests |
| `src/js/20-live.js` | live station map, program, joints and sensor lamps |
| `src/js/30-air.js` | live pneumatic circuit |
| `src/js/40-app.js` | 3D view, the two parts and the controls |
| `src/data/geometry.json` | packed 3D parts and the motion schedule |
| `cad/` | the complete cell as a STEP file, for SolidWorks, Fusion and other CAD programs, and its design source |
| `matlab/` | robot model in Simscape, forward and inverse kinematics |
| `images/` | pictures of the cell and the results |
| `specs/` | calculations of speeds, motors, gripper and kinematics |
| `tests/` | the checks above and the strength results |
| `tools/build.mjs` | makes `index.html` |

## Development

```sh
npm ci                       # three.js and esbuild, only needed for the build
npm run build
npm test
```

Edit `src/`, run `npm run build`, and commit `index.html` together with the source change. CI fails if they do not match.

The Simscape model needs MATLAB with Simulink and Simscape Multibody. Open `matlab/palletizing_robot.slx` and press Run, or type `run_boxes`.

Built with the help of an AI assistant (Claude). Product names belong to their owners, and the models of bought parts are simplified. The strength pictures were made with Ansys Student.

See [CONTRIBUTING.md](CONTRIBUTING.md), [SECURITY.md](SECURITY.md), [CHANGELOG.md](CHANGELOG.md) and [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).
