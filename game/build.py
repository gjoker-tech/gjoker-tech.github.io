from asm import assemble
b=assemble(open('crane.s').read()); b+=b'\0'*(-len(b)%4); open('crane.gba','wb').write(b); print(len(b),'bytes')
