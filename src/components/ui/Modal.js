export function Modal({ titulo, contenido, onClose }) {
  const backdrop = document.createElement('div');
  backdrop.className = 'modal-backdrop';

  const modal = document.createElement('div');
  modal.className = 'modal-content';

  const header = document.createElement('div');
  header.style.display = 'flex';
  header.style.justifyContent = 'space-between';
  header.style.marginBottom = '1rem';
  const title = document.createElement('h3');
  title.textContent = titulo;
  header.appendChild(title);

  let closed = false;
  const close = () => {
    if (closed) return;
    closed = true;
    backdrop.remove();
    document.removeEventListener('keydown', keyHandler);
    if (onClose) onClose();
  };

  const btnClose = document.createElement('button');
  btnClose.textContent = '✕';
  btnClose.setAttribute('aria-label', 'Cerrar ventana');
  btnClose.style.background = 'none';
  btnClose.style.border = 'none';
  btnClose.style.cursor = 'pointer';
  btnClose.addEventListener('click', close);

  header.appendChild(btnClose);
  modal.appendChild(header);
  modal.appendChild(contenido);
  backdrop.appendChild(modal);

  const keyHandler = (event) => {
    if (event.key === 'Escape') close();
  };
  document.addEventListener('keydown', keyHandler);

  return backdrop;
}
