import sys,glob,os
from PIL import Image,ImageDraw
d,out=sys.argv[1],sys.argv[2];cols=int(sys.argv[3]) if len(sys.argv)>3 else 3;rows=int(sys.argv[4]) if len(sys.argv)>4 else 3
fs=sorted(glob.glob(d+'/*.jpg'));per=cols*rows
for n in range(0,len(fs),per):
    ch=fs[n:n+per];ims=[Image.open(f) for f in ch];w,h=ims[0].size
    sh=Image.new('RGB',(w*cols,h*rows),'black');dr=ImageDraw.Draw(sh)
    for i,(f,im) in enumerate(zip(ch,ims)):
        x,y=(i%cols)*w,(i//cols)*h;sh.paste(im,(x,y));dr.rectangle([x,y,x+60,y+16],fill='black');dr.text((x+3,y+2),os.path.basename(f)[:-4],fill='yellow')
    sh.save(f'{out}_{n//per:02d}.jpg',quality=82)
print(len(fs))
