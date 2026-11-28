import sys,glob,os
from PIL import Image,ImageDraw
d=sys.argv[1]; files=sorted(glob.glob(d+'/*.jpg'))
per=9
for k in range(0,len(files),per):
    sh=Image.new('RGB',(1920,1080))
    for i,f in enumerate(files[k:k+per]):
        im=Image.open(f).resize((640,360))
        ImageDraw.Draw(im).text((8,6),os.path.basename(f)[:5],fill=(255,255,0))
        sh.paste(im,((i%3)*640,(i//3)*360))
    sh.save(f'{d}/sheet{k//per}.png')
