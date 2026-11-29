/* =====================================================================
   DENTISSA - Agrega exactamente 10 citas de ejemplo a CADA doctor
   Ejecutar sobre la base DENTISSA.

   - Fechas entre hace 3 días y dentro de 10 días (lunes a sábado, 8:00-19:30).
   - Usa los servicios que cada doctor tiene asignados (o cualquiera disponible).
   - Nunca encima de otra cita del mismo doctor ni del mismo paciente a esa hora.
   - Marcadas con AgendadoPor = 'demo' (se borran con 03_borrar_citas_demo.sql).
   - No borra nada: si lo ejecutas dos veces, agrega 10 más por doctor.
   ===================================================================== */
USE DENTISSA;
GO
SET NOCOUNT ON;

DECLARE @PorDoctor INT = 10;
DECLARE @DiasAtras INT = 3, @DiasAdelante INT = 10;

IF NOT EXISTS (SELECT 1 FROM dbo.Clientes) OR NOT EXISTS (SELECT 1 FROM dbo.Servicios)
BEGIN RAISERROR('Se necesita al menos un paciente y un servicio.', 16, 1); RETURN; END

DECLARE @hoy DATE = CAST(GETDATE() AS DATE);
DECLARE @t INT, @k INT, @intentos INT, @tot INT = 0;
DECLARE @d DATE, @m INT, @hora TIME(0), @sid INT, @precio DECIMAL(10,2), @dur INT, @cli INT;
DECLARE @of INT, @desc DECIMAL(5,2), @estado NVARCHAR(20), @r INT, @total DECIMAL(10,2);

DECLARE doc CURSOR LOCAL FAST_FORWARD FOR SELECT Id FROM dbo.Trabajadores;
OPEN doc; FETCH NEXT FROM doc INTO @t;
WHILE @@FETCH_STATUS = 0
BEGIN
    SET @k = 0; SET @intentos = 0;
    WHILE @k < @PorDoctor AND @intentos < 2000
    BEGIN
        SET @intentos += 1;

        -- día al azar (lunes a sábado)
        SET @d = DATEADD(DAY, ABS(CHECKSUM(NEWID())) % (@DiasAtras + @DiasAdelante + 1) - @DiasAtras, @hoy);
        IF DATEDIFF(DAY, '19000101', @d) % 7 = 6 CONTINUE;   -- domingo

        -- servicio permitido para este doctor
        SET @sid = NULL;
        SELECT TOP 1 @sid = s.Id, @precio = s.Precio, @dur = ((ISNULL(s.Duracion, 30) + 29) / 30) * 30
        FROM dbo.Servicios s
        WHERE ISNULL(s.Disponible, 1) = 1
          AND ( NOT EXISTS (SELECT 1 FROM dbo.TrabajadorServicios x WHERE x.TrabajadorId = @t)
             OR EXISTS     (SELECT 1 FROM dbo.TrabajadorServicios x WHERE x.TrabajadorId = @t AND x.ServicioId = s.Id) )
        ORDER BY NEWID();
        IF @sid IS NULL CONTINUE;

        -- hora al azar en bloques de 30 min, que termine antes de las 19:30
        SET @m = 8 * 60 + (ABS(CHECKSUM(NEWID())) % 23) * 30;
        IF @m + @dur > 19 * 60 + 30 CONTINUE;
        SET @hora = DATEADD(MINUTE, @m, CAST('00:00:00' AS TIME(0)));

        -- el doctor debe estar libre (ninguna cita suya se traslapa)
        IF EXISTS (
            SELECT 1 FROM dbo.Citas c JOIN dbo.Servicios sv ON sv.Id = c.ServicioId
            WHERE c.TrabajadorId = @t AND c.Fecha = @d AND ISNULL(c.Estado, '') <> 'cancelada'
              AND DATEDIFF(MINUTE, CAST('00:00:00' AS TIME), c.Hora) < @m + @dur
              AND DATEDIFF(MINUTE, CAST('00:00:00' AS TIME), c.Hora) + ((ISNULL(sv.Duracion, 30) + 29) / 30) * 30 > @m
        ) CONTINUE;

        -- paciente libre a esa hora
        SET @cli = NULL;
        SELECT TOP 1 @cli = cl.Id FROM dbo.Clientes cl
        WHERE NOT EXISTS (SELECT 1 FROM dbo.Citas x WHERE x.ClienteId = cl.Id AND x.Fecha = @d AND x.Hora = @hora)
        ORDER BY NEWID();
        IF @cli IS NULL CONTINUE;

        -- oferta vigente ese día
        SET @of = NULL; SET @desc = 0;
        SELECT TOP 1 @of = o.Id, @desc = o.Descuento FROM dbo.Ofertas o
        WHERE o.ServicioId = @sid AND ISNULL(o.Activa, 0) = 1
          AND @d BETWEEN CAST(o.FechaInicio AS DATE) AND CAST(o.FechaFin AS DATE);

        SET @r = ABS(CHECKSUM(NEWID())) % 100;
        SET @estado = CASE
            WHEN @d < @hoy THEN CASE WHEN @r < 80 THEN 'completada' ELSE 'cancelada' END
            ELSE                CASE WHEN @r < 60 THEN 'confirmada' WHEN @r < 92 THEN 'pendiente' ELSE 'cancelada' END END;

        SET @total = ROUND(@precio - (@precio * ISNULL(@desc, 0) / 100), 2);

        INSERT INTO dbo.Citas (ClienteId, TrabajadorId, ServicioId, OfertaId, Fecha, Hora, Estado,
                               CostoBase, DescuentoAplicado, CostoExtra, MotivoExtra, CostoTotal, AgendadoPor)
        VALUES (@cli, @t, @sid, @of, @d, @hora, @estado, @precio, ISNULL(@desc, 0), 0, NULL, @total, 'demo');
        SET @k += 1; SET @tot += 1;
    END
    FETCH NEXT FROM doc INTO @t;
END
CLOSE doc; DEALLOCATE doc;

PRINT CONCAT('Citas creadas: ', @tot);
SELECT u.Nombre + ' ' + u.Apellido AS Doctor, COUNT(*) AS CitasDemo
FROM dbo.Citas c
JOIN dbo.Trabajadores t ON t.Id = c.TrabajadorId
JOIN dbo.Usuarios u ON u.Id = t.UsuarioId
WHERE c.AgendadoPor = 'demo'
GROUP BY u.Nombre, u.Apellido ORDER BY Doctor;
GO
