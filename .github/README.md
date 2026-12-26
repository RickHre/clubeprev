# Molde de vídeos

Gera vídeos curtos em pé, e vídeos longos em partes, a partir de textos, voz e foto. O navegador fotografa cada tela, e o ffmpeg junta as fotos com a voz.

- `molde/`: programa, visual e letra.
- `.github/workflows/gerar-video.yml`: geração do vídeo curto, só por pedido.
- `.github/workflows/gerar-longo.yml`: geração do vídeo longo, dividida em 4 tarefas, só por pedido.

Os textos, a voz e a foto não ficam neste repositório. Sem eles, nenhum vídeo é gerado.

A letra é a Montserrat, com licença SIL Open Font License (`molde/letra/OFL.txt`).
