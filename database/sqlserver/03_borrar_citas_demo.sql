/* =====================================================================
   DENTISSA - Borra las citas de ejemplo (las marcadas con AgendadoPor = 'demo')
   No toca las citas reales. Si una cita de ejemplo ya tiene una consulta
   clínica registrada, se conserva (para no perder el historial del paciente).
   ===================================================================== */
USE DENTISSA;
GO
SET NOCOUNT ON;

DELETE n FROM dbo.Notificaciones n
WHERE n.CitaId IN (SELECT c.Id FROM dbo.Citas c WHERE c.AgendadoPor = 'demo'
                   AND NOT EXISTS (SELECT 1 FROM dbo.ConsultaRegistros r WHERE r.CitaId = c.Id));

DELETE c FROM dbo.Citas c
WHERE c.AgendadoPor = 'demo'
  AND NOT EXISTS (SELECT 1 FROM dbo.ConsultaRegistros r WHERE r.CitaId = c.Id);

PRINT CONCAT('Citas de ejemplo borradas: ', @@ROWCOUNT);
SELECT COUNT(*) AS CitasRestantes FROM dbo.Citas;
GO

/* ---------------------------------------------------------------------
   OPCIONAL: borrar ABSOLUTAMENTE TODAS las citas (reales y de ejemplo).
   Quita los comentarios solo si estás seguro. Se pierden también las notas
   de consulta y las fotos ligadas a esas citas.

-- DELETE FROM dbo.ConsultaFotos;
-- DELETE FROM dbo.ServiciosRealizados WHERE CitaId IS NOT NULL;
-- DELETE FROM dbo.ConsultaRegistros;
-- DELETE FROM dbo.Notificaciones;
-- DELETE FROM dbo.Citas;
   --------------------------------------------------------------------- */
