"""Fit nonnegative components to the eight RGB sun samples.

Each component is an incident spectrum for every surveyed shade position
and time. It has one nonnegative intensity per surface site. Reconstructing
in linear light allows the renderer to mix the spectra once per frame.
"""
import numpy as np


def initialise(data, count, seed):
    # Start the first eight spectra in independent light positions. An
    # extra residual may specialise in the spectral shape of a donor.
    rng=np.random.default_rng(seed)
    h=np.zeros((count,24))
    for i in range(min(count,8)):
        site=data[:,3*i:3*i+3]
        colour=np.quantile(site,.99,axis=0)
        h[i,3*i:3*i+3]=colour/max(max(colour),1.e-9)
    for i in range(8,count):
        # Warm scatter and neutral reflected light occur through much
        # of the room. Keep both reachable from the initial estimate.
        h[i]=rng.uniform(.15,.85,24)
    return h


def update(out,target,gram):
    # Coordinate-wise least squares with exact nonnegative projection.
    for j in range(out.shape[1]):
        gradient=target[:,j]-out@gram[:,j]
        out[:,j]=np.maximum(0.,out[:,j]+gradient/gram[j,j])


def factor(data,count=9,steps=350,seed=1389):
    data=np.asarray(data,dtype=np.float64)
    assert data.shape[1]==24 and data.min()>=0
    spectra=initialise(data,count,seed)
    weights=np.zeros((len(data),count))
    eps=np.eye(count)*1.e-16
    for k in range(steps):
        update(weights,data@spectra.T,spectra@spectra.T+eps)
        update(spectra.T,data.T@weights,weights.T@weights+eps)
        peak=np.max(spectra,axis=1)
        if np.min(peak)<1.e-9:raise ValueError('Incomplete spectral basis')
        spectra/=peak[:,None]
        weights*=peak
    return spectra


def intensities(data,spectra,steps=24,chunk=32768):
    data=np.asarray(data)
    spectra=np.asarray(spectra)
    gram=spectra@spectra.T+np.eye(len(spectra))*1.e-16
    result=np.zeros((len(data),len(spectra)),dtype=np.float32)
    for first in range(0,len(data),chunk):
        sl=slice(first,first+chunk)
        target=data[sl]@spectra.T
        x=np.zeros_like(target)
        for i in range(steps):update(x,target,gram)
        result[sl]=x
    return result


def response(first,static):
    # First three pairs are dawn and mid-morning. The last pair is
    # independent of the front aperture, at noon and at the far collector.
    return np.hstack([first,static[:,12:18]])


def energy(reference,approx):
    exact=reference.reshape(-1,8,3).astype(float)
    test=approx.reshape(exact.shape).astype(float)
    def rms(x):return np.sqrt(np.mean(x**2))
    rel=(np.sum((test-exact)**2,axis=(0,2))/np.maximum(1.e-15,np.sum(exact**2,axis=(0,2))))**.5
    rms_r=rms(test-exact)/rms(exact)
    return dict(rms=rms_r,byHour=rel.tolist(),peak=np.max(abs(test-exact)))


def survey(folder,root=False):
    if root:
        from pathlib import Path
        import json
        n=json.loads((folder/'plan.json').read_text())['panels']
        a=np.memmap(folder/'morning.bin','<f4','r').reshape(-1,18)[:n]
        static=np.memmap(root/'corrected/response.bin','<f4','r').reshape(-1,18)[:n]
    else:
        a=np.fromfile(folder/'group.lit','<f4').reshape(-1,18)
        static=np.fromfile(folder/'free.lit','<f4').reshape(-1,18)
    active=(a.max(axis=1)>1.e-7)|(static[:,12:].max(axis=1)>1.e-7)
    take=np.random.default_rng(751).permutation(np.flatnonzero(active))
    return response(a[take[:65536]],static[take[:65536]])


if __name__=='__main__':
    from pathlib import Path
    import sys
    arr=survey(Path(sys.argv[1]),Path(sys.argv[2]) if len(sys.argv)>2 else False)
    n=int(.75*len(arr))
    train,test=arr[:n],arr[n:]
    for p in [1.,.5]:
        b=factor(train**p)
        q=intensities(test**p,b)
        pred=(q@b)**(1/p)
        report=energy(test,pred)
        print('Power',p,'mean',round(report['rms'],5),np.round(report['byHour'],4),
              'peak',np.round(np.max(q,axis=0),4))
        if p==1:print(b.round(2))
