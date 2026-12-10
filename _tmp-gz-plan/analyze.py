import json, sys, math, glob, collections, random
files = sys.argv[1:]
def mse(x):
    n=len(x); 
    if n<2: return (sum(x)/max(n,1), 0)
    m=sum(x)/n; v=sum((a-m)**2 for a in x)/(n-1); return m, math.sqrt(v/n)
for f in files:
    rows=[json.loads(l) for l in open(f)]
    if not rows: continue
    print('=====', f, len(rows), 'positions')
    by=collections.defaultdict(list); allg=[]
    for r in rows:
        qa,qb,ci=r['qa'],r['qb'],r['ci']
        ba=max(range(len(qa)),key=lambda k:qa[k]); bb=max(range(len(qb)),key=lambda k:qb[k])
        g=0.5*((qb[ba]-qb[ci])+(qa[bb]-qa[ci]))
        c=r['cat']; c = 'react:'+r['cat'].split(':')[1] if c.startswith('react') else c
        by[c].append(g); allg.append(g)
    m,s=mse(allg); print('ALL one-step gain/decision %.4f ± %.4f'%(m,s))
    for c,v in sorted(by.items(), key=lambda kv:-sum(kv[1])):
        m,s=mse(v); print('  %-14s n=%4d gain %.4f ± %.4f  total %.2f'%(c,len(v),m,s,sum(v)))
    if 'full' not in rows[0]: continue
    # 噪声：成对差的方差（候选 k − 现行 ci）
    for j,name in [(None,'full'),(0,'leaf-now'),(1,'leaf-turn1'),(2,'leaf-turn2')]:
        vs=[];
        for r in rows:
            ci=r['ci']; F=r['full']; L=r['leaf']
            for k in range(len(F)):
                if k==ci: continue
                d=[(F[k][i]-F[ci][i]) if j is None else (L[k][i][j]-L[ci][i][j]) for i in range(len(F[k]))]
                m=sum(d)/len(d); vs.append(sum((x-m)**2 for x in d)/(len(d)-1))
        print('  noise %-11s mean var of paired diff %.4f (sd %.3f)'%(name,sum(vs)/len(vs),math.sqrt(sum(vs)/len(vs))))
    # 偏差：leaf 均值差 vs full 均值差（跨局面回归）
    for j,name in [(0,'leaf-now'),(1,'leaf-turn1'),(2,'leaf-turn2')]:
        xs=[];ys=[]
        for r in rows:
            ci=r['ci']; F=r['full']; L=r['leaf']
            for k in range(len(F)):
                if k==ci: continue
                xs.append(sum(L[k][i][j]-L[ci][i][j] for i in range(len(F[k])))/len(F[k]))
                ys.append(sum(F[k][i]-F[ci][i] for i in range(len(F[k])))/len(F[k]))
        n=len(xs); mx=sum(xs)/n; my=sum(ys)/n
        cov=sum((a-mx)*(b-my) for a,b in zip(xs,ys)); vx=sum((a-mx)**2 for a in xs); vy=sum((b-my)**2 for b in ys)
        print('  %-11s corr(leaf diff, full diff)=%.3f slope=%.3f'%(name,cov/math.sqrt(vx*vy) if vx*vy>0 else 0, cov/vx if vx>0 else 0))
    # 决策质量：用前 m 个偶数样本挑（leaf 或 full），在奇数样本的 full 上算比现行多多少
    for m in [8,16,32]:
        out={}
        for name,j in [('full',None),('leaf-now',0),('leaf-turn1',1),('leaf-turn2',2)]:
            for an in [0.0,0.02]:
                gs=[]
                for r in rows:
                    ci=r['ci']; F=r['full']; L=r['leaf']; M=len(F[0])
                    ev=list(range(0,M,2))[:m]; od=list(range(1,M,2))
                    sc=[sum((F[k][i] if j is None else L[k][i][j]) for i in ev)/len(ev) for k in range(len(F))]
                    b=max(range(len(F)),key=lambda k:sc[k])
                    if sc[b]-sc[ci]<=an: b=ci
                    gs.append(sum(F[b][i]-F[ci][i] for i in od)/len(od))
                out[(name,an)]=mse(gs)
        print('  m=%2d '%m+'  '.join('%s@%.2f %+.4f±%.4f'%(k[0],k[1],v[0],v[1]) for k,v in out.items()))
