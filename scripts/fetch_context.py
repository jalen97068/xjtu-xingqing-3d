import math, os, io, json, time, urllib.request, concurrent.futures as cf
from PIL import Image
Image.MAX_IMAGE_PIXELS = None

BASE = r'C:\Users\JMM\Doubao\chats\2026-12-13\new-chat\xjtu-xingqing'
OUT = os.path.join(BASE, 'assets', 'textures')
os.makedirs(OUT, exist_ok=True)

LON_MIN, LON_MAX = 108.955, 109.013
LAT_MIN, LAT_MAX = 34.223, 34.273
Z = 17

def deg2num(lat, lon, z):
    n = 2.0 ** z
    x = (lon + 180.0) / 360.0 * n
    lat_r = math.radians(lat)
    y = (1.0 - math.log(math.tan(lat_r) + 1.0/math.cos(lat_r)) / math.pi) / 2.0 * n
    return x, y

x0, y0 = deg2num(LAT_MAX, LON_MIN, Z)
x1, y1 = deg2num(LAT_MIN, LON_MAX, Z)
tx0, ty0 = int(math.floor(x0)), int(math.floor(y0))
tx1, ty1 = int(math.floor(x1)), int(math.floor(y1))
print('tiles', tx0, tx1, ty0, ty1, 'count', (tx1-tx0+1)*(ty1-ty0+1))

def fetch(args):
    x, y = args
    url = f'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{Z}/{y}/{x}'
    for attempt in range(3):
        try:
            req = urllib.request.Request(url, headers={'User-Agent':'Mozilla/5.0 campus-sandbox'})
            with urllib.request.urlopen(req, timeout=30) as r:
                data = r.read()
            im = Image.open(io.BytesIO(data)).convert('RGB')
            return (x, y, im)
        except Exception as e:
            if attempt == 2:
                print('FAIL', x, y, e)
                return (x, y, None)
            time.sleep(1.5)
    return (x, y, None)

tiles = {}
with cf.ThreadPoolExecutor(max_workers=10) as ex:
    for x, y, im in ex.map(fetch, [(x,y) for x in range(tx0,tx1+1) for y in range(ty0,ty1+1)]):
        if im: tiles[(x,y)] = im

cols, rows = tx1-tx0+1, ty1-ty0+1
W, H = cols*256, rows*256
canvas = Image.new('RGB', (W, H), (30,30,30))
for (x,y), im in tiles.items():
    canvas.paste(im, ((x-tx0)*256, (y-ty0)*256))
print('stitched', canvas.size, 'got', len(tiles), '/', cols*rows)

def num2deg(x, y, z):
    n = 2.0 ** z
    lon = x / n * 360.0 - 180.0
    lat = math.degrees(math.atan(math.sinh(math.pi * (1 - 2 * y / n))))
    return lat, lon
lat_top, lon_left = num2deg(tx0, ty0, Z)
lat_bot, lon_right = num2deg(tx1+1, ty1+1, Z)
px0 = int((LON_MIN - lon_left) / (lon_right - lon_left) * W)
px1 = int((LON_MAX - lon_left) / (lon_right - lon_left) * W)
py0 = int((lat_top - LAT_MAX) / (lat_top - lat_bot) * H)
py1 = int((lat_top - LAT_MIN) / (lat_top - lat_bot) * H)
crop = canvas.crop((max(0,px0), max(0,py0), min(W,px1), min(H,py1)))
print('crop', crop.size)
if max(crop.size) > 4096:
    ratio = 4096/max(crop.size)
    crop = crop.resize((int(crop.width*ratio), int(crop.height*ratio)), Image.LANCZOS)
crop.save(os.path.join(OUT, 'context.jpg'), quality=86, subsampling=1)
print('saved context', crop.size)

LAT_C, LON_C = 34.248, 108.984
M_LAT, M_LON = 110574.0, 92018.15776475595
CX, CZ = -461.8, 35.85
meta = {
    'z': Z,
    'lon_min': LON_MIN, 'lon_max': LON_MAX, 'lat_min': LAT_MIN, 'lat_max': LAT_MAX,
    'x0': round((LON_MIN-LON_C)*M_LON-CX, 2), 'x1': round((LON_MAX-LON_C)*M_LON-CX, 2),
    'z0': round(-(LAT_MAX-LAT_C)*M_LAT-CZ, 2), 'z1': round(-(LAT_MIN-LAT_C)*M_LAT-CZ, 2),
    'px': crop.size[0], 'py': crop.size[1],
}
json.dump(meta, open(os.path.join(OUT,'context_meta.json'),'w'), indent=2)
print(meta)
