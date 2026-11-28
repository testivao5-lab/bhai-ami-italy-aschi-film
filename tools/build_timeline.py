import re,json,wave,numpy as np
exec(open('shots.py').read().split("print(len(shots)")[0])
al=json.load(open('align.json'))
FPS=30
# map script lines to shots sequentially
li=0
prev=None
for s in shots:
    s['lines']=[]
    cn=norm(s['cue'])
    while li<len(al):
        found=None
        for j in range(0,4):
            if li+j<len(al) and norm(al[li+j]['text']) in cn:
                found=j;break
        if found is None: break
        if found>0 and prev is not None:
            for q in range(li,li+found): prev['lines'].append(q)
        elif found>0:
            pass
        li+=found
        s['lines'].append(li);li+=1
    prev=s
unm=[i for i in range(li,len(al))]
print('matched through line',li,'of',len(al))
# shots with no lines (audio-less)
for s in shots:
    if not s['lines']: print('no audio:',s['id'],s['cue'][:30])
tot=662.05
for k,s in enumerate(shots):
    s['t0']=al[s['lines'][0]]['start'] if s['lines'] else None
# compute shot start with mid-gap rule
starts=[]
prev_end=0
for k,s in enumerate(shots):
    if k==0: starts.append(0.0);continue
    if s['t0'] is None: starts.append(None);continue
    pe=al[shots[k-1]['lines'][-1]]['end'] if shots[k-1]['lines'] else s['t0']-0.5
    starts.append(pe+(s['t0']-pe)*0.5)
# last shot (সমাপ্ত) has no audio: starts at audio end
for k,s in enumerate(shots):
    if starts[k] is None: starts[k]=tot+0.2
MIN=0.8
for k in range(1,len(starts)):
    nxt=starts[k+1] if k+1<len(starts) else tot+4.0
    if nxt-starts[k]<MIN: starts[k]=max(starts[k-1]+0.5,nxt-MIN)
TAIL=4.0
end_total=tot+TAIL
out=[]
for k,s in enumerate(shots):
    a=starts[k];b=starts[k+1] if k+1<len(shots) else end_total
    f0=round(a*FPS);f1=round(b*FPS)
    ls=[{'text':al[i]['text'].replace('\\',''),'start':al[i]['start'],'end':al[i]['end']} for i in s['lines']]
    out.append({'id':s['id'],'scene':s['scene'],'speaker':s['speaker'],'cue':s['cue'].replace('\\',''),'from':f0,'dur':f1-f0,'lines':ls})
tl={'fps':FPS,'total':out[-1]['from']+out[-1]['dur'],'shots':out}
json.dump(tl,open('../src/data/timeline.json','w'),ensure_ascii=False)
print('frames',tl['total'],'secs',tl['total']/FPS)
# min/max shot dur
d=[o['dur']/FPS for o in out];print('shot dur min/max',min(d),max(d))
# envelope
w=wave.open(D+'audio.wav');sr=w.getframerate();x=np.frombuffer(w.readframes(w.getnframes()),dtype=np.int16).astype(float)/32768
n=int(tl['total'])
win=int(sr/FPS)
open_=[];wide=[]
for f in range(n):
    c=int((f+0.5)*sr/FPS); seg=x[max(0,c-win):c+win]
    if len(seg)<64: open_.append(0);wide.append(50);continue
    rms=np.sqrt((seg**2).mean())
    sp=np.abs(np.fft.rfft(seg*np.hanning(len(seg))))
    fr=np.fft.rfftfreq(len(seg),1/sr)
    cen=(sp*fr).sum()/(sp.sum()+1e-9)
    open_.append(rms);wide.append(cen)
o=np.array(open_);wv=np.array(wide)
o=np.clip((o-0.008)/(np.percentile(o,97)-0.008),0,1)**0.8
# smooth lightly
o=np.convolve(o,[0.25,0.5,0.25],mode='same')
wv=np.clip((wv-500)/(2200-500),0,1);wv=np.convolve(wv,[0.25,0.5,0.25],mode='same')
env=[[int(round(a*100)),int(round(b*100))] for a,b in zip(o,wv)]
json.dump(env,open('../src/data/envelope.json','w'))
print('env',len(env))
