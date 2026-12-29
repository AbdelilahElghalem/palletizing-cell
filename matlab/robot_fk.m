function [x, y, z, phi] = robot_fk(theta1, d2, theta3, theta4)
% ROBOT_FK  Forward kinematics of the 4-axis RPRR palletizing robot.
%   Inputs:  theta1, theta3, theta4 joint angles [deg], d2 lift [mm]
%   Outputs: x, y, z of the suction cups (TCP) [mm], phi gripper angle [deg]
%   Zero position: arm stretched along +x, towards the pallet.
L1 = 800;    % inner arm [mm]
L2 = 850;    % outer arm [mm]
z0 = 340;    % height of the suction cups when the lift is at 0 [mm]
x   = L1*cosd(theta1) + L2*cosd(theta1 + theta3);
y   = L1*sind(theta1) + L2*sind(theta1 + theta3);
z   = z0 + d2;
phi = theta1 + theta3 + theta4;
end
