import re,json,wave,numpy as np
D='/tmp/drive/'
def norm(s): return re.sub(r'[\s\\\.\,\!\?\"“”‘’\'।:;\-–—*]','',s)
# --- script lines
lines=[l.strip() for l in open(D+'script.md',encoding='utf8') if l.strip()]
lines=[l for l in lines if l!='সমাপ্ত।']
print(len(lines),'script lines')
# --- audio
w=wave.open(D+'audio.wav');sr=w.getframerate();x=np.frombuffer(w.readframes(w.getnframes()),dtype=np.int16).astype(float)/32768
hop=int(sr*0.01);n=len(x)//hop
rms=np.sqrt((x[:n*hop].reshape(n,hop)**2).mean(1))
sil=rms<0.004
first=int(np.argmax(~sil));last=n-int(np.argmax(~sil[::-1]))
gaps=[];i=first
while i<last:
    if sil[i]:
        j=i
        while j<last and sil[j]:j+=1
        if j-i>=18: gaps.append((i,j))
        i=j
    else:i+=1
print('speech',first/100,last/100,'gaps',len(gaps))
L=[len(norm(l)) for l in lines]; tot=sum(L)
speech=(last-first)/100
# DP choose 137 boundaries among gaps
G=len(gaps);N=len(lines)
gm=[(a+b)/2/100 for a,b in gaps]; gd=[(b-a)/100 for a,b in gaps]
INF=1e18
rate=speech/ (tot+ N*6)  # sec per char incl. pause allowance
def cost(s,e,k,lo,hi):
    # line k spans from time s to e (boundary midpoints) ; expected
    exp=L[k]*rate*0.95+0.2
    d=e-s
    return ((d-exp)/(0.22*exp+0.3))**2
# dp[k][g] = best cost with line k ending at boundary g (boundary after line k)
dp=[[INF]*G for _ in range(N-1)];bp=[[-1]*G for _ in range(N-1)]
t0=first/100;t1=last/100
for g in range(G):
    dp[0][g]=cost(t0,gm[g],0,0,0)-0.8*min(gd[g],1.2)
for k in range(1,N-1):
    best=INF;bi=-1
    # prefix min can't be used due to cost depends on s; brute within window
    for g in range(G):
        b=INF;bi=-1
        for h in range(max(0,g-12),g):
            if dp[k-1][h]>=INF: continue
            c=dp[k-1][h]+cost(gm[h],gm[g],k,0,0)-0.8*min(gd[g],1.2)
            if c<b:b=c;bi=h
        dp[k][g]=b;bp[k][g]=bi
fin=INF;fg=-1
for g in range(G):
    if dp[N-2][g]>=INF: continue
    c=dp[N-2][g]+cost(gm[g],t1,N-1,0,0)
    if c<fin:fin=c;fg=g
chosen=[fg]
for k in range(N-2,0,-1):
    chosen.append(bp[k][chosen[-1]])
chosen=chosen[::-1]
bounds=[t0]+[gm[g] for g in chosen]+[t1]
al=[]
for k in range(N):
    s=bounds[k];e=bounds[k+1]
    # tighten: speech start after previous gap end, end at gap start
    if k>0: s=gaps[chosen[k-1]][1]/100
    if k<N-1: e=gaps[chosen[k]][0]/100
    al.append((s,e))
json.dump([{'text':lines[k],'start':al[k][0],'end':al[k][1]} for k in range(N)],open('align.json','w'),ensure_ascii=False,indent=1)
for k in range(N):
    print(k,round(al[k][0],2),round(al[k][1],2),round(al[k][1]-al[k][0],2),L[k],round((al[k][1]-al[k][0])/L[k],3),lines[k][:30])
