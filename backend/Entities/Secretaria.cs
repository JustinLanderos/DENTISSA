namespace backend.Entities;

public partial class Secretaria
{
    public int Id { get; set; }

    public int UsuarioId { get; set; }

    /// <summary>matutino | vespertino | mixto</summary>
    public string? Turno { get; set; }

    public DateTime? FechaIngreso { get; set; }

    public string? Extension { get; set; }

    public string? NumeroEmpleado { get; set; }

    public virtual Usuario Usuario { get; set; } = null!;
}
