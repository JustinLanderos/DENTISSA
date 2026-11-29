using System.Security.Claims;
using backend.DTOs;
using backend.Entities;
using backend.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace backend.Controllers
{
    /// <summary>
    /// Panel del personal: agenda, pacientes, ficha médica, historial y odontograma.
    ///  - admin y doctor: pueden escribir en el odontograma, registrar consultas y exámenes clínicos.
    ///  - secretaria: agenda, alta de pacientes y ficha médica (captura); odontograma solo lectura.
    ///  - doctor: solo ve la agenda de sus propias citas.
    /// </summary>
    [ApiController]
    [Route("api/clinico")]
    [Authorize(Roles = "admin,secretaria,doctor")]
    public class ClinicoController : ControllerBase
    {
        private readonly DentissaDbContext _db;
        private readonly ClinicoService _clinico;

        public ClinicoController(DentissaDbContext db, ClinicoService clinico)
        {
            _db = db;
            _clinico = clinico;
        }

        private int UsuarioId => int.Parse(User.FindFirstValue(ClaimTypes.NameIdentifier)!);
        private string Rol => User.FindFirstValue(ClaimTypes.Role) ?? "";

        private async Task<int?> MiTrabajadorIdAsync()
            => await _db.Trabajadores.Where(t => t.UsuarioId == UsuarioId)
                .Select(t => (int?)t.Id).FirstOrDefaultAsync();

        // ── Agenda ────────────────────────────────────────────
        [HttpGet("agenda")]
        public async Task<IActionResult> Agenda([FromQuery] string? desde, [FromQuery] string? hasta,
                                                [FromQuery] string? estado, [FromQuery] int? clienteId)
        {
            var hoy = DateOnly.FromDateTime(DateTime.Today);
            // Historial completo de un paciente: sin rango. Agenda general: máximo un año.
            var d = DateOnly.TryParse(desde, out var d0) ? d0 : (clienteId.HasValue ? new DateOnly(2000, 1, 1) : hoy);
            var h = DateOnly.TryParse(hasta, out var h0) ? h0 : (clienteId.HasValue ? hoy.AddYears(3) : d.AddDays(7));
            if (h < d) h = d;
            if (!clienteId.HasValue && h > d.AddDays(366)) h = d.AddDays(366);

            var q = _db.Citas.AsNoTracking().Where(c => c.Fecha >= d && c.Fecha <= h);

            if (Rol == "doctor")
            {
                var miId = await MiTrabajadorIdAsync();
                q = q.Where(c => c.TrabajadorId == miId);
            }
            if (!string.IsNullOrWhiteSpace(estado)) q = q.Where(c => c.Estado == estado);
            if (clienteId.HasValue) q = q.Where(c => c.ClienteId == clienteId.Value);

            var citas = await q
                .OrderBy(c => c.Fecha).ThenBy(c => c.Hora)
                .Select(c => new
                {
                    c.Id,
                    c.Fecha,
                    c.Hora,
                    c.Estado,
                    c.ClienteId,
                    c.TrabajadorId,
                    c.ServicioId,
                    paciente   = c.Cliente.Usuario.Nombre + " " + c.Cliente.Usuario.Apellido,
                    telefono   = c.Cliente.Usuario.Telefono,
                    email      = c.Cliente.Usuario.Email,
                    servicio   = c.Servicio.Nombre,
                    categoria  = c.Servicio.Categoria.Nombre,
                    especialidad = c.Trabajador.Especialidad,
                    c.CostoBase,
                    c.DescuentoAplicado,
                    duracion   = c.Servicio.Duracion,
                    doctor     = c.Trabajador.Usuario.Nombre + " " + c.Trabajador.Usuario.Apellido,
                    c.CostoTotal,
                    c.CostoExtra,
                    c.MotivoExtra,
                    c.AgendadoPor,
                    tieneConsulta = c.ConsultaRegistros.Any()
                })
                .ToListAsync();

            return Ok(citas.Select(c => new
            {
                c.Id,
                fecha = c.Fecha.ToString("yyyy-MM-dd"),
                hora  = c.Hora.ToString("HH:mm"),
                c.Estado,
                c.ClienteId,
                c.TrabajadorId,
                c.ServicioId,
                c.paciente,
                c.telefono,
                c.email,
                c.servicio,
                c.categoria,
                c.especialidad,
                c.CostoBase,
                c.DescuentoAplicado,
                c.duracion,
                c.doctor,
                c.CostoTotal,
                c.CostoExtra,
                c.MotivoExtra,
                c.AgendadoPor,
                c.tieneConsulta
            }));
        }

        [HttpPatch("citas/{id}/cancelar")]
        public async Task<IActionResult> Cancelar(int id)
        {
            var cita = await _db.Citas.Include(c => c.Trabajador).FirstOrDefaultAsync(c => c.Id == id);
            if (cita == null) return NotFound(new { mensaje = "Cita no encontrada" });
            if (Rol == "doctor" && cita.Trabajador.UsuarioId != UsuarioId) return Forbid();

            if (cita.Estado == "cancelada" || cita.Estado == "completada")
                return BadRequest(new { mensaje = $"No se puede cancelar una cita en estado '{cita.Estado}'" });

            cita.Estado = "cancelada";
            await _db.SaveChangesAsync();
            return Ok(new { mensaje = "Cita cancelada" });
        }

        // ── Pacientes ─────────────────────────────────────────
        [HttpGet("pacientes")]
        public async Task<IActionResult> Pacientes([FromQuery] string? buscar)
        {
            var hoy = DateOnly.FromDateTime(DateTime.Today);
            var q = _db.Clientes.AsNoTracking().AsQueryable();

            if (!string.IsNullOrWhiteSpace(buscar))
            {
                var b = buscar.Trim();
                var patron = "%" + b.Replace("\\", "\\\\").Replace("%", "\\%").Replace("_", "\\_") + "%";
                q = q.Where(c => EF.Functions.ILike(c.Usuario.Nombre + " " + c.Usuario.Apellido, patron)
                              || EF.Functions.ILike(c.Usuario.Email, patron)
                              || (c.Usuario.Telefono != null && EF.Functions.ILike(c.Usuario.Telefono, patron)));
            }

            var lista = await q
                .OrderBy(c => c.Usuario.Nombre).ThenBy(c => c.Usuario.Apellido)
                .Take(300)
                .Select(c => new
                {
                    c.Id,
                    c.UsuarioId,
                    c.Usuario.Nombre,
                    c.Usuario.Apellido,
                    c.Usuario.Email,
                    c.Usuario.Telefono,
                    c.Curp,
                    c.Sexo,
                    c.FechaNacimiento,
                    totalCitas = c.Cita.Count,
                    proximaCita = c.Cita
                        .Where(x => x.Fecha >= hoy && x.Estado != "cancelada" && x.Estado != "completada")
                        .OrderBy(x => x.Fecha).ThenBy(x => x.Hora)
                        .Select(x => (DateOnly?)x.Fecha).FirstOrDefault()
                })
                .ToListAsync();

            return Ok(lista.Select(c => new
            {
                c.Id,
                c.UsuarioId,
                c.Nombre,
                c.Apellido,
                c.Email,
                c.Telefono,
                c.Curp,
                c.Sexo,
                fechaNacimiento = c.FechaNacimiento?.ToString("yyyy-MM-dd"),
                edad = ClinicoService.Edad(c.FechaNacimiento),
                c.totalCitas,
                proximaCita = c.proximaCita?.ToString("yyyy-MM-dd")
            }));
        }

        // Alta de un paciente en mostrador (el paciente luego entra con ese correo y contraseña)
        [HttpPost("pacientes")]
        public async Task<IActionResult> CrearPaciente([FromBody] CrearUsuarioDto dto)
        {
            var (usuario, error) = await _clinico.CrearUsuarioAsync(dto, "cliente");
            if (usuario == null) return BadRequest(new { mensaje = error });

            return Ok(new { clienteId = usuario.Clientes.First().Id, usuario.Id, mensaje = "Paciente registrado" });
        }

        [HttpGet("pacientes/{clienteId}/historial")]
        public async Task<IActionResult> Historial(int clienteId)
        {
            var h = await _clinico.GetHistorialAsync(clienteId);
            return h == null ? NotFound(new { mensaje = "Paciente no encontrado" }) : Ok(h);
        }

        [HttpPut("pacientes/{clienteId}/ficha-medica")]
        public async Task<IActionResult> FichaMedica(int clienteId, [FromBody] FichaMedicaDto dto)
        {
            if (!ModelState.IsValid) return BadRequest(ModelState);
            var ok = await _clinico.GuardarFichaMedicaAsync(clienteId, dto);
            return ok ? Ok(new { mensaje = "Ficha médica guardada" }) : NotFound(new { mensaje = "Paciente no encontrado" });
        }

        [Authorize(Roles = "admin,doctor")]
        [HttpPost("pacientes/{clienteId}/examen-clinico")]
        public async Task<IActionResult> ExamenClinico(int clienteId, [FromBody] ExamenClinicoDto dto)
        {
            if (!ModelState.IsValid) return BadRequest(ModelState);
            if (!await _db.Clientes.AnyAsync(c => c.Id == clienteId))
                return NotFound(new { mensaje = "Paciente no encontrado" });

            _db.ExamenClinicos.Add(new ExamenClinico
            {
                ClienteId = clienteId,
                Pa = dto.Pa,
                FrecuenciaCardiaca = dto.FrecuenciaCardiaca,
                Temperatura = dto.Temperatura,
                FrecuenciaRespiratoria = dto.FrecuenciaRespiratoria,
                ExamenExtraoral = dto.ExamenExtraoral,
                ExamenIntraoral = dto.ExamenIntraoral,
                ResultadoExamenesAuxiliares = dto.ResultadoExamenesAuxiliares,
                Observaciones = dto.Observaciones,
                FechaCreacion = DateTime.Now,
                FechaActualizacion = DateTime.Now
            });
            await _db.SaveChangesAsync();
            return Ok(new { mensaje = "Examen clínico registrado" });
        }

        // ── Odontograma ───────────────────────────────────────
        [HttpGet("pacientes/{clienteId}/odontograma")]
        public async Task<IActionResult> GetOdontograma(int clienteId)
        {
            if (!await _db.Clientes.AnyAsync(c => c.Id == clienteId))
                return NotFound(new { mensaje = "Paciente no encontrado" });
            return Ok(await _clinico.GetOdontogramaAsync(clienteId));
        }

        [Authorize(Roles = "admin,doctor")]
        [HttpPut("pacientes/{clienteId}/odontograma")]
        public async Task<IActionResult> PutOdontograma(int clienteId, [FromBody] OdontogramaEditDto dto)
        {
            if (!ModelState.IsValid) return BadRequest(ModelState);
            var trabajadorId = Rol == "doctor" ? await MiTrabajadorIdAsync() : null;
            var error = await _clinico.GuardarOdontogramaAsync(clienteId, dto, trabajadorId);
            return error == null ? Ok(new { mensaje = "Odontograma actualizado" }) : BadRequest(new { mensaje = error });
        }

        // ── Consulta: notas del doctor y cierre de la cita ────
        [Authorize(Roles = "admin,doctor")]
        [HttpPost("citas/{id}/consulta")]
        public async Task<IActionResult> Consulta(int id, [FromBody] ConsultaDto dto)
        {
            if (!ModelState.IsValid) return BadRequest(ModelState);

            var cita = await _db.Citas.Include(c => c.Trabajador).FirstOrDefaultAsync(c => c.Id == id);
            if (cita == null) return NotFound(new { mensaje = "Cita no encontrada" });
            if (Rol == "doctor" && cita.Trabajador.UsuarioId != UsuarioId) return Forbid();
            if (cita.Estado == "cancelada")
                return BadRequest(new { mensaje = "No se puede registrar consulta de una cita cancelada" });

            _db.ConsultaRegistros.Add(new ConsultaRegistro
            {
                CitaId = id,
                Observaciones = dto.Observaciones.Trim(),
                Fecha = DateTime.Now
            });
            if (dto.Completar) cita.Estado = "completada";

            await _db.SaveChangesAsync();
            return Ok(new { mensaje = dto.Completar ? "Consulta registrada y cita completada" : "Consulta registrada" });
        }

        // ── Catálogo para formularios de alta (doctores, servicios) ──
        [HttpGet("catalogos")]
        public async Task<IActionResult> Catalogos()
        {
            var doctores = await _db.Trabajadores.AsNoTracking()
                .Select(t => new
                {
                    t.Id,
                    nombre = t.Usuario.Nombre + " " + t.Usuario.Apellido,
                    t.Titulo,
                    t.Especialidad,
                    servicioIds = t.TrabajadorServicios.Select(s => s.ServicioId)
                }).ToListAsync();

            var servicios = await _db.Servicios.AsNoTracking()
                .Where(s => s.Disponible == true)
                .Select(s => new { s.Id, s.Nombre, s.Precio, s.Duracion })
                .ToListAsync();

            var miTrabajadorId = Rol == "doctor" ? await MiTrabajadorIdAsync() : null;
            return Ok(new { doctores, servicios, miTrabajadorId });
        }
    }
}
