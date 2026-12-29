# Palletizing Cell: calculations

All values are calculated. Nothing was measured on a real machine.

## Speeds

| Axis | Speed | Acceleration |
| --- | --- | --- |
| J1 column | 80 deg/s | 120 deg/s2 |
| J2 lift | 0.7 m/s | 1.5 m/s2 |
| J3 elbow | 120 deg/s | 180 deg/s2 |
| J4 wrist | 180 deg/s | 360 deg/s2 |

## Motors, gearboxes and brakes

| Axis | Motor | Gearbox | Brake |
| --- | --- | --- | --- |
| J1 column | 1.5 kW | 40:1 (160 Nm), then the ring 5.56:1 | 5 Nm |
| J2 lift | 2.2 kW | 40:1 (270 Nm) | 6 Nm |
| J3 elbow | 1.1 kW | RV-40E type 121:1 (412 Nm) | 3.5 Nm |
| J4 wrist | 0.4 kW | 100:1 (70 Nm) | 1 Nm |

To check again with the lower weight on the lift (176.8 kg instead of about 245 kg).

## Lift forces, standing still

- Everything on the lift: 176.8 kg x 9.81 = 1734 N
- Counterweight: 150.4 kg x 9.81 = 1475 N
- The motor holds the difference: about 260 N without a box

## Gripper

| Part | Value |
| --- | --- |
| Suction | 6 cups of 60 mm hold 680 N; 264 N needed |
| Side plates | 350 N per side, 820 N spring, 63 mm cylinder, 110 mm stroke, 3 mm rubber |
| Pallet clamps | 2 cylinders of 32 mm, 55 mm stroke, 100 N springs |
| Box stopper | 32 mm cylinder, 145 mm stroke, double acting |

## Kinematics

L1 = 800 mm, L2 = 850 mm. Zero position: arm stretched along +x, towards the pallet.

Forward:

- x = L1 cos(t1) + L2 cos(t1 + t3)
- y = L1 sin(t1) + L2 sin(t1 + t3)
- z = 340 + d2
- phi = t1 + t3 + t4

Inverse:

1. d2 = z - 340
2. cos(t3) = (x2 + y2 - L1^2 - L2^2) / (2 L1 L2), where x2 and y2 are x and y squared
3. t1 = atan2(y, x) - atan2(L2 sin(t3), L1 + L2 cos(t3))
4. t4 = phi - t1 - t3

Box 1 (1517, -270, 629 mm, 0 deg): t1 = -31.7 deg, d2 = 289 mm, t3 = 41.9 deg, t4 = -10.2 deg.

## Strength (Ansys Mechanical)

| Part | Bending at the gripper | Highest stress | Safety factor |
| --- | --- | --- | --- |
| Column, simplified | 0.24 mm | 6.8 MPa | 52 |
| Inner arm, aluminium | 0.29 mm | 7.0 MPa | 18 |
| Outer arm, joined | 0.21 mm | 5.6 MPa | 22 |
| Together | 0.74 mm (limit 1 mm) | | |
