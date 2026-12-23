# Respaldo externo cifrado de la base de datos

Además de las copias automáticas que guarda Supabase en la tabla `cuadernos_respaldo`, conviene tener
una copia **fuera** de Supabase. Esta copia se hace todos los días con GitHub Actions, se cifra con
7-Zip (AES-256) y se guarda 30 días. Es la misma solución que usa Yo te agendo.

## Instalación (una sola vez)

1. En GitHub, cree un repositorio **privado** vacío, por ejemplo `respaldos-micuadernoabierto`.
   No use el repositorio de la página: es público.
2. En ese repositorio cree el archivo `.github/workflows/respaldo.yml` con el contenido de
   `docs/respaldo/respaldo.yml`.
3. En Supabase › Project Settings › Database › Connection string › **Session pooler**, copie la
   conexión (URI) y ponga la contraseña de la base donde dice `[YOUR-PASSWORD]`.
4. En el repositorio privado › Settings › Secrets and variables › Actions, cree dos secretos:
   - `SUPABASE_DB_URL`: la conexión del paso 3.
   - `RESPALDO_CLAVE`: una frase larga que solo usted conozca (guárdela en su gestor de contraseñas).
     Sin ella las copias no se pueden abrir.
5. En la pestaña Actions › "Respaldo de la base de datos" › **Run workflow** para probarlo.
   Debe terminar en verde y dejar un archivo `micuadernoabierto-respaldo-AAAA-MM-DD.7z`.

## Abrir una copia

1. En Actions, abra la ejecución del día y descargue el archivo.
2. Ábralo con 7-Zip y la frase de `RESPALDO_CLAVE`. Trae `roles.sql`, `schema.sql` y `data.sql`.

## Restaurar (solo en una emergencia)

Con la CLI de Supabase y `psql`, sobre un proyecto vacío:

```
psql "CONEXION_DEL_PROYECTO_NUEVO" --single-transaction -v ON_ERROR_STOP=1 \
  -f roles.sql -f schema.sql -c "SET session_replication_role = replica" -f data.sql
```

Para recuperar el cuaderno de un solo docente no hace falta esto: use el menú de la tuerca ›
Respaldos dentro de la app.
