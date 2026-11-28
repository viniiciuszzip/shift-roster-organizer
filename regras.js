// public/js/regras.js
// FONTE ÚNICA das regras: carregada pelo navegador (window.RegrasEscala) e pelo Node (require).
// REGRAS DE NEGÓCIO da escala. São funções PURAS (não acessam banco nem HTTP),
// por isso são fáceis de testar: npm test

const MS_HORA = 60 * 60 * 1000;

// Todas as datas/horas são tratadas em UTC para evitar problemas de fuso horário e horário de verão.
function dataValida(data) {
  if (typeof data !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(data)) return false;
  const d = new Date(`${data}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === data;
}

function addDias(data, n) {
  const d = new Date(`${data}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

// Converte "data + turno" em um intervalo real [inicio, fim] (um turno noturno termina no dia seguinte)
function intervalo(data, turno) {
  const inicio = new Date(`${data}T${turno.hora_inicio}:00Z`);
  const fim = new Date(inicio.getTime() + turno.duracao_horas * MS_HORA);
  return { inicio, fim };
}

const fmt = (data) => data.split('-').reverse().join('/');

/**
 * Valida uma NOVA alocação.
 * @param regime  { codigo, jornada_horas, descanso_horas, max_dias_consecutivos }
 * @param turno   { nome, hora_inicio, duracao_horas }
 * @param data    'YYYY-MM-DD'
 * @param alocacoesExistentes  alocações do funcionário na vizinhança da data:
 *                             [{ data, hora_inicio, duracao_horas }]
 * @returns { valido: boolean, erros: [{ codigo, mensagem }] }
 */
function validarAlocacao({ regime, turno, data, alocacoesExistentes = [] }) {
  const erros = [];

  // Regra 1: o turno precisa ser compatível com a jornada do regime (ex.: 12x36 só aceita turnos de 12h)
  if (turno.duracao_horas !== regime.jornada_horas) {
    erros.push({
      codigo: 'TURNO_INCOMPATIVEL',
      mensagem: `O turno "${turno.nome}" tem ${turno.duracao_horas}h, mas o regime ${regime.codigo} exige jornada de ${regime.jornada_horas}h.`,
    });
  }

  // Regra 2: apenas um turno por dia
  if (alocacoesExistentes.some((a) => a.data === data)) {
    erros.push({
      codigo: 'DIA_JA_ALOCADO',
      mensagem: `O funcionário já possui um turno em ${fmt(data)}.`,
    });
  }

  // Regra 3: descanso interjornada (olha o dia ANTERIOR e o dia SEGUINTE)
  const novo = intervalo(data, turno);
  for (const outra of alocacoesExistentes) {
    if (outra.data === data) continue; // já tratado na regra 2
    const o = intervalo(outra.data, outra);

    if (o.fim <= novo.inicio) {
      // a outra jornada acontece ANTES da nova
      const descanso = (novo.inicio - o.fim) / MS_HORA;
      if (descanso < regime.descanso_horas) {
        erros.push({
          codigo: 'DESCANSO_INSUFICIENTE',
          mensagem: `Descanso de apenas ${descanso}h após o turno de ${fmt(outra.data)}; o regime ${regime.codigo} exige no mínimo ${regime.descanso_horas}h.`,
        });
      }
    } else if (novo.fim <= o.inicio) {
      // a outra jornada acontece DEPOIS da nova
      const descanso = (o.inicio - novo.fim) / MS_HORA;
      if (descanso < regime.descanso_horas) {
        erros.push({
          codigo: 'DESCANSO_INSUFICIENTE',
          mensagem: `Descanso de apenas ${descanso}h antes do turno de ${fmt(outra.data)}; o regime ${regime.codigo} exige no mínimo ${regime.descanso_horas}h.`,
        });
      }
    } else {
      erros.push({
        codigo: 'SOBREPOSICAO',
        mensagem: `O turno se sobrepõe ao turno de ${fmt(outra.data)}.`,
      });
    }
  }

  // Regra 4: máximo de dias consecutivos (conta a sequência que passa pela nova data)
  const datas = new Set(alocacoesExistentes.map((a) => a.data));
  datas.add(data);
  let sequencia = 1;
  for (let d = addDias(data, -1); datas.has(d); d = addDias(d, -1)) sequencia++;
  for (let d = addDias(data, 1); datas.has(d); d = addDias(d, 1)) sequencia++;
  if (sequencia > regime.max_dias_consecutivos) {
    erros.push({
      codigo: 'DIAS_CONSECUTIVOS',
      mensagem: `Isso geraria ${sequencia} dias consecutivos de trabalho; o regime ${regime.codigo} permite no máximo ${regime.max_dias_consecutivos}.`,
    });
  }

  return { valido: erros.length === 0, erros };
}

const RegrasEscala = { validarAlocacao, dataValida, addDias, intervalo };
if (typeof module !== 'undefined' && module.exports) module.exports = RegrasEscala; // Node
else window.RegrasEscala = RegrasEscala; // Navegador
