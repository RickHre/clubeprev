// Pacotes (.tar) guardados no rascunho escondido: o material, as cenas prontas e o vídeo.
//   node molde/pacote.mjs abrir pasta pasta-das-cenas   baixa e abre o material e, se houver, as cenas de uma tentativa anterior
//   node molde/pacote.mjs cenas pasta-das-cenas         guarda as cenas prontas, para a próxima tentativa
//   node molde/pacote.mjs video pasta                   guarda o vídeo
// Para o vídeo longo, gerado em tarefas ao mesmo tempo:
//   node molde/pacote.mjs abrir-longo pasta pasta-das-cenas [tarefa]   só as cenas dessa tarefa, ou as de todas
//   node molde/pacote.mjs cenas-longo pasta-das-cenas tarefa
//   node molde/pacote.mjs videos pasta                                 guarda cada vídeo em um pacote
//   node molde/pacote.mjs fotos pasta-das-fotos                        guarda as fotos e o relatório em um pacote
// Todos usam REPOSITORIO, RELEASE, TAG, SHA e TENTATIVA, que o fluxo já conferiu.
import fs from 'node:fs';import path from 'node:path';import {pathToFileURL} from 'node:url';import {sha256,rascunho,enviarAnexo,baixarAnexo} from './github.mjs';
export {sha256};
export const TIPOS={ // nada além destes nomes entra ou sai de um pacote
 material:/^(config\.json|textos\.json|voz\.(m4a|mp3|wav)|foto\.(png|jpg))$/,cenas:/^cena-\d{2,3}-[0-9a-f]{8}\.mp4(\.txt)?$/,video:/^(video(-final)?\.mp4|resultado\.json)$/,
 longo:/^(config\.json|textos\.json|foto\.(png|jpg)|gravacao-[1-9]\.(mp4|mov|webm|m4a|mp3|wav))$/,'cenas-longo':/^(inteiro|parte-\d|short-[a-z0-9-]{1,40})-\d\.\d{2}-[0-9a-f]{8}\.mp4(\.txt)?$/,'video-longo':/^(longo-[a-z0-9.-]{1,70}\.mp4|resultado\.json)$/,
 fotos:/^(relatorio\.txt|(inteiro|parte-\d|short-[a-z0-9-]{1,40})-\d\.\d{2}(-t\d{2,3}\.\d{2})?\.png)$/};
const PNG=Buffer.from('89504e470d0a1a0a','hex'),soFotos=r=>{if(!r['relatorio.txt'])throw Error('falta o relatório no pacote');for(const[n,b]of Object.entries(r))if(n.endsWith('.png')&&!b.subarray(0,8).equals(PNG))throw Error('o pacote tem um arquivo que não é foto')};
export function montar(arquivos,tipo){ // {nome: conteúdo}
 if(tipo==='fotos')soFotos(arquivos);
 const partes=[];for(const [nome,b] of Object.entries(arquivos)){if(!TIPOS[tipo].test(nome))throw Error('nome fora do combinado no pacote');
  const h=Buffer.alloc(512);h.write(nome,0);h.write('0000644\0',100);h.write('0000000\0',108);h.write('0000000\0',116);h.write(b.length.toString(8).padStart(11,'0')+'\0',124);h.write('00000000000\0',136);h.write('        ',148);h.write('0',156);h.write('ustar\x0000',257);
  h.write(h.reduce((s,x)=>s+x,0).toString(8).padStart(6,'0')+'\0 ',148);partes.push(h,b,Buffer.alloc((512-b.length%512)%512))}
 return Buffer.concat([...partes,Buffer.alloc(1024)])}
