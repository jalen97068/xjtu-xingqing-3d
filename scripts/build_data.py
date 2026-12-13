import xml.etree.ElementTree as ET
import json, math, os, random, collections

BASE = r'C:\Users\JMM\Doubao\chats\2026-12-13\new-chat\xjtu-xingqing'
OSM = os.path.join(BASE, 'data', 'osm.xml')
SRC = json.load(open(os.path.join(BASE,'data','campus_osm.json'), encoding='utf-8'))
META = json.load(open(os.path.join(BASE,'assets','textures','satellite_meta.json')))
LAT0, LON0 = SRC['meta']['lat0'], SRC['meta']['lon0']
M_LAT, M_LON = SRC['meta']['m_lat'], SRC['meta']['m_lon']

# campus centre -> origin
CX, CZ = -461.8, 35.85
def sh(p): return [round(p[0]-CX, 2), round(p[1]-CZ, 2)]

def proj(lat, lon): return [(lon-LON0)*M_LON, -(lat-LAT0)*M_LAT]

# ---------- palette ----------
C_BRICK = ['#9a4f3c','#a25643','#8f4837','#a85c47']
C_BEIGE = ['#cbbba1','#d3c4ab','#c2b299','#d8cab3','#c8b79e']
C_GRAY  = ['#b9b7ae','#c6c4bb','#adaaa1','#cfcdc4']
C_WHITE = ['#d8d5cb','#e0ddd3','#cfccc2']
C_GLASS = ['#7e97a4','#6f8997','#8ba3ae']
C_DORM  = ['#b06a50','#a85f47','#c08a6a','#b9805f','#c9a583']
ROOF_G  = ['#6f6b62','#7b766c','#676359','#847e72']
ROOF_R  = ['#7a4a3c','#6e4236','#855446']

def pick(arr, seed): return arr[seed % len(arr)]

