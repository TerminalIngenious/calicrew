"""
Dessine public/badge-96.png, la pastille de la barre d'état Android.

Android ne lit que le canal alpha d'une icône de barre d'état : la couleur est
jetée, la forme est teintée par le système. L'icône de l'app, un carré plein,
y arrivait donc en carré blanc. D'où cette silhouette sur fond transparent,
épaissie et resserrée pour rester lisible autour de 24 px — la taille à
laquelle elle s'affiche vraiment.

Le fichier est versionné : ce script ne sert qu'à le redessiner.
Lancer : python3 outils/badge-notif.py depuis la racine du dépôt.
"""
import zlib, struct
N, SS = 96, 4
X0, Y0, SPAN = 118.0, 118.0, 276.0

def rrect(x, y, w, h, r):
    def f(px, py):
        if px < x or px > x + w or py < y or py > y + h: return False
        dx = max(x + r - px, 0, px - (x + w - r))
        dy = max(y + r - py, 0, py - (y + h - r))
        return dx * dx + dy * dy <= r * r
    return f

def circle(cx, cy, r):
    return lambda px, py: (px - cx) ** 2 + (py - cy) ** 2 <= r * r

def capsule(x1, y1, x2, y2, w):
    r, dx, dy = w / 2, x2 - x1, y2 - y1
    L = dx * dx + dy * dy
    def f(px, py):
        t = 0 if L == 0 else max(0, min(1, ((px - x1) * dx + (py - y1) * dy) / L))
        return (px - x1 - t * dx) ** 2 + (py - y1 - t * dy) ** 2 <= r * r
    return f

formes = [
    rrect(134, 128, 244, 26, 13),       # la barre, resserrée
    circle(256, 220, 34),               # tête
    rrect(242, 248, 28, 76, 14),        # buste
    capsule(250, 262, 206, 150, 26),    # bras gauche, jusqu'à la barre
    capsule(262, 262, 306, 150, 26),    # bras droit
    capsule(250, 322, 222, 384, 26),    # jambe gauche
    capsule(262, 322, 290, 384, 26),    # jambe droite
]

lignes, opaques = bytearray(), 0
for py in range(N):
    lignes.append(0)
    for px in range(N):
        t = 0
        for sy in range(SS):
            for sx in range(SS):
                ux = X0 + (px + (sx + 0.5) / SS) * SPAN / N
                uy = Y0 + (py + (sy + 0.5) / SS) * SPAN / N
                if any(f(ux, uy) for f in formes): t += 1
        a = round(255 * t / (SS * SS))
        if a > 200: opaques += 1
        lignes += bytes((255, 255, 255, a))

def m(t, d):
    c = t + d
    return struct.pack('>I', len(d)) + c + struct.pack('>I', zlib.crc32(c))

open('public/badge-96.png', 'wb').write(
    b'\x89PNG\r\n\x1a\n' + m(b'IHDR', struct.pack('>IIBBBBB', N, N, 8, 6, 0, 0, 0))
    + m(b'IDAT', zlib.compress(bytes(lignes), 9)) + m(b'IEND', b''))
print('part opaque :', round(100 * opaques / (N * N)), '%')
