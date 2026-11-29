using System.ComponentModel.DataAnnotations;

namespace backend.DTOs
{
    // ── Portal del paciente ──────────────────────────────────
    public class PortalCitaDto
    {
        public int      TrabajadorId { get; set; }
        public int      ServicioId   { get; set; }
        public DateOnly Fecha        { get; set; }
        public TimeOnly Hora         { get; set; }
    }

    public class PerfilPacienteDto
    {
        [MaxLength(100)] public string? Nombre   { get; set; }
        [MaxLength(100)] public string? Apellido { get; set; }
        [MaxLength(20)]  public string? Telefono { get; set; }
        [MaxLength(18)]  public string? Curp     { get; set; }
        [MaxLength(10)]  public string? Sexo     { get; set; }
        public DateTime? FechaNacimiento { get; set; }
    }

    // ── Odontograma ──────────────────────────────────────────
    public class OdontogramaEditDto
    {
        public int     Diente { get; set; }                 // numeración FDI
        public string  Cara   { get; set; } = "T";          // V, L, M, D, O, T
        public string  Estado { get; set; } = "sano";       // "sano" borra el registro
        [MaxLength(300)] public string? Notas { get; set; }
    }

    // ── Consulta / examen clínico ────────────────────────────
    public class ConsultaDto
    {
        [Required, MaxLength(1000)] public string Observaciones { get; set; } = string.Empty;
        public bool Completar { get; set; } = true;          // marca la cita como completada
    }

    public class ExamenClinicoDto
    {
        [MaxLength(20)] public string?  Pa { get; set; }
        public int?     FrecuenciaCardiaca     { get; set; }
        public decimal? Temperatura            { get; set; }
        public int?     FrecuenciaRespiratoria { get; set; }
        [MaxLength(500)] public string?  ExamenExtraoral        { get; set; }
        [MaxLength(500)] public string?  ExamenIntraoral        { get; set; }
        [MaxLength(500)] public string?  ResultadoExamenesAuxiliares { get; set; }
        [MaxLength(500)] public string?  Observaciones { get; set; }
    }

    // ── Ficha médica (ExamenMedico) ──────────────────────────
    // Mismos nombres que la entidad ExamenMedico: se copia por reflexión.
    public class FichaMedicaDto
    {
        public int? Id { get; set; }
        [MaxLength(500)] public string? MotivoConsulta { get; set; }
        [MaxLength(500)] public string? AntecedenteFamiliar { get; set; }
        [MaxLength(500)] public string? ComentarioAdicional { get; set; }
        public bool? PresionAlta { get; set; }
        [MaxLength(300)] public string? PresionAltaDetalle { get; set; }
        public bool? PresionBaja { get; set; }
        [MaxLength(300)] public string? PresionBajaDetalle { get; set; }
        public bool? Vih { get; set; }
        [MaxLength(300)] public string? Vihdetalle { get; set; }
        public bool? Diabetes { get; set; }
        [MaxLength(300)] public string? DiabetesDetalle { get; set; }
        public bool? Hepatitis { get; set; }
        [MaxLength(300)] public string? HepatitisDetalle { get; set; }
        public bool? Asma { get; set; }
        [MaxLength(300)] public string? AsmaDetalle { get; set; }
        public bool? Gastritis { get; set; }
        [MaxLength(300)] public string? GastritisDetalle { get; set; }
        public bool? Ulceras { get; set; }
        [MaxLength(300)] public string? UlcerasDetalle { get; set; }
        public bool? Fuma { get; set; }
        [MaxLength(300)] public string? FumaDetalle { get; set; }
        public bool? EnfermedadesSanguineas { get; set; }
        [MaxLength(300)] public string? EnfermedadesSanguineasDetalle { get; set; }
        public bool? ProblemasCardiacos { get; set; }
        [MaxLength(300)] public string? ProblemasCardiacosDetalle { get; set; }
        public bool? OtraEnfermedad { get; set; }
        [MaxLength(300)] public string? OtraEnfermedadDetalle { get; set; }
        public bool? Alergias { get; set; }
        [MaxLength(300)] public string? AlergiasDetalle { get; set; }
        public bool? OperacionGrande { get; set; }
        [MaxLength(300)] public string? OperacionGrandeDetalle { get; set; }
        public bool? MedicacionPermanente { get; set; }
        [MaxLength(300)] public string? MedicacionDetalle { get; set; }
        public int? VecesCepilladoDia { get; set; }
        public bool? SangraEncias { get; set; }
        public bool? HemorragiasExtraccion { get; set; }
        public bool? RechinamientoDientes { get; set; }
        [MaxLength(300)] public string? OtrasMolestias { get; set; }
        public DateTime? FechaActualizacion { get; set; }
    }
}