def classify(name, tags, area, inside, seed):
    n = name or ''
    t = tags.get('building','')
    h = None; floors = None; wall=None; roof=None; kind='generic'; hero=None
    # ---- hero / special ----
    if '钱学森图书馆' in n:
        h=49.75; floors=11; wall='#d6c8ad'; roof='#5f7a63'; kind='library'; hero='library'
    elif '主楼E' in n:
        h=107.45; floors=24; wall='#cdbb9c'; roof='#8a8274'; kind='tower'; hero='mainE'
    elif n.startswith('主楼'):
        h=24; floors=6; wall='#d2c2a6'; roof='#87806f'; kind='mainblock'
    elif '思源活动中心' in n:
        h=19; floors=3; wall='#cfc6b2'; roof='#6d6a5f'; kind='pyramid'
    # ---- named known ----
    elif n in ('东一楼',): h=15; floors=3; wall=pick(C_BRICK,seed); roof=pick(ROOF_G,seed); kind='oldbrick'
    elif n in ('东二楼',): h=18; floors=4; wall=pick(C_BRICK,seed); roof=pick(ROOF_G,seed); kind='oldbrick'
    elif n in ('东三楼',): h=18; floors=4; wall=pick(C_BRICK,seed); roof=pick(ROOF_G,seed); kind='oldbrick'
    elif n in ('西二楼',): h=18; floors=4; wall=pick(C_BRICK,seed); roof=pick(ROOF_G,seed); kind='oldbrick'
    elif n.startswith('中心一') or n.startswith('中心二') or n.startswith('中心三'):
        h=18; floors=4; wall=pick(C_BRICK,seed); roof=pick(ROOF_G,seed); kind='oldbrick'
    elif n.startswith('教一楼') or n.startswith('教二楼') or n.startswith('教二100'):
        h=16; floors=4; wall=pick(C_BRICK,seed); roof=pick(ROOF_G,seed); kind='oldbrick'
    elif n.startswith('北二楼') or n.startswith('北三楼'):
        h=16; floors=4; wall=pick(C_BEIGE,seed); roof=pick(ROOF_G,seed)
    elif '逸夫科学馆' in n: h=26; floors=6; wall=pick(C_WHITE,seed); roof=pick(ROOF_G,seed)
    elif '逸夫工程馆' in n: h=20; floors=5; wall=pick(C_WHITE,seed); roof=pick(ROOF_G,seed)
    elif '管理学院' in n: h=26; floors=6; wall=pick(C_GRAY,seed); roof=pick(ROOF_G,seed)
    elif '外国语学院' in n: h=22; floors=5; wall=pick(C_BEIGE,seed); roof=pick(ROOF_G,seed)
    elif '仲英楼' in n: h=24; floors=6; wall=pick(C_GRAY,seed); roof=pick(ROOF_G,seed)
    elif '材料学院' in n: h=20; floors=5; wall=pick(C_GRAY,seed); roof=pick(ROOF_G,seed)
    elif '能源馆' in n: h=18; floors=4; wall=pick(C_BEIGE,seed); roof=pick(ROOF_G,seed)
    elif '化学楼' in n: h=18; floors=4; wall=pick(C_BEIGE,seed); roof=pick(ROOF_G,seed)
    elif '工程坊' in n: h=15; floors=3; wall=pick(C_GRAY,seed); roof=pick(ROOF_G,seed)
    elif '大学生文体教育中心' in n: h=17; floors=3; wall=pick(C_WHITE,seed); roof=pick(ROOF_G,seed)
    elif '康桥苑' in n: h=15; floors=3; wall=pick(C_BEIGE,seed); roof=pick(ROOF_G,seed)
    elif '梧桐苑' in n: h=15; floors=3; wall=pick(C_BEIGE,seed); roof=pick(ROOF_G,seed)
    elif '彭康楼' in n: h=16; floors=4; wall=pick(C_BEIGE,seed); roof=pick(ROOF_G,seed)
    elif '西迁博物馆' in n: h=19; floors=4; wall='#9aa6a8'; roof='#5b6266'; kind='glassbox'
    elif '西迁纪念馆' in n: h=10; floors=2; wall=pick(C_BEIGE,seed); roof=pick(ROOF_G,seed)
    elif '交大出版大厦' in n: h=42; floors=12; wall=pick(C_WHITE,seed); roof=pick(ROOF_G,seed)
    elif '交大电脑城' in n: h=26; floors=7; wall=pick(C_GRAY,seed); roof=pick(ROOF_G,seed)
    elif '旭邦大厦' in n: h=34; floors=10; wall=pick(C_GRAY,seed); roof=pick(ROOF_G,seed)
    elif '启光大厦' in n: h=28; floors=8; wall=pick(C_GRAY,seed); roof=pick(ROOF_G,seed)
    elif '医院' in n: h=18; floors=4; wall=pick(C_WHITE,seed); roof=pick(ROOF_G,seed)
    elif '研究生宿舍' in n: h=27; floors=8; wall=pick(C_DORM,seed); roof=pick(ROOF_R,seed); kind='dorm'
    elif '舍' in n or '书院' in n or '公寓' in n:
        lv = tags.get('building:levels')
        try: floors=int(lv)
        except: floors=random.Random(seed).choice([6,6,7,8])
        h=floors*3.15+1.0; wall=pick(C_DORM,seed); roof=pick(ROOF_R,seed); kind='dorm'
    elif '食堂' in n or '餐厅' in n: h=12; floors=2; wall=pick(C_BEIGE,seed); roof=pick(ROOF_G,seed)
    elif '水房' in n or '锅炉' in n: h=8; floors=2; wall='#b6a894'; roof='#77736a'
    elif '实验室' in n or '实验室' in t: h=14; floors=3; wall=pick(C_GRAY,seed); roof=pick(ROOF_G,seed); kind='lab'
    elif '变电站' in n or '电力' in n: h=8; floors=2; wall=pick(C_GRAY,seed); roof=pick(ROOF_G,seed)
    # ---- type fallback ----
    if h is None:
        if t in ('dormitory',):
            floors=random.Random(seed).choice([6,6,7,8]); h=floors*3.15+1; wall=pick(C_DORM,seed); roof=pick(ROOF_R,seed); kind='dorm'
        elif t in ('industrial','warehouse'):
            h=max(8,min(18,area/450)); floors=max(1,int(h/4)); wall=pick(C_GRAY,seed); roof=pick(ROOF_G,seed); kind='industrial'
        elif t in ('commercial','retail'):
            h=min(45,max(12,area/90)); floors=max(3,int(h/3.5)); wall=pick(C_GRAY,seed); roof=pick(ROOF_G,seed)
        else:
            if area>5000: h=22; floors=5
            elif area>2500: h=18; floors=4
            elif area>1200: h=15; floors=4
            elif area>500: h=11; floors=3
            else: h=8; floors=2
            wall=pick(C_BEIGE,seed); roof=pick(ROOF_G,seed)
    if not inside:
        h=min(h, 60)
        wall=pick(C_GRAY,seed) if random.Random(seed).random()<0.55 else pick(C_BEIGE,seed)
    return {'h':round(h,2),'floors':floors,'wall':wall,'roof':roof,'kind':kind,'hero':hero}

