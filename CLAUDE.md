# JB PERFORMANCE SYSTEM

App web instalable para JB.TRAINING. El dueño no programa: explicale cada paso en castellano rioplatense, sin tecnicismos. Se construye por etapas; hacé solo la que pida.

## Cómo está armada
- React + Vite + TypeScript en `src/`, una carpeta por sección: `ingreso`, `asistencia`, `atletas` (panel del administrador), `timers`, `videos`, `comunidad` (publicaciones, comentarios, integrantes y fotos), `perfil`, y `compartido`.
- Supabase en `supabase/`: migraciones SQL y la función `atletas`, que crea y edita cuentas con la clave secreta.
- Base real: proyecto de Supabase `xxewelseqeekopcioick`. Las migraciones y la función se instalan con el conector de Supabase de Claude; probalas antes en la base local.
- Publicada en https://jbtraining.pages.dev, proyecto `jbtraining` de Cloudflare Pages, por subida directa: **subir a `main` no publica**. Con el conector de Cloudflare: compilar, pedir `upload-token`, subir `dist/` a `/pages/assets/upload` y `/pages/assets/upsert-hashes`, y crear el deployment con `manifest`, `branch=main` y el archivo `_headers`. Tarda alrededor de un minuto en verse en todas las rutas. La clave de cada archivo es blake3(base64 + extensión sin punto), 32 caracteres.
- `.env` tiene solo datos públicos. La clave `secret` no va nunca en el repositorio.

## Reglas
- Los permisos viven en la base (RLS y grants), nunca solo en la pantalla. Tabla nueva: `revoke all`, permisos explícitos, políticas con `privado.rol_activo()` y su prueba en `pruebas/seguridad.test.ts`.
- Una migración aplicada no se edita: se agrega otra.
- "Hoy" es siempre hora de Argentina: `privado.hoy()` en la base, `hoy()` en `compartido/fechas.ts`.
- Una sesión por atleta y por día. La semana empieza el lunes.
- Sin registro público: lo corta la base (migración `sin_registro_publico`), aunque el panel lo permita.
- Videos: depósito privado `videos` de Supabase, `<atleta_id>/<video_id>.mp4`. Primero se sube el archivo, después la fila. Se achican en el celular (`videos/achicar.ts`: 720p, 60 s como máximo, sin sonido ni ubicación). El atleta ve las notas recién con `corregido_en`.
- A los 30 días de corregido se borra solo el archivo; lo hace la app del administrador al abrirse (`limpiarVencidos`). Los archivos se borran siempre por la API de Storage, nunca por SQL. El tope de 800 MB lo aplica la base. Un archivo ya abierto puede seguir accesible hasta una hora para la misma persona, por la copia temporal de Supabase.
- Entre atletas se ve: nombre, deporte y lo que cada uno complete en `presentaciones` (foto, club, puesto, descripción, Instagram, WhatsApp). Email, asistencia, RPE, videos y `datos_privados` (nacimiento, peso, altura, objetivo, lesiones) los ven solo el atleta y el administrador. La única puerta para conocer a otro es la vista `comunidad`; no agregarle datos sin preguntar al dueño.
- Fotos: depósito privado `fotos`, `<autor_id>/<id>.jpg`, tope de 150 MB. Se achican en el celular (`comunidad/fotos.ts`), que además les saca la ubicación. No se reemplazan nunca: foto nueva, nombre nuevo; por eso el celular las guarda (`runtimeCaching`). Las sueltas las borra la app del administrador (`limpiarFotos`).
- Todos publican y comentan; borra el autor o el administrador; fija solo el administrador. No hay notificaciones: el aviso es el número del menú.
- La única alerta es 5 días o más sin registrar. El dueño descartó la de RPE.
- Diseño: negro, blanco y verde `#9cd404`; Bebas Neue e Inter. Ámbar solo para alertas, rojo solo para errores y borrar. Sin emojis, botones grandes, pocos pasos. El monograma está en `compartido/Logo.tsx`; el ícono de instalación (`public/logo-*.png`) sale del logo redondo que pasó el dueño. Después de generar imágenes, abrirlas y mirarlas.
- Los timers tienen que andar sin señal, y la app no se recarga con uno en marcha (`actualizar.ts`).

## Comandos
- `npm run dev`, `npm run build`, `npm test`.
- Base local (con Docker): `npx supabase start`. Después `npm run test:seguridad` y `node pruebas/sembrar-ejemplo.ts` para cargar datos de ejemplo. Los dos borran los usuarios de la base local.
- Para probar la subida de videos hace falta Chrome completo: el Chromium de Playwright no trae H.264.
- `npx vite build --mode prueba` compila la versión final contra la base local.

## Próximas etapas (no hechas)
- Análisis automático de video, cuando el dueño lo pida.
- Dominio propio: `jbtraining.com` está ocupado. Cambiarlo obliga a cada atleta a instalar la app de nuevo.

Una sección nueva es una carpeta en `src/`, una entrada en `MENU` y su ruta en `App.tsx`.
