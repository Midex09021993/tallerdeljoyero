"""Genera la geometria provisional (matriz de puntos) del mapa de Hispanoamerica.

Los contornos son aproximados y de baja resolucion (escritos a mano en lon/lat).
Salida: modulo TypeScript con runs por pais + anillos simplificados para zonas
interactivas, y (opcional) un PNG de vista previa.

Uso:
    python3 scripts/mapa-hispanoamerica/build_geo.py \
        src/components/comunidad/mapa-hispanoamerica-geo.ts [vista-previa.png]
"""
import json
import math
import sys

# ---------------------------------------------------------------- proyeccion
LON0, LAT0 = -118.0, 33.0
KX, KY = 9.66, 10.0          # unidades de viewBox por grado
W, H = 812, 890
STEP = 5.6                   # separacion de la matriz de puntos


def prj(lon, lat):
    return ((lon - LON0) * KX, (LAT0 - lat) * KY)


# ---------------------------------------------------------------- geometria
R = {}

R["mexico"] = [
    [(-114.8, 32.5), (-111.1, 31.3), (-108.2, 31.3), (-108.2, 31.8), (-106.5, 31.8), (-104.9, 30.6),
     (-104.5, 29.6), (-103.1, 29.0), (-102.4, 29.8), (-101.4, 29.8), (-100.3, 28.3), (-99.5, 27.5),
     (-99.1, 26.4), (-98.2, 26.05), (-97.15, 25.95), (-97.4, 25.0), (-97.7, 23.9), (-97.8, 22.5),
     (-97.4, 21.3), (-97.2, 20.6), (-96.4, 19.4), (-95.9, 18.8), (-94.8, 18.2), (-93.5, 18.4),
     (-92.6, 18.6), (-91.7, 18.6), (-90.7, 19.4), (-90.5, 20.0), (-90.4, 21.0), (-89.5, 21.3),
     (-88.2, 21.6), (-87.2, 21.5), (-86.8, 21.1), (-87.4, 20.2), (-87.5, 19.3), (-87.8, 18.3),
     (-88.3, 18.5), (-89.15, 17.95), (-90.98, 17.82), (-90.98, 17.25), (-91.4, 16.5), (-91.7, 16.05),
     (-92.2, 15.25), (-92.2, 14.55), (-93.5, 15.6), (-94.6, 16.2), (-95.5, 15.9), (-96.6, 15.65),
     (-97.8, 15.95), (-99.0, 16.6), (-100.3, 17.0), (-101.4, 17.6), (-102.5, 18.0), (-103.5, 18.3),
     (-104.4, 19.0), (-105.2, 19.9), (-105.7, 20.4), (-105.3, 20.7), (-105.3, 21.5), (-105.6, 22.4),
     (-106.4, 23.2), (-107.5, 24.5), (-108.8, 25.6), (-109.4, 26.5), (-110.9, 27.9), (-111.9, 28.8),
     (-112.7, 30.0), (-113.6, 31.2), (-114.8, 31.8)],
    [(-117.1, 32.5), (-114.8, 32.5), (-114.7, 31.8), (-114.3, 30.7), (-113.5, 29.0), (-112.3, 27.3),
     (-111.3, 25.9), (-110.3, 24.2), (-109.5, 23.0), (-110.2, 23.1), (-111.5, 24.1), (-112.2, 25.0),
     (-113.3, 26.3), (-114.5, 27.6), (-115.1, 27.9), (-115.7, 29.3), (-116.1, 30.6), (-116.7, 31.8)],
]

R["guatemala"] = [[(-92.2, 14.55), (-92.2, 15.25), (-91.7, 16.05), (-91.4, 16.5), (-90.98, 17.25),
                   (-90.98, 17.82), (-89.15, 17.82), (-89.15, 16.0), (-88.95, 15.9), (-88.6, 15.75),
                   (-88.25, 15.7), (-88.9, 15.3), (-89.35, 14.45), (-90.1, 13.74), (-91.2, 13.9)]]
