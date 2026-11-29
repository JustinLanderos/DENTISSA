/* =====================================================================
   DENTISSA (PostgreSQL) - Agrega exactamente 10 citas de ejemplo a CADA doctor

   - Fechas entre hace 3 días y dentro de 10 días (lunes a sábado, 8:00-19:30).
   - Usa los servicios que cada doctor tiene asignados (o cualquiera disponible).
   - Nunca encima de otra cita del mismo doctor ni del mismo paciente a esa hora.
   - Marcadas con AgendadoPor = 'demo' (se borran con 02_borrar_citas_demo.sql).
   - Si lo ejecutas dos veces, agrega 10 más por doctor.
   ===================================================================== */
DO $$
DECLARE
  por_doctor int := 10; dias_atras int := 3; dias_adelante int := 10;
  hoy date := CURRENT_DATE;
  t int; k int; intentos int; tot int := 0;
  d date; m int; hora time; sid int; precio numeric; dur int; cli int;
  of_id int; descu numeric; estado text; r int; total numeric;
BEGIN
  IF NOT EXISTS (SELECT 1 FROM "Clientes") OR NOT EXISTS (SELECT 1 FROM "Servicios") THEN
    RAISE EXCEPTION 'Se necesita al menos un paciente y un servicio.';
  END IF;

  FOR t IN SELECT "Id" FROM "Trabajadores" ORDER BY "Id" LOOP
    k := 0; intentos := 0;
    WHILE k < por_doctor AND intentos < 2000 LOOP
      intentos := intentos + 1;

      -- día al azar (lunes a sábado)
      d := hoy + (floor(random() * (dias_atras + dias_adelante + 1))::int - dias_atras);
      CONTINUE WHEN EXTRACT(DOW FROM d) = 0;   -- domingo

      -- servicio permitido para este doctor
      sid := NULL;
      SELECT s."Id", s."Precio", ((COALESCE(s."Duracion", 30) + 29) / 30) * 30
        INTO sid, precio, dur
      FROM "Servicios" s
      WHERE COALESCE(s."Disponible", TRUE)
        AND ( NOT EXISTS (SELECT 1 FROM "TrabajadorServicios" x WHERE x."TrabajadorId" = t)
           OR EXISTS     (SELECT 1 FROM "TrabajadorServicios" x WHERE x."TrabajadorId" = t AND x."ServicioId" = s."Id") )
      ORDER BY random() LIMIT 1;
      CONTINUE WHEN sid IS NULL;

      -- hora al azar en bloques de 30 min, que termine antes de las 19:30
      m := 8 * 60 + floor(random() * 23)::int * 30;
      CONTINUE WHEN m + dur > 19 * 60 + 30;
      hora := TIME '00:00' + m * INTERVAL '1 minute';

      -- el doctor debe estar libre (ninguna cita suya se traslapa)
      CONTINUE WHEN EXISTS (
        SELECT 1 FROM "Citas" c JOIN "Servicios" sv ON sv."Id" = c."ServicioId"
        WHERE c."TrabajadorId" = t AND c."Fecha" = d AND COALESCE(c."Estado", '') <> 'cancelada'
          AND EXTRACT(HOUR FROM c."Hora") * 60 + EXTRACT(MINUTE FROM c."Hora") < m + dur
          AND EXTRACT(HOUR FROM c."Hora") * 60 + EXTRACT(MINUTE FROM c."Hora") + ((COALESCE(sv."Duracion", 30) + 29) / 30) * 30 > m
      );

      -- paciente libre a esa hora
      cli := NULL;
      SELECT cl."Id" INTO cli FROM "Clientes" cl
      WHERE NOT EXISTS (SELECT 1 FROM "Citas" x WHERE x."ClienteId" = cl."Id" AND x."Fecha" = d AND x."Hora" = hora)
      ORDER BY random() LIMIT 1;
      CONTINUE WHEN cli IS NULL;

      -- oferta vigente ese día
      of_id := NULL; descu := 0;
      SELECT o."Id", o."Descuento" INTO of_id, descu FROM "Ofertas" o
      WHERE o."ServicioId" = sid AND COALESCE(o."Activa", FALSE)
        AND d BETWEEN o."FechaInicio"::date AND o."FechaFin"::date
      LIMIT 1;

      r := floor(random() * 100)::int;
      estado := CASE
        WHEN d < hoy THEN CASE WHEN r < 80 THEN 'completada' ELSE 'cancelada' END
        ELSE              CASE WHEN r < 60 THEN 'confirmada' WHEN r < 92 THEN 'pendiente' ELSE 'cancelada' END END;

      total := ROUND(precio - (precio * COALESCE(descu, 0) / 100), 2);

      INSERT INTO "Citas" ("ClienteId", "TrabajadorId", "ServicioId", "OfertaId", "Fecha", "Hora", "Estado",
                           "CostoBase", "DescuentoAplicado", "CostoExtra", "MotivoExtra", "CostoTotal", "AgendadoPor")
      VALUES (cli, t, sid, of_id, d, hora, estado, precio, COALESCE(descu, 0), 0, NULL, total, 'demo');
      k := k + 1; tot := tot + 1;
    END LOOP;
  END LOOP;
  RAISE NOTICE 'Citas creadas: %', tot;
END $$;

SELECT u."Nombre" || ' ' || u."Apellido" AS "Doctor", COUNT(*) AS "CitasDemo"
FROM "Citas" c
JOIN "Trabajadores" t ON t."Id" = c."TrabajadorId"
JOIN "Usuarios" u ON u."Id" = t."UsuarioId"
WHERE c."AgendadoPor" = 'demo'
GROUP BY u."Nombre", u."Apellido" ORDER BY 1;
