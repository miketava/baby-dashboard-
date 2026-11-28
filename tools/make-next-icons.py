from PIL import Image, ImageDraw, ImageFont
import os
OUT=os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'next-icons')
BG=(17,24,39); MOON=(250,204,21); BADGE=(99,102,241); WHITE=(255,255,255)
def font(sz):
    for p in ['/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf','/usr/share/fonts/truetype/liberation/LiberationSans-Bold.ttf']:
        if os.path.exists(p): return ImageFont.truetype(p, sz)
    return ImageFont.load_default()
def draw(size, scale=1.0, round_bg=False):
    S=4; W=size*S; im=Image.new('RGB',(W,W),BG); d=ImageDraw.Draw(im)
    c=W/2; k=W/512*scale
    # moon: disc minus an offset disc (same shape as the current icon), nudged up-left to make room for the badge
    mx,my,mr = c-22*k, c-10*k, 175*k
    d.ellipse([mx-mr,my-mr,mx+mr,my+mr],fill=MOON)
    cx,cy,cr = mx+95*k, my-70*k, 150*k
    d.ellipse([cx-cr,cy-cr,cx+cr,cy+cr],fill=BG)
    # badge "2"
    bx,by,br = c+120*k, c+120*k, 92*k
    d.ellipse([bx-br-14*k,by-br-14*k,bx+br+14*k,by+br+14*k],fill=BG)
    d.ellipse([bx-br,by-br,bx+br,by+br],fill=BADGE)
    f=font(int(130*k)); 
    d.text((bx,by+4*k),'2',font=f,fill=WHITE,anchor='mm')
    return im.resize((size,size),Image.LANCZOS)
draw(512).save(f'{OUT}/icon-512.png')
draw(192).save(f'{OUT}/icon-192.png')
draw(180).save(f'{OUT}/apple-touch-icon.png')
draw(512, scale=.64).save(f'{OUT}/icon-maskable.png')   # inside the maskable safe zone
