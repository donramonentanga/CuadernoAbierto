# Correos de Supabase en español

Plantillas para los correos que envía Supabase Auth (confirmar cuenta, recuperar contraseña, etc.),
con el mismo diseño de los avisos de aprobación.

Dónde se pegan: Supabase › Authentication › Emails › Templates. En cada plantilla se cambia el
**Subject** (asunto) y se pega el contenido del archivo en **Message body** (pestaña Source).

| Plantilla en Supabase | Asunto | Archivo |
|---|---|---|
| Confirm signup | Confirme su correo en Mi Cuaderno Abierto | 1-confirmar-cuenta.html |
| Reset Password | Cambie su contraseña de Mi Cuaderno Abierto | 2-recuperar-contrasena.html |
| Change Email Address | Confirme su nuevo correo en Mi Cuaderno Abierto | 3-cambiar-correo.html |
| Magic Link | Su enlace para entrar a Mi Cuaderno Abierto | 4-enlace-de-acceso.html |
| Invite user | Le invitaron a Mi Cuaderno Abierto | 5-invitacion.html |

No cambie `{{ .ConfirmationURL }}`, `{{ .Email }}` ni `{{ .NewEmail }}`: Supabase los reemplaza.

También en Authentication › SMTP Settings: **Sender name** = `Mi Cuaderno Abierto`.
