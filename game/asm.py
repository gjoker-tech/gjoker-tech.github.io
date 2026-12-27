"""A very small ARM assembler, just enough for the crane game."""
import re,struct
CC=dict(eq=0,ne=1,cs=2,cc=3,mi=4,pl=5,hi=8,ls=9,ge=10,lt=11,gt=12,le=13,al=14)
OP='and eor sub rsb add adc sbc rsc tst teq cmp cmn orr mov bic mvn'.split()
R={f'r{i}':i for i in range(16)}|{'sp':13,'lr':14,'pc':15}
def imm(v):
    v&=0xffffffff
    for r in range(16):
        x=((v<<(2*r))|(v>>(32-2*r)))&0xffffffff if r else v
        if x<256: return (r<<8)|x
    raise ValueError(hex(v))
def assemble(src,base=0x08000000):
    lines=[]; labels={}; pc=base
    for raw in src.split('\n'):
        t=raw.split(';')[0].strip()
        if not t: continue
        if t.endswith(':'): labels[t[:-1]]=pc; continue
        lines.append((pc,t)); pc+=4*(len(t[5:].split(',')) if t.startswith('.word') else 1)
    pool={}; 
    for _,t in lines:
        m=re.match(r'ldr\w*\s+\w+,\s*=(.+)',t)
        if m and m[1] not in pool: pool[m[1]]=pc; pc+=4
    val=lambda s: labels[s] if s in labels else int(s,0)
    out=[]
    for pc,t in lines:
        if t.startswith('.word'): out+= [val(x.strip())&0xffffffff for x in t[5:].split(',')]; continue
        m,_,a=t.partition(' '); a=[x.strip() for x in re.split(r',(?![^\[{]*[\]}])',a)]
        def cond(names):
            for n in names:
                if m==n: return n,14
                if m.startswith(n) and m[len(n):] in CC: return n,CC[m[len(n):]]
            return None
        def op2(x):
            if x[0].startswith('#'): return 1<<25|imm(int(x[0][1:],0))
            v=R[x[0]]
            if len(x)>1:
                k,s=x[1].split(); st=dict(lsl=0,lsr=1,asr=2)[k]
                v|= (int(s[1:])<<7|st<<5) if s[0]=='#' else (R[s]<<8|st<<5|16)
            return v
        c=cond(['bl']) if m[:2]=='bl' and m not in('blt','ble','bls') else None
        c=c or cond(['bx']) or (cond(['b']) if m[0]=='b' and m[:3]!='bic' else None)
        if c:
            n,cc=c
            if n=='bx': out.append(cc<<28|0x012fff10|R[a[0]])
            else: out.append(cc<<28|(0xb if n=='bl' else 0xa)<<24|((labels[a[0]]-pc-8)>>2&0xffffff))
            continue
        if m in('push','pop'):
            rs=0
            for x in a[0].strip('{}').split(','):
                x=x.strip()
                if '-' in x: p,q=x.split('-'); rs|=sum(1<<i for i in range(R[p],R[q]+1))
                else: rs|=1<<R[x]
            out.append((0xe92d0000 if m=='push' else 0xe8bd0000)|rs); continue
        if m=='swi': out.append(0xef000000|int(a[0],0)<<16); continue
        c=cond(['mul'])
        if c: out.append(c[1]<<28|R[a[0]]<<16|R[a[2]]<<8|0x90|R[a[1]]); continue
        c=cond(['ldrh','strh','ldrb','strb','ldr','str'])
        if c:
            n,cc=c; ld=n.startswith('ldr')
            if a[1].startswith('='): out.append(cc<<28|0x059f0000|R[a[0]]<<12|(pool[a[1][1:]]-pc-8)); continue
            q=[x.strip() for x in a[1].strip('[]').split(',')]; rn=R[q[0]]; post=len(a)>2; off=a[2] if post else (q[1] if len(q)>1 else '#0')
            P=0 if post else 1<<24; isr=off[0]!='#'; o=R[off] if isr else int(off[1:],0)
            if n.endswith('h'): out.append(cc<<28|P|1<<23|(0 if isr else 1<<22)|ld<<20|rn<<16|R[a[0]]<<12|0xb0|(o if isr else (o>>4)<<8|o&15))
            else:
                sh=0
                if len(q)>2: sh=int(q[2].split('#')[1])<<7
                out.append(cc<<28|1<<26|(isr<<25)|P|1<<23|(n.endswith('b')<<22)|ld<<20|rn<<16|R[a[0]]<<12|o|sh)
            continue
        s=0
        for n in OP:
            if m.startswith(n):
                r=m[3:]; 
                if r.startswith('s') and r not in CC: s=1; r=r[1:]
                cc=CC[r] if r else 14; o=OP.index(n); break
        else: raise ValueError(t)
        if n in('cmp','tst','teq','cmn'): out.append(cc<<28|o<<21|1<<20|R[a[0]]<<16|op2(a[1:]))
        elif n in('mov','mvn'): out.append(cc<<28|o<<21|s<<20|R[a[0]]<<12|op2(a[1:]))
        else: out.append(cc<<28|o<<21|s<<20|R[a[1]]<<16|R[a[0]]<<12|op2(a[2:]))
    out+=[val(k)&0xffffffff for k in pool]
    return b''.join(struct.pack('<I',w) for w in out)
