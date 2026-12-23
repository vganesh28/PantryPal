# The film's soundtrack: a small band (ukulele, marimba, bass, shaker, kick, snaps) at 96 beats a minute, plus a sound for every action,
# placed from events.json, which the film itself wrote. Everything is made here from scratch.
import json, wave, numpy as np
D=json.load(open('events.json')); C=D['cut']; B=D['beat']; EV=D['events']; END=C['end']
SR=48000; L=int(END*SR)+1; rs=np.random.default_rng(11); tt=lambda d:np.arange(int(d*SR))/SR; note=lambda m:440*2**((m-69)/12)
bus={k:np.zeros((L,2),np.float32) for k in('band','fx')}
def add(b,sig,at,gain=1.,pan=0.):
    i=int(round(at*SR)); 
    if i<0: sig=sig[-i:]; i=0
    n=min(len(sig),L-i)
    if n>0: bus[b][i:i+n,0]+=sig[:n]*gain*np.cos((pan+1)*np.pi/4)*1.3; bus[b][i:i+n,1]+=sig[:n]*gain*np.sin((pan+1)*np.pi/4)*1.3
def band(x,lo,hi):
    X=np.fft.rfft(x); fr=np.fft.rfftfreq(len(x),1/SR); g=np.exp(-(np.log(np.maximum(fr,1)/np.sqrt(lo*hi))/(np.log(hi/lo)/2))**4); return np.fft.irfft(X*g,len(x)).astype(np.float32)
noise=lambda d:rs.standard_normal(int(d*SR)).astype(np.float32)
def pluck(f,d=1.2,bright=.5,damp=.994): # a plucked string
    P=SR/f; p=int(P); n=int(d*SR); y=np.zeros(n+p+2,np.float32); x=band(rs.uniform(-1,1,p+1).astype(np.float32),f*.8,min(9000,f*(4+14*bright))); y[:p+1]=x/np.abs(x).max(); y[:p+1]-=y[:p+1].mean(); i=p+1; fr=P-p
    while i<n: m=min(p-1,n-i); a=y[i-p:i-p+m]; b=y[i-p-1:i-p-1+m]; y[i:i+m]=damp*(a*(1-.5*fr-.12)+b*(.5*fr+.12)); i+=m
    y=y[:n]; t=np.arange(n)/SR; return y*np.minimum(1,(d-t)/.05)
def marimba(f,d=1.1): t=tt(d); return (np.sin(2*np.pi*f*t)*np.exp(-t*5.5)+.30*np.sin(2*np.pi*f*3.93*t)*np.exp(-t*18)+.08*np.sin(2*np.pi*f*9.2*t)*np.exp(-t*45))*np.minimum(1,t/.0015)
def bell(f,d=2.4): t=tt(d); return sum(a*np.sin(2*np.pi*f*r*t)*np.exp(-t*k) for r,a,k in((1,1,2.0),(2,.42,2.9),(3.01,.20,4.2),(4.2,.09,6.5)))*np.minimum(1,t/.003)*np.minimum(1,(d-t)/.05)
def bass(f,d): t=tt(d); e=np.minimum(1,t/.006)*np.exp(-t*1.9)*np.minimum(1,(d-t)/.04); return (np.sin(2*np.pi*f*t)+.35*np.sin(4*np.pi*f*t)+.12*np.sin(6*np.pi*f*t))*e
def kick(): t=tt(.32); return np.sin(2*np.pi*(48*t+ (120-48)*(1-np.exp(-t*34))/34))*np.exp(-t*13)+.15*band(noise(.32),1800,5000)*np.exp(-t*220)
def snap(): t=tt(.16); return band(noise(.16),1300,3400)*(np.exp(-t*55)+.7*np.exp(-np.abs(t-.011)*260))
def shake(d=.07): t=tt(d); return band(noise(d),5200,11500)*np.sin(np.pi*np.minimum(1,t/d))**1.5
def tok(p=150,d=.2,w=1.): t=tt(d); return np.sin(2*np.pi*(p*t-p*.18*t*t/d))*np.exp(-t*34)+.35*w*band(noise(d),500,2200)*np.exp(-t*75)
def clack(): t=tt(.12); return band(noise(.12),1500,5200)*np.exp(-t*110)+.6*np.sin(2*np.pi*230*t)*np.exp(-t*70)+.7*np.roll(band(noise(.12),2400,6500)*np.exp(-t*160),int(.028*SR))
def grains(d,lo,hi,rate,size): # something pouring
    n=int(d*SR); g=(rs.random(n)<rate/SR).astype(np.float32)*rs.uniform(.25,1,n).astype(np.float32); g=np.convolve(g,np.exp(-np.arange(size*5)/size),'full')[:n]; t=np.arange(n)/SR; x=band(noise(d)[:n]*(.06+g),lo,hi); return x/np.abs(x).max()*np.minimum(1,t/.05)*np.minimum(1,(d-t)/.16)
