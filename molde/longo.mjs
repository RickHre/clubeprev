// Vídeo longo em partes. Uso: node molde/longo.mjs molde/reserva.json <saídas> [--final] [--telas] [--checar] [--cenas=2.6-2.13]
// Saídas: inteiro (deitado), parte-1 a parte-4 (em pé, TikTok), short-<nome> (em pé), partes, shorts ou tudo.
// --cenas=2.6-2.13: só um trecho de "inteiro", "parte-2" ou de um short que tenha essas cenas. --telas: uma foto de cada cena. --checar: só confere textos e tempos.
// --grupo=2/4: só gera as cenas da 2ª de 4 tarefas, sem juntar (no GitHub). --lista: com --checar, mostra os vídeos em uma linha de JSON.
// --momentos=0.5,2,4: com --telas, fotos desses segundos de cada cena, em vez de uma só com tudo no lugar.
// --sem-animacao: usa as telas no lugar dos desenhos em movimento ("animacoes" na configuração).
// --conferir: vê se tudo cabe em todas as cenas, sem tirar foto nem gerar vídeo.
// No GitHub, --telas e --conferir também gravam relatorio.txt, com os textos completos; o registro público fica sem eles.
// Short narrado, sem apresentador: "sem_apresentador": true na configuração. Só existem os shorts, sem foto; cada cena precisa de animação ou de outro desenho.
// --tela-cheia=desfoque ou corte: como a foto enche a tela deitada (o padrão está em "tela_cheia" na configuração).
// Saída do programa: 0 = certo; 1 = falha da máquina, dá para repetir; 3 = erro de conteúdo.
import {createHash} from 'node:crypto';import fs from 'node:fs';import path from 'node:path';import {pathToFileURL} from 'node:url';
import {preparar,ff,sonda,navegador,folga,memoria,livre,seg,LINHAS} from './motor.mjs';import {tempos,blocos,blocosCurtos} from './fala.mjs';import {verificar} from './verificar.mjs';
const inicio=Date.now(),aqui=import.meta.dirname,args=process.argv.slice(2),op=n=>args.find(a=>a.startsWith(`--${n}=`))?.slice(n.length+3),tem=n=>args.includes('--'+n);
const NUVEM=process.env.GITHUB_ACTIONS==='true',semFrase=m=>NUVEM?m.replace(/«.*»/gs,'«texto»'):m,conteudo=m=>Object.assign(Error(m),{conteudo:true});
const probl=[],ritmo=[],relato=[];let nav,erro,dirRelato;
const TELA={deitado:[1920,1080],em_pe:[1080,1920]};
try{
 const arq=path.resolve(args.find(a=>a.endsWith('.json'))??'');if(!fs.statSync(arq,{throwIfNoEntry:false})?.isFile())throw conteudo('diga o arquivo de configuração (.json)');
 const P=JSON.parse(fs.readFileSync(arq,'utf8')),perto=f=>path.resolve(path.dirname(arq),f),FINAL=tem('final'),Q={quadros:15,crf:21,escala:.5,...P.rascunho,...(FINAL?{quadros:30,crf:18,escala:1}:{})},FPS=Q.quadros;
 if(NUVEM&&(tem('telas')||tem('conferir')))fs.mkdirSync(dirRelato=perto(`telas-${P.saida}`),{recursive:true});
 const D0=JSON.parse(fs.readFileSync(perto(P.textos),'utf8')),D=JSON.parse(JSON.stringify(D0),(k,v)=>typeof v==='string'&&k!=='_como_usar'?v.replace(/\{(\w+)\}/g,(_,n)=>{if(!(n in (D0.variaveis??{})))throw conteudo('falta a variável: '+n);return D0.variaveis[n]}):v);
 const sha=b=>createHash('sha1').update(b).digest('hex'),SO=P.sem_apresentador===true,foto=SO?null:path.resolve(perto(P.raiz??'.'),D.foto),dimFoto=!SO&&sonda(foto,'stream=width,height','v:0').split(',').map(Number);
 const FOTO=SO?null:{arq:foto,img:pathToFileURL(foto).href,w:dimFoto[0],h:dimFoto[1],rosto:D.rosto_na_foto,area:P.area_da_foto??[0,0,...dimFoto],marca:sha(fs.readFileSync(foto))};

 const CHEIA=op('tela-cheia')??P.tela_cheia??'desfoque';if(!['desfoque','corte'].includes(CHEIA))throw conteudo('tela_cheia deve ser "desfoque" ou "corte"');

 // 1. Tempos de cada parte: estimados ou tirados da gravação
 const saidas=(()=>{const n=D.partes.length,L=[],pedidas=args.filter(a=>!a.startsWith('--')&&!a.endsWith('.json')),todos=(p)=>D.partes[p-1].cenas.map((_,i)=>[p,i+1]);
  if(!SO)L.push({nome:'inteiro',formato:'deitado',itens:D.partes.flatMap((_,p)=>todos(p+1))});if(!SO)D.partes.forEach((x,p)=>L.push({nome:'parte-'+(p+1),formato:'em_pe',topo:{parte:x.tiktok},itens:todos(p+1)}));
  for(const s of D.shorts??P.shorts??[]){if(!/^[a-z0-9-]{1,40}$/.test(s.nome))throw conteudo('nome de short: só letras minúsculas, números e hífen: '+s.nome);L.push({nome:'short-'+s.nome,formato:'em_pe',topo:{pergunta:s.pergunta},convite:s.convite,muda:s.muda,acende:s.acende,itens:s.cenas.flatMap(x=>faixa(x))})}
  const quer=x=>pedidas.some(p=>p==='tudo'||p===x.nome||p==='partes'&&x.nome.startsWith('parte-')||p==='shorts'&&x.nome.startsWith('short-'));
  for(const p of pedidas)if(!['tudo','partes','shorts'].includes(p)&&!L.some(x=>x.nome===p))throw conteudo(`não existe a saída "${p}". Existem: ${L.map(x=>x.nome).join(', ')}`);
  const r=L.filter(quer);if(!r.length)throw conteudo('diga o que gerar: inteiro, partes, shorts, tudo ou um nome');return r;
  function faixa(x){const m=/^(\d+)\.(\d+)(?:-(\d+)\.(\d+))?$/.exec(x);if(!m)throw conteudo('cena mal escrita: '+x);const t=D.partes.flatMap((_,p)=>todos(p+1)),i=t.findIndex(([p,c])=>p==m[1]&&c==m[2]),j=m[3]?t.findIndex(([p,c])=>p==m[3]&&c==m[4]):i;if(i<0||j<i)throw conteudo('cena que não existe: '+x);return t.slice(i,j+1)}
 })();
 const trecho=op('cenas'),usadas=new Set(saidas.flatMap(s=>s.itens.map(([p])=>p)));
 const partes=D.partes.map((parte,i)=>{if(!usadas.has(i+1))return;const falas=parte.cenas.map(c=>c.fala),g=P.gravacoes?.[i],a=g&&perto(g.arquivo);
  if(falas.some(f=>!f))throw conteudo(`parte ${i+1}: falta a fala de uma cena`);
  const t=tempos(falas,{segundos:parte.cenas.map(c=>c.segundos),voz:a,marcas:g?.marcas,pausaFinal:P.pausa_final??1});for(const m of t.avisos)probl.push(`parte ${i+1}: ${m}`);
  for(const[i2,f]of falas.entries())if(f.startsWith('['))probl.push(`parte ${i+1}, cena ${i2+1}: a fala ainda não foi escrita`);
  const total=Math.round((t.duracao+(SO&&a?P.pausa_final??1:0))*FPS),q=[...t.inicio.map(s=>Math.round(s*FPS)),total];let F=FOTO,marca='';
  if(a&&SO)marca=sha(fs.readFileSync(a));else if(a){marca=sha(fs.readFileSync(a));const v=sonda(a,'stream=width,height','v:0');if(v){const[w,h]=v.split(',').map(Number);if(!g.rosto)throw conteudo(`parte ${i+1}: diga onde está o rosto na gravação ("rosto": [x, y, largura, altura])`);if(!g.area)throw conteudo(`parte ${i+1}: diga a área da gravação que pode aparecer ("area": [x, y, largura, altura]), para o quadro da parede ficar de fora. Sem nada a esconder: [0, 0, ${w}, ${h}]`);F={arq:a,video:true,w,h,rosto:g.rosto,area:g.area,marca}}}
  return{t,q,F,voz:a,marcaVoz:marca,volume:g?.volume_db??0,cenas:parte.cenas}});

 // O apresentador, atrás da tela: a imagem inteira, continuada para fora por ela mesma, ampliada e bem desfocada, com passagem suave (só a parede dos lados e do alto, para ele não aparecer duas vezes).
 // G = lugar nesta cena; G0 = de onde ele vem (desliza ou cresce em 0,6 s, a partir de "move", com começo e fim suaves). Foto e gravação passam pelo mesmo caminho.
 const entrada=(F,t,d)=>F.video?['-ss',t.toFixed(4),'-t',d.toFixed(3),'-i',F.arq]:['-i',F.arq];
 const pessoa=(G,G0,F,{W,H,esc,zoom,t,move=0})=>{const[ax,ay,aw,ah]=F.area,par=v=>2*Math.round(v/2),LW=W*esc,LH=H*esc,iw=par(G.w*esc),ih=par(G.h*esc);if(G0&&['s','cx','cy'].every(k=>Math.abs(G0[k]-G[k])<.5/(k==='s'?1e3:1)))G0=null;
  const ve=[G,G0].filter(Boolean).map(g=>{const k=G.s/g.s*esc;return[-g.x*k,-g.y*k,(W-g.x)*k,(H-g.y)*k]}),lim=(v,m)=>Math.min(2*m,Math.max(-m,v)); // o que aparece, medido a partir do canto da imagem
  const x0=par(lim(Math.min(...ve.map(v=>v[0])),iw)-1),y0=par(lim(Math.min(...ve.map(v=>v[1])),ih)-1),bx=Math.max(-iw,x0),by=Math.max(-ih,y0),bw=par(Math.min(2*iw,Math.max(...ve.map(v=>v[2])))-bx),bh=par(Math.min(2*ih,Math.max(...ve.map(v=>v[3])))-by),fw=Math.max(bw,LW),fh=Math.max(bh,LH);
  // passagem suave só no lado em que a imagem acaba dentro da tela; se isso muda com a troca de lugar, uma máscara dá lugar à outra
  const mascara=g=>{const f=(p,d,T,a,b)=>[[g[p],a],[T-g[p]-g[d],b]].map(([v,k])=>{const q=Math.round(k*G[d]*esc);return v>1&&q>8?q:0});
   const rampa=(v,m,[a,b])=>[a&&`clip((${v}+0.5)/${a},0,1)`,b&&`clip((${m}-${v}-0.5)/${b},0,1)`].filter(Boolean);return[...rampa('X',iw,f('x','w',W,.14,.14)),...rampa('Y',ih,f('y','h',H,.02,.1))].map(q=>`(${q}*${q}*(3-2*${q}))`).join('*')},M1=mascara(G),M0=G0?mascara(G0):M1,duas=M0!==M1,repete=`loop=loop=-1:size=1,setpts=N/${FPS}/TB`;
  const desenho=(m,n,some)=>`color=white:s=${iw}x${ih}:r=${FPS}:d=0.1,format=gray${m?`,geq=lum='255*${m.replaceAll(',','\\,')}'`:''},trim=end_frame=1,loop=loop=-1:size=1,setpts=(N/${FPS}+${t.toFixed(3)})/TB${some?`,fade=t=${some}:st=${move.toFixed(3)}:d=0.6`:''},setpts=N/${FPS}/TB[${n}]`;
  const T=`((on-1+${(t*FPS+zoom).toFixed(2)})/${FPS})`,k=`clip(((on-1)/${FPS}+${(t-move).toFixed(3)})/0.6,0,1)`,e=`(1-${k}*${k}*(3-2*${k}))` /* o primeiro quadro é on=1 */,z=`((1+0.03*(1-cos(2*PI*${T}/40)))${G0?`*(1+${(G0.s/G.s-1).toFixed(6)}*${e})`:''})`;
  const m=(k,o,b0)=>{const c=`(${(G['c'+k]*esc).toFixed(3)}${G0?`+${((G0['c'+k]-G['c'+k])*esc).toFixed(3)}*${e}`:''})`,f=((G['c'+k]-G[k])*esc-b0).toFixed(3);return`${f}+(${o}-${c})/${z}`},X=[m('x',0,bx),m('x',fw,bx)],Y=[m('y',0,by),m('y',fh,by)];
  const lw=par(iw/8),lh=par(ih/8),fixo=F.video?'':`,loop=loop=-1:size=1,setpts=N/${FPS}/TB,fps=${FPS}`;
  return`[1:v]${F.video?`fps=${FPS}:start_time=0,tpad=stop=-1:stop_mode=clone,`:''}crop=${aw}:${ah}:${ax}:${ay}:exact=1,setsar=1,format=gbrp,split[i0][i1];[i0]scale=${iw}:${ih}:flags=lanczos,format=gbrp[nit];`
   +`[i1]scale=${lw}:${lh}:flags=area,format=gbrp,split=3[e1][e2][e3];[e1]crop=${lw/2}:${lh}:0:0,hflip,scale=${lw}:${lh}:flags=bicubic[f1];[e3]crop=${lw/2}:${lh}:${lw/2}:0,hflip,scale=${lw}:${lh}:flags=bicubic[f3];[f1][e2][f3]hstack=3,split=3[g1][g2][g3];[g1]crop=${3*lw}:2:0:0,scale=${3*lw}:${lh}:flags=bicubic[h1];[g3]vflip[h3];[h1][g2][h3]vstack=3,gblur=sigma=${(.03*ih/8).toFixed(2)}:steps=3,scale=${3*iw}:${3*ih}:flags=bicubic,format=gbrp,crop=${bw}:${bh}:${bx+iw}:${by+ih}:exact=1[amb];`
   +(duas?(F.video?'[nit]null[nit1];[amb]null[amb1];':`[nit]${repete},fps=${FPS}[nit1];[amb]${repete},fps=${FPS}[amb1];`)+desenho(M0,'m0','out')+';'+desenho(M1,'m1','in')+';[m0][m1]blend=all_mode=addition[masc];[nit1][masc]alphamerge=shortest=1[nit2]'
    :M1?desenho(M1,'masc')+';[nit][masc]alphamerge=shortest=1[nit2]':'[nit]null[nit2]')
   +`;[${duas?'amb1':'amb'}][nit2]overlay=${-bx}:${-by}:format=gbrp,format=gbrp${fw>bw||fh>bh?`,pad=${fw}:${fh}:0:0:color=0x0d1b1f`:''}${duas?'':fixo},perspective=eval=frame:interpolation=cubic:x0='${X[0]}':y0='${Y[0]}':x1='${X[1]}':y1='${Y[0]}':x2='${X[0]}':y2='${Y[1]}':x3='${X[1]}':y3='${Y[1]}',crop=${LW}:${LH}:0:0,setsar=1`};

 // 2. Cada cena de cada saída, com tudo em relação ao começo dela: mudar uma parte não refaz as outras
 const base=sha(Buffer.concat(['longo.html','letra/Montserrat-wght.ttf'].map(f=>fs.readFileSync(path.join(aqui,f)))))+JSON.stringify([Q,D.tabelas??{}]),pasta=perto(`trabalho/${P.saida}-${FINAL?'final':'leve'}`),id=(p,c)=>`${p}.${String(c).padStart(2,'0')}`;
 const ANIMA=!!P.animacoes?.ligadas&&!tem('sem-animacao'),DESENHOS=ANIMA?sha(fs.readFileSync(path.join(aqui,'desenhos.js'))).slice(0,8):'';
 const DESENHADAS=['icones','barras','blocos','regua','tempo','calendario','imposto','escada','queda','predios'];
 const montar=(p,n,formato,muda)=>{const X=partes[p-1],bruto=X.cenas[n-1],{em_pe,fala,segundos,entradas,...resto}=bruto,c={...resto,...(formato==='em_pe'?em_pe:{}),...muda},ent=muda?.entradas??{...entradas,...(formato==='em_pe'?em_pe?.entradas:{})};delete c.entradas;
  const q0=X.q[n-1],dq=X.q[n]-q0,t0=q0/FPS,r=x=>+Math.max(0,x-t0).toFixed(3);c.dur=dq/FPS;c.t={};
  for(const k in ent){const v=ent[k];if(k==='titulo'&&c.titulo==='')continue; // título tirado só neste formato
   if(v==='nunca')c.t[k]=null;else if(typeof v==='number')c.t[k]=v;else{const i=fala.toLowerCase().indexOf(v.toLowerCase());if(i<0)throw conteudo(`cena ${id(p,n)}: «${v}» não está na fala`);c.t[k]=r(X.t.comeca(n-1,i)-.1)}}
  // hora de um trecho da fala; número = segundos, direto
  const hora=v=>{if(typeof v==='number')return v;const i=fala.toLowerCase().indexOf(v.toLowerCase());if(i<0)throw conteudo(`animação da cena ${id(p,n)}: «${v}» não está na fala`);return r(X.t.comeca(n-1,i)-.1)};
  const an=ANIMA&&P.animacoes.cenas[p+'.'+n];if(an){
   if(an.palavras)c.palavras=an.palavras.map(([v,...x])=>[hora(v),...x]);if(an.pessoa)c.pessoa=an.pessoa;if(an.sem_papel)c.sem_papel=true;
   const m={};for(const[k,v]of Object.entries(an.momentos))m[k]=hora(v)
   Object.assign(c,{peca:'animacao',desenho:an.desenho,ato:an.ato,momentos:m,versao:DESENHOS});if(c.entra==='desliza')delete c.entra;delete c.modo}
  if(c.modo&&!['cheia','selo','lado'].includes(c.modo))throw conteudo(`cena ${id(p,n)}: modo deve ser "cheia", "selo" ou "lado"`);if(c.modo==='lado'&&!['esquerda','direita'].includes(c.apresentador))throw conteudo(`cena ${id(p,n)}: apresentador deve ser "esquerda" ou "direita"`);
  // a tela nunca fica vazia: sempre há apresentador, painel ou animação
  if(SO){if(c.modo)throw conteudo(`cena ${id(p,n)}: este short não tem apresentador; tire o "modo"`);if(!an&&!DESENHADAS.includes(c.peca))probl.push(`cena ${id(p,n)}: sem animação e sem outro desenho; a tela não pode ficar vazia nem só com texto`)}
  else if(!c.modo&&!an&&!tem('sem-animacao'))probl.push(`cena ${id(p,n)} (${formato}): sem apresentador e sem animação; falta o "modo"`);if(c.modo!=='cheia'&&c.modo!=='selo'&&!c.peca)probl.push(`cena ${id(p,n)} (${formato}): falta o painel ("peca")`);
  if(c.modo==='selo'){const q=c.selo?.linhas??[],e=c.selo?.entradas??[];if(q.length!==e.length)probl.push(`cena ${id(p,n)} (${formato}): o selo tem ${q.length} linhas e ${e.length} entradas`);
   c.selo={...c.selo,t:e.map(v=>{if(v===null)return 0;const i=fala.toLowerCase().indexOf(v.toLowerCase());if(i<0)throw conteudo(`selo da cena ${id(p,n)}: «${v}» não está na fala`);return r(X.t.comeca(n-1,i)-.1)})};
   if(c.selo.troca){const v=c.selo.troca.entrada??'',i=v?fala.toLowerCase().indexOf(v.toLowerCase()):-1;if(i<0)throw conteudo(`selo da cena ${id(p,n)}: a entrada da troca «${v}» não está na fala`);if(!c.selo.troca.linhas?.length)throw conteudo(`selo da cena ${id(p,n)}: a troca não tem linhas`);c.selo.troca={...c.selo.troca,t:r(X.t.comeca(n-1,i)-.1)}}}
  const curta=P.legenda?.[formato]?.palavras;c.legenda=(curta?blocosCurtos(fala,curta,(a,b)=>X.t.acaba(n-1,b)-X.t.comeca(n-1,a)):blocos(fala,formato==='em_pe'?40:84)).map(b=>({texto:b.texto,de:r(X.t.comeca(n-1,b.a)),ate:r(X.t.acaba(n-1,b.b))}));if(c.legenda[0].de<.3)c.legenda[0].de=0;
  if(curta)c.legenda.forEach((b,i,l)=>{const a=l[i-1],fica=(l[i+1]?.de??c.dur)-b.de;if(a&&fica<.6)b.de=r(t0+Math.max(a.ate,b.de-.6+fica))}); // bloco rápido entra um pouco antes, dentro da pausa
  return{id:id(p,n),p,n,c,quadros:dq,t0,fonte:c.modo?X.F:null}};
 for(const s of saidas){const leg=P.legenda?.[s.formato]??true;let L=s.itens.map(([p,n])=>montar(p,n,s.formato,s.muda?.[p+'.'+n]));for(const k in s.muda??{})if(!s.itens.some(([p,n])=>p+'.'+n===k))throw conteudo(`${s.nome}: "muda" fala da cena ${k}, que não está no short`);
  const lado=x=>x&&{modo:x.c.modo,apresentador:x.c.apresentador};let corre=0;
  // "entra: nada" só vale se a cena anterior mostrava o mesmo tipo de tela; vindo do selo, o painel entra normalmente
  L.forEach((x,i)=>{const a=L[i-1];if(x.c.entra==='nada'&&a&&(a.c.modo!==x.c.modo||a.c.modo==='lado'&&a.c.apresentador!==x.c.apresentador))delete x.c.entra});
  L.forEach((x,i)=>{const a=L[i-1],b=L[i+1];x.op={formato:s.formato,topo:s.topo,legenda:leg,...(SO?{sozinho:true}:{}),continua:b?.c.entra==='nada',cheia:CHEIA,antes:x.c.modo&&a?.c.modo?lado(a):null};x.desfoque=[!!a&&!a.c.modo!==!x.c.modo,!!b&&!b.c.modo!==!x.c.modo];
   if(x.op.antes)x.vem=a;corre=x.op.antes?corre+a.quadros:0;x.zoom=corre}); // o zoom lento segue enquanto ele está na tela
  if(s.convite)L.at(-1).op.convite=s.convite;
  // aviso educativo: pequeno em todas as cenas; na última, o maior no lugar dele
  if(SO){if(!D.aviso?.pequeno||!D.aviso?.final)throw conteudo('falta o aviso educativo nos textos ("aviso": pequeno e final)');L.forEach((x,i)=>x.op.aviso=i<L.length-1?{texto:D.aviso.pequeno}:{texto:D.aviso.final,final:true})}
  // um trecho da pergunta fixa acende em uma cena
  if(s.acende){const x=L.find(x=>x.p+'.'+x.n===s.acende.cena),X=x&&partes[x.p-1],i=x?X.cenas[x.n-1].fala.toLowerCase().indexOf(s.acende.entrada.toLowerCase()):-1;if(i<0||![s.topo?.pergunta].flat().some(t=>t?.includes(s.acende.texto)))throw conteudo(`${s.nome}: "acende" pede uma cena, uma entrada ou um trecho da pergunta que não existe`);
   x.op.topo={...s.topo,acende:{texto:s.acende.texto,t:+Math.max(0,X.t.comeca(x.n-1,i)-.1-x.t0).toFixed(3)}}}
  if(trecho){const[a,b=a]=trecho.split('-').map(x=>{const[p,n]=x.split('.');return id(p,n)}),i=L.findIndex(x=>x.id===a),j=L.findIndex(x=>x.id===b);if(i<0||j<i)throw conteudo(`o trecho ${trecho} não existe em ${s.nome}`);L=L.slice(i,j+1);s.nomeArq=`${s.nome}-cenas-${trecho}`}
  for(const x of L){x.arq=path.join(pasta,`${s.nome}-${x.id}-${sha(base+JSON.stringify([x.c,x.op,x.quadros,x.desfoque,x.fonte&&[x.fonte.marca,x.fonte.rosto,x.fonte.area,x.fonte.video?x.t0:0,x.zoom],x.vem&&[x.vem.c,x.vem.op]])).slice(0,8)}.mp4`)}
  s.cenas=L;s.quadros=L.reduce((a,x)=>a+x.quadros,0);s.arq=perto(`${P.saida}-${s.nomeArq??s.nome}${tem('sem-animacao')?'-sem-animacao':''}${FINAL?'-final':''}.mp4`)}
 const total=saidas.reduce((a,s)=>a+s.quadros,0)/FPS;for(const s of saidas)console.log(`${s.nome}: ${s.cenas.length} cenas, ${(s.quadros/FPS).toFixed(1)} s, ${TELA[s.formato].map(v=>v*Q.escala).join('x')}; prontas ${s.cenas.filter(x=>fs.existsSync(x.arq)).length}`);
 // Divisão em tarefas: sempre a mesma, não importa o que já está pronto. As cenas mais longas primeiro, cada uma para a tarefa mais folgada.
 const grupo=op('grupo'),[gk,gn]=(/^([1-9])\/([1-9])$/.exec(grupo??'1/1')??[]).slice(1).map(Number);if(!gk||gk>gn)throw conteudo('grupo mal escrito: '+grupo);
 const carga=Array(gn).fill(0);for(const x of saidas.flatMap(s=>s.cenas).sort((a,b)=>b.quadros-a.quadros)){x.grupo=carga.indexOf(Math.min(...carga));carga[x.grupo]+=x.quadros}
 if(grupo)console.log(`Tarefa ${gk} de ${gn}: ${saidas.flatMap(s=>s.cenas).filter(x=>x.grupo===gk-1).length} cenas, ${(carga[gk-1]/FPS).toFixed(1)} s`);
 if(tem('tempos'))for(const s of saidas)for(const x of s.cenas)console.log(`${x.id} começa ${x.t0.toFixed(2)} dura ${x.c.dur.toFixed(2)} ${JSON.stringify(x.c.t)} ${path.basename(x.arq)}`);
 if(tem('lista'))console.log(JSON.stringify(saidas.map(s=>({nome:s.nome,cenas:s.cenas.length,destino:s.arq,segundos:s.quadros/FPS,semVoz:!s.itens.some(([p])=>partes[p-1].voz)}))));
 if(!tem('checar')){
 // 3. Gerar as cenas que faltam
 fs.mkdirSync(pasta,{recursive:true});preparar();const telas=tem('telas')||tem('conferir'),dirTelas=perto(`telas-${P.saida}`);if(telas)fs.mkdirSync(dirTelas,{recursive:true});
 let nq=0,nf=0,nt=0;
 for(const formato of['deitado','em_pe']){const fazer=saidas.filter(s=>s.formato===formato).flatMap(s=>s.cenas.filter(x=>x.grupo===gk-1&&(telas||!fs.existsSync(x.arq))).map(x=>({...x,s})));if(!fazer.length)continue;
  nav??=await navegador(pathToFileURL(path.join(aqui,'longo.html')).href);const[W,H]=TELA[formato],esc=telas?(+op('escala')||(FINAL?1:.5)):Q.escala;await nav.tela(W,H,esc);
  const gerais=await nav.js(`iniciar(${JSON.stringify({formato,tabelas:D.tabelas??{}})})`);if(gerais.length)throw conteudo(gerais.join('; '));
  for(const x of fazer){const t0=Date.now(),tmp=path.join(nav.perfil,'fotos');fs.rmSync(tmp,{recursive:true,force:true});fs.mkdirSync(tmp);const F=x.fonte,prep=(y,vem)=>nav.js(`preparar(${JSON.stringify(y.c)},${JSON.stringify({...y.op,fonte:y.fonte,vem})})`);
   const vem=x.vem?(await prep(x.vem)).pessoa:null;
   const r=await prep(x,vem),G0=vem??r.de,move=r.move,ruins=r.falhas.map(f=>`${x.s.nome}, cena ${x.id}: ${f}`);ritmo.push(...r.ritmo.map(f=>`${x.s.nome}, cena ${x.id}: ${f}`));if(telas)relato.push(`${x.s.nome} ${x.id}: ${x.c.modo??'animada'}, letra ${r.letra} | ${r.textos}`);
   // foto parada: a mesma montagem do vídeo, num só instante
   const tira=async(t,arq)=>{if(!r.pessoa)return nav.foto(arq);const pg=path.join(tmp,'pagina.png');await nav.foto(pg);await ff(['-i',pg,...entrada(F,x.t0+t,1),'-filter_complex',`${pessoa(r.pessoa,G0,F,{W,H,esc,zoom:x.zoom,t,move})}[fundo];[0:v]format=gbrap[pg];[fundo][pg]overlay=format=gbrp,format=rgb24[v]`,'-map','[v]','-frames:v',1,arq])};
   if(telas&&op('momentos')){probl.push(...ruins);for(const t of op('momentos').split(',').map(Number))if(t<x.c.dur){nt++;await nav.js(`desenhar(${t})`);await tira(t,path.join(dirTelas,`${x.s.nome}-${x.id}-t${t.toFixed(2).padStart(5,'0')}.png`))}continue}
   if(tem('conferir')){probl.push(...ruins);console.log(`${x.s.nome} ${x.id}: ${x.c.modo??'animada'}, letra ${r.letra}`);continue}
   if(telas){nt++;probl.push(...ruins);await nav.js(`desenhar(1e9),$('legenda').style.visibility='',legenda(C.legenda[0]?.texto??'')`);await tira(x.c.dur,path.join(dirTelas,`${x.s.nome}-${x.id}${op('tela-cheia')?'-'+CHEIA:''}.png`));console.log(`${x.s.nome} ${x.id}: letra ${r.letra}${NUVEM?'':' | '+r.textos}`);continue}
   let ant;const fotos=[];for(let q=0;q<x.quadros;q++){folga();const s=await nav.js(`desenhar(${q/FPS})`);if(s===ant){fotos.at(-1).n++;continue}ant=s;const f=`f${q}.png`;fotos.push({f,n:1});await nav.foto(path.join(tmp,f))}
   const tf=seg(t0),lista=path.join(tmp,'lista.txt'),par=x.arq.replace('.mp4','.parte.mp4');fs.writeFileSync(lista,'ffconcat version 1.0\n'+fotos.map(y=>`file ${y.f}\nduration ${(y.n/FPS).toFixed(6)}\n`).join('')+`file ${fotos.at(-1).f}\n`);
   const ent=['-f','concat','-safe',0,'-i',lista],n=x.quadros,K=Math.round(.2*FPS),[a,b]=x.desfoque;let fc;
   // troca entre o apresentador e a animação: desfoque de 0,2 s de cada lado. Selo, legenda e título fixo não desfocam
   const troca=(de,para,[ry,rh])=>{if(!a&&!b)return`;[${de}]null[${para}]`;const on=[a&&`lt(n,${K})`,b&&`gte(n,${n-K})`].filter(Boolean).join('+'),forca=`clip(${[a&&`(${K}-N)/${K}`,b&&`(N-${n-K-1})/${K}`].filter(Boolean).reduce((p,q)=>`max(${p},${q})`)},0,1)`,zona=`crop=${W*esc}:${rh}:0:${ry}`;
    return`;[${de}]split=3[fica][p0][q0];[p0]${zona}[p];[q0]${zona},gblur=sigma=${26*Q.escala}:steps=2:enable='${on}'[g];[p][g]blend=all_expr='A*(1-${forca})+B*${forca}':enable='${on}'[zz];[fica][zz]overlay=0:${ry}:format=yuv420[${para}]`},yuv='scale=out_color_matrix=bt709:out_range=tv,format=yuv420p';
   if(r.pessoa){ent.push(...entrada(F,x.t0,x.c.dur+.5));
    fc=`${pessoa(r.pessoa,G0,F,{W,H,esc,zoom:x.zoom,t:0,move})},${yuv}[y0]${troca('y0','y1',[0,H*esc])};[0:v]fps=${FPS},format=gbrap,scale=out_color_matrix=bt709:out_range=tv,format=yuva444p[pg];[y1][pg]overlay=format=yuv420:eof_action=repeat[v]`}
   else fc=`[0:v]fps=${FPS},format=gbrp,${yuv}[y0]${troca('y0','v',(formato==='deitado'?[0,886]:[480,946]).map(z=>2*Math.round(z*esc/2)))}`;
   await ff(['-filter_complex_threads',LINHAS||0,...ent,'-filter_complex',fc,'-map','[v]','-frames:v',n,'-r',FPS,'-c:v','libx264','-threads',LINHAS,'-preset','medium','-crf',Q.crf,'-bf',0,'-colorspace','bt709','-color_primaries','bt709','-color_trc','bt709','-video_track_timescale',15360,par]);
   const feitos=+sonda(par,'stream=nb_frames','v:0');if(feitos!==n)throw Error(`cena ${x.id}: ${feitos} quadros, esperava ${n}`);
   const pre=`${x.s.nome}-${x.id}-`;for(const f of fs.readdirSync(pasta))if(f.startsWith(pre)&&!f.endsWith('.parte.mp4'))fs.rmSync(path.join(pasta,f));
   if(ruins.length)fs.writeFileSync(x.arq+'.txt',ruins.join('\n'));fs.renameSync(par,x.arq);nq+=n;nf+=fotos.length;
   console.log(`${x.s.nome} ${x.id}: ${n} quadros, ${fotos.length} fotos, ${tf} s nas fotos, ${seg(t0)} s no total; livre ${Math.round(livre())} MB`)}}
 if(nav){await nav.fechar();nav=null}
 if(tem('telas')&&!tem('conferir')){if(!nt)throw conteudo('nenhuma foto: os momentos pedidos passam do fim das cenas');console.log(`Fotos: ${nt}`)}
 // 4. Juntar cada saída com a voz de cada trecho (ou silêncio)
 const resultado=[];if(!telas&&!grupo)for(const s of saidas){for(const x of s.cenas)if(fs.existsSync(x.arq+'.txt'))probl.push(...fs.readFileSync(x.arq+'.txt','utf8').split('\n'));
  const lista=path.join(pasta,`juntar-${s.nome}.txt`),par=s.arq.replace('.mp4','.parte.mp4'),dur=s.quadros/FPS,t=Date.now();fs.writeFileSync(lista,s.cenas.map(x=>`file ${path.basename(x.arq)}\n`).join(''));
  const tr=[];for(const x of s.cenas){const X=partes[x.p-1],u=tr.at(-1);if(u&&u.p===x.p&&u.n+1===x.n){u.d+=x.quadros;u.n=x.n}else tr.push({p:x.p,n:x.n,t0:x.t0,d:x.quadros,X})}
  const ent=[],comVoz=tr.some(x=>x.X?.voz);let fc='',i=1;tr.forEach((x,k)=>{const d=(x.d/FPS).toFixed(6);if(x.X?.voz){ent.push('-i',x.X.voz);fc+=`[${i++}:a:0]atrim=start=${x.t0.toFixed(6)}:duration=${d},asetpts=PTS-STARTPTS,aresample=48000,aformat=sample_fmts=fltp:channel_layouts=stereo,volume=${x.X.volume}dB,afade=t=in:d=0.01,apad=whole_dur=${d},atrim=duration=${d},afade=t=out:st=${(x.d/FPS-.01).toFixed(6)}:d=0.01[a${k}];`}else fc+=`anullsrc=r=48000:cl=stereo,atrim=duration=${d},aformat=sample_fmts=fltp[a${k}];`});
  fc+=tr.map((_,k)=>`[a${k}]`).join('')+`concat=n=${tr.length}:v=0:a=1${comVoz?',alimiter=limit=0.8:attack=5:release=60:level=0:latency=1':''}[a]`;
  await ff(['-f','concat','-safe',0,'-i',lista,...ent,'-filter_complex',fc,'-map','0:v','-map','[a]','-c:v','copy','-c:a','aac','-b:a','192k','-threads',LINHAS,'-movflags','+faststart',par]);
  const vf=verificar(par,dur,comVoz?undefined:-1000);if(vf.erros.length)throw conteudo('vídeo com defeito: '+vf.erros.join('; '));fs.renameSync(par,s.arq);
  if(NUVEM){resultado.push({nome:s.nome,video:path.basename(s.arq),segundos:dur,sha256:createHash('sha256').update(fs.readFileSync(s.arq)).digest('hex')});fs.writeFileSync(perto('resultado.json'),JSON.stringify(resultado))}
  console.log(`Pronto: ${s.arq} (${vf.resumo}; juntar ${seg(t)} s${comVoz?'':'; SEM VOZ'})`)}
 console.log(`Novos: ${nq} quadros, ${nf} fotos`)}
}catch(x){erro=x;console.log(semFrase('ERRO: '+x.message))}
finally{if(nav)await nav.fechar()}
// só com o trabalho inteiro ou com erro de conteúdo: se a máquina falhou, não há relatório e a geração se repete
if(dirRelato&&(!erro||erro.conteudo))fs.writeFileSync(path.join(dirRelato,'relatorio.txt'),[...(erro?['ERRO: '+erro.message]:[]),...[...new Set(probl)].map(p=>'CONFERIR: '+p),...[...new Set(ritmo)].map(p=>'RITMO: '+p),...(erro||probl.length?[]:['Nada a conferir.']),'',...relato].join('\n')+'\n');
for(const p of new Set(ritmo))console.log(semFrase('RITMO (menos de 3 s, não impede o vídeo): '+p));
if(op('grupo')&&!erro&&probl.length){for(const p of new Set(probl))console.log(semFrase('Aviso, a conferir na hora de juntar: '+p));probl.length=0}
for(const p of new Set(probl))console.log(semFrase('CONFERIR: '+p));
console.log(`Tempo total ${seg(inicio)} s; memória livre: ${Math.round(memoria.antes)} MB antes, ${Math.round(memoria.minimo)} MB no pior momento`);
process.exit(probl.length||erro?.conteudo?3:erro?1:0);
