namespace backend.Entities;

/// <summary>Estado de una cara de un diente (numeración FDI) de un paciente.</summary>
public partial class OdontogramaDiente
{
    public int Id { get; set; }

    public int ClienteId { get; set; }

    public int Diente { get; set; }

    /// <summary>V, L, M, D, O o T (diente completo)</summary>
    public string Cara { get; set; } = null!;

    public string Estado { get; set; } = null!;

    public string? Notas { get; set; }

    public int? TrabajadorId { get; set; }

    public DateTime FechaActualizacion { get; set; }

    public virtual Cliente Cliente { get; set; } = null!;

    public virtual Trabajadore? Trabajador { get; set; }
}
