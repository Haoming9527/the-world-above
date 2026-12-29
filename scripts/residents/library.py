"""Read data from CC0 MakeHuman archives, preserving their vertex numbering.

The source archives remain outside the project. This generator uses data only.
No Blender add-on or MakeHuman application code is run or redistributed.
"""
import gzip
import hashlib
import json
import os
import posixpath
import re
import urllib.request
from functools import lru_cache
from pathlib import Path, PurePosixPath
from zipfile import ZipFile
import numpy as np

ROOT=Path(__file__).resolve().parents[2]
ASSETS='makehuman_system_assets'
MPFB='mpfb2-2.0.18/src/mpfb/data/'
DIGEST={
    'mpfb': 'ada7c4ff11e79cf6ed9b441bccabc52c9359f2848b988f66e89c14c30b21fed7',
    ASSETS: 'b542127a8e25547c7c29c19f2d1d2adb9a664c80396ecd694095dbc8028a0107',
    'jewelry01': '46673f27a65f4b9756a823313d487a220a04dd366df704dc3bd4eeba3fc6cb40',
    'suits01': '2b1d8676f3863b188e9eea98c1d8f234543d54c440e791d92b819f8ee1861f19',
    'shoes01': 'ded3f70428505eabbf1f6d7b5f61196a7366ef20757103d276ad0ed336c35ada',
    'shirts01': 'a5a723b0e84a109bb190fcfeac7f1de4138d875da3e30fe5b3340eac9f38bcd3',
    'pants01': 'e4e0ec60db34f279be291a83cfd7b342a7c5cf09bb7676682a5f39f4f6ac4ad9',
    'hats01': '97b70d7bd90e74ee87a49faeb7c4a1b2762b311902974db575851daaae05b50e',
    'glasses01': 'f215c58e09e31b7ee568c814067cb47704cee6da1f6fc01cffb8e9fca37bafdd',
}

def source(name):
    if name=='mpfb':
        return 'https://codeload.github.com/makehumancommunity/mpfb2/zip/refs/tags/v2.0.18'
    return f'https://files2.makehumancommunity.org/asset_packs/{name}/{name}_cc0.zip'

def digest(path):
    with path.open('rb') as f:
        return hashlib.file_digest(f,'sha256').hexdigest()

class Library:
    def __init__(self,root):
        self.root=Path(root)
        self.root.mkdir(parents=True,exist_ok=True)
        self.credit={}

    @lru_cache(None)
    def archive(self,name):
        path=self.root/(name+'.zip')
        expected=DIGEST[name]
        if not path.exists():
            tmp=path.with_suffix('.download')
            print('Retrieving',source(name),flush=True)
            with urllib.request.urlopen(source(name),timeout=240) as r,tmp.open('wb') as f:
                while chunk:=r.read(524288): f.write(chunk)
            if digest(tmp)!=expected:raise ValueError(f'Unexpected SHA-256 for {name}')
            os.replace(tmp,path)
        if digest(path)!=expected: raise ValueError(f'Unexpected SHA-256 for {path}')
        return ZipFile(path)

    def read(self,ref):
        pack,filename=ref
        return self.archive(pack).read(posixpath.normpath(filename))

    def data(self,path):
        return self.read(('mpfb',MPFB+path))

    @lru_cache(None)
    def target(self,path):
        src=gzip.decompress(self.data('targets/'+path+'.target.gz'))
        buf=np.zeros((19158,3))
        if len(src.strip()):
            a=np.loadtxt(src.splitlines(),ndmin=2)
            buf[a[:,0].astype(int)]=a[:,1:4]
        return buf

    @lru_cache(None)
    def manifest(self,pack):
        return json.loads(self.read((pack,'packs/'+pack+'.json')))

    def record(self,pack,key):
        ref=self.manifest(pack)[key]
        if ref.get('license')!='CC0':
            raise ValueError(f'Asset is not CC0: {key}')
        self.credit[pack+'/'+key]=ref

    @lru_cache(None)
    def first(self,pack,folder,ext):
        options=[n for n in self.archive(pack).namelist() if n.startswith(folder+'/') and n.endswith(ext) and PurePosixPath(n).parent.as_posix()==folder]
        if len(options)!=1:raise ValueError((folder,ext,options))
        return options[0]

    @lru_cache(None)
    def material(self,pack,path):
        options={}
        for l in self.read((pack,path)).decode('utf-8-sig',errors='replace').splitlines():
            line=l.split('//',1)[0].split('#',1)[0].strip().split(None,1)
            if len(line)==2:options[line[0]]=line[1].strip()
        def tex(key):
            filename=options.get(key)
            if filename:
                return (pack,(PurePosixPath(path).parent / filename).as_posix())
        return tex('diffuseTexture'),tex('normalmapTexture') or tex('bumpTexture')

    @lru_cache(None)
    def obj(self,pack,path):
        return Obj(self.read((pack,path)))

    @lru_cache(None)
    def cloth(self,pack,folder):
        self.record(pack,folder.split('/')[-1])
        return Clothing(self,pack,self.first(pack,folder,'.mhclo'))

