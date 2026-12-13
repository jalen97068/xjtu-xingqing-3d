import json, os
from PIL import Image, ImageDraw
BASE = r'C:\Users\JMM\Doubao\chats\2026-12-13\new-chat\xjtu-xingqing'
d = json.load(open(os.path.join(BASE,'data','campus_osm.json'),encoding='utf-8'))
meta = json.load(open(os.path.join(BASE,'assets','textures','satellite_meta.json')))
im = Image.open(os.path.join(BASE,'assets','textures','satellite.jpg')).convert('RGBA')
W,H = im.size
# world extents of image
lons=[meta['lon_min'],meta['lon_max']]; lats=[meta['lat_min'],meta['lat_max']]
M_LON=d['meta']['m_lon']; M_LAT=d['meta']['m_lat']; LON0=d['meta']['lon0']; LAT0=d['meta']['lat0']
xmin=(lons[0]-LON0)*M_LON; xmax=(lons[1]-LON0)*M_LON
zmin=-(lats[1]-LAT0)*M_LAT; zmax=-(lats[0]-LAT0)*M_LAT
def P(p):
    return ((p[0]-xmin)/(xmax-xmin)*W, (p[1]-zmin)/(zmax-zmin)*H)
ov = Image.new('RGBA', im.size, (0,0,0,0)); dr=ImageDraw.Draw(ov)
dr.polygon([P(p) for p in d['campus']], outline=(0,255,120,255), width=3)
for b in d['buildings']:
    if b['area']<40: continue
    col=(255,80,80,150) if b['inside'] else (255,180,0,100)
    dr.polygon([P(p) for p in b['xy']], outline=col, width=2)
for b in d['buildings']:
    if b['name'] and b['area']>800:
        x,y=P(b['centroid']); dr.text((x,y), b['name'][:8], fill=(255,255,0,255), anchor='mm')
ov.save(os.path.join(BASE,'data','overlay.png'))
comp = Image.alpha_composite(im, ov).convert('RGB')
comp.resize((1400,int(1400*H/W)), Image.LANCZOS).save(os.path.join(BASE,'data','overlay_preview.jpg'),quality=85)
print('ok', im.size, 'world', xmin,xmax,zmin,zmax)