export function abrir(tar,tipo,sha){ // devolve {nome: conteúdo}; recusa caminhos, links, repetidos e qualquer nome que não esteja na lista
 if(sha!==undefined&&(!/^[0-9a-f]{64}$/.test(sha)||sha256(tar)!==sha))throw Error('o pacote não é o que foi enviado (sha256 diferente)');
 const r={},texto=(h,i,n)=>h.toString('latin1',i,i+n).split('\0')[0];let p=0;
 for(;;){const h=tar.subarray(p,p+512);if(h.length<512)throw Error('pacote cortado');if(h.every(x=>!x))break;
  const nome=texto(h,0,100),tp=h[156],t=texto(h,124,12).trim(),soma=parseInt(texto(h,148,8),8),c=Buffer.from(h);c.fill(32,148,156);
  if(c.reduce((s,x)=>s+x,0)!==soma)throw Error('pacote estragado');
  if(tp!==48&&tp!==0)throw Error('o pacote tem link, pasta ou outro item proibido');
  if(texto(h,345,155)||!TIPOS[tipo].test(nome)||Object.hasOwn(r,nome))throw Error('o pacote tem um caminho ou nome proibido');
  if(!/^[0-7]+$/.test(t))throw Error('pacote estragado');const n=parseInt(t,8);p+=512;if(p+n>tar.length)throw Error('pacote cortado');
  r[nome]=tar.subarray(p,p+n);p+=Math.ceil(n/512)*512}
 if(tipo==='material'||tipo==='longo'){for(const x of ['config.json','textos.json'])if(!r[x])throw Error('falta '+x+' no pacote');
  const semFoto=tipo==='longo'&&JSON.parse(r['config.json']).sem_apresentador===true;
  for(const x of tipo==='longo'?['foto.']:['voz.','foto.'])if(Object.keys(r).filter(n=>n.startsWith(x)).length!==(semFoto?0:1))throw Error(semFoto?'este pacote não leva foto':tipo==='longo'?'o pacote precisa de uma foto':'o pacote precisa de uma voz e uma foto')}
 if(tipo==='fotos')soFotos(r);
 return r}
