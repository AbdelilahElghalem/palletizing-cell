function [box, pick] = box_positions()
% BOX_POSITIONS  Suction cup positions [x y z phi] in mm and deg, from the 3D design.
%   box: the 18 places on the pallet, in stacking order.  pick: end of the box conveyor.
[c, r, l] = ndgrid([1517 1183], [-270 0 270], [629 914 1199]);   % 2 per row, 3 rows, 3 layers
box  = [c(:) r(:) l(:) zeros(18,1)];
pick = [0 -1015 1035.5 -90];
end
