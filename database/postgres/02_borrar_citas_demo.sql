/* =====================================================================
   DENTISSA (PostgreSQL) - Borra las citas de ejemplo (AgendadoPor = 'demo')
   No toca las citas reales. Si una cita de ejemplo ya tiene una consulta
   clínica registrada, se conserva (para no perder el historial del paciente).
   ===================================================================== */
DELETE FROM "Notificaciones"
WHERE "CitaId" IN (SELECT c."Id" FROM "Citas" c WHERE c."AgendadoPor" = 'demo'
                   AND NOT EXISTS (SELECT 1 FROM "ConsultaRegistros" r WHERE r."CitaId" = c."Id"));

DELETE FROM "Citas" c
WHERE c."AgendadoPor" = 'demo'
  AND NOT EXISTS (SELECT 1 FROM "ConsultaRegistros" r WHERE r."CitaId" = c."Id");

SELECT COUNT(*) AS "CitasRestantes" FROM "Citas";

/* ---------------------------------------------------------------------
   OPCIONAL: borrar ABSOLUTAMENTE TODAS las citas (reales y de ejemplo).
   Quita los comentarios solo si estás seguro.

-- DELETE FROM "ConsultaFotos";
-- DELETE FROM "ServiciosRealizados" WHERE "CitaId" IS NOT NULL;
-- DELETE FROM "ConsultaRegistros";
-- DELETE FROM "Notificaciones";
-- DELETE FROM "Citas";
   --------------------------------------------------------------------- */
