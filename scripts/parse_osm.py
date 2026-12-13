import xml.etree.ElementTree as ET, json, math, re, os, collections

BASE = r'C:\Users\JMM\Doubao\chats\2026-12-13\new-chat\xjtu-xingqing'
OSM = os.path.join(BASE, 'data', 'osm.xml')

LAT0, LON0 = 34.2480, 108.9840
M_PER_DEG_LAT = 110574.0
M_PER_DEG_LON = 111320.0 * math.cos(math.radians(LAT0))

def proj(lat, lon):
    return ((lon - LON0) * M_PER_DEG_LON, -(lat - LAT0) * M_PER_DEG_LAT)

tree = ET.parse(OSM)
root = tree.getroot()

nodes = {}
for n in root.findall('node'):
    nodes[n.get('id')] = (float(n.get('lat')), float(n.get('lon')))

ways = []
for w in root.findall('way'):
    tags = {t.get('k'): t.get('v') for t in w.findall('tag')}
    nds = [nd.get('ref') for nd in w.findall('nd')]
    ways.append({'id': w.get('id'), 'tags': tags, 'nds': nds})

rels = []
for r in root.findall('relation'):
    tags = {t.get('k'): t.get('v') for t in r.findall('tag')}
    members = [(m.get('type'), m.get('ref'), m.get('role')) for m in r.findall('member')]
    rels.append({'id': r.get('id'), 'tags': tags, 'members': members})

print('nodes', len(nodes), 'ways', len(ways), 'rels', len(rels))

# Named things around campus
named = collections.Counter()
for w in ways:
    nm = w['tags'].get('name')
    if nm:
        named[nm] += 1
print('--- named ways sample ---')
for nm, c in named.most_common(80):
    print(nm, c)

print('--- relations ---')
for r in rels:
    if r['tags'].get('name'):
        print(r['tags'].get('type'), r['tags'].get('name'), r['tags'].get('landuse') or r['tags'].get('leisure') or '')

# Find 西安交通大学 relations/ways
print('--- XJTU matches ---')
for w in ways:
    if '西安交通' in (w['tags'].get('name') or '') or '交大' in (w['tags'].get('name') or ''):
        print('WAY', w['id'], w['tags'])
for r in rels:
    if '西安交通' in (r['tags'].get('name') or '') or '交大' in (r['tags'].get('name') or ''):
        print('REL', r['id'], r['tags'], len(r['members']))
