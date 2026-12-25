# Uso: python3 scripts/logo.py rye-latin-400-normal.woff > letras.json  (fonte Rye, licença OFL; precisa de fonttools)
# Desenha o letreiro: contornos da Rye deformados por uma onda, com brilho e lateral em perspectiva.
import math,json,sys
from fontTools.ttLib import TTFont
from fontTools.pens.recordingPen import DecomposingRecordingPen
F=TTFont(sys.argv[1])
gs=F.getGlyphSet();cm=F.getBestCmap();upm=F["head"].unitsPerEm
from fontTools.pens.boundsPen import BoundsPen
bp=BoundsPen(gs);gs[cm[ord("B")]].draw(bp);S=150/bp.bounds[3]
word="Banzeiro"; track=5
x=0; gl=[]
for c in word:
  g=cm[ord(c)];p=DecomposingRecordingPen(gs);gs[g].draw(p);gl.append((p.value,x));x+=gs[g].width*S+track
W=x-track
def warp(px,py):            # py para cima, linha de base em 0
  u=px/W
  s=1+.16*(2*u-1)**2        # pontas mais altas, meio mais baixo
  if py>0: py=py*s
  wave=11*math.sin(2*math.pi*(u*1.05+.02))   # a palavra sobe e desce como banzeiro
  return px+20,186-py-wave
n=lambda v:("%.1f"%v).rstrip("0").rstrip(".")
def lerp(a,b,t):return (a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t)
out=[]
for val,ox in gl:
  d="";cur=None
  for op,a in val:
    pts=[(q[0]*S+ox,q[1]*S) for q in a if q]
    W2=lambda q:"%s %s"%tuple(map(n,warp(*q)))
    if op=="moveTo":d+="M"+W2(pts[0]);cur=pts[0]
    elif op=="lineTo":
      L=math.dist(cur,pts[0])
      if L>30: d+="Q"+W2(lerp(cur,pts[0],.5))+" "+W2(pts[0])
      else: d+="L"+W2(pts[0])
      cur=pts[0]
    elif op=="qCurveTo":
      q=pts
      for i in range(len(q)-1):
        end=q[-1] if i==len(q)-2 else lerp(q[i],q[i+1],.5)
        d+="Q"+W2(q[i])+" "+W2(end)
      cur=q[-1]
    elif op=="curveTo":d+="C"+" ".join(map(W2,pts));cur=pts[-1]
    elif op=="closePath":d+="Z"
  out.append(d)
json.dump({"w":W+40,"letters":out},sys.stdout)
