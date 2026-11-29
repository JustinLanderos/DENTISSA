# Despliegue gratuito: Vercel + Render + Neon

```
Navegador ──► Vercel (React + Vite)
                 │  /api/*  (rewrite, mismo origen)
                 ▼
              Render (ASP.NET Core .NET 10, Docker) ──► Neon (PostgreSQL 17)
```

El navegador solo conoce el dominio de Vercel. Las llamadas `/api/...` se reenvían a Render, así que no hay CORS
y la sesión viaja en cookies **HttpOnly** (JavaScript no puede leerlas), `Secure` y `SameSite=Lax`.

Los planes gratuitos cambian con el tiempo: confirma límites y condiciones al registrarte.

---

## 0. Sube el proyecto a GitHub
Crea un repositorio y sube la carpeta completa (`backend/`, `frontend/`, `database/`). No subas `node_modules`, `bin` ni `obj`.

## 1. Base de datos en Neon
1. Crea una cuenta en <https://neon.tech> y un proyecto nuevo con **PostgreSQL 17** (región cercana a México, p. ej. `us-east`).
2. En **Connection Details** copia la cadena `postgresql://usuario:clave@ep-xxxx.neon.tech/neondb?sslmode=require`.
   La API acepta ese formato directamente.
3. No hay que crear tablas: en el primer arranque la API las crea y agrega datos base
   (4 usuarios de ejemplo, servicios, categorías y una oferta).

## 2. API en Render
1. <https://render.com> → **New → Web Service** → conecta tu repositorio.
2. Configura:
   - **Root Directory:** `backend`
   - **Runtime / Language:** `Docker` (detecta el `Dockerfile`)
   - **Instance Type:** Free
   - **Health Check Path:** `/health`
3. En **Environment** agrega:

| Variable | Valor |
|---|---|
| `ConnectionStrings__DefaultConnection` | la URL de Neon del paso 1 |
| `JwtSettings__SecretKey` | una clave aleatoria de 32+ caracteres (`openssl rand -base64 48`) |
| `Seed__AdminEmail` | correo del administrador inicial |
| `Seed__AdminPassword` | contraseña del administrador inicial (8+ caracteres) |

4. **Create Web Service**. Cuando termine, abre `https://TU-API.onrender.com/health` → `{"ok":true}`.

> Si no defines `Seed__AdminPassword`, la API genera una contraseña temporal y la escribe en los **Logs** de Render.

## 3. Frontend en Vercel
1. Edita `frontend/vercel.json` y cambia `TU-API.onrender.com` por el dominio real de tu servicio en Render.
2. <https://vercel.com> → **Add New → Project** → importa el repositorio.
3. **Root Directory:** `frontend` · **Framework Preset:** Vite · **no definas `VITE_API_URL`**.
4. **Deploy**. Entra a la URL de Vercel e inicia sesión con el administrador del paso 2.

## 4. Pasa tus datos reales (opcional)
La API arranca con datos de ejemplo. Si quieres conservar lo que tenías en SQL Server:
1. Restaura `DENTISSA.bak` en tu SQL Server local y ejecuta `database/sqlserver/01_actualizacion_dentissa.sql`.
2. Deja que la API cree el esquema (paso 2) y **vacía** las tablas de ejemplo, o crea otra base en Neon.
3. Con **DBeaver** (gratis): clic derecho en las tablas de SQL Server → *Export Data* → *Database* → destino la base de Neon
   (mapea cada tabla a la existente con el mismo nombre).
4. Ejecuta `database/postgres/04_reiniciar_secuencias.sql` para que los nuevos registros no choquen con los ids importados.

Las contraseñas ya están cifradas con BCrypt, así que los usuarios existentes siguen entrando con su contraseña.

## 5. Datos de demostración (opcional)
Desde el editor SQL de Neon, ejecuta en orden lo que necesites:
- `database/postgres/03_pacientes_odontograma_demo.sql` – 8 pacientes con historial y odontograma (contraseña `Paciente123`).
- `database/postgres/01_diez_citas_por_doctor.sql` – 10 citas por doctor.
- `database/postgres/02_borrar_citas_demo.sql` – borra las citas de ejemplo.

`00_esquema.sql` solo hace falta si prefieres crear las tablas tú antes de arrancar la API.

## Cosas a tener en cuenta
- **Arranque en frío:** el servicio gratuito de Render se duerme tras ~15 min sin tráfico y la primera visita puede tardar
  cerca de un minuto. Puedes mantenerlo despierto con un monitor gratuito (p. ej. UptimeRobot) que llame a `/health` cada 10 minutos.
- **Neon** también suspende la base por inactividad; despierta en segundos y la API reintenta la conexión al arrancar.
- **Zona horaria:** el contenedor usa `America/Mexico_City` para que las citas "de hoy" coincidan con la clínica.
- **Cambia las contraseñas** de los usuarios de ejemplo (`laura.mendez@`, `carlos.ruiz@`, `recepcion@dentissa.com`) o bórralos desde el panel.

## Desarrollo local
```
docker compose up -d          # PostgreSQL local
cd backend && dotnet run      # crea tablas y datos base al arrancar (puerto 5058 en Development)
cd frontend && npm install && npm run dev
```
