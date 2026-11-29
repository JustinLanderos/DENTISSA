using System.Net.Mail;
using backend.DTOs;
using backend.Entities;
using Microsoft.EntityFrameworkCore;

namespace backend.Services
{
    /// <summary>
    /// Lógica compartida entre el portal del paciente y el panel del personal:
    /// alta de usuarios con su registro propio por rol, historial clínico y odontograma.
    /// </summary>
    public class ClinicoService
    {
        private readonly DentissaDbContext _db;

        public ClinicoService(DentissaDbContext db) => _db = db;

        // ── Catálogos del odontograma ─────────────────────────
        // Numeración FDI: permanentes 11-18, 21-28, 31-38, 41-48; temporales 51-55, 61-65, 71-75, 81-85
        public static readonly HashSet<int> DientesValidos = BuildDientes();
        public static readonly string[] Caras   = { "V", "L", "M", "D", "O", "T" };
        public static readonly string[] Estados =
            { "caries", "obturado", "endodoncia", "corona", "implante", "fractura", "sellador", "extraccion", "ausente" };
        public static readonly string[] Turnos  = { "matutino", "vespertino", "mixto" };
        public static readonly string[] Roles   = { "admin", "doctor", "secretaria", "cliente" };

        private static HashSet<int> BuildDientes()
        {
            var set = new HashSet<int>();
            foreach (var c in new[] { 1, 2, 3, 4 })
            {
                for (int d = 1; d <= 8; d++) set.Add(c * 10 + d);        // permanentes
            }
            foreach (var c in new[] { 5, 6, 7, 8 })
            {
                for (int d = 1; d <= 5; d++) set.Add(c * 10 + d);        // temporales
            }
            return set;
        }

        // ── Alta de usuario con registro propio según rol ─────
        public async Task<(Usuario? Usuario, string? Error)> CrearUsuarioAsync(CrearUsuarioDto dto, string rol)
        {
            rol = (rol ?? "").Trim().ToLowerInvariant();
            if (!Roles.Contains(rol)) return (null, "Rol inválido");

            var nombre   = (dto.Nombre   ?? "").Trim();
            var apellido = (dto.Apellido ?? "").Trim();
            var email    = (dto.Email    ?? "").Trim();

            if (nombre.Length == 0 || apellido.Length == 0) return (null, "Nombre y apellido son obligatorios");
            if (nombre.Length > 100 || apellido.Length > 100) return (null, "Nombre o apellido demasiado largo");
            if (email.Length > 150) return (null, "El correo es demasiado largo");
            try { if (new MailAddress(email).Address != email) return (null, "Correo electrónico inválido"); }
            catch { return (null, "Correo electrónico inválido"); }

            var minPass = rol == "cliente" ? 6 : 8;
            if ((dto.Password ?? "").Length < minPass)
                return (null, $"La contraseña debe tener al menos {minPass} caracteres");

            if (await _db.Usuarios.AnyAsync(u => u.Email.ToLower() == email.ToLower()))
                return (null, "El correo ya está registrado");

            var usuario = new Usuario
            {
                Nombre        = nombre,
                Apellido      = apellido,
                Email         = email.ToLowerInvariant(),
                Telefono      = Limpiar(dto.Telefono, 20),
                Password      = BCrypt.Net.BCrypt.HashPassword(dto.Password),
                Rol           = rol,
                FechaRegistro = DateTime.Now
            };

            switch (rol)
            {
                case "doctor":
                {
                    var especialidad = Limpiar(dto.Especialidad, 100);
                    var cedula       = Limpiar(dto.CedulaProfesional, 20);
                    if (especialidad == null) return (null, "La especialidad del doctor es obligatoria");
                    if (cedula == null)       return (null, "La cédula profesional del doctor es obligatoria");

                    var trabajador = new Trabajadore
                    {
                        Titulo            = Limpiar(dto.Titulo, 100),
                        Especialidad      = especialidad,
                        CedulaProfesional = cedula,
                        Descripcion       = Limpiar(dto.Descripcion, 500),
                        Foto              = Limpiar(dto.Foto, 500)
                    };

                    var ids = (dto.ServiciosIds ?? new List<int>()).Distinct().ToList();
                    if (ids.Count > 0)
                    {
                        var existentes = await _db.Servicios.Where(s => ids.Contains(s.Id)).Select(s => s.Id).ToListAsync();
                        if (existentes.Count != ids.Count) return (null, "Alguno de los servicios seleccionados no existe");
                        foreach (var id in ids) trabajador.TrabajadorServicios.Add(new TrabajadorServicio { ServicioId = id });
                    }
                    usuario.Trabajadores.Add(trabajador);
                    break;
                }
                case "secretaria":
                {
                    var turno = (dto.Turno ?? "").Trim().ToLowerInvariant();
                    if (!Turnos.Contains(turno)) return (null, "El turno debe ser matutino, vespertino o mixto");

                    usuario.Secretarias.Add(new Secretaria
                    {
                        Turno          = turno,
                        FechaIngreso   = dto.FechaIngreso ?? DateTime.Today,
                        Extension      = Limpiar(dto.Extension, 10),
                        NumeroEmpleado = Limpiar(dto.NumeroEmpleado, 20)
                    });
                    break;
                }
                case "cliente":
                {
                    usuario.Clientes.Add(new Cliente
                    {
                        Curp            = Limpiar(dto.Curp, 18)?.ToUpperInvariant(),
                        Sexo            = Limpiar(dto.Sexo, 10),
                        FechaNacimiento = dto.FechaNacimiento
                    });
                    break;
                }
            }

            _db.Usuarios.Add(usuario);
            await _db.SaveChangesAsync();
            return (usuario, null);
        }

