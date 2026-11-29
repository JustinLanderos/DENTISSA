using backend.Entities;
using Microsoft.EntityFrameworkCore;

namespace backend.Data;

/// <summary>
/// Crea las tablas y los datos base en el primer arranque (base vacía).
/// Si la base ya tiene tablas (porque importaste tus datos) no toca nada.
/// </summary>
public static class BaseDatos
{
    public static async Task InicializarAsync(IServiceProvider sp, ILogger log)
    {
        try
        {
            using var scope = sp.CreateScope();
            var db = scope.ServiceProvider.GetRequiredService<DentissaDbContext>();
            var cfg = scope.ServiceProvider.GetRequiredService<IConfiguration>();

            // Neon gratuito se suspende: se reintenta mientras despierta
            for (var intento = 1; ; intento++)
            {
                try { await db.Database.EnsureCreatedAsync(); break; }
                catch (Exception ex) when (intento < 4)
                {
                    log.LogWarning("Base de datos no disponible (intento {N}): {M}", intento, ex.Message);
                    await Task.Delay(TimeSpan.FromSeconds(3 * intento));
                }
            }

            if (await db.Usuarios.AnyAsync()) return;

            var claveAdmin = cfg["Seed:AdminPassword"];
            if (string.IsNullOrWhiteSpace(claveAdmin))
            {
                claveAdmin = Convert.ToHexString(System.Security.Cryptography.RandomNumberGenerator.GetBytes(6)) + "aA1!";
                log.LogWarning("Seed:AdminPassword no definida. Contraseña temporal del administrador: {Clave}", claveAdmin);
            }
            var correoAdmin = (cfg["Seed:AdminEmail"] ?? "admin@dentissa.com").Trim().ToLowerInvariant();
            var hash = BCrypt.Net.BCrypt.HashPassword(claveAdmin);
            var ahora = DateTime.Now;

            var admin = new Usuario { Nombre = "Administrador", Apellido = "Dentissa", Email = correoAdmin, Password = hash, Rol = "admin", FechaRegistro = ahora };
            var laura = new Usuario { Nombre = "Laura", Apellido = "Méndez", Email = "laura.mendez@dentissa.com", Password = hash, Rol = "doctor", FechaRegistro = ahora };
            var carlos = new Usuario { Nombre = "Carlos", Apellido = "Ruiz", Email = "carlos.ruiz@dentissa.com", Password = hash, Rol = "doctor", FechaRegistro = ahora };
            var sec = new Usuario { Nombre = "María", Apellido = "López", Email = "recepcion@dentissa.com", Password = hash, Rol = "secretaria", FechaRegistro = ahora };
            db.Usuarios.AddRange(admin, laura, carlos, sec);

            var estetica = new CategoriaServicio { Nombre = "Estética", Descripcion = "Tratamientos para mejorar tu sonrisa" };
            var restauracion = new CategoriaServicio { Nombre = "Restauración", Descripcion = "Reparación y tratamiento de piezas dentales" };
            var preventiva = new CategoriaServicio { Nombre = "Prevención", Descripcion = "Cuidado y revisión periódica" };
            db.CategoriaServicios.AddRange(estetica, restauracion, preventiva);

            var limpieza = new Servicio { Categoria = preventiva, Nombre = "Limpieza dental", Descripcion = "Profilaxis y retiro de sarro.", Precio = 600, Duracion = 30, Disponible = true };
            var blanq = new Servicio { Categoria = estetica, Nombre = "Blanqueamiento", Descripcion = "Aclara el tono de tus dientes.", Precio = 2800, Duracion = 60, Disponible = true };
            var resina = new Servicio { Categoria = restauracion, Nombre = "Resina (obturación)", Descripcion = "Restauración estética de caries.", Precio = 900, Duracion = 45, Disponible = true };
            var endo = new Servicio { Categoria = restauracion, Nombre = "Endodoncia", Descripcion = "Tratamiento de conductos.", Precio = 3500, Duracion = 90, Disponible = true };
            var revision = new Servicio { Categoria = preventiva, Nombre = "Consulta y revisión", Descripcion = "Valoración general y plan de tratamiento.", Precio = 350, Duracion = 30, Disponible = true };
            db.Servicios.AddRange(limpieza, blanq, resina, endo, revision);

            var dra = new Trabajadore { Usuario = laura, Titulo = "Dra.", Especialidad = "Odontología general", CedulaProfesional = "12345678", Descripcion = "Atención integral para toda la familia." };
            var dr = new Trabajadore { Usuario = carlos, Titulo = "Dr.", Especialidad = "Endodoncia", CedulaProfesional = "87654321", Descripcion = "Especialista en tratamientos de conductos." };
            db.Trabajadores.AddRange(dra, dr);

            db.Secretarias.Add(new Secretaria { Usuario = sec, Turno = "matutino", NumeroEmpleado = "S-001", Extension = "101", FechaIngreso = ahora.Date });

            foreach (var s in new[] { limpieza, blanq, resina, revision })
                db.TrabajadorServicios.Add(new TrabajadorServicio { Trabajador = dra, Servicio = s });
            foreach (var s in new[] { resina, endo, revision })
                db.TrabajadorServicios.Add(new TrabajadorServicio { Trabajador = dr, Servicio = s });

            db.Ofertas.Add(new Oferta { Servicio = limpieza, Descuento = 10, FechaInicio = ahora.Date, FechaFin = ahora.Date.AddMonths(1), Activa = true });

            await db.SaveChangesAsync();
            log.LogInformation("Base inicializada. Administrador: {Correo}", correoAdmin);
        }
        catch (Exception ex)
        {
            log.LogError(ex, "No se pudo inicializar la base de datos");
        }
    }
}
