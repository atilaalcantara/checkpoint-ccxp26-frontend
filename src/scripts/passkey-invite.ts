import { registerPasskey, session } from './admin-api';

const button = document.querySelector<HTMLButtonElement>('[data-register]')!;
const status = document.querySelector<HTMLElement>('[data-status]')!;
let token = '';
function readInvite() {
  token = location.hash.slice(1);
  history.replaceState(null, '', location.pathname);
  button.disabled = !/^[A-Za-z0-9_-]{43}$/.test(token);
  status.textContent = button.disabled ? 'Convite inválido. Peça um novo QR code.' : '';
}
readInvite();
window.addEventListener('hashchange', readInvite);
button.addEventListener('click', async () => {
  button.disabled = true;
  try {
    status.textContent = 'Preparando cadastro…';
    await session().catch(() => {});
    await registerPasskey(token);
    status.textContent = 'Passkey cadastrada! Agora você pode entrar no painel com ela.';
  } catch {
    status.textContent = 'Não foi possível concluir. Peça um novo convite e tente novamente.';
  }
});
