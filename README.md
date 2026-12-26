# Mi Cuaderno Abierto · prototipo

Ver en línea: https://micuadernoabierto.com/

Prototipo interactivo de una plataforma de registro docente para Costa Rica (MVP).
Todo está en un solo archivo `index.html`: no necesita servidor, base de datos ni instalación.

Funciones: pasar lista por lección (presente, ausente, justificada, tardía, fuga, lección sin clase),
historial y resumen de asistencia, gestión de estudiantes con papelera, configuración de componentes
y porcentajes, registro de notas con cálculo automático y validación, y reporte de notas por período
con descarga en PDF y CSV (UTF-8, separado por punto y coma).

Desarrollado por Mauricio Araya

## Página de inicio (Landing Cristal)

Quien visita el sitio sin sesión ve primero la página de inicio pública (funciones, para quién es,
cómo funciona, capturas, planes y preguntas frecuentes). Los botones "Ingresar" y "Crear cuenta"
abren el mismo formulario de acceso de siempre. No se muestra cuando ya hay una sesión guardada,
cuando la app se abre instalada en la pantalla de inicio, cuando se llega desde un enlace del correo
(recuperar contraseña o confirmar cuenta) ni al abrir `https://micuadernoabierto.com/?app`.
Los estilos llevan el prefijo `lc-` y las capturas (datos ficticios) están en `img/`.

Los **Términos y condiciones** y el **Aviso de privacidad** se abren desde el pie de la página, desde
la casilla de registro y desde la tuerca › Acerca de.

## Verificación contra robots (Cloudflare Turnstile)

El ingreso, el registro, "Olvidé mi contraseña" y el reenvío de confirmación envían un token de
Cloudflare Turnstile (widget "Mi Cuaderno Abierto", modo Gestionado, solo para micuadernoabierto.com;
la clave del sitio es pública y está en `index.html`). Supabase lo verifica con la clave secreta en
Authentication › Attack Protection. Casi siempre es invisible; solo aparece si Cloudflare duda.

## Documentos de apoyo

- `docs/correos-supabase/`: plantillas en español para los correos de Supabase Auth.
- `docs/respaldo/`: respaldo externo cifrado con GitHub Actions (va en un repositorio privado aparte).

Los datos son ficticios y se guardan solo en el navegador de cada persona (localStorage).
Las reglas de evaluación (porcentajes, redondeo, nota mínima) son ejemplos y deben confirmarse.
No existe integración con el MEP ni con el SEA: la carga al SEA es manual.

## Publicar en GitHub Pages

1. Cree un repositorio nuevo en GitHub (por ejemplo `CuadernoAbierto`).
2. Suba `index.html` y este `README.md` a la rama `main`.
3. En el repositorio, abra Settings › Pages.
4. En "Build and deployment", elija "Deploy from a branch", rama `main` y carpeta `/ (root)`. Guarde.
5. En uno o dos minutos la página queda en `https://micuadernoabierto.com/`.

## Cuentas de usuario (Supabase)

El prototipo puede usar inicio de sesión con correo y contraseña y guardar los datos en Supabase.
Sin configurar, funciona en modo demostración local.

1. Cree un proyecto en https://supabase.com.
2. En SQL Editor, ejecute el archivo `supabase.sql` de este repositorio.
3. En Authentication › URL Configuration, ponga como Site URL `https://micuadernoabierto.com/`
   y agréguela también en Redirect URLs.
4. En `index.html`, complete `SB_URL` (Project URL) y `SB_KEY` (clave pública "publishable" o "anon").
   Nunca use la clave "secret" ni "service_role" en la página.

## Planes y pagos

Cada docente necesita un plan vigente para usar el sistema: **mensual (₡2 000)** o **anual (₡12 430)**. El pago se hace por SINPE Móvil o transferencia y el administrador lo registra a mano.

1. **Cuenta aprobada sin plan:** al entrar ve la pantalla "Active su plan para empezar" con los precios y los datos de pago.
2. **Aviso:** desde 4 días antes del vencimiento aparece un aviso una vez al día. Además, en la tuerca está siempre el botón "Cómo renovar mi plan" para pagar por adelantado.
3. **Correo:** 2 días antes del vencimiento (o menos, si pagó con menos días) le llega un recordatorio por correo con los precios y los datos de pago. Lo envía la función `recordatorio-planes`, que una tarea diaria (`pg_cron`, 7:00 a. m. de Costa Rica) llama; manda un solo correo por cada fecha de vencimiento (columna `aviso_vence`).
3. **Bloqueo:** sin días de gracia. El día siguiente al vencimiento el acceso queda bloqueado por completo; los datos no se borran.
4. **Registrar un pago:** tuerca › Solicitudes de acceso › Aprobadas › "Registrar pago". El nuevo período se suma al que aún tenga la cuenta.
5. **Datos de pago** (SINPE Móvil, IBAN, a nombre de quién): tuerca › Solicitudes de acceso › "Datos de pago". Solo los ven docentes con sesión iniciada; no aparecen en la página pública.
6. **Pagos recibidos:** tuerca › Solicitudes de acceso › "Pagos recibidos". Muestra los pagos por mes (o todo el historial) con el total, lo recibido por SINPE Móvil y por transferencia, y cuántos planes mensuales y anuales hubo. Se puede descargar en CSV.
7. **Cortesía:** la cuenta de administración y la cuenta de pruebas en vivo no vencen. Desde "Registrar pago" se puede dejar otra cuenta como cortesía.

La base de datos hace cumplir el bloqueo: las reglas de `cuadernos` y `cuadernos_respaldo` exigen `plan_vigente()`. Los pagos quedan en la tabla `pagos` y solo se registran con las funciones `registrar_pago` y `dar_cortesia`, que verifican que quien llama sea administrador.

## Sincronización y uso sin internet

- Cada dispositivo guarda en la nube solo si la nube no cambió desde su última lectura. Si otro dispositivo guardó antes, se unen los cambios de ambos (unión a tres vías por registro).
- Los cambios hechos sin conexión quedan pendientes en el dispositivo y se suben al volver la conexión, aunque se haya cerrado el navegador.
- `sw.js` y `manifest.webmanifest` permiten instalar la aplicación y abrirla sin internet. El trabajador de servicio solo guarda archivos del sitio; nunca guarda datos de Supabase.
