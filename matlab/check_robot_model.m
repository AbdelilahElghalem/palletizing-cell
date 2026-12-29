% CHECK_ROBOT_MODEL  Compares the Simscape robot with the position formulas (robot_fk) and with hand calculations.
if ~bdIsLoaded('palletizing_robot'), load_system('palletizing_robot'); end
m = motion; out = sim('palletizing_robot','OutputOption','SpecifiedOutputTimes','OutputTimes','motion.t'); t = m.t;
at = @(s) interp1(s.Time,squeeze(s.Data),t);
X = [at(out.cup_x) at(out.cup_y) at(out.cup_z)];
R = out.cup_rot; D = R.Data; if size(D,1)~=3, D = permute(D,[2 3 1]); end
ph = interp1(R.Time,unwrap(squeeze(atan2(D(2,1,:),D(1,1,:)))),t)*180/pi;
F = zeros(numel(t),4); for k = 1:numel(t), [F(k,1),F(k,2),F(k,3),F(k,4)] = robot_fk(m.q(k,1),m.q(k,2),m.q(k,3),m.q(k,4)); end
e = max(vecnorm(X-F(:,1:3),2,2)); ea = max(abs(mod(ph-F(:,4)+180,360)-180));
fprintf('Moves compared: %d positions over %.0f s\nLargest position difference: %.4f mm\nLargest angle difference: %.4f deg\n',numel(t),t(end),e,ea);
L = readtable('robot_links.csv','TextType','string'); g = 9.80665;
ml = sum(L.mass_kg(ismember(L.link,["lift" "inner" "outer" "grip"]))); mw = sum(L.mass_kg(L.link=="weight"));
f = at(out.force_J2); fw = at(out.force_weight);
fprintf('Standing still: lift force %.1f N (hand: %.1f kg x g = %.1f N), counterweight %.1f N (hand: %.1f N)\n',f(1),ml,ml*g,fw(1),mw*g);
fprintf('Turning torque standing still: J1 %.4f, J3 %.4f, J4 %.4f Nm (hand: 0)\n',interp1(out.torque_J1.Time,out.torque_J1.Data,0),out.torque_J3.Data(1),out.torque_J4.Data(1));
assert(e<0.01 && ea<0.01 && abs(f(1)-ml*g)<1 && abs(fw(1)-mw*g)<1,'The model does not match.')
disp('ALL CHECKS OK')
