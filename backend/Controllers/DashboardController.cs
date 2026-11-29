using System.Security.Claims;
using backend.Entities;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace backend.Controllers
{
    [Route("api/[controller]")]
    [ApiController]
    [Authorize(Roles = "admin,secretaria,doctor")]
    public class DashboardController : ControllerBase
    {
        private readonly DentissaDbContext _context;

        public DashboardController(DentissaDbContext context)
        {
            _context = context;
        }

        [HttpGet]
        public async Task<IActionResult> GetDashboard()
        {
            var userId = int.Parse(User.FindFirstValue(ClaimTypes.NameIdentifier)!);
            var rol    = User.FindFirstValue(ClaimTypes.Role);
            var hoy    = DateOnly.FromDateTime(DateTime.Today);
            var mes    = new DateOnly(hoy.Year, hoy.Month, 1);

            var citas = _context.Citas.AsNoTracking().AsQueryable();
            if (rol == "doctor")
                citas = citas.Where(c => c.Trabajador.UsuarioId == userId);   // el doctor ve solo lo suyo

            var pacientes   = await _context.Clientes.CountAsync();
            var pendientes  = await citas.CountAsync(c => c.Estado == "pendiente");
            var citasHoy    = await citas.CountAsync(c => c.Fecha == hoy && c.Estado != "cancelada");
            var completadas = await citas.CountAsync(c => c.Fecha >= mes && c.Estado == "completada");

            var proximas = await citas
                .Where(c => c.Fecha >= hoy && (c.Estado == "pendiente" || c.Estado == "confirmada"))
                .OrderBy(c => c.Fecha).ThenBy(c => c.Hora)
                .Take(6)
                .Select(c => new
                {
                    c.Id,
                    c.Fecha,
                    c.Hora,
                    c.Estado,
                    paciente = c.Cliente.Usuario.Nombre + " " + c.Cliente.Usuario.Apellido,
                    servicio = c.Servicio.Nombre,
                    doctor   = c.Trabajador.Usuario.Nombre + " " + c.Trabajador.Usuario.Apellido
                })
                .ToListAsync();

            return Ok(new
            {
                pacientes,
                pendientes,
                citasHoy,
                completadasMes = completadas,
                proximas = proximas.Select(c => new
                {
                    c.Id,
                    fecha = c.Fecha.ToString("yyyy-MM-dd"),
                    hora  = c.Hora.ToString("HH:mm"),
                    c.Estado,
                    c.paciente,
                    c.servicio,
                    c.doctor
                })
            });
        }
    }
}
