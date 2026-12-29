% RUN_BOXES  The Simscape robot visits the pick-up point and the 18 box places, using robot_ik.
[box, pick] = box_positions(); P = [pick; box]; poses = zeros(size(P));
for k = 1:size(P,1), [poses(k,1),poses(k,2),poses(k,3),poses(k,4)] = robot_ik(P(k,1),P(k,2),P(k,3),P(k,4)); end
T = 2.5;                                                  % seconds per move
if ~bdIsLoaded('palletizing_robot'), load_system('palletizing_robot'); end
motion = robot_demo_motion(poses, T);
out = sim('palletizing_robot','OutputOption','SpecifiedOutputTimes','OutputTimes','motion.t');
tk = (0:size(P,1)-1)'*T; at = @(s) interp1(s.Time,squeeze(s.Data),tk);
e = vecnorm([at(out.cup_x) at(out.cup_y) at(out.cup_z)]-P(:,1:3),2,2);
fprintf('Simscape robot reached %d positions, largest miss %.4f mm\n',numel(e),max(e)); assert(max(e) < 0.01)
