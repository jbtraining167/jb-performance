import { registerSW } from 'virtual:pwa-register';

/** Con un timer en marcha, un video subiendo, un panel abierto o alguien escribiendo no se puede recargar. */
const ocupado = () =>
  /\/(correr|subir)$/.test(location.pathname) ||
  document.querySelector('dialog[open], textarea') !== null ||
  document.activeElement instanceof HTMLInputElement;

/** Guarda la app en el celular para que abra sin señal y aplica las versiones nuevas sola. */
export function mantenerActualizada() {
  const aplicar = registerSW({
    onNeedRefresh() {
      const intentar = () => (ocupado() ? setTimeout(intentar, 15_000) : void aplicar(true));
      intentar();
    },
    onRegisteredSW(_ruta, registro) {
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'visible') registro?.update().catch(() => {}); // sin señal, será la próxima
      });
    },
  });
}
