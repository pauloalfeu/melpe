/**
 * Melpe + Notion (opcional). Só use este arquivo se quiser trazer páginas do Notion para o mapa.
 * A chave do Notion fica nas propriedades do script, com o nome notion. Ela nunca vai para o jogo.
 * Este código só lê a página e marca ou desmarca quadradinhos. Ele não cria nem apaga nada no Notion.
 */
var NOTION_API = 'https://api.notion.com/v1/', NOTION_VERSAO = '2026-03-11', NOTION_LINHAS = 300;

/** Rode uma vez no editor, depois de guardar a chave. O Google pede a permissão para falar com o Notion. */
function testarNotion() {
  if (!notionChave_()) {
    console.log('Falta guardar a chave. Em Configurações do projeto, crie uma propriedade do script chamada notion.');
    return;
  }
  var r = notionPede_([{ caminho: 'users/me' }])[0];
  if (r.cod === 200) console.log('Tudo certo! O Notion respondeu para a conexão ' + (r.corpo.name || 'sem nome') + '.');
  else console.log(r.cod === 401 ? 'O Notion não aceitou a chave. Copie de novo e troque na propriedade notion.' : 'O Notion respondeu com o erro ' + r.cod + '. Tente de novo daqui a pouco.');
}

/** O jogo pede por aqui. ler: devolve a lista de uma página. marcar: muda só o quadradinho dos itens. */
function notion_(texto) {
  if (!notionChave_()) return { erro: 'Falta a chave do Notion.', cod: 'semnotion' };
  var d = JSON.parse(texto);
  try {
    if (d.ler !== undefined) return { ok: notionLe_(notionId_(d.ler)) };
    if (d.marcar) return { ok: notionMarca_(d.marcar) };
  } catch (x) {
    if (x.cod) return { erro: x.message, cod: x.cod };
    // o Google recusa a chamada enquanto a permissão nova não for aceita
    if (/permiss|autoriza|authoriz/i.test(String(x))) return { erro: 'Falta aceitar a permissão do Google.', cod: 'semnotion' };
    throw x;
  }
  return { erro: 'Pedido desconhecido.' };
}

function notionChave_() {
  return String(PropertiesService.getScriptProperties().getProperty('notion') || '').trim();
}

function notionErro_(texto, cod) {
  var e = new Error(texto);
  e.cod = cod;
  return e;
}

function notionId_(id) {
  if (!/^[0-9a-f]{8}-?([0-9a-f]{4}-?){3}[0-9a-f]{12}$/.test(id)) throw notionErro_('Link de página inválido.', 'pagina');
  return id;
}

/** Faz vários pedidos de uma vez, em grupos pequenos, e espera quando o Notion pede calma. */
function notionPede_(pedidos) {
  var chave = notionChave_(), saida = [], faltam = pedidos.map(function (_, i) { return i; });
  for (var volta = 0; volta < 4 && faltam.length; volta++) {
    var denovo = [], espera = 0;
    for (var a = 0; a < faltam.length; a += 5) {
      var grupo = faltam.slice(a, a + 5);
      UrlFetchApp.fetchAll(grupo.map(function (i) {
        var p = pedidos[i], o = {
          url: NOTION_API + p.caminho, method: p.corpo ? 'patch' : 'get', muteHttpExceptions: true,
          headers: { Authorization: 'Bearer ' + chave, 'Notion-Version': NOTION_VERSAO }
        };
        if (p.corpo) { o.contentType = 'application/json'; o.payload = JSON.stringify(p.corpo); }
        return o;
      })).forEach(function (r, j) {
        var cod = r.getResponseCode(), corpo = {}, h = r.getHeaders();
        try { corpo = JSON.parse(r.getContentText()); } catch (x) { }
        saida[grupo[j]] = { cod: cod, corpo: corpo };
        if (cod === 429 || cod >= 500) {
          denovo.push(grupo[j]);
          espera = Math.max(espera, Number(h['Retry-After'] || h['retry-after']) || volta + 1);
        }
      });
    }
    faltam = denovo;
    if (!faltam.length || espera > 15 || volta === 3) break;
    Utilities.sleep(espera * 1000);
  }
  return saida;
}

function notionConfere_(r) {
  if (r.cod === 200) return r.corpo;
  if (r.cod === 401) throw notionErro_('O Notion não aceitou a chave.', 'semnotion');
  if (r.cod === 400 || r.cod === 403 || r.cod === 404) throw notionErro_('Não consegui abrir essa página.', 'pagina');
  throw notionErro_('O Notion não respondeu agora.', 'ocupado');
}

function notionLe_(id) {
  var pag = notionConfere_(notionPede_([{ caminho: 'pages/' + id }])[0]);
  if (pag.in_trash) throw notionErro_('Essa página está na lixeira.', 'pagina');
  // Se a página não mudou desde a última leitura, devolve a lista guardada. O Notion marca a hora
  // da mudança só até o minuto, então a lista guardada só vale se foi lida depois daquele minuto acabar.
  var cache = CacheService.getScriptCache(), nome = 'notion:' + pag.id, agora = Date.now(), g = null;
  try { g = JSON.parse(cache.get(nome)); } catch (x) { }
  if (g && g.e === pag.last_edited_time && g.t >= Date.parse(g.e) + 90000) return g.r;
  var titulo = '';
  Object.keys(pag.properties || {}).forEach(function (k) {
    var p = pag.properties[k];
    if (p.type === 'title') titulo = notionTexto_(p.title);
  });
  var r = notionLista_(pag.id, notionBlocos_(pag.id));
  r.id = pag.id;
  r.nome = titulo || 'Página do Notion';
  try { cache.put(nome, JSON.stringify({ e: pag.last_edited_time, t: agora, r: r }), 21600); } catch (x) { }
  return r;
}

