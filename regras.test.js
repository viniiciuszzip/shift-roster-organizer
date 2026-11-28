// tests/regras.test.js - testa as regras de negócio sem banco nem servidor: npm test
const assert = require('node:assert');
const { validarAlocacao } = require('../js/regras.js');

const R12x36 = { codigo: '12x36', jornada_horas: 12, descanso_horas: 36, max_dias_consecutivos: 1 };
const R6x1 = { codigo: '6x1', jornada_horas: 8, descanso_horas: 11, max_dias_consecutivos: 6 };
const R5x2 = { codigo: '5x2', jornada_horas: 8, descanso_horas: 11, max_dias_consecutivos: 5 };

const DIURNO = { nome: 'Diurno 12h', hora_inicio: '07:00', duracao_horas: 12 };
const NOTURNO = { nome: 'Noturno 12h', hora_inicio: '19:00', duracao_horas: 12 };
const MANHA = { nome: 'Manhã 8h', hora_inicio: '07:00', duracao_horas: 8 };
const TARDE = { nome: 'Tarde 8h', hora_inicio: '15:00', duracao_horas: 8 };

const aloc = (data, turno) => ({ data, hora_inicio: turno.hora_inicio, duracao_horas: turno.duracao_horas });
const codigos = (r) => r.erros.map((e) => e.codigo);

let n = 0;
function teste(nome, fn) {
  fn();
  n++;
  console.log('✅', nome);
}

teste('12x36: dia 1 diurno + dia 3 diurno é permitido (36h de descanso)', () => {
  const r = validarAlocacao({ regime: R12x36, turno: DIURNO, data: '2026-11-03', alocacoesExistentes: [aloc('2026-11-01', DIURNO)] });
  assert.deepStrictEqual(r, { valido: true, erros: [] });
});

teste('12x36: dias consecutivos são bloqueados', () => {
  const r = validarAlocacao({ regime: R12x36, turno: DIURNO, data: '2026-11-02', alocacoesExistentes: [aloc('2026-11-01', DIURNO)] });
  assert.strictEqual(r.valido, false);
  assert.ok(codigos(r).includes('DESCANSO_INSUFICIENTE'));
  assert.ok(codigos(r).includes('DIAS_CONSECUTIVOS'));
});

teste('12x36: noturno no dia seguinte a um diurno viola o descanso (24h < 36h)', () => {
  const r = validarAlocacao({ regime: R12x36, turno: NOTURNO, data: '2026-11-02', alocacoesExistentes: [aloc('2026-11-01', DIURNO)] });
  assert.ok(codigos(r).includes('DESCANSO_INSUFICIENTE'));
});

teste('12x36: noturno dia 1 + noturno dia 3 é permitido; diurno dia 3 não', () => {
  const base = [aloc('2026-11-01', NOTURNO)];
  assert.strictEqual(validarAlocacao({ regime: R12x36, turno: NOTURNO, data: '2026-11-03', alocacoesExistentes: base }).valido, true);
  assert.strictEqual(validarAlocacao({ regime: R12x36, turno: DIURNO, data: '2026-11-03', alocacoesExistentes: base }).valido, false);
});

teste('12x36: checa também o DIA SEGUINTE já alocado', () => {
  const r = validarAlocacao({ regime: R12x36, turno: DIURNO, data: '2026-11-04', alocacoesExistentes: [aloc('2026-11-05', DIURNO)] });
  assert.ok(codigos(r).includes('DESCANSO_INSUFICIENTE'));
  assert.ok(codigos(r).includes('DIAS_CONSECUTIVOS'));
});

teste('12x36: turno de 8h é incompatível com o regime', () => {
  const r = validarAlocacao({ regime: R12x36, turno: MANHA, data: '2026-11-01', alocacoesExistentes: [] });
  assert.deepStrictEqual(codigos(r), ['TURNO_INCOMPATIVEL']);
});

teste('mesmo dia duas vezes é bloqueado', () => {
  const r = validarAlocacao({ regime: R5x2, turno: MANHA, data: '2026-11-01', alocacoesExistentes: [aloc('2026-11-01', MANHA)] });
  assert.ok(codigos(r).includes('DIA_JA_ALOCADO'));
});

teste('6x1: 6 dias seguidos ok, o 7º é bloqueado', () => {
  const seis = ['01', '02', '03', '04', '05', '06'].map((d) => aloc(`2026-11-${d}`, MANHA));
  assert.strictEqual(validarAlocacao({ regime: R6x1, turno: MANHA, data: '2026-11-07', alocacoesExistentes: seis }).valido, false);
  const cinco = seis.slice(0, 5);
  assert.strictEqual(validarAlocacao({ regime: R6x1, turno: MANHA, data: '2026-11-06', alocacoesExistentes: cinco }).valido, true);
});

teste('5x2: tarde (15h-23h) seguida de manhã (07h) tem só 8h de interjornada', () => {
  const r = validarAlocacao({ regime: R5x2, turno: MANHA, data: '2026-11-02', alocacoesExistentes: [aloc('2026-11-01', TARDE)] });
  assert.deepStrictEqual(codigos(r), ['DESCANSO_INSUFICIENTE']);
});

teste('preencher um buraco que junta duas sequências também conta (5x2)', () => {
  const ex = ['01', '02', '03', '05', '06'].map((d) => aloc(`2026-11-${d}`, MANHA));
  const r = validarAlocacao({ regime: R5x2, turno: MANHA, data: '2026-11-04', alocacoesExistentes: ex });
  assert.ok(codigos(r).includes('DIAS_CONSECUTIVOS'));
});

console.log(`\n${n} testes passaram.`);
