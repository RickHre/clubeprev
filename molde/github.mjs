// Conversa com o GitHub pelo programa gh, insistindo quando a rede falha. Usado no computador e dentro da geração.
import {spawnSync} from 'node:child_process';import {createHash} from 'node:crypto';import fs from 'node:fs';
const PROG=process.env.MOLDE_GH?[process.execPath,process.env.MOLDE_GH]:['gh'],SEGUNDO=+(process.env.MOLDE_ESPERA??1000); // as duas variáveis servem só para testes
export const ESPERAS=[2,5,10,20,40,60,60,60]; // segundos entre as tentativas: pouco mais de 4 minutos
export const espera=s=>new Promise(r=>setTimeout(r,s*SEGUNDO)),sha256=b=>createHash('sha256').update(b).digest('hex');
export class SemRede extends Error{}   // dá para retomar depois
export class Definitivo extends Error{} // repetir não resolve
export function gh(args,{input,minutos=2}={}){const x=spawnSync(PROG[0],[...PROG.slice(1),...args],{input,maxBuffer:1<<30,timeout:minutos*60000});
 if(x.error?.code==='ENOENT')throw new SemRede('não achei o programa gh');if(x.status===4)throw new SemRede('o programa gh não está conectado à conta');return x}
// codigo 0 = nenhuma resposta. Só um 404 de verdade vale como "não existe".
export function api(metodo,url,{corpo,arquivo}={}){const x=gh(['api','-i','-X',metodo,url,...(corpo||arquivo?['--input',arquivo??'-']:[]),...(arquivo?['-H','Content-Type: application/octet-stream']:[])],{input:corpo&&JSON.stringify(corpo),minutos:arquivo?30:2});
 const t=x.stdout?.toString()??'',codigo=+(/^HTTP\/\S+ (\d{3})/.exec(t)?.[1]??0);let dados=null;try{dados=JSON.parse(t.slice(t.search(/\r?\n\r?\n/)).trim())}catch{}
 return{codigo,dados,passa:codigo===0||codigo===408||codigo===429||codigo>=500||(codigo===403&&/rate limit/i.test(t))||(metodo==='GET'&&codigo===200&&dados===null)}} // passa = falha passageira
const avisa=(i,porque)=>console.log(`${porque}. Nova tentativa em ${ESPERAS[i]} s (${i+1} de ${ESPERAS.length}).`);
export async function insistir(f){for(let i=0;;i++){const r=f();if(!r.passa)return r;if(i>=ESPERAS.length)throw new SemRede('o GitHub não respondeu');avisa(i,r.codigo?`O GitHub respondeu com erro ${r.codigo}`:'Sem resposta do GitHub (internet?)');await espera(ESPERAS[i])}}
export const rascunho=async(repo,id,tag)=>{const r=await insistir(()=>api('GET',`repos/${repo}/releases/${id}`));
 if(r.codigo===404)throw new Definitivo('o rascunho não existe mais no GitHub');if(r.codigo!==200)throw new SemRede(`o GitHub não mostrou o rascunho (resposta ${r.codigo})`);
 if(r.dados.tag_name!==tag||r.dados.draft!==true)throw new Definitivo('o release não é o rascunho esperado');return r.dados};
const inteiro=(x,tamanho,sha)=>x?.state==='uploaded'&&x.size===tamanho&&(!x.digest||x.digest==='sha256:'+sha);
// Só envia o que ainda não chegou inteiro; um envio cortado é apagado e refeito.
export async function enviarAnexo(repo,id,tag,nome,arquivo){const b=fs.readFileSync(arquivo),sha=sha256(b);
 for(let i=0;;i++){const d=await rascunho(repo,id,tag),x=(d.assets??[]).find(x=>x.name===nome);if(inteiro(x,b.length,sha))return;
  if(i>ESPERAS.length)throw new SemRede('o envio não chegou inteiro');if(i){avisa(i-1,'O envio não chegou inteiro');await espera(ESPERAS[i-1])}
  if(x)await insistir(()=>api('DELETE',`repos/${repo}/releases/assets/${x.id}`));
  const url=d.upload_url.replace(/\{.*$/,'');if(!url.startsWith('https://uploads.github.com/'))throw new Definitivo('endereço de envio inesperado');
  api('POST',`${url}?name=${nome}`,{arquivo})}}
// Só baixa o que ainda não está inteiro no disco.
export async function baixarAnexo(repo,x,arquivo,sha=x.digest?.replace('sha256:','')){const bom=()=>fs.existsSync(arquivo)&&fs.statSync(arquivo).size===x.size&&(!sha||sha256(fs.readFileSync(arquivo))===sha);
 for(let i=0;!bom();i++){if(i>ESPERAS.length)throw new SemRede('o arquivo não chegou inteiro');if(i){avisa(i-1,'O arquivo não chegou inteiro');await espera(ESPERAS[i-1])}
  const r=gh(['api','-H','Accept: application/octet-stream',`repos/${repo}/releases/assets/${x.id}`],{minutos:30});if(r.status===0){fs.writeFileSync(arquivo+'.parte',r.stdout);fs.renameSync(arquivo+'.parte',arquivo)}}}
