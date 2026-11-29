using System.Security.Claims;
using backend.DTOs;
using backend.Entities;
using backend.Repositories;
using backend.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace backend.Controllers
{
    /// <summary>
    /// Portal del paciente. Todo se resuelve con el usuario del token:
    /// un paciente solo puede ver y modificar SUS propios datos.
    /// </summary>
    [ApiController]
    [Route("api/portal")]
    [Authorize(Roles = "cliente")]
    public class PortalController : ControllerBase
    {
        // Evita que una sola cuenta acapare la agenda
        private const int MaxCitasActivas = 3;

        private readonly DentissaDbContext _db;
        private readonly ICitasRepository _citas;
        private readonly ClinicoService _clinico;

        public PortalController(DentissaDbContext db, ICitasRepository citas, ClinicoService clinico)
        {
            _db = db;
            _citas = citas;
            _clinico = clinico;
        }

        private int UsuarioId => int.Parse(User.FindFirstValue(ClaimTypes.NameIdentifier)!);

        // Cuentas creadas antes de que el registro generara la fila en Clientes: se completa aquí
        private async Task<Cliente> MiClienteAsync()
        {
            var cliente = await _db.Clientes.Include(c => c.Usuario)
                .FirstOrDefaultAsync(c => c.UsuarioId == UsuarioId);
            if (cliente != null) return cliente;

            cliente = new Cliente { UsuarioId = UsuarioId };
            _db.Clientes.Add(cliente);
            await _db.SaveChangesAsync();
            await _db.Entry(cliente).Reference(c => c.Usuario).LoadAsync();
            return cliente;
        }

        // ── Perfil ────────────────────────────────────────────
        [HttpGet("perfil")]
        public async Task<IActionResult> GetPerfil()
        {
            var c = await MiClienteAsync();
            return Ok(new
            {
                clienteId = c.Id,
                c.Usuario.Nombre,
                c.Usuario.Apellido,
                c.Usuario.Email,
                c.Usuario.Telefono,
                c.Curp,
                c.Sexo,
                fechaNacimiento = c.FechaNacimiento?.ToString("yyyy-MM-dd"),
                edad = ClinicoService.Edad(c.FechaNacimiento),
                miembroDesde = c.Usuario.FechaRegistro?.ToString("yyyy-MM-dd")
            });
        }

        [HttpPut("perfil")]
        public async Task<IActionResult> PutPerfil([FromBody] PerfilPacienteDto dto)
        {
            var c = await MiClienteAsync();

            if (!string.IsNullOrWhiteSpace(dto.Nombre))   c.Usuario.Nombre   = dto.Nombre.Trim();
            if (!string.IsNullOrWhiteSpace(dto.Apellido)) c.Usuario.Apellido = dto.Apellido.Trim();
            c.Usuario.Telefono = string.IsNullOrWhiteSpace(dto.Telefono) ? null : dto.Telefono.Trim();
            c.Curp = string.IsNullOrWhiteSpace(dto.Curp) ? null : dto.Curp.Trim().ToUpperInvariant();
            c.Sexo = string.IsNullOrWhiteSpace(dto.Sexo) ? null : dto.Sexo.Trim();
            c.FechaNacimiento = dto.FechaNacimiento;

            await _db.SaveChangesAsync();
            return Ok(new { mensaje = "Datos actualizados" });
        }

        // ── Citas ─────────────────────────────────────────────
        [HttpGet("citas")]
        public async Task<IActionResult> GetCitas()
        {
            var c = await MiClienteAsync();
            var hoy = DateOnly.FromDateTime(DateTime.Today);

            var citas = await _db.Citas.AsNoTracking()
                .Where(x => x.ClienteId == c.Id)
                .Include(x => x.Servicio)
                .Include(x => x.Trabajador).ThenInclude(t => t.Usuario)
                .OrderByDescending(x => x.Fecha).ThenByDescending(x => x.Hora)
                .ToListAsync();

            return Ok(citas.Select(x => new
            {
                x.Id,
                fecha    = x.Fecha.ToString("yyyy-MM-dd"),
                hora     = x.Hora.ToString("HH:mm"),
                x.Estado,
                servicio = x.Servicio.Nombre,
                duracion = x.Servicio.Duracion,
                doctor   = (x.Trabajador.Titulo + " " + x.Trabajador.Usuario.Nombre + " " + x.Trabajador.Usuario.Apellido).Trim(),
                x.CostoBase,
                x.DescuentoAplicado,
                x.CostoTotal,
                puedeCancelar = (x.Estado == "pendiente" || x.Estado == "confirmada") && x.Fecha >= hoy
            }));
        }

        [HttpGet("horarios")]
        public async Task<IActionResult> GetHorarios([FromQuery] int trabajadorId, [FromQuery] int servicioId, [FromQuery] string fecha)
        {
            if (!DateOnly.TryParse(fecha, out var f))
                return BadRequest(new { mensaje = "Formato de fecha inválido. Use YYYY-MM-DD" });
            if (f < DateOnly.FromDateTime(DateTime.Today))
                return BadRequest(new { mensaje = "No se pueden consultar fechas pasadas" });

            return Ok(await _citas.GetHorariosDisponiblesAsync(f, trabajadorId, servicioId));
        }

        [HttpPost("citas")]
        public async Task<IActionResult> AgendarCita([FromBody] PortalCitaDto dto)
        {
            var cliente = await MiClienteAsync();

            var servicio = await _citas.GetServicioAsync(dto.ServicioId);
            if (servicio == null || servicio.Disponible == false)
                return BadRequest(new { mensaje = "El servicio seleccionado no está disponible" });

            var doctor = await _db.Trabajadores.Include(t => t.TrabajadorServicios)
                .FirstOrDefaultAsync(t => t.Id == dto.TrabajadorId);
            if (doctor == null)
                return BadRequest(new { mensaje = "Doctor no encontrado" });

            // Si el doctor tiene servicios asignados, debe atender el elegido
            if (doctor.TrabajadorServicios.Count > 0 && doctor.TrabajadorServicios.All(ts => ts.ServicioId != dto.ServicioId))
                return BadRequest(new { mensaje = "Ese doctor no atiende el servicio seleccionado" });

            var hoy = DateOnly.FromDateTime(DateTime.Today);
            var activas = await _db.Citas.CountAsync(x =>
                x.ClienteId == cliente.Id && x.Fecha >= hoy && (x.Estado == "pendiente" || x.Estado == "confirmada"));
            if (activas >= MaxCitasActivas)
                return BadRequest(new { mensaje = $"Ya tienes {MaxCitasActivas} citas activas. Cancela o espera a que se realice alguna para agendar otra." });

            // Debe ser uno de los horarios realmente libres (futuro, dentro del horario y sin traslape)
            var libres = await _citas.GetHorariosDisponiblesAsync(dto.Fecha, dto.TrabajadorId, dto.ServicioId);
            if (!libres.Contains(dto.Hora.ToString("HH:mm")))
                return BadRequest(new { mensaje = "Ese horario ya no está disponible. Elige otro." });

            var oferta = await _citas.GetOfertaActivaAsync(dto.ServicioId);
            decimal precio = servicio.Precio;
            decimal desc   = oferta?.Descuento ?? 0;
            decimal total  = precio - (precio * desc / 100);

            var cita = new Cita
            {
                ClienteId         = cliente.Id,
                TrabajadorId      = dto.TrabajadorId,
                ServicioId        = dto.ServicioId,
                OfertaId          = oferta?.Id,
                Fecha             = dto.Fecha,
                Hora              = new TimeOnly(dto.Hora.Hour, dto.Hora.Minute),
                Estado            = "pendiente",
                CostoBase         = precio,
                DescuentoAplicado = desc,
                CostoExtra        = 0,
                CostoTotal        = total,
                AgendadoPor       = "paciente"
            };
            await _citas.CreateAsync(cita);

            return Ok(new { cita.Id, mensaje = "Cita agendada. La clínica la confirmará en breve." });
        }

        [HttpPatch("citas/{id}/cancelar")]
        public async Task<IActionResult> Cancelar(int id)
        {
            var c = await MiClienteAsync();
            var cita = await _db.Citas.FirstOrDefaultAsync(x => x.Id == id && x.ClienteId == c.Id);
            if (cita == null) return NotFound(new { mensaje = "Cita no encontrada" });

            if (cita.Estado != "pendiente" && cita.Estado != "confirmada")
                return BadRequest(new { mensaje = $"No se puede cancelar una cita en estado '{cita.Estado}'" });
            if (cita.Fecha < DateOnly.FromDateTime(DateTime.Today))
                return BadRequest(new { mensaje = "No se puede cancelar una cita pasada" });

            cita.Estado = "cancelada";
            await _db.SaveChangesAsync();
            return Ok(new { mensaje = "Cita cancelada" });
        }

        // ── Historial clínico y odontograma (solo lectura) ────
        [HttpGet("historial")]
        public async Task<IActionResult> GetHistorial()
        {
            var c = await MiClienteAsync();
            return Ok(await _clinico.GetHistorialAsync(c.Id));
        }

        [HttpGet("odontograma")]
        public async Task<IActionResult> GetOdontograma()
        {
            var c = await MiClienteAsync();
            return Ok(await _clinico.GetOdontogramaAsync(c.Id));
        }
    }
}
