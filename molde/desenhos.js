// Desenhos em movimento. Tudo é função do instante t (segundos desde o começo da cena): mesmo t, mesmo desenho.
// Primeiro as peças que se repetem; depois os cenários, que juntam as peças. m = momentos, em segundos.
const COR={verde:'#3fae83',claro:'#a9e2c0',texto:'#e4f1ea',chao:'#24463f',fundo:'#17302c',pele:'#c98f6b'};
// Roupa, cabelo e, quando muda, tom de pele de cada pessoa
const ROUPA={Ana:{blusa:'#e4f1ea',calca:'#5b8f9c',cabelo:'#6b4433',coque:true},Bruno:{blusa:'#7db4d6',calca:'#8a949c',cabelo:'#4a3a34'},Carla:{blusa:'#c9b3e6',calca:'#6d7fa8',cabelo:'#8a5a3c',coque:false,longo:true},
 // pessoa sem nome
 neutra:{blusa:'#d99a86',calca:'#4f6a78',cabelo:'#2e2528',volume:true,pele:'#9c6847',sombra:'#855639'}};
const n1=v=>+v.toFixed(1),G=Math.PI/180,passa01=(t,a,d)=>{const p=Math.min(1,Math.max(0,(t-a)/d));return p*p*(3-2*p)},mistura=(a,b,k)=>a+(b-a)*k;

// Posição do corpo, em graus: 0 = para baixo, positivo = para a frente. perto = braço da frente; longe = braço de trás (o que leva as moedas).
// peso (0 a 1, opcional): o corpo se apoia numa perna e o outro joelho dobra; os pés não saem do lugar.
const POSE={
 parada:{tronco:0,cabeca:0,perto:[-6,4],longe:[10,20]},
 apoiada:{tronco:-3,cabeca:3,perto:[-12,14],longe:[14,30],peso:1},
 olha_cima:{tronco:-2,cabeca:-7,perto:[-10,12],longe:[14,30],peso:1},
 olha_baixo:{tronco:4,cabeca:11,perto:[-8,8],longe:[12,26],peso:.6},
 leva:{tronco:2,cabeca:2,perto:[-6,4],longe:[24,94]},
 entrega:{tronco:7,cabeca:4,perto:[-14,0],longe:[72,98]},
 entrega_baixo:{tronco:5,cabeca:8,perto:[-12,2],longe:[40,68]},
 ve_fone:{tronco:2,cabeca:12,perto:[-8,6],longe:[30,114]},
 ve_fone_solta:{tronco:-1,cabeca:9,perto:[-12,14],longe:[27,110],peso:1},
 toca_fone:{tronco:3,cabeca:14,perto:[34,112],longe:[30,114]},
 espera_fone:{tronco:1,cabeca:-3,perto:[-6,6],longe:[24,104]},
 recebe:{tronco:3,cabeca:4,perto:[52,96],longe:[4,14]},
 pede:{tronco:4,cabeca:-6,perto:[58,112],longe:[24,94]},
 aliviada:{tronco:-3,cabeca:-9,perto:[16,190],longe:[24,94]},
 contente:{tronco:-2,cabeca:-6,perto:[24,196],longe:[8,16]},
 assente:{tronco:0,cabeca:5,perto:[24,196],longe:[8,16]},
 pensando:{tronco:3,cabeca:11,perto:[40,184],longe:[8,16]},
 compara:{tronco:1,cabeca:-5,perto:[40,184],longe:[8,16],peso:.8},
 decidida:{tronco:-2,cabeca:-3,perto:[-34,34],longe:[8,16]},
 le:{tronco:1,cabeca:-4,perto:[112,135],longe:[8,16]},
 pensa_segurando:{tronco:2,cabeca:9,perto:[18,186],longe:[8,16]},
 olha_segurando:{tronco:0,cabeca:-7,perto:[18,186],longe:[8,16],peso:.8},
 descansa_segurando:{tronco:-2,cabeca:2,perto:[18,186],longe:[8,16],peso:1},
 le_alto:{tronco:0,cabeca:-14,perto:[124,150],longe:[8,16]}};
const entre=(a,b,k)=>({peso:mistura(a.peso??0,b.peso??0,k),tronco:mistura(a.tronco,b.tronco,k),cabeca:mistura(a.cabeca,b.cabeca,k),perto:a.perto.map((v,i)=>mistura(v,b.perto[i],k)),longe:a.longe.map((v,i)=>mistura(v,b.longe[i],k))});
// lista de [instante, pose, duração da mudança], na ordem
const poseEm=(t,l)=>l.slice(1).reduce((p,[a,n,d=.45])=>entre(p,POSE[n],passa01(t,a,d)),POSE[l[0][1]]);

const pt=(o,g,c)=>[o[0]+Math.sin(g*G)*c,o[1]+Math.cos(g*G)*c],par=p=>p.map(n1).join(' ');
function corpo({x,y,s,pose,andar=0,fase=0}){ // articulações; o pé mais baixo fica sempre no chão
 const dp=pose.peso??0,dx=114*Math.sin(3*dp*G),apoio={k:pt([0,0],-3*dp,58),p:pt([0,0],-3*dp,114),g:-3*dp},solta=()=>{const q=11*dp,k=pt([0,0],q,58),j=Math.asin((-dx-k[0])/56)/G;return{k,p:pt(k,j,56),g:j}}; // peso: os dois pés continuam em x = 0
 const perna=f=>{const q=26*Math.sin(f)*andar,j=q-46*Math.max(0,Math.cos(f))*andar,k=pt([0,0],q,58);return{k,p:pt(k,j,56),g:j}},a=dp&&!andar?apoio:perna(fase),b=dp&&!andar?solta():perna(fase+Math.PI),quadril=[dp&&!andar?dx:0,-Math.max(a.p[1],b.p[1])-9],soma=(p,q)=>[p[0]+q[0],p[1]+q[1]];
 const ombro=pt(quadril,180-pose.tronco,96),br=([u,f],d)=>{const o=[ombro[0]+d,ombro[1]+12],c=pt(o,u+pose.tronco,50),m=pt(c,f+pose.tronco,46);return{o,c,m}},bal=16*Math.sin(fase)*andar;
 const perto=br([pose.perto[0]-bal,pose.perto[1]-bal*.6],-3),longe=br(pose.longe,5);
 return{quadril,ombro,perto,longe,pernas:[a,b].map(z=>({k:soma(quadril,z.k),p:soma(quadril,z.p),g:z.g})),fora:p=>[x+p[0]*s,y+p[1]*s]}}
function pessoa(o){const r=ROUPA[o.quem],pele=r.pele??COR.pele,sombra=r.sombra??'#b27c5b',J=corpo(o),tr=(p,l,c)=>`<path d="M${p.map(par).join('L')}" stroke="${c}" stroke-width="${l}" fill="none" stroke-linecap="round" stroke-linejoin="round"/>`,escuro=c=>`color-mix(in srgb,${c} 78%,#0a1115)`;
 const pe=(z,c)=>`<path transform="translate(${par(z.p)}) rotate(${n1(-z.g*.5)})" d="M-9 -7h16q16 3 17 16h-33z" fill="${c}"/>`,perna=(z,c,sap)=>tr([J.quadril,z.k,z.p],25,c)+pe(z,sap);
 const braco=(b,c,mao)=>tr([b.c,b.m],15,mao)+tr([b.o,b.c,pt(b.c,Math.atan2(b.m[0]-b.c[0],b.m[1]-b.c[1])/G,20)],20,c)+`<circle cx="${n1(b.m[0])}" cy="${n1(b.m[1])}" r="10" fill="${mao}"/>`;
 const cab=pt(J.ombro,180-o.pose.tronco,43),[cx,cy]=cab.map(n1),[qx,qy]=J.quadril,[ox,oy]=J.ombro;
 const cabelo=(r.volume?[[-20,-26,21],[2,-34,22],[-34,-6,18],[-30,12,13],[19,-26,15]].map(([a,b,c])=>`<circle cx="${a}" cy="${b}" r="${c}" fill="${r.cabelo}"/>`).join(''):'')+(r.longo?`<path d="M-33 -6q-10 40 0 62h26v-50z" fill="${r.cabelo}"/>`:'')+(r.coque?`<circle cx="-31" cy="-19" r="15" fill="${r.cabelo}"/>`:'');
 const cabeca=`<g transform="translate(${cx} ${cy}) rotate(${n1(o.pose.cabeca+o.pose.tronco)} 0 26)">${cabelo}<circle r="31" fill="${pele}"/><path d="M-31 6C-38 -26 -14 -42 6 -38C24 -36 34 -20 30 -8C16 -8 4 -14 -2 -20C-4 -6 -12 4 -20 8Q-27 12 -31 6z" fill="${r.cabelo}"/><circle cx="-9" cy="6" r="6" fill="${pele}"/></g>`;
 return`<g transform="translate(${n1(o.x)} ${n1(o.y)}) scale(${o.s})">${braco(J.longe,escuro(r.blusa),sombra)}${o.nasMaos?`<g transform="translate(${par(J.longe.m)})">${o.nasMaos}</g>`:''}${perna(J.pernas[1],escuro(r.calca),'#93a8a2')}${perna(J.pernas[0],r.calca,'#c3d6cf')}`
  +tr([[ox,oy+2],[mistura(cx,ox,.4),cy+24]],17,sombra)+`<path d="M${n1(ox-25)} ${n1(oy+17)}Q${n1(ox-24)} ${n1(oy)} ${n1(ox-4)} ${n1(oy)}H${n1(ox+6)}Q${n1(ox+25)} ${n1(oy+1)} ${n1(ox+26)} ${n1(oy+20)}L${n1(qx+22)} ${n1(qy+6)}Q${n1(qx)} ${n1(qy+15)} ${n1(qx-22)} ${n1(qy+6)}z" fill="${r.blusa}"/>`+cabeca+braco(J.perto,`color-mix(in srgb,${r.blusa} 91%,#0a1115)`,pele)+'</g>'}

