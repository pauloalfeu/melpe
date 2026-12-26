// aviso para colocar o jogo na tela inicial: só no celular, só fora do app e uma única vez
(() => {
  const ios = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const android = /Android/.test(navigator.userAgent);
  const noApp = navigator.standalone || matchMedia('(display-mode:standalone)').matches;
  let pedido = null, visto = false;
  try { visto = !!localStorage.getItem('melpe-instalar'); } catch (e) { /* guia anônima */ }
  if (noApp || visto || !(ios || android)) return;
  const e = i => document.getElementById(i);
  const passos = l => e('insp').replaceChildren(...l.map(t => Object.assign(document.createElement('li'), { textContent: t })));
  const fecha = () => { e('instala').hidden = true; };
  passos(ios
    ? ['Abra esta página no Safari, se ainda não estiver nele.', 'Toque em Compartilhar. Se não achar, toque antes nos três pontinhos.', 'Escolha Adicionar à Tela de Início.', 'Abra o Melpe pelo ícone novo e conecte a planilha por lá.']
    : ['Abra esta página no Chrome, se ainda não estiver nele.', 'Toque nos três pontinhos, no alto.', 'Escolha Adicionar à tela inicial ou Instalar app.', 'Abra o Melpe pelo ícone novo.']);
  // no Android, o Chrome deixa instalar direto por um botão
  addEventListener('beforeinstallprompt', v => {
    v.preventDefault();
    pedido = v;
    e('insp').hidden = true;
    e('insb').hidden = false;
  });
  e('insb').onclick = async () => { const p = pedido; pedido = null; fecha(); if (p) await p.prompt(); };
  if (ios) e('insf').textContent = 'Entendi';
  e('insf').onclick = fecha;
  addEventListener('keydown', v => { if (v.key === 'Escape') fecha(); });
  try { localStorage.setItem('melpe-instalar', '1'); } catch (x) { /* guia anônima */ }
  e('instala').hidden = false;
  e('insf').focus({ preventScroll: true });
})();
