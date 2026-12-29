"""Constrain the cloth strain on the entire morph curve, not just the end poses."""
from pattern import DU, V, targets
import ctypes as ct
from scipy.optimize import minimize
from pathlib import Path
from time import perf_counter
import numpy as np

def weights(g):
    return (1.-g)*(1.-2.*g), 4.*g*(1.-g), g*(2.*g-1.)

def joint(side,lib,steps=1850,init=None):
    t0=perf_counter()
    sample=[targets(side,g) for g in (0.,.25,.5,.75,1.)]
    base,setting,pins,hooks,cut=sample[0]
    target=np.stack([sample[i][0] for i in (0,2,4)])
    v=V
    n,m=base.shape[:2]
    evaluate=ct.CDLL(str(Path(lib).resolve())).membrane
    evaluate.restype=ct.c_double
    ptr=np.ctypeslib.ndpointer(dtype=np.float64,flags="C_CONTIGUOUS")
    evaluate.argtypes=[ct.c_int,ct.c_int,ct.c_double,*([ptr]*6)]
    precond=1/np.sqrt(530.*np.gradient(v)/DU + 750.*DU/np.gradient(v))
    scale=np.ascontiguousarray(precond[:,None,None]*(~pins)[:,:,None])
    def objective(raw):
        values=target+raw.reshape(target.shape)*scale
        grad=np.empty_like(values)
        f=0.
        for j,k in enumerate((0,2,4)):
            f+=evaluate(n,m,DU,v,cut,values[j],sample[k][0],setting,grad[j])
        interm=np.empty_like(base)
        for j in (1,3):
            a,b,c=weights(.25*j)
            p=values[0]*a+values[1]*b+values[2]*c
            f+=evaluate(n,m,DU,v,cut,p,sample[j][0],setting,interm)
            grad[0]+=a*interm
            grad[1]+=b*interm
            grad[2]+=c*interm
        return f,(scale*grad).ravel()
    guess=np.zeros_like(target)
    if init is not None:
        guess=(init-target)/np.maximum(scale,1.e-12)
        guess[:,pins,:]=0.
    result=minimize(objective,guess.ravel(),jac=True,method='L-BFGS-B',
                    options={'ftol':1.e-13,'maxcor':8,'maxiter':steps,'gtol':5.e-8})
    x=target+scale*result.x.reshape(target.shape)
    print('W' if side<0 else 'E','elapsed',round(perf_counter()-t0,2),
          'energy',round(result.fun,5),'iterations',result.nit,
          'grad',round(float(np.abs(result.jac).max()),7),flush=True)
    return x,hooks,cut
