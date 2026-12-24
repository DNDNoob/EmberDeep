# Packs the head, its shape changes and everything worn on it into one small file (models/lifelike/head.bin) that the game's own reader
# (src/assets/lifelike-head.js) unpacks: a gzip of [u32 header length][JSON header][arrays]. Every array is stored as steps from one number
# to the next with the low and high bytes apart, which gzip squeezes well.
import numpy as np,json,gzip,struct
STEP=2e-5                                             # positions and shape changes are whole numbers of these (0.02 mm)
class Pack:
    def __init__(s):s.items=[];s.meta={}
    def add(s,name,a,step=None,cols=None):
        a=np.asarray(a)
        if step:a=np.round(a/step)
        a=a.reshape(len(a),-1).astype(np.int64);n,c=a.shape;assert np.abs(a).max(initial=0)<65536,(name,np.abs(a).max())
        d=np.diff(a,axis=0,prepend=np.zeros((1,c),np.int64)).T.ravel();d=((d<<1)^(d>>63))&0x1ffff;d=d&0xffff if d.max(initial=0)<65536 else None
        assert d is not None,name+' steps too large';s.items.append((name,n,c,step or 0,np.concatenate([(d&255).astype(np.uint8),(d>>8).astype(np.uint8)]).tobytes()))
    def save(s,f):
        off=0;h=[]
        for n,r,c,st,b in s.items:h.append([n,r,c,st,off]);off+=len(b)
        j=json.dumps(dict(s.meta,arrays=h),separators=(',',':')).encode();raw=struct.pack('<I',len(j))+j+b''.join(b for *_,b in s.items);z=gzip.compress(raw,9,mtime=0);open(f,'wb').write(z)
        sizes={n:len(gzip.compress(b,9)) for n,_,_,_,b in s.items};return len(z),len(raw),sizes
