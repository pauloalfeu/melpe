// tela de espera, usada enquanto o jogo busca a planilha
function melpeTela(texto, tentar, detalhe) {
  const e = i => document.getElementById(i);
  e('abre').hidden = !texto;
  if (!texto) return;
  e('abret').textContent = texto;
  e('abrer').style.display = tentar ? 'none' : '';
  e('abreb').hidden = !tentar;
  e('abreb').onclick = tentar || null;
  e('abrem').hidden = !detalhe;
  e('abrem').textContent = detalhe || '';
}
