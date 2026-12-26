// pedido para colocar o jogo na tela inicial: só no celular, só fora do app e uma única vez
(() => {
  const ua = navigator.userAgent;
  const ios = /iPhone|iPad|iPod/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const noApp = navigator.standalone || matchMedia('(display-mode:standalone)').matches;
  let visto = false;
  try { visto = !!localStorage.getItem('melpe-instalar'); } catch (e) { /* guia anônima */ }
  if (noApp || visto || !(ios || /Android/.test(ua))) return;
  const e = i => document.getElementById(i);
  const fecha = () => { e('instala').hidden = true; };
  let pedido = null;
  const mostra = texto => {
    e('inst').textContent = 'Adicione o Melpe à tela inicial';
    e('insd').textContent = texto;
    e('insb').textContent = pedido ? 'Adicionar' : 'Entendi';
    e('insa').hidden = !!pedido;
    e('insf').hidden = !pedido;
    e('instala').hidden = false;
    e('insc').focus({ preventScroll: true });
    try { localStorage.setItem('melpe-instalar', '1'); } catch (x) { /* guia anônima */ }
  };
  // este botão abre o pedido do próprio Android; o iPhone não oferece isso para sites
  e('insb').onclick = async () => { const p = pedido; pedido = null; fecha(); if (p) await p.prompt(); };
  e('insf').onclick = fecha;
  addEventListener('keydown', v => { if (v.key === 'Escape') fecha(); });
  if (ios) {
    mostra(/Safari\//.test(ua) ? 'Toque em Compartilhar, depois em Ver mais e em Adicionar à Tela de Início.' : 'Abra esta página no Safari para poder adicionar.');
    return;
  }
  const espera = setTimeout(() => mostra('Abra o menu do navegador e escolha Adicionar à tela inicial.'), 4000);
  addEventListener('beforeinstallprompt', v => {
    v.preventDefault();
    clearTimeout(espera);
    pedido = v;
    mostra('Ele abre em tela cheia, como um app.');
  });
})();
