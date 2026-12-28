// Dia, noite ou automático. Carrega antes do estilo, para a tela já nascer na cor certa.
/* aparência: dia, noite ou auto. No automático, a noite vai das 19h30 às 6h, sempre no horário do aparelho */
const NOITE_DE=19*60+30,NOITE_ATE=6*60,APA='melpe-aparencia';let modoA='dia';try{const v=localStorage.getItem(APA);if(['dia','noite','auto'].includes(v))modoA=v}catch{}
const minA=()=>{const d=new Date;return d.getHours()*60+d.getMinutes()},eNoite=()=>modoA==='noite'||modoA==='auto'&&(minA()>=NOITE_DE||minA()<NOITE_ATE);
let noiteOn=false;const pintaA=()=>{noiteOn=eNoite();document.documentElement.classList.toggle('nox',noiteOn);document.querySelector('meta[name=theme-color]')?.setAttribute('content',noiteOn?'#2a2154':'#ffc7ad')};pintaA();
