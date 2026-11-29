using backend.DTOs;
using backend.Entities;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace backend.Controllers
{
    /// <summary>Catálogo de servicios y categorías. Solo admin.</summary>
    [ApiController]
    [Route("api/servicios")]
    [Authorize(Roles = "admin")]
    public class ServiciosController : ControllerBase
    {
        private readonly DentissaDbContext _db;
        public ServiciosController(DentissaDbContext db) => _db = db;

        private static object Mapear(Servicio s, DateTime ahora)
        {
            var oferta = s.Oferta.FirstOrDefault(o => o.Activa == true && o.FechaInicio <= ahora && o.FechaFin >= ahora);
            var desc = oferta?.Descuento ?? 0;
            return new
            {
                s.Id,
                s.CategoriaId,
                categoria = s.Categoria?.Nombre,
                s.Nombre,
                s.Descripcion,
                s.Precio,
                s.Duracion,
                s.Imagen,
                disponible = s.Disponible ?? true,
                descuento = desc,
                precioFinal = Math.Round(s.Precio - (s.Precio * desc / 100), 2),
                citas = s.Cita.Count
            };
        }

        [HttpGet]
        public async Task<IActionResult> Listar()
        {
            var ahora = DateTime.Now;
            var lista = await _db.Servicios.AsNoTracking()
                .Include(s => s.Categoria).Include(s => s.Oferta).Include(s => s.Cita)
                .OrderBy(s => s.Categoria.Nombre).ThenBy(s => s.Nombre)
                .ToListAsync();
            return Ok(lista.Select(s => Mapear(s, ahora)));
        }

        [HttpGet("categorias")]
        public async Task<IActionResult> Categorias()
            => Ok(await _db.CategoriaServicios.AsNoTracking().OrderBy(c => c.Nombre)
                .Select(c => new { c.Id, c.Nombre, c.Descripcion, servicios = c.Servicios.Count }).ToListAsync());

        [HttpPost("categorias")]
        public async Task<IActionResult> CrearCategoria([FromBody] CategoriaDto dto)
        {
            var nombre = dto.Nombre.Trim();
            if (nombre.Length == 0) return BadRequest(new { mensaje = "El nombre es obligatorio" });
            if (await _db.CategoriaServicios.AnyAsync(c => c.Nombre == nombre))
                return BadRequest(new { mensaje = "Ya existe una categoría con ese nombre" });

            var c = new CategoriaServicio { Nombre = nombre, Descripcion = dto.Descripcion?.Trim() };
            _db.CategoriaServicios.Add(c);
            await _db.SaveChangesAsync();
            return Ok(new { c.Id, c.Nombre, c.Descripcion, servicios = 0 });
        }

        private async Task<string?> Validar(ServicioDto dto, int? idActual)
        {
            if (!await _db.CategoriaServicios.AnyAsync(c => c.Id == dto.CategoriaId)) return "La categoría no existe";
            var nombre = dto.Nombre.Trim();
            if (nombre.Length == 0) return "El nombre es obligatorio";
            if (await _db.Servicios.AnyAsync(s => s.Nombre == nombre && s.Id != idActual))
                return "Ya existe un servicio con ese nombre";
            return null;
        }

        [HttpPost]
        public async Task<IActionResult> Crear([FromBody] ServicioDto dto)
        {
            var error = await Validar(dto, null);
            if (error != null) return BadRequest(new { mensaje = error });

            var s = new Servicio
            {
                CategoriaId = dto.CategoriaId,
                Nombre = dto.Nombre.Trim(),
                Descripcion = dto.Descripcion?.Trim(),
                Precio = dto.Precio,
                Duracion = dto.Duracion,
                Imagen = string.IsNullOrWhiteSpace(dto.Imagen) ? null : dto.Imagen.Trim(),
                Disponible = dto.Disponible
            };
            _db.Servicios.Add(s);
            await _db.SaveChangesAsync();
            return Ok(new { s.Id, mensaje = "Servicio creado" });
        }

        [HttpPut("{id}")]
        public async Task<IActionResult> Editar(int id, [FromBody] ServicioDto dto)
        {
            var s = await _db.Servicios.FindAsync(id);
            if (s == null) return NotFound(new { mensaje = "Servicio no encontrado" });

            var error = await Validar(dto, id);
            if (error != null) return BadRequest(new { mensaje = error });

            // El precio de citas ya agendadas no cambia (cada cita guarda su CostoBase)
            s.CategoriaId = dto.CategoriaId;
            s.Nombre = dto.Nombre.Trim();
            s.Descripcion = dto.Descripcion?.Trim();
            s.Precio = dto.Precio;
            s.Duracion = dto.Duracion;
            s.Imagen = string.IsNullOrWhiteSpace(dto.Imagen) ? null : dto.Imagen.Trim();
            s.Disponible = dto.Disponible;
            await _db.SaveChangesAsync();
            return Ok(new { mensaje = "Servicio actualizado" });
        }

        [HttpPatch("{id}/disponible")]
        public async Task<IActionResult> Alternar(int id)
        {
            var s = await _db.Servicios.FindAsync(id);
            if (s == null) return NotFound(new { mensaje = "Servicio no encontrado" });
            s.Disponible = !(s.Disponible ?? true);
            await _db.SaveChangesAsync();
            return Ok(new { disponible = s.Disponible });
        }

        [HttpDelete("{id}")]
        public async Task<IActionResult> Eliminar(int id)
        {
            var s = await _db.Servicios.Include(x => x.Oferta).Include(x => x.TrabajadorServicios).FirstOrDefaultAsync(x => x.Id == id);
            if (s == null) return NotFound(new { mensaje = "Servicio no encontrado" });

            if (await _db.Citas.AnyAsync(c => c.ServicioId == id) || await _db.ServiciosRealizados.AnyAsync(r => r.ServicioId == id))
                return Conflict(new { mensaje = "Este servicio ya tiene citas o trabajos registrados. Márcalo como no disponible en lugar de eliminarlo." });

            _db.Ofertas.RemoveRange(s.Oferta);
            _db.TrabajadorServicios.RemoveRange(s.TrabajadorServicios);
            _db.Servicios.Remove(s);
            await _db.SaveChangesAsync();
            return Ok(new { mensaje = "Servicio eliminado" });
        }
    }
}
