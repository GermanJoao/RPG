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
- Dado rápido (d6, d20, d100)
- Persistência automática no `localStorage` do navegador: cenas, personagens, PNGs, notas, câmera e grade sobrevivem a fechar a aba ou o navegador

## Arquivos

- `index.html` — estrutura da página
- `style.css` — visual
- `app.js` — estado, desenho no canvas e interação

## Próximos passos (a definir com o mestre)

O sistema do RPG e o que a mesa vai ter ainda vão ser explicados pelo
Germano. Esta base é só o esqueleto para construir em cima.
