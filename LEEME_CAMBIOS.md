# Dentissa — qué cambió y cómo ponerlo a funcionar

## 1. Base de datos (hazlo primero)
1. Restaura `DENTISSA.bak` en SQL Server como siempre.
2. Ejecuta `database/01_actualizacion_dentissa.sql` (se puede correr varias veces). Crea:
   - `Secretarias` (registro propio de la secretaria: turno, fecha de ingreso, extensión, nº de empleado)
   - `Odontograma` (estado por diente FDI y por cara, por paciente)
   - `Trabajadores.CedulaProfesional` (registro propio del doctor)
   - rol `doctor` permitido, y crea la fila en `Clientes` de usuarios `cliente` que no la tenían.

## 2. Backend (.NET 9)
`cd backend && dotnet build && dotnet run` (puerto 5058). **No pude compilarlo en mi entorno**: si `dotnet build` marca algo, avísame.

## 3. Frontend
`cd frontend && npm install && npm run dev`. Vite redirige `/api` al backend (puerto 5058).
Si usas otro servidor, define `VITE_API_URL`.

## Qué hay por rol
- **Público**: landing nueva. "Agendar" sin cuenta abre el registro.
- **Paciente** (`/portal`): agendar (solo horarios libres), mis citas (cancelar), historial clínico, odontograma (solo lectura), perfil y cambio de contraseña.
- **Secretaria** (`/panel`): agenda (confirmar, reprogramar, cancelar, nueva cita), pacientes (alta, ficha médica, expediente, odontograma solo lectura).
- **Doctor** (`/panel`): su agenda, registrar consulta, examen clínico y **editar odontograma**.
- **Admin** (`/panel`): todo lo anterior + **Personal**: alta de doctor (cédula, especialidad, servicios), secretaria (turno, ingreso…) y administrador; eliminar.

## Seguridad corregida
- `UsuariosController` y `Dashboard` estaban abiertos: ahora exigen sesión/rol.
- El registro público siempre crea `cliente` y ya crea su fila en `Clientes`.
- Un paciente solo ve y modifica sus propios datos (se toma del token).
- Un paciente puede tener máx. 3 citas activas (constante `MaxCitasActivas` en `PortalController`).

## Pendiente / a tener en cuenta
- Servicios, Ofertas y Comentarios del admin siguen con datos de ejemplo (no tenían backend); se muestran con un aviso.
- Cuentas de admin/doctor/secretaria que ya existan conservan su contraseña.

## Servicios y Ofertas funcionales (admin)

**Backend:** `ServiciosController` (`api/servicios`: listar, crear, editar, activar/ocultar, eliminar, categorías) y `OfertasController` (`api/ofertas`: crear, editar, activar/desactivar, eliminar). Ambos solo para rol `admin`.
- Una oferta tiene estado: vigente, programada, vencida o inactiva. No se permiten dos ofertas activas con fechas que se traslapen para el mismo servicio.
- Un servicio o una oferta con citas asociadas no se puede eliminar (responde 409); se oculta o se desactiva.
- El catálogo público (`GET api/citas/servicios`) ya devuelve `descuento` y `precioFinal`, y el descuento se aplica al agendar.

**Frontend:** `pages/panel/Servicios.jsx` y `Ofertas.jsx`; el precio con descuento se ve en la página principal y al agendar.
Solo **Comentarios** sigue con datos de ejemplo.

Nota: el backend no se pudo compilar aquí; ejecuta `dotnet build` antes de probar.

## Agenda en formato calendario
`pages/panel/Agenda.jsx`: vista **Semana** (por defecto) y **Día** como cuadrícula por horas (8:00–20:00, se amplía si hay citas fuera de horario), con colores por estado, línea de la hora actual y columna de hoy resaltada. Al tocar una cita se abre el detalle con confirmar, atender, reprogramar, cancelar y expediente; al tocar un hueco se abre «Nueva cita». La vista **Lista** anterior sigue disponible.

## Logo y limpieza
- Se eliminó la sección **Comentarios** del panel (y sus archivos). Los archivos sin uso de la versión anterior también se quitaron.
- Nuevo logo en `frontend/public` (`logo-rosa.png`, `logo-blanco.png`, `favicon.png`); lo usa el componente `Logo` en la página principal, el portal y el panel.

## Calendario rediseñado
- Cuadrícula alineada (horas, líneas de media hora, encabezado y columna de horas fijos al hacer scroll), con el número de citas por día.
- Cada cita muestra horario de inicio–fin, paciente, servicio, doctor, teléfono, precio y estado según el espacio disponible; el detalle agrega correo, categoría, especialidad, precio base, descuento, cargo extra, total y quién la agendó.
- Backend: `GET api/clinico/agenda` ahora también devuelve `email`, `categoria`, `especialidad`, `costoBase` y `descuentoAplicado`.

