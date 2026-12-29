# JB PERFORMANCE SYSTEM

App web instalable para JB.TRAINING. El dueño no programa: explicale cada paso en castellano rioplatense, sin tecnicismos. Se construye por etapas; hacé solo la que pida.

## Cómo está armada
- React + Vite + TypeScript en `src/`, una carpeta por sección: `ingreso`, `asistencia`, `atletas` (panel del administrador), `timers`, y `compartido`.
- Supabase en `supabase/`: migraciones SQL y la función `atletas`, que crea y edita cuentas con la clave secreta.
- Base real: proyecto de Supabase `xxewelseqeekopcioick`. Las migraciones y la función se instalan con el conector de Supabase de Claude; probalas antes en la base local.
- Publicada en https://jbtraining.pages.dev, proyecto `jbtraining` de Cloudflare Pages, por subida directa: **subir a `main` no publica**. Con el conector de Cloudflare: compilar, pedir `upload-token`, subir `dist/` a `/pages/assets/upload` y `/pages/assets/upsert-hashes`, y crear el deployment con `manifest`, `branch=main` y el archivo `_headers`. La clave de cada archivo es blake3(base64 + extensión sin punto), 32 caracteres.
- `.env` tiene solo datos públicos. La clave `secret` no va nunca en el repositorio.

## Reglas
- Los permisos viven en la base (RLS y grants), nunca solo en la pantalla. Tabla nueva: `revoke all`, permisos explícitos, políticas con `privado.rol_activo()` y su prueba en `pruebas/seguridad.test.ts`.
- Una migración aplicada no se edita: se agrega otra.
- "Hoy" es siempre hora de Argentina: `privado.hoy()` en la base, `hoy()` en `compartido/fechas.ts`.
- Una sesión por atleta y por día. La semana empieza el lunes.
- Sin registro público: lo corta la base (migración `sin_registro_publico`), aunque el panel lo permita.
- La única alerta es 5 días o más sin registrar. El dueño descartó la de RPE.
- Diseño: negro, blanco y verde `#9cd404`; Bebas Neue e Inter. Ámbar solo para alertas, rojo solo para errores y borrar. Sin emojis, botones grandes, pocos pasos. El monograma está en `compartido/Logo.tsx`.
- Los timers tienen que andar sin señal, y la app no se recarga con uno en marcha (`actualizar.ts`).

## Comandos
- `npm run dev`, `npm run build`, `npm test`.
- Base local (con Docker): `npx supabase start`. Después `npm run test:seguridad` y `node pruebas/sembrar-ejemplo.ts` para cargar datos de ejemplo. Los dos borran los usuarios de la base local.
- `npx vite build --mode prueba` compila la versión final contra la base local.

## Próximas etapas (no hechas)
2. **Videos.** El atleta sube video con ejercicio, carga, repeticiones y RPE; el administrador corrige. Tabla `videos` con `atleta_id`, y bucket privado de Storage con una carpeta por atleta (`<atleta_id>/...`) y la misma regla que `sesiones`. El plan gratuito da 1 GB en total y 50 MB por archivo: hay que achicar el video en el celular o cambiar de servicio. Decidirlo con el dueño antes. Sumar los hosts de video a la CSP en `public/_headers`.
3. **Muro de avisos y comentarios**, y más adelante análisis automático de video.

Una sección nueva es una carpeta en `src/`, una entrada en `MENU` y su ruta en `App.tsx`.
