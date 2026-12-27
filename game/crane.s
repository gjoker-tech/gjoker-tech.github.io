; Crane stack: an original little game for the Game Boy Advance, written for this portfolio.
; A drops the beam. Left and right turn the crane. Whatever hangs over the edge is cut off.
; r11 = variables: 0 x, 4 width, 8 direction, 12 beams, 16 old keys, 20 speed, 32.. (x,width) of each beam
b start
.word 0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0
start:
mov r0,#0x04000000
ldr r1,=0x0403
strh r1,[r0]
ldr r11,=0x03000000
newgame:
mov r0,#0
mov r1,#160
bl clear
mov r0,#0
mov r1,#150
mov r2,#240
mov r3,#10
ldr r4,=0x426B
bl rect
mov r0,#0
str r0,[r11]
mov r0,#96
str r0,[r11,#4]
str r0,[r11,#36]
mov r0,#1
str r0,[r11,#8]
str r0,[r11,#12]
mov r0,#2
str r0,[r11,#20]
mov r0,#72
str r0,[r11,#32]
mov r0,#0x3FC
orr r0,r0,#3
str r0,[r11,#16]
bl stack
loop:
bl vsync
bl beamy
mov r9,r0
ldr r5,[r11]
ldr r6,[r11,#4]
mov r8,#0
bl hang
bl keys
tst r0,#0x20
movne r2,#0
subne r2,r2,#1
strne r2,[r11,#8]
tst r0,#0x10
movne r2,#1
strne r2,[r11,#8]
tst r1,#1
bne drop
ldr r2,[r11,#8]
ldr r3,[r11,#20]
mul r4,r2,r3
add r5,r5,r4
cmp r5,#0
movlt r5,#0
movlt r2,#1
rsb r7,r6,#240
cmp r5,r7
movgt r5,r7
movgt r2,#0
subgt r2,r2,#1
str r2,[r11,#8]
str r5,[r11]
mov r8,#1
bl hang
bl score
b loop

drop:
ldr r0,[r11,#12]
bl rowy
mov r10,r0
fall:
mov r8,#0
bl hang
add r9,r9,#5
cmp r9,r10
movgt r9,r10
mov r8,#1
bl hang
bl score
bl vsync
cmp r9,r10
blt fall
mov r8,#0
bl hang
; where does it overlap the beam below?
ldr r0,[r11,#12]
sub r0,r0,#1
add r1,r11,#32
add r1,r1,r0,lsl #3
ldr r2,[r1]
ldr r3,[r1,#4]
subs r4,r5,r2
rsbmi r4,r4,#0
cmp r4,#2
movle r5,r2
add r3,r3,r2
add r4,r5,r6
cmp r5,r2
movlt r5,r2
cmp r4,r3
movgt r4,r3
subs r6,r4,r5
ble over
str r5,[r1,#8]
str r6,[r1,#12]
str r6,[r11,#4]
ldr r0,[r11,#12]
add r0,r0,#1
cmp r0,#99
movgt r0,#99
str r0,[r11,#12]
mov r1,r0,lsr #3
add r1,r1,#2
cmp r1,#6
movgt r1,#6
str r1,[r11,#20]
; swing in from alternate sides
tst r0,#1
movne r2,#0
rsbeq r2,r6,#240
str r2,[r11]
movne r2,#1
moveq r2,#0
subeq r2,r2,#1
str r2,[r11,#8]
bl stack
b loop

over:
mov r10,#0
flash:
mov r0,#16
bl wait
tst r10,#1
ldreq r4,=0x1D5F
ldrne r4,=0x5F7B
bl scoreat
add r10,r10,#1
cmp r10,#6
blt flash
again:
bl vsync
bl keys
tst r1,#1
beq again
b newgame

; ---- helpers ----
wait:
push {r5,lr}
mov r5,r0
w1:
bl vsync
subs r5,r5,#1
bgt w1
pop {r5,lr}
bx lr

vsync:
mov r0,#0x04000000
v1:
ldrh r1,[r0,#6]
cmp r1,#159
bgt v1
v2:
ldrh r1,[r0,#6]
cmp r1,#160
blt v2
bx lr

keys:
mov r2,#0x04000000
add r2,r2,#0x130
ldrh r0,[r2]
mvn r0,r0
mov r2,#0x3FC
orr r2,r2,#3
and r0,r0,r2
ldr r3,[r11,#16]
str r0,[r11,#16]
bic r1,r0,r3
bx lr

; y of beam number r0, with the view moving up once the stack is tall
rowy:
ldr r1,[r11,#12]
subs r1,r1,#9
movlt r1,#0
sub r0,r0,r1
add r0,r0,r0,lsl #2
mov r0,r0,lsl #1
rsb r0,r0,#140
bx lr
beamy:
push {lr}
ldr r0,[r11,#12]
bl rowy
sub r0,r0,#26
pop {lr}
bx lr

; clear r1 screen lines from line r0 (uses the BIOS fast fill)
clear:
push {r4,lr}
mov r2,#480
mul r3,r0,r2
add r3,r3,#0x06000000
mov r2,#120
mul r4,r1,r2
orr r2,r4,#0x01000000
ldr r0,=0x1D231D23
str r0,[r11,#24]
add r0,r11,#24
mov r1,r3
swi 0x0C
pop {r4,lr}
bx lr

; x r0, y r1, width r2, height r3, colour r4
rect:
push {r5-r7,lr}
cmp r2,#0
ble rectend
mov r5,#480
mul r6,r1,r5
add r6,r6,#0x06000000
add r6,r6,r0,lsl #1
rrow:
mov r7,r2
mov r0,r6
rpix:
strh r4,[r0],#2
subs r7,r7,#1
bgt rpix
add r6,r6,#480
subs r3,r3,#1
bgt rrow
rectend:
pop {r5-r7,lr}
bx lr

; an I-beam: x r5, y r9, width r6, colours r4 and r7
ibeam:
push {r4,r7,lr}
mov r0,r5
mov r1,r9
mov r2,r6
mov r3,#2
bl rect
mov r0,r5
add r1,r9,#7
mov r2,r6
mov r3,#2
bl rect
mov r4,r7
mov r0,r5
add r1,r9,#2
mov r2,r6
mov r3,#5
bl rect
pop {r4,r7,lr}
bx lr

; draw (r8=1) or rub out (r8=0) the hanging beam and its cable
hang:
push {r4,r7,lr}
cmp r8,#0
ldrne r4,=0x1AFE
ldreq r4,=0x1D23
ldrne r7,=0x0E37
ldreq r7,=0x1D23
bl ibeam
cmp r8,#0
ldrne r4,=0x5F7B
ldreq r4,=0x1D23
add r0,r5,r6,lsr #1
sub r0,r0,#1
cmp r0,#238
movgt r0,#238
mov r1,#0
mov r2,#1
mov r3,r9
bl rect
pop {r4,r7,lr}
bx lr

; redraw every beam that is in view
stack:
push {r4-r10,lr}
ldr r10,[r11,#12]
subs r8,r10,#9
movlt r8,#0
sline:
mov r0,r8
bl rowy
mov r9,r0
mov r1,#10
bl clear
add r1,r11,#32
add r1,r1,r8,lsl #3
ldr r5,[r1]
ldr r6,[r1,#4]
ldr r4,=0x6B9D
ldr r7,=0x4A91
bl ibeam
add r8,r8,#1
cmp r8,r10
blt sline
pop {r4-r10,lr}
bx lr

score:
ldr r4,=0x5F7B
scoreat:
push {r5-r8,lr}
ldr r5,[r11,#12]
sub r5,r5,#1
mov r6,#0
tens:
cmp r5,#10
subge r5,r5,#10
addge r6,r6,#1
bge tens
mov r8,#8
mov r0,r6
bl digit
mov r8,#20
mov r0,r5
bl digit
pop {r5-r8,lr}
bx lr

; digit r0 at x r8, colour r4: a 3 by 5 pattern drawn with 3 pixel dots
digit:
push {r4-r10,lr}
ldr r1,=font
ldr r5,[r1,r0,lsl #2]
mov r6,r4
mov r7,#0
drow:
mov r10,#0
dcol:
movs r5,r5,lsr #1
movcs r4,r6
ldrcc r4,=0x1D23
add r0,r10,r10,lsl #1
add r0,r0,r8
add r1,r7,r7,lsl #1
add r1,r1,#8
mov r2,#3
mov r3,#3
bl rect
add r10,r10,#1
cmp r10,#3
blt dcol
add r7,r7,#1
cmp r7,#5
blt drow
pop {r4-r10,lr}
bx lr
font:
.word 0x7B6F,0x4926,0x73E7,0x79E7,0x49ED,0x79CF,0x7BCF,0x4927,0x7BEF,0x79EF