random.seed(42)
buildings=[]
for i,b in enumerate(SRC['buildings']):
    if b['area'] < 25: continue
    if not b['inside'] and b['area'] < 120: continue
    # keep only within satellite extent + margin
    xs=[p[0] for p in b['xy']]; zs=[p[1] for p in b['xy']]
    meta_xmin=(META['lon_min']-LON0)*M_LON; meta_xmax=(META['lon_max']-LON0)*M_LON
    meta_zmin=-(META['lat_max']-LAT0)*M_LAT; meta_zmax=-(META['lat_min']-LAT0)*M_LAT
    if max(xs)<meta_xmin-40 or min(xs)>meta_xmax+40 or max(zs)<meta_zmin-40 or min(zs)>meta_zmax+40: continue
    c=classify(b['name'], b['tags'], b['area'], b['inside'], i)
    buildings.append({
        'id':b['id'],'name':b['name'],'poly':[sh(p) for p in b['xy']],
        'c':b['centroid'],'area':b['area'],'inside':b['inside'],
        **c
    })
print('buildings kept', len(buildings), 'inside', sum(b['inside'] for b in buildings))

# the low wings flanking the north gate are gatehouses / walls, not 8 m buildings
for b in buildings:
    xs=[p[0] for p in b['poly']]; zs=[p[1] for p in b['poly']]
    cx=sum(xs)/len(xs); cz=sum(zs)/len(zs)
    if b['inside'] and -520<cz<-498 and ((-70<cx<-10) or (10<cx<70)) and b['h']<=10:
        b['h']=4.6; b['floors']=1; b['wall']='#b8b0a0'; b['roof']='#6e6a60'; b['kind']='wallhouse'

# split the long teaching building that straddles the north axis, so the axis stays open
def clip_x(poly, edge, keep_greater):
    out=[]
    n=len(poly)
    for i in range(n):
        a=poly[i]; b=poly[(i+1)%n]
        ain = a[0]>=edge if keep_greater else a[0]<=edge
        bin_ = b[0]>=edge if keep_greater else b[0]<=edge
        if ain: out.append(a)
        if ain != bin_:
            t=(edge-a[0])/((b[0]-a[0]) or 1e-9)
            out.append([round(edge,2), round(a[1]+(b[1]-a[1])*t,2)])
    return out

new_buildings=[]
for b in buildings:
    xs=[p[0] for p in b['poly']]
    if b['name']=='中心一楼' and min(xs)<-16 and max(xs)>14:
        left=clip_x(b['poly'],-16,False); right=clip_x(b['poly'],14,True)
        if len(left)>=3 and len(right)>=3:
            bl=dict(b); bl['name']='中心一楼西'; bl['poly']=left; bl['id']=str(b['id'])+'w'
            br=dict(b); br['name']='中心一楼东'; br['poly']=right; br['id']=str(b['id'])+'e'
            new_buildings += [bl,br]; continue
    new_buildings.append(b)
buildings=new_buildings

# ---------- roads ----------
def width_for(hw, name):
    if name in ('咸宁西路','兴庆南路','友谊东路','二环东路','兴庆路'): return 24
    return {'primary':26,'secondary':20,'tertiary':14,'residential':9,'unclassified':8,
            'service':5.5,'living_street':6,'pedestrian':8,'footway':3.2,'path':2.4,
            'cycleway':3,'steps':3,'track':4}.get(hw,4)
roads=[]
for r in SRC['roads']:
    hw=r['highway']
    if hw in ('bus_stop','platform'): continue
    roads.append({'id':r['id'],'name':r['name'],'hw':hw,'pts':[sh(p) for p in r['xy']],
                  'w':width_for(hw,r['name'])})

