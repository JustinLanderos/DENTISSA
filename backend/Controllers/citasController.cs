using backend.DTOs;
using backend.Entities;
using backend.Repositories;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using System.Security.Claims;

namespace backend.Controllers
{
    [ApiController]
    [Route("api/[controller]")]
    // Gestión de citas: solo personal. Los pacientes usan /api/portal. Los catálogos (servicios, doctores, horarios) son públicos.
    [Authorize(Roles = "admin,secretaria,doctor")]
    public class CitasController : ControllerBase
    {
        private readonly ICitasRepository _repo;

        public CitasController(ICitasRepository repo)
        {
            _repo = repo;
        }

        // ── GET: api/Citas ────────────────────────────────────
        [HttpGet]
        public async Task<IActionResult> GetAll()
        {
            var citas = await _repo.GetAllAsync();

            var result = citas.Select(c => new
            {
                c.Id,
                paciente          = c.Cliente.Usuario.Nombre + " " + c.Cliente.Usuario.Apellido,
                servicio          = c.Servicio.Nombre,
                trabajador        = c.Trabajador.Usuario.Nombre + " " + c.Trabajador.Usuario.Apellido,
                fecha             = c.Fecha.ToString("dd/MM/yyyy"),
                hora              = c.Hora.ToString("HH:mm"),
                estado            = c.Estado,
                c.CostoBase,
                c.DescuentoAplicado,
                c.CostoExtra,
                c.MotivoExtra,
                c.CostoTotal,
                c.AgendadoPor,
                c.ClienteId,
                c.TrabajadorId,
                c.ServicioId,
                oferta            = c.Oferta != null ? c.Oferta.Descuento : (decimal?)null
            });

            return Ok(result);
        }

        // ── GET: api/Citas/5 ──────────────────────────────────
        [HttpGet("{id}")]
        public async Task<IActionResult> GetById(int id)
        {
            var cita = await _repo.GetByIdAsync(id);
            if (cita == null) return NotFound(new { mensaje = "Cita no encontrada" });

            // ✅ Devuelve DTO anónimo igual que GetAll — evita ciclos de serialización
            var result = new
            {
                cita.Id,
                paciente          = cita.Cliente.Usuario.Nombre + " " + cita.Cliente.Usuario.Apellido,
                servicio          = cita.Servicio.Nombre,
                trabajador        = cita.Trabajador.Usuario.Nombre + " " + cita.Trabajador.Usuario.Apellido,
                fecha             = cita.Fecha.ToString("dd/MM/yyyy"),
                hora              = cita.Hora.ToString("HH:mm"),
                estado            = cita.Estado,
                cita.CostoBase,
                cita.DescuentoAplicado,
                cita.CostoExtra,
                cita.MotivoExtra,
                cita.CostoTotal,
                cita.AgendadoPor,
                cita.ClienteId,
                cita.TrabajadorId,
                cita.ServicioId,
                oferta            = cita.Oferta != null ? cita.Oferta.Descuento : (decimal?)null
            };

            return Ok(result);
        }

        // ── GET: api/Citas/horarios-disponibles?fecha=2024-11-27&trabajadorId=1&servicioId=2 ─
        [AllowAnonymous]
        [HttpGet("horarios-disponibles")]
        public async Task<IActionResult> GetHorariosDisponibles([FromQuery] string fecha, [FromQuery] int? trabajadorId, [FromQuery] int? servicioId)
        {
            if (!DateOnly.TryParse(fecha, out var fechaParsed))
                return BadRequest(new { mensaje = "Formato inválido. Use YYYY-MM-DD" });

            // A04 – Insecure Design
            if (fechaParsed < DateOnly.FromDateTime(DateTime.Today))
                return BadRequest(new { mensaje = "No se pueden consultar horarios de fechas pasadas" });

            var horarios = await _repo.GetHorariosDisponiblesAsync(fechaParsed, trabajadorId, servicioId);
            return Ok(horarios);
        }

        // ── GET: api/Citas/clientes ───────────────────────────
        [HttpGet("clientes")]
        public async Task<IActionResult> GetClientes()
        {
            var clientes = await _repo.GetClientesAsync();
            var result = clientes.Select(c => new
            {
                c.Id,
                nombre   = c.Usuario.Nombre,
                apellido = c.Usuario.Apellido,
            });
            return Ok(result);
        }

        // ── GET: api/Citas/trabajadores ───────────────────────
        [AllowAnonymous]
        [HttpGet("trabajadores")]
        public async Task<IActionResult> GetTrabajadores()
        {
            var trabajadores = await _repo.GetTrabajadoresAsync();
            var result = trabajadores.Select(t => new
            {
                t.Id,
                nombre       = t.Usuario.Nombre,
                apellido     = t.Usuario.Apellido,
                t.Especialidad,
                t.Titulo,
                t.Descripcion,
                t.Foto,
                servicioIds = t.TrabajadorServicios.Select(ts => ts.ServicioId)
            });
            return Ok(result);
        }

        // ── GET: api/Citas/servicios ──────────────────────────
        [AllowAnonymous]
        [HttpGet("servicios")]
        public async Task<IActionResult> GetServicios()
        {
            var servicios = await _repo.GetServiciosAsync();
            var ahora = DateTime.Now;
            var result = servicios.Select(s =>
            {
                var desc = s.Oferta
                    .Where(o => o.Activa == true && o.FechaInicio <= ahora && o.FechaFin >= ahora)
                    .Select(o => o.Descuento).DefaultIfEmpty(0).Max();
                return new
            {
                s.Id,
                s.Nombre,
                s.Precio,
                descuento = desc,
                precioFinal = Math.Round(s.Precio - (s.Precio * desc / 100), 2),
                s.Duracion,
                s.Descripcion,
                s.Imagen,
                s.CategoriaId
            };
            });
            return Ok(result);
        }

