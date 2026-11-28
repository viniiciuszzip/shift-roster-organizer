# 🗓️ Shift Roster Organizer — Sistema de Gestão de Escala de Turnos

Projeto da disciplina de Desenvolvimento Web (HTML, CSS e JavaScript **Vanilla**).
**Equipe:** Marcos, Nicole e Luíza · **Professor:** Marcos André L. Costa

## O que é
Um organizador de escalas de trabalho complexas, muito usado em hospitais, portarias e indústrias.
O gestor cadastra os funcionários e os aloca em um **calendário mensal**. O sistema aplica regras
trabalhistas rígidas automaticamente: por exemplo, no regime **12x36** ele bloqueia dias consecutivos
e o desrespeito ao descanso interjornada.

## Como rodar
Não precisa instalar nada, nem ter internet: **abra o arquivo `index.html` no navegador** (duplo clique).

1. Cadastre um funcionário (nome, cargo e regime).
2. Escolha o mês e o turno que quer alocar.
3. Clique numa célula livre para alocar. Células **cinza listrado** estão bloqueadas pelas regras
   (passe o mouse para ver o motivo). Clique numa célula preenchida para remover o turno.

Os dados ficam salvos no `localStorage` do navegador (sobrevivem ao F5). O botão
"Limpar todos os dados" zera tudo.

## Tecnologias
Apenas **HTML5, CSS3 e JavaScript puro**, sem bibliotecas nem frameworks e sem servidor.

## Regras de negócio
| Regime | Jornada | Descanso mínimo entre turnos | Máx. dias seguidos |
|--------|---------|------------------------------|--------------------|
| 12x36  | 12h     | 36h                          | 1                  |
| 6x1    | 8h      | 11h                          | 6                  |
| 5x2    | 8h      | 11h                          | 5                  |

Uma alocação é bloqueada quando: o turno não casa com a jornada do regime, o funcionário já tem
turno naquele dia, o descanso para o turno **anterior ou seguinte** é menor que o mínimo, os turnos
se sobrepõem ou a sequência de dias passa do máximo permitido.

## Estrutura do projeto
```
index.html        página única
css/styles.css    estados das células (livre, ocupada, bloqueada, erro, sucesso)
js/regras.js      regras de negócio (funções puras, sem DOM)
js/dados.js       dados em arrays de objetos + persistência no localStorage
js/app.js         monta o calendário no DOM e bloqueia células antes do clique
tests/            testes das regras (opcional, rodam com Node: node tests/regras.test.js)
```

## Como a validação funciona
1. Cada funcionário é um **objeto** com suas alocações indexadas por data (`'2026-11-01'`).
2. Ao montar o calendário, o JS percorre **todos os dias do mês** e, para cada célula vazia, cruza o
   turno escolhido com o array de alocações do funcionário (**dia anterior e dia seguinte**).
3. Cada turno vira um intervalo real (`início` e `fim` como `Date`) e o descanso é a diferença em horas
   entre o fim de um turno e o início do outro.
4. Se violar alguma regra, a célula recebe a classe `bloqueado` **antes** de qualquer clique.
5. Mesmo assim, `Dados.alocar` valida de novo antes de gravar (segunda camada de segurança).

O DOM é apenas um reflexo dos dados: sempre que algo muda, os arrays são alterados primeiro e o
calendário é redesenhado a partir deles.

## Principais desafios
- **Transformar regras trabalhistas em algoritmo:** o 12x36 não é só "não trabalhar em dias seguidos".
  Um diurno no dia 1 e um noturno no dia 2 também viola o descanso (24h em vez de 36h).
- **Turno noturno que atravessa a meia-noite:** o fim do turno cai no dia seguinte, então a comparação
  é feita com datas e horas reais, e não só com o número do dia.
- **Fuso horário e horário de verão:** todas as datas são calculadas em UTC para o cálculo de horas
  não variar.
- **Fronteira entre meses:** um turno em 31/10 influencia 01/11, por isso as alocações de todos os
  meses ficam na mesma estrutura.
- **Sincronizar array e DOM:** cada célula é gerada a partir dos dados, sem usar o DOM como fonte.