// Moeda vista de lado. tipo: guardada (verde), rendimento (verde claro), imaginada (contorno tracejado)
// ou so_comparacao (contorno cheio e corpo translúcido)
const LM=62,HM=17;
const moeda=(x,y,{tipo='guardada',s=1,gira=0,op=1,extra=false}={})=>op<=.01?'':`<g transform="translate(${n1(x)} ${n1(y)}) rotate(${n1(gira)}) scale(${+s.toFixed(3)})" opacity="${+op.toFixed(2)}">`+(tipo==='imaginada'?`<rect x="${-LM/2+1}" y="${-HM/2+1}" width="${LM-2}" height="${HM-4}" rx="5" fill="${extra?'#a9e2c033':'#0a111599'}" stroke="${extra?COR.claro:COR.texto}" stroke-width="2.6" stroke-dasharray="7 4.5"/>`
 :tipo==='so_comparacao'?`<rect x="${-LM/2}" y="${-HM/2}" width="${LM}" height="${HM-2}" rx="6" fill="${extra?'#a9e2c066':'#3fae8340'}" stroke="${extra?COR.claro:'#7fae9e'}" stroke-width="2"/>`
 :`<rect x="${-LM/2}" y="${-HM/2}" width="${LM}" height="${HM-1.5}" rx="6" fill="${tipo==='rendimento'?COR.claro:COR.verde}"/><path d="M-20 ${HM/2-5.5}h40" stroke="${tipo==='rendimento'?'#6fc79c':'#2c8765'}" stroke-width="3" stroke-dasharray="4 6" stroke-linecap="round"/>`)+'</g>';
const naPilha=(x,y,i,s)=>[x,y-(i+.5)*HM*s]; // centro da moeda i de uma pilha apoiada em (x, y)
const voo=(a,b,k,alto)=>[mistura(a[0],b[0],k),mistura(a[1],b[1],k)-alto*4*k*(1-k)];

// Banco genérico. (x, y) = meio da base; faixa = palavra na fachada; o vão do meio fica livre para as moedas; alto = quanto as colunas crescem.
function banco({x,y,s,faixa,alto=0}){const col=[-168,-112,112,168].map(c=>`<rect x="${c-17}" y="${-216-alto}" width="34" height="${180+alto}" fill="#9cc3b5"/><rect x="${c-23}" y="${-224-alto}" width="46" height="13" rx="3" fill="#bcd9ce"/><rect x="${c-23}" y="-45" width="46" height="13" rx="3" fill="#bcd9ce"/>`).join('');
 return`<g transform="translate(${n1(x)} ${n1(y)}) scale(${s})"><rect x="-196" y="${-226-alto}" width="392" height="${200+alto}" fill="#2d5f54"/><rect x="-80" y="${-212-alto}" width="160" height="${182+alto}" rx="8" fill="#0d191c"/>${col}<rect x="-214" y="-32" width="428" height="17" rx="4" fill="#7fae9e"/><rect x="-234" y="-16" width="468" height="17" rx="4" fill="#6a998a"/><g transform="translate(0 ${-alto})"><rect x="-210" y="-282" width="420" height="60" rx="5" fill="#7fae9e"/><path d="M-226 -280L0 -366L226 -280z" fill="#9cc3b5" stroke="#9cc3b5" stroke-width="8" stroke-linejoin="round"/><circle cy="-311" r="17" fill="#2d5f54"/><text y="-238" text-anchor="middle" font-family="Montserrat" font-weight="800" font-size="42" fill="#0a1115">${faixa}</text></g></g>`}
// Cadeado: abre de 0 a 1. (x, y) = meio do corpo
const cadeado=({x,y,s=1,abre=0,op=1})=>op<=.01?'':`<g transform="translate(${n1(x)} ${n1(y)}) scale(${+s.toFixed(3)})" opacity="${+op.toFixed(2)}"><g transform="translate(0 ${n1(-13*abre)}) rotate(${n1(-24*abre)} 19 -20)" fill="none"><path d="M-19 -14V-34a19 19 0 0 1 38 0V-14" stroke="#0a1115" stroke-width="18"/><path d="M-19 -16V-34a19 19 0 0 1 38 0V-16" stroke="#dcebe4" stroke-width="10"/></g><rect x="-34" y="-20" width="68" height="54" rx="10" fill="${COR.texto}" stroke="#0a1115" stroke-width="4"/><circle cy="3" r="7.5" fill="#17302c"/><path d="M0 4v13" stroke="#17302c" stroke-width="7" stroke-linecap="round"/></g>`;
// Papel com riscos no lugar das linhas. (x, y) = canto de baixo à esquerda; ler = linha em destaque (0 a 5)
const LINHA_PAPEL=i=>-188+i*30;
const papel=({x,y,s=1,ler=-1,op=1,gira=0})=>op<=.01?'':`<g transform="translate(${n1(x)} ${n1(y)}) rotate(${n1(gira)}) scale(${+s.toFixed(3)})" opacity="${+op.toFixed(2)}"><rect y="-236" width="180" height="236" rx="9" fill="#f4f7f5"/><rect x="20" y="-219" width="78" height="11" rx="5" fill="#25705a"/>${ler>=0?`<rect x="12" y="${n1(LINHA_PAPEL(ler)-13)}" width="156" height="26" rx="6" fill="#8fdcb4"/>`:''}${[140,124,136,112,132,100].map((l,i)=>`<path d="M20 ${LINHA_PAPEL(i)}h${l}" stroke="#6f8a82" stroke-width="7" stroke-linecap="round"/>`).join('')}</g>`;
// Calendário sem números. (x, y) = meio da base; folha = quantas folhas já viraram (com fração); ultima = folha que tem o dia marcado
const calendario=({x,y,s=1,folha=0,ultima=-1,op=1})=>{if(op<=.01)return'';const f=Math.floor(folha),k=folha-f,pag=n=>`<rect x="-80" y="-128" width="160" height="128" rx="8" fill="#e4f1ea"/>`+Array.from({length:15},(_,i)=>{const cx=-56+i%5*28,cy=-102+Math.floor(i/5)*38,ok=n===ultima&&i===12;return ok?`<circle cx="${cx}" cy="${cy}" r="16" fill="${COR.verde}"/><circle cx="${cx}" cy="${cy}" r="6" fill="#e4f1ea"/>`:`<rect x="${cx-8}" y="${cy-8}" width="16" height="16" rx="4" fill="#a3bdb2"/>`}).join('');
 return`<g transform="translate(${n1(x)} ${n1(y)}) scale(${+s.toFixed(3)})" opacity="${+op.toFixed(2)}"><rect x="-80" y="-124" width="160" height="130" rx="8" fill="#7fae9e"/>${pag(k?f+1:f)}${k?`<g transform="translate(0 ${n1(-128*k)}) scale(1 ${+(1-k).toFixed(3)})"><rect x="-80" y="-128" width="160" height="128" rx="8" fill="#c3d6cf"/>${pag(f)}</g>`:''}<rect x="-86" y="-166" width="172" height="42" rx="9" fill="#5f9a87"/><path d="M-44 -178v26M44 -178v26" stroke="#e4f1ea" stroke-width="9" stroke-linecap="round"/></g>`};
// Cofre em contorno tracejado. (x, y) = meio da base; abre de 0 a 1
const cofre=({x,y,s=1,abre=0,dentro=''})=>{const w=134*(1-.72*abre),q=12*abre,l=`stroke="${COR.texto}" stroke-width="4" stroke-dasharray="11 7" stroke-linejoin="round"`;return`<g transform="translate(${n1(x)} ${n1(y)}) scale(${+s.toFixed(3)})"><path d="M-56 -8v10M56 -8v10" stroke="${COR.texto}" stroke-width="12"/><rect x="-82" y="-164" width="164" height="158" rx="12" fill="#17302c" ${l}/>${dentro}<path d="M-67 -149L${n1(-67+w)} ${n1(-149-q)}V${n1(-21+q)}L-67 -21z" fill="#3b7a6b" stroke="${COR.texto}" stroke-width="4" stroke-linejoin="round"/><g transform="translate(${n1(-67+w*.6)} -85) scale(${+(1-.72*abre).toFixed(3)} 1)"><circle r="24" fill="none" stroke="${COR.texto}" stroke-width="5"/><path d="M-24 0h48M0 -24v48" stroke="${COR.texto}" stroke-width="5"/></g></g>`};
// Prédio público genérico: cúpula, janelas e tom azulado. Mesmas medidas do banco
function governo({x,y,s,faixa='',alto=0,letra=42}){const jan=[-172,-116,116,172].map(c=>`<path d="M${c-18} -62V${-170-alto}a18 18 0 0 1 36 0V-62z" fill="#2c4a5b"/><rect x="${c-24}" y="-62" width="48" height="9" rx="3" fill="#cfe0e8"/>`).join('');
 return`<g transform="translate(${n1(x)} ${n1(y)}) scale(${s})"><rect x="-206" y="${-226-alto}" width="412" height="${200+alto}" fill="#8fb0c0"/><path d="M-80 -30V${-150-alto}a80 62 0 0 1 160 0V-30z" fill="#0d191c"/>${jan}<rect x="-216" y="-32" width="432" height="17" rx="4" fill="#7596a7"/><rect x="-234" y="-16" width="468" height="17" rx="4" fill="#64869a"/><g transform="translate(0 ${-alto})"><path d="M-86 -290a86 78 0 0 1 172 0z" fill="#b7cfda"/><path d="M-43 -290q3 -56 43 -76q40 20 43 76" fill="none" stroke="#8fb0c0" stroke-width="5"/><rect x="-9" y="-386" width="18" height="24" rx="8" fill="#cfe0e8"/><rect x="-100" y="-300" width="200" height="16" rx="4" fill="#cfe0e8"/><rect x="-222" y="-286" width="444" height="64" rx="5" fill="#a9c5d2"/><text y="-240" text-anchor="middle" font-family="Montserrat" font-weight="800" font-size="${letra}" fill="#0a1115">${faixa}</text></g></g>`}
