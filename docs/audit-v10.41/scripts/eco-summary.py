import json,sys,collections
f=sys.argv[1]
s=open(f).read()
j=json.loads(s[s.index('ECO ')+4:].split('\n')[0])
g={r[0]:r for r in j['gemsByDay']}
ssr=j['ECO']['ssr']
def at(d):
    k=f'J{d}'
    while k not in g and d>0: d-=1; k=f'J{d}'
    r=g[k]; h=[x for x in ssr if x['d']<=d and x['pool']!='pet']; p=[x for x in ssr if x['d']<=d and x['pool']=='pet']
    distinct=len(set(x['id'] for x in h)); feat=sum(1 for x in h if x['featured'])
    return f"J{d}: invocations={r[5]} SSR héros={len(h)} (distincts {distinct}, vedettes {feat}) SSR familiers={len(p)} gemmes en réserve={r[1]}"
for d in (30,90,180): print(at(d))
print('final', j['final'])
if 'GEMSRC' in s:
    gs=json.loads(s[s.index('GEMSRC ')+7:].split('\n')[0]); tot=sum(v for _,v in gs)
    agg=collections.Counter()
    for k,v in gs:
        key=k.split(' < ')[1].split(' ')[0] if 'grantReward' in k else k.split(' < ')[0].split(' ')[0]
        agg[key]+=v
    for k,v in agg.most_common(10): print(f"  {k:30} {v:>9} ({100*v/tot:.0f} %)")