def whoosh(d,lo,hi,peak=.6): t=tt(d); u=t/d; e=np.where(u<peak,(u/peak)**2,((1-u)/(1-peak))**1.6); return band(noise(d),lo,hi)*e
def hum(d,k=1): t=tt(d); return (np.sin(2*np.pi*120*t)+.5*np.sin(2*np.pi*240*t+1)+.25*np.sin(2*np.pi*360*t)+.12*band(noise(d),2000,5000))*k
at=lambda w,**q:[e for e in EV if e['what']==w and all(e.get(k)==v for k,v in q.items())]; T=lambda w,**q:at(w,**q)[0]['t']
ON,OFF,SIGN,AMB=T('lights'),T('off'),T('sign'),T('amber')

# ---------------- in the dark: sneaking about
t=tt(ON+.1); add('fx',(np.sin(2*np.pi*58*t)+.4*np.sin(2*np.pi*116*t))*np.minimum(1,t/.6)*np.minimum(1,(ON-t).clip(0)/.05),0,.022)
add('fx',clack(),T('click'),.34,-.1)
for b,m in((0,45),(1,45),(2,48),(3,44),(4,45),(5,45),(6,43)): 
    s=1.25-B*0+b*B; 
    if s<4.2: add('band',pluck(note(m),.32,.25,.985),s,.30,-.15); add('band',shake(.05),s+B/2,.035,.3)
add('band',pluck(note(69),.22,.5,.975),T('potato')-.28,.26,-.1); add('band',pluck(note(75),.30,.5,.975),T('potato'),.30,-.1) # the potato's double take
for e in at('bag'): k=e['i']; add('fx',band(noise(.16),900,4200)*np.exp(-tt(.16)*30),e['t']-.02,.10,-.15+.15*k); add('band',marimba(note((57,60,64)[k]),.8),e['t'],.26,-.15+.15*k); add('band',pluck(note((45,48,52)[k]),.7,.3),e['t'],.24)
add('fx',whoosh(.6,500,5000,.97),ON-.6,.16)

# ---------------- lights on: the band
CH=[(ON,'C'),(7.5,'F'),(8.75,'C'),(10,'G'),(11.25,'C'),(12.5,'Am'),(13.75,'F'),(15,'C'),(16.25,'F'),(17.5,'G'),(18.75,'Am'),(20,'Em'),(AMB,'F'),(21.875,'G'),(22.5,'C'),(23.75,'F'),(25,'Am'),(25.625,'F'),(26.25,'G'),(SIGN,'C'),(28.125,'F'),(28.75,'C'),(OFF,None)]
V=dict(C=(48,[60,64,67,72],[64,67,72,76]),F=(41,[60,65,69,72],[65,69,72,77]),G=(43,[59,62,67,71],[62,67,71,74]),Am=(45,[60,64,69,72],[64,69,72,76]),Em=(40,[59,64,67,71],[64,67,71,76]))
def chord(s): 
    c=[n for a,n in CH if a<=s+1e-4][-1]; return V[c]