R["belice"] = [[(-89.15, 17.82), (-88.3, 18.5), (-88.1, 17.5), (-88.3, 16.2), (-88.95, 15.9), (-89.15, 16.0)]]
R["honduras"] = [[(-88.25, 15.7), (-86.0, 15.95), (-84.5, 15.8), (-83.2, 15.0), (-84.3, 14.7), (-85.0, 14.0),
                  (-85.7, 13.9), (-86.7, 13.7), (-87.3, 13.0), (-87.65, 13.2), (-88.2, 13.85), (-89.15, 14.3),
                  (-89.35, 14.45), (-88.9, 15.3)]]
R["el-salvador"] = [[(-89.35, 14.43), (-88.2, 13.85), (-87.8, 13.3), (-88.4, 13.15), (-89.5, 13.45), (-90.1, 13.74)]]
R["nicaragua"] = [[(-87.3, 13.0), (-86.7, 13.7), (-85.7, 13.9), (-85.0, 14.0), (-84.3, 14.7), (-83.2, 15.0),
                   (-83.4, 14.3), (-83.6, 13.0), (-83.7, 12.0), (-83.7, 10.95), (-84.7, 10.95), (-85.7, 11.1),
                   (-86.8, 12.05), (-87.5, 12.8)]]
R["costa-rica"] = [[(-85.7, 11.1), (-84.7, 10.95), (-83.7, 10.95), (-83.4, 10.4), (-82.56, 9.57), (-82.9, 9.45),
                    (-83.0, 8.9), (-82.9, 8.3), (-83.5, 8.4), (-84.1, 9.35), (-84.9, 9.9), (-85.8, 10.4)]]
R["panama"] = [[(-82.56, 9.57), (-81.6, 9.0), (-80.4, 9.25), (-79.3, 9.45), (-78.1, 9.25), (-77.35, 8.67),
                (-77.9, 7.25), (-78.5, 8.1), (-79.4, 8.95), (-80.0, 8.3), (-80.4, 7.3), (-81.2, 7.65),
                (-82.2, 8.2), (-82.9, 8.3), (-83.0, 8.9), (-82.9, 9.45)]]
R["cuba"] = [[(-84.95, 21.9), (-83.9, 22.8), (-82.4, 23.2), (-81.0, 23.1), (-79.5, 22.7), (-78.5, 22.5),
              (-77.5, 21.7), (-76.0, 21.15), (-75.7, 20.9), (-74.15, 20.25), (-75.0, 19.9), (-76.3, 19.95),
              (-77.7, 19.85), (-78.1, 20.6), (-79.2, 21.6), (-80.2, 21.9), (-81.2, 22.1), (-81.8, 22.2),
              (-83.0, 22.15), (-84.4, 21.9)]]
R["republica-dominicana"] = [[(-71.65, 19.9), (-70.0, 19.85), (-69.3, 19.3), (-68.35, 18.6), (-69.0, 18.4),
                              (-70.0, 18.3), (-70.6, 18.2), (-71.4, 17.6), (-71.7, 17.75), (-71.75, 18.4),
                              (-71.7, 19.0), (-71.75, 19.7)]]
R["haiti"] = [[(-71.75, 19.7), (-72.2, 19.9), (-73.4, 19.8), (-72.8, 19.2), (-73.5, 18.4), (-74.4, 18.4),
               (-73.0, 18.2), (-71.75, 18.0), (-71.75, 18.5)]]
R["puerto-rico"] = [[(-67.25, 18.4), (-65.7, 18.4), (-65.7, 18.0), (-67.2, 17.95)]]