# context roads by name
tree=ET.parse(OSM); root=tree.getroot()
nodes={n.get('id'):(float(n.get('lat')),float(n.get('lon'))) for n in root.findall('node')}
ctx_names={'咸宁西路','兴庆南路','友谊东路','经九路','兴庆路','交大街','二环东路'}
seen=set()
for w in root.findall('way'):
    tags={t.get('k'):t.get('v') for t in w.findall('tag')}
    nm=tags.get('name')
    if nm in ctx_names and 'highway' in tags and w.get('id') not in seen:
        pts=[proj(*nodes[nd.get('ref')]) for nd in w.findall('nd') if nd.get('ref') in nodes]
        if len(pts)>1:
            seen.add(w.get('id'))
            roads.append({'id':w.get('id'),'name':nm,'hw':tags.get('highway'),'pts':[sh(p) for p in pts],'w':width_for(tags.get('highway'),nm),'ctx':True})
print('roads', len(roads), 'ctx', sum(1 for r in roads if r.get('ctx')))

# ---------- water / green / pitches ----------
water=[]; green=[]; pitches=[]
for w in SRC['water']:
    water.append({'poly':[sh(p) for p in w['xy']],'kind':'pond'})
for g in SRC['green']:
    green.append({'poly':[sh(p) for p in g['xy']],'kind':g['tags'].get('landuse') or g['tags'].get('leisure') or 'grass'})
for p in SRC['pitches']:
    sport=p['tags'].get('sport')
    pitches.append({'poly':[sh(q) for q in p['xy']],'sport':sport,'name':p['tags'].get('name'),
                    'surface':p['tags'].get('surface')})

# 兴庆湖 (multipolygon relation 17568632 is campus; find 兴庆湖)
lake_ways=[]
for r in root.findall('relation'):
    tags={t.get('k'):t.get('v') for t in r.findall('tag')}
    if tags.get('name')=='兴庆湖':
        for m in r.findall('member'):
            if m.get('type')=='way' and m.get('role') in ('outer',''):
                wid=m.get('ref')
                w=next((x for x in root.findall('way') if x.get('id')==wid),None)
                if w is not None:
                    pts=[proj(*nodes[nd.get('ref')]) for nd in w.findall('nd') if nd.get('ref') in nodes]
                    if len(pts)>3: lake_ways.append([sh(p) for p in pts])
if lake_ways:
    # choose largest ring
    lake=max(lake_ways,key=len)
    water.append({'poly':lake,'kind':'lake'})
    print('lake ring',len(lake))

# ---------- trees ----------
trees=[]
for i,(x,z) in enumerate(SRC['trees']):
    px,pz=sh([x,z])
    # classify by location (px/pz are already shifted campus coords)
    typ='plane'
    if -170<px<-75 and -250<pz<180: typ='plane'  # west green
    if (abs(px-68)<16 or abs(px+69)<16) and -355<pz<-185: typ='cherry'
    if abs(px-152)<14 or abs(px+154)<14: typ='plane'
    if abs(px-96)<22 and -275<pz<-235: typ='willow'
    if abs(px+108)<18 and -305<pz<-265: typ='willow'
    if abs(px+15)<20 and 455<pz<525: typ='willow'
    r=random.Random(1000+i)
    if typ=='plane' and r.random()<0.35: typ=r.choice(['pine','ginkgo','pine','plane'])
    trees.append({'p':[px,pz],'t':typ,'s':round(r.uniform(0.8,1.35),2),'r':round(r.uniform(0,6.28),2)})

# extra trees: park north, boundary, gardens, avenues
extra=[]
r=random.Random(7)
# park across north road
for i in range(420):
    x=r.uniform(-820,-120); z=r.uniform(-840,-545)
    # avoid lake roughly
    if (x+600)**2/ (240**2) + (z+700)**2/(100**2) < 1: continue
    px,pz=sh([x,z])
    extra.append({'p':[round(px,1),round(pz,1)],'t':r.choice(['pine','plane','ginkgo','willow']),'s':round(r.uniform(0.9,1.5),2),'r':round(r.uniform(0,6.28),2)})
