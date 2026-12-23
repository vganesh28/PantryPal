# Turns finished renders into the pictures the site uses. python prep.py [stills] [story] [shelf] [spin] [share]
import os, sys, glob, json
import numpy as np
from concurrent.futures import ThreadPoolExecutor
from PIL import Image
HERE=os.path.dirname(os.path.abspath(__file__)); OUT=HERE+'/out/'; SITE=HERE+'/../../pantrypal/pantrypal/assets/'
want=sys.argv[1:] or ['stills','story','shelf','spin','share']; jobs=[]
LOG=HERE+'/prep.json'; DONE=json.load(open(LOG)) if os.path.exists(LOG) else {}
def grade_up(im,gain,sat=1.0,knee=.80): # brighter, the way a longer exposure would be: linear light, soft shoulder
    a=np.asarray(im,np.float32)/255; a=np.where(a<=.04045,a/12.92,((a+.055)/1.055)**2.4)*gain; k=knee**2.2; a=np.where(a>k,k+(1-k)*(1-np.exp(-(a-k)/(1-k))),a)
    y=(a*[.2126,.7152,.0722]).sum(-1,keepdims=True); a=np.clip(y+(a-y)*sat,0,1); a=np.where(a<=.0031308,a*12.92,1.055*a**(1/2.4)-.055); return Image.fromarray((a*255+.5).astype(np.uint8))
def first(*names): return next((OUT+n for n in names if os.path.exists(OUT+n)),None)
def put(src,dst,size=None,crop=None,q=80,m=5,kind='WEBP',grade=None):
    def run():
        f=SITE+dst; key=repr((os.path.getmtime(src),size,crop,q,m,grade)) # finished pictures are left alone until something about them changes
        if os.path.exists(f) and DONE.get(dst)==key: return dst,os.path.getsize(f)
        im=Image.open(src).convert('RGB'); w,h=im.size
        if crop: im=im.crop((round(crop[0]*w),round(crop[1]*h),round(crop[2]*w),round(crop[3]*h)))
        if size and im.size!=size: im=im.resize(size,Image.LANCZOS)
        if grade: im=grade_up(im,*grade)
        os.makedirs(os.path.dirname(f),exist_ok=True)
        im.save(f,kind,quality=q,**({'method':m} if kind=='WEBP' else {'optimize':True,'progressive':True}))
        DONE[dst]=key; return dst,os.path.getsize(f)
    if src: jobs.append(run)
    else: print('no picture yet for',dst)
KIT=(1.25,1.04,.8); INSIDE=(1.28,1.05,.82); HERO=(1.1,1.02,.85) # how much brighter the kits and the opening picture get
if 'stills' in want:
    for off in ('','-off'):
        w=first(f'final/hero-wide{off}.png')
        if w: put(w,f'img/hero{off}.webp',(2880,931),(0,0,1,.97),q=80,grade=HERO)
        else: put(first('final/hero.png'),f'img/hero{off}.webp',(2400,970),(0,0,1,.97),q=80,grade=HERO)
        put(first(f'final/hero-phone{off}.png','final/hero-phone.png'),f'img/hero-phone{off}.webp',(1170,892),(0,0,1,.892),q=78,grade=HERO)
    for k,alt in (('starter','starter'),('standard','starter'),('family','walkin'),('walkin','walkin')):
        s=first(f'final/kit-{k}.png',f'kits/{alt}.png'); put(s,f'img/kit-{k}.webp',(1000,1200),q=82,grade=KIT); put(s,f'img/kit-{k}-small.webp',(240,288),q=82,grade=KIT)
    for n,f in (('inside','inside'),('box','parts'),('along','along')):
        s=first(f'final/{f}.png',f'{f}.png'); w,h=Image.open(s).size; g={'inside':INSIDE,'box':(1.12,1.06,.85)}.get(n); put(s,f'img/{n}.webp',q=80,grade=g); put(s,f'img/{n}-1100.webp',(1100,round(1100*h/w)),q=78,grade=g)
    for c in ('green','amber'): put(first(f'final/glow-{c}.png',f'glow-{c}.png'),f'img/light-{c}.webp',(1500,1130),q=80)
if 'story' in want:
    for f in sorted(glob.glob(OUT+'story/*.png')):
        n=os.path.basename(f)[:-4]
        if Image.open(f).size!=(1600,900): continue
        put(f,f'story/{n}.webp',q=82); put(f,f'story/small/{n}.webp',(868,643),(0,0,.76,1),q=80)
    if os.path.exists(OUT+'story/109.png'): put(OUT+'story/109.png','story/still.webp',q=78)
if 'shelf' in want:
    for n in ('0','1','2','3','4','5','4-amber'):
        s=first(f'shelf/{n}.png')
        if s: put(s,f'shelf/{n}.webp',(2400,1350),q=76); put(s,f'shelf/small/{n}.webp',(1216,900),(0,0,.76,1),q=74)
if 'spin' in want:
    for f in sorted(glob.glob(OUT+'spin/*.png')): put(f,'spin/'+os.path.basename(f)[:-4]+'.webp',q=78,grade=KIT)
if 'share' in want:
    s=first('final/hero-wide.png')
    if s: put(s,'img/share.jpg',(1200,630),(.192,0,.808,.97),q=86,kind='JPEG',grade=HERO)
with ThreadPoolExecutor(4) as pool: done=list(pool.map(lambda j:j(),jobs))
json.dump(DONE,open(LOG,'w'))
tot={}
for d,n in done: k=os.path.dirname(d); tot[k]=tot.get(k,0)+n
print(len(done),'files',{k:f'{v/1e6:.2f} MB' for k,v in tot.items()})
for d,n in done:
    if d.startswith('img/'): print(' ',d,n//1024,'KB')
