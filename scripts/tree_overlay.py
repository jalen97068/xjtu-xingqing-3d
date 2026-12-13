import json, os
from PIL import Image, ImageDraw
BASE = r'C:\Users\JMM\Doubao\chats\2026-12-13\new-chat\xjtu-xingqing'
d=json.load(open(os.path.join(BASE,'data','campus_osm.json'),encoding='utf-8'))
meta=json.load(open(os.path.join(BASE,'assets','textures','satellite_meta.json')))
im=Image.open(os.path.join(BASE,'assets','textures','satellite.jpg')).convert('RGB')
W,H=im.size
M_LON=d['meta']['m_lon']; M_LAT=d['meta']['m_lat']; LON0=d['meta']['lon0']; LAT0=d['meta']['lat0']
xmin=(meta['lon_min']-LON0)*M_LON; xmax=(meta['lon_max']-LON0)*M_LON
zmin=-(meta['lat_max']-LAT0)*M_LAT; zmax=-(meta['lat_min']-LAT0)*M_LAT
def px(x,z): return ((x-xmin)/(xmax-xmin)*W,(z-zmin)/(zmax-zmin)*H)
dr=ImageDraw.Draw(im)
for x,z in d['trees']:
    u,v=px(x,z); dr.ellipse([u-1.5,v-1.5,u+1.5,v+1.5],fill=(0,255,0))
# campus
dr.line([px(*p) for p in d['campus']],fill=(0,255,255),width=3)
im.resize((1300,int(1300*H/W)),Image.LANCZOS).save(os.path.join(BASE,'data','trees_preview.jpg'),quality=85)
print('trees',len(d['trees']))
