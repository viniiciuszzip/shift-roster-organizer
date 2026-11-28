// js/app.js - Interface: monta o calendário no DOM e bloqueia células inválidas ANTES do clique.
// Os dados vêm de Dados (localStorage); as regras vêm de RegrasEscala. O DOM é só um reflexo dos dados.

const $ = (id) => document.getElementById(id);
const estado = { celulas: [] }; // células vazias do calendário, para a validação no DOM

function mostrarMensagem(texto, tipo) {
  const el = $('mensagem');
  el.textContent = texto;
  el.className = 'mensagem ' + tipo;
}

function limparMensagem() {
  $('mensagem').className = 'mensagem';
}

function celula(tag, texto, classe) {
  const el = document.createElement(tag);
  if (texto !== undefined) el.textContent = texto;
  if (classe) el.className = classe;
  return el;
}

function opcao(valor, texto) {
  return Object.assign(document.createElement('option'), { value: valor, textContent: texto });
}

const sigla = (aloc) => aloc.turno_nome[0] + aloc.duracao_horas; // ex.: D12, N12, M8
const dataBR = (data) => data.split('-').reverse().join('/');

// ---------- Selects ----------
function carregarBase() {
  $('regime').replaceChildren(...Dados.REGIMES.map((r) => opcao(r.id, r.codigo)));
  $('turno').replaceChildren(
    ...Dados.TURNOS.map((t) => opcao(t.id, `${t.nome} (${t.hora_inicio}, ${t.duracao_horas}h)`))
  );
}

// ---------- Calendário ----------
function carregarMatriz() {
  const mes = $('mes').value;
  if (!mes) return;

  const { diasNoMes, dados } = Dados.matriz(mes);
  const [ano, m] = mes.split('-').map(Number);
  const tabela = $('matriz');
  tabela.replaceChildren();
  estado.celulas = [];

  // Cabeçalho: um dia por coluna (fim de semana em destaque)
  const trHead = document.createElement('tr');
  trHead.append(celula('th', 'Funcionário'));
  for (let d = 1; d <= diasNoMes; d++) {
    const diaSemana = new Date(ano, m - 1, d).getDay(); // 0 = domingo, 6 = sábado
    trHead.append(celula('th', d, diaSemana === 0 || diaSemana === 6 ? 'fim-semana' : ''));
  }
  tabela.append(trHead);

  // Uma linha por funcionário
  for (const f of dados) {
    const tr = document.createElement('tr');

    const tdNome = celula('td', f.nome, 'nome');
    tdNome.append(celula('small', `${f.cargo || 'sem cargo'} · ${f.regime}`));
    const btnRemover = celula('button', '✕');
    btnRemover.title = 'Remover funcionário';
    btnRemover.onclick = () => removerFuncionario(f);
    tdNome.firstChild.after(btnRemover);
    tr.append(tdNome);

    for (let d = 1; d <= diasNoMes; d++) {
      const data = `${mes}-${String(d).padStart(2, '0')}`;
      const aloc = f.alocacoes[data];
      const td = celula('td', aloc ? sigla(aloc) : '', aloc ? 'dia ocupado' : 'dia');
      if (aloc) td.title = `${aloc.turno_nome} (${aloc.hora_inicio})`;
      td.onclick = () => cliqueCelula(td, f, data, aloc);
      if (!aloc) estado.celulas.push({ td, f, data });
      tr.append(td);
    }
    tabela.append(tr);
  }

  aplicarBloqueios();
  carregarResumo(mes);
}

function carregarResumo(mes) {
  const tabela = $('resumo');
  tabela.replaceChildren();
  const head = document.createElement('tr');
  ['Funcionário', 'Dias trabalhados', 'Horas totais'].forEach((t) => head.append(celula('th', t)));
  tabela.append(head);
  for (const r of Dados.resumo(mes)) {
    const tr = document.createElement('tr');
    [r.nome, r.dias, r.horas + 'h'].forEach((v) => tr.append(celula('td', v)));
    tabela.append(tr);
  }
}

// ---------- Validação NO DOM (antes de permitir o clique) ----------
// Percorre as células vazias, cruza com o array de alocações do funcionário
// (dia anterior/seguinte, descanso, dias seguidos) e bloqueia as que violam as regras.
function aplicarBloqueios() {
  const t = Dados.TURNOS.find((x) => x.id === Number($('turno').value));
  if (!t) return;
  const turno = { nome: t.nome, hora_inicio: t.hora_inicio, duracao_horas: t.duracao_horas };

  for (const { td, f, data } of estado.celulas) {
    const alocacoesExistentes = Object.entries(f.alocacoes).map(([d, a]) => ({
      data: d,
      hora_inicio: a.hora_inicio,
      duracao_horas: a.duracao_horas,
    }));
    const regime = {
      codigo: f.regime,
      jornada_horas: f.jornada_horas,
      descanso_horas: f.descanso_horas,
      max_dias_consecutivos: f.max_dias_consecutivos,
    };
    const r = RegrasEscala.validarAlocacao({ regime, turno, data, alocacoesExistentes });

    td.classList.toggle('bloqueado', !r.valido);
    td._erros = r.erros;
    td.title = r.valido ? '' : r.erros.map((e) => e.mensagem).join('\n');
  }
}

// ---------- Ações ----------
function cliqueCelula(td, funcionario, data, aloc) {
  limparMensagem();

  // Célula ocupada: remove a alocação
  if (aloc) {
    Dados.removerAlocacao(aloc.id);
    return carregarMatriz();
  }

  // Célula bloqueada pela validação no DOM: o clique não faz nada além de explicar o motivo
  if (td.classList.contains('bloqueado')) {
    const motivos = td._erros.map((e) => '• ' + e.mensagem).join('\n');
    return mostrarMensagem(`🚫 ${funcionario.nome} — alocação bloqueada.\n${motivos}`, 'erro');
  }

  // Célula livre: aloca (Dados.alocar valida de novo antes de gravar)
  const r = Dados.alocar({ funcionarioId: funcionario.id, turnoId: Number($('turno').value), data });
  if (r.ok) {
    td.classList.add('sucesso');
    mostrarMensagem(`✅ ${funcionario.nome}: turno alocado em ${dataBR(data)}.`, 'ok');
    setTimeout(carregarMatriz, 400);
  } else {
    td.classList.add('erro');
    mostrarMensagem(`❌ ${funcionario.nome} — alocação bloqueada.\n` + r.erros.map((e) => '• ' + e.mensagem).join('\n'), 'erro');
    setTimeout(() => td.classList.remove('erro'), 1500);
  }
}

function removerFuncionario(f) {
  if (!confirm(`Remover ${f.nome} e toda a sua escala?`)) return;
  Dados.removerFuncionario(f.id);
  carregarMatriz();
}

$('formFuncionario').addEventListener('submit', (e) => {
  e.preventDefault();
  Dados.criarFuncionario({ nome: $('nome').value, cargo: $('cargo').value, regimeId: Number($('regime').value) });
  e.target.reset();
  limparMensagem();
  carregarMatriz();
});

$('btnLimpar').addEventListener('click', () => {
  if (!confirm('Apagar todos os funcionários e toda a escala?')) return;
  Dados.limparTudo();
  limparMensagem();
  carregarMatriz();
});

$('mes').addEventListener('change', carregarMatriz);
$('turno').addEventListener('change', aplicarBloqueios); // revalida o calendário ao trocar o turno

// ---------- Início ----------
const hoje = new Date();
$('mes').value = `${hoje.getFullYear()}-${String(hoje.getMonth() + 1).padStart(2, '0')}`;
carregarBase();
carregarMatriz();