        private static string? Limpiar(string? valor, int max)
        {
            if (string.IsNullOrWhiteSpace(valor)) return null;
            valor = valor.Trim();
            return valor.Length > max ? valor[..max] : valor;
        }

        public static int? Edad(DateTime? nacimiento)
        {
            if (nacimiento == null) return null;
            var hoy = DateTime.Today;
            var edad = hoy.Year - nacimiento.Value.Year;
            if (nacimiento.Value.Date > hoy.AddYears(-edad)) edad--;
            return edad < 0 ? null : edad;
        }

        // ── Historial clínico ─────────────────────────────────
        public async Task<object?> GetHistorialAsync(int clienteId)
        {
            var cliente = await _db.Clientes.AsNoTracking()
                .Include(c => c.Usuario)
                .FirstOrDefaultAsync(c => c.Id == clienteId);
            if (cliente == null) return null;

            var ficha = await _db.ExamenMedicos.AsNoTracking()
                .Where(e => e.ClienteId == clienteId)
                .OrderByDescending(e => e.FechaActualizacion)
                .FirstOrDefaultAsync();

            var examenes = await _db.ExamenClinicos.AsNoTracking()
                .Where(e => e.ClienteId == clienteId)
                .OrderByDescending(e => e.FechaCreacion)
                .ToListAsync();

            var consultas = await _db.ConsultaRegistros.AsNoTracking()
                .Where(r => r.Cita.ClienteId == clienteId)
                .Include(r => r.ConsultaFotos)
                .Include(r => r.Cita).ThenInclude(c => c.Servicio)
                .Include(r => r.Cita).ThenInclude(c => c.Trabajador).ThenInclude(t => t.Usuario)
                .OrderByDescending(r => r.Fecha)
                .ToListAsync();

            var tratamientos = await _db.Citas.AsNoTracking()
                .Where(c => c.ClienteId == clienteId && c.Estado == "completada")
                .Include(c => c.Servicio)
                .Include(c => c.Trabajador).ThenInclude(t => t.Usuario)
                .OrderByDescending(c => c.Fecha).ThenByDescending(c => c.Hora)
                .ToListAsync();

            var u = cliente.Usuario;
            return new
            {
                paciente = new
                {
                    clienteId = cliente.Id,
                    nombre    = u.Nombre + " " + u.Apellido,
                    email     = u.Email,
                    telefono  = u.Telefono,
                    curp      = cliente.Curp,
                    sexo      = cliente.Sexo,
                    fechaNacimiento = cliente.FechaNacimiento?.ToString("yyyy-MM-dd"),
                    edad      = Edad(cliente.FechaNacimiento)
                },
                fichaMedica = ficha == null ? null : FichaMedica.DesdeEntidad(ficha),
                examenesClinicos = examenes.Select(e => new
                {
                    e.Id,
                    fecha = e.FechaCreacion?.ToString("yyyy-MM-dd"),
                    e.Pa,
                    e.FrecuenciaCardiaca,
                    e.Temperatura,
                    e.FrecuenciaRespiratoria,
                    e.ExamenExtraoral,
                    e.ExamenIntraoral,
                    e.ResultadoExamenesAuxiliares,
                    e.Observaciones
                }),
                consultas = consultas.Select(r => new
                {
                    r.Id,
                    fecha       = r.Fecha?.ToString("yyyy-MM-dd"),
                    observaciones = r.Observaciones,
                    servicio    = r.Cita.Servicio.Nombre,
                    doctor      = r.Cita.Trabajador.Usuario.Nombre + " " + r.Cita.Trabajador.Usuario.Apellido,
                    fotos       = r.ConsultaFotos.Select(f => f.FotoUrl)
                }),
                tratamientos = tratamientos.Select(c => new
                {
                    c.Id,
                    fecha    = c.Fecha.ToString("yyyy-MM-dd"),
                    hora     = c.Hora.ToString("HH:mm"),
                    servicio = c.Servicio.Nombre,
                    doctor   = c.Trabajador.Usuario.Nombre + " " + c.Trabajador.Usuario.Apellido,
                    costoTotal = c.CostoTotal
                })
            };
        }