// Documento com riscos e um selo liso. (x, y) = meio; contorno = só tracejado
const titulo=({x,y,s=1,op=1,contorno=false})=>op<=.01?'':`<g transform="translate(${n1(x)} ${n1(y)}) scale(${+s.toFixed(3)})" opacity="${+op.toFixed(2)}"><rect x="-88" y="-60" width="176" height="120" rx="10" ${contorno?`fill="#17302c" stroke="${COR.texto}" stroke-width="4" stroke-dasharray="11 7"`:'fill="#eaf2f5"'}/><rect x="-70" y="-43" width="92" height="13" rx="6" fill="${contorno?COR.texto:'#4b7488'}"/><path d="M-70 -10h108M-70 12h84M-70 34h64" stroke="${contorno?'#8fb3a7':'#8ba5b1'}" stroke-width="8" stroke-linecap="round"/><circle cx="54" cy="28" r="18" fill="${contorno?'none':'#4b7488'}" stroke="${contorno?COR.texto:'#4b7488'}" stroke-width="4"/></g>`;
// Celular com uma linha tracejada que sobe e desce (limite, 0 a 1). (x, y) = meio da base
const celular=({x,y,s=1,limite=.5,dentro=''})=>`<g transform="translate(${n1(x)} ${n1(y)}) scale(${+s.toFixed(3)})"><rect x="-68" y="-240" width="136" height="240" rx="22" fill="#c3d6cf"/><rect x="-57" y="-226" width="114" height="206" rx="12" fill="#0f1f22"/><rect x="-18" y="-236" width="36" height="5" rx="2.5" fill="#6f8a82"/>${dentro}<path d="M-57 ${n1(-70-110*limite)}h114" stroke="${COR.texto}" stroke-width="6" stroke-dasharray="13 8"/><path d="M-57 ${n1(-80-110*limite)}l15 10l-15 10zM57 ${n1(-80-110*limite)}l-15 10l15 10z" fill="${COR.texto}"/></g>`;
const lupa=({x,y,s=1,op=1})=>op<=.01?'':`<g transform="translate(${n1(x)} ${n1(y)}) scale(${s})" opacity="${+op.toFixed(2)}"><path d="M22 22L52 52" stroke="#0a1115" stroke-width="24" stroke-linecap="round"/><circle r="30" fill="#a9e2c026" stroke="#0a1115" stroke-width="17"/><path d="M24 24L52 52" stroke="#7fae9e" stroke-width="15" stroke-linecap="round"/><circle r="30" fill="none" stroke="${COR.texto}" stroke-width="9"/></g>`;
// Indicador: uma palavra e uma linha que ondula, sem escala. (x, y) = meio
const indicador=({x,y,l,h,t,nome,letra,op=1})=>{if(op<=.01)return'';const a=l/2-22,yo=h*.24,on=Array.from({length:25},(_,i)=>`${n1(-a+i*a/12)} ${n1(yo+h*.09*Math.sin(i*.55-t*2.6))}`).join('L');
 return`<g transform="translate(${n1(x)} ${n1(y)})" opacity="${+op.toFixed(2)}"><rect x="${-l/2}" y="${-h/2}" width="${l}" height="${h}" rx="20" fill="#26524a" stroke="${COR.claro}" stroke-width="4"/><text y="${n1(letra*.14)}" text-anchor="middle" font-family="Montserrat" font-weight="800" font-size="${letra}" fill="${COR.texto}">${nome}</text><path d="M${on}" fill="none" stroke="${COR.claro}" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/></g>`};
// Seta de a até b; os riscos andam no sentido dela
const seta=(a,b,t,op=1)=>{if(op<=.01)return'';const d=Math.hypot(b[0]-a[0],b[1]-a[1]),g=Math.atan2(b[1]-a[1],b[0]-a[0])/G;return`<g transform="translate(${par(a)}) rotate(${n1(g)})" opacity="${+op.toFixed(2)}"><path d="M0 0H${n1(d-16)}" stroke="${COR.claro}" stroke-width="7" stroke-dasharray="15 10" stroke-dashoffset="${n1(-(t*34)%25)}"/><path d="M${n1(d-20)} -14L${n1(d)} 0L${n1(d-20)} 14z" fill="${COR.claro}"/></g>`};
// Relógio de 24 horas: 0 em cima, 12 embaixo. hora = posição do ponteiro; pausa (0 a 1) = opacidade do setor escuro entre 0 e 1
const relogio=({x,y,r,hora,pausa=0,op=1})=>{if(op<=.01)return'';const p=(h,q)=>[Math.sin(h*15*G)*r*q,-Math.cos(h*15*G)*r*q],fatia=q=>`M0 0L${par(p(0,q))}A${n1(r*q)} ${n1(r*q)} 0 0 1 ${par(p(1,q))}z`;
 return`<g transform="translate(${n1(x)} ${n1(y)})" opacity="${+op.toFixed(2)}"><circle r="${r}" fill="#1d3f39"/><path d="M${-r} 0A${r} ${r} 0 0 0 ${r} 0z" fill="#3b7a6b"/><circle r="${r}" fill="none" stroke="${COR.texto}" stroke-width="${n1(r*.07)}"/>`
  +Array.from({length:24},(_,h)=>`<path d="M${par(p(h,.9))}L${par(p(h,h%6?.83:.76))}" stroke="${COR.texto}" stroke-width="${h%6?3:6}"/>`).join('')
  +`<path transform="translate(${n1(-r*.34)} ${n1(-r*.42)}) scale(${n1(r*.01)*1})" d="M8 -17a18 18 0 1 0 10 25a15 15 0 0 1 -10 -25z" fill="#cfe0e8"/><g transform="translate(0 ${n1(r*.45)}) scale(${n1(r*.01)*1})"><circle r="11" fill="${COR.texto}"/>${Array.from({length:8},(_,i)=>`<path transform="rotate(${i*45})" d="M0 -16v-7" stroke="${COR.texto}" stroke-width="4" stroke-linecap="round"/>`).join('')}</g>`
  +(pausa>.01?`<g opacity="${+pausa.toFixed(2)}"><path d="${fatia(1.06)}" fill="#0a1115"/><path d="${fatia(1)}" fill="#0a1115" stroke="#8fa7a0" stroke-width="3" stroke-dasharray="7 5"/></g>`:'')
  +`<path d="M0 0L${par(p(hora,.72))}" stroke="${COR.claro}" stroke-width="${n1(r*.075)}" stroke-linecap="round"/><circle r="${n1(r*.085)}" fill="${COR.claro}"/></g>`};
