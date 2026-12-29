function m = robot_demo_motion(poses, T)
% ROBOT_DEMO_MOTION  Smooth test motion: each joint moves alone, then all together.
%   Joint order: J1 column [deg], J2 lift [mm], J3 elbow [deg], J4 wrist [deg]
%   Give your own poses (one row each) and T, the seconds per move.
if nargin < 2, T = 2.5; end
if nargin < 1, poses = [  0    0    0    0
         -45    0    0    0      % J1 column turns
         -45  800    0    0      % J2 lift goes up
         -45  800   90    0      % J3 elbow folds
         -45  800   90   45      % J4 wrist turns
          60  300 -100  -60      % all four together
           0    0    0    0];
end
dt = 0.01;                       % time step
unit = [pi/180 1e-3 pi/180 pi/180];   % to rad and m
s = (0:dt:T-dt)'/T;
p = 10*s.^3-15*s.^4+6*s.^5;  v = (30*s.^2-60*s.^3+30*s.^4)/T;  a = (60*s-180*s.^2+120*s.^3)/T^2;
q = []; qd = []; qdd = [];
for k = 1:size(poses,1)-1
    d = poses(k+1,:)-poses(k,:);
    q = [q; poses(k,:)+p*d]; qd = [qd; v*d]; qdd = [qdd; a*d]; %#ok<AGROW>
end
q(end+1,:) = poses(end,:); qd(end+1,:) = 0; qdd(end+1,:) = 0;
m.t = (0:size(q,1)-1)'*dt;  m.q = q;  m.tend = m.t(end);
for j = 1:4                      % each joint: position, speed, acceleration
    m.(sprintf('J%d',j)) = timeseries([q(:,j) qd(:,j) qdd(:,j)]*unit(j), m.t);
end
end
