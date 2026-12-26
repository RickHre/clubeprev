// Vídeo longo em partes. Uso: node molde/longo.mjs molde/reserva.json <saídas> [--final] [--telas] [--checar] [--cenas=2.6-2.13]
// Saídas: inteiro (deitado), parte-1 a parte-4 (em pé, TikTok), short-<nome> (em pé), partes, shorts ou tudo.
// --cenas=2.6-2.13: só um trecho de "inteiro" ou "parte-2". --telas: uma foto de cada cena. --checar: só confere textos e tempos.
// --grupo=2/4: só gera as cenas da 2ª de 4 tarefas, sem juntar (no GitHub). --lista: com --checar, mostra os vídeos em uma linha de JSON.
// --momentos=0.5,2,4: com --telas, fotos desses segundos de cada cena, em vez de uma só com tudo no lugar.
// --sem-animacao: usa as telas no lugar dos desenhos em movimento ("animacoes" na configuração).
// Saída do programa: 0 = certo; 1 = falha da máquina, dá para repetir; 3 = erro de conteúdo.
import {createHash} from 'node:crypto';import fs from 'node:fs';import path from 'node:path';import {pathToFileURL} from 'node:url';
import {preparar,ff,sonda,navegador,folga,memoria,livre,seg,LINHAS} from './motor.mjs';import {tempos,blocos} from './fala.mjs';import {verificar} from './verificar.mjs';
const inicio=Date.now(),aqui=import.meta.dirname,args=process.argv.slice(2),op=n=>args.find(a=>a.startsWith(`--${n}=`))?.slice(n.length+3),tem=n=>args.includes('--'+n);
const NUVEM=process.env.GITHUB_ACTIONS==='true',semFrase=m=>NUVEM?m.replace(/«[^»]*»/gs,'«texto»'):m,conteudo=m=>Object.assign(Error(m),{conteudo:true});
const probl=[],ritmo=[];let nav,erro;
const TELA={deitado:[1920,1080],em_pe:[1080,1920]};
try{
 const arq=path.resolve(args.find(a=>a.endsWith('.json'))??'');if(!fs.statSync(arq,{throwIfNoEntry:false})?.isFile())throw conteudo('diga o arquivo de configuração (.json)');
 const P=JSON.parse(fs.readFileSync(arq,'utf8')),perto=f=>path.resolve(path.dirname(arq),f),FINAL=tem('final'),Q={quadros:15,crf:21,escala:.5,...P.rascunho,...(FINAL?{quadros:30,crf:18,escala:1}:{})},FPS=Q.quadros;
 const D0=JSON.parse(fs.readFileSync(perto(P.textos),'utf8')),D=JSON.parse(JSON.stringify(D0),(k,v)=>typeof v==='string'&&k!=='_como_usar'?v.replace(/\{(\w+)\}/g,(_,n)=>{if(!(n in (D0.variaveis??{})))throw conteudo('falta a variável: '+n);return D0.variaveis[n]}):v);
 const sha=b=>createHash('sha1').update(b).digest('hex'),foto=path.resolve(perto(P.raiz??'.'),D.foto),dimFoto=sonda(foto,'stream=width,height','v:0').split(',').map(Number);
 const FOTO={arq:foto,img:pathToFileURL(foto).href,w:dimFoto[0],h:dimFoto[1],rosto:D.rosto_na_foto,area:P.area_da_foto??[0,0,...dimFoto],marca:sha(fs.readFileSync(foto))};

 // 1. Tempos de cada parte: estimados ou tirados da gravação
 const saidas=(()=>{const n=D.partes.length,L=[],pedidas=args.filter(a=>!a.startsWith('--')&&!a.endsWith('.json')),todos=(p)=>D.partes[p-1].cenas.map((_,i)=>[p,i+1]);
  L.push({nome:'inteiro',formato:'deitado',itens:D.partes.flatMap((_,p)=>todos(p+1))});D.partes.forEach((x,p)=>L.push({nome:'parte-'+(p+1),formato:'em_pe',topo:{parte:x.tiktok},itens:todos(p+1)}));
  for(const s of D.shorts??P.shorts??[]){if(!/^[a-z0-9-]{1,40}$/.test(s.nome))throw conteudo('nome de short: só letras minúsculas, números e hífen: '+s.nome);L.push({nome:'short-'+s.nome,formato:'em_pe',topo:{pergunta:s.pergunta},convite:s.convite,muda:s.muda,itens:s.cenas.flatMap(x=>faixa(x))})}
  const quer=x=>pedidas.some(p=>p==='tudo'||p===x.nome||p==='partes'&&x.nome.startsWith('parte-')||p==='shorts'&&x.nome.startsWith('short-'));
  for(const p of pedidas)if(!['tudo','partes','shorts'].includes(p)&&!L.some(x=>x.nome===p))throw conteudo(`não existe a saída "${p}". Existem: ${L.map(x=>x.nome).join(', ')}`);
  const r=L.filter(quer);if(!r.length)throw conteudo('diga o que gerar: inteiro, partes, shorts, tudo ou um nome');return r;
  function faixa(x){const m=/^(\d+)\.(\d+)(?:-(\d+)\.(\d+))?$/.exec(x);if(!m)throw conteudo('cena mal escrita: '+x);const t=D.partes.flatMap((_,p)=>todos(p+1)),i=t.findIndex(([p,c])=>p==m[1]&&c==m[2]),j=m[3]?t.findIndex(([p,c])=>p==m[3]&&c==m[4]):i;if(i<0||j<i)throw conteudo('cena que não existe: '+x);return t.slice(i,j+1)}
 })();
 const trecho=op('cenas'),usadas=new Set(saidas.flatMap(s=>s.itens.map(([p])=>p)));
 const partes=D.partes.map((parte,i)=>{if(!usadas.has(i+1))return;const falas=parte.cenas.map(c=>c.fala),g=P.gravacoes?.[i],a=g&&perto(g.arquivo);
  if(falas.some(f=>!f))throw conteudo(`parte ${i+1}: falta a fala de uma cena`);
  const t=tempos(falas,{segundos:parte.cenas.map(c=>c.segundos),voz:a,marcas:g?.marcas,pausaFinal:P.pausa_final??1});for(const m of t.avisos)probl.push(`parte ${i+1}: ${m}`);
  const total=Math.round(t.duracao*FPS),q=[...t.inicio.map(s=>Math.round(s*FPS)),total];let F=FOTO,marca='';
  if(a){marca=sha(fs.readFileSync(a));const v=sonda(a,'stream=width,height','v:0');if(v){const[w,h]=v.split(',').map(Number);if(!g.rosto)throw conteudo(`parte ${i+1}: diga onde está o rosto na gravação ("rosto": [x, y, largura, altura])`);if(!g.area)throw conteudo(`parte ${i+1}: diga a área da gravação que pode aparecer ("area": [x, y, largura, altura]), para o quadro da parede ficar de fora. Sem nada a esconder: [0, 0, ${w}, ${h}]`);F={arq:a,video:true,w,h,rosto:g.rosto,area:g.area,marca}}}
  return{t,q,F,voz:a,marcaVoz:marca,volume:g?.volume_db??0,cenas:parte.cenas}});

 // 2. Cada cena de cada saída, com tudo em relação ao começo dela: mudar uma parte não refaz as outras
 const base=sha(Buffer.concat(['longo.html','letra/Montserrat-wght.ttf'].map(f=>fs.readFileSync(path.join(aqui,f)))))+JSON.stringify([Q,D.tabelas??{}]),pasta=perto(`trabalho/${P.saida}-${FINAL?'final':'leve'}`),id=(p,c)=>`${p}.${String(c).padStart(2,'0')}`;
 const ANIMA=!!P.animacoes?.ligadas&&!tem('sem-animacao'),DESENHOS=ANIMA?sha(fs.readFileSync(path.join(aqui,'desenhos.js'))).slice(0,8):'';
 const montar=(p,n,formato,muda)=>{const X=partes[p-1],bruto=X.cenas[n-1],{em_pe,fala,segundos,entradas,...resto}=bruto,c={...resto,...(formato==='em_pe'?em_pe:{}),...muda},ent=muda?.entradas??{...entradas,...(formato==='em_pe'?em_pe?.entradas:{})};delete c.entradas;
  const q0=X.q[n-1],dq=X.q[n]-q0,t0=q0/FPS,r=x=>+Math.max(0,x-t0).toFixed(3);c.dur=dq/FPS;c.t={};
  for(const k in ent){const v=ent[k];if(k==='titulo'&&c.titulo==='')continue; // título tirado só neste formato
   if(v==='nunca')c.t[k]=null;else if(typeof v==='number')c.t[k]=v;else{const i=fala.toLowerCase().indexOf(v.toLowerCase());if(i<0)throw conteudo(`cena ${id(p,n)}: «${v}» não está na fala`);c.t[k]=r(X.t.comeca(n-1,i)-.1)}}
  const an=ANIMA&&P.animacoes.cenas[p+'.'+n];if(an){const m={};for(const[k,v]of Object.entries(an.momentos)){const i=fala.toLowerCase().indexOf(v.toLowerCase());if(i<0)throw conteudo(`animação da cena ${id(p,n)}: «${v}» não está na fala`);m[k]=r(X.t.comeca(n-1,i)-.1)}
   Object.assign(c,{peca:'animacao',desenho:an.desenho,ato:an.ato,momentos:m,versao:DESENHOS});if(c.entra==='desliza')delete c.entra}
  c.legenda=blocos(fala,formato==='em_pe'?40:84).map(b=>({texto:b.texto,de:r(X.t.comeca(n-1,b.a)),ate:r(X.t.acaba(n-1,b.b))}));if(c.legenda[0].de<.3)c.legenda[0].de=0;
  if(c.rosto&&!['centro','perto'].includes(c.rosto))throw conteudo(`cena ${id(p,n)}: rosto deve ser "centro" ou "perto"`);
  return{id:id(p,n),p,n,c,quadros:dq,t0,fonte:c.rosto?X.F:null}};
 for(const s of saidas){const leg=P.legenda?.[s.formato]??true;let L=s.itens.map(([p,n])=>montar(p,n,s.formato,s.muda?.[p+'.'+n]));for(const k in s.muda??{})if(!s.itens.some(([p,n])=>p+'.'+n===k))throw conteudo(`${s.nome}: "muda" fala da cena ${k}, que não está no short`);
  L.forEach((x,i)=>{const a=L[i-1],b=L[i+1];x.op={formato:s.formato,topo:s.topo,legenda:leg,continua:b?.c.entra==='nada'};x.desfoque=[!!a&&!!a.c.rosto!==!!x.c.rosto,!!b&&!!b.c.rosto!==!!x.c.rosto]});
  // cena que continua a anterior com o mesmo rosto: o zoom segue de onde estava
  for(let i=0;i<L.length;){let j=i+1;while(L[i].c.rosto&&L[j]?.c.entra==='nada'&&L[j].c.rosto===L[i].c.rosto)j++;let q=0;const tot=L.slice(i,j).reduce((a,x)=>a+x.quadros,0);for(;i<j;i++){L[i].zoom=[q,tot-1];q+=L[i].quadros}}
  if(s.convite)L.at(-1).op.convite=s.convite;
  if(trecho&&!s.nome.startsWith('short-')){const[a,b=a]=trecho.split('-').map(x=>{const[p,n]=x.split('.');return id(p,n)}),i=L.findIndex(x=>x.id===a),j=L.findIndex(x=>x.id===b);if(i<0||j<i)throw conteudo(`o trecho ${trecho} não existe em ${s.nome}`);L=L.slice(i,j+1);s.nomeArq=`${s.nome}-cenas-${trecho}`}
  for(const x of L){x.arq=path.join(pasta,`${s.nome}-${x.id}-${sha(base+JSON.stringify([x.c,x.op,x.quadros,x.desfoque,x.fonte&&[x.fonte.marca,x.fonte.rosto,x.fonte.area,x.fonte.video?x.t0:0,x.zoom]])).slice(0,8)}.mp4`)}
  s.cenas=L;s.quadros=L.reduce((a,x)=>a+x.quadros,0);s.arq=perto(`${P.saida}-${s.nomeArq??s.nome}${tem('sem-animacao')?'-sem-animacao':''}${FINAL?'-final':''}.mp4`)}
 const total=saidas.reduce((a,s)=>a+s.quadros,0)/FPS;for(const s of saidas)console.log(`${s.nome}: ${s.cenas.length} cenas, ${(s.quadros/FPS).toFixed(1)} s, ${TELA[s.formato].map(v=>v*Q.escala).join('x')}; prontas ${s.cenas.filter(x=>fs.existsSync(x.arq)).length}`);
 // Divisão em tarefas: sempre a mesma, não importa o que já está pronto. As cenas mais longas primeiro, cada uma para a tarefa mais folgada.
 const grupo=op('grupo'),[gk,gn]=(/^([1-9])\/([1-9])$/.exec(grupo??'1/1')??[]).slice(1).map(Number);if(!gk||gk>gn)throw conteudo('grupo mal escrito: '+grupo);
 const carga=Array(gn).fill(0);for(const x of saidas.flatMap(s=>s.cenas).sort((a,b)=>b.quadros-a.quadros)){x.grupo=carga.indexOf(Math.min(...carga));carga[x.grupo]+=x.quadros}
 if(grupo)console.log(`Tarefa ${gk} de ${gn}: ${saidas.flatMap(s=>s.cenas).filter(x=>x.grupo===gk-1).length} cenas, ${(carga[gk-1]/FPS).toFixed(1)} s`);
 if(tem('tempos'))for(const s of saidas)for(const x of s.cenas)console.log(`${x.id} começa ${x.t0.toFixed(2)} dura ${x.c.dur.toFixed(2)} ${JSON.stringify(x.c.t)} ${path.basename(x.arq)}`);
 if(tem('lista'))console.log(JSON.stringify(saidas.map(s=>({nome:s.nome,destino:s.arq,segundos:s.quadros/FPS,semVoz:!s.itens.some(([p])=>partes[p-1].voz)}))));
 if(!tem('checar')){
 // 3. Gerar as cenas que faltam
 fs.mkdirSync(pasta,{recursive:true});preparar();const telas=tem('telas'),dirTelas=perto(`telas-${P.saida}`);if(telas)fs.mkdirSync(dirTelas,{recursive:true});
 let nq=0,nf=0;
 for(const formato of['deitado','em_pe']){const fazer=saidas.filter(s=>s.formato===formato).flatMap(s=>s.cenas.filter(x=>x.grupo===gk-1&&(telas||!fs.existsSync(x.arq))).map(x=>({...x,s})));if(!fazer.length)continue;
  nav??=await navegador(pathToFileURL(path.join(aqui,'longo.html')).href);const[W,H]=TELA[formato],esc=telas?(+op('escala')||.5):Q.escala;await nav.tela(W,H,esc);
  const gerais=await nav.js(`iniciar(${JSON.stringify({formato,tabelas:D.tabelas??{}})})`);if(gerais.length)throw conteudo(gerais.join('; '));
  for(const x of fazer){const t0=Date.now(),tmp=path.join(nav.perfil,'fotos');fs.rmSync(tmp,{recursive:true,force:true});fs.mkdirSync(tmp);let F=x.fonte;
   if(F?.video){const jpg=path.join(tmp,'rosto.png');await ff(['-ss',Math.min(x.t0+x.c.dur/2),'-i',F.arq,'-frames:v',1,jpg]);F={...F,img:pathToFileURL(jpg).href}}
   const r=await nav.js(`preparar(${JSON.stringify(x.c)},${JSON.stringify({...x.op,fonte:F})})`),ruins=r.falhas.map(f=>`${x.s.nome}, cena ${x.id}: ${f}`);ritmo.push(...r.ritmo.map(f=>`${x.s.nome}, cena ${x.id}: ${f}`));
   if(telas&&op('momentos')){probl.push(...ruins);for(const t of op('momentos').split(',').map(Number))if(t<x.c.dur){await nav.js(`desenhar(${t})`);await nav.foto(path.join(dirTelas,`${x.s.nome}-${x.id}-t${t.toFixed(2).padStart(5,'0')}.png`))}continue}
   if(telas){probl.push(...ruins);await nav.js(`desenhar(1e9),$('legenda').style.visibility='',legenda(C.legenda[0]?.texto??'')`);await nav.foto(path.join(dirTelas,`${x.s.nome}-${x.id}.png`));console.log(`${x.s.nome} ${x.id}: letra ${r.letra}${NUVEM?'':' | '+r.textos}`);continue}
   let ant;const fotos=[];for(let q=0;q<x.quadros;q++){folga();const s=await nav.js(`desenhar(${q/FPS})`);if(s===ant){fotos.at(-1).n++;continue}ant=s;const f=`f${q}.png`;fotos.push({f,n:1});await nav.foto(path.join(tmp,f))}
   const tf=seg(t0),lista=path.join(tmp,'lista.txt'),par=x.arq.replace('.mp4','.parte.mp4');fs.writeFileSync(lista,'ffconcat version 1.0\n'+fotos.map(y=>`file ${y.f}\nduration ${(y.n/FPS).toFixed(6)}\n`).join('')+`file ${fotos.at(-1).f}\n`);
   const ent=['-f','concat','-safe',0,'-i',lista];let fc=`[0:v]fps=${FPS},format=gbrp[v0]`,v='v0';
   if(r.janela){ // rosto por cima da tela, com cantos redondos e zoom lento
    const j=r.janela,par2=n=>Math.round(n/2)*2,w=par2(j.w*esc),h=par2(j.h*esc),X=Math.round(j.x*esc),Y=Math.round(j.y*esc),k=j.recorte,raio=Math.round(36*esc),z=`(1+0.06*min((on+${x.zoom[0]})/${Math.max(1,x.zoom[1])},1))`,cx=w/2,cy=(h*.42).toFixed(1);
    const anda=d=>d?`+${(d*esc).toFixed(3)}*pow(1-clip((n/${FPS}-${j.move.t})/${j.move.d},0,1),3)`:'';
    if(F.video)ent.push('-ss',x.t0.toFixed(4),'-t',(x.c.dur+.5).toFixed(3),'-i',F.arq);else ent.push('-i',F.arq);
    const corte=`crop=${Math.round(k.w)}:${Math.round(k.h)}:${Math.round(k.x)}:${Math.round(k.y)}:exact=1,scale=${w}:${h}:flags=lanczos`;
    fc+=`;[1:v]${F.video?`fps=${FPS}:start_time=0,${corte},tpad=stop=-1:stop_mode=clone`:`${corte},loop=loop=-1:size=1,setpts=N/${FPS}/TB,fps=${FPS}`},setsar=1,format=gbrp,perspective=eval=frame:interpolation=cubic:x0='${cx}-${cx}/${z}':y0='${cy}-${cy}/${z}':x1='${cx}+${cx}/${z}':y1='${cy}-${cy}/${z}':x2='${cx}-${cx}/${z}':y2='${cy}+(${h}-${cy})/${z}':x3='${cx}+${cx}/${z}':y3='${cy}+(${h}-${cy})/${z}'[r]`
     +`;color=white:s=${w}x${h}:r=${FPS}:d=0.1,format=gray,geq=lum='255*clip(${raio}+0.5-hypot(max(0\\,max(${raio}-X-0.5\\,X+0.5-(${w}-${raio})))\\,max(0\\,max(${raio}-Y-0.5\\,Y+0.5-(${h}-${raio}))))\\,0\\,1)',trim=end_frame=1,loop=loop=-1:size=1,setpts=N/${FPS}/TB[m];[r][m]alphamerge[rm];[v0][rm]overlay=x='${X}${anda(j.move?.dx)}':y='${Y}${anda(j.move?.dy)}':format=gbrp:shortest=0:eof_action=repeat[v1]`;v='v1'}
   fc+=`;[${v}]scale=out_color_matrix=bt709:out_range=tv,format=yuv420p[y0]`;v='y0';
   const K=Math.round(.2*FPS),n=x.quadros,[a,b]=x.desfoque;if(a||b){const on=[a&&`lt(n,${K})`,b&&`gte(n,${n-K})`].filter(Boolean).join('+'),forca=`clip(${[a&&`(${K}-N)/${K}`,b&&`(N-${n-K-1})/${K}`].filter(Boolean).reduce((p,q)=>`max(${p},${q})`)},0,1)`;
    const[ry,rh]=(formato==='deitado'?[0,886]:[480,946]).map(z=>2*Math.round(z*esc/2)),zona=`crop=${W*esc}:${rh}:0:${ry}`;
    fc+=`;[y0]split=3[fica][p0][q0];[p0]${zona}[p];[q0]${zona},gblur=sigma=${26*Q.escala}:steps=2:enable='${on}'[g];[p][g]blend=all_expr='A*(1-${forca})+B*${forca}':enable='${on}'[zz];[fica][zz]overlay=0:${ry}:format=yuv420[y1]`;v='y1'}
   await ff(['-filter_complex_threads',LINHAS||0,...ent,'-filter_complex',fc,'-map',`[${v}]`,'-frames:v',n,'-r',FPS,'-c:v','libx264','-threads',LINHAS,'-preset','medium','-crf',Q.crf,'-bf',0,'-colorspace','bt709','-color_primaries','bt709','-color_trc','bt709','-video_track_timescale',15360,par]);
   const feitos=+sonda(par,'stream=nb_frames','v:0');if(feitos!==n)throw Error(`cena ${x.id}: ${feitos} quadros, esperava ${n}`);
   const pre=`${x.s.nome}-${x.id}-`;for(const f of fs.readdirSync(pasta))if(f.startsWith(pre)&&!f.endsWith('.parte.mp4'))fs.rmSync(path.join(pasta,f));
   if(ruins.length)fs.writeFileSync(x.arq+'.txt',ruins.join('\n'));fs.renameSync(par,x.arq);nq+=n;nf+=fotos.length;
   console.log(`${x.s.nome} ${x.id}: ${n} quadros, ${fotos.length} fotos, ${tf} s nas fotos, ${seg(t0)} s no total; livre ${Math.round(livre())} MB`)}}
 if(nav){await nav.fechar();nav=null}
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
for(const p of new Set(ritmo))console.log(semFrase('RITMO (menos de 3 s, não impede o vídeo): '+p));
if(op('grupo')&&!erro&&probl.length){for(const p of new Set(probl))console.log(semFrase('Aviso, a conferir na hora de juntar: '+p));probl.length=0}
for(const p of new Set(probl))console.log(semFrase('CONFERIR: '+p));
console.log(`Tempo total ${seg(inicio)} s; memória livre: ${Math.round(memoria.antes)} MB antes, ${Math.round(memoria.minimo)} MB no pior momento`);
process.exit(probl.length||erro?.conteudo?3:erro?1:0);
