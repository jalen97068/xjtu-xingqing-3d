import json, os, math
BASE = r'C:\Users\JMM\Doubao\chats\2026-12-13\new-chat\xjtu-xingqing'
d = json.load(open(os.path.join(BASE,'data','campus_osm.json'),encoding='utf-8'))
cb = d['meta']['campus_bbox']
print('bbox', cb, 'w', cb[2]-cb[0], 'h', cb[3]-cb[1])
# campus ring segments bboxes (from raw relation we saved only main ring; inspect campus points)
print('campus pts', len(d['campus']))
xs=[p[0] for p in d['campus']]; zs=[p[1] for p in d['campus']]
print('main ring bbox', min(xs), min(zs), max(xs), max(zs))
# named buildings with centroid
for b in sorted(d['buildings'], key=lambda b:-b['area'])[:40]:
    if b['name']:
        print(f"{b['name'][:24]:26s} c=({b['centroid'][0]:7.1f},{b['centroid'][1]:7.1f}) area={b['area']:.0f} tags={ {k:v for k,v in b['tags'].items() if k in ('building:levels','height','building','roof:shape')} }")
print('--- water ---')
for w in d['water']:
    print(w['tags'].get('name'), w['tags'].get('natural') or w['tags'].get('waterway'), len(w['xy']))
print('--- pitches ---')
for p in d['pitches']:
    xs=[q[0] for q in p['xy']]; zs=[q[1] for q in p['xy']]
    print(p['tags'].get('name'), p['tags'].get('sport'), f"c=({sum(xs)/len(xs):.0f},{sum(zs)/len(zs):.0f}) size={max(xs)-min(xs):.0f}x{max(zs)-min(zs):.0f}")