steps=int(round((OFF-ON)/(B/4)))
for i in range(steps):
    s=ON+i*B/4; q=i%16; sw=.018 if i%2 else 0; h=(rs.random()-.5)*.006; s2=s+sw+h; r,uke,mar=chord(s)
    calm=18.75<=s<20.6; build=25<=s<SIGN; dinner=22.5<=s<25; quiet=8.75<=s<11.2
    if q in(0,6,8,14) and not calm: add('band',bass(note(r if q in(0,8) else r+(7 if q==6 else 12)),B*(1.1 if q in(0,8) else .55)),s,.27)
    if calm and q in(0,8): add('band',bass(note(r),B*1.8),s,.22)
    if q in(0,8,10) and not calm and not quiet and not dinner: add('band',kick(),s,.42)
    if q in(0,8) and(quiet or dinner): add('band',kick(),s,.32)
    if q in(4,12) and not calm and not quiet: add('band',snap(),s,.24,.12)
    if not calm: add('band',shake(.05+.02*(i%4==2)),s2,.075 if i%4==2 else .034,.35)
    if q in(0,3,6,8,11,14) and not calm: # strum: down on the beat, up off it
        order=uke if q in(0,8,6) else uke[::-1]
        for k,m in enumerate(order): add('band',pluck(note(m),.55 if q!=0 else .8,.6,.991),s2+k*.011,.105 if q in(0,8) else .078,-.32)
    if calm and i%2==0: add('band',marimba(note(mar[(i//2)%4]),.7),s2,.085,.25)
    if build and i%2==0: add('band',marimba(note(mar[(i//2)%4]+(12 if s>26.2 else 0)),.5),s2,.07+.012*(i-120)/8 if i>120 else .07,.25)
# a tune, whenever nobody is busy
def tune(start,seq,g=.15):
    for b,m in seq: add('band',marimba(note(m),1.0),start+b*B,g,.18); add('band',bell(note(m+12),.7),start+b*B,g*.16,.3)
tune(8.75,[(.0,76),(.75,79),(1.5,81),(2,79),(3,74),(3.5,71)],.12); tune(22.5,[(0,76),(.75,79),(1.5,81),(2,84),(2.75,81),(3.25,79)],.15); tune(SIGN+B,[(0,84),(.75,83),(1.5,79),(2,76),(2.5,79),(3,84)],.13)

# ---------------- lights on
add('fx',clack(),ON,.5); add('band',kick(),ON,.35)
for m,g in((60,.13),(67,.11),(72,.12),(76,.10)): add('band',bell(note(m),1.8),ON,g,(m-68)/20)
PENT=[60,62,64,67,69,72,74,76,79,81,84]
for j,e in enumerate(sorted(at('tidy'),key=lambda e:e['t'])): # ninety-one things finding their place
    k=min(10,int(e['x']*7)+(3-e['row'])*2); add('fx',tok(120+rs.random()*120+(3-e['row'])*40,.12),e['t'],.055+.012*min(4,e['w']/2),e['x']*1.5-.75)
    if j%4==0: add('fx',marimba(note(PENT[k]+12),.5),e['t'],.055,e['x']*1.5-.75)
add('fx',whoosh(1.2,300,2600,.55),ON+.35,.16)
# the liner
s=T('slide'); add('fx',whoosh(.92,350,2300,.35),s,.36,.35); add('fx',tok(95,.3),s+.70,.42)
g=T('glow'); t=tt(.62); add('fx',np.sin(2*np.pi*np.cumsum(note(72+7*(t/.62)))/SR)*np.sin(np.pi*t/.62)**1.4,g,.085); add('fx',bell(note(79),1.4),g+.55,.13,.15)
# scanning and landing
for e in at('scan'): 
    t=tt(.085); 
    for k,f in enumerate((1568,2093)): add('fx',np.sin(2*np.pi*f*t)*np.sin(np.pi*t/.085)**.6,e['t']-.05+k*.075,.05,.1)
for e in at('land'): k=e['i']; p=-.5+.25*k; add('fx',tok(135,.24),e['t'],.5,p); add('fx',marimba(note((72,76,79,81,84)[k]),1.1),e['t'],.30,p); add('fx',whoosh(.5,500,2600,.7),e['t']-.52,.08,.3)
# pouring
for e in at('pour'): b=e['id']=='beans'; add('fx',grains(e['d']+.2,500 if b else 2600,3400 if b else 9000,260 if b else 2600,110 if b else 26),e['t']+.12,.26 if b else .24,-.05)
for e in at('back'): add('fx',tok(140,.24),e['t']-.03,.40,0 if e['id']=='beans' else .2); add('fx',marimba(note(67 if e['id']=='beans' else 64),.9),e['t']-.03,.16)
t0=T('pour',id='rice')+.5; add('fx',bell(note(83),.9),t0+.12,.075,.45); add('fx',bell(note(88),1.0),t0+.24,.065,.45) # the phone: rice is on the list
# two nights
for k in(0,1): add('fx',whoosh(.72,180,1100,.5),T('days')+.06+k*.69,.26,.2-.4*k)
for k in range(int((AMB-C['days'])/(B/2))): add('fx',tok(900 if k%2 else 700,.05,.6),C['days']+k*B/2,.075,-.2)
add('fx',bell(note(76),1.9),AMB,.25,-.1); add('fx',bell(note(72),2.1),AMB+B/2,.25,.1)
# dinner
t=tt(2.3); add('fx',band(noise(2.3),2500,8000)*np.minimum(1,t/.4)*np.minimum(1,(2.3-t)/.5)*(.7+.3*np.sin(t*9)),C['dinner'],.016)
for q,m in((.62,72),(.92,79)): add('fx',tok(170,.2),C['dinner']+q,.36,.4); add('fx',marimba(note(m),.9),C['dinner']+q,.2,.4)
# the sign: one light-up, once
add('fx',whoosh(1.9,350,5200,.97),SIGN-1.85,.17)
OFFS=[0,.42,.18,.58,.3,.5,.08,.66,.36]
for i,o in enumerate(OFFS): s=SIGN+o*.55; t=tt(.3); add('fx',hum(.3)*(np.sin(t*61)>.1)*np.exp(-t*2),s,.045,(i-4)/6); add('fx',bell(note((72,76,79,84,79,76,88,84,91)[i]),1.1),s,.055,(i-4)/6)
for m,g in((48,.16),(60,.14),(67,.12),(72,.14),(76,.13),(79,.11),(84,.09)): add('fx',bell(note(m),2.2),SIGN,g,(m-68)/26)
d=END-SIGN; t=tt(d); add('fx',hum(d)*np.minimum(1,t/.5)*np.where(t>OFF-SIGN,2.2,1)*np.minimum(1,(d-t)/.35),SIGN,.0055)
# goodnight
add('fx',clack(),OFF,.5)
for m,g in((60,.10),(67,.08),(76,.07)): add('band',bell(note(m),1.7),OFF,g)
for k,e in enumerate(at('blink')): add('fx',pluck(note((81,88)[k]),.25,.7,.97),e['t']+.03,.24,.05)

# ---------------- mix
n=np.arange(L)/SR; duck=np.ones(L)
for e in at('land')+at('pour'): duck-= .16*np.exp(-((n-e['t']-.08)/.16)**2)
bus['band']*=duck[:,None]
def room(x,sec,k,seed):
    q=np.random.default_rng(seed); r=np.arange(int(sec*SR))/SR; nf=2**int(np.ceil(np.log2(L+len(r)))); out=np.zeros_like(x)
    for c in(0,1): ir=q.standard_normal(len(r)).astype(np.float32)*np.exp(-r*6.9/sec); ir=band(ir,250,7000); ir/=np.sqrt((ir**2).sum()); out[:,c]=np.fft.irfft(np.fft.rfft(x[:,c],nf)*np.fft.rfft(ir,nf),nf)[:L]
    return x+out*k
mix=room(bus['band'],.7,.16,3)*.92+room(bus['fx'],1.0,.17,4)
X=np.fft.rfft(mix,axis=0); f=np.fft.rfftfreq(L,1/SR); X*=(1/np.sqrt(1+(34/np.maximum(f,1))**6))[:,None]; mix=np.fft.irfft(X,L,axis=0).astype(np.float32)
mix*=np.minimum(1,(END-n)/.12).clip(0)[:,None]
drive=1.0/np.quantile(np.abs(mix),.9995); mix=np.tanh(mix*drive*.95); mix*=.89/np.abs(mix).max()
w=wave.open('film.wav','wb'); w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes((mix*32767).astype('<i2').tobytes()); w.close()

# ---------------- check: loudness by section, and that each sound starts where its picture does
m=mix.mean(1); db=lambda x:20*np.log10(np.sqrt((x**2).mean())+1e-9)
names=list(C); print(' '.join(f"{a} {db(m[int(C[a]*SR):int(C[b]*SR)]):.1f}" for a,b in zip(names,names[1:])),'| peak',round(float(np.abs(mix).max()),3))
fx=bus['fx'].mean(1); hop=48; env=np.sqrt(np.convolve(fx**2,np.ones(240)/240,'same')[::hop]); 
for w_,o in(('click',0),('lights',0),('land',0),('back',-.03),('amber',0),('off',0),('sign',0)):
    for e in at(w_): i=int((e['t']+o)*1000); seg=env[max(0,i-60):i+90]; rise=np.diff(seg); print(w_,round(e['t'],2),'starts',f"{int(np.argmax(rise))-60:+d} ms",end='; ')