class Obj:
    def __init__(self,src):
        p,t,face,chart=[],[],[],[]
        groups={}
        group='default'
        for text in src.decode('utf-8-sig',errors='replace').splitlines():
            a=text.strip().split()
            if not a:continue
            tag=a[0]
            if tag=='v':p.append(a[1:4])
            elif tag=='vt':t.append(a[1:3])
            elif tag=='g':group=a[1]
            elif tag=='f':
                row=[token.split('/') for token in a[1:]]
                ix=[int(pair[0])-1 for pair in row]
                uv=[int(pair[1])-1 if len(pair)>1 and pair[1] else 0 for pair in row]
                for i in range(1,len(ix)-1):
                    groups.setdefault(group,[]).append(len(face))
                    face.append([ix[0],ix[i],ix[i+1]])
                    chart.append([uv[0],uv[i],uv[i+1]])
        self.p=np.asarray(p,dtype=np.float64)
        self.uv=np.asarray(t or [[.5,.5]],dtype=np.float64)
        self.faces=np.asarray(face,dtype=np.int32)
        self.charts=np.asarray(chart,dtype=np.int32)
        self.groups={k:np.array(v,dtype=np.int32) for k,v in groups.items()}
        assert self.faces.min()>=0 and self.faces.max()<len(self.p)
        assert self.charts.min()>=0 and self.charts.max()<len(self.uv)
    def group_center(self,p,name):
        return p[np.unique(self.faces[self.groups[name]])].mean(0)

class Clothing:
    def __init__(self,lib,pack,path):
        self.pack=pack
        self.label=PurePosixPath(path).parent.name
        section=''
        fields={}
        masks=[]
        rows=[]
        for line in lib.read((pack,path)).decode('utf-8-sig',errors='replace').splitlines():
            a=line.split('#',1)[0].strip().split()
            if not a:continue
            if a[0] in ['verts','delete_verts']:
                section=a[0]
            elif not a[0].isdigit():
                fields[a[0]]=' '.join(a[1:])
            elif section=='verts':
                if len(a)==1:
                    rows.append([int(a[0]),0,0,1.,0.,0.,0.,0.,0.])
                elif len(a)==9:rows.append(a)
                else:raise ValueError(line)
            elif section=='delete_verts':
                matches=re.finditer(r'(\d+)(?:\s*-\s*(\d+))?',line)
                for match in matches:
                    first=int(match[1])
                    end=int(match[2]) if match[2] else first
                    masks.extend(range(first,end+1))
        self.mask=np.unique(np.asarray(masks,dtype=np.int32))
        self.measure=[]
        for key in ['x_scale','y_scale','z_scale']:
            if key in fields:
                a,b,s=fields[key].split()
                self.measure.append((int(a),int(b),float(s)))
            else:self.measure.append(None)
        mapping=np.asarray(rows,dtype=np.float64)
        self.indices=mapping[:,:3].astype(int)
        self.coeff=mapping[:,3:6]
        self.offset=mapping[:,6:]
        folder=PurePosixPath(path).parent
        self.obj=lib.obj(pack,(folder/fields['obj_file']).as_posix())
        assert len(self.obj.p)==len(rows),(path,len(rows),len(self.obj.p))
        mat=(folder/fields['material']).as_posix() if 'material' in fields else lib.first(pack,folder.as_posix(),'.mhmat')
        self.diffuse,self.normal=lib.material(pack,mat)
    def bind(self,base):
        return np.einsum('ij,ijk->ik',self.coeff,base[self.indices])
    def shape(self,p):
        extents=np.ones(3)
        for i,m in enumerate(self.measure):
            if m:
                a,b,d=m
                extents[i]=abs(p[b,i]-p[a,i])/d
        return self.bind(p)+self.offset*extents

