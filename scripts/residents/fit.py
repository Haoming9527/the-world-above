"""Clearance adjustments for layers from different tailors.

All dimensions are metres in the generated bind pose.
"""
import numpy as np
from anatomy import unit,LOOKUP,COAT,PANTS,SHOE,FIXED,normals
from fabric import smooth

def expand(f,x,z):
    f.p[:,0]*=1.+x
    f.p[:,2]=(f.p[:,2]-.012)*(1.+z)+.012

def overlap(f,bones,spec):
    x,y,z=f.p.T
    h=y-bones['pelvis'][1]
    sleeve=sum(f.weights[:,LOOKUP[limb+'_'+s]] for s in ('l','r')
        for limb in ['upperarm','lowerarm','hand'])
    core=1.-smooth((sleeve-.26)/.28)
    if f.style==SHOE and f.label in ['shoes01','shoes02','shoes03','shoes04','shoes06']:
        # The sock cannot follow the ankle as a rigid boot or flare out
        # through the trouser cuff. Keep its top close to the lower leg.
        for s,sign in [('l',1),('r',-1)]:
            calf=bones['calf_'+s]
            ankle=bones['foot_'+s]
            d=calf-ankle
            p=ankle+d[None,:]*((y-ankle[1])/d[1])[:,None]
            q=smooth((y-.092)/.046)*(sign*x>0)
            f.p+=(p-f.p)*(.28*q[:,None])
    if f.label=='toigo_fisherman_sweater':
        cuff=smooth((.215-h)/.160)*core
        expand(f,.097*cuff,.166*cuff)
    if f.label=='toigo_wool_pants':
        belt=smooth((h+.035)/.087)
        expand(f,-.083*belt,-.176*belt)
    if f.label=='namuhekam_male_polo_shirt':
        hem=smooth((.21-h)/.173)*core
        expand(f,.043*hem,.078*hem)
    if f.label=='cortu_cargo_pants':
        belt=smooth((h+.108)/.131)
        expand(f,-.074*belt,-.207*belt)
    if f.label=='toigo_basic_tucked_t-shirt':
        tucked=smooth((.186-h)/.067)*core
        expand(f,-.097*tucked,-.151*tucked)
        f.p[:,1]-=.023*tucked
    if f.label=='toigo_harem_pants':
        rise=smooth((h+.035)/.105)
        f.p[:,1]+=.011*rise
        # Cinch the woven waistband at the flanks. Preserve the forward
        # darts where the tucked tee already lies against the trousers.
        belt=smooth((f.p[:,1]-f.p[:,1].max()+.076)/.071)
        side=smooth((.068-z)/.031)
        expand(f,-.078*side*belt,-.056*smooth((.016-z)/.067)*belt)
    if f.label=='male_worksuit01':
        if f.style==COAT:
            k=core*(1-smooth((h-.33)/.21))
            expand(f,-.025*k,-.106*k)
        if f.style==PANTS:
            k=core*smooth((h+.22)/.37)
            expand(f,.006*k,.062*k)
    if f.label=='toigo_female_double-breasted_suit' and f.style==FIXED:
        studs=(abs(x)<.085)&(z>.082)&(h<.176)
        f.p[:,2]+=.005*studs
    f.n=normals(f.p,f.ix) if f.style==SHOE else f.n