# boundary green belt inside campus
campus=[sh(p) for p in SRC['campus']]
for i in range(160):
    x=r.uniform(min(p[0] for p in campus)+8,max(p[0] for p in campus)-8)
    z=r.uniform(min(p[1] for p in campus)+8,max(p[1] for p in campus)-8)
    extra.append({'p':[round(x,1),round(z,1)],'t':r.choice(['pine','plane']),'s':round(r.uniform(0.7,1.2),2),'r':round(r.uniform(0,6.28),2)})
# avenue rows: 梧桐东/西道 and 文治路, 学森路
def row(x0,z0,x1,z1,step,typ,off=0):
    dx=x1-x0; dz=z1-z0; L=math.hypot(dx,dz); ux,uz=dx/L,dz/L
    nx,nz=-uz,ux
    n=int(L/step)
    for i in range(n+1):
        t=i/n; x=x0+dx*t+nx*off; z=z0+dz*t+nz*off
        px,pz=sh([x,z])
        extra.append({'p':[round(px,1),round(pz,1)],'t':typ,'s':round(r.uniform(1.0,1.4),2),'r':round(r.uniform(0,6.28),2)})
for x in (-310,-616):
    row(x,-455,x,110,11,'plane',4.6); row(x,-455,x,110,11,'plane',-4.6)
row(-850,114,-80,114,11,'plane',5); row(-850,114,-80,114,11,'plane',-5)
row(-620,-155,-310,-155,10,'plane',4.5); row(-620,-155,-310,-155,10,'plane',-4.5)
row(-620,-315,-310,-315,10,'plane',4.5); row(-620,-315,-310,-315,10,'plane',-4.5)
# cherry lanes
for x in (-394,-531):
    row(x,-312,x,-158,8,'cherry',2.2); row(x,-312,x,-158,8,'cherry',-2.2)
# ceremonial axis edge rows (already shifted)
for z in range(-445, 165, 13):
    for x in (-18, 14):
        extra.append({'p':[x, z], 't':'plane', 's':round(r.uniform(1.1,1.45),2), 'r':round(r.uniform(0,6.28),2)})
# east / west garden clusters
for i in range(90):
    extra.append({'p':[round(r.uniform(55,135),1), round(r.uniform(-330,-170),1)], 't':r.choice(['pine','plane','ginkgo']), 's':round(r.uniform(0.9,1.35),2), 'r':round(r.uniform(0,6.28),2)})
for i in range(90):
    extra.append({'p':[round(r.uniform(-160,-75),1), round(r.uniform(-330,-170),1)], 't':r.choice(['pine','plane','ginkgo']), 's':round(r.uniform(0.9,1.35),2), 'r':round(r.uniform(0,6.28),2)})
# south lawn edge trees
for i in range(45):
    extra.append({'p':[round(r.uniform(-72,62),1), round(r.choice([238,238,368])+r.uniform(-4,4),1)], 't':r.choice(['plane','ginkgo']), 's':round(r.uniform(1.0,1.35),2), 'r':round(r.uniform(0,6.28),2)})
trees += extra

# ---- prune trees from plazas, axes and building footprints ----
def point_in_poly(x, z, poly):
    inside = False
    n = len(poly)
    j = n - 1
    for i in range(n):
        xi, zi = poly[i]; xj, zj = poly[j]
        if ((zi > z) != (zj > z)) and (x < (xj - xi) * (z - zi) / (zj - zi + 1e-12) + xi):
            inside = not inside
        j = i
    return inside

def keep_tree(t):
    x, z = t['p']
    # north gate forecourt / yinshui / start area
    if -44 < x < 38 and -540 < z < -452: return False
    # central north-south ceremonial axis
    if abs(x + 2) < 13 and -452 < z < 160: return False
    # library + four inventions plaza
    if -54 < x < 50 and -68 < z < 102: return False
    # main building E south lawn
    if -48 < x < 44 and 92 < z < 235: return False
    # south gate
    if -46 < x < 42 and 468 < z < 545: return False
    # inside buildings
    for b in buildings:
        if not b['inside']: continue
        xs = [p[0] for p in b['poly']]; zs = [p[1] for p in b['poly']]
        if min(xs) - 1.5 < x < max(xs) + 1.5 and min(zs) - 1.5 < z < max(zs) + 1.5:
            if point_in_poly(x, z, b['poly']): return False
    return True

