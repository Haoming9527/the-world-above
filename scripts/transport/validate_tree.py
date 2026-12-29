"""Exact irradiance, reciprocity, masking and noise checks for --lamp-tree."""
import argparse
from math import atan, pi, sqrt
from statistics import mean, stdev

from fixtures import BLACK, DOWN, UP, bake, box, horizontal

p=argparse.ArgumentParser(description=__doc__)
p.add_argument("exe")
p.add_argument("--cpu",action="store_true")
p.add_argument("--gpu",action="store_true")
args=p.parse_args()


def trace(faces, n=512, samples=64, tree=True, depth=0, indirect=False, normal=UP):
    flags=["--spp",samples,"--bounces",depth,"--seed",173]
    if tree: flags.append("--lamp-tree")
    if indirect: flags.append("--indirect-lamps")
    if args.cpu: flags.append("--cpu")
    if args.gpu: flags.append("--gpu")
    return bake(args.exe,faces,[(0,0,0)+normal]*n,flags)


def rect(x0,x1,z0,z1,h):
    # Integral h²/(pi*(h²+x²+z²)²) over a parallel rectangle.
    def F(x,z):
        a,b=sqrt(x*x+h*h),sqrt(z*z+h*h)
        return (x/a*atan(z/a)+z/b*atan(x/b))/(2*pi)
    return F(x0,z0)+F(x1,z1)-F(x0,z1)-F(x1,z0)


def check(label,result,exact,tolerance):
    values=list(zip(*(r[6:9] for r in result)))
    noise=[stdev(c) for c in values]
    errors=[abs(mean(c)-x) for c,x in zip(values,exact)]
    print(label,"maximum mean error",f"{max(errors):.8f}","RMS noise",f"{max(noise):.7f}",flush=True)
    for error,std in zip(errors,noise):
        assert error < tolerance+5*std/sqrt(len(result)),(label,errors,noise)
    return max(noise)


def promenade():
    sources=[]
    exact=[0.,0.,0.]
    for i in range(-17,18):
        for j in range(-12,13):
            x,z=i*5.3,j*4.2
            a,b=.31,.073
            c=(4.+i%4,2.+j%5,1.+abs(i+j)%4)
            sources+=horizontal(x-a,x+a,2.705,z-b,z+b,BLACK,c)
            fraction=rect(x-a,x+a,z-b,z+b,2.705-.00005)
            exact=[v+q*fraction for v,q in zip(exact,c)]
    # A bright assembly behind the receiver should have zero influence.
    sources+=horizontal(-3,3,-.2,-4,4,BLACK,(26.,19.,12.))
    plain=trace(sources,1024,64,False)
    local=trace(sources,1024)
    baseline=check("Global CDF",plain,exact,.00002)
    improved=check("Spatial hierarchy",local,exact,.00002)
    assert improved < .42*baseline
    assert [r[:6] for r in plain] == [r[:6] for r in local]
    barrier=horizontal(-120,120,1.,-90,90,BLACK)
    assert all(row[6:]==BLACK for row in trace(sources+barrier,96))
    assert all(row[6:]==BLACK for row in trace([],16))
    assert all(row[6:]==BLACK for row in trace(sources,16,indirect=True))
    print('Reduction in standard deviation',f'{baseline/improved:.2f}x')


def cavity():
    emit=(.53,.39,.62)
    color=(.55,.44,.61)
    faces=box((-1,-1,-1),(1,1,1),color,emit)
    for indirect in (False,True):
        exact=[e*sum(r**i for i in range(int(indirect),6)) for e,r in zip(emit,color)]
        rows=trace(faces,384,256,depth=5,indirect=indirect,normal=DOWN)
        check("Five bounces "+("reflected only" if indirect else "with direct"),rows,exact,.001)
    source=horizontal(-.6,.6,.809,-.3,.3,BLACK,emit)
    # Splitting the rectangle along its centre leaves exactly half the power.
    exact=[.5*e*rect(-.6,.6,-.3,.3,.809-.00005) for e in emit]
    check("Single leaf",trace(source[:1]),exact,.0001)


if __name__=="__main__":
    promenade()
    cavity()
    print("All spatial emitter checks passed.")
