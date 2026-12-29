"""Blocos de perto (z8 e z9) em volta dos que out.py faz: ao sul, Madeira, Purus e Juruá; a oeste, Javari. Só acrescenta."""
import concurrent.futures as cf, os, time, urllib.error, urllib.request
from build import *
from get import J, T
O = "../../public/mapa"
# Área calculada em z9 (W, E, N, S), com folga para o engrossamento, e primeira e última linha novas em z9 e a primeira em z8.
AREAS = [(150, 175, 260, 271, 265, 269, 133), (150, 157, 258, 267, 259, 265, 130)]
def go(j):
  n, u, z, a, b = j; f = f"raw/{n}_{z}_{a}_{b}.png"
  if os.path.exists(f): return
  for k in range(5):
    try: d = urllib.request.urlopen(u % (z, a, b), timeout=30).read(); open(f, "wb").write(d); return
    except urllib.error.HTTPError as e:
      if e.code == 404: return
    except Exception: pass
    time.sleep(1 + k)
  raise SystemExit(f"faltou {f}")
if __name__ == "__main__":
  os.makedirs("raw", exist_ok=True)
  for W, E, N, S, FIRST9, LAST9, FIRST8 in AREAS:
    jobs = [("w", J, 9, a, b) for a in range(W, E + 1) for b in range(N, S + 1)] + [("h", T, 8, a, b) for a in range(W // 2, E // 2 + 1) for b in range(N // 2, S // 2 + 1)]
    with cf.ThreadPoolExecutor(12) as p: list(p.map(go, jobs))
    L, c, o = render(9, 8, W, N, E - W + 1, S - N + 1)
    def put(img, z, x0, y0, xs, ys):
      for a in xs:
        for b in ys:
          p = f"{O}/{z}/{a}/{b}.webp"
          if os.path.exists(p): continue
          os.makedirs(os.path.dirname(p), exist_ok=True)
          i, j = (a - x0) * 256, (b - y0) * 256
          img.crop((i, j, i + 256, j + 256)).save(p, quality=62, method=4)
    put(comp(L, c, thick(o, 3)), 9, W, N, range(W + 1, E), range(FIRST9, LAST9 + 1))
    L8, c8, o8 = shrink(L, 2), shrink(c, 2), shrink(thick(o, 3), 2)
    put(comp(L8, c8, thick(o8, 3)), 8, W // 2, N // 2, range(W // 2, E // 2 + 1), range(FIRST8, LAST9 // 2 + 1))
