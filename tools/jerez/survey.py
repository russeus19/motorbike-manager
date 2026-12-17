"""Reconstruye la malla de cotas y la línea de referencia. No se ejecuta en el juego.

python tools/jerez/survey.py DIRECTORIO   (elev.tif y aerea.jpg, ver docs/jerez.md)
Fuentes derivadas de MDT05 y PNOA-MA © Instituto Geográfico Nacional (CC BY 4.0).
"""
from pathlib import Path
import json
import sys

import numpy as np
from PIL import Image
from scipy.interpolate import CubicSpline
from scipy.ndimage import map_coordinates, gaussian_filter1d, gaussian_filter

folder = Path(sys.argv[1])
# Anclas en metros desde E 228000, N 4067700 (ETRS89 / UTM 30N).
# X crece al este y Z al sur. El origen longitudinal es la parrilla, antes del ovni.
controls = [

    (1121, 745), (1090, 664), (1062, 592), (1032, 516), (1011, 463), (1006, 442),
    (1009, 425), (1018, 410), (1031, 402), (1048, 399), (1120, 401), (1176, 402),
    (1214, 403), (1229, 406), (1242, 416), (1248, 428), (1248, 441), (1242, 453),
    (1230, 462), (1209, 475), (1187, 491), (1171, 510), (1162, 532), (1159, 556),
    (1160, 610), (1162, 665), (1167, 691), (1176, 715), (1192, 737), (1212, 755),
    (1238, 768), (1270, 777), (1330, 786), (1410, 795), (1483, 805), (1525, 814),
    (1549, 824), (1569, 840), (1582, 861), (1590, 885), (1591, 912), (1587, 936),
    (1577, 960), (1562, 981), (1539, 1001), (1420, 1090), (1300, 1180), (1181, 1268),
    (1070, 1350), (1056, 1357), (1041, 1359), (1027, 1354), (1017, 1344), (1014, 1330),
    (1018, 1314), (1049, 1261), (1089, 1194), (1108, 1159), (1116, 1124), (1114, 1092),
    (1102, 1061), (1076, 1023), (1029, 960), (993, 914), (971, 896), (946, 886),
    (921, 882), (896, 887), (867, 900), (845, 921), (832, 944), (819, 979),
    (798, 1039), (769, 1114), (758, 1131), (741, 1139), (722, 1141), (703, 1135),
    (677, 1117), (642, 1090), (629, 1078), (624, 1062), (625, 1045), (634, 1025),
    (673, 955), (713, 880), (743, 824), (760, 802), (782, 788), (806, 781),
    (831, 779), (863, 782), (909, 789), (959, 795), (977, 801), (990, 812),
    (1013, 843), (1060, 906), (1107, 969), (1159, 1038), (1172, 1049), (1187, 1053),
    (1204, 1050), (1217, 1040), (1224, 1026), (1224, 1013), (1218, 996), (1187, 915),
    (1154, 830),
]


def distances(p):
    return np.r_[0, np.cumsum(np.linalg.norm(np.diff(p, axis=0), axis=1))]


points = np.asarray(controls + [controls[0]])
d = distances(points)
xy = CubicSpline(d, points, bc_type='periodic')(np.linspace(0, d[-1], 17601))
s = distances(xy)
x, z = CubicSpline(s, xy, bc_type='periodic')(np.linspace(0, s[-1], 1081)[:-1]).T
elevation = Image.open(folder / 'elev.tif')
assert elevation.size == (560, 500)
assert elevation.tag_v2[33922][3:5] == (227700, 4068000)
assert elevation.tag_v2[33550][:2] == (5, 5)
dem = np.array(elevation, dtype=float)
# El servicio entrega cotas enteras. Filtrarlas en bucle elimina los escalones de un metro.
profile = map_coordinates(dem, [(z+300)/5-.5, (x+300)/5-.5], order=1)
height = gaussian_filter1d(profile, 5, mode='wrap')
# Muestras cada 10 m. Un entero por nodo: cota en decímetros y clase del terreno.
# 0 tierra, 1 sembrado, 2 matorral, 3 arbolado, 4 urbanizado, 5 gravilla, 6 agua.
ortho = np.asarray(Image.open(folder / 'aerea.jpg'), dtype=float)
assert ortho.shape == (1800, 2200, 3)
r, g, b = [gaussian_filter(c, 2.5)[::10, ::10] for c in ortho.transpose(2, 0, 1)]
kind = np.select([(r < 66) & (g < 69), (r < 91) & (r-g < 8), (r < 130) & (r-g < 5),
                  (b > r-8) | ((r-b < 21) & (r > 132)), r > 179],
                 [3, 2, 1, 4, 5], default=0)
u, v = np.meshgrid(np.arange(220)*10, np.arange(180)*10)
kind[((u-756)**2 + (v-909)**2*1.6) < 22**2] = 6
y = map_coordinates(gaussian_filter(dem, .85), [(v+300)/5-.5, (u+300)/5-.5], order=1)
grid = (np.round(y*10).astype(int)*10+kind).tolist()
axis = np.round(np.stack((x, z, height), axis=1), 3).tolist()
out = Path(__file__).resolve().parents[2] / 'src/components/race3d/jerez'
out.mkdir(exist_ok=True, parents=True)
with (out / 'survey.json').open('w', encoding='utf8', newline='\n') as f:
    f.write('{"axis":[\n' + ',\n'.join(json.dumps(a) for a in axis) + '],\n')
    f.write('"grid":[\n' + ',\n'.join(json.dumps(a, separators=(',', ':')) for a in grid) + ']}\n')
print(f'{len(axis)} estaciones, cota {height.min():.2f} a {height.max():.2f} m.')
