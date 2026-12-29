% BUILD_ROBOT_MODEL  Builds palletizing_robot.slx from robot_links.csv and the shapes folder.
here = fileparts(mfilename('fullpath')); cd(here); addpath(fullfile(here,'shapes'));
mdl = 'palletizing_robot';
bdclose(mdl); new_system(mdl); load_system('sm_lib'); load_system('nesl_utility');
set_param(mdl,'PreLoadFcn',"addpath(fileparts(which('palletizing_robot.slx')),fullfile(fileparts(which('palletizing_robot.slx')),'shapes')); motion = robot_demo_motion();");
L = readtable('robot_links.csv','TextType','string');
J = 'sm_lib/Joints/'; F = 'sm_lib/Frames and Transforms/'; N = 'nesl_utility/';
add = @(src,name,varargin) add_block(src,[mdl '/' name],varargin{:});
add([F 'World Frame'],'World'); add(['sm_lib/Utilities/Mechanism Configuration'],'Gravity','GravityVector','[0 0 -9.80665]');
add([N 'Solver Configuration'],'Solver');

% links: one subsystem each, with real shapes, weights and inertia
names = ["base","Base";"column","Column";"weight","Counterweight";"lift","Lift carriage";"inner","Inner arm";"outer","Outer arm";"grip","Wrist and gripper"];
for i = 1:size(names,1)
    s = [mdl '/' char(names(i,2))]; add_block('built-in/Subsystem',s);
    add_block([N 'Connection Port'],[s '/Frame'],'Side','Left'); f = get_param([s '/Frame'],'PortHandles');
    r = L(L.link==names(i,1),:);
    for k = 1:height(r)
        b = [s '/Shape ' num2str(k)];
        add_block('sm_lib/Body Elements/File Solid',b,'Position',[200 60*k 260 60*k+40],'ExtGeomFileName',char(r.file(k)),'UnitType','Custom','ExtGeomFileUnits','mm', ...
            'InertiaType','Custom','Mass',num2str(r.mass_kg(k),8),'CenterOfMass',mat2str([r.cx_mm(k) r.cy_mm(k) r.cz_mm(k)],7),'CenterOfMassUnits','mm', ...
            'MomentsOfInertia',mat2str([r.Ixx(k) r.Iyy(k) r.Izz(k)],8),'ProductsOfInertia',mat2str([r.Iyz(k) r.Izx(k) r.Ixy(k)],8), ...
            'GraphicDiffuseColor',mat2str([r.r(k) r.g(k) r.b(k)],3));
        h = get_param(b,'PortHandles'); add_line(s,[f.LConn f.RConn],[h.LConn h.RConn],'autorouting','on');
    end
end

% fixed distances between the joints
off = {'Cup height 340 mm',[0 0 340]; 'Inner arm 800 mm',[800 0 0]; 'Outer arm 850 mm',[850 0 0]};
for i = 1:3
    add([F 'Rigid Transform'],off{i,1},'TranslationMethod','Cartesian','TranslationCartesianOffset',mat2str(off{i,2}),'TranslationCartesianOffsetUnits','mm');
end

% joints, moved by the motion signals; the needed motor torque or force is measured
jn = {'J1 column turns','Revolute Joint','Torque','J1';'J2 lift','Prismatic Joint','Force','J2';'J3 elbow','Revolute Joint','Torque','J3';'J4 wrist','Revolute Joint','Torque','J4';'Counterweight guide','Prismatic Joint','Force','J2'};
for i = 1:5
    add([J jn{i,2}],jn{i,1},'MotionActuationMode','InputMotion','TorqueActuationMode','ComputedTorque','SenseTorqueForce','on');
