"""Regenerate the original site illustrations. Requires Pillow (only for artwork)."""
from pathlib import Path
from math import exp, sin, cos, pi
from PIL import Image, ImageDraw, ImageFont

OUT = Path(__file__).resolve().parents[1] / 'docs/assets'
DARK = (12, 36, 30)

def blend(a, b, t):
    return tuple(round(x + (y-x)*t) for x,y in zip(a,b))

def height(a, b):
    return (1.37*exp(-((a+.37)**2/.115 + (b+.22)**2/.30))
            +.85*exp(-((a-.54)**2/.23 + (b-.13)**2/.13))
            +.20*exp(-((a+.65)**2/.15 + (b-.65)**2/.13)) + .065*(sin(5*a-3*b)+1))

def project(a,b,z=0):
    return (round(550+237*a-207*b),round(281+67*a+98*b-148*z))

def terrain(stage):
    img=Image.new('RGB',(1100,494),DARK)
    d=ImageDraw.Draw(img)
    for x in range(24,1100,25):
        for y in range(12,494,25):
            d.point((x,y),fill=(47,73,60))
    for k in range(13):
        t=-1.2+k/5
        d.line([project(t,-1.2),project(t,1.2)], fill=(34,61,49),width=1)
        d.line([project(-1.2,t),project(1.2,t)], fill=(34,61,49),width=1)
    # Painter's order follows distance along the two horizontal axes.
    n=60
    def vertex(i,j):
        a,b=(i-30)/30,(j-30)/30
        h=height(a,b)
        return project(a,b,h),h
    for s in range(2*n-1):
        for i in range(max(0,s-n+1),min(n-1,s)+1):
            j=s-i
            p,h=vertex(i,j)
            q,k=vertex(i+1,j)
            u,v=vertex(i+1,j+1)
            w,l=vertex(i,j+1)
            active=(stage==0 or (2*i-59)**2+(2*j-59)**2<=48**2) and (stage<2 or 9<=2*(i+j)-118<=27)
            t=min(1,(h+k+v+l)/5.7)
            base=blend((16,52,42),(59,111,73),t) if active else (14,39,33)
            line=blend((77,142,109),(198,240,157),min(1,.08+1.3*t)) if active else (44,68,56)
            d.polygon([p,q,u,w],fill=base)
            d.line([w,p,q],fill=line,width=1)
            if (i%3==0 and j%3==0):
                d.ellipse((p[0]-1,p[1]-1,p[0]+1,p[1]+1),fill=blend(line,(218,250,179),.38) if active else line)
    font=ImageFont.truetype('/System/Library/Fonts/Menlo.ttc',22)
    for a,b,label in [(1.27,.98,'a'),(.98,1.26,'b')]:
        x,y=project(a,b)
        d.text((x,y-4),label,font=font,fill=(164,189,170))
    img.save(OUT/f'terrain-{stage}.png',optimize=True)

def mark():
    img=Image.new('RGBA',(160,160),(0,0,0,0))
    d=ImageDraw.Draw(img)
    for k in range(5):
        x=16+6*k;y=98-16*k
        d.line([(x,y),(x+44,y+26),(x+103,y-10)], fill=(26,103,76,255),width=8)
    img.resize((80,80),Image.Resampling.LANCZOS).save(OUT/'mark.png')

def fields():
    for name,color,bg in [('physics','#427559','#eaf0e4'),('chemistry','#8f603f','#f4ece1'),('mathematics','#53678e','#e9edf5')]:
        img=Image.new('RGB',(180,180),bg)
        d=ImageDraw.Draw(img)
        if name=='physics':
            for i in range(8):
                points=[]
                for k in range(141):
                    x=k/140
                    y=95+38*sin(x*2.5*pi+i*.37)*sin(pi*x)+i*2.3-8
                    points.append((20+k,y))
                d.line(points,fill=color,width=3)
        elif name=='chemistry':
            pts=[(29,87),(60,63),(101,77),(110,115),(76,140),(40,125),(129,49),(155,65)]
            for i,j in [(0,1),(1,2),(2,3),(3,4),(4,5),(5,0),(2,6),(6,7)]:
                d.line([pts[i],pts[j]],fill=color,width=3)
            for i,(x,y) in enumerate(pts):
                rr=8 if i in (2,6) else 5
                d.ellipse((x-rr,y-rr,x+rr,y+rr),fill=color)
        else:
            for i in range(6):
                for j in range(6-i):
                    x,y=27+22*i+11*j,135-19*j
                    if j+i<5:
                        d.line([(x,y),(x+11,y-19),(x+22,y),(x,y)],fill=color,width=2)
                    d.ellipse([x-2,y-2,x+2,y+2],fill=color)
        img.resize((110,110),Image.Resampling.LANCZOS).save(OUT/f'{name}.png')
if __name__=='__main__':
    for stage in range(3): terrain(stage)
    mark()
    fields()
