/**
 * Melpe: liga o jogo à planilha.
 * Este código só enxerga a planilha onde ele está. Nada mais da sua conta.
 * Ele não guarda senha nem dado seu: a chave fica nas propriedades do projeto.
 * @OnlyCurrentDoc
 */

// Como achar cada linha: a coluna que serve de código em cada aba
var CHAVE = {
  Projetos: ['id'], Fases: ['id'], Passos: ['id'], Links: ['projeto', 'ordem'], Tarefas: ['id'], Itens: ['id'],
  Perfil: ['campo'], Lojinha: ['item'], Moedas: ['id'], Dias: ['data'], Focos: ['id'], 'Diário': ['id']
};
// Colunas de data: 'dia' guarda só o dia, 'hora' guarda dia e hora
var DATAS = {
  Tarefas: { 'última vez completa': 'dia' }, Lojinha: { 'comprado em': 'hora' }, Moedas: { data: 'hora' },
  Dias: { data: 'dia' }, Focos: { data: 'hora' }, 'Diário': { data: 'hora' }
};
// Colunas de marcar, para as linhas novas também ganharem o quadradinho
var MARCAR = { Fases: ['concluída', 'moedas pagas'], Passos: ['feito'], Itens: ['feito'], Lojinha: ['em uso'] };
// Só destas abas o jogo pode apagar linhas. O histórico nunca é apagado.
var PODE_APAGAR = { Fases: 1, Passos: 1, Links: 1, Tarefas: 1, Itens: 1, 'Diário': 1 };

/** Quem abrir o endereço no navegador vê só este recado. Nenhum dado sai daqui. */
function doGet() {
  return texto_('Melpe conectado. Cole este endereço no jogo, junto com a sua chave.');
}

/** O jogo fala com a planilha por aqui. Sem a chave certa, nada é lido nem mudado. */
function doPost(e) {
  try {
    var p = JSON.parse(e.postData.contents), certa = PropertiesService.getScriptProperties().getProperty('chave');
    if (!certa || typeof p.chave !== 'string' || p.chave.trim() !== certa) return texto_(JSON.stringify({ erro: 'A chave não confere.', cod: 'chave' }));
    if (p.acao === 'carregar') return texto_(JSON.stringify({ ok: carregar_() }));
    if (p.acao === 'salvar') return texto_(JSON.stringify({ ok: salvar_(p.dados) }));
    return texto_(JSON.stringify({ erro: 'Pedido desconhecido.' }));
  } catch (x) {
    return texto_(JSON.stringify({ erro: String(x && x.message || x) }));
  }
}

/** PASSO 1: rode uma vez no editor. Autoriza, confere a planilha e mostra a sua chave no registro. */
function minhaChave() {
  var p = PropertiesService.getScriptProperties();
  if (!p.getProperty('chave')) p.setProperty('chave', novaChave_());
  var d = JSON.parse(carregar_());
  console.log('Tudo certo! Achei ' + d.Projetos.length + ' projetos e ' + d.Tarefas.length + ' tarefas.');
  console.log('A sua chave: ' + p.getProperty('chave'));
}

/** Só se a chave vazar: cria outra. A antiga para de funcionar na hora. */
function trocarChave() {
  PropertiesService.getScriptProperties().setProperty('chave', novaChave_());
  minhaChave();
}

/** O jogo chama ao abrir: devolve todas as abas. */
function carregar_() {
  var ss = SpreadsheetApp.getActiveSpreadsheet(), fuso = ss.getSpreadsheetTimeZone(), tudo = {};
  Object.keys(CHAVE).forEach(function (nome) {
    var t = ler_(ss, nome, fuso);
    tudo[nome] = t.linhas.map(function (l) {
      var o = {};
      t.cab.forEach(function (c, i) { if (c) o[c] = sair_(nome, c, l[i], fuso); });
      return o;
    }).filter(function (o) { return CHAVE[nome].every(function (c) { return o[c] !== ''; }); });
  });
  return JSON.stringify(tudo);
}

/** O jogo chama a cada mudança. Recebe só o que mudou: m = linhas novas ou mudadas, x = linhas apagadas. */
function salvar_(texto) {
  var mudou = JSON.parse(texto), trava = LockService.getScriptLock();
  trava.waitLock(20000);
  try {
    var ss = SpreadsheetApp.getActiveSpreadsheet(), fuso = ss.getSpreadsheetTimeZone();
    Object.keys(mudou).forEach(function (nome) {
      if (!CHAVE[nome]) throw new Error('A aba ' + nome + ' não faz parte do jogo.');
      if (nome === 'Perfil') perfil_(ss, mudou[nome].m || {});
      else gravar_(ss, nome, mudou[nome].m || {}, mudou[nome].x || [], fuso);
    });
    SpreadsheetApp.flush();
  } finally {
    trava.releaseLock();
  }
  return 'ok';
}

// ---------- daqui para baixo são peças internas (o _ no fim impede que sejam chamadas de fora)
// devolve sempre texto simples: assim ninguém consegue chamar as funções daqui por uma página
function texto_(t) {
  return ContentService.createTextOutput(t).setMimeType(ContentService.MimeType.JSON);
}