// Folha de calendário com sete colunas, as duas últimas em destaque. dia = coluna marcada na linha do meio (5 ou 6). (x, y) = meio da base
const semana=({x,y,s=1,dia=5,op=1})=>op<=.01?'':`<g transform="translate(${n1(x)} ${n1(y)}) scale(${s})" opacity="${+op.toFixed(2)}"><rect x="-92" y="-128" width="184" height="128" rx="8" fill="#e4f1ea"/><rect x="38" y="-124" width="50" height="120" rx="7" fill="#8fdcb4"/>${Array.from({length:21},(_,i)=>{const c=i%7,l=Math.floor(i/7),cx=-75+c*25,cy=-104+l*40,hoje=l===1?Math.max(0,1-Math.abs(c-dia)):0;return`<rect x="${cx-7}" y="${cy-7}" width="14" height="14" rx="4" fill="${c>4?'#3b7a6b':'#a3bdb2'}"/>`+(hoje>.01?`<circle cx="${cx}" cy="${cy}" r="12.5" fill="#12201d" opacity="${+hoje.toFixed(2)}"/>`:'')}).join('')}<rect x="-98" y="-166" width="196" height="42" rx="9" fill="#5f9a87"/><path d="M-50 -178v26M50 -178v26" stroke="#e4f1ea" stroke-width="9" stroke-linecap="round"/></g>`;
// Celular pequeno, para a mão. liga (0 a 1) = tela acesa. (x, y) = meio da base
const fone=({x,y,s=1,liga=1,gira=0})=>`<g transform="translate(${n1(x)} ${n1(y)}) rotate(${gira}) scale(${s})"><rect x="-17" y="-58" width="34" height="62" rx="7" fill="#c3d6cf"/><rect x="-13" y="-52" width="26" height="50" rx="4" fill="#0f1f22"/><rect x="-13" y="-52" width="26" height="50" rx="4" fill="#8fdcb4" opacity="${+(.9*liga).toFixed(2)}"/></g>`;
// Balãozinho com o contorno de uma moeda. (x, y) = meio
const pedido=({x,y,s=1,op=1})=>op<=.01?'':`<g transform="translate(${n1(x)} ${n1(y)}) scale(${+s.toFixed(3)})" opacity="${+op.toFixed(2)}"><path d="M-44 -26h88a12 12 0 0 1 12 12v26a12 12 0 0 1 -12 12h-62l-20 16v-16h-6a12 12 0 0 1 -12 -12v-26a12 12 0 0 1 12 -12z" fill="#26524a" stroke="${COR.claro}" stroke-width="3.5"/>${moeda(0,-1,{tipo:'imaginada'})}</g>`;
// Folha de papel em HTML: cabeçalho com dois campos e um trecho com marca que corre. k = entrada; risco = marca (0 a 1)
const citacao=(c,Z,k,risco)=>{const q=T(c.texto).replace(/<mark(?: style="[^"]*")?>/,`</span><mark style="background-size:${n1(risco*100)}% 92%${Z.junto?';white-space:nowrap':''}">`).replace('</mark>',`</mark><span style="opacity:${+(1-.55*risco).toFixed(2)}">`);
 return`<div class="papel" style="position:absolute;left:${Z.x}px;top:${Z.y}px;width:${Z.l}px;font-size:${Z.letra}px;opacity:${+k.toFixed(2)}"><div class="veic" style="padding:${Z.topo}"><span>${e(c.veiculo)}</span><span>${e(c.data)}</span></div><q style="font-size:1em;padding:${Z.dentro}"><span style="opacity:${+(1-.55*risco).toFixed(2)}">${q}</span></q></div>`};
// Cofrinho de porquinho, de lado. (x, y) = meio da base
const cofrinho=({x,y,s=1,op=1})=>`<g transform="translate(${n1(x)} ${n1(y)}) scale(${s})" opacity="${+op.toFixed(2)}"><path d="M-62 -40v36h26v-28M36 -34v30h26v-40" fill="#7fae9e"/><ellipse cy="-84" rx="98" ry="64" fill="#9cc3b5"/><path d="M38 -140l34 -26l4 42z" fill="#7fae9e"/><rect x="84" y="-104" width="32" height="38" rx="12" fill="#7fae9e"/><circle cx="62" cy="-98" r="6.5" fill="#17302c"/><path d="M-26 -132h48" stroke="#17302c" stroke-width="9" stroke-linecap="round"/><path d="M-96 -92q-22 -4 -18 -24" fill="none" stroke="#7fae9e" stroke-width="8" stroke-linecap="round"/></g>`;
// Moedas na mão de trás, com o outro braço livre. k = 1 estende as moedas
const segura=(p,k=0)=>({...p,longe:[mistura(11,68,k),mistura(66,98,k)]});
const VAO=30; // altura do piso do vão, em unidades do banco

function balao(x,y,l,h,k,rabo){if(k<=.01)return'';const bol=rabo.map(([a,b,r],i)=>{const q=Math.min(1,Math.max(0,k*2.2-i*.3));return`<circle cx="${n1(a)}" cy="${n1(b)}" r="${n1(r*q)}" fill="#26524a"/>`}).join(''),z=.8+.2*k;
 return bol+`<g opacity="${+k.toFixed(2)}" transform="translate(${n1(x+l/2)} ${n1(y+h/2)}) scale(${z.toFixed(3)})"><rect x="${-l/2}" y="${-h/2}" width="${l}" height="${h}" rx="${Math.min(60,h/3)}" fill="#26524a"/></g>`}

// Palavras-chave: uma de cada vez, no mesmo lugar; a anterior some antes de a próxima entrar. lista de [instante, texto, cor]; a cor é opcional e vale para a palavra marcada
const chave=(t,l)=>l.map(([a,x,cor],i)=>{const k=(a<0?1:passa01(t,a,.35))*(l[i+1]?1-passa01(t,l[i+1][0]-.33,.25):1);return k<=.01?'':`<p style="opacity:${+k.toFixed(2)};transform:translateY(${n1((1-k)*12)}px)">${cor?T(x).replace(/<mark(?: style="([^"]*)")?>/g,(_,z)=>`<mark style="${z?z+';':''}color:${cor}">`):T(x)}</p>`}).join('');

// Cenário pessoa_banco: dois atos; o fim de um e o começo do outro são a mesma imagem.
//  guarda:   chega, põe as moedas no banco e acompanha as novas.             momentos: poe, rende, gosta, simples
//  confere:  o contorno das moedas vai até a mão e some; a pilha não se move;
//            depois, duas pilhas dentro do balão.                             momentos: pede, volta, pensa, compara, decide
// p = pessoa (de onde sai, onde para, quando começa a andar, tamanho do passo); mao e pilha = tamanho da moeda na mão e no banco; arco = altura do voo
const MEDIDA={deitado:{L:1700,H:810,chao:732,nome:46,p:{de:-15,x:385,s:1.5,sai:0,passo:200,andar:1},b:{x:1345,y:732,s:1.42},mao:.82,pilha:1.306,arco:120,balao:{x:592,y:190,l:392,h:282,rabo:[[492,282,8],[545,262,12]],s:1.12}},
 em_pe:{L:700,H:920,chao:862,nome:40,p:{de:58,x:118,s:1.32,sai:.3,passo:112,andar:.55},b:{x:490,y:862,s:.9,alto:190},mao:.95,pilha:1.254,arco:55,balao:{x:-80,y:190,l:370,h:208,rabo:[[176,452,7],[160,424,11]],s:1}}};
// Andar até o lugar, com um passo que começa e termina devagar
function chegar(o,p,s,t,ate){const q=Math.min(1,Math.max(0,(t-p.sai)/(ate-.1-p.sai)));o.x=mistura(p.de,p.x,q-.045*Math.sin(2*Math.PI*q));
 o.fase=(o.x-p.de)/s/p.passo*2*Math.PI;o.andar=p.andar*Math.min(passa01(t,p.sai-.1,.3),1-passa01(t,ate-.4,.35))}
const linhaChao=M=>`<path d="M4 ${M.chao+3}H${M.L-4}" stroke="#3a6a5e" stroke-width="6" stroke-linecap="round"/>`; // linha do chão
const nomeEm=(M,x,nome)=>`<text x="${n1(x)}" y="${M.chao+M.nome+6}" text-anchor="middle" font-family="Montserrat" font-weight="800" font-size="${M.nome}" fill="${COR.claro}">${e(nome)}</text>`;
const CENARIOS={pessoa_banco(c,formato){const M=MEDIDA[formato],m=c.momentos,B=4,R=2,Q=B+R,I=c.itens,s=M.p.s,sm=M.mao,sb=M.pilha,tipo=i=>i<B?'guardada':'rendimento';
 const vao=i=>naPilha(M.b.x,M.b.y-VAO*M.b.s,i,sb),naMao=i=>naPilha(4,-8,i,sm),mao=(o,i)=>{const J=corpo(o),h=naMao(i);return J.fora([J.longe.m[0]+h[0],J.longe.m[1]+h[1]])};
 return t=>{const o={quem:c.titulo,x:M.p.x,y:M.chao,s};let ms='',cena='',pal;
  if(c.ato==='guarda'){chegar(o,M.p,s,t,m.poe);
   // muda o peso do corpo e segue com a cabeça cada moeda nova
   const n1a=m.rende+.25,n2a=n1a+1.05;
   o.pose=poseEm(t,[[0,'leva'],[m.poe-.15,'entrega',.4],[m.poe+.95,'parada',.5],[m.poe+1.75,'apoiada',.8],[n1a-.35,'olha_cima',.4],[n1a+.15,'olha_baixo',.6],[n2a-.2,'olha_cima',.35],[m.gosta-.2,'contente',.65],[m.simples+.1,'assente',.3],[m.simples+.42,'contente',.35]]);let ficam=0;
   for(let i=0;i<B;i++){const k=passa01(t,m.poe+.2+(B-1-i)*.13,.6);if(k<=0)ficam++;else ms+=moeda(...voo(mao(o,i),vao(B-1-i),k,M.arco),{s:mistura(sm*s,sb,k),gira:k<1?-14*Math.sin(Math.PI*k):0})}
   // moedas novas, uma de cada vez
   for(let i=0;i<R;i++){const k=passa01(t,i?n2a:n1a,.75),d=vao(B+i);ms+=moeda(d[0],d[1]-(1-k)*34*M.b.s,{s:sb,tipo:'rendimento',op:Math.min(1,k*1.6)})}
   o.nasMaos=Array.from({length:ficam},(_,i)=>moeda(...naMao(i),{s:sm})).join('');pal=[[m.rende,I[2]],[m.simples,I[1]]];
  }else{const cheia=m.volta+(Q-1)*.07+.55,vai=Math.max(m.pensa-.35,Math.min(cheia+1,m.compara-.78)),some=1-passa01(t,vai,.3); // o contorno fica completo na mão por cerca de 1 s e some antes do balão
   o.pose=poseEm(t,[[0,'contente'],[m.pede,'pede',.45],[m.volta+.5,'aliviada',.5],[vai+.2,'pensando',.5],[m.compara+1.5,'compara',.6],[m.compara+2.4,'pensando',.6],[m.decide,'decidida',.6]]);
   // a pilha fica parada do começo ao fim
   for(let i=0;i<Q;i++)ms+=moeda(...vao(i),{s:sb,tipo:tipo(i)});
   // o contorno sai da pilha, chega à mão e some antes do balão
   let tem=0;
   for(let i=0;i<Q;i++){const j=Q-1-i,k=passa01(t,m.volta+j*.07,.55);if(k>=1)tem++;else ms+=moeda(...voo(vao(i),mao(o,j),k,M.arco),{s:mistura(sb,sm*s,k),tipo:'imaginada',gira:14*Math.sin(Math.PI*k),op:Math.min(1,k*8)*some})}
   o.nasMaos=Array.from({length:tem},(_,i)=>moeda(...naMao(i),{s:sm,tipo:'imaginada',op:some})).join('');
   // duas pilhas no balão, a segunda com uma moeda a mais
   const N=M.balao,kb=passa01(t,m.compara-.45,.45),pe=N.y+N.h-34,xa=N.x+N.l*.29,xb=N.x+N.l*.71;cena+=balao(N.x,N.y,N.l,N.h,kb,N.rabo);
   for(let i=0;i<Q;i++)cena+=moeda(...naPilha(xa,pe,i,N.s),{s:N.s,tipo:tipo(i),op:passa01(t,m.compara-.1+i*.05,.25)});
   for(let i=0;i<Q+1;i++)cena+=moeda(...naPilha(xb,pe,i,N.s),{s:N.s,tipo:'so_comparacao',extra:i>=B,op:passa01(t,m.compara+.55+i*.09,.3)});
   cena+=kb>.01?`<path d="M${n1(N.x+38)} ${n1(pe+5)}h${N.l-76}" stroke="#7fae9e" stroke-width="5" stroke-linecap="round" opacity="${+kb.toFixed(2)}"/>`:'';
   pal=[[-1,I[1]],[m.volta,I[3]],[m.compara,I[4]]]}
  return{svg:linhaChao(M)+nomeEm(M,o.x,c.titulo)+banco({...M.b,faixa:e(I[0])})+cena+pessoa(o)+ms,palavras:chave(t,pal)}}},
// Cenário cdb_prazo: dois atos seguidos. As moedas cheias ficam na mão; no banco, só contorno.
//  acha:    contorno vai ao banco e cresce; a pessoa para e lê o papel.          momentos: empresta, rende, quase, le
//  regras:  a grade e o cadeado fecham; as folhas viram e o cadeado abre na última;
//           depois, um cofre em contorno dentro do balão.                      momentos: tranca, prazo, plano, reserva, procura, libera
cdb_prazo(c,formato){const M=MEDIDA[formato],Z=M.cdb,m=c.momentos,B=4,R=4,Q=B+R,I=c.itens,s=M.p.s,sm=M.mao,sb=M.pilha,D=Z.b,faixa=e(I[0].split(' = ')[0]);
 const vao=i=>naPilha(D.x,D.y-VAO*D.s,i,sb),naMao=i=>naPilha(4,-8,i,sm),mao=(o,i)=>{const J=corpo(o),h=naMao(i);return J.fora([J.longe.m[0]+h[0],J.longe.m[1]+h[1]])};
 const noPapel=o=>{const h=corpo(o),q=h.fora(h.perto.m);return[q[0]-Z.pega,q[1]+Z.cai]};
 return t=>{const o={quem:c.titulo,x:M.p.x,y:M.chao,s};let atras='',frente='',ms='',pal,apaga=0,tranca=0,abre=0;
  if(c.ato==='acha'){chegar(o,M.p,s,t,Z.chega);const est=passa01(t,m.quase,.6)-passa01(t,m.le-.5,.45),poe=m.le-.35;
   o.pose=segura(poseEm(t,[[0,'parada'],[Z.chega+.1,'olha_cima',.5],[m.empresta+.9,'apoiada',.5],[m.rende+.2,'olha_cima',.5],[m.rende+1.25,'olha_baixo',.4],[m.quase-.05,'entrega',.6],[poe,Z.le,.5]]),est);
   for(let i=0;i<B;i++){const k=passa01(t,m.empresta+(B-1-i)*.12,.75);if(k>0)ms+=moeda(...voo(mao(o,i),vao(B-1-i),k,M.arco),{s:mistura(sm*s,sb,k),tipo:'imaginada',gira:k<1?-14*Math.sin(Math.PI*k):0,op:Math.min(1,k*8)})}
   for(let i=0;i<R;i++){const k=passa01(t,m.rende+.1+i*.3,.5),d=vao(B+i);ms+=moeda(d[0],d[1]-(1-k)*30*D.s,{s:sb,tipo:'imaginada',extra:true,op:Math.min(1,k*1.6)})}
   // o papel sai do banco e para na mão; o destaque desce linha por linha
   const kp=passa01(t,m.le-.75,.75);if(kp>0){const f=noPapel({...o,pose:segura(POSE[Z.le])}),[px,py]=voo([D.x-60,D.y-120*D.s],f,kp,40),lendo=Math.min(5,Math.max(0,(t-m.le-.1)/(c.dur-.3-m.le-.1)*5.6));
    frente+=papel({x:px,y:py,s:Z.papel*mistura(.35,1,kp),op:Math.min(1,kp*4),ler:kp<1?-1:Math.floor(lendo)+passa01(lendo%1,.7,.3)*(lendo<5?1:0)})}
   pal=[[m.empresta,I[0]],[m.rende,I[1]]];
  }else{const fim=m.tranca+.7;tranca=passa01(t,m.tranca+.1,.6);
   o.pose=segura(poseEm(t,[[0,Z.le],[fim+.3,'olha_segurando',.45],[m.prazo+.9,'pensa_segurando',.6],[m.plano+.3,'olha_segurando',.6],[m.plano+1.7,'pensa_segurando',.5],[m.reserva-.1,'descansa_segurando',.6],[m.procura-.2,'olha_segurando',.6],[m.libera+.2,'pensa_segurando',.5]]));
   // as folhas viram até a marcada; depois tudo se apaga, com a grade e o cadeado ainda abertos
   const n=5,vira=[0,1,2,3,4].reduce((a,i)=>a+passa01(t,i<2?m.prazo+i*.65:m.plano+.25+(i-2)*.5,.42),0),cal=passa01(t,m.prazo-.5,.4);abre=passa01(t,m.plano+1.85,.4);apaga=passa01(t,m.reserva-.4,.45);
   for(let i=0;i<Q;i++)ms+=moeda(...vao(i),{s:sb,tipo:'imaginada',extra:i>=B});
   atras+=calendario({...Z.cal,folha:vira,ultima:n,op:cal});
   const kp=passa01(t,fim+.02,.35),f=noPapel(o);frente+=papel({x:f[0],y:f[1],s:Z.papel,ler:5,op:1-kp});
   // o cofre abre a cada folha
   const N=Z.balao,kb=passa01(t,m.procura-.35,.45),pe=N.y+N.h-26,dias=[m.libera-.55,m.libera+.45],ab=dias.reduce((a,d,i)=>a+passa01(t,d,.35)-(i?0:passa01(t,d+.62,.3)),0),fo=dias.reduce((a,d)=>a+passa01(t,d-.12,.3),0);
   if(kb>.01)frente+=balao(N.x,N.y,N.l,N.h,kb,N.rabo)+`<g opacity="${+passa01(t,m.procura-.1,.35).toFixed(2)}">`+cofre({x:N.x+N.l*.32,y:pe,s:N.s,abre:ab,dentro:Array.from({length:B},(_,i)=>moeda(...naPilha(24,-16,i,1.2),{s:1.2,tipo:'imaginada'})).join('')})+calendario({x:N.x+N.l*.8,y:pe-8*N.s,s:N.s*.6,folha:fo})+'</g>';
   pal=[[-1,I[1]],[Math.max(.35,m.tranca),I[2],'#f2d488'],[m.procura,I[3]]]}
  const alto=212+D.alto,grade=tranca?`<g transform="translate(${D.x} ${D.y}) scale(${D.s})"><clipPath id="vao"><rect x="-80" y="${-alto}" width="160" height="${alto-30}" rx="8"/></clipPath><g clip-path="url(#vao)"><g transform="translate(0 ${n1(-(1-tranca+abre*.8)*(alto-30))})">${[-60,-36,36,60].map(q=>`<path d="M${q} ${-alto}V-30" stroke="#8fb3a7" stroke-width="7"/>`).join('')}<path d="M-80 -42H80M-80 ${20-alto}H80" stroke="#8fb3a7" stroke-width="8"/></g></g></g>`:'';
  const kc=tranca,[lx,ly]=[D.x+88*D.s,D.y-118*D.s],[pxl,pyl]=[lx,ly-70],cad=tranca?cadeado({x:mistura(pxl,lx,kc),y:mistura(pyl,ly,kc),s:Z.cad,abre:Math.max(abre,1-passa01(t,m.tranca+.6,.2)),op:Math.min(1,kc*3)}):'';
  const predio=banco({...D,faixa}),guardado=c.ato==='acha'?'':`<g opacity="${+(1-.62*apaga).toFixed(2)}">${predio+ms+grade+cad+atras}</g>`;
  return{svg:linhaChao(M)+nomeEm(M,o.x,c.titulo)+(guardado||predio)+(guardado?'':ms)+frente+pessoa({...o,nasMaos:Array.from({length:B},(_,i)=>moeda(...naMao(i),{s:sm})).join('')}),palavras:chave(t,pal)}}},
// Cenário titulo_governo: dois atos seguidos. As moedas cheias ficam na mão.
//  conhece:  o documento sai do prédio; o contorno das moedas vai até lá.       momentos: tesouro, titulo, tipo
//  pergunta: o prédio sai e entram três quadros (banco, celular, moedas).       momentos: confere, banco, pix, imposto
titulo_governo(c,formato){const M=MEDIDA[formato],Z=M.governo,m=c.momentos,B=4,I=c.itens,s=M.p.s,sm=M.mao,sb=M.pilha,D=Z.b,faixa=e(I[0].split(' = ')[0]);
 const vao=i=>naPilha(D.x,D.y-VAO*D.s,i,sb),naMao=i=>naPilha(4,-8,i,sm),mao=(o,i)=>{const J=corpo(o),h=naMao(i);return J.fora([J.longe.m[0]+h[0],J.longe.m[1]+h[1]])};
 return t=>{const o={quem:c.titulo,x:M.p.x,y:M.chao,s};let predio='',frente='',ms='',pal;
  if(c.ato==='conhece'){chegar(o,M.p,s,t,Z.chega);
   o.pose=segura(poseEm(t,[[0,'parada'],[Z.chega+.15,'olha_cima',.5],[m.titulo+.2,'olha_segurando',.55],[m.titulo+1.3,'descansa_segurando',.5],[m.tipo-.15,'pensa_segurando',.45],[m.tipo+1.05,'olha_segurando',.5]]));
   const k=passa01(t,m.titulo,.8),[x,y]=Z.portras?voo([D.x,D.y-250*D.s],Z.titulo,k,0):voo([D.x,D.y-110*D.s],Z.titulo,k,-90),papelzinho=titulo({x,y,s:Z.st*mistura(.4,1,k),op:Math.min(1,k*4)}); // o documento não passa na frente das palavras do prédio
   predio=Z.portras?papelzinho+governo({...D,faixa}):governo({...D,faixa})+papelzinho;
   for(let i=0;i<B;i++){const q=passa01(t,m.tipo+(B-1-i)*.1,.75);if(q>0)ms+=moeda(...voo(mao(o,i),vao(B-1-i),q,M.arco*.55),{s:mistura(sm*s,sb,q),tipo:'imaginada',gira:q<1?-14*Math.sin(Math.PI*q):0,op:Math.min(1,q*8)})}
   pal=[[m.tesouro,I[0]]];
  }else{const sai=1-passa01(t,.45,.55);
   o.pose=segura(poseEm(t,[[0,'olha_segurando'],[.5,'pensa_segurando',.5],[m.confere,'olha_segurando',.5],[m.banco+.9,'descansa_segurando',.5],[m.pix-.1,'olha_segurando',.5],[m.pix+1,'pensa_segurando',.5],[m.imposto-.1,'olha_segurando',.5],[m.imposto+1,'pensa_segurando',.5]]));
   if(sai>.01){predio=`<g opacity="${+sai.toFixed(2)}">${governo({...D,faixa})}`;for(let i=0;i<B;i++)predio+=moeda(...vao(i),{s:sb,tipo:'imaginada'});predio+=titulo({x:Z.titulo[0],y:Z.titulo[1],s:Z.st})+'</g>'}
   // os três quadros entram apagados e parados; cada um acende e se mexe no seu momento; no fim, ficam iguais
   const em=[m.banco,m.pix,m.imposto],fim=passa01(t,m.imposto+1.35,.4),onda=(a,v,i)=>Math.sin((Math.max(t,em[i]??t)-a)*v);
   Z.quadros.forEach(([x,y,l,h],i)=>{const ent=passa01(t,m.confere-.45+i*.14,.4);if(ent<=.01)return;const k=passa01(t,em[i],.45),vez=k*(i<2?1-passa01(t,em[i+1]-.1,.35):1-fim),pe=y+h-Z.folga,cx=x+l/2;
    let q=`<rect x="${x}" y="${y}" width="${l}" height="${h}" rx="26" fill="#132a2a" stroke="${vez>.5?COR.verde:'#2f5a50'}" stroke-width="${n1(4+2*vez)}"/>`,d='';
    if(i===0)d=banco({x:cx,y:pe,s:Z.sq[0],faixa:''})+titulo({x:cx,y:pe-112*Z.sq[0],s:Z.sq[0]*.85,contorno:true,op:(.72+.28*onda(em[0],4,0))});
     if(i===1){const lim=.5+.38*onda(em[1]+.2,2.6,1);d=celular({x:cx,y:pe,s:Z.sq[1],limite:lim,dentro:Array.from({length:3},(_,j)=>moeda(...naPilha(0,-28,j,1.3),{s:1.3,tipo:'imaginada'})).join('')})}
     if(i===2){const z=Z.sq[2],w=.26+.1*onda(em[2]+.7,2.6,2),yt=pe-B*HM*z-13*z,L=LM*z,x0=cx-L/2,corte=L*(1-w);
      for(let j=0;j<B;j++)d+=moeda(...naPilha(cx,pe,j,z),{s:z,tipo:'imaginada'});
      const pedaco=(a,b,cor,f)=>`<rect x="${n1(a)}" y="${n1(yt-11*z)}" width="${n1(b)}" height="${n1(21*z)}" rx="${n1(4*z)}" fill="${f}" stroke="${cor}" stroke-width="${n1(2.4*z)}" stroke-dasharray="${n1(6*z)} ${n1(3.6*z)}"/>`; // moeda mais alta, de onde sai a fatia
      d+=pedaco(x0,corte-2,COR.claro,'#a9e2c040')+pedaco(x0+corte+14*z,L*w,'#f2d488','#f2d48855')}
     q+=`<g opacity="${+mistura(.32,1,k).toFixed(2)}">${d}</g>`;
    frente+=`<g opacity="${+ent.toFixed(2)}">${q}</g>`});
   const p=passa01(t,m.pix-.25,.5),q=passa01(t,m.imposto-.25,.5),canto=i=>{const[x,y,l,h]=Z.quadros[i];return[x+l-Z.lupa[0],y+Z.lupa[1]]},a=canto(0),b=canto(1),d=canto(2),lx=mistura(mistura(a[0],b[0],p),d[0],q),ly=mistura(mistura(a[1],b[1],p),d[1],q);
   frente+=lupa({x:lx+7*onda(0,3),y:ly+7*Math.cos(t*3),s:Z.lupa[2],op:passa01(t,m.banco-.1,.3)});
   pal=[[-1,I[0]],[m.banco,I[1]],[m.pix,I[2]],[m.imposto,I[3]]]}
  return{svg:linhaChao(M)+nomeEm(M,o.x,c.titulo)+predio+frente+pessoa({...o,nasMaos:Array.from({length:B},(_,i)=>moeda(...naMao(i),{s:sm})).join('')})+ms,palavras:chave(t,pal)}}},
// Cenário emprestimo: as moedas vão ao prédio, o calendário vira e elas voltam com uma pequena a mais. O ato troca o prédio e o indicador.
//  banco: 4 moedas, indicador entre dois bancos; governo: 1 moeda, indicador ligado ao prédio.    momentos: empresta, indice
// A moeda a mais tem a mesma proporção nos dois atos. O título fica fixo no alto.
emprestimo(c,formato){const M=MEDIDA[formato],gov=c.ato==='governo',Z=M.emprestimo[c.ato],m=c.momentos,I=c.itens,s=M.p.s,B=gov?1:4,gz=Z.moeda??1,mini=gov?.36:.72,sm=M.mao*gz,nome=e(I[1].split(' = ')[0]);
 const P={...M.p,x:Z.pessoa??M.p.x,sai:0},topo=(q,s)=>[q[0],q[1]-(B-.5)*HM*s-HM*s*mini/2]; // a moeda a mais fica em cima da pilha
 const caiu=m.empresta+.2+(B-1)*.12+.65,cedo=[0,1,2,3].map(i=>caiu+.35+i*(m.indice-.2-caiu-.35)/(gov?4:3)).slice(0,gov?4:3),tarde=[.35,.85,1.35].map(d=>m.indice+d),dev=m.indice+1.95;
 return t=>{const o={quem:'neutra',x:P.x,y:M.chao,s},kd=passa01(t,m.indice-.75,.7),D={x:mistura(Z.b0.x,Z.b.x,kd),y:Z.b.y,s:mistura(Z.b0.s,Z.b.s,kd),alto:Z.b.alto??0},sb=M.pilha*D.s/M.b.s*gz;chegar(o,P,s,t,m.empresta+.1);
  o.pose=poseEm(t,[[0,'leva'],[m.empresta-.05,Z.entrega??'entrega',.35],[caiu,'parada',.45],[caiu+.7,'apoiada',.6],...(gov?[[caiu+1.7,'olha_baixo',.6],[caiu+2.7,'parada',.6]]:[]),[m.indice-.4,'olha_cima',.5],[m.indice+.8,'olha_baixo',.5],[dev-.3,'leva',.45],[dev+.75,'aliviada',.45]]);
  const J=corpo(o),base=J.fora([J.longe.m[0]+4,J.longe.m[1]-8]),mao=i=>naPilha(...base,i,sm*s),vao=i=>naPilha(D.x,D.y-VAO*D.s,i,sb);let ms='',tem=0;
  for(let i=0;i<B;i++){const k=passa01(t,m.empresta+.2+(B-1-i)*.12,.65),v=passa01(t,dev+i*.09,.65),a=mao(i),b=vao(B-1-i); // vai de cima para baixo; volta na mesma ordem em que empilhou
   if(k<=0)tem++;else if(v<=0)ms+=moeda(...voo(a,b,k,Z.arco),{s:mistura(sm*s,sb,k),gira:k<1?-14*Math.sin(Math.PI*k):0});
   else ms+=moeda(...voo(vao(i),a,v,Z.arco),{s:mistura(sb,sm*s,v),gira:v<1?14*Math.sin(Math.PI*v):0})}
  const cresce=tarde.reduce((a,d)=>a+passa01(t,d,.4)/3,0),v=passa01(t,dev+B*.09,.65),q0=topo(vao(0),sb),q1=topo(mao(0),sm*s);
  if(cresce>.01){const[x,y]=voo(q0,q1,v,Z.arco);ms+=moeda(x,y,{s:mistura(sb,sm*s,v)*mini*(.35+.65*cresce),tipo:'rendimento',op:Math.min(1,cresce*3),gira:v<1?14*Math.sin(Math.PI*v):0})}
  const folha=[...cedo,...tarde].reduce((a,d)=>a+passa01(t,d,.38),0),ki=passa01(t,m.indice-.15,.45),X=Z.ind;
  let liga='';if(ki>.01){if(gov)liga=`<path d="M${X.liga.map(par).join('L')}" stroke="${COR.claro}" stroke-width="7" stroke-linecap="round" opacity="${+ki.toFixed(2)}"/>`;else liga=`<g opacity="${+ki.toFixed(2)}">${banco({...Z.outro,faixa:''})}</g>`+X.setas.map(([a,b])=>seta(a,b,t,ki)).join('')}
  o.nasMaos=Array.from({length:tem},(_,i)=>moeda(...naPilha(4,-8,i,sm),{s:sm})).join('');
  const titulo=`<text x="${M.L/2}" y="${M.titulo[0]}" text-anchor="middle" font-family="Montserrat" font-weight="800" font-size="${M.titulo[1]}" fill="${COR.claro}">${e(c.titulo)}</text>`;
  return{svg:titulo+linhaChao(M)+(gov?governo:banco)({...D,faixa:e(c.titulo)})+liga+indicador({...X,t,nome,op:ki})+calendario({...Z.cal,folha,op:passa01(t,caiu-.05,.35)})+pessoa(o)+ms,palavras:chave(t,[[m.empresta,I[0]],[m.indice,I[1]]])}}},
// Cenário saque_domingo: a folha de papel de um lado; do outro, relógio e calendário. No setor escuro do relógio, nada se move entre a pessoa e o prédio.
//  Depois dele, um balãozinho sai do celular e uma moeda volta.    momentos: relogio, marca, pede
saque_domingo(c,formato){const M=MEDIDA[formato],Z=M.saque,m=c.momentos,s=Z.p.s,B=3,D=Z.b,sb=Z.moeda,nota=[c.nota].flat().join(' ').replace(/(da )?\d+h à \d+h/g,x=>x.replace(/ /g,'\u00a0')),vao=i=>naPilha(D.x,D.y-VAO*D.s,i,sb);
 const vai=m.pede+.1,vem=vai+1.05,p0=m.relogio+.85,p1=p0+.85,HORAS=[[m.relogio+.25,18],[p0,24],[p1,25],[vai-.4,46]]; // o ponteiro para antes de o balãozinho sair e não anda mais
 return t=>{const o={quem:'neutra',x:Z.p.x,y:M.chao,s};chegar(o,Z.p,s,t,1.5);
  let h=HORAS[0][1];for(let i=1;i<HORAS.length;i++){const[a,x]=HORAS[i-1],[b,y]=HORAS[i];h+=(y-x)*Math.min(1,Math.max(0,(t-a)/(b-a)))}
  const ent=passa01(t,m.relogio-.1,.5),pausa=passa01(t,p0-.05,.2)*(1-passa01(t,p1-.1,.2)),risco=passa01(t,m.marca,.7);
  o.pose=poseEm(t,[[0,'ve_fone'],[1.7,'ve_fone_solta',.6],[p0-.5,'ve_fone',.5],[p1,'espera_fone',.45],[vai-.45,'toca_fone',.4],[vai+.3,'espera_fone',.4],[vem-.1,'recebe',.45]]);
  const J=corpo(o),mf=J.fora(J.longe.m),mp=J.fora([J.perto.m[0]+4,J.perto.m[1]-10]),alvo=naPilha(...mp,0,sb),k=passa01(t,vai,.85),v=passa01(t,vem,.9);
  const sai=[mf[0]+Z.sai[0],mf[1]+Z.sai[1]],entra=[D.x,D.y-95*D.s],apaga=1-.6*pausa;let ms='',mov='';
  for(let i=0;i<B;i++)if(i<B-1||v<=0)ms+=moeda(...vao(i),{s:sb});
  if(k>0&&k<1)mov+=pedido({x:mistura(sai[0],entra[0],k),y:mistura(sai[1],entra[1],k)-Z.arco*4*k*(1-k),s:Z.pedido*mistura(.55,1,Math.min(1,k*4)),op:Math.min(1,k*8,(1-k)*8)});
  if(v>0)mov+=moeda(...voo(vao(B-1),alvo,v,Z.arco),{s:sb,gira:v<1?12*Math.sin(Math.PI*v):0});
  o.nasMaos=fone({x:4,y:4,s:.95,gira:8,liga:1-pausa});
  const R=Z.rel,N=Z.nota,lig=[R.x+R.r*1.09*Math.sin(7.5*G),R.y-R.r*1.09*Math.cos(7.5*G)];
  const svg=`<path d="M${Z.chao[0]} ${M.chao+3}H${Z.chao[1]}" stroke="#3a6a5e" stroke-width="6" stroke-linecap="round"/><g opacity="${+apaga.toFixed(2)}">${governo({...D,faixa:'Tesouro Reserva',letra:48})}${ms}</g>`+semana({...Z.cal,dia:5+passa01(h,23.7,.6),op:ent})+(ent>.01?`<path d="M${par(lig)}H${N.x-12}" stroke="#8fa7a0" stroke-width="3" stroke-dasharray="7 5" opacity="${+ent.toFixed(2)}"/>`:'')+relogio({...R,hora:h,pausa:1,op:ent})+pessoa(o)+mov;
  return{svg,palavras:citacao(c,Z.folha,passa01(t,0,.5),risco)+`<p style="left:${N.x}px;right:auto;top:${N.y}px;width:${N.l}px;text-align:left;text-wrap:wrap;font-size:${N.letra}px;font-weight:700;opacity:${+ent.toFixed(2)}">${T(nota)}</p>`}}},
// Cenário impostos: dois blocos de medida fixa. Uma fatia sobe do segundo e deixa o vão; a largura dela é a porcentagem do bloco.
//  partes: espaço da fatia vazio e depois cheio      momentos: vazio, isento, cdb, tesouro, imposto
//  prazos: a fatia encolhe em quatro degraus. O primeiro quadro repete o fim de partes          momentos: comeca, meio, cai
//  dias:   uma parte listrada segue c.alturas; a fatia é calculada sobre o que sobra. O primeiro quadro repete o fim de prazos    momentos: antes, paga, fim, cai
impostos(c,formato){const M=MEDIDA[formato],Z=M.impostos,m=c.momentos,A='#f2d488',ESC='#0a1115',[gx,gy,gl,gh]=Z.guardado,[rx,ry,rl,rh]=Z.rende,ey=ry-Z.sobe,nomes=c.partes??['Valor guardado','Rendimento'];
 const txt=(x,y,q,z,o={})=>`<text x="${n1(x)}" y="${n1(y)}" text-anchor="${o.a??'start'}" font-family="Montserrat" font-weight="${o.w??800}" font-size="${z}" fill="${o.c??COR.texto}" opacity="${+(o.op??1).toFixed(2)}">${e(q)}</text>`,ret=(x,y,l,h,f,ex='')=>l<=.3?'':`<rect x="${n1(x)}" y="${n1(y)}" width="${n1(l)}" height="${n1(h)}" rx="${n1(Math.min(12,l/2))}" fill="${f}" ${ex}/>`;
 const guardado=ret(gx,gy,gl,gh,'#24463f','stroke="#3a6a5e" stroke-width="4"')+txt(gx+gl/2,gy+gh/2+Z.letra*.35,nomes[0],Z.letra,{a:'middle'}),grau=c.degraus?.map(d=>parseFloat(d[0].replace(',','.'))/100),maior=.225;
 // p = fatia, f = quanto ela já subiu, q = outra parte (0 a 1)
 const blocos=(p,f,q,vaga)=>{const l=p*rl,x=rx+rl-l,L=maior*rl;return ret(rx,ry,rl,rh,'#1f4f44',`stroke="${COR.verde}" stroke-width="3" stroke-dasharray="9 7"`)+ret(rx,ry,f<.01?rl:rl-l,rh,COR.verde)+(q>.002?ret(rx,ry,q*rl,rh,'url(#listra)'):'')
  +(vaga>.01?ret(rx+rl-L,ey,L,rh,'none',`stroke="${A}" stroke-width="3" stroke-dasharray="9 7" opacity="${+vaga.toFixed(2)}"`):'')+(f<.01?'':ret(x,mistura(ry,ey,f),l,rh,A))+txt(rx,ry-14,nomes[1],Z.letra,{c:COR.claro})};
 const lugares=(a,b,nome)=>(a>.01?`<g opacity="${+a.toFixed(2)}">${banco({...Z.banco,faixa:''})}${nome?txt(Z.banco.x,Z.banco.y+Z.nome,'CDB',Z.miudo,{a:'middle'}):''}</g>`:'')+(b>.01?`<g opacity="${+b.toFixed(2)}">${governo({...Z.gov,faixa:''})}${nome?txt(Z.gov.x,Z.gov.y+Z.nome,'Tesouro Reserva',Z.miudo,{a:'middle'}):''}</g>`:'');
 const cab=k=>`<p style="top:${Z.titulo[0]}px;font-size:${Z.titulo[1]}px">${T(c.titulo).replace(/<mark(?: style="[^"]*")?>/g,`<mark style="white-space:nowrap;background-size:${n1(k*100)}% .1em">`)}</p>`;
 const listra=`<defs><pattern id="listra" width="22" height="22" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="22" height="22" fill="${A}"/><rect width="7" height="22" fill="#c9a550"/></pattern></defs>`;
 return t=>{let d='',risco=1,vela=1;
  if(c.ato==='partes'){const vaga=passa01(t,m.vazio,.45),f=passa01(t,m.imposto+.1,.8),porco=passa01(t,m.isento,.4)*(1-passa01(t,m.cdb-.4,.3));risco=passa01(t,.45,.5);
   d=blocos(maior,f,0,vaga)+txt(rx+rl-maior*rl/2,ey-16,nomes[2],Z.fatia,{a:'middle',c:A,op:vaga})+(porco>.01?cofrinho({...Z.porco,op:porco}):'')+lugares(passa01(t,m.cdb,.4),passa01(t,m.tesouro,.4),true)}
  if(c.ato==='prazos'){const T4=[m.comeca,m.meio-.8,m.meio,m.cai];let p=grau[0],folha=0;for(let i=1;i<4;i++){p+=(grau[i]-grau[i-1])*passa01(t,T4[i],.45);folha+=passa01(t,T4[i]-.4,.35)+passa01(t,T4[i],.35)}folha+=passa01(t,.5,.4)+passa01(t,.9,.4)+passa01(t,T4[3]+.9,.5)+passa01(t,T4[3]+1.9,.5);
   const sai=1-passa01(t,0,.2);d=blocos(p,1,0,1)+(sai>.01?txt(rx+rl-maior*rl/2,ey-16,'Imposto',Z.fatia,{a:'middle',c:A,op:sai})+lugares(sai,sai,true):'')+calendario({...Z.cal,folha,op:passa01(t,.2,.22)});
   c.degraus.forEach(([v,q],i)=>{const k=passa01(t,T4[i],.35);if(k<=.01)return;const[x,y,l,h]=Z.fichas[i],vez=k*(i<3?1-passa01(t,T4[i+1],.35):1);d+=`<g opacity="${+k.toFixed(2)}">${ret(x,y,l,h,'#132a2a',`stroke="${vez>.5?A:'#2f5a50'}" stroke-width="${n1(3+3*vez)}"`)}${txt(x+l/2,y+h*.46,v,Z.grau,{a:'middle',c:A})}${txt(x+l/2,y+h*.85,q,Z.miudo,{a:'middle',w:700})}</g>`})}
  if(c.ato==='dias'){const N=c.alturas.length,u=Math.min(1,Math.max(0,(t-m.cai)/1.7))*(N-1),i=Math.min(N-2,Math.floor(u)),alt=mistura(c.alturas[i],c.alturas[i+1],u-i)/100,q=alt*passa01(t,m.paga,.6),volta=Math.min(.35,m.antes-.6),p=mistura(.15,maior,passa01(t,volta,.5))*(1-q),entra=passa01(t,.15,.35),hoje=Math.round(u),kd=passa01(t,m.antes,.4),kf=passa01(t,m.fim,.35),ki=passa01(t,m.paga,.35);
   d=listra+blocos(p,1,q,1)+(q>.01?txt(rx+q*rl/2,ry+rh/2+Z.letra*.35,'IOF',Z.letra,{a:'middle',c:ESC,op:Math.min(1,Math.max(0,(q-.16)*12))}):'')+['Imposto','de renda'].map((x,i)=>txt(rx+rl,ey-16-(1-i)*Z.fatia*1.1,x,Z.fatia,{a:'end',c:A,op:entra})).join('')+(t<.3?calendario({...Z.cal,op:1-passa01(t,0,.3)}):'')+lugares(entra,entra,false);vela=entra;
   for(let i=0;i<N;i++){const[x,y]=[Z.dias[0]+(i%Z.dias[4])*Z.dias[2],Z.dias[1]+Math.floor(i/Z.dias[4])*Z.dias[3]],l=Z.dias[2]-9;d+=ret(x,y,l,Z.dias[3]-10,i===hoje?COR.claro:i<hoje?'#3b7a6b':'#24463f',`opacity="${+kd.toFixed(2)}"`)}
   d+=txt(Z.inicio[0],Z.inicio[1],c.inicio,Z.miudo+4,{op:ki})+txt(Z.fim[0],Z.fim[1],c.fim,Z.miudo+4,{a:'end',c:COR.claro,op:kf})}
  return{svg:guardado+d,palavras:cab(risco),vela}}}};
// Medidas de cada cenário: b = prédio; cal = calendário; balao = balão de pensamento
MEDIDA.deitado.cdb={b:{...MEDIDA.deitado.b,alto:0},chega:1.35,le:'le',pega:8,cai:34,papel:.82,cad:1.35,cal:{x:850,y:728,s:1.12},balao:{x:570,y:176,l:420,h:290,rabo:[[485,268,8],[533,248,12]],s:1.28}};
MEDIDA.em_pe.cdb={b:{...MEDIDA.em_pe.b,alto:60},chega:1.35,le:'le_alto',pega:12,cai:14,papel:.92,cad:1,cal:{x:565,y:420,s:1.12},balao:{x:-90,y:142,l:436,h:262,rabo:[[176,452,7],[160,428,11]],s:1.28}};
// quadros = [x, y, largura, altura]; sq = tamanho do banco, do celular e das moedas; folga = do pé do quadro; lupa = distância do canto e tamanho
MEDIDA.deitado.governo={b:{...MEDIDA.deitado.b,alto:0},chega:1.35,titulo:[790,315],st:1.3,quadros:[[610,290,340,420],[970,290,340,420],[1330,290,340,420]],sq:[.66,1.15,2.3],folga:36,lupa:[58,58,1]};
MEDIDA.em_pe.governo={b:{...MEDIDA.em_pe.b,alto:40},chega:1.35,portras:true,titulo:[400,300],st:1.3,quadros:[[300,184,400,213],[300,409,400,213],[300,634,400,213]],sq:[.5,.74,1.75],folga:20,lupa:[56,52,.85]};
// b0 = prédio no começo; b = prédio quando o indicador entra; ind = indicador
MEDIDA.deitado.titulo=[52,66];MEDIDA.em_pe.titulo=[44,52];
MEDIDA.deitado.emprestimo={banco:{pessoa:215,arco:60,b0:{x:1180,s:1.42},b:{x:800,y:732,s:.95},outro:{x:1460,y:732,s:.95},cal:{x:470,y:728,s:.85},ind:{x:1130,y:560,l:180,h:124,letra:52,setas:[[[1046,468],[1214,468]],[[1214,652],[1046,652]]]}},
 governo:{pessoa:215,moeda:1.7,arco:25,b0:{x:1180,s:1.42},b:{x:900,y:732,s:1.15},cal:{x:478,y:728,s:.85},ind:{x:1470,y:470,l:300,h:180,letra:72,liga:[[1158,470],[1320,470]]}}};
MEDIDA.em_pe.emprestimo={banco:{arco:15,b0:{x:490,s:.9},b:{x:490,y:862,s:.9},outro:{x:490,y:390,s:.55},cal:{x:70,y:405,s:.9},ind:{x:490,y:462,l:170,h:96,letra:40,setas:[[[375,400],[375,526]],[[605,526],[605,400]]]}},
 governo:{moeda:1.35,arco:0,entrega:'entrega_baixo',b0:{x:490,s:.9},b:{x:490,y:862,s:.9},cal:{x:70,y:405,s:.9},ind:{x:490,y:300,l:270,h:170,letra:64,liga:[[490,386],[490,520]]}}};
// folha e nota: medidas em pixels, contadas a partir do lugar das palavras (70 px abaixo do alto da cena no deitado; 60 no em pé)
MEDIDA.deitado.saque={folha:{x:0,y:-30,l:720,letra:62,topo:'1.1em 1.4em .7em',dentro:'.75em .75em .85em'},p:{de:830,x:905,s:1.15,sai:0,passo:150,andar:.6},b:{x:1475,y:732,s:.95},moeda:1.1,pedido:1,arco:22,sai:[20,-70],chao:[790,1696],cal:{x:905,y:272,s:1.15},rel:{x:1172,y:165,r:122},nota:{x:1335,y:-60,l:365,letra:42}};
MEDIDA.em_pe.saque={folha:{junto:true,x:0,y:-54,l:700,letra:44,topo:'.7em 1.3em .5em',dentro:'.5em .85em .6em'},p:{de:60,x:105,s:.93,sai:0,passo:100,andar:.6},b:{x:525,y:862,s:.74},moeda:1,pedido:.85,arco:12,sai:[18,-56],chao:[4,696],cal:{x:84,y:535,s:.85},rel:{x:276,y:453,r:84},nota:{x:384,y:301,l:316,letra:34}};
// guardado e rende = [x, y, largura, altura]; sobe = quanto a fatia sobe; dias = [x, y, passo na linha, passo entre linhas, dias por linha]; pequeno = [x, y, largura, letra] da nota, por ato
MEDIDA.deitado.impostos={titulo:[-66,60],guardado:[0,340,740,260],rende:[780,460,920,140],sobe:160,letra:46,fatia:42,miudo:36,nome:40,grau:62,banco:{x:928,y:342,s:.68},gov:{x:1264,y:342,s:.68},porco:{x:1080,y:375,s:1.35},cal:{x:1080,y:385,s:1.4},
 fichas:[0,1,2,3].map(i=>[i*430,636,410,150]),dias:[0,690,57,66,30],inicio:[0,668],fim:[1697,668],pequeno:{partes:[0,672,1700,40],dias:[746,350,700,36]}};
MEDIDA.em_pe.impostos={titulo:[-56,46],guardado:[0,556,700,146],rende:[0,440,700,100],sobe:112,letra:36,fatia:32,miudo:30,nome:34,grau:44,banco:{x:110,y:338,s:.47},gov:{x:365,y:338,s:.47},porco:{x:230,y:380,s:1.2},cal:{x:230,y:380,s:1.2},
 fichas:[0,1,2,3].map(i=>[i%2*355,718+Math.floor(i/2)*104,345,96]),dias:[0,768,47,48,15],inicio:[0,752],fim:[697,900],pequeno:{partes:[0,742,700,32],dias:[0,348,480,30]}};
// Monta o desenho dentro da tela e devolve a função que o põe no instante t
function animar(c,formato,onde){const M=MEDIDA[formato],d=CENARIOS[c.desenho](c,formato),svg=onde.querySelector('svg'),pal=onde.querySelector('.chave');svg.setAttribute('viewBox',`0 0 ${M.L} ${M.H}`);
 const nota=onde.parentElement?.querySelector('.pequeno'),lugar=M[c.desenho]?.pequeno?.[c.ato];if(nota&&lugar)nota.style.cssText=`position:absolute;left:${lugar[0]}px;top:${lugar[1]}px;width:${lugar[2]}px;font-size:${lugar[3]}px;text-align:center`; // a nota pequena é criada fora do desenho; aqui só muda de lugar
 return t=>{const r=d(Math.min(t,c.dur));svg.innerHTML=r.svg;pal.innerHTML=r.palavras;if(nota&&r.vela!==undefined)nota.style.filter=r.vela<1?`opacity(${+r.vela.toFixed(3)})`:'';return r.svg+r.palavras}}