R["colombia"] = [[(-77.35, 8.67), (-76.9, 8.55), (-76.4, 9.3), (-75.6, 10.4), (-74.8, 11.0), (-74.2, 11.3),
                  (-73.0, 11.35), (-72.0, 12.0), (-71.3, 12.45), (-71.35, 11.85), (-72.1, 11.1), (-72.5, 10.8),
                  (-72.4, 9.9), (-72.0, 9.0), (-72.45, 8.4), (-72.0, 7.0), (-70.9, 7.0), (-70.0, 6.9),
                  (-69.0, 6.2), (-67.6, 6.2), (-67.8, 5.7), (-67.5, 4.5), (-67.6, 3.0), (-67.4, 2.2), (-67.0, 1.2),
                  (-69.8, 1.1), (-70.0, 0.6), (-69.4, -1.0), (-69.9, -2.5), (-69.95, -4.2), (-70.7, -3.8),
                  (-71.8, -2.2), (-73.0, -2.3), (-74.0, -1.0), (-75.4, -0.15), (-77.0, 0.35), (-77.7, 0.85),
                  (-78.85, 1.4), (-78.8, 1.8), (-77.9, 2.7), (-77.05, 3.9), (-77.35, 6.2), (-77.9, 7.25)]]
R["venezuela"] = [[(-71.35, 11.85), (-70.2, 11.55), (-70.0, 12.2), (-69.5, 11.5), (-68.0, 10.55), (-66.9, 10.6),
                   (-65.0, 10.2), (-64.0, 10.65), (-62.2, 10.7), (-61.9, 10.0), (-61.4, 8.6), (-60.0, 8.55),
                   (-59.85, 8.2), (-60.5, 7.3), (-60.7, 6.0), (-60.0, 5.2), (-61.2, 4.5), (-62.9, 4.0),
                   (-64.0, 4.1), (-64.5, 3.8), (-64.2, 2.5), (-63.4, 2.2), (-64.0, 1.3), (-65.3, 0.8), (-66.9, 1.2),
                   (-67.4, 2.2), (-67.6, 3.0), (-67.5, 4.5), (-67.8, 5.7), (-67.6, 6.2), (-69.0, 6.2), (-70.0, 6.9),
                   (-70.9, 7.0), (-72.0, 7.0), (-72.45, 8.4), (-72.0, 9.0), (-72.4, 9.9), (-72.5, 10.8), (-72.1, 11.1)]]
R["ecuador"] = [[(-78.85, 1.4), (-77.7, 0.85), (-77.0, 0.35), (-75.4, -0.15), (-75.6, -1.5), (-76.6, -2.3),
                 (-77.8, -3.0), (-78.4, -3.6), (-78.7, -4.6), (-79.5, -4.6), (-80.3, -4.4), (-80.3, -3.4),
                 (-80.0, -2.8), (-80.9, -2.2), (-80.7, -1.0), (-80.1, 0.1), (-79.8, 1.0)]]
R["peru"] = [[(-80.3, -3.4), (-80.3, -4.4), (-79.5, -4.6), (-78.7, -4.6), (-78.4, -3.6), (-77.8, -3.0), (-76.6, -2.3),
              (-75.6, -1.5), (-75.4, -0.15), (-74.0, -1.0), (-73.0, -2.3), (-71.8, -2.2), (-70.7, -3.8), (-69.95, -4.2),
              (-71.5, -4.5), (-72.9, -7.5), (-73.7, -7.35), (-73.2, -8.4), (-72.2, -9.2), (-70.6, -9.5), (-70.5, -11.0),
              (-69.6, -10.95), (-68.7, -12.5), (-69.0, -13.6), (-69.4, -14.5), (-68.9, -15.2), (-69.1, -16.2),
              (-69.5, -17.5), (-70.4, -18.35), (-71.5, -17.3), (-73.0, -16.2), (-74.5, -15.2), (-75.5, -14.0),
              (-76.3, -13.4), (-77.1, -12.0), (-78.5, -10.0), (-79.0, -8.1), (-80.0, -6.5), (-81.2, -5.0),
              (-81.3, -4.7), (-80.9, -4.2)]]
R["bolivia"] = [[(-69.6, -10.95), (-68.7, -11.1), (-65.3, -9.7), (-64.4, -12.2), (-62.0, -13.0), (-60.2, -13.6),
                 (-60.0, -16.3), (-58.2, -16.3), (-58.4, -19.4), (-57.85, -19.95), (-58.0, -20.0), (-62.3, -20.55),
                 (-62.65, -22.25), (-64.3, -22.8), (-65.0, -22.1), (-66.2, -22.5), (-67.2, -22.8), (-67.8, -22.9),
                 (-68.2, -21.4), (-68.5, -19.9), (-69.0, -18.5), (-69.5, -17.5), (-69.1, -16.2), (-68.9, -15.2),
                 (-69.4, -14.5), (-69.0, -13.6), (-68.7, -12.5)]]
