// Pacote único (.tar) com o material de um vídeo: monta no computador, abre no GitHub.
//   node molde/pacote.mjs anexo release.json numero tag    mostra o número do anexo, se o rascunho for o esperado
//   node molde/pacote.mjs abrir pacote.tar pasta sha256    confere e extrai
import {createHash} from 'node:crypto';import fs from 'node:fs';import path from 'node:path';import {pathToFileURL} from 'node:url';
const NOMES=/^(config\.json|textos\.json|voz\.(m4a|mp3|wav)|foto\.(png|jpg))$/; // nada além disto entra ou sai do pacote
export const sha256=b=>createHash('sha256').update(b).digest('hex');
export function montar(arquivos){ // {nome: conteúdo}
 const partes=[];for(const [nome,b] of Object.entries(arquivos)){if(!NOMES.test(nome))throw Error('nome fora do combinado no pacote');
  const h=Buffer.alloc(512);h.write(nome,0);h.write('0000644\0',100);h.write('0000000\0',108);h.write('0000000\0',116);h.write(b.length.toString(8).padStart(11,'0')+'\0',124);h.write('00000000000\0',136);h.write('        ',148);h.write('0',156);h.write('ustar\x0000',257);
  h.write(h.reduce((s,x)=>s+x,0).toString(8).padStart(6,'0')+'\0 ',148);partes.push(h,b,Buffer.alloc((512-b.length%512)%512))}
 return Buffer.concat([...partes,Buffer.alloc(1024)])}
export function abrir(tar,sha){ // devolve {nome: conteúdo}; recusa caminhos, links, repetidos e qualquer nome que não esteja na lista
 if(!/^[0-9a-f]{64}$/.test(sha)||sha256(tar)!==sha)throw Error('o pacote não é o que foi enviado (sha256 diferente)');
 const r={},texto=(h,i,n)=>h.toString('latin1',i,i+n).split('\0')[0];let p=0;
 for(;;){const h=tar.subarray(p,p+512);if(h.length<512)throw Error('pacote cortado');if(h.every(x=>!x))break;
  const nome=texto(h,0,100),tipo=h[156],t=texto(h,124,12).trim(),soma=parseInt(texto(h,148,8),8),c=Buffer.from(h);c.fill(32,148,156);
  if(c.reduce((s,x)=>s+x,0)!==soma)throw Error('pacote estragado');
  if(tipo!==48&&tipo!==0)throw Error('o pacote tem link, pasta ou outro item proibido');
  if(texto(h,345,155)||!NOMES.test(nome)||nome in r)throw Error('o pacote tem um caminho ou nome proibido');
  if(!/^[0-7]+$/.test(t))throw Error('pacote estragado');const n=parseInt(t,8);p+=512;if(p+n>tar.length)throw Error('pacote cortado');
  r[nome]=tar.subarray(p,p+n);p+=Math.ceil(n/512)*512}
 for(const x of ['config.json','textos.json'])if(!r[x])throw Error('falta '+x+' no pacote');
 for(const x of ['voz.','foto.'])if(Object.keys(r).filter(n=>n.startsWith(x)).length!==1)throw Error('o pacote precisa de uma voz e uma foto');
 return r}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){const [,,o,...a]=process.argv;
 try{
  if(o==='anexo'){const r=JSON.parse(fs.readFileSync(a[0],'utf8')),x=r.assets??[];if(String(r.id)!==a[1]||r.tag_name!==a[2]||r.draft!==true||x.length!==1||x[0].name!=='pacote.tar'||x[0].state!=='uploaded')throw Error('o rascunho não é o esperado');console.log(x[0].id)}
  else if(o==='abrir'){const r=abrir(fs.readFileSync(a[0]),a[2]);fs.mkdirSync(a[1]);for(const [n,b] of Object.entries(r))fs.writeFileSync(path.join(a[1],n),b,{flag:'wx'});console.log('Pacote conferido e aberto.')}
  else throw Error('use anexo ou abrir');
 }catch(e){console.log('::error::'+(e instanceof SyntaxError?'resposta inesperada do GitHub':e.message));process.exit(1)}}