before = len(trees)
trees = [t for t in trees if keep_tree(t)]
print('trees pruned', before, '->', len(trees))
print('trees total',len(trees))

# ---------- landmarks ----------
P=lambda x,z:[round(x-CX,1),round(z-CZ,1)]
landmarks=[
 {'id':'north-gate','name':'北门','en':'North Gate','pos':P(-465.4,-478),'cat':'门户','desc':'兴庆校区正门，面向咸宁西路。白色弧形校门如展开的书卷，"交通大学"四字为毛泽东题写（毛体），右侧为英文校名。门内即饮水思源碑与校园中轴线。'},
 {'id':'yinshui','name':'饮水思源碑','en':'Drink Water Remember the Source','pos':P(-465,-448),'cat':'雕塑','desc':'北门内中轴线上的标志性纪念碑，上部由铁砧、锻锤、齿轮与中西书籍组成，砧座刻"1896"，寓意工程、理论与实践结合，是五所交大共同的校园图腾。'},
 {'id':'science','name':'中心一楼 · 理科楼','en':'Science Building','pos':P(-464,-378),'cat':'教学','desc':'1956—1958年建成的老教学主楼群之一，位于校园南北中轴线上，红砖立面、苏式风格，现为理学院与数学与统计学院所在地。'},
 {'id':'tengfei','name':'腾飞塔','en':'Tengfei Tower','pos':P(-464,-210),'cat':'地标','desc':'建于1986年，细长的浅色方尖碑直指天空，塔顶白色鸟形雕塑作腾飞状。塔基前白色少女捧书雕像被学子昵称为"不挂女神"，四周是倒影水池与东西花园。'},
 {'id':'east-garden','name':'东花园','en':'East Garden','pos':P(-366,-203),'cat':'园林','desc':'腾飞塔东侧的水景园，垂柳拂水、曲桥小径，园中立有唐文治、叶恭绰等老校长雕塑，是晨读与拍照的安静角落。'},
 {'id':'west-garden','name':'西花园','en':'West Garden','pos':P(-570,-232),'cat':'园林','desc':'腾飞塔西侧的园林，以"五彩林"闻名，秋日叶色层叠。园内有彭康校长雕塑，纪念他率领交大西迁的历史。'},
 {'id':'library','name':'钱学森图书馆','en':'Qian Xuesen Library','pos':P(-464,-30),'cat':'地标','desc':'由北楼（1961年，四层"山"字形，1.12万平方米）与南楼（1991年，三组单体、中央十一层，地面高49.75米）组成。南楼呈阶梯金字塔状，顶部大钟报时《东方红》，1995年经钱学森同意命名。'},
 {'id':'qian-statue','name':'钱学森铜像','en':'Qian Xuesen Statue','pos':P(-464,10),'cat':'雕塑','desc':'立于钱学森图书馆南门外，青铜胸像面向四大发明广场。钱学森1934年毕业于交通大学机械工程学院，是我国航天事业的奠基人。'},
 {'id':'inventions','name':'四大发明广场','en':'Four Great Inventions Plaza','pos':P(-464,75),'cat':'广场','desc':'1996年建校百年暨西迁四十周年建成，广场四角矗立指南针、造纸术、印刷术、火药四组青铜雕塑，由贾濯非教授设计，是毕业晚会与社团活动的主场。'},
 {'id':'main','name':'主楼群 A—E','en':'Main Building Complex','pos':P(-464,180),'cat':'地标','desc':'校园南北中轴线南段的教学主楼群：A—D座为多层讲堂，可容纳万余人；E座为高层科研办公楼，总高107.45米，顶部方形门洞嵌圆形体量，是兴庆校区最高的建筑。'},
 {'id':'siyuan','name':'思源学生活动中心','en':'Siyuan Activity Center','pos':P(-470,402),'cat':'文体','desc':'位于主楼以南、南门内的大跨度建筑，深色金字塔形屋顶是它的标志，承担演出、展览与学生社团活动。'},
 {'id':'south-gate','name':'南门','en':'South Gate','pos':P(-465,540),'cat':'门户','desc':'校园中轴线南端，面向友谊东路。门内是南草坪与思源活动中心，门外即交大南门公交站与地铁站。'},
 {'id':'east-track','name':'东田径场','en':'East Track','pos':P(-238,-13),'cat':'体育','desc':'标准400米塑胶跑道与足球场，清晨与傍晚是跑步、训练和体测的主场。'},
 {'id':'west-sport','name':'西运动区','en':'West Sports Area','pos':P(-770,330),'cat':'体育','desc':'包含西篮球场、排球场与西足球场，是西区宿舍与教学区之间最热闹的运动地带。'},
 {'id':'kangqiao','name':'康桥苑餐厅','en':'Kangqiao Dining Hall','pos':P(-279,161),'cat':'生活','desc':'东区大型食堂，取"康桥"之名，三层餐厅覆盖各地风味，是东区学生的主要就餐点。'},
 {'id':'wutong','name':'梧桐苑','en':'Wutong Dining Hall','pos':P(-691,175),'cat':'生活','desc':'西区食堂，紧邻西区宿舍群，名字来自校园里成排的法国梧桐。'},
 {'id':'museum','name':'交大西迁博物馆','en':'Westward Migration Museum','pos':P(-390,463),'cat':'文化','desc':'2018年12月11日开馆，四层全钢结构，展陈面积2400平方米，以"溯源、西迁、致远"三部分讲述交大从南洋公学到西迁创业的历程，是国家二级博物馆。'},
 {'id':'xq-square','name':'西迁广场','en':'Westward Migration Square','pos':P(-770,-290),'cat':'文化','desc':'位于西二楼西南侧，2016年双甲子校庆建成。广场上有按南洋公学老校门复刻的纪念校门与"交通大学西行之履"雕塑，铭刻西迁精神。'},
 {'id':'wutong-ave','name':'梧桐东道','en':'Wutong East Avenue','pos':P(-310,-100),'cat':'景观','desc':'纵贯校园东部的林荫大道，两侧法国梧桐为西迁前后栽下，夏日浓荫蔽日，秋日满地金黄。'},
 {'id':'cherry-ave','name':'樱花道','en':'Cherry Blossom Avenue','pos':P(-394,-235),'cat':'景观','desc':'腾飞塔两侧的南北向步道，每年三月末四月初樱花盛开，是交大春天最著名的取景地。'},
 {'id':'south-lawn','name':'南草坪','en':'South Lawn','pos':P(-464,350),'cat':'景观','desc':'主楼与思源活动中心之间的大草坪，视野开阔，是放风筝、晒太阳与毕业照的经典背景。'},
 {'id':'east-gate','name':'东南门','en':'Southeast Gate','pos':P(-80,118),'cat':'门户','desc':'校园东侧出入口，连接交大街与周边生活区，靠近东田径场与东区宿舍。'},
]
for l in landmarks: l['pos']=[round(l['pos'][0],1),round(l['pos'][1],1)]

