function [theta1, d2, theta3, theta4] = robot_ik(x, y, z, phi, elbow)
% ROBOT_IK  Inverse kinematics of the 4-axis RPRR palletizing robot.
%   Inputs:  x, y, z of the suction cups [mm], phi gripper angle [deg]
%            elbow = +1 (default) or -1: the side the elbow bends to
%   Outputs: theta1, theta3, theta4 joint angles [deg], d2 lift [mm]
%   Same zero position as robot_fk: arm stretched along +x, towards the pallet.
if nargin < 5, elbow = 1; end
L1 = 800;    % inner arm [mm]
L2 = 850;    % outer arm [mm]
z0 = 340;    % height of the suction cups when the lift is at 0 [mm]

d2 = z - z0;                                               % 1. lift
c3 = (x^2 + y^2 - L1^2 - L2^2) / (2*L1*L2);                % 2. elbow, law of cosines
if abs(c3) > 1 + 1e-9
    error('robot_ik:reach','Out of reach: %.0f mm from the column, the arm reaches %d to %d mm.',hypot(x,y),L2-L1,L1+L2);
end
theta3 = elbow * acosd(max(-1,min(1,c3)));
theta1 = atan2d(y,x) - atan2d(L2*sind(theta3), L1 + L2*cosd(theta3));   % 3. column
theta1 = mod(theta1 + 260, 360) - 260;                     % same direction, inside -260..80
theta4 = mod(phi - theta1 - theta3 + 180, 360) - 180;      % 4. wrist, shortest turn

% joint limits of the 3D design
if theta1 > 80 + 1e-6 || d2 < -1e-6 || d2 > 1300 + 1e-6 || abs(theta3) > 110 + 1e-6
    error('robot_ik:limit','Joint limit: theta1 %.1f (-260..80), d2 %.0f (0..1300), theta3 %.1f (-110..110).',theta1,d2,theta3);
end
end
