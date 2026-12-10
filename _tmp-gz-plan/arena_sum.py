import json,sys,math,glob,collections
groups=collections.defaultdict(list)
for f in sys.argv[1:]:
    name=f.split('arena-')[-1].rsplit('.',1)[0]
    name=name.rstrip('abc') if name[-1] in 'abc' and name[-2]=='1' else name
    for l in open(f):
        try: r=json.loads(l)
        except: continue
        groups[name].append(r['a']-r['b'])
for k,v in sorted(groups.items()):
    n=len(v); m=sum(v)/n; s=math.sqrt(sum((x-m)**2 for x in v)/(n-1)/n) if n>1 else 0
    print('%-10s pairs=%5d  search−live = %+.4f ± %.4f'%(k,n,m,s))