# satellite extent in shifted coords
sat={
 'x0':round((META['lon_min']-LON0)*M_LON-CX,2),'x1':round((META['lon_max']-LON0)*M_LON-CX,2),
 'z0':round(-(META['lat_max']-LAT0)*M_LAT-CZ,2),'z1':round(-(META['lat_min']-LAT0)*M_LAT-CZ,2),
 'w':META['px'],'h':META['py']
}
ctx={}
ctx_path=os.path.join(BASE,'assets','textures','context_meta.json')
if os.path.exists(ctx_path):
    cm=json.load(open(ctx_path))
    ctx={'x0':cm['x0'],'x1':cm['x1'],'z0':cm['z0'],'z1':cm['z1'],'w':cm['px'],'h':cm['py']}
out={'meta':{'cx':CX,'cz':CZ,'sat':sat,'ctx':ctx},'campus':[sh(p) for p in SRC['campus']],
     'buildings':buildings,'roads':roads,'water':water,'green':green,'pitches':pitches,
     'trees':trees,'landmarks':landmarks}
p=os.path.join(BASE,'assets','data','campus.json')
os.makedirs(os.path.dirname(p),exist_ok=True)
json.dump(out,open(p,'w',encoding='utf-8'),ensure_ascii=False,separators=(',',':'))
print('written',p,os.path.getsize(p)/1e6,'MB')