R["chile"] = [[(-70.35, -18.4), (-69.5, -17.5), (-69.0, -18.5), (-68.5, -19.9), (-68.2, -21.4), (-67.8, -22.9),
               (-67.2, -23.8), (-68.2, -25.0), (-68.4, -26.5), (-68.6, -28.0), (-69.8, -30.0), (-70.1, -32.0),
               (-70.0, -33.5), (-70.4, -35.0), (-71.0, -37.0), (-71.5, -39.0), (-71.8, -41.0), (-71.9, -43.0),
               (-72.5, -45.0), (-72.8, -47.0), (-73.3, -49.0), (-72.5, -50.5), (-72.2, -51.7), (-71.0, -52.0),
               (-69.2, -52.5), (-68.4, -52.4), (-68.6, -52.7), (-68.6, -54.9), (-67.3, -55.9), (-70.5, -54.9),
               (-73.5, -53.0), (-75.4, -50.0), (-75.6, -46.6), (-74.0, -43.5), (-74.0, -42.0), (-73.7, -39.5),
               (-73.4, -37.5), (-73.0, -36.8), (-72.5, -35.0), (-71.6, -33.0), (-71.5, -30.0), (-71.4, -28.5),
               (-70.9, -26.0), (-70.4, -23.6), (-70.2, -20.2)]]
R["argentina"] = [[(-62.65, -22.25), (-64.3, -22.8), (-65.0, -22.1), (-66.2, -22.5), (-67.2, -22.8), (-67.8, -22.9),
                   (-67.2, -23.8), (-68.2, -25.0), (-68.4, -26.5), (-68.6, -28.0), (-69.8, -30.0), (-70.1, -32.0),
                   (-70.0, -33.5), (-70.4, -35.0), (-71.0, -37.0), (-71.5, -39.0), (-71.8, -41.0), (-71.9, -43.0),
                   (-72.5, -45.0), (-72.8, -47.0), (-73.3, -49.0), (-72.5, -50.5), (-72.2, -51.7), (-71.0, -52.0),
                   (-69.2, -52.5), (-68.4, -52.4), (-68.6, -52.7), (-68.6, -54.9), (-66.5, -54.9), (-65.5, -54.0),
                   (-66.0, -52.0), (-68.0, -50.5), (-67.5, -49.3), (-65.8, -47.8), (-67.5, -45.9), (-65.3, -44.0),
                   (-64.0, -42.5), (-65.0, -40.8), (-62.2, -39.1), (-57.5, -38.0), (-56.7, -36.5), (-57.5, -35.0),
                   (-58.4, -33.9), (-58.2, -32.5), (-58.1, -31.4), (-57.65, -30.2), (-56.0, -28.5), (-55.7, -27.4),
                   (-55.2, -27.0), (-54.6, -25.6), (-55.2, -27.0), (-57.0, -27.45), (-58.6, -27.3), (-57.7, -25.3),
                   (-59.5, -24.2), (-61.0, -23.0)]]
R["paraguay"] = [[(-58.0, -20.0), (-57.9, -22.1), (-55.8, -22.3), (-55.6, -24.0), (-54.3, -24.1), (-54.3, -25.5),
                  (-54.6, -25.6), (-55.2, -27.0), (-57.0, -27.45), (-58.6, -27.3), (-57.7, -25.3), (-59.5, -24.2),
                  (-61.0, -23.0), (-62.65, -22.25), (-62.3, -20.55)]]
R["uruguay"] = [[(-57.65, -30.2), (-56.5, -30.2), (-55.55, -30.9), (-53.9, -31.9), (-53.4, -33.7), (-54.5, -34.7),
                 (-56.2, -34.9), (-57.8, -34.5), (-58.4, -33.9), (-58.2, -32.5), (-58.1, -31.4)]]