function novaChave_() {
  return (Utilities.getUuid() + Utilities.getUuid()).replace(/-/g, '');
}

function ler_(ss, nome, fuso) {
  var aba = ss.getSheetByName(nome);
  if (!aba) throw new Error('Não achei a aba ' + nome + '. Ela mudou de nome?');
  var v = aba.getDataRange().getValues(), cab = v[0].map(function (c) { return String(c).trim(); }), onde = {};
  CHAVE[nome].forEach(function (c) {
    if (cab.indexOf(c) < 0) throw new Error('Na aba ' + nome + ', não achei a coluna ' + c + '.');
  });
  var linhas = v.slice(1);
  linhas.forEach(function (l, i) {
    var k = CHAVE[nome].map(function (c) { return sair_(nome, c, l[cab.indexOf(c)], fuso); });
    if (k.some(function (x) { return x === ''; })) return;
    k = k.join(':');
    if (!(k in onde)) onde[k] = i;
  });
  return { aba: aba, cab: cab, linhas: linhas, onde: onde };
}

function sair_(nome, c, v, fuso) {
  if (v instanceof Date) {
    var tipo = (DATAS[nome] || {})[c];
    return tipo === 'hora' ? v.getTime() : Utilities.formatDate(v, fuso, tipo === 'dia' ? 'yyyy-MM-dd' : 'dd/MM/yyyy');
  }
  return v === null || v === undefined ? '' : v;
}

function entrar_(nome, c, v, fuso) {
  var tipo = (DATAS[nome] || {})[c];
  if (tipo && v !== '') return tipo === 'hora' ? new Date(v) : Utilities.parseDate(v, fuso, 'yyyy-MM-dd');
  return seguro_(v);
}

// Um texto como "=1+1" ou "25/12" viraria conta ou data. O apóstrofo na frente avisa a planilha que é texto.
function seguro_(v) {
  if (typeof v !== 'string' || v === '') return v;
  return /^[=+\-@']/.test(v) || (/\d/.test(v) && !/^[a-z]+\d/.test(v)) || /^(true|false|verdadeiro|falso)$/i.test(v) ? "'" + v : v;
}

function gravar_(ss, nome, m, x, fuso) {
  var t = ler_(ss, nome, fuso), n0 = t.linhas.length, ini = Infinity, fim = -1, novas = 0;
  Object.keys(m).forEach(function (k) {
    var i = t.onde[k], l = m[k];
    if (i === undefined) {
      // só cria se a linha veio inteira; se ela foi apagada na planilha, o pedaço que chegou é ignorado
      if (!CHAVE[nome].every(function (c) { return l[c] !== undefined && l[c] !== ''; })) return;
      i = t.linhas.length;
      t.linhas.push(t.cab.map(function () { return ''; }));
      t.onde[k] = i;
      novas++;
    }
    Object.keys(l).forEach(function (c) {
      var j = t.cab.indexOf(c);
      if (j < 0) throw new Error('Na aba ' + nome + ', não achei a coluna ' + c + '.');
      var v = entrar_(nome, c, l[c], fuso);
      t.linhas[i][j] = typeof v === 'string' ? l[c] : v;
    });
    ini = Math.min(ini, i);
    fim = Math.max(fim, i);
  });
  var fora = {};
  if (PODE_APAGAR[nome]) x.forEach(function (k) { if (t.onde[k] !== undefined) fora[t.onde[k]] = 1; });
  var L = t.linhas.filter(function (_, i) { return !fora[i]; }), tirou = t.linhas.length - L.length;
  if (tirou) {
    ini = Math.min.apply(null, [ini].concat(Object.keys(fora).map(Number)));
    fim = L.length - 1;
  }
  var largura = t.cab.length;
  if (L.length + 1 > t.aba.getMaxRows()) t.aba.insertRowsAfter(t.aba.getMaxRows(), L.length + 101 - t.aba.getMaxRows());
  if (L.length > n0) (MARCAR[nome] || []).forEach(function (c) {
    var j = t.cab.indexOf(c);
    if (j >= 0) t.aba.getRange(n0 + 2, j + 1, L.length - n0, 1).insertCheckboxes();
  });
  if (fim >= ini) {
    var bloco = L.slice(ini, fim + 1).map(function (l) { return l.map(seguro_); });
    t.aba.getRange(ini + 2, 1, bloco.length, largura).setValues(bloco);
  }
  if (L.length < n0) {
    var resto = t.aba.getRange(L.length + 2, 1, n0 - L.length, largura);
    resto.clearContent();
    resto.clearDataValidations();
  }
}

// No Perfil só a coluna valor muda, célula por célula, para não encostar nas contas automáticas
function perfil_(ss, m) {
  var t = ler_(ss, 'Perfil', ''), j = t.cab.indexOf('valor');
  if (j < 0) throw new Error('Na aba Perfil, não achei a coluna valor.');
  Object.keys(m).forEach(function (k) {
    if (t.onde[k] === undefined) return;
    var cel = t.aba.getRange(t.onde[k] + 2, j + 1);
    if (!cel.getFormula()) cel.setValue(seguro_(m[k].valor));
  });
}
