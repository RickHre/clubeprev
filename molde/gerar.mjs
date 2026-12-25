// Uso: node molde/gerar.mjs config.json [números das cenas] [--telas] [--final] [--trecho=nome]
// --final: 1080x1920, 30 quadros por segundo. --trecho=nome: junta só as cenas pedidas (seguidas), com a parte delas da voz, em molde/nome.mp4
// --checar: só lê e confere a configuração, sem abrir o navegador nem gerar nada.
// No GitHub (registros públicos), as frases dos vídeos não aparecem nas mensagens.
// Funciona no Windows (Edge) e no Linux do GitHub Actions (Chrome). Prioridade baixa, limite de memória e espera por outra geração: só no Windows.
// Saída: 0 = certo; 1 = falha da máquina, dá para repetir; 3 = erro do conteúdo (CONFERIR, erro na tela, vídeo com defeito), repetir não resolve.
// Gera cena por cena (só as que mudaram) e junta com a voz. --telas: só uma foto de cada cena completa.
import {spawn,execFileSync} from 'node:child_process';import {once} from 'node:events';import {createHash} from 'node:crypto';
import fs from 'node:fs';import os from 'node:os';import path from 'node:path';import {pathToFileURL} from 'node:url';import {verificar} from './verificar.mjs';
const NUVEM=process.env.GITHUB_ACTIONS==='true',semFrase=m=>NUVEM?m.replace(/«[^»]*»/gs,'«texto»'):m;
const WIN=process.platform==='win32',LINHAS=WIN?2:0; // 0 = o ffmpeg usa todos os núcleos
const aqui=import.meta.dirname,args=process.argv.slice(2),arq=path.resolve(args.find(a=>a.endsWith('.json'))??'');
if(!args.some(a=>a.endsWith('.json')))throw Error('diga o arquivo de configuração (.json)');
const P=JSON.parse(fs.readFileSync(arq,'utf8')),perto=f=>path.resolve(path.dirname(arq),f),soTelas=args.includes('--telas'),pedidas=args.filter(a=>/^\d+$/.test(a)).map(Number);
const FINAL=args.includes('--final'),trecho=args.find(a=>a.startsWith('--trecho='))?.slice(9);if(FINAL)Object.assign(P,{largura:1080,quadros:30,crf:18,saida:P.saida+'-final'});
if(trecho!==undefined&&(!/^[\w-]+$/.test(trecho)||!pedidas.length))throw Error('--trecho precisa de um nome simples e dos números das cenas');
const D=JSON.parse(fs.readFileSync(perto(P.textos),'utf8')),FPS=P.quadros,LARG=P.largura,ALT=LARG*16/9,LIMITE=700,MB=1048576;
const troca=x=>JSON.parse(JSON.stringify(x),(k,v)=>typeof v==='string'?v.replace(/\{(\w+)\}/g,(_,n)=>{if(!(n in D.variaveis))throw Error('Falta a variável: '+n);return D.variaveis[n]}):v);
const cenas=troca(D.cenas),foto=path.resolve(perto(P.raiz),D.foto),voz=perto(P.voz),saida=perto((trecho??P.saida)+'.mp4'),pasta=perto(`trabalho/${P.saida}`);
const duracao=+execFileSync('ffprobe',['-v','error','-show_entries','format=duration','-of','csv=p=0',voz]),total=Math.ceil(duracao*FPS);
cenas.forEach((c,i)=>{c.n=i+1;c.de=i?c.legenda[0].inicio:0;c.ate=cenas[i+1]?.legenda[0].inicio??duracao});
cenas.forEach((c,i)=>{c.q0=Math.round(c.de*FPS);c.q1=cenas[i+1]?Math.round(cenas[i+1].de*FPS):total});
// marca de cada cena: se nada mudou, o pedaço pronto é reaproveitado
for(const n of pedidas)if(!cenas[n-1])throw Error(`Não existe a cena ${n}: são ${cenas.length}`);
const usar=trecho?cenas.filter(c=>pedidas.includes(c.n)):cenas;if(usar.some((c,i)=>i&&c.n!==usar[i-1].n+1))throw Error('As cenas do trecho precisam ser seguidas');
const base=createHash('sha1');for(const f of [path.join(aqui,'molde.html'),path.join(aqui,'letra/Montserrat-wght.ttf'),foto])base.update(fs.readFileSync(f));base.update(JSON.stringify([D.pergunta_fixa,D.variaveis,D.rosto_na_foto,FPS,LARG,P.crf]));const bh=base.digest('hex');
for(const c of cenas)c.arquivo=path.join(pasta,`cena-${String(c.n).padStart(2,'0')}-${createHash('sha1').update(bh+JSON.stringify([c,P.entradas[c.n]])).digest('hex').slice(0,8)}.mp4`);
const fazer=cenas.filter(c=>(!pedidas.length||pedidas.includes(c.n))&&(soTelas||!fs.existsSync(c.arquivo)));

