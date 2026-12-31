# Mesa do Mestre

Software de mesa digital só para o mestre se situar na visão das coisas,
no espírito do Owlbear Rodeo, mas feito para uma pessoa só: o mestre.

Base em HTML, CSS e JavaScript puro, sem framework e sem build.
É só abrir o `index.html` no navegador.

## O que já tem nesta base

- Canvas com grade, pan (arrastar o fundo) e zoom (roda do mouse)
- Personagens (5 jogadores, 7 ou 8 personagens): adicionar/remover, número de 2 a 5, porradas de 0 a 3 e token PNG enviado pelo mestre
- Tokens arrastáveis, com nome, cor, tamanho e nota secreta
- Cenas separadas, cada uma com seus tokens e notas do mestre
- Painel do token selecionado
- Notas do mestre por cena
- Dados: d4, d6, d8, d10, d12, d20 e d100, com quantidade e modificador, mais rolagem d6 do personagem selecionado contra o número dele
- Ambientes: agência (cubículos de vidro e cafezinho), entrada da tumba e sala final fixas, e sorteio das salas do meio da tumba com armadilha e tesouro de cada sala
- Imagem de fundo própria por cena, enviada pelo mestre
- Persistência automática no `localStorage` do navegador: cenas, personagens, PNGs, notas, câmera e grade sobrevivem a fechar a aba ou o navegador

## Arquivos

- `index.html` — estrutura da página
- `style.css` — visual
- `app.js` — estado, desenho no canvas e interação

## Próximos passos (a definir com o mestre)

O sistema do RPG e o que a mesa vai ter ainda vão ser explicados pelo
Germano. Esta base é só o esqueleto para construir em cima.

## Imagens de fundo padrão

- Agência: mapa top-down de escritório com cubículos e sala de café,
  via DungeonFog Hub.
- Tumba: mapa top-down de cripta de pedra com sarcófagos.

São imagens de referência carregadas por URL; o mestre pode trocar o fundo
de qualquer cena subindo a própria imagem, que fica salva no navegador.
