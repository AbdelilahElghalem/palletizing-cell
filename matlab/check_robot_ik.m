% CHECK_ROBOT_IK  Tests robot_ik against robot_fk.
[box, pick] = box_positions(); P = [pick; box];
fprintf('%-8s %8s %8s %8s %8s   back-check\n','','theta1','d2','theta3','theta4'); worst = 0;
for k = 1:size(P,1)
    [a,b,c,d] = robot_ik(P(k,1),P(k,2),P(k,3),P(k,4)); [x,y,z,p] = robot_fk(a,b,c,d);
    e = norm([x y z]-P(k,1:3)) + abs(mod(p-P(k,4)+180,360)-180); worst = max(worst,e);
    if k == 1, n = 'Pick-up'; else, n = sprintf('Box %d',k-1); end
    fprintf('%-8s %8.2f %8.1f %8.2f %8.2f   %.1e mm\n',n,a,b,c,d,e);
end
rng(1);                              % 20000 random joint positions, both elbow sides
for k = 1:20000
    q = [-260+340*rand, 1300*rand, -110+220*rand, -180+360*rand]; [x,y,z,p] = robot_fk(q(1),q(2),q(3),q(4));
    [a,b,c,d] = robot_ik(x,y,z,p,sign(q(3)));
    worst = max(worst, max(abs([mod(a-q(1)+180,360)-180, b-q(2), c-q(3), mod(d-q(4)+180,360)-180])));
end
fprintf('Worst difference, 19 real and 20000 random positions: %.1e\n',worst);
assert(worst < 1e-3)
bad = {[1700 0 629 0],'robot_ik:reach'; [300 0 629 0],'robot_ik:limit'; [1500 0 200 0],'robot_ik:limit'};
for k = 1:3
    id = ''; try, robot_ik(bad{k,1}(1),bad{k,1}(2),bad{k,1}(3),bad{k,1}(4)); catch err, id = err.identifier; disp(err.message); end
    assert(strcmp(id,bad{k,2}))
end
disp('ALL IK CHECKS OK')
