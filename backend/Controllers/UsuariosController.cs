using backend.DTOs;
using backend.Entities;
using backend.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using System.Security.Claims;

namespace backend.Controllers
{
    /// <summary>
    /// Administración de usuarios. SOLO admin: es el único que puede dar de alta
    /// doctores y secretarias (cada uno con su propio registro) o crear otros admins.
    /// </summary>
    [ApiController]
    [Route("api/[controller]")]
    [Authorize(Roles = "admin")]
    public class UsuariosController : ControllerBase
    {
        private readonly DentissaDbContext _db;
        private readonly ClinicoService _clinico;

        public UsuariosController(DentissaDbContext db, ClinicoService clinico)
        {
            _db = db;
            _clinico = clinico;
        }

        // ── GET: api/Usuarios ─────────────────────────────────
        [HttpGet]
        public async Task<IActionResult> GetAll([FromQuery] string? rol)
        {
            var q = _db.Usuarios.AsNoTracking()
                .Include(u => u.Trabajadores)
                .Include(u => u.Secretarias)
                .AsQueryable();

            if (!string.IsNullOrWhiteSpace(rol))
            {
                var r = rol.Trim().ToLowerInvariant();
                q = q.Where(u => u.Rol == r);
            }

            var usuarios = await q.OrderByDescending(u => u.FechaRegistro).ToListAsync();

            return Ok(usuarios.Select(u =>
            {
                var doctor = u.Trabajadores.FirstOrDefault();
                var secre  = u.Secretarias.FirstOrDefault();
                return new
                {
                    u.Id,
                    u.Nombre,
                    u.Apellido,
                    u.Email,
                    u.Telefono,
                    u.Rol,
                    fechaRegistro = u.FechaRegistro?.ToString("dd/MM/yyyy") ?? "",
                    // Dato propio de cada tipo de registro
                    detalle = u.Rol == "doctor"     ? $"{doctor?.Especialidad} · Cédula {doctor?.CedulaProfesional}"
                            : u.Rol == "secretaria" ? $"Turno {secre?.Turno}"
                            : ""
                };
            }));
        }

        // ── POST: api/Usuarios ────────────────────────────────
        [HttpPost]
        public async Task<IActionResult> Crear([FromBody] CrearUsuarioDto dto)
        {
            var (usuario, error) = await _clinico.CrearUsuarioAsync(dto, dto.Rol);
            if (usuario == null) return BadRequest(new { mensaje = error });

            return Ok(new
            {
                usuario.Id,
                usuario.Nombre,
                usuario.Apellido,
                usuario.Email,
                usuario.Telefono,
                usuario.Rol,
                fechaRegistro = usuario.FechaRegistro?.ToString("dd/MM/yyyy"),
                mensaje = "Usuario creado correctamente"
            });
        }

        // ── DELETE: api/Usuarios/5 ────────────────────────────
        [HttpDelete("{id}")]
        public async Task<IActionResult> Eliminar(int id)
        {
            var yo = int.Parse(User.FindFirstValue(ClaimTypes.NameIdentifier)!);
            if (id == yo)
                return BadRequest(new { mensaje = "No puedes eliminar tu propia cuenta" });

            var usuario = await _db.Usuarios
                .Include(u => u.Clientes)
                .Include(u => u.Secretarias)
                .Include(u => u.Trabajadores).ThenInclude(t => t.TrabajadorServicios)
                .FirstOrDefaultAsync(u => u.Id == id);
            if (usuario == null)
                return NotFound(new { mensaje = "Usuario no encontrado" });

            // Un usuario con historial clínico o citas no se borra (conservar el expediente)
            var conHistorial =
                await _db.Citas.AnyAsync(c => c.Cliente.UsuarioId == id || c.Trabajador.UsuarioId == id) ||
                await _db.ExamenMedicos.AnyAsync(e => e.Cliente.UsuarioId == id) ||
                await _db.ExamenClinicos.AnyAsync(e => e.Cliente.UsuarioId == id) ||
                await _db.Odontograma.AnyAsync(o => o.Cliente.UsuarioId == id) ||
                await _db.Comentarios.AnyAsync(c => c.Cliente.UsuarioId == id) ||
                await _db.ServiciosRealizados.AnyAsync(s => s.Trabajador.UsuarioId == id);

            if (conHistorial)
                return Conflict(new { mensaje = "Este usuario tiene citas o historial clínico registrado y no se puede eliminar." });

            foreach (var t in usuario.Trabajadores)
            {
                _db.TrabajadorServicios.RemoveRange(t.TrabajadorServicios);
                _db.Trabajadores.Remove(t);
            }
            _db.Secretarias.RemoveRange(usuario.Secretarias);
            _db.Clientes.RemoveRange(usuario.Clientes);
            _db.Usuarios.Remove(usuario);
            await _db.SaveChangesAsync();

            return Ok(new { mensaje = "Usuario eliminado correctamente" });
        }
    }
}
