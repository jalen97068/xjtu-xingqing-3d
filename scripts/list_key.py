import json, os
B=r'C:\Users\JMM\Doubao\chats\2026-12-13\new-chat\xjtu-xingqing'
d=json.load(open(os.path.join(B,'data','campus_osm.json'),encoding='utf-8'))
for b in sorted(d['buildings'],key=lambda b:-b['area']):
    if b['name'] and b['inside']:
        print(f"{b['name']}\t{b['centroid'][0]:.1f}\t{b['centroid'][1]:.1f}\t{b['area']:.0f}")
print('--- water ---')
for w in d['water']:
    xs=[p[0] for p in w['xy']]; zs=[p[1] for p in w['xy']]
    print(f"{min(xs):.0f},{min(zs):.0f}..{max(xs):.0f},{max(zs):.0f} n={len(w['xy'])}")
print('--- named roads ---')
for r in d['roads']:
    if r['name']:
        print(r['name'], r['highway'], len(r['xy']), r['xy'][0], r['xy'][-1])