const NAVEGADOR=(WIN?['C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe','C:/Program Files/Microsoft/Edge/Application/msedge.exe']:['/usr/bin/google-chrome-stable','/usr/bin/google-chrome','/opt/google/chrome/chrome']).find(fs.existsSync);
if(args.includes('--checar')){
 for(const [n,e] of Object.entries(P.entradas))for(const [k,t] of Object.entries(e)){const c=cenas[n-1];if(!c||t<c.de||t>=c.ate)throw Error(`entrada fora do tempo da cena ${n}: ${k}`)}
 console.log(`Configuração lida: ${cenas.length} cenas, voz de ${duracao.toFixed(2)} s, ${LARG}x${ALT}, ${FPS} quadros por segundo`);
 console.log(`Vai gerar as cenas ${fazer.map(c=>c.n).join(', ')||'(nenhuma: todas prontas)'}; vídeo de ${((usar.at(-1).q1-usar[0].q0)/FPS).toFixed(2)} s em ${saida}`);
 console.log(`Sistema: ${process.platform}; navegador: ${NAVEGADOR??'NÃO ACHEI'}`);process.exit(0)}
fs.mkdirSync(pasta,{recursive:true});
if(WIN)os.setPriority(0,os.constants.priority.PRIORITY_BELOW_NORMAL); // Edge e ffmpeg herdam
const espera=ms=>new Promise(r=>setTimeout(r,ms)),livre=()=>os.freemem()/MB,seg=t=>((Date.now()-t)/1000).toFixed(1);
let minimo=livre(),parar=false;const antes=minimo,inicio=Date.now(),probl=[];
const vigia=setInterval(()=>{const m=livre();minimo=Math.min(minimo,m);if(WIN&&m<LIMITE)parar=true},500);
const folga=()=>{if(parar)throw Error(`Parei: memória livre abaixo de ${LIMITE} MB (${Math.round(minimo)} MB). O que ficou pronto está guardado; rode de novo para continuar.`)};
async function ff(a){const p=spawn('ffmpeg',['-v','error','-y',...a.map(String)],{stdio:['ignore','inherit','inherit']});const t=setInterval(()=>parar&&p.kill(),500);const [cod]=await once(p,'exit');clearInterval(t);folga();if(cod)throw Error('ffmpeg falhou: '+cod)}
const ocupado=()=>WIN&&+execFileSync('powershell',['-NoProfile','-Command',"@(Get-CimInstance Win32_Process | Where-Object { $_.Name -eq 'ffmpeg.exe' -or ($_.Name -eq 'msedge.exe' -and $_.CommandLine -like '*--headless*') }).Count"]);
let edge,perfil,erro;
try{
 if(ocupado())throw Error('Outra geração está rodando (ffmpeg ou Edge sem janela). Tente depois.');
 folga();
 if(fazer.length){
  perfil=fs.mkdtempSync(path.join(os.tmpdir(),'molde-'));
  if(!NAVEGADOR)throw Error(WIN?'Não achei o Microsoft Edge':'Não achei o Google Chrome');
  edge=spawn(NAVEGADOR,['--headless=new','--disable-gpu','--disable-extensions','--remote-debugging-port=0','--user-data-dir='+perfil,'--no-first-run','--hide-scrollbars','about:blank'],{stdio:'ignore'});
  let alvo;for(let i=0;i<300&&!alvo;i++){await espera(100);try{const porta=fs.readFileSync(path.join(perfil,'DevToolsActivePort'),'utf8').split('\n')[0];alvo=(await(await fetch(`http://127.0.0.1:${porta}/json`)).json()).find(x=>x.type==='page')}catch{}}
  if(!alvo)throw Error('O navegador não abriu');
  const ws=new WebSocket(alvo.webSocketDebuggerUrl);await once(ws,'open');let n=0;const fila=new Map(),eventos=new Map();
  ws.onclose=()=>{for(const[,b]of fila.values())b(Error('o navegador fechou'));fila.clear()};
  ws.onmessage=m=>{const r=JSON.parse(m.data);if(r.id){const[a,b]=fila.get(r.id);fila.delete(r.id);r.error?b(Error(r.error.message)):a(r.result)}else eventos.get(r.method)?.()};
  const cmd=(method,params={})=>new Promise((a,b)=>{fila.set(++n,[a,b]);ws.send(JSON.stringify({id:n,method,params}))});
  const js=async expression=>{const r=await cmd('Runtime.evaluate',{expression,awaitPromise:true,returnByValue:true});if(r.exceptionDetails)throw Object.assign(Error(r.exceptionDetails.exception?.description??'erro na tela'),{conteudo:true});return r.result.value};
  const fotografa=async f=>fs.writeFileSync(f,Buffer.from((await cmd('Page.captureScreenshot',{format:'png',optimizeForSpeed:true})).data,'base64'));
  await cmd('Page.enable');await cmd('Emulation.setDeviceMetricsOverride',{width:1080,height:1920,deviceScaleFactor:LARG/1080,mobile:false});
  const pronto=new Promise(r=>eventos.set('Page.loadEventFired',r));await cmd('Page.navigate',{url:pathToFileURL(path.join(aqui,'molde.html')).href});await pronto;
  const gerais=await js(`iniciar(${JSON.stringify({foto:pathToFileURL(foto).href,rosto:D.rosto_na_foto,pergunta:troca(D.pergunta_fixa)})})`);probl.push(...gerais);
  console.log(`Navegador aberto em ${seg(inicio)} s; memória livre ${Math.round(livre())} MB (antes ${Math.round(antes)})`);
  for(const c of fazer){const t0=Date.now(),r=await js(`preparar(${JSON.stringify(c)},${JSON.stringify(P.entradas[c.n]??{})})`);const ruins=[...gerais,...r.falhas.map(f=>`cena ${c.n}: ${f}`)];probl.push(...ruins);for(const m of r.menores)console.log(semFrase(`cena ${c.n}: letra diminuiu, ${m}`));
   if(soTelas){await js(`desenhar(1e9),$('legenda').style.visibility='',$('legenda').firstElementChild.textContent=C.legenda[0].texto`);await fotografa(path.join(pasta,`tela-${String(c.n).padStart(2,'0')}.png`));console.log(`cena ${c.n}: `+(NUVEM?'pronta':r.textos.join(' | ').replace(/\s+/g,' ')));continue}
   let ant;const fotos=[],tmp=path.join(perfil,'fotos');fs.mkdirSync(tmp);
   for(let q=c.q0;q<c.q1;q++){folga();const s=await js(`desenhar(${q/FPS})`);if(s===ant){fotos.at(-1).n++;continue}ant=s;const f=`f${q}.png`;fotos.push({f,n:1});await fotografa(path.join(tmp,f))}
   const lista=path.join(tmp,'lista.txt'),parte=c.arquivo.replace('.mp4','.parte.mp4'),q=c.q1-c.q0,tf=seg(t0);
   fs.writeFileSync(lista,'ffconcat version 1.0\n'+fotos.map(x=>`file ${x.f}\nduration ${(x.n/FPS).toFixed(6)}\n`).join('')+`file ${fotos.at(-1).f}\n`);
   await ff(['-filter_threads',1,'-threads',1,'-f','concat','-safe',0,'-i',lista,'-vf',`fps=${FPS},scale=out_color_matrix=bt709:out_range=tv,format=yuv420p`,'-frames:v',q,'-c:v','libx264','-threads',LINHAS,'-preset','medium','-crf',P.crf,'-bf',0,'-colorspace','bt709','-color_primaries','bt709','-color_trc','bt709','-video_track_timescale',15360,parte]);
   const feitos=+execFileSync('ffprobe',['-v','error','-select_streams','v','-show_entries','stream=nb_frames','-of','csv=p=0',parte]);if(feitos!==q)throw Error(`cena ${c.n}: ${feitos} quadros, esperava ${q}`);
   for(const v of fs.readdirSync(pasta))if(v.startsWith(path.basename(c.arquivo).slice(0,8))&&/\.(mp4|txt)$/.test(v)&&!v.endsWith('.parte.mp4'))fs.rmSync(path.join(pasta,v));
   if(ruins.length)fs.writeFileSync(c.arquivo+'.txt',ruins.join('\n')); // o aviso volta quando o pedaço é reaproveitado
   fs.renameSync(parte,c.arquivo);fs.rmSync(tmp,{recursive:true,force:true});
   console.log(`cena ${c.n}: ${q} quadros, ${fotos.length} fotos, ${tf} s nas fotos, ${seg(t0)} s no total; livre ${Math.round(livre())} MB`)}
  cmd('Browser.close').catch(()=>{});await Promise.race([once(edge,'exit'),espera(5000)]);
 }
 if(!soTelas)for(const c of cenas)if(fs.existsSync(c.arquivo)&&fs.existsSync(c.arquivo+'.txt'))probl.push(...fs.readFileSync(c.arquivo+'.txt','utf8').split('\n'));
 const faltam=usar.filter(c=>!fs.existsSync(c.arquivo)).map(c=>c.n);
 if(soTelas);else if(faltam.length)console.log('Ainda faltam as cenas: '+faltam.join(', '));
 else{const lista=path.join(pasta,'juntar.txt'),parte=saida.replace('.mp4','.parte.mp4'),t=Date.now();fs.writeFileSync(lista,usar.map(c=>`file ${path.basename(c.arquivo)}\n`).join(''));
  // voz inteira, sem cortes: só volume, com um limite para os picos não distorcerem
  await ff(['-f','concat','-safe',0,'-i',lista,'-i',voz,'-map','0:v','-map','1:a','-c:v','copy','-af',`volume=${P.volume_db}dB,alimiter=limit=0.8:attack=5:release=60:level=0:latency=1${trecho?`,atrim=start=${usar[0].q0/FPS}:end=${usar.at(-1).q1/FPS},asetpts=PTS-STARTPTS`:''}`,'-c:a','aac','-b:a','192k','-ar',48000,'-threads',LINHAS,'-movflags','+faststart',parte]);
  // só vira o vídeo pronto se tiver som e a duração certa
  const vf=verificar(parte,(usar.at(-1).q1-usar[0].q0)/FPS);if(vf.erros.length)throw Object.assign(Error('vídeo com defeito: '+vf.erros.join('; ')),{conteudo:true});console.log('Conferido: '+vf.resumo);
  fs.renameSync(parte,saida);if(NUVEM)fs.writeFileSync(path.join(path.dirname(saida),'resultado.json'),JSON.stringify({video:path.basename(saida),segundos:(usar.at(-1).q1-usar[0].q0)/FPS,sha256:createHash('sha256').update(fs.readFileSync(saida)).digest('hex')}));
  console.log(`Pronto: ${saida} (juntar: ${seg(t)} s)`)}
}catch(x){erro=x;console.log(semFrase('ERRO: '+x.message))}
finally{clearInterval(vigia);if(edge&&edge.exitCode===null){edge.kill();await Promise.race([once(edge,'exit'),espera(3000)])}
 if(perfil){for(let i=0;i<20&&fs.existsSync(perfil);i++){try{fs.rmSync(perfil,{recursive:true,force:true})}catch{}await espera(300)}if(fs.existsSync(perfil))console.log('Sobrou uma pasta temporária: '+perfil)}}
for(const p of new Set(probl))console.log(semFrase('CONFERIR: '+p));
console.log(`Tempo total ${seg(inicio)} s; memória livre: ${Math.round(antes)} MB antes, ${Math.round(minimo)} MB no pior momento`);
process.exit(probl.length||erro?.conteudo?3:erro?1:0);
