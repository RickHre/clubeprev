// Partes de máquina do vídeo longo: navegador, ffmpeg e cuidado com a memória. O short (gerar.mjs) tem as suas próprias.
import {spawn,execFileSync} from 'node:child_process';import {once} from 'node:events';
import fs from 'node:fs';import os from 'node:os';import path from 'node:path';
export const WIN=process.platform==='win32',LINHAS=WIN?2:0,LIMITE=700; // 0 = o ffmpeg usa todos os núcleos
export const espera=ms=>new Promise(r=>setTimeout(r,ms)),livre=()=>os.freemem()/1048576,seg=t=>((Date.now()-t)/1000).toFixed(1);
export const memoria={antes:livre(),minimo:livre(),parar:false};
const NAVEGADOR=process.env.MOLDE_NAVEGADOR??(WIN?['C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe','C:/Program Files/Microsoft/Edge/Application/msedge.exe']:['/usr/bin/google-chrome-stable','/usr/bin/google-chrome','/opt/google/chrome/chrome']).find(fs.existsSync);
export function folga(){if(memoria.parar)throw Error(`Parei: memória livre abaixo de ${LIMITE} MB (${Math.round(memoria.minimo)} MB). O que ficou pronto está guardado; rode de novo para continuar.`)}
export function preparar(){ // antes de qualquer trabalho pesado
 if(WIN){os.setPriority(0,os.constants.priority.PRIORITY_BELOW_NORMAL);
  if(+execFileSync('powershell',['-NoProfile','-Command',"@(Get-CimInstance Win32_Process | Where-Object { $_.Name -eq 'ffmpeg.exe' -or ($_.Name -eq 'msedge.exe' -and $_.CommandLine -like '*--headless*') }).Count"]))throw Error('Outra geração está rodando (ffmpeg ou Edge sem janela). Tente depois.')}
 const t=setInterval(()=>{const m=livre();memoria.minimo=Math.min(memoria.minimo,m);if(WIN&&m<LIMITE)memoria.parar=true},500);t.unref();folga()}
export async function ff(a){const p=spawn('ffmpeg',['-v','error','-y',...a.map(String)],{stdio:['ignore','inherit','inherit']}),t=setInterval(()=>memoria.parar&&p.kill(),500);
 const [cod]=await once(p,'exit');clearInterval(t);folga();if(cod)throw Error('ffmpeg falhou: '+cod)}
export const sonda=(arq,campos,fluxo)=>execFileSync('ffprobe',['-v','error',...(fluxo?['-select_streams',fluxo]:[]),'-show_entries',campos,'-of','csv=p=0',arq],{encoding:'utf8'}).trim();
// Abre o navegador uma vez. Devolve js(expressão), foto(arquivo), tela(largura, altura, escala) e fechar().
export async function navegador(pagina){
 if(!NAVEGADOR)throw Error(WIN?'Não achei o Microsoft Edge':'Não achei o Google Chrome');
 const perfil=fs.mkdtempSync(path.join(os.tmpdir(),'molde-'));
 const p=spawn(NAVEGADOR,['--headless=new','--disable-gpu','--disable-extensions','--remote-debugging-port=0','--user-data-dir='+perfil,'--no-first-run','--hide-scrollbars','about:blank'],{stdio:'ignore'});
 const fechar=async()=>{if(p.exitCode===null){try{cmd('Browser.close').catch(()=>{})}catch{}await Promise.race([once(p,'exit'),espera(4000)]);if(p.exitCode===null){p.kill();await Promise.race([once(p,'exit'),espera(3000)])}}
  for(let i=0;i<20&&fs.existsSync(perfil);i++){try{fs.rmSync(perfil,{recursive:true,force:true})}catch{}await espera(300)}if(fs.existsSync(perfil))console.log('Sobrou uma pasta temporária: '+perfil)};
 let n=0,ws;const fila=new Map(),eventos=new Map();
 const cmd=(method,params={})=>new Promise((a,b)=>{fila.set(++n,[a,b]);ws.send(JSON.stringify({id:n,method,params}))});
 try{
  let alvo;for(let i=0;i<300&&!alvo;i++){await espera(100);try{const porta=fs.readFileSync(path.join(perfil,'DevToolsActivePort'),'utf8').split('\n')[0];alvo=(await(await fetch(`http://127.0.0.1:${porta}/json`)).json()).find(x=>x.type==='page')}catch{}}
  if(!alvo)throw Error('O navegador não abriu');
  ws=new WebSocket(alvo.webSocketDebuggerUrl);await once(ws,'open');
  ws.onclose=()=>{for(const[,b]of fila.values())b(Error('o navegador fechou'));fila.clear()};
  ws.onmessage=m=>{const r=JSON.parse(m.data);if(r.id){const[a,b]=fila.get(r.id);fila.delete(r.id);r.error?b(Error(r.error.message)):a(r.result)}else eventos.get(r.method)?.()};
  await cmd('Page.enable');const pronto=new Promise(r=>eventos.set('Page.loadEventFired',r));await cmd('Page.navigate',{url:pagina});await pronto;
 }catch(e){await fechar();throw e}
 return{fechar,perfil,
  js:async expression=>{const r=await cmd('Runtime.evaluate',{expression,awaitPromise:true,returnByValue:true});if(r.exceptionDetails)throw Object.assign(Error(r.exceptionDetails.exception?.description??'erro na tela'),{conteudo:true});return r.result.value},
  tela:async(width,height,deviceScaleFactor)=>{await cmd('Emulation.setDefaultBackgroundColorOverride',{color:{r:0,g:0,b:0,a:0}});return cmd('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor,mobile:false})},
  foto:async f=>fs.writeFileSync(f,Buffer.from((await cmd('Page.captureScreenshot',{format:'png',optimizeForSpeed:true})).data,'base64'))}}