# vecinos no hispanohablantes (solo contexto visual, atenuados)
R["guayanas"] = [[(-61.4, 8.55), (-60.0, 8.55), (-59.8, 8.2), (-58.8, 7.0), (-58.2, 6.8), (-55.5, 5.9),
                  (-54.0, 5.8), (-52.3, 4.9), (-51.6, 4.1), (-54.0, 2.2), (-56.5, 2.0), (-59.0, 1.4), (-60.0, 5.2),
                  (-60.7, 6.0), (-60.5, 7.3)]]
R["brasil"] = [[(-53.4, -33.7), (-51.0, -31.0), (-48.5, -27.5), (-48.0, -25.0), (-44.0, -23.0), (-41.0, -22.0),
                (-39.0, -18.0), (-38.5, -13.0), (-35.0, -8.0), (-34.8, -6.0), (-35.5, -5.2), (-38.0, -3.7),
                (-41.0, -2.9), (-44.0, -2.5), (-47.0, -0.8), (-50.0, 0.0), (-51.6, 4.1), (-54.0, 2.2),
                (-56.5, 2.0), (-59.0, 1.4), (-60.7, 4.5), (-64.0, 4.1), (-64.5, 3.8), (-66.9, 1.2), (-69.8, 1.1),
                (-70.0, -4.2), (-73.7, -7.35), (-72.9, -9.2), (-70.6, -11.0), (-68.7, -11.1), (-65.3, -9.7),
                (-64.4, -12.2), (-62.0, -13.0), (-60.2, -13.6), (-60.0, -16.3), (-58.2, -16.3), (-58.4, -19.4),
                (-57.85, -19.95), (-57.9, -22.1), (-55.8, -22.3), (-55.6, -24.0), (-54.3, -24.1), (-54.3, -25.5),
                (-54.6, -25.6), (-55.2, -27.0), (-56.0, -28.2), (-57.6, -30.2), (-56.5, -30.2), (-55.55, -30.9),
                (-53.9, -31.9)]]

NOMBRES = {
    "mexico": "México", "guatemala": "Guatemala", "honduras": "Honduras", "el-salvador": "El Salvador",
    "nicaragua": "Nicaragua", "costa-rica": "Costa Rica", "panama": "Panamá", "cuba": "Cuba",
    "republica-dominicana": "República Dominicana", "puerto-rico": "Puerto Rico", "colombia": "Colombia",
    "venezuela": "Venezuela", "ecuador": "Ecuador", "peru": "Perú", "bolivia": "Bolivia", "chile": "Chile",
    "argentina": "Argentina", "paraguay": "Paraguay", "uruguay": "Uruguay",
}
VECINOS = ["belice", "haiti", "guayanas", "brasil"]
# prioridad: pequenos primero para que ganen en solapes; vecinos al final
ORDEN = ["puerto-rico", "el-salvador", "costa-rica", "panama", "republica-dominicana", "cuba", "guatemala",
         "honduras", "nicaragua", "ecuador", "uruguay", "paraguay", "colombia", "venezuela", "peru", "bolivia",
         "chile", "argentina", "mexico"] + ["belice", "haiti", "guayanas", "brasil"]

# ---------------------------------------------------------------- utilidades
P = {k: [[prj(*pt) for pt in ring] for ring in rings] for k, rings in R.items()}


def inside(x, y, ring):
    c = False
    n = len(ring)
    j = n - 1
    for i in range(n):
        xi, yi = ring[i]
        xj, yj = ring[j]
        if (yi > y) != (yj > y) and x < (xj - xi) * (y - yi) / (yj - yi + 1e-12) + xi:
            c = not c
        j = i
    return c


