import math,json,os,sys
import numpy as np
from PIL import Image,ImageFilter
def x(l,z):return int((l+180)/360*2**z)
def y(a,z):return int((1-math.asinh(math.tan(math.radians(a)))/math.pi)/2*2**z)
def fx(l,z):return (l+180)/360*2**z
def fy(a,z):return (1-np.arcsinh(np.tan(np.radians(a)))/math.pi)/2*2**z
W={"Ucayali","Marañón","Caquetá","Japurá","Branco","Purús","Amazonas","Juruá","Madeira","Putumayo","Napo","Javari","Meta","Orinoco","Jiparaná","Guaporé","Mamoré","Beni","Madre de Dios"}
# "Nhamundá" nesta base é, na verdade, o traçado do Uatumã.
K={"Nhamundá","Negro","Guainía","Uaupés","Unini","Jutaí","Coari","Casiquiare"}
C={"Xingu","Tapajós","Trombetas","Jari","Jamanxim","Iriri","Maicuru","Aripuanã","Essequibo","Courantyne","Corantijn","Kabalebo","Litani","Maroni","Suriname","Amapari","Ventuari","Caroní","Araguaia","Tocantins","Teles Pires","Juruena","Culuene","Rio das Mortes"}
pts=[[],[],[]]
def add(k,l):
  for a,b in zip(l,l[1:]):
    n=max(1,int(math.hypot(b[0]-a[0],b[1]-a[1])/.02))
    for i in range(n): pts[k].append((a[0]+(b[0]-a[0])*i/n,a[1]+(b[1]-a[1])*i/n))
near=lambda p:-61.0<p[0]<-59.7 and -3.6<p[1]<-2.5
for f in json.load(open('ne/ne_10m_rivers_lake_centerlines.json'))['features']:
  g=f['geometry'];n=f['properties']['name']
  k=0 if n in K else 1 if n in W else 2 if n in C else None
  if not g or k is None: continue
  for l in ([g['coordinates']] if g['type']=='LineString' else g['coordinates']):
    for a,b in zip(l,l[1:]):
      if near(a) or near(b): continue
      if -75<a[0]<-50 and -21<a[1]<13: add(k,[a,b])
for l in json.load(open('fix.json'))['negro']: add(0,l)
for l in json.load(open('fix.json'))['branca']: add(1,l)
P=[np.array(p) for p in pts]
COL=np.array([[0x4A,0x22,0x14],[0xCB,0x8E,0x3F],[0x3F,0x7F,0x8C]],float)
def kinds(z,x0,y0,w,h,step):
  gx=(np.arange(0,w,step)+step/2)/256+x0; gy=(np.arange(0,h,step)+step/2)/256+y0
  X,Y=np.meshgrid(gx,gy); D=[]
  for p in P:
    qx,qy=fx(p[:,0],z),fy(p[:,1],z); m=(qx>x0-3)&(qx<x0+w/256+3)&(qy>y0-3)&(qy<y0+h/256+3)
    qx,qy=qx[m],qy[m]; d=np.full(X.shape,1e9)
    for i in range(0,len(qx),64): d=np.minimum(d,((X[...,None]-qx[i:i+64])**2+(Y[...,None]-qy[i:i+64])**2).min(-1))
    D.append(np.sqrt(d))
  return np.array(D).argmin(0)
def mosaic(n,z,x0,y0,nx,ny):
  o=Image.new("RGBA" if n=="w" else "RGB",(nx*256,ny*256))
  for a in range(nx):
    for b in range(ny):
      f=f"raw/{n}_{z}_{x0+a}_{y0+b}.png"
      if os.path.exists(f): o.paste(Image.open(f).convert(o.mode),(a*256,b*256))
  return np.asarray(o)
def land(hz,z,x0,y0,nx,ny):
  d=2**(z-hz); hx0,hy0=x0//d,y0//d; hnx,hny=(x0+nx-1)//d-hx0+1,(y0+ny-1)//d-hy0+1
  t=mosaic("h",hz,hx0,hy0,hnx,hny).astype(np.float32); e=t[...,0]*256+t[...,1]+t[...,2]/256-32768
  im=Image.fromarray(e).resize((hnx*256*d,hny*256*d),Image.BICUBIC)
  ox,oy=(x0-hx0*d)*256,(y0-hy0*d)*256
  im=im.crop((ox,oy,ox+nx*256,oy+ny*256)); e=np.asarray(im).copy(); e=np.maximum(e,0)
  gy,gx=np.gradient(e); s=np.clip((-gx-gy)/(d*18.),-1,1)
  h=np.clip(np.log1p(e)/math.log(1500),0,1)[...,None]
  st=np.array([0,.35,.55,.75,1]); cs=np.array([[0xC9,0xDC,0xBC],[0xAE,0xCD,0xA8],[0x97,0xBD,0x98],[0x86,0xAE,0x8C],[0xC6,0xC9,0xA6]],float)
  rgb=np.stack([np.interp(h[...,0],st,cs[:,i]) for i in range(3)],-1).astype(np.float32)
  return np.clip(rgb*(1+s[...,None]*.16),0,255)
def render(z,hz,x0,y0,nx,ny,step=32):
  w,h=nx*256,ny*256
  t=mosaic("w",z,x0,y0,nx,ny); occ=np.where(t[...,3]>0,t[...,2]/255.,0).astype(np.float32)
  k=kinds(z,x0,y0,w,h,step)
  col=np.stack([np.asarray(Image.fromarray(COL[k][...,i].astype(np.float32)).resize((w,h),Image.BILINEAR)) for i in range(3)],-1)
  return land(hz,z,x0,y0,nx,ny),col,occ
def comp(L,c,o):
  a=np.clip(o*1.7,0,1)[...,None]**.8
  return Image.fromarray(np.clip(L*(1-a)+c*a,0,255).astype(np.uint8))
def shrink(a,f):
  s=(a.shape[1]//f,a.shape[0]//f)
  if a.ndim==2:return np.asarray(Image.fromarray(a).resize(s,Image.BOX))
  return np.stack([np.asarray(Image.fromarray(a[...,i].astype(np.float32)).resize(s,Image.BOX)) for i in range(a.shape[2])],-1)
def thick(o,n): return np.asarray(Image.fromarray((np.clip(o,0,1)*255).astype(np.uint8)).filter(ImageFilter.MaxFilter(n))).astype(np.float32)/255
if __name__=="__main__":
  x0,x1,y0,y1=x(-61.2,11),x(-59.3,11),y(-2.75,11),y(-3.75,11)
  L,c,o=render(11,10,x0,y0,x1-x0+1,y1-y0+1)
  comp(L,c,o).save("d.jpg",quality=85)
  print((x1-x0+1,y1-y0+1),"lon0",x0/2048*360-180,"lon1",(x1+1)/2048*360-180)