        // ── POST: api/Citas ───────────────────────────────────
        [HttpPost]
        public async Task<IActionResult> Crear([FromBody] CitaDto dto)
        {
            var cliente = await _repo.GetClienteByIdAsync(dto.ClienteId);
            if (cliente == null)
                return BadRequest(new { mensaje = $"No existe un cliente con Id {dto.ClienteId}. Probablemente estás enviando el UsuarioId en lugar del ClienteId." });

            var servicio = await _repo.GetServicioAsync(dto.ServicioId);
            if (servicio == null)
                return BadRequest(new { mensaje = "Servicio no encontrado" });

            if (dto.Fecha < DateOnly.FromDateTime(DateTime.Today))
                return BadRequest(new { mensaje = "No se pueden agendar citas en fechas pasadas" });

            var ocupado = await _repo.TrabajadorOcupadoAsync(dto.TrabajadorId, dto.Fecha, dto.Hora, null, dto.ServicioId);
            if (ocupado)
                return BadRequest(new { mensaje = "El trabajador ya tiene una cita en ese horario" });

            var oferta    = await _repo.GetOfertaActivaAsync(dto.ServicioId);
            decimal base_ = servicio.Precio;
            decimal desc  = oferta?.Descuento ?? 0;
            decimal extra = dto.CostoExtra ?? 0;
            decimal total = base_ - (base_ * desc / 100) + extra;

            var cita = new Cita
            {
                ClienteId         = cliente.Id,
                TrabajadorId      = dto.TrabajadorId,
                ServicioId        = dto.ServicioId,
                OfertaId          = oferta?.Id,
                Fecha             = dto.Fecha,
                Hora              = dto.Hora,
                Estado            = "pendiente",
                CostoBase         = base_,
                DescuentoAplicado = desc,
                CostoExtra        = extra,
                MotivoExtra       = dto.MotivoExtra,
                CostoTotal        = total,
                AgendadoPor       = User.FindFirstValue(ClaimTypes.Role) ?? dto.AgendadoPor
            };

            await _repo.CreateAsync(cita);
            return CreatedAtAction(nameof(GetById), new { id = cita.Id }, new { cita.Id, mensaje = "Cita creada correctamente" });
        }

        // ── PUT: api/Citas/5 ──────────────────────────────────
        [HttpPut("{id}")]
        public async Task<IActionResult> Editar(int id, [FromBody] CitaEditDto dto)
        {
            var cita = await _repo.GetByIdAsync(id);
            if (cita == null) return NotFound(new { mensaje = "Cita no encontrada" });

            // ✅ No editar citas ya canceladas o completadas
            if (cita.Estado == "cancelada" || cita.Estado == "completada")
                return BadRequest(new { mensaje = $"No se puede editar una cita en estado '{cita.Estado}'" });

            bool cambioHorario =
                cita.Fecha        != dto.Fecha ||
                cita.Hora         != dto.Hora  ||
                cita.TrabajadorId != dto.TrabajadorId;

            if (cambioHorario)
            {
                var ocupado = await _repo.TrabajadorOcupadoAsync(dto.TrabajadorId, dto.Fecha, dto.Hora, id, cita.ServicioId);
                if (ocupado)
                    return BadRequest(new { mensaje = "El trabajador ya tiene una cita en ese horario" });
            }

            cita.TrabajadorId = dto.TrabajadorId;
            cita.Fecha        = dto.Fecha;
            cita.Hora         = dto.Hora;
            cita.Estado       = dto.Estado;
            cita.CostoExtra   = dto.CostoExtra ?? 0;
            cita.MotivoExtra  = dto.MotivoExtra;
            cita.CostoTotal   = cita.CostoBase
                                - (cita.CostoBase * (cita.DescuentoAplicado ?? 0) / 100)
                                + (cita.CostoExtra ?? 0);

            await _repo.UpdateAsync(cita);
            return Ok(new { mensaje = "Cita actualizada correctamente" });
        }

        // ── DELETE: api/Citas/5 ───────────────────────────────
        [Authorize(Roles = "admin")] // ✅ Solo admins pueden eliminar
        [HttpDelete("{id}")]
        public async Task<IActionResult> Eliminar(int id)
        {
            var cita = await _repo.GetByIdAsync(id);
            if (cita == null) return NotFound(new { mensaje = "Cita no encontrada" });

            await _repo.DeleteAsync(cita);
            return Ok(new { mensaje = "Cita eliminada correctamente" });
        }

        // ── PATCH: api/Citas/5/confirmar ─────────────────────
        [HttpPatch("{id}/confirmar")]
        public async Task<IActionResult> Confirmar(int id)
        {
            var cita = await _repo.GetByIdAsync(id);
            if (cita == null) return NotFound(new { mensaje = "Cita no encontrada" });

            // ✅ Validar estado antes de confirmar
            if (cita.Estado == "cancelada")
                return BadRequest(new { mensaje = "No se puede confirmar una cita cancelada" });

            if (cita.Estado == "confirmada")
                return BadRequest(new { mensaje = "La cita ya está confirmada" });

            if (cita.Estado == "completada")
                return BadRequest(new { mensaje = "No se puede confirmar una cita ya completada" });

            cita.Estado = "confirmada";
            await _repo.UpdateAsync(cita);
            return Ok(new { mensaje = "Cita confirmada", estado = cita.Estado });
        }
    }
}