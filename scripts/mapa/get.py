import math,os,sys,concurrent.futures as c,urllib.request,time
def x(l,z):return int((l+180)/360*2**z)
def y(a,z):return int((1-math.asinh(math.tan(math.radians(a)))/math.pi)/2*2**z)
J="https://storage.googleapis.com/global-surface-water/tiles2021/occurrence/%d/%d/%d.png"
T="https://s3.amazonaws.com/elevation-tiles-prod/terrarium/%d/%d/%d.png"
jobs=[]
for n,u,z,w,s,e,no in (("w",J,9,-74,-18.5,-51,10.8),("h",T,8,-74,-18.5,-51,10.8),("w",J,11,-61.2,-3.75,-59.3,-2.75),("h",T,10,-61.2,-3.75,-59.3,-2.75)):
  m=4 if z in(9,) else 2
  a0,a1,b0,b1=x(w,z),x(e,z),y(no,z),y(s,z)
  a0-=a0%m;b0-=b0%m;a1+=m-1-a1%m;b1+=m-1-b1%m
  for a in range(a0,a1+1):
    for b in range(b0,b1+1): jobs.append((n,u,z,a,b))
def go(j):
  n,u,z,a,b=j;f=f"raw/{n}_{z}_{a}_{b}.png"
  if os.path.exists(f):return
  for k in range(5):
    try:
      d=urllib.request.urlopen(u%(z,a,b),timeout=30).read();open(f,"wb").write(d);return
    except urllib.error.HTTPError as e:
      if e.code==404:return j
    except Exception:pass
    time.sleep(1+k)
  return j
if __name__=="__main__":
  os.makedirs("raw",exist_ok=True)
  with c.ThreadPoolExecutor(24) as p: bad=[r for r in p.map(go,jobs) if r]
  print(len(jobs),"missing",len(bad),bad[:3])