## Calendario con muchos doctores
- Nuevo selector **Doctor** en la agenda (admin/secretaria). Con varios doctores el calendario abre mostrando uno; «Todos los doctores» muestra todo en paralelo (las citas simultáneas se vuelven tarjetas compactas).
- Los botones anterior / Hoy / siguiente quedan en la esquina del calendario.

## Calendario estático
El calendario ya no tiene scroll propio (ni vertical ni horizontal): ocupa todo el ancho y la página es la que se desplaza; los encabezados de los días siguen visibles al bajar.

## Inicio de sesión y registro como páginas
- Rutas nuevas **/login** y **/registro** (`pages/Auth.jsx`, `pages/auth.css`) en lugar del modal; se eliminó `AuthModal`. Las rutas protegidas sin sesión mandan a /login.
- Al pulsar «Agendar» sin cuenta se va a /registro?next=… y, al crear la cuenta, el paciente cae directo en el agendado del servicio elegido.
- Página principal con efectos: barra de progreso de lectura, navegación que se compacta al bajar, entrada escalonada del hero, parallax con el cursor, destellos, contadores animados, aparición de secciones al hacer scroll, tarjetas con elevación, botones con brillo y CTA animado. Respeta `prefers-reduced-motion`.

## Nueva cita (admin/secretaria)
El selector de paciente ya no es una lista nativa: ahora es una lista con buscador (nombre, correo o teléfono); al elegir queda una tarjeta con botón «Cambiar» y el formulario indica qué falta para poder crear la cita.

## Sin ventanas emergentes (modales)
Todos los formularios, detalles y confirmaciones del panel y del portal (nueva cita, detalle de cita, reprogramar, consulta, servicios, ofertas, personal, pacientes, examen clínico, cambiar contraseña, confirmar eliminar/cancelar) ahora son **vistas** a pantalla completa con botón «Volver» (también cierra con Esc). Se implementó en `components/ui.jsx` (`Modal` → vista) y `AppShell.jsx`, que oculta la página mientras la vista está abierta y conserva filtros y posición al volver.

## Datos de ejemplo: pacientes con odontograma
`database/05_pacientes_odontograma_demo.sql`: 8 pacientes (correo `...@demo.dentissa.mx`, contraseña `Paciente123`) con ficha médica, examen clínico, odontograma e historial de tratamientos distintos. Se puede volver a ejecutar sin duplicar.

## Rediseño del odontograma
- Dientes con forma anatómica: raíces según tipo (incisivo, canino, premolar, molar) y corona de 5 caras con bordes redondeados.
- Marcadores visuales por estado: corona (anillo dorado), implante (tornillo), endodoncia (conductos en la raíz), extracción (X roja), ausente (fantasma punteado).
- Resumen superior (sanos / requieren atención / tratados / ausentes) y leyenda interactiva con conteos: al pulsar un estado se resaltan solo los dientes con ese estado.
- Al seleccionar un diente se muestra una vista ampliada en el panel para elegir la cara con comodidad.
- Mismas props y funciones que antes (`registros`, `editable`, `onSave`): no cambia el backend.
- Archivos: `frontend/src/components/Odontograma.jsx` y `odontograma.css`.

## Migración a PostgreSQL / .NET 10 / despliegue gratuito
Lee **DESPLIEGUE.md** (Vercel + Render + Neon).
- **Backend:** .NET 10, Npgsql en lugar de SQL Server, conexión por URL de Neon, `Dockerfile`, `/health`, puerto por variable `PORT`.
  Crea tablas y datos base solo en el primer arranque (`Data/BaseDatos.cs`).
- **Sesión:** cookies HttpOnly (`dentissa_at`, `dentissa_rt`); ya no se guardan tokens en `localStorage`. CORS cerrado (solo `Cors:Origins`).
- **Correos** sin distinguir mayúsculas (PostgreSQL sí las distingue) y búsqueda de pacientes con `ILIKE`.
- **Frontend:** `vercel.json` reenvía `/api` a Render y devuelve `index.html` en las rutas de React.
- **SQL:** los scripts de SQL Server pasaron a `database/sqlserver/`; los equivalentes en PostgreSQL están en `database/postgres/`
  (esquema, 10 citas por doctor, borrar demo, pacientes con odontograma, reinicio de secuencias).
- No se migró a TypeScript: el frontend sigue en JavaScript (JSX).
- **Importante:** el backend no pudo compilarse en el entorno donde se preparó; corre `dotnet build` y revisa si hay errores.
