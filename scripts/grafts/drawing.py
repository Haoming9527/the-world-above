"""A schoolchild’s crayon ferry on the side of the cold store."""
from press import (OUT, paper, image, rand, prng, arc, Image, ImageDraw, np, sin, cos, pi,
                   INK, BOLD, FADE, RED, RULE, txt, note)

sheet=paper(760,556,(241,232,202))
g=ImageDraw.Draw(sheet)


def crayon(points,shade,w=6,traces=5):
    for k in range(traces):
        p=[(x+rand(-1,1)*w,y+rand(-1,1)*w) for x,y in points]
        g.line(p,tuple(max(0,min(255,c+int(rand(-7,7)))) for c in shade),int(rand(1,w)),joint='curve')


def chalk(x,y,lines,shade,width):
    for path in lines:crayon([(x+a,y+b) for a,b in path],shade,width)


def leaf(x,y,s):
    lime=(140,161,66)
    for j in range(9):
        sign=1 if s>0 else -1
        crayon(arc((x,y),(x+s*.8,y+2.6*j),(x+s,y-29)),lime,4,2)
    crayon([(x-5,y+6),(x+s,y-29)],(64,112,48),4,3)


def pear(x,y,h,s):
    yellow=(225,177,60);blue=(65,94,128)
    for j in range(51):
        u=j/50
        r=.387*h*(.469+.56*u)*sin((.021+.983*u)*pi*.934)**.483
        a=y+u*h
        crayon([(x-r+s*(1-u),a),(x+.23*r+s*(1-u),a+rand(-6,2)),(x+r+s*(1-u),a)],yellow,5,2)
    for i in [-1,1]:
        pts=[]
        for j in range(36):
            u=j/35
            r=.387*h*(.469+.56*u)*sin(pi*(.008+.979*u))**.491
            pts.append((x+s*(1-u)+r*i,y+u*h))
        crayon(pts,(136,123,47),3,1)
    crayon([(x+s,y-2),(x+s-4,y-12),(x+s-16,y-31)],(117,75,51),4)
    leaf(x+s-6,y-18,47 if s<0 else -46)
    for r in [-.15,.15]:
        crayon([(x+r*h,y+.51*h),(x+r*h+1,y+.57*h)],blue,5,3)
    crayon(arc((x-.085*h,y+.674*h),(x+.007*h,y+.809*h),(x+.09*h,y+.682*h)),blue,3,2)


if __name__=='__main__':
    sky=(84,139,170);blue=(43,85,125);russet=(176,81,51)
    for x in range(-1,9):
        for j in range(6):
            for k in range(2):
                crayon(arc((x*101+6,421+j*21),(x*101+53,445+j*21),(x*101+104,421+j*21)),sky,3,1)
    for j in range(21):
        u=j/21
        crayon([(88+79*u,328+u*96),(612-63*u,338+u*87)],russet,6,3)
    crayon([(88,328),(168,418),(548,426),(619,334),(83,326)],blue,5,4)
    crayon([(151,301),(150,227),(224,227),(227,327),(151,327),(149,295)],blue,3,6)
    crayon([(151,269),(221,266),(183,274),(186,229)],blue,4)
    crayon([(193,224),(193,137)],blue,4)
    for j in range(11):crayon([(190,142+j*4),(102,155),(187,164)],(189,76,52),4,2)
    pear(310,223,111,9);pear(427,177,155,-12);pear(540,237,101,-13)
    for j in range(41):
        a=j*2*pi/41
        r=74 if j%3 else 104
        crayon([(667,90),(667+cos(a)*r,90+sin(a)*r)],(227,174,59),7,3)
    # Capitals drawn independently of typefaces.
    chalk(37,57,[[(0,61),(1,4),(28,0),(38,8),(35,24),(1,32)]],blue,4)
    chalk(88,67,[[(34,1),(0,2),(0,53),(40,54)],[(0,26),(29,24)]],sky,3)
    chalk(140,57,[[(0,63),(22,5),(48,60)],[(8,39),(36,42)]],blue,4)
    chalk(206,65,[[(0,56),(2,0),(27,1),(37,9),(34,21),(6,26),(37,58)]],russet,4)
    chalk(271,62,[[(38,5),(12,1),(1,16),(36,31),(32,53),(0,57)]],blue,3)
    a=np.asarray(sheet).astype(float)
    b=np.asarray(paper(760,556)).astype(float)
    blend=prng.beta(.47,3.1,(556,760))[...,None]
    grain=a*(1-blend)+b*blend
    fold=np.exp(-((np.arange(760)[None,:]-380)/3.5)**2)
    plate=Image.new('RGB',(760,1072),'#d6c8aa')
    plate.paste(image(grain-fold[...,None]*16),(0,0))
    tally=paper(760,500,(224,222,198))
    g=ImageDraw.Draw(tally)
    txt(g,29,62,'Garden ferry',43)
    txt(g,728,60,'26  APRIL   /   6341',20,RED,BOLD,'rs')
    g.line((30,85,728,85),INK,2)
    txt(g,34,115,'QUAY LANDING',16,INK,BOLD)
    txt(g,309,115,'REGISTER',16,INK,BOLD)
    txt(g,593,115,'RECEIVED',16,INK,BOLD)
    for j in range(7):
        g.line((30,132+j*47,728,132+j*47),RULE,2)
    for x in [291,559]:
        g.line((x,94,x,414),RULE,2)
    for j,(place,what,name) in enumerate([('Old mill','Apple   12','Kai'),
          ('East bank','Snyder   47','Lian'),('School orchard','Amberfall   38','Jo'),
          ('Great lock','Quince   07','Miro'),('Seed garden','Books   IV','Lee')]):
        y=169+j*47
        note(g,36,y,place,31,FADE)
        note(g,303,y,what,33,INK)
        note(g,576,y,name,34)
    txt(g,32,462,'T A M A R I N D    Q U A Y',16,INK,BOLD)
    txt(g,728,462,'09.00',21,INK,BOLD,'rs')
    plate.paste(tally,(0,572))
    plate.save(OUT/'boat.webp',method=5,quality=86)
