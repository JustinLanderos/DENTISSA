using Microsoft.EntityFrameworkCore;

namespace backend.Entities;

// Extensión del contexto generado: tablas nuevas (ver database/01_actualizacion_dentissa.sql).
// Está en un archivo aparte para no perder cambios si se vuelve a "scaffoldear" la base.
public partial class DentissaDbContext
{
    public virtual DbSet<Secretaria> Secretarias { get; set; }

    public virtual DbSet<OdontogramaDiente> Odontograma { get; set; }

    partial void OnModelCreatingPartial(ModelBuilder modelBuilder)
    {
        modelBuilder.Entity<Trabajadore>(entity =>
        {
            entity.Property(e => e.CedulaProfesional).HasMaxLength(20);
        });

        modelBuilder.Entity<Secretaria>(entity =>
        {
            entity.ToTable("Secretarias");
            entity.HasKey(e => e.Id);

            entity.Property(e => e.Turno).HasMaxLength(20);
            entity.Property(e => e.Extension).HasMaxLength(10);
            entity.Property(e => e.NumeroEmpleado).HasMaxLength(20);
            entity.Property(e => e.FechaIngreso).HasColumnType("timestamp without time zone");

            entity.HasOne(d => d.Usuario).WithMany(p => p.Secretarias)
                .HasForeignKey(d => d.UsuarioId)
                .OnDelete(DeleteBehavior.ClientSetNull)
                .HasConstraintName("FK_Secretarias_Usuarios");
        });

        modelBuilder.Entity<OdontogramaDiente>(entity =>
        {
            entity.ToTable("Odontograma");
            entity.HasKey(e => e.Id);

            entity.Property(e => e.Cara).HasMaxLength(1);
            entity.Property(e => e.Estado).HasMaxLength(20);
            entity.Property(e => e.Notas).HasMaxLength(300);
            entity.Property(e => e.FechaActualizacion)
                .HasDefaultValueSql("CURRENT_TIMESTAMP")
                .HasColumnType("timestamp without time zone");

            entity.HasIndex(e => new { e.ClienteId, e.Diente, e.Cara }, "UQ_Odontograma_Diente").IsUnique();

            entity.HasOne(d => d.Cliente).WithMany(p => p.Odontograma)
                .HasForeignKey(d => d.ClienteId)
                .OnDelete(DeleteBehavior.ClientSetNull)
                .HasConstraintName("FK_Odontograma_Clientes");

            entity.HasOne(d => d.Trabajador).WithMany()
                .HasForeignKey(d => d.TrabajadorId)
                .OnDelete(DeleteBehavior.ClientSetNull)
                .HasConstraintName("FK_Odontograma_Trabajadores");
        });
    }
}
