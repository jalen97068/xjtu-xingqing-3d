import json, os
from PIL import Image, ImageDraw, ImageFont
BASE = r'C:\Users\JMM\Doubao\chats\2026-12-13\new-chat\xjtu-xingqing'
im = Image.open(os.path.join(BASE,'assets','textures','satellite.jpg')).convert('RGB')
W,H=im.size
meta=json.load(open(os.path.join(BASE,'assets','textures','satellite_meta.json')))
d=json.load(open(os.path.join(BASE,'data','campus_osm.json'),encoding='utf-8'))
M_LON=d['meta']['m_lon']; M_LAT=d['meta']['m_lat']; LON0=d['meta']['lon0']; LAT0=d['meta']['lat0']
xmin=(meta['lon_min']-LON0)*M_LON; xmax=(meta['lon_max']-LON0)*M_LON
zmin=-(meta['lat_max']-LAT0)*M_LAT; zmax=-(meta['lat_min']-LAT0)*M_LAT
def px(x,z): return int((x-xmin)/(xmax-xmin)*W), int((z-zmin)/(zmax-zmin)*H)
spots=[('北门',-465,-478),('腾飞塔/东西花园',-465,-230),('钱学森图书馆',-464,-64),('四大发明广场/主楼',-464,120),('主楼E/南门',-464,360),('东南门/东田径场',-200,-20)]
S=560
font=ImageFont.truetype(r'C:\Windows\Fonts\msyh.ttc',22)
grid=Image.new('RGB',(S*3,S*2),(0,0,0))
for i,(nm,x,z) in enumerate(spots):
    cx,cy=px(x,z)
    crop=im.crop((cx-S//2,cy-S//2,cx+S//2,cy+S//2)).resize((S,S),Image.LANCZOS)
    dr=ImageDraw.Draw(crop)
    dr.rectangle([0,0,S-1,30],fill=(0,0,0))
    dr.text((8,3),nm,font=font,fill=(255,255,0))
    grid.paste(crop,((i%3)*S,(i//3)*S))
grid.save(os.path.join(BASE,'data','spots.jpg'),quality=88)
print(grid.size)
