import xml.etree.ElementTree as ET, json, math, os, collections

BASE = r'C:\Users\JMM\Doubao\chats\2026-12-13\new-chat\xjtu-xingqing'
OSM = os.path.join(BASE, 'data', 'osm.xml')
LAT0, LON0 = 34.2480, 108.9840
M_LAT = 110574.0
M_LON = 111320.0 * math.cos(math.radians(LAT0))

def proj(lat, lon):
    return [round((lon - LON0) * M_LON, 3), round(-(lat - LAT0) * M_LAT, 3)]

root = ET.parse(OSM).getroot()
nodes = {n.get('id'): (float(n.get('lat')), float(n.get('lon'))) for n in root.findall('node')}
ways = {}
for w in root.findall('way'):
    ways[w.get('id')] = {
        'tags': {t.get('k'): t.get('v') for t in w.findall('tag')},
        'nds': [nd.get('ref') for nd in w.findall('nd')],
    }
rels = []
for r in root.findall('relation'):
    rels.append({
        'id': r.get('id'),
        'tags': {t.get('k'): t.get('v') for t in r.findall('tag')},
        'members': [{'type': m.get('type'), 'ref': m.get('ref'), 'role': m.get('role')} for m in r.findall('member')],
    })

# --- campus relation ---
campus = next(r for r in rels if r['tags'].get('name') == '西安交通大学兴庆校区')
def ring_from_way(wid):
    return [nodes[n] for n in ways[wid]['nds'] if n in nodes]
rings = []
for m in campus['members']:
    if m['type'] == 'way':
        pts = ring_from_way(m['ref'])
        if len(pts) > 3:
            rings.append({'role': m['role'], 'pts': pts, 'way': m['ref']})
print('campus rings:', [(r['role'], len(r['pts'])) for r in rings])
allpts = [p for r in rings for p in r['pts']]
lats = [p[0] for p in allpts]; lons = [p[1] for p in allpts]
print('campus bbox lat', min(lats), max(lats), 'lon', min(lons), max(lons))
print('size m:', (max(lons)-min(lons))*M_LON, (max(lats)-min(lats))*M_LAT)
campus_poly = max(rings, key=lambda r: len(r['pts']))['pts']
campus_xy = [proj(*p) for p in campus_poly]
cx = sum(p[0] for p in campus_xy)/len(campus_xy)
cz = sum(p[1] for p in campus_xy)/len(campus_xy)
print('campus centroid xy', cx, cz)

def point_in_poly(x, z, poly):
    inside = False
    j = len(poly)-1
    for i in range(len(poly)):
        xi, zi = poly[i]; xj, zj = poly[j]
        if ((zi > z) != (zj > z)) and (x < (xj-xi)*(z-zi)/(zj-zi)+xi):
            inside = not inside
        j = i
    return inside

# --- buildings ---
buildings = []
for wid, w in ways.items():
    t = w['tags']
    if 'building' not in t: continue
    pts = [nodes[n] for n in w['nds'] if n in nodes]
    if len(pts) < 3: continue
    xy = [proj(*p) for p in pts]
    # centroid
    ax = sum(p[0] for p in xy)/len(xy); az = sum(p[1] for p in xy)/len(xy)
    inside = point_in_poly(ax, az, campus_xy)
    area = 0
    for i in range(len(xy)):
        x1,z1 = xy[i]; x2,z2 = xy[(i+1)%len(xy)]
        area += x1*z2-x2*z1
    area = abs(area)/2
    buildings.append({'id': wid, 'name': t.get('name',''), 'tags': t, 'xy': xy, 'centroid': [ax,az],
                      'area': round(area,1), 'inside': inside})

print('buildings total', len(buildings), 'inside', sum(b['inside'] for b in buildings))
print('--- campus buildings ---')
for b in sorted([b for b in buildings if b['inside']], key=lambda b: -b['area']):
    t=b['tags']
    print(f"{b['area']:8.0f} m2  lv={t.get('building:levels','?'):>3} h={t.get('height','?'):>5}  {b['name'] or t.get('building')}  [{b['id']}]")

# --- roads ---
roads=[]
for wid,w in ways.items():
    t=w['tags']; hw=t.get('highway')
    if not hw: continue
    pts=[nodes[n] for n in w['nds'] if n in nodes]
    if len(pts)<2: continue
    xy=[proj(*p) for p in pts]
    if not any(point_in_poly(p[0],p[1],campus_xy) for p in xy): continue
    roads.append({'id':wid,'highway':hw,'name':t.get('name',''),'tags':t,'xy':xy})
print('roads in campus', len(roads))
for r in roads:
    if r['name']: print(' ', r['highway'], r['name'], len(r['xy']))

# --- others ---
def collect(key, val=None):
    out=[]
    for wid,w in ways.items():
        t=w['tags']
        if key not in t: continue
        if val and t[key]!=val: continue
        pts=[nodes[n] for n in w['nds'] if n in nodes]
        if len(pts)<2: continue
        xy=[proj(*p) for p in pts]
        if not any(point_in_poly(p[0],p[1],campus_xy) for p in xy): continue
        out.append({'id':wid,'tags':t,'xy':xy,'closed':pts[0]==pts[-1]})
    return out

water = collect('natural','water') + [w for w in collect('waterway')]
green = collect('landuse','grass') + collect('landuse','forest') + collect('leisure','park') + collect('landuse','meadow')
pitches = collect('leisure','pitch') + collect('leisure','track') + collect('leisure','sports_centre')
barriers = collect('barrier')
amen = collect('amenity')
trees = []
for nid,(lat,lon) in nodes.items():
    x,z=proj(lat,lon)
    if point_in_poly(x,z,campus_xy):
        trees.append([x,z])
print('water',len(water),'green',len(green),'pitch',len(pitches),'barrier',len(barriers),'amenity',len(amen),'trees',len(trees))
for p in pitches: print(' pitch:', p['tags'].get('name'), p['tags'].get('sport'), p['tags'].get('surface'))

out = {
 'meta': {'lat0':LAT0,'lon0':LON0,'m_lat':M_LAT,'m_lon':M_LON,
          'campus_bbox':[min(p[0] for p in campus_xy),min(p[1] for p in campus_xy),max(p[0] for p in campus_xy),max(p[1] for p in campus_xy)]},
 'campus': campus_xy,
 'buildings': [b for b in buildings if b['inside'] or b['area']>300],
 'roads': roads,
 'water': water,
 'green': green,
 'pitches': pitches,
 'barriers': barriers,
 'amenities': amen,
 'trees': trees,
}
with open(os.path.join(BASE,'data','campus_osm.json'),'w',encoding='utf-8') as f:
    json.dump(out,f,ensure_ascii=False)
print('written', os.path.getsize(os.path.join(BASE,'data','campus_osm.json')),'bytes')
