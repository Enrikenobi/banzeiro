from build import *
import shutil
O="../../public/mapa"; shutil.rmtree(O,ignore_errors=True); os.makedirs(O)
n=[0,0]
def tiles(img,z,x0,y0,w=None):
  a,b=img.width//256,img.height//256
  for i in range(a):
    for j in range(b):
      if w and not(x(w[0],z)<=x0+i<=x(w[1],z) and y(w[3],z)<=y0+j<=y(w[2],z)): continue
      d=f"{O}/{z}/{x0+i}"; os.makedirs(d,exist_ok=True); p=f"{d}/{y0+j}.webp"
      img.crop((i*256,j*256,i*256+256,j*256+256)).save(p,quality=62,method=4); n[0]+=1;n[1]+=os.path.getsize(p)
# visão geral + z8/z9
X0,X1,Y0,Y1=x(-74,9),x(-51,9),y(5.5,9),y(-9.5,9)
X0-=X0%4;Y0-=Y0%4;X1+=3-X1%4;Y1+=3-Y1%4
L,c,o=render(9,8,X0,Y0,X1-X0+1,Y1-Y0+1)
R=(-71.2,-54,-6,1.4)
tiles(comp(L,c,thick(o,3)),9,X0,Y0,R)
L8,c8,o8=shrink(L,2),shrink(c,2),shrink(thick(o,3),2)
tiles(comp(L8,c8,thick(o8,3)),8,X0//2,Y0//2,R)
L7,c7,o7=shrink(L8,2),shrink(c8,2),shrink(thick(o8,3),2)
ov=comp(L7,c7,np.maximum(o7,thick(o7,3)*.55)); ov.save(f"{O}/geral.webp",quality=72,method=6); print("geral",ov.size,os.path.getsize(f"{O}/geral.webp"))
def lat(yy,z):return math.degrees(math.atan(math.sinh(math.pi*(1-2*yy/2**z))))
print("bounds",lat(Y1+1,9),X0/512*360-180,lat(Y0,9),(X1+1)/512*360-180)
# faixas ao norte e ao sul, para telas em pé
for nome,a,b in (("norte",Y0-8,Y0-1),("sul",Y1+1,Y1+12)):
  l,k,w=render(9,8,X0,a,X1-X0+1,b-a+1)
  for _ in range(2): w=thick(w,3); l,k,w=shrink(l,2),shrink(k,2),shrink(w,2)
  comp(l,k,np.maximum(w,thick(w,3)*.55)).save(f"{O}/{nome}.webp",quality=66,method=6); print(nome,lat(b+1,9),lat(a,9),os.path.getsize(f"{O}/{nome}.webp"))
x0,x1,y0,y1=x(-61.2,11),x(-59.3,11),y(-2.75,11),y(-3.75,11); x0-=x0%2;x1+=1-x1%2;y0-=y0%2;y1+=1-y1%2
L,c,o=render(11,10,x0,y0,x1-x0+1,y1-y0+1,16)
D=comp(L,c,o);tiles(D,11,x0,y0);D.resize((D.width//2,D.height//2),Image.LANCZOS)
tiles(D.resize((D.width//2,D.height//2),Image.LANCZOS),10,x0//2,y0//2)
print("detalhe",lat(y1+1,11),x0/2048*360-180,lat(y0,11),(x1+1)/2048*360-180,n)
D.resize((D.width//2,D.height//2)).save("d.jpg",quality=85);ov.save("ov.jpg",quality=85)
