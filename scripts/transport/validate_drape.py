"""Check the opt-in moving flax aperture against occlusion and energy controls."""
from pathlib import Path
from math import isclose
import sys
from fixtures import WHITE, BLACK, bake, quad

exe = Path(sys.argv[1]).resolve()
backend = sys.argv[2:]
# The cloth is a fixed fixture of the apartment-relative optical model.
# All six eyes here look towards its negative Z side. The first five
# have front-facing normals. The last looks directly away from the window.
eyes = [(-2.1,1.38,-3.30,0,0,-1), (2.31,1.38,-3.30,0,0,-1),
        (-3.3,1.55,-3.30,0,0,-1), (0,1.38,-3.30,0,0,-1),
        (-2.1,1.38,-2.2,0,0,-1), (-2.1,1.38,-3.30,0,0,1)]
shade = quad((-8,-1,-3.79),(8,-1,-3.79),(8,5,-3.79),(-8,5,-3.79),BLACK)
stop = quad((-8,-1,-3.37),(8,-1,-3.37),(8,5,-3.37),(-8,5,-3.37),BLACK)
white = quad((-5,-.2,1),(5,-.2,1),(5,3,1),(-5,3,1),WHITE)

def run(surfaces, fold, bounces=0):
    options = ['--sun',1700,1884,-10240,'--sun',.004,.42,-.907,
               '--sun',0,1,0,'--sun',-.16,.18,.97,'--spp',65536,
               '--bounces',bounces,*backend]
    if fold is not None:
        options += ['--flax',fold]
    return bake(exe, surfaces, eyes, options)

def compare(a,b):
    for x,y in zip(a,b):
        for c in [0,1,2,6,7,8]:
            assert isclose(x[c],y[c],abs_tol=1e-6),(x,y,c)

free = run([],None)
loose = run([],0)
half = run([],.5)
held = run([],1)
for exposed in [loose,half,held]:
    compare(exposed,free)
    assert exposed[-1][3:6] == (0,0,0)
    for r in exposed:
        assert max(r[12:]) == 0
        assert 0<=r[5]<=r[4]<=r[3]<.31831
        assert 0<=r[11]<=r[10]<=r[9]<.31831
    assert min(exposed[i][3] for i in (0,1,2,3,4))>0
for i in [0,1]:
    assert loose[i][3] > 4*held[i][3]
    assert loose[i][3] > loose[4][3] > loose[3][3]
assert held[2][3]>4*held[0][3]
assert max(max(s[3:6]) for s in free)==0
assert max(max(s[3:6]) for s in run(shade,0))==0
assert max(max(s[3:6]) for s in run(stop,0))==0
back = run(white,None,1)
filtered = run(white,0,1)
compare(back,filtered)
assert back[-1][3]>filtered[-1][3]>0
print('Panel response at six eyes, per unit incident beam')
for rows in [loose,half,held]:
    print([round(s[3],6) for s in rows])
print('Reflected response with and without obstructions',round(filtered[-1][3],6),round(back[-1][3],6))


# All six outputs from shared geometry must match three separate paths.
for surfaces,depth in [([],0),(shade,0),(white,3)]:
    group=bake(exe,surfaces,eyes,['--folds','--sun',1700,1884,-10240,
               '--sun',.004,.42,-.907,'--spp',65536,'--bounces',depth,*backend])
    for k in range(3):
        simple=run(surfaces,k*.5,depth)
        for batch,part in zip(group,simple):
            delta=max(abs(a-b) for a,b in zip(batch[6*k:6*k+6],part[3:6]+part[9:12]))
            assert delta<.000002,(batch,part,k,delta)
print('Six solar samples matched the separate curtains.')