end
for i = 1:5
    n = jn{i,1}; h = get_param([mdl '/' n],'PortHandles');
    src = ['Motion ' n]; add('simulink/Sources/From Workspace',src,'VariableName',['motion.' jn{i,4}],'SampleTime','0');
    add('simulink/Signal Routing/Demux',['Split ' n],'Outputs','3');
    c = ['To joint ' n]; add([N 'Simulink-PS Converter'],c,'FilteringAndDerivatives','provide','UdotUserProvided','2','Unit',ifelse(strcmp(jn{i,3},'Force'),'m','rad'));
    if i == 5, add('simulink/Math Operations/Gain','Down when the lift goes up','Gain','-1'); add_line(mdl,[src '/1'],'Down when the lift goes up/1'); add_line(mdl,'Down when the lift goes up/1',['Split ' n '/1']);
    else, add_line(mdl,[src '/1'],['Split ' n '/1']); end
    for k = 1:3, add_line(mdl,['Split ' n '/' num2str(k)],[c '/' num2str(k)]); end
    pc = get_param([mdl '/' c],'PortHandles'); add_line(mdl,pc.RConn(1),h.LConn(2));
    o = ['From joint ' n]; add([N 'PS-Simulink Converter'],o,'Unit',ifelse(strcmp(jn{i,3},'Force'),'N','N*m'));
    po = get_param([mdl '/' o],'PortHandles'); add_line(mdl,h.RConn(2),po.LConn(1));
    add('simulink/Sinks/To Workspace',['Log ' n],'VariableName',[ifelse(strcmp(jn{i,3},'Force'),'force','torque') '_' ifelse(i==5,'weight',jn{i,4})],'SaveFormat','Timeseries');
    add_line(mdl,[o '/1'],['Log ' n '/1']);
end

% measured position of the suction cups
add([F 'Transform Sensor'],'Cup position','SenseR','on','SenseX','on','SenseY','on','SenseZ','on');
P = @(n) get_param([mdl '/' n],'PortHandles');
one = @(h) [h.LConn h.RConn];
cs = P('Cup position'); w = P('World');
link = @(a,b) add_line(mdl,a,b,'autorouting','on');
link(one(w),one(P('Gravity'))); link(one(w),one(P('Solver'))); link(one(w),one(P('Base')));
b = @(n) getfield(P(n),'LConn',{1}); f = @(n) getfield(P(n),'RConn',{1}); %#ok<GFLD>
link(one(w),b('J1 column turns')); link(f('J1 column turns'),one(P('Column')));
link(f('J1 column turns'),b('Counterweight guide')); link(f('Counterweight guide'),one(P('Counterweight')));
link(f('J1 column turns'),b('Cup height 340 mm')); link(f('Cup height 340 mm'),b('J2 lift'));
link(f('J2 lift'),one(P('Lift carriage'))); link(f('J2 lift'),one(P('Inner arm'))); link(f('J2 lift'),b('Inner arm 800 mm'));
link(f('Inner arm 800 mm'),b('J3 elbow')); link(f('J3 elbow'),one(P('Outer arm'))); link(f('J3 elbow'),b('Outer arm 850 mm'));
link(f('Outer arm 850 mm'),b('J4 wrist')); link(f('J4 wrist'),one(P('Wrist and gripper')));
link(one(w),cs.LConn(1)); link(f('J4 wrist'),cs.RConn(1));
sig = {'rot','1';'x','mm';'y','mm';'z','mm'};
for k = 1:4
    o = ['Measure ' sig{k,1}]; add([N 'PS-Simulink Converter'],o,'Unit',sig{k,2}); po = P(o);
    link(cs.RConn(1+k),po.LConn(1));
    add('simulink/Sinks/To Workspace',['Log ' sig{k,1}],'VariableName',['cup_' sig{k,1}],'SaveFormat','Timeseries'); add_line(mdl,[o '/1'],['Log ' sig{k,1} '/1']);
end
set_param(mdl,'StopTime','motion.tend','Solver','ode23t','RelTol','1e-6','MaxStep','0.02','SimMechanicsOpenEditorOnUpdate','on');
% tidy up: one block per joint motion, one block for all measurements
grp = @(list,name) group(mdl,list,name);
for i = 1:5
    n = jn{i,1}; list = {['Motion ' n],['Split ' n],['To joint ' n]}; if i == 5, list{end+1} = 'Down when the lift goes up'; end %#ok<SAGROW>
    grp(list,['Move ' n]);
end
list = {}; for i = 1:5, list = [list {['From joint ' jn{i,1}],['Log ' jn{i,1}]}]; end %#ok<AGROW>
grp(list,'Torques and forces');
list = {}; for k = 1:4, list = [list {['Measure ' sig{k,1}],['Log ' sig{k,1}]}]; end %#ok<AGROW>
grp(list,'Cup position results');
Simulink.BlockDiagram.arrangeSystem(mdl);
save_system(mdl,fullfile(here,[mdl '.slx'])); motion = robot_demo_motion();
disp('Model built.')

function v = ifelse(c,a,b), if c, v = a; else, v = b; end, end

function group(mdl,list,name)
h = cellfun(@(n) get_param([mdl '/' n],'Handle'),list);
Simulink.BlockDiagram.createSubsystem(h,'Name',name);
Simulink.BlockDiagram.arrangeSystem([mdl '/' name]);
end
