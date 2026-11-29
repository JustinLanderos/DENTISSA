using System.ComponentModel.DataAnnotations;

namespace backend.DTOs
{
    public class ServicioDto
    {
        [Required] public int CategoriaId { get; set; }
        [Required, MaxLength(100)] public string Nombre { get; set; } = string.Empty;
        [MaxLength(500)] public string? Descripcion { get; set; }
        [Range(0.01, 1000000)] public decimal Precio { get; set; }
        [Range(15, 480)] public int? Duracion { get; set; }          // minutos
        [MaxLength(500)] public string? Imagen { get; set; }          // URL
        public bool Disponible { get; set; } = true;
    }

    public class CategoriaDto
    {
        [Required, MaxLength(100)] public string Nombre { get; set; } = string.Empty;
        [MaxLength(300)] public string? Descripcion { get; set; }
    }

    public class OfertaDto
    {
        [Required] public int ServicioId { get; set; }
        [Range(1, 100)] public decimal Descuento { get; set; }       // porcentaje
        [Required] public DateTime FechaInicio { get; set; }
        [Required] public DateTime FechaFin { get; set; }
        public bool Activa { get; set; } = true;
    }
}
