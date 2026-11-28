// js/dados.js - Camada de dados 100% no navegador (localStorage), sem servidor.
// Guarda funcionários e escala; os dados sobrevivem ao F5 e funcionam offline.
const Dados = (() => {
  const CHAVE = 'shiftRoster:v1';

  const REGIMES = [
    { id: 1, codigo: '12x36', jornada_horas: 12, descanso_horas: 36, max_dias_consecutivos: 1 },
    { id: 2, codigo: '6x1', jornada_horas: 8, descanso_horas: 11, max_dias_consecutivos: 6 },
    { id: 3, codigo: '5x2', jornada_horas: 8, descanso_horas: 11, max_dias_consecutivos: 5 },
  ];

  const TURNOS = [
    { id: 1, nome: 'Diurno 12h', hora_inicio: '07:00', duracao_horas: 12 },
    { id: 2, nome: 'Noturno 12h', hora_inicio: '19:00', duracao_horas: 12 },
    { id: 3, nome: 'Manhã 8h', hora_inicio: '07:00', duracao_horas: 8 },
    { id: 4, nome: 'Tarde 8h', hora_inicio: '15:00', duracao_horas: 8 },
    { id: 5, nome: 'Noite 8h', hora_inicio: '23:00', duracao_horas: 8 },
  ];

  // ---------- localStorage ----------
  function ler() {
    try {
      const d = JSON.parse(localStorage.getItem(CHAVE));
      if (d && Array.isArray(d.funcionarios) && Array.isArray(d.escala)) return d;
    } catch (e) { /* dados corrompidos: começa do zero */ }
    return { funcionarios: [], escala: [], proximoId: 1 };
  }

  function salvar(d) {
    localStorage.setItem(CHAVE, JSON.stringify(d));
  }

  function limparTudo() {
    localStorage.removeItem(CHAVE);
  }

  // ---------- Funcionários ----------
  function listarFuncionarios() {
    return ler().funcionarios.slice().sort((a, b) => a.nome.localeCompare(b.nome));
  }

  function criarFuncionario({ nome, cargo, regimeId }) {
    const d = ler();
    const f = { id: d.proximoId++, nome: nome.trim(), cargo: (cargo || '').trim(), regimeId };
    d.funcionarios.push(f);
    salvar(d);
    return f;
  }

  // Remove o funcionário e toda a escala dele (cascata)
  function removerFuncionario(id) {
    const d = ler();
    d.funcionarios = d.funcionarios.filter((f) => f.id !== id);
    d.escala = d.escala.filter((e) => e.funcionarioId !== id);
    salvar(d);
  }

  // ---------- Escala ----------
  // Alocações de um funcionário como mapa { 'YYYY-MM-DD': { id, turno_nome, hora_inicio, duracao_horas } }
  function mapaDoFuncionario(escala, funcionarioId) {
    const mapa = {};
    escala
      .filter((e) => e.funcionarioId === funcionarioId)
      .forEach((e) => {
        const t = TURNOS.find((x) => x.id === e.turnoId);
        mapa[e.data] = { id: e.id, turno_id: t.id, turno_nome: t.nome, hora_inicio: t.hora_inicio, duracao_horas: t.duracao_horas };
      });
    return mapa;
  }

  // Dados do calendário de um mês ('YYYY-MM'): um objeto por funcionário, com suas alocações por data
  function matriz(mes) {
    const [ano, m] = mes.split('-').map(Number);
    const d = ler();
    const dados = listarFuncionarios().map((f) => {
      const r = REGIMES.find((x) => x.id === f.regimeId);
      return {
        id: f.id,
        nome: f.nome,
        cargo: f.cargo,
        regime: r.codigo,
        jornada_horas: r.jornada_horas,
        descanso_horas: r.descanso_horas,
        max_dias_consecutivos: r.max_dias_consecutivos,
        alocacoes: mapaDoFuncionario(d.escala, f.id), // todas as datas, inclusive de outros meses
      };
    });
    return { diasNoMes: new Date(Date.UTC(ano, m, 0)).getUTCDate(), dados };
  }

  // Valida (mesmas regras do calendário) e só então grava: a "segunda camada" de segurança
  function alocar({ funcionarioId, turnoId, data }) {
    const d = ler();
    const f = d.funcionarios.find((x) => x.id === funcionarioId);
    const turno = TURNOS.find((t) => t.id === turnoId);
    if (!f || !turno || !RegrasEscala.dataValida(data)) {
      return { ok: false, erros: [{ codigo: 'DADOS_INVALIDOS', mensagem: 'Dados inválidos.' }] };
    }
    const regime = REGIMES.find((r) => r.id === f.regimeId);
    const alocacoesExistentes = Object.entries(mapaDoFuncionario(d.escala, f.id)).map(([dt, a]) => ({
      data: dt,
      hora_inicio: a.hora_inicio,
      duracao_horas: a.duracao_horas,
    }));
    const r = RegrasEscala.validarAlocacao({ regime, turno, data, alocacoesExistentes });
    if (!r.valido) return { ok: false, erros: r.erros };

    d.escala.push({ id: d.proximoId++, funcionarioId, turnoId, data });
    salvar(d);
    return { ok: true };
  }

  function removerAlocacao(id) {
    const d = ler();
    d.escala = d.escala.filter((e) => e.id !== id);
    salvar(d);
  }

  // Dias trabalhados e horas totais por funcionário no mês
  function resumo(mes) {
    const d = ler();
    return listarFuncionarios().map((f) => {
      const doMes = d.escala.filter((e) => e.funcionarioId === f.id && e.data.slice(0, 7) === mes);
      const horas = doMes.reduce((soma, e) => soma + TURNOS.find((t) => t.id === e.turnoId).duracao_horas, 0);
      return { nome: f.nome, dias: doMes.length, horas };
    });
  }

  return { REGIMES, TURNOS, listarFuncionarios, criarFuncionario, removerFuncionario, limparTudo, matriz, alocar, removerAlocacao, resumo };
})();
