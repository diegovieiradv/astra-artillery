# Vozes de batalha de Astra

As 26 falas originais do jogo foram sintetizadas localmente em português brasileiro. Os textos em `src/game/presentation/intros.json` e `bossIntros.json` são a fonte das legendas e da locução; não foram alterados. São vozes sintéticas do elenco fictício, não gravações privadas nem imitações de pessoas públicas. Não há chamada para serviço de voz, modelo remoto ou pacote novo durante o jogo.

## Origem das vozes

- [Piper 1.9.2 (OHF-Voice)](https://github.com/OHF-Voice/piper1-gpl): motor local, usado somente para produzir os arquivos. As vozes [Cadu](https://huggingface.co/rhasspy/piper-voices/blob/cf910fb59f1d79ab3b625a63993a108751c6c25d/pt/pt_BR/cadu/medium/MODEL_CARD), [Faber](https://huggingface.co/rhasspy/piper-voices/blob/cf910fb59f1d79ab3b625a63993a108751c6c25d/pt/pt_BR/faber/medium/MODEL_CARD) e [Jeff](https://huggingface.co/rhasspy/piper-voices/blob/cf910fb59f1d79ab3b625a63993a108751c6c25d/pt/pt_BR/jeff/medium/MODEL_CARD) são da coleção oficial Piper Voices, revisão `cf910fb59f1d79ab3b625a63993a108751c6c25d`. Os cartões registram bases de voz pt-BR do corpus [Nabu Casa/OHF Voice Datasets, CC0](https://github.com/OHF-Voice/voice-datasets).
- [Kokoro-82M](https://huggingface.co/hexgrad/Kokoro-82M), de hexgrad, Apache 2.0: vozes brasileiras [Dora, Alex e Santa](https://huggingface.co/hexgrad/Kokoro-82M/blob/main/VOICES.md#brazilian-portuguese). Usamos o [export ONNX quantizado Apache 2.0](https://huggingface.co/onnx-community/Kokoro-82M-v1.0-ONNX/tree/1939ad2a8e416c0acfeecc08a694d14ef25f2231) da comunidade ONNX, revisão `1939ad2a8e416c0acfeecc08a694d14ef25f2231`.
- A aplicação distribui os MP3 gerados; não inclui modelos, executáveis, vozes-base ou amostras de treinamento.

## Nova renderização (opcional)

Use Python 3 com `piper-tts==1.9.2`, FFmpeg com `rubberband` e `libmp3lame`. Estas ferramentas são de produção, não dependências da aplicação. Em `piper-models/`, salve os três pares ONNX + JSON, nas pastas oficiais `pt/pt_BR/<voz>/medium/`. Em `kokoro-models/`, salve `onnx/model_quantized.onnx`, `tokenizer.json` e `voices/{pf_dora,pm_alex,pm_santa}.bin`, deixando os cinco arquivos diretamente nessa pasta.

```sh
python scripts/render-neural-hero-voices.py --piper-models piper-models/ --kokoro-models kokoro-models/ --out /tmp/astra-voices/voices
```

O roteiro mantém as pausas definidas pela pontuação e diferencia personagens com velocidade e pequenas variações de timbre, preservando formantes. Cada clipe é mono, MP3, 44.100 Hz a 64 kbit/s. O render valida pico do MP3 decodificado e duração abaixo de 4,5 s, independente do tempo mínimo de exibição da legenda. O manifesto técnico é salvo ao lado da pasta de vozes, fora do caminho utilizado pela aplicação.

## Revisão das interpretações

A revisão mais recente usa 16 perfis sintéticos de atuação em vez de reutilizar
uma voz-base sem variações de modelo. Cada personagem mantém o mesmo perfil
quando entra como herói ou como rival. As diferenças vêm da combinação de dois
vetores de voz disponíveis no Kokoro, com âncora brasileira, e do ritmo próprio de
cada personagem. A pronúncia e as sílabas tônicas são sempre calculadas em pt-BR.
As duas partes de falas como “Calma. Eu já encontrei o ângulo.” têm pausas e
velocidades próprias. Não há alteração do tom por pós-processamento, troca de
palavras ou tentativa de imitar pessoas. Esses perfis são vozes sintéticas, não
gravações de 16 atores.

O novo roteiro usa o modelo [Kokoro ONNX de precisão integral, export v1.0](https://github.com/thewh1teagle/kokoro-onnx/releases/tag/model-files-v1.0)
(`kokoro-v1.0.onnx` e `voices-v1.0.bin`) e o `tokenizer.json` da
[revisão ONNX Community](https://huggingface.co/onnx-community/Kokoro-82M-v1.0-ONNX/tree/1939ad2a8e416c0acfeecc08a694d14ef25f2231)
citada acima. As fontes originais de modelo e estilos Kokoro são Apache 2.0.
Os artefatos de produção continuam fora do jogo. Use as dependências Python e o
FFmpeg indicados acima:

```sh
python scripts/render-directed-voices.py --model kokoro-v1.0.onnx \
  --styles voices-v1.0.bin --vocab tokenizer.json --out /tmp/astra-voices/voices
```

Para reproduzir exatamente a versão do motor e dos dados: `kokoro-v1.0.onnx`
SHA-256 `7d5df8ecf7d4b1878015a32686053fd0eebe2bc377234608764cc0ef3636a6c5`;
`voices-v1.0.bin` SHA-256
`bca610b8308e8d99f32e6fe4197e7ec01679264efed0cac9140fe9c29f1fbf7d`.
O roteiro anterior continua como registro da versão que usava Piper e Kokoro.