/** Busca os blocos da página, e os blocos de dentro deles, sem entrar nas subpáginas. */
function notionBlocos_(id) {
  var de = {}, fila = [{ id: id, fundo: 0 }], pedidos = 0;
  de[id] = [];
  while (fila.length && pedidos < 90) {
    var vez = fila.splice(0, 15), prox = [];
    pedidos += vez.length;
    notionPede_(vez.map(function (f) {
      return { caminho: 'blocks/' + f.id + '/children?page_size=100' + (f.cursor ? '&start_cursor=' + encodeURIComponent(f.cursor) : '') };
    })).forEach(function (r, i) {
      var f = vez[i], c = notionConfere_(r);
      c.results.forEach(function (b) {
        if (b.in_trash) return;
        de[f.id].push(b);
        if (b.has_children && f.fundo < 5 && !/^(child_page|child_database|table|unsupported)$/.test(b.type)) {
          de[b.id] = [];
          prox.push({ id: b.id, fundo: f.fundo + 1 });
        }
      });
      if (c.has_more && c.next_cursor) prox.unshift({ id: f.id, cursor: c.next_cursor, fundo: f.fundo });
    });
    fila = prox.concat(fila);
  }
  return de;
}

function notionTexto_(rt) {
  return (rt || []).map(function (t) { return t.plain_text || ''; }).join('').replace(/\s+/g, ' ').trim();
}

/** Título vira seção, quadradinho vira item, e o link de dentro ou logo abaixo do item vira o link dele. */
function notionLista_(id, de) {
  var itens = [], fora = { textos: 0, fotos: 0, paginas: 0, outros: 0 }, secao = null, dono = null, cortou = 0;
  function por(o) {
    if (itens.length >= NOTION_LINHAS) { cortou++; return; }
    o.ordem = itens.length + 1;
    o['descrição'] = '';
    itens.push(o);
  }
  function link(u) {
    if (!dono || !/^https?:\/\//i.test(u || '')) return false;
    if (dono.L.indexOf(u) < 0) dono.L.push(u);
    return true;
  }
  function links(rt) {
    return (rt || []).filter(function (t) { return /^https?:\/\//i.test(t.href || ''); }).map(function (t) { return t.href; });
  }
  function anda(pai) {
    (de[pai] || []).forEach(function (b) {
      var c = b[b.type] || {}, rt = c.rich_text, tx = notionTexto_(rt);
      if (/^heading_/.test(b.type)) {
        secao = tx ? { id: b.id, texto: tx.slice(0, 80), feito: false, 'animação': 'secao', link: '' } : secao;
        dono = null;
        anda(b.id);
        return;
      }
      if (b.type === 'to_do') {
        // o título só aparece quando tem algum item embaixo dele
        if (secao) { por(secao); secao = null; }
        var o = { id: b.id, texto: tx.replace(/[;\s]+$/, '').slice(0, 200) || 'Item sem texto', feito: c.checked === true, 'animação': '', L: links(rt) };
        por(o);
        dono = o;
        anda(b.id);
        dono = o;
        return;
      }
      if (/^(bookmark|embed|link_preview)$/.test(b.type)) {
        if (!link(c.url)) fora.outros++;
        return;
      }
      if (b.type === 'paragraph') {
        if (!tx) return;
        var ls = links(rt), so = rt.every(function (t) { return !String(t.plain_text || '').trim() || /^https?:\/\//i.test(t.href || ''); });
        if (!(so && dono && ls.length)) { fora.textos++; if (pai === id) dono = null; }
        else ls.forEach(link);
      } else if (/^(image|video|file|pdf|audio)$/.test(b.type)) fora.fotos++;
      else if (/^(child_page|child_database)$/.test(b.type)) fora.paginas++;
      else if (rt && tx) { fora.textos++; dono = null; }
      else if (b.type === 'divider') dono = null;
      else if (!/^(column_list|column|synced_block|table_of_contents|breadcrumb)$/.test(b.type)) fora.outros++;
      anda(b.id);
    });
  }
  anda(id);
  itens.forEach(function (o) {
    if (!o.L) return;
    o.link = o.L[0] || '';
    if (o.L.length > 1) o.mais = o.L.slice(1, 6).join('\n');
    delete o.L;
  });
  return { itens: itens, fora: fora, cortou: cortou };
}

/** Só muda o quadradinho. Se um item foi apagado no Notion, ele é ignorado. */
function notionMarca_(m) {
  var ids = Object.keys(m).slice(0, 100);
  notionPede_(ids.map(function (k) {
    return { caminho: 'blocks/' + notionId_(k), corpo: { to_do: { checked: m[k] === true } } };
  })).forEach(function (r) {
    if (r.cod !== 400 && r.cod !== 404) notionConfere_(r);
  });
  return 'ok';
}