        public async Task<bool> GuardarFichaMedicaAsync(int clienteId, FichaMedicaDto dto)
        {
            if (!await _db.Clientes.AnyAsync(c => c.Id == clienteId)) return false;

            var ficha = await _db.ExamenMedicos
                .Where(e => e.ClienteId == clienteId)
                .OrderByDescending(e => e.FechaActualizacion)
                .FirstOrDefaultAsync();

            if (ficha == null)
            {
                ficha = new ExamenMedico { ClienteId = clienteId, FechaCreacion = DateTime.Now };
                _db.ExamenMedicos.Add(ficha);
            }

            FichaMedica.CopiarCampos(dto, ficha);
            ficha.FechaActualizacion = DateTime.Now;
            await _db.SaveChangesAsync();
            return true;
        }

        // ── Odontograma ───────────────────────────────────────
        public async Task<object> GetOdontogramaAsync(int clienteId)
        {
            var filas = await _db.Odontograma.AsNoTracking()
                .Where(o => o.ClienteId == clienteId)
                .OrderBy(o => o.Diente)
                .ToListAsync();

            return filas.Select(o => new
            {
                o.Diente,
                o.Cara,
                o.Estado,
                o.Notas,
                fecha = o.FechaActualizacion.ToString("yyyy-MM-dd")
            });
        }

        public async Task<string?> GuardarOdontogramaAsync(int clienteId, OdontogramaEditDto dto, int? trabajadorId)
        {
            if (!await _db.Clientes.AnyAsync(c => c.Id == clienteId)) return "Paciente no encontrado";
            if (!DientesValidos.Contains(dto.Diente)) return "Número de diente inválido (use numeración FDI)";

            var cara = (dto.Cara ?? "").Trim().ToUpperInvariant();
            if (!Caras.Contains(cara)) return "Cara inválida";

            var estado = (dto.Estado ?? "").Trim().ToLowerInvariant();
            var fila = await _db.Odontograma
                .FirstOrDefaultAsync(o => o.ClienteId == clienteId && o.Diente == dto.Diente && o.Cara == cara);

            if (estado == "sano")
            {
                if (fila != null) { _db.Odontograma.Remove(fila); await _db.SaveChangesAsync(); }
                return null;
            }

            if (!Estados.Contains(estado)) return "Estado inválido";

            if (fila == null)
            {
                fila = new OdontogramaDiente { ClienteId = clienteId, Diente = dto.Diente, Cara = cara };
                _db.Odontograma.Add(fila);
            }
            fila.Estado = estado;
            fila.Notas = Limpiar(dto.Notas, 300);
            fila.TrabajadorId = trabajadorId;
            fila.FechaActualizacion = DateTime.Now;
            await _db.SaveChangesAsync();
            return null;
        }
    }

    /// <summary>Copia entre ExamenMedico y FichaMedicaDto por nombre de propiedad.</summary>
    internal static class FichaMedica
    {
        private static readonly HashSet<string> NoCopiar = new() { "Id", "ClienteId", "FechaCreacion", "FechaActualizacion" };

        public static FichaMedicaDto DesdeEntidad(ExamenMedico e)
        {
            var dto = new FichaMedicaDto();
            Copiar(e, dto);
            dto.Id = e.Id;
            dto.FechaActualizacion = e.FechaActualizacion;
            return dto;
        }

        public static void CopiarCampos(FichaMedicaDto dto, ExamenMedico e) => Copiar(dto, e);

        private static void Copiar(object origen, object destino)
        {
            var props = destino.GetType().GetProperties().ToDictionary(p => p.Name);
            foreach (var sp in origen.GetType().GetProperties())
            {
                if (NoCopiar.Contains(sp.Name)) continue;
                if (props.TryGetValue(sp.Name, out var dp) && dp.CanWrite && dp.PropertyType == sp.PropertyType)
                    dp.SetValue(destino, sp.GetValue(origen));
            }
        }
    }
}
