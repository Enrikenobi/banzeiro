"""Gera src/data/municipios.json: as 62 cidades do Amazonas com contorno em SVG.
Uso: python3 -I scripts/mapa/municipios.py municipios-poligonos.json src/data/municipios.json
Entrada: pacote npm ibge-cidades-com-poligonos (divisas do IBGE, licença ISC)."""
import json, re, sys, unicodedata
W = 1000
am = [x for x in json.load(open(sys.argv[1])) if x["ufSigla"] == "AM"]
assert len(am) == 62
pts = [p for x in am for poly in x["poligono"]["coordinates"] for r in poly for p in r]
w, e = min(p[0] for p in pts), max(p[0] for p in pts)
s, n = min(p[1] for p in pts), max(p[1] for p in pts)
k = (W - 8) / (e - w)
xy = lambda p: (round(4 + (p[0] - w) * k, 1), round(4 + (n - p[1]) * k, 1))
num = lambda v: re.sub(r"\.0$", "", f"{v:.1f}")
slug = lambda t: re.sub(r"[^a-z]+", "-", unicodedata.normalize("NFD", t).encode("ascii", "ignore").decode().lower())
def area(r): return sum(a[0] * b[1] - b[0] * a[1] for a, b in zip(r, r[1:])) / 2
def center(r):
    A = area(r); q = list(zip(r, r[1:]))
    return [round(sum((a[i] + b[i]) * (a[0] * b[1] - b[0] * a[1]) for a, b in q) / (6 * A)) for i in (0, 1)]
out = []
for x in sorted(am, key=lambda x: slug(x["municipioNome"])):
    d, big = "", None
    for poly in x["poligono"]["coordinates"]:
        for ring in poly:
            r = [xy(p) for p in ring]
            if r[0] != r[-1]: r.append(r[0])
            px, py = r[0]; d += f"M{num(px)} {num(py)}l"
            d += " ".join(f"{num(a[0] - b[0])} {num(a[1] - b[1])}" for a, b in zip(r[1:-1], r)) + "z"
            if big is None or abs(area(r)) > abs(area(big)): big = r
    out.append({"code": x["municipioCodigo"], "slug": slug(x["municipioNome"]), "name": x["municipioNome"], "c": center(big), "d": d})
json.dump({"west": w, "north": n, "k": k, "w": W, "h": round(8 + (n - s) * k), "cities": out}, open(sys.argv[2], "w"), ensure_ascii=False, separators=(",", ":"))
