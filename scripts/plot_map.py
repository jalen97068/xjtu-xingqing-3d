import json, os
from PIL import Image, ImageDraw, ImageFont
BASE = r'C:\Users\JMM\Doubao\chats\2026-12-13\new-chat\xjtu-xingqing'
d = json.load(open(os.path.join(BASE,'data','campus_osm.json'),encoding='utf-8'))
cb = d['meta']['campus_bbox']
pad = 30
minx,minz,maxx,maxz = cb[0]-pad, cb[1]-pad, cb[2]+pad, cb[3]+pad
W=1400; H=int(W*(maxz-minz)/(maxx-minx))
s = W/(maxx-minx)
def T(p): return ((p[0]-minx)*s, (p[1]-minz)*s)
img = Image.new('RGB',(W,H),(240,238,232)); dr=ImageDraw.Draw(img)
font = ImageFont.truetype(r'C:\Windows\Fonts\msyh.ttc', 13)
fs = ImageFont.truetype(r'C:\Windows\Fonts\msyh.ttc', 9)
# campus
dr.polygon([T(p) for p in d['campus']], fill=(222,232,214), outline=(90,120,80))
# green
for g in d['green']:
    dr.polygon([T(p) for p in g['xy']], fill=(196,216,184))
# water
for w in d['water']:
    dr.polygon([T(p) for p in w['xy']], fill=(160,200,222), outline=(100,150,190))
# pitches
colors={'basketball':(190,120,90),'tennis':(120,160,120),'soccer':(120,180,120),'volleyball':(180,160,110),'badminton':(170,140,120)}
for p in d['pitches']:
    dr.polygon([T(q) for q in p['xy']], fill=colors.get(p['tags'].get('sport'),(180,180,180)), outline=(120,120,120))
# roads
for r in d['roads']:
    hw=r['highway']
    wpx = 4 if hw in ('primary','secondary','tertiary') else (2 if hw in ('residential','unclassified','service') else 1)
    col = (200,150,150) if hw in ('footway','path','steps') else (170,170,170)
    dr.line([T(q) for q in r['xy']], fill=col, width=wpx)
# buildings
for b in d['buildings']:
    if b['area']<25: continue
    col=(205,190,180) if b['inside'] else (215,205,200)
    dr.polygon([T(p) for p in b['xy']], fill=col, outline=(110,100,95))
# labels
for b in d['buildings']:
    if not b['name'] or b['area']<400: continue
    x,z=T(b['centroid'])
    txt=b['name'].replace('西安交通大学','')
    dr.text((x,z), txt, font=fs, fill=(40,60,40), anchor='mm')
# landmarks manual
for name,x,z in [('北门',0,0)]:
    pass
dr.text((10,10), 'XJTU Xingqing campus  OSM footprints', font=font, fill=(20,20,20))
img.save(os.path.join(BASE,'data','map_check.png'))
print('saved', img.size)
