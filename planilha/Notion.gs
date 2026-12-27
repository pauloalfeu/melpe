/**
 * Melpe + Notion (opcional). Só use este arquivo se quiser trazer páginas do Notion para o mapa.
 * A chave do Notion fica nas propriedades do script, com o nome notion. Ela nunca vai para o jogo.
 * Este código lê a página e cria, muda, marca e apaga itens e seções. O que ele apaga vai para a lixeira do Notion.
 */
var NOTION_API = 'https://api.notion.com/v1/', NOTION_VERSAO = '2026-03-11', NOTION_LINHAS = 300, NOTION_TEXTO = 500;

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

/** O jogo pede por aqui. ler: devolve a lista de uma página. mudar: leva para a página o que mudou no jogo. */
function notion_(texto) {
  if (!notionChave_()) return { erro: 'Falta a chave do Notion.', cod: 'semnotion' };
  var d = JSON.parse(texto);
  try {
    if (d.ler !== undefined) return { ok: notionLe_(notionId_(d.ler)) };
    if (d.mudar) return { ok: notionMuda_(d.mudar) };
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
  function p1(i) { return !!pedidos[i].uma; }
  var chave = notionChave_(), saida = [], faltam = pedidos.map(function (_, i) { return i; });
  for (var volta = 0; volta < 4 && faltam.length; volta++) {
    var denovo = [], espera = 0;
    for (var a = 0; a < faltam.length; a += 5) {
      var grupo = faltam.slice(a, a + 5);
      UrlFetchApp.fetchAll(grupo.map(function (i) {
        var p = pedidos[i], o = {
          url: NOTION_API + p.caminho, method: p.metodo || (p.corpo ? 'patch' : 'get'), muteHttpExceptions: true,
          headers: { Authorization: 'Bearer ' + chave, 'Notion-Version': NOTION_VERSAO }
        };
        if (p.corpo) { o.contentType = 'application/json'; o.payload = JSON.stringify(p.corpo); }
        return o;
      })).forEach(function (r, j) {
        var cod = r.getResponseCode(), corpo = {}, h = r.getHeaders();
        try { corpo = JSON.parse(r.getContentText()); } catch (x) { }
        saida[grupo[j]] = { cod: cod, corpo: corpo };
        // criar de novo sem saber se já criou deixaria o item repetido
        if (cod === 429 || (cod >= 500 && !p1(grupo[j]))) {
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
  function nivel(b) { return Number(b.type.slice(-1)); }
  function limpa(o) { delete o.vazia; delete o.nivel; return o; }
  function anda(pai) {
    (de[pai] || []).forEach(function (b) {
      var c = b[b.type] || {}, rt = c.rich_text, tx = notionTexto_(rt);
      if (secao && !/^heading_/.test(b.type) && !(b.type === 'paragraph' && !tx) && b.type !== 'divider') secao.vazia = false;
      if (/^heading_/.test(b.type)) {
        if (secao && secao.vazia && nivel(b) <= secao.nivel) por(limpa(secao));
        secao = tx ? { id: b.id, texto: tx.slice(0, 80), feito: false, 'animação': 'secao', link: '', vazia: true, nivel: nivel(b) } : secao;
        dono = null;
        anda(b.id);
        return;
      }
      if (b.type === 'to_do') {
        // o título só aparece quando tem algum item embaixo dele
        if (secao) { por(limpa(secao)); secao = null; }
        var o = { id: b.id, texto: tx.replace(/[;\s]+$/, '').slice(0, NOTION_TEXTO) || 'Item sem texto', feito: c.checked === true, 'animação': '', L: links(rt) };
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
  if (secao && secao.vazia) por(limpa(secao));
  itens.forEach(function (o) {
    if (!o.L) return;
    o.link = o.L[0] || '';
    if (o.L.length > 1) o.mais = o.L.slice(1, 6).join('\n');
    delete o.L;
  });
  return { itens: itens, fora: fora, cortou: cortou };
}

// ---------- escrever no Notion

var NOTION_ID = /^[0-9a-f]{8}-([0-9a-f]{4}-){3}[0-9a-f]{12}$/;

/** Resposta de quem escreve: o bloco, ou null quando ele não existe mais ou o Notion não aceitou o conteúdo. */
function notionEscrito_(r) {
  if (r.cod === 400 || r.cod === 404) return null;
  if (r.cod === 403) throw notionErro_('A conexão não tem permissão para mudar a página.', 'permissao');
  return notionConfere_(r);
}

function notionUm_(caminho, corpo, metodo, uma) {
  return notionEscrito_(notionPede_([{ caminho: caminho, corpo: corpo, metodo: metodo, uma: uma }])[0]);
}

function notionBloco_(id) {
  var b = notionUm_('blocks/' + id);
  return b && !b.in_trash ? b : null;
}

function notionApagaBloco_(id) {
  notionUm_('blocks/' + id, null, 'delete');
}

/** Leva para a página o que mudou no jogo. Pode ser repetido: o que já foi feito não é feito duas vezes. */
function notionMuda_(d) {
  var trava = LockService.getUserLock();
  trava.waitLock(25000);
  try {
    var saida = { ids: {}, avisos: [] };
    notionCria_(notionId_(d.p), (d.novos || []).slice(0, 100), d.denovo === true, saida);
    var marcar = {};
    Object.keys(d.muda || {}).slice(0, 100).forEach(function (k) {
      var m = d.muda[k], id = notionReal_(k, saida);
      if (!id) return;
      if (m.texto === undefined && m.link === undefined) marcar[id] = m.feito === true;
      else notionEdita_(id, m, saida);
    });
    notionMarca_(marcar);
    var some = (d.apaga || []).slice(0, 100).map(function (k) { return notionReal_(k, saida); }).filter(Boolean);
    some.forEach(function (id) { notionApaga_(id, some, saida); });
    return saida;
  } finally {
    trava.releaseLock();
  }
}

/** Item criado no jogo tem um código provisório até o Notion dar o dele. */
function notionReal_(id, saida) {
  id = String(id);
  return NOTION_ID.test(id) ? id : saida.ids[id] || CacheService.getScriptCache().get('novo:' + id) || '';
}

function notionCard_(u) {
  return { type: 'bookmark', bookmark: { url: u } };
}

function notionCria_(pagina, novos, denovo, saida) {
  var grupos = [];
  novos.forEach(function (n) {
    var ja = notionReal_(n.id, saida), g = grupos[grupos.length - 1];
    // um item apagado que voltou pelo Desfazer traz o código antigo, e precisa ser criado de novo
    if (ja && !(NOTION_ID.test(n.id) && !notionBloco_(ja))) { saida.ids[n.id] = ja; return; }
    if (g && !n.secao && n.apos && n.apos[0] === g[g.length - 1].id && g.length < 40) g.push(n);
    else grupos.push([n]);
  });
  grupos.forEach(function (g) {
    var onde = g[0].secao ? null : notionOnde_(g[0].apos || [], saida);
    if (!onde) {
      var f = notionFilhos_(pagina);
      onde = { pai: pagina, depois: [], prox: denovo ? f.slice(-g.length) : [] };
    }
    // o pedido anterior pode ter criado sem a resposta chegar
    if (denovo && onde.prox.length >= g.length && g.every(function (n, i) { return notionIgual_(onde.prox[i], n); })) {
      g.forEach(function (n, i) { notionNovoId_(n.id, onde.prox[i].id, saida); });
      return;
    }
    function manda(comLink) {
      var corpo = {
        children: g.map(function (n) {
          var rt = [{ type: 'text', text: { content: String(n.texto).slice(0, 1900) } }];
          if (n.secao) return { type: 'heading_2', heading_2: { rich_text: rt } };
          var o = { rich_text: rt, checked: n.feito === true };
          var L = comLink ? [n.link].concat(String(n.mais || '').split('\n')).filter(function (u) { return /^https?:\/\//i.test(u || ''); }) : [];
          if (L.length) o.children = L.map(notionCard_);
          return { type: 'to_do', to_do: o };
        })
      };
      if (onde.inicio) corpo.position = { type: 'start' };
      else if (onde.depois.length) corpo.position = { type: 'after_block', after_block: { id: onde.depois[0] } };
      return notionUm_('blocks/' + onde.pai + '/children', corpo, 'patch', true);
    }
    var r = manda(true);
    if (!r && (r = manda(false))) saida.avisos.push('link');
    if (!r) { saida.avisos.push('novo'); return; }
    var L = r.results || [];
    for (var a = 0; a + g.length <= L.length; a++) {
      if (g.every(function (n, i) { return notionIgual_(L[a + i], n); })) {
        g.forEach(function (n, i) { notionNovoId_(n.id, L[a + i].id, saida); });
        break;
      }
    }
  });
}

function notionIgual_(b, n) {
  return b.type === (n.secao ? 'heading_2' : 'to_do') && notionTexto_(b[b.type].rich_text) === String(n.texto).replace(/\s+/g, ' ').trim();
}

function notionNovoId_(de, para, saida) {
  saida.ids[de] = para;
  try { CacheService.getScriptCache().put('novo:' + de, para, 21600); } catch (x) { }
}

/** Todos os blocos logo abaixo de um pai, sem entrar neles. */
function notionFilhos_(pai) {
  var L = [], cursor = '';
  for (var i = 0; i < 20; i++) {
    var c = notionUm_('blocks/' + pai + '/children?page_size=100' + (cursor ? '&start_cursor=' + encodeURIComponent(cursor) : ''));
    if (!c) break;
    L = L.concat(c.results.filter(function (b) { return !b.in_trash; }));
    if (!c.has_more || !c.next_cursor) break;
    cursor = c.next_cursor;
  }
  return L;
}

/** O item novo entra depois do primeiro vizinho que ainda existir, e depois dos links dele. */
function notionOnde_(apos, saida) {
  for (var i = 0; i < apos.length; i++) {
    var id = notionReal_(apos[i], saida), b = id && notionBloco_(id);
    if (!b) continue;
    if (/^heading_/.test(b.type) && (b[b.type].is_toggleable || b.has_children)) return { pai: b.id, inicio: true, depois: [], prox: notionFilhos_(b.id) };
    // item dentro de outro item: o novo entra depois do de fora
    for (var n = 0; n < 6 && b.parent && b.parent.type === 'block_id'; n++) {
      var p = notionBloco_(b.parent.block_id);
      if (!p || p.type !== 'to_do') break;
      b = p;
    }
    var pai = b.parent.block_id || b.parent.page_id, viz = notionVizinhos_(pai, b);
    return { pai: pai, depois: [viz.links.length ? viz.links[viz.links.length - 1].id : b.id], prox: viz.prox };
  }
  return null;
}

function notionLinks_(b) {
  var c = b[b.type] || {};
  if (/^(bookmark|embed|link_preview)$/.test(b.type)) return /^https?:\/\//i.test(c.url || '') ? [c.url] : [];
  return (c.rich_text || []).filter(function (t) { return /^https?:\/\//i.test(t.href || ''); }).map(function (t) { return t.href; });
}

function notionSoLink_(b) {
  if (b.type !== 'paragraph') return /^(bookmark|embed|link_preview)$/.test(b.type) && notionLinks_(b).length > 0;
  return notionLinks_(b).length > 0 && b.paragraph.rich_text.every(function (t) { return !String(t.plain_text || '').trim() || /^https?:\/\//i.test(t.href || ''); });
}

/** Os links soltos logo abaixo de um item são dele. É a mesma regra de quem lê a lista. */
function notionVizinhos_(pai, b) {
  var L = notionFilhos_(pai), i = L.map(function (x) { return x.id; }).indexOf(b.id), links = [], fim = i + 1;
  if (i < 0) return { links: [], prox: [] };
  if (b.type === 'to_do') {
    for (var j = i + 1; j < L.length; j++) {
      if (notionSoLink_(L[j])) { links.push(L[j]); fim = j + 1; }
      else if (!(L[j].type === 'paragraph' && !notionTexto_(L[j].paragraph.rich_text))) break;
    }
  }
  return { links: links, prox: L.slice(fim) };
}

/** Devolve o texto no formato que o Notion aceita de volta, sem perder negrito, cor e menções. */
function notionRt_(rt) {
  return (rt || []).map(function (t) {
    var o = { type: 'text', annotations: t.annotations };
    if (t.type === 'equation') { o.type = 'equation'; o.equation = t.equation; }
    else if (t.type === 'mention' && /^(user|page|database|date)$/.test(t.mention.type)) { o.type = 'mention'; o.mention = t.mention; }
    else o.text = { content: t.text ? t.text.content : t.plain_text, link: t.href ? { url: t.href } : null };
    if (!o.annotations) delete o.annotations;
    return o;
  });
}

function notionMesmo_(a, b) {
  function n(u) {
    u = String(u || '');
    try { u = decodeURIComponent(u); } catch (x) { }
    return u.replace(/\/+$/, '').toLowerCase();
  }
  return n(a) === n(b);
}

function notionEdita_(id, m, saida) {
  var b = notionBloco_(id), corpo = {}, c, rt, dentro = [];
  if (!b) return;
  c = b[b.type];
  if (/^heading_/.test(b.type)) {
    if (m.texto) { corpo[b.type] = { rich_text: [{ type: 'text', text: { content: String(m.texto).slice(0, 1900) } }] }; notionUm_('blocks/' + id, corpo); }
    return;
  }
  if (b.type !== 'to_do') return;
  corpo.to_do = {};
  if (m.feito !== undefined) corpo.to_do.checked = m.feito === true;
  rt = c.rich_text;
  if (m.texto) {
    var L = notionLinks_(b), resto = notionTexto_(rt).replace(/[;\s]+$/, '').slice(NOTION_TEXTO), est = rt.length ? rt[0].annotations : null;
    if (!rt.every(function (t) { return JSON.stringify(t.annotations) === JSON.stringify(est); })) est = null;
    // o texto muda inteiro, e o link que estava nele continua
    rt = [{ type: 'text', plain_text: '', href: L[0] || null, annotations: est, text: { content: (String(m.texto) + resto).slice(0, 1900) } }];
    dentro = L.slice(1).map(notionCard_);
    corpo.to_do.rich_text = notionRt_(rt);
  }
  if (m.link) {
    var de = m.link.de || '', para = m.link.para || '', donos = [b].concat(b.has_children ? notionFilhos_(id).filter(notionSoLink_) : [], notionVizinhos_(b.parent.block_id || b.parent.page_id, b).links), alvo = null, pronto = false;
    donos.forEach(function (x) {
      notionLinks_(x).forEach(function (u) {
        if (!alvo && de && notionMesmo_(u, de)) alvo = { b: x, u: u };
        if (para && notionMesmo_(u, para)) pronto = true;
      });
    });
    if (alvo && alvo.b === b) {
      corpo.to_do.rich_text = notionRt_(rt.map(function (t) {
        var o = JSON.parse(JSON.stringify(t));
        if (o.href === alvo.u) o.href = para && !pronto ? para : null;
        return o;
      }));
    } else if (alvo) {
      var w = alvo.b, q = {}, certo = true;
      if (w.type === 'bookmark' && para && !pronto) certo = notionUm_('blocks/' + w.id, { bookmark: { url: para } });
      else {
        if (w.type === 'paragraph' && notionLinks_(w).length > 1) {
          q.paragraph = { rich_text: notionRt_(w.paragraph.rich_text.filter(function (t) { return t.href !== alvo.u; })) };
          notionUm_('blocks/' + w.id, q);
        } else notionApagaBloco_(w.id);
        if (para && !pronto) dentro.unshift(notionCard_(para));
      }
      if (!certo) saida.avisos.push('link');
    } else if (para && !pronto) dentro.unshift(notionCard_(para));
  }
  if (Object.keys(corpo.to_do).length && !notionUm_('blocks/' + id, corpo)) saida.avisos.push(m.link ? 'link' : 'texto');
  if (dentro.length && !notionUm_('blocks/' + id + '/children', { children: dentro, position: { type: 'start' } }, 'patch', true)) saida.avisos.push('link');
}

/** Vai para a lixeira do Notion, junto com os links do item. Quem tem outros itens dentro não é apagado. */
function notionApaga_(id, some, saida) {
  var b = notionBloco_(id);
  if (!b || !/^(to_do|heading_\d)$/.test(b.type)) return;
  if (b.has_children) {
    var de = notionBlocos_(id), tem = Object.keys(de).some(function (k) {
      return de[k].some(function (x) { return x.type === 'child_page' || x.type === 'child_database' || (x.type === 'to_do' && some.indexOf(x.id) < 0); });
    });
    if (tem) { saida.avisos.push('dentro'); return; }
  }
  var L = b.type === 'to_do' ? notionVizinhos_(b.parent.block_id || b.parent.page_id, b).links : [];
  L.concat([b]).forEach(function (x) { notionApagaBloco_(x.id); });
}

/** Só muda o quadradinho. Se um item foi apagado no Notion, ele é ignorado. */
function notionMarca_(m) {
  var ids = Object.keys(m);
  if (!ids.length) return;
  notionPede_(ids.map(function (k) {
    return { caminho: 'blocks/' + k, corpo: { to_do: { checked: m[k] } } };
  })).forEach(notionEscrito_);
}
