// Confere um vídeo pronto: tem imagem e som, dura o esperado e não está mudo. Uso: node molde/verificar.mjs video.mp4 segundos
import {execFileSync,spawnSync} from 'node:child_process';import {pathToFileURL} from 'node:url';
export function verificar(arq,esperado,minimo=-45){
 const r=JSON.parse(execFileSync('ffprobe',['-v','error','-show_entries','stream=codec_type,codec_name,pix_fmt,width,height,duration','-of','json',arq],{encoding:'utf8'})).streams??[];
 const v=r.find(s=>s.codec_type==='video'),a=r.find(s=>s.codec_type==='audio'),erros=[];
 if(!v)erros.push('sem imagem');if(!a)erros.push('sem som');
 for(const [n,s] of [['imagem',v],['som',a]])if(s&&!(Math.abs(s.duration-esperado)<=.15))erros.push(`${n} com ${(+s.duration).toFixed(2)} s, esperava ${esperado.toFixed(2)} s`);
 let volume;if(a){const m=/mean_volume: (\S+) dB/.exec(spawnSync('ffmpeg',['-hide_banner','-nostats','-i',arq,'-map','0:a','-af','volumedetect','-f','null','-'],{encoding:'utf8'}).stderr);volume=m?+m[1]:NaN;if(!(volume>=minimo))erros.push(`som mudo ou quase mudo (${volume} dB)`)}
 return{erros,resumo:`${v?`${v.width}x${v.height}, ${v.codec_name} ${v.pix_fmt}, ${(+v.duration).toFixed(2)} s`:'sem imagem'}; ${a?`som ${a.codec_name}, ${(+a.duration).toFixed(2)} s, média ${volume} dB`:'sem som'}`}}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){const x=verificar(process.argv[2],+process.argv[3],process.argv[4]?+process.argv[4]:undefined);console.log(x.resumo);x.erros.forEach(e=>console.log('ERRO: '+e));process.exit(x.erros.length?1:0)}
