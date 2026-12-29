# JB PERFORMANCE SYSTEM

App de JB.TRAINING para atletas de deportes de equipo y contacto. *Del Gimnasio al Campo.*

**La app está publicada en [jbtraining.pages.dev](https://jbtraining.pages.dev).**

> **Regla de oro:** nunca pases por chat ni escribas en un archivo tus contraseñas ni la clave que Supabase llama **secret**.

## Dónde está cada cosa

| Servicio | Para qué | Límite gratuito que importa |
|---|---|---|
| [GitHub](https://github.com/jbtraining167/jb-performance) | Guardar el código | Ninguno que nos afecte |
| [Supabase](https://supabase.com/dashboard/project/xxewelseqeekopcioick) | Base de datos y cuentas | 500 MB. Se pausa tras una semana sin uso. No hace copias de seguridad |
| [Cloudflare Pages](https://dash.cloudflare.com/?to=/:account/workers-and-pages) | Publicar la app | 20.000 archivos por versión (usamos 23) |

Todo usa el plan gratis: no hace falta cargar una tarjeta. Las cuentas las crea solo el administrador: el registro público lo corta la base de datos.

## Instalarla en el celular

**iPhone:** abrí [jbtraining.pages.dev](https://jbtraining.pages.dev) en **Safari**, tocá **Compartir** y después **Agregar a inicio**. Abrila desde el ícono y ahí iniciá sesión. Si entrás antes de instalarla, te la va a pedir otra vez.

**Android:** abrí la misma dirección en **Chrome** y tocá **Instalar en el celular**. Si no aparece el botón: menú de tres puntos, **Agregar a pantalla principal**.

## Probar que ningún atleta ve los datos de otro

1. Entrá con tu cuenta y creá dos atletas de prueba, con dos emails distintos. No hace falta que existan: `ana@ejemplo.com` y `bruno@ejemplo.com` sirven.
2. En tu celular cerrá sesión, entrá como Ana y registrá la sesión de hoy con RPE 8.
3. En otro celular, o después de cerrar sesión, entrá como Bruno. No tiene que haber nada en su calendario. Registrá RPE 4.
4. Volvé a entrar como Ana: tiene que seguir solo su 8.
5. Entrá con tu cuenta: ves a los dos, cada uno con su RPE.
6. Desactivá a los dos desde su ficha.

Claude puede repetir además la prueba técnica, que intenta saltearse la app y pedirle los datos directo a la base.

**Los timers:** subí el volumen, tocá **Probar sonido** y arrancá un Tabata. Dejá el celular quieto dos minutos: la pantalla no se tiene que apagar. En iPhone hace falta iOS 18.4 o más nuevo.

## Uso diario

- **Atleta nuevo:** Atletas, **Nuevo atleta**, **Compartir acceso**, y se lo mandás por WhatsApp.
- **Se olvidó la contraseña:** su ficha, **Editar datos o contraseña**, **Generar**, **Guardar cambios**.
- **Copia de seguridad:** una vez por mes tocá **Descargar copia de los datos** al final de la lista. Se abre con Excel. Trae atletas y sesiones, no las contraseñas.
- **Volviste de un receso y la app no carga:** entrá a Supabase y tocá **Restore project**.
