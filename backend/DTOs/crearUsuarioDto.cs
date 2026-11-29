namespace backend.DTOs
{
    /// <summary>
    /// Alta de usuario hecha por el admin (o por el personal para pacientes).
    /// Cada rol tiene su propio "tipo de registro": los campos de abajo se usan
    /// según el rol y los demás se ignoran.
    /// </summary>
    public class CrearUsuarioDto
    {
        // ── Datos de cuenta (todos los roles) ─────────────────
        public string  Nombre   { get; set; } = null!;
        public string  Apellido { get; set; } = null!;
        public string  Email    { get; set; } = null!;
        public string? Telefono { get; set; }
        public string  Password { get; set; } = null!;
        public string  Rol      { get; set; } = null!;   // admin | doctor | secretaria | cliente

        // ── Doctor ────────────────────────────────────────────
        public string? Titulo            { get; set; }   // Dr., Dra., C.D.
        public string? Especialidad      { get; set; }   // requerido
        public string? CedulaProfesional { get; set; }   // requerido
        public string? Descripcion       { get; set; }
        public string? Foto              { get; set; }
        public List<int>? ServiciosIds   { get; set; }   // servicios que atiende

        // ── Secretaria ────────────────────────────────────────
        public string?   Turno          { get; set; }    // matutino | vespertino | mixto (requerido)
        public DateTime? FechaIngreso   { get; set; }
        public string?   Extension      { get; set; }
        public string?   NumeroEmpleado { get; set; }

        // ── Paciente ──────────────────────────────────────────
        public string?   Curp            { get; set; }
        public string?   Sexo            { get; set; }
        public DateTime? FechaNacimiento { get; set; }
    }
}
