# Panel de administración · Mano a Mano PE

Web aparte (React + Vite) para los dos administradores. Verifica documentos de profesionales y negocios,
modera denuncias y suspende, desactiva o reactiva cuentas. Se despliega en Vercel.

## Seguridad

- Usa **solo la clave publicable** de Supabase. Nunca pongas la `service_role` ni la contraseña de la base aquí.
- El acceso lo decide la base de datos: cada función `admin_*` llama a `is_admin()` en el servidor.
  Ocultar un botón no protege nada; una cuenta normal que llame a esas funciones recibe un error.
- Los administradores se asignan **a mano** con `supabase/seed_admins.sql`. No hay forma de volverse admin desde la app ni el panel.
- Los documentos están en el bucket privado `verification-docs` y se abren con enlaces firmados de 2 minutos.
- Cada acción queda en `admin_audit_log` (pestaña "Registro").

## Puesta en marcha

1. Aplicar la migración `supabase/migrations/202612090001_admin_panel_cuentas.sql` al proyecto de Supabase.
2. Que las dos personas tengan cuenta (registrarse en la app) y ejecutar `supabase/seed_admins.sql` en el SQL Editor.
3. Copiar `.env.example` a `.env` y completar la URL y la clave publicable.
4. `npm install` y `npm run dev`.

## Despliegue en Vercel

1. Importar el repositorio y poner **Root Directory** = `admin-panel`.
2. Variables de entorno: `VITE_SUPABASE_URL` y `VITE_SUPABASE_PUBLISHABLE_KEY`.
3. `vercel.json` ya trae el rewrite de SPA y cabeceras de seguridad (`X-Frame-Options`, `noindex`, etc.).

## Cuentas desactivadas por inactividad

`deactivate_inactive_accounts()` desactiva a quien lleve 90 días sin abrir la app y se programa a diario con `pg_cron`.
Si la extensión no está disponible, la migración sigue y hay que habilitar `pg_cron` en *Database → Extensions* y programarla.
Desactivar **no** toca las publicaciones; suspender sí las pausa. La persona desactivada se reactiva sola al iniciar sesión;
una suspensión solo la levanta un administrador.

## Denuncias, suspensiones y apelaciones

- **Publicaciones denunciadas** y **Personas denunciadas**: las denuncias llegan desde la app (botón en la publicación y en el perfil).
  Desde el panel se descartan o se confirman; confirmar una denuncia a una persona la suspende.
- Toda suspensión lleva un **tipo** y un motivo (que la persona ve). Los tipos `incumplimiento`, `spam` y `otro` **se pueden apelar**;
  `fraude` es **definitiva** y no tiene apelación desde la app.
- **Apelaciones**: la persona suspendida escribe su caso (mín. 20 caracteres, máx. 2 apelaciones por suspensión).
  Aceptar la reactiva; rechazar exige una respuesta que ella ve en la app.
- El CV y los certificados (verificación profesional) solo los puede enviar quien tiene al menos un servicio publicado.