const NOME_CENAS=/^cenas-(\d+)-(\d+)\.tar$/; // cenas-<tentativa>-<quantas>.tar
export const cenasGuardadas=anexos=>anexos.filter(x=>x.state==='uploaded'&&NOME_CENAS.test(x.name)).map(x=>({x,tentativa:+NOME_CENAS.exec(x.name)[1],quantas:+NOME_CENAS.exec(x.name)[2]})).sort((a,b)=>b.quantas-a.quantas||b.tentativa-a.tentativa);
// No longo, cada tarefa guarda as suas: cenas-t<tarefa>-<tentativa>-<quantas>.tar. Devolve o melhor grupo de cada tarefa, o mais completo primeiro.
const NOME_TAREFA=/^cenas-t(\d+)-(\d+)-(\d+)\.tar$/;
export const cenasDasTarefas=(anexos,so)=>anexos.filter(x=>x.state==='uploaded'&&NOME_TAREFA.test(x.name)).map(x=>{const[,tarefa,tentativa,quantas]=NOME_TAREFA.exec(x.name).map(Number);return{x,tarefa,tentativa,quantas}}).filter(c=>!so||c.tarefa===+so).sort((a,b)=>a.tarefa-b.tarefa||b.quantas-a.quantas||b.tentativa-a.tentativa);
export const quantasProntas=anexos=>cenasGuardadas(anexos)[0]?.quantas??Object.values(Object.groupBy(cenasDasTarefas(anexos),c=>c.tarefa)).reduce((s,g)=>s+g[0].quantas,0);
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 const [,,o,pasta,pastaCenas,tarefa]=process.argv,{REPOSITORIO:repo,RELEASE:id,TAG:tag,SHA:sha,TENTATIVA:vez}=process.env,ler=(d,nomes)=>Object.fromEntries(nomes.map(n=>[n,fs.readFileSync(path.join(d,n))]));
 const gravar=(d,r)=>{fs.mkdirSync(d,{recursive:true});for(const [n,b] of Object.entries(r))fs.writeFileSync(path.join(d,n),b,{flag:'wx'})};
 const mandar=async(tar,nome,d)=>{const f=path.join(d,nome);fs.writeFileSync(f,tar);await enviarAnexo(repo,id,tag,nome,f);fs.rmSync(f)};
 try{
  if(o==='abrir'){const a=(await rascunho(repo,id,tag)).assets??[],m=a.find(x=>x.name==='pacote.tar'&&x.state==='uploaded');if(!m)throw Error('o rascunho não tem o pacote');
   const f=pasta+'.tar';await baixarAnexo(repo,m,f,sha);gravar(pasta,abrir(fs.readFileSync(f),'material',sha));fs.rmSync(f);console.log('Pacote conferido e aberto.');
   for(const c of cenasGuardadas(a)){try{await baixarAnexo(repo,c.x,f);gravar(pastaCenas,abrir(fs.readFileSync(f),'cenas'));console.log(`Cenas reaproveitadas da tentativa ${c.tentativa}: ${c.quantas}.`);break}catch(e){console.log('Não deu para reaproveitar um grupo de cenas: '+e.message);fs.rmSync(pastaCenas,{recursive:true,force:true})}}}
  else if(o==='abrir-longo'){const a=(await rascunho(repo,id,tag)).assets??[],m=a.find(x=>x.name==='pacote.tar'&&x.state==='uploaded'),f=pasta+'.tar';if(!m)throw Error('o rascunho não tem o pacote');
   await baixarAnexo(repo,m,f,sha);gravar(pasta,abrir(fs.readFileSync(f),'longo',sha));fs.rmSync(f);console.log('Pacote conferido e aberto.');
   const feitas=new Set();for(const c of cenasDasTarefas(a,tarefa)){if(feitas.has(c.tarefa))continue;try{await baixarAnexo(repo,c.x,f);const r=abrir(fs.readFileSync(f),'cenas-longo');gravar(pastaCenas,r);feitas.add(c.tarefa);console.log(`Cenas da tarefa ${c.tarefa}, tentativa ${c.tentativa}: ${c.quantas}.`)}catch(e){console.log('Não deu para usar um grupo de cenas: '+e.message)}}fs.rmSync(f,{force:true})}
  else if(o==='cenas-longo'){const k=+pastaCenas;if(!(k>=1&&k<=9))throw Error('tarefa inválida');const n=fs.existsSync(pasta)?fs.readdirSync(pasta).filter(x=>TIPOS['cenas-longo'].test(x)):[],q=n.filter(x=>x.endsWith('.mp4')).length,ja=cenasDasTarefas((await rascunho(repo,id,tag)).assets??[],k)[0]?.quantas??0;
   if(q>ja){await mandar(montar(ler(pasta,n),'cenas-longo'),`cenas-t${k}-${+vez}-${q}.tar`,pasta);console.log(`Cenas guardadas: ${q}.`)}else console.log('Nenhuma cena nova para guardar.')}
  else if(o==='videos'){const lista=fs.existsSync(path.join(pasta,'resultado.json'))?JSON.parse(fs.readFileSync(path.join(pasta,'resultado.json'),'utf8')):[];for(const r of lista){const b={'resultado.json':Buffer.from(JSON.stringify(r)),...ler(pasta,[r.video])};await mandar(montar(b,'video-longo'),`pronto-${+vez}-${r.nome}.tar`,pasta)}console.log(`Vídeos guardados no rascunho: ${lista.length}.`)}
  else if(o==='fotos'){const n=fs.existsSync(pasta)?fs.readdirSync(pasta).filter(x=>TIPOS.fotos.test(x)):[];if(!n.includes('relatorio.txt'))console.log('Trabalho incompleto: nada para guardar.');else{await mandar(montar(ler(pasta,n),'fotos'),`pronto-${+vez}-fotos.tar`,pasta);console.log(`Guardados no rascunho: relatório e ${n.length-1} fotos.`)}}
  else if(o==='cenas'){const n=fs.existsSync(pasta)?fs.readdirSync(pasta).filter(x=>TIPOS.cenas.test(x)):[],q=n.filter(x=>x.endsWith('.mp4')).length,ja=cenasGuardadas((await rascunho(repo,id,tag)).assets??[])[0]?.quantas??0;
   if(q>ja){await mandar(montar(ler(pasta,n),'cenas'),`cenas-${+vez}-${q}.tar`,pasta);console.log(`Cenas guardadas para a próxima tentativa: ${q}.`)}else console.log('Nenhuma cena nova para guardar.')}
  else if(o==='video'){const r=JSON.parse(fs.readFileSync(path.join(pasta,'resultado.json'),'utf8'));await mandar(montar(ler(pasta,['resultado.json',r.video]),'video'),`pronto-${+vez}.tar`,pasta);console.log('Vídeo guardado no rascunho.')}
  else throw Error('use abrir, cenas, video, abrir-longo, cenas-longo, videos ou fotos');
 }catch(e){console.log('::error::'+e.message);process.exit(1)}}