def dist_seg(px, py, ax, ay, bx, by):
    dx, dy = bx - ax, by - ay
    t = 0 if dx == dy == 0 else max(0, min(1, ((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy)))
    return math.hypot(px - (ax + t * dx), py - (ay + t * dy))


def dist_ring(px, py, ring):
    best = 1e9
    for i in range(len(ring)):
        a, b = ring[i], ring[(i + 1) % len(ring)]
        best = min(best, dist_seg(px, py, a[0], a[1], b[0], b[1]))
    return best


def owner(x, y):
    for k in ORDEN:
        for ring in P[k]:
            if inside(x, y, ring):
                return k
    # huecos entre vecinos: cerca (<GAP) de al menos dos paises distintos
    near = set()
    for k in ORDEN:
        for ring in P[k]:
            if dist_ring(x, y, ring) < 3.4:
                near.add(k)
    if len(near) >= 2:
        for k in ORDEN:
            if k in near:
                return k
    return None


def area_centroid_pre(ring):
    a = cx = cy = 0.0
    for i in range(len(ring)):
        x0, y0 = ring[i]
        x1, y1 = ring[(i + 1) % len(ring)]
        f = x0 * y1 - x1 * y0
        a += f
        cx += (x0 + x1) * f
        cy += (y0 + y1) * f
    a *= 0.5
    return cx / (6 * a), cy / (6 * a), abs(a)


cols = int(W // STEP)
rows = int(H // STEP)
cells = {}
for r in range(rows):
    for c in range(cols):
        x, y = c * STEP + STEP / 2, r * STEP + STEP / 2
        o = owner(x, y)
        if o:
            cells[(r, c)] = o

for k in ORDEN:
    if k in NOMBRES and sum(1 for o in cells.values() if o == k) < 3:
        cx, cy, _ = max((area_centroid_pre(r) for r in P[k]), key=lambda t: t[2])
        best = min(((r, c) for r in range(rows) for c in range(cols)),
                   key=lambda rc: (rc[1] * STEP + STEP / 2 - cx) ** 2 + (rc[0] * STEP + STEP / 2 - cy) ** 2)
        cells[best] = k

runs = {k: [] for k in ORDEN}
for r in range(rows):
    c = 0
    while c < cols:
        o = cells.get((r, c))
        if not o:
            c += 1
            continue
        s = c
        while c + 1 < cols and cells.get((r, c + 1)) == o:
            c += 1
        runs[o].append((r, s, c - s + 1))
        c += 1


def area_centroid(ring):
    a = cx = cy = 0.0
    for i in range(len(ring)):
        x0, y0 = ring[i]
        x1, y1 = ring[(i + 1) % len(ring)]
        f = x0 * y1 - x1 * y0
        a += f
        cx += (x0 + x1) * f
        cy += (y0 + y1) * f
    a *= 0.5
    if abs(a) < 1e-9:
        return ring[0][0], ring[0][1], 0
    return cx / (6 * a), cy / (6 * a), abs(a)


def simplify(ring, tol=2.2):
    """Douglas-Peucker abierto sobre anillo."""
    def dp(pts):
        if len(pts) < 3:
            return pts
        a, b = pts[0], pts[-1]
        dmax, idx = 0, 0
        for i in range(1, len(pts) - 1):
            d = dist_seg(pts[i][0], pts[i][1], a[0], a[1], b[0], b[1])
            if d > dmax:
                dmax, idx = d, i
        if dmax > tol:
            return dp(pts[:idx + 1])[:-1] + dp(pts[idx:])
        return [a, b]
    return dp(ring + [ring[0]])[:-1]


info = {}
for k in ORDEN:
    best = max((area_centroid(r) for r in P[k]), key=lambda t: t[2])
    # el centro visual: media de las celdas de puntos (mas fiel que el centroide del contorno)
    pts = [(c * STEP + STEP / 2, r * STEP + STEP / 2) for (r, c), o in cells.items() if o == k]
    if pts:
        mx = sum(p[0] for p in pts) / len(pts)
        my = sum(p[1] for p in pts) / len(pts)
        # elegir la celda del pais mas cercana a la media (para que el marcador caiga dentro)
        mx, my = min(pts, key=lambda p: (p[0] - mx) ** 2 + (p[1] - my) ** 2)
    else:
        mx, my = best[0], best[1]
    info[k] = {
        "centro": (round(mx, 1), round(my, 1)),
        "anillos": [[(round(x, 1), round(y, 1)) for x, y in simplify(r)] for r in P[k]],
        "runs": runs[k],
        "puntos": len(pts),
    }

# ---------------------------------------------------------------- salida TS
out = []
out.append("// Archivo generado por scripts/mapa-hispanoamerica/build_geo.py. No editar a mano.")
out.append("// GEOMETRÍA PROVISIONAL: contornos aproximados y de baja resolución (matriz de puntos).")
out.append("// Sustituir por datos oficiales (p. ej. Natural Earth 1:50m) cuando estén disponibles.")
out.append("")
out.append("export const MAPA = { ancho: %d, alto: %d, paso: %g } as const;" % (W, H, STEP))
out.append("")
out.append("export type PaisGeo = {")
out.append("  id: string;")
out.append("  hispano: boolean;")
out.append("  centro: readonly [number, number];")
out.append("  /** Contornos en unidades del viewBox, solo para las zonas interactivas. */")
out.append("  anillos: ReadonlyArray<ReadonlyArray<readonly [number, number]>>;")
out.append("  /** Filas de la matriz de puntos: [fila, columna inicial, cantidad]. */")
out.append("  runs: ReadonlyArray<readonly [number, number, number]>;")
out.append("};")
out.append("")
out.append("export const PAISES_GEO: ReadonlyArray<PaisGeo> = [")
for k in ORDEN:
    i = info[k]
    hispano = k in NOMBRES
    out.append("  {")
    out.append('    id: "%s",' % k)
    out.append("    hispano: %s," % ("true" if hispano else "false"))
    out.append("    centro: [%g, %g]," % i["centro"])
    out.append("    anillos: " + json.dumps(i["anillos"], separators=(",", ":")) + ",")
    out.append("    runs: " + json.dumps(i["runs"], separators=(",", ":")) + ",")
    out.append("  },")
out.append("];")
ts = "\n".join(out) + "\n"
with open(sys.argv[1], "w") as f:
    f.write(ts)

# ---------------------------------------------------------------- vista previa
if len(sys.argv) < 3:
    sys.exit(0)
try:
    import matplotlib
    matplotlib.use("Agg")
    import matplotlib.pyplot as plt
except ImportError:
    print("matplotlib no está instalado: se omite la vista previa")
    sys.exit(0)

fig, ax = plt.subplots(figsize=(8.2, 9), dpi=110)
fig.patch.set_facecolor("#0d1620")
ax.set_facecolor("#0d1620")
palette = {"hisp": "#C5A36B", "vec": "#26394a"}
cols_pal = {}
import colorsys
for n, k in enumerate(ORDEN):
    if k in NOMBRES:
        h = (n * 0.137) % 1
        cols_pal[k] = colorsys.hsv_to_rgb(h, 0.55, 0.95)
    else:
        cols_pal[k] = (0.2, 0.28, 0.35)
for k in ORDEN:
    xs, ys = [], []
    for (r, c, n) in runs[k]:
        for t in range(n):
            xs.append((c + t) * STEP + STEP / 2)
            ys.append(r * STEP + STEP / 2)
    ax.scatter(xs, ys, s=4.5, color=cols_pal[k], linewidths=0)
    for ring in info[k]["anillos"]:
        rr = ring + [ring[0]]
        ax.plot([p[0] for p in rr], [p[1] for p in rr], lw=0.4, color="white", alpha=0.35)
    if k in NOMBRES:
        ax.text(info[k]["centro"][0], info[k]["centro"][1], NOMBRES[k], color="white", fontsize=5.5, ha="center")
ax.set_xlim(0, W)
ax.set_ylim(H, 0)
ax.set_aspect("equal")
ax.axis("off")
plt.tight_layout(pad=0)
plt.savefig(sys.argv[2], facecolor=fig.get_facecolor())
print("puntos totales:", sum(i["puntos"] for i in info.values()))
for k in ORDEN:
    print(k, info[k]["puntos"], len(info[k]["runs"]))
