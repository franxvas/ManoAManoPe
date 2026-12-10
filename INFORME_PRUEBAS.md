# Informe de pruebas en el celular (Honor ALT-LX3, Android 14)

APK probado: build `2eb2b5ba` (perfil preview). Fecha: 10/12/2026. Cuenta usada: Galoc Devops (verificada).
Las pruebas se hicieron tocando la app real con adb. Lo que dice "No probado" sigue pendiente.

## Fallos encontrados

| # | Dónde | Qué pasa | Causa | Estado |
|---|-------|----------|-------|--------|
| 1 | Ícono de la app | En el menú de apps sale un cuadro **blanco vacío** | El símbolo es blanco y el fondo del ícono adaptable en `app.json` era `#FFFFFF` | Corregido en `app.json` (fondo `#E11D48`). Falta APK nuevo |
| 2 | Editar perfil → nombre de usuario (@) | No se puede guardar el perfil al poner un usuario, y solo sale "No se pudo actualizar el perfil" | (a) La columna `username` no está en el permiso `grant update(...)` de `profiles` (migración `202610280003`); (b) la app ocultaba el mensaje real del servidor | (b) Corregido: ahora explica el motivo. (a) Migración `202612120001_perfil_username_permiso.sql` **escrita, sin aplicar** |
| 3 | Editar perfil | Si un campo está mal, el error sale pegado al campo (arriba, fuera de vista) y junto al botón no pasa nada | Faltaba un aviso resumen | Corregido: aviso rojo junto al botón con los campos a corregir |
| 4 | Publicar | Aviso verde "Ubicación seleccionada" pero al publicar dice "Selecciona tu distrito…" | El aviso usaba la ubicación del teléfono y el envío exigía la elegida a mano | Corregido en `app/publish/[type].tsx`. Falta APK nuevo |
| 5 | Publicación propia | El botón **"Editar mi publicación"** queda tapado por la barra del sistema | Relleno inferior fijo, sin respetar la barra | Corregido con el borde seguro en `app/listing/[id].tsx` |
| 6 | Publicar y Editar perfil | El botón y los avisos de abajo quedan cortados por la barra del sistema | Las pantallas solo respetaban el borde superior | Corregido (borde inferior añadido) |
| 7 | Explorar | La tarjeta de Promoción quedaba tapada por el menú flotante | Altura fija | Corregido y verificado en el teléfono |

## Funciona bien (probado)
- La app abre sin cerrarse (el cierre al abrir quedó resuelto).
- Inicio: cabecera con logo, buscador, filtros, tarjetas de productos y promociones.
- Explorar: mapa de Google con burbujas, botón de ubicación, Satélite, tarjetas inferiores (ahora completas).
- Perfil: datos, estadísticas, reseñas, menú completo.
- Mis guardados (con pestañas Todos, Publicaciones, Donaciones, Adopciones), Mis publicaciones, Cuenta y seguridad, Centro de ayuda.
- Editar perfil: guarda cambios reales; valida nombre vacío y formato del usuario.
- Publicar → Producto: lista de 10 tipos, validación de campos vacíos, selector Cámara/Galería, foto agregada, categoría, condición.

## Detalles menores (no urgentes)
- El mapa agrupa mal las burbujas cuando está muy alejado (se apilan unas sobre otras).
- El Centro de ayuda dice "El canal de soporte se habilitará en la configuración de producción".

## No probado todavía
Registro e inicio de sesión (correo y Google), recuperar contraseña, buscador y filtros, detalle de publicación completo (carrusel, oferta, contactar), chat y teclado, ofertas y trato, reseñas, denuncias, verificación de identidad y profesional, Comunidad (donaciones, adopciones, eventos, talleres), Agenda, Mis alertas, notificaciones y los otros 9 tipos de publicación.

## Datos de prueba que quedaron
- Es probable que exista una publicación **"PRUEBA QA producto de prueba"** en la cuenta Galoc Devops (S/ 1). Hay que borrarla desde "Mis publicaciones".
- El perfil se restauró a los valores originales.

## Pendiente para el siguiente APK
1. Aplicar `202612120001_perfil_username_permiso.sql` a la base real (con tu aprobación).
2. Compilar APK nuevo (ícono, ubicación al publicar, botones tapados, avisos de perfil).
3. Repetir las pruebas de "No probado".
