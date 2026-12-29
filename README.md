# JB PERFORMANCE SYSTEM

App de JB.TRAINING para atletas de deportes de equipo y contacto. *Del Gimnasio al Campo.*

Esta guía es para dejarla funcionando sin saber programar. Conviene hacer los pasos 1 a 4 desde una computadora: son unos 30 minutos, una sola vez.

> **Regla de oro:** nunca pases por chat ni escribas en un archivo tus contraseñas ni la clave que Supabase llama **secret**. La clave **publishable** sí se puede compartir.

## Qué vas a usar

| Servicio | Para qué | Límite gratuito que importa |
|---|---|---|
| GitHub | Guardar el código | Ninguno que nos afecte |
| Supabase | Base de datos y cuentas | 500 MB. Se pausa tras una semana sin uso. No hace copias de seguridad |
| Cloudflare Pages | Publicar la app | 500 publicaciones por mes |

## Paso 1. GitHub

1. Creá una cuenta en [github.com](https://github.com).
2. Conectala con Claude en [claude.ai/connect-github](https://claude.ai/connect-github).
3. Avisale a Claude. Te va a mostrar un formulario para crear el repositorio: dejalo **privado**.
4. Claude sube el código ahí.

## Paso 2. Supabase

**Crear el proyecto**

1. Entrá a [supabase.com](https://supabase.com) y creá una cuenta (podés usar la de GitHub).
2. Tocá **New project**. Nombre: `jb-performance`. Región: **South America (São Paulo)**. Plan: **Free**.
3. En la contraseña de la base tocá **Generate a password** y guardala en un lugar seguro. La app no la usa.

**Crear las tablas y las reglas de seguridad**

4. En GitHub abrí `supabase/migrations/20261229000000_etapa_1.sql` y copiá todo con el botón de copiar.
5. En Supabase: menú **SQL Editor**, pegalo y tocá **Run**. Tiene que decir *Success*. Si pide confirmación, aceptala.

**Crear tu usuario de administrador**

6. Menú **Authentication**, **Users**, **Add user**, **Create new user**. Poné tu email y una contraseña larga, y dejá marcado **Auto Confirm User**.
7. Volvé a **SQL Editor**, pegá el contenido de `supabase/crear_administrador.sql` y tocá **Run**. Tiene que responder *Listo: sos administrador*.

**Cerrar el registro público**

8. Menú **Authentication**, **Sign In / Providers**. Apagá **Allow new users to sign up** y guardá.

**Instalar la función que crea atletas**

9. Menú **Edge Functions**, **Deploy a new function**, **Via Editor**.
10. Borrá el código de ejemplo y pegá el de `supabase/functions/atletas/index.ts`.
11. En el nombre poné exactamente `atletas` y tocá **Deploy function**.

## Paso 3. Conectar la app con la base

1. En Supabase, menú **Settings**, **API Keys**: copiá la **Publishable key** (empieza con `sb_publishable_`).
2. Copiá también la dirección del proyecto, que es del tipo `https://abcdefgh.supabase.co`. Está en el botón **Connect**, arriba.
3. Pasale esos dos datos a Claude. Los guarda en el archivo `.env`. No son secretos: viajan dentro de la app y no dan acceso a nada sin una cuenta.

## Paso 4. Publicar en Cloudflare

1. Creá una cuenta en [dash.cloudflare.com](https://dash.cloudflare.com).
2. Menú **Workers & Pages**, **Create application**. Al pie de la página tocá el enlace para seguir con **Pages** y elegí **Import an existing Git repository**.
3. Conectá GitHub, dale acceso solo a este repositorio y elegilo.
4. Completá:
   - **Project name:** `jbtraining`. Va a ser tu dirección: `jbtraining.pages.dev`. Si está ocupado, elegí otro.
   - **Production branch:** `main`
   - **Framework preset:** None
   - **Build command:** `npm run build`
   - **Build output directory:** `dist`
5. Tocá **Save and Deploy** y esperá un par de minutos.

Desde ahora, cada cambio que Claude guarde en GitHub se publica solo.

## Paso 5. Instalarla en el celular

**iPhone:** abrí la dirección en **Safari**, tocá **Compartir** y después **Agregar a inicio**. Abrila desde el ícono y ahí iniciá sesión. Si entrás antes de instalarla, te la va a pedir otra vez.

**Android:** abrí la dirección en **Chrome** y tocá **Instalar en el celular**. Si no aparece el botón: menú de tres puntos, **Agregar a pantalla principal**.

## Paso 6. Probar que ningún atleta ve los datos de otro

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
