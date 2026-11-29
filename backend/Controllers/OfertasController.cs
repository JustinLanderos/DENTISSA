using backend.DTOs;
using backend.Entities;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace backend.Controllers
{
    /// <summary>Ofertas (descuento en % por servicio y rango de fechas). Solo admin.</summary>
    [ApiController]
    [Route("api/ofertas")]
    [Authorize(Roles = "admin")]
    public class OfertasController : ControllerBase
    {
        private readonly DentissaDbContext _db;
        public OfertasController(DentissaDbContext db) => _db = db;

        private static string Estado(Oferta o, DateTime ahora)
            => o.Activa != true ? "inactiva"
             : o.FechaInicio > ahora ? "programada"
             : o.FechaFin < ahora ? "vencida"
             : "vigente";

        [HttpGet]
        public async Task<IActionResult> Listar()
        {
            var ahora = DateTime.Now;
            var lista = await _db.Ofertas.AsNoTracking()
                .Include(o => o.Servicio)
                .OrderByDescending(o => o.FechaInicio)
                .ToListAsync();

            var usos = await _db.Citas.Where(c => c.OfertaId != null)
                .GroupBy(c => c.OfertaId).Select(g => new { Id = g.Key, N = g.Count() })
                .ToDictionaryAsync(x => x.Id!.Value, x => x.N);

            return Ok(lista.Select(o => new
            {
                o.Id,
                o.ServicioId,
                servicio = o.Servicio.Nombre,
                precioServicio = o.Servicio.Precio,
                o.Descuento,
                precioFinal = Math.Round(o.Servicio.Precio - (o.Servicio.Precio * o.Descuento / 100), 2),
                fechaInicio = o.FechaInicio.ToString("yyyy-MM-dd"),
                fechaFin = o.FechaFin.ToString("yyyy-MM-dd"),
                activa = o.Activa ?? false,
                estado = Estado(o, ahora),
                citas = usos.TryGetValue(o.Id, out var n) ? n : 0
            }));
        }

        private async Task<string?> Validar(OfertaDto dto, int? idActual)
        {
            if (!await _db.Servicios.AnyAsync(s => s.Id == dto.ServicioId)) return "El servicio no existe";
            if (dto.FechaFin.Date < dto.FechaInicio.Date) return "La fecha final no puede ser anterior a la inicial";

            if (dto.Activa)
            {
                var ini = dto.FechaInicio.Date;
                var fin = dto.FechaFin.Date.AddDays(1).AddSeconds(-1);
                var traslape = await _db.Ofertas.AnyAsync(o =>
                    o.ServicioId == dto.ServicioId && o.Id != idActual && o.Activa == true &&
                    o.FechaInicio <= fin && o.FechaFin >= ini);
                if (traslape) return "Ya hay otra oferta activa para este servicio en esas fechas";
            }
            return null;
        }

        [HttpPost]
        public async Task<IActionResult> Crear([FromBody] OfertaDto dto)
        {
            var error = await Validar(dto, null);
            if (error != null) return BadRequest(new { mensaje = error });

            var o = new Oferta
            {
                ServicioId = dto.ServicioId,
                Descuento = dto.Descuento,
                FechaInicio = dto.FechaInicio.Date,
                FechaFin = dto.FechaFin.Date.AddDays(1).AddSeconds(-1),   // incluye todo el último día
                Activa = dto.Activa
            };
            _db.Ofertas.Add(o);
            await _db.SaveChangesAsync();
            return Ok(new { o.Id, mensaje = "Oferta creada" });
        }

        [HttpPut("{id}")]
        public async Task<IActionResult> Editar(int id, [FromBody] OfertaDto dto)
        {
            var o = await _db.Ofertas.FindAsync(id);
            if (o == null) return NotFound(new { mensaje = "Oferta no encontrada" });

            var error = await Validar(dto, id);
            if (error != null) return BadRequest(new { mensaje = error });

            o.ServicioId = dto.ServicioId;
            o.Descuento = dto.Descuento;
            o.FechaInicio = dto.FechaInicio.Date;
            o.FechaFin = dto.FechaFin.Date.AddDays(1).AddSeconds(-1);
            o.Activa = dto.Activa;
            await _db.SaveChangesAsync();
            return Ok(new { mensaje = "Oferta actualizada" });
        }

        [HttpPatch("{id}/activa")]
        public async Task<IActionResult> Alternar(int id)
        {
            var o = await _db.Ofertas.FindAsync(id);
            if (o == null) return NotFound(new { mensaje = "Oferta no encontrada" });

            if (o.Activa != true)
            {
                var traslape = await _db.Ofertas.AnyAsync(x =>
                    x.ServicioId == o.ServicioId && x.Id != id && x.Activa == true &&
                    x.FechaInicio <= o.FechaFin && x.FechaFin >= o.FechaInicio);
                if (traslape) return BadRequest(new { mensaje = "Ya hay otra oferta activa para este servicio en esas fechas" });
            }
            o.Activa = !(o.Activa ?? false);
            await _db.SaveChangesAsync();
            return Ok(new { activa = o.Activa });
        }

        [HttpDelete("{id}")]
        public async Task<IActionResult> Eliminar(int id)
        {
            var o = await _db.Ofertas.FindAsync(id);
            if (o == null) return NotFound(new { mensaje = "Oferta no encontrada" });

            if (await _db.Citas.AnyAsync(c => c.OfertaId == id))
                return Conflict(new { mensaje = "Esta oferta ya se aplicó a citas. Desactívala en lugar de eliminarla." });

            _db.Ofertas.Remove(o);
            await _db.SaveChangesAsync();
            return Ok(new { mensaje = "Oferta eliminada" });
        }
    }
}
