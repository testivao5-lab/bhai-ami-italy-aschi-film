import re,json
exec(open('parse.py').read().split('# --- script lines')[0])
txt=open(D+'screenplay.md',encoding='utf8').read()
body=txt.split('# **PART 3')[1].split('# **PART 4')[0]
scenes=re.split(r'\n# \*\*SCENE (\d+): (.*?)\*\*',body)
shots=[]
for si in range(1,len(scenes),3):
    sn=int(scenes[si]);title=scenes[si+1];sb=scenes[si+2]
    parts=re.split(r'\n### \*\*SHOT (\d+\.\d+)\*\*',sb)
    for pi in range(1,len(parts),2):
        sid=parts[pi];pb=parts[pi+1]
        m=re.search(r'\*\*Audio Cue:?\s*(.*?)\*\*:?\s*\n(.*?)\n\n\*\*Visual',pb,re.S)
        if not m: print('NO CUE',sid);continue
        spk=m.group(1).strip().rstrip(':');cuetxt=m.group(2)
        cues=[c.strip().strip('"') for c in re.findall(r'"(.*?)"',cuetxt,re.S)]
        vis=re.search(r'\*\*Visual:\*\*\s*(.*?)(\n\n\*\*|\Z)',pb,re.S)
        cam=re.search(r'\*\*Camera:\*\*\s*(.*?)\n',pb)
        shots.append(dict(id=sid,scene=sn,speaker=spk,cue=' '.join(cues),visual=vis.group(1).strip().replace('\n',' ') if vis else '',camera=cam.group(1) if cam else ''))
print(len(shots),'shots')
json.dump(shots,open('shots_raw.json','w'),ensure_ascii=False,indent=1)
for s in shots:
    print(s['id'],'|',s['speaker'] or 'NAR','|',s['cue'][:60],'|',s['camera'][:40],'|',s['visual'][:170])
