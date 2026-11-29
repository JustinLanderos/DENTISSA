/* =====================================================================
   DENTISSA - Citas de ejemplo para llenar la agenda
   Ejecutar sobre la base DENTISSA (después de 01_actualizacion_dentissa.sql).

   - Crea citas de lunes a sábado, de 8:00 a 19:30, desde @DiasAtras días
     antes de hoy hasta @DiasAdelante días después.
   - Cada doctor atiende solo los servicios que tiene asignados
     (TrabajadorServicios; si no tiene ninguno, cualquiera disponible).
   - Un doctor nunca queda con dos citas encimadas.
   - Usa pacientes que ya existen en Clientes (necesitas al menos uno).
   - Aplica la oferta vigente de cada servicio si existe.
   - Todas llevan AgendadoPor = 'demo': al volver a ejecutarlo se borran las
     anteriores de ejemplo y se generan de nuevo. No toca tus citas reales.
   - Para borrar solo las de ejemplo:  DELETE FROM dbo.Citas WHERE AgendadoPor = 'demo';
   ===================================================================== */
USE DENTISSA;
GO
SET NOCOUNT ON;

DECLARE @DiasAtras    INT = 14;   -- cuántos días hacia atrás
DECLARE @DiasAdelante INT = 21;   -- cuántos días hacia adelante
DECLARE @Densidad     INT = 70;   -- % de huecos que se llenan (0-100)

IF NOT EXISTS (SELECT 1 FROM dbo.Clientes) OR NOT EXISTS (SELECT 1 FROM dbo.Trabajadores) OR NOT EXISTS (SELECT 1 FROM dbo.Servicios)
BEGIN
    RAISERROR('Se necesita al menos un paciente, un doctor y un servicio.', 16, 1);
    RETURN;
END

-- Limpia las citas de ejemplo anteriores (solo las que no tienen consulta registrada)
DELETE n FROM dbo.Notificaciones n
WHERE n.CitaId IN (SELECT c.Id FROM dbo.Citas c WHERE c.AgendadoPor = 'demo'
                   AND NOT EXISTS (SELECT 1 FROM dbo.ConsultaRegistros r WHERE r.CitaId = c.Id));
DELETE c FROM dbo.Citas c
WHERE c.AgendadoPor = 'demo'
  AND NOT EXISTS (SELECT 1 FROM dbo.ConsultaRegistros r WHERE r.CitaId = c.Id);

DECLARE @hoy DATE = CAST(GETDATE() AS DATE);
DECLARE @d   DATE = DATEADD(DAY, -@DiasAtras, @hoy);
DECLARE @fin DATE = DATEADD(DAY,  @DiasAdelante, @hoy);
DECLARE @t INT, @m INT, @sid INT, @precio DECIMAL(10,2), @dur INT, @cli INT, @of INT, @desc DECIMAL(5,2);
DECLARE @hora TIME(0), @estado NVARCHAR(20), @r INT, @total DECIMAL(10,2), @n INT = 0;

WHILE @d <= @fin
BEGIN
    -- 1900-01-01 fue lunes: 0 = lunes ... 5 = sábado, 6 = domingo
    IF DATEDIFF(DAY, '19000101', @d) % 7 < 6
    BEGIN
        DECLARE doc CURSOR LOCAL FAST_FORWARD FOR SELECT Id FROM dbo.Trabajadores;
        OPEN doc; FETCH NEXT FROM doc INTO @t;
        WHILE @@FETCH_STATUS = 0
        BEGIN
            SET @m = 8 * 60;                                  -- 8:00
            WHILE @m < 19 * 60 + 30                           -- hasta las 19:30
            BEGIN
                IF ABS(CHECKSUM(NEWID())) % 100 < @Densidad
                BEGIN
                    SELECT TOP 1 @sid = s.Id, @precio = s.Precio, @dur = ISNULL(s.Duracion, 30)
                    FROM dbo.Servicios s
                    WHERE ISNULL(s.Disponible, 1) = 1
                      AND ( NOT EXISTS (SELECT 1 FROM dbo.TrabajadorServicios x WHERE x.TrabajadorId = @t)
                         OR EXISTS     (SELECT 1 FROM dbo.TrabajadorServicios x WHERE x.TrabajadorId = @t AND x.ServicioId = s.Id) )
                    ORDER BY NEWID();

                    SET @dur = ((@dur + 29) / 30) * 30;       -- bloques de 30 min
                    IF @sid IS NOT NULL AND @m + @dur <= 19 * 60 + 30
                    BEGIN
                        SET @hora = DATEADD(MINUTE, @m, CAST('00:00:00' AS TIME(0)));

                        SET @cli = NULL;
                        SELECT TOP 1 @cli = cl.Id FROM dbo.Clientes cl
                        WHERE NOT EXISTS (SELECT 1 FROM dbo.Citas x WHERE x.ClienteId = cl.Id AND x.Fecha = @d AND x.Hora = @hora)
                        ORDER BY NEWID();

                        SET @of = NULL; SET @desc = 0;
                        SELECT TOP 1 @of = o.Id, @desc = o.Descuento FROM dbo.Ofertas o
                        WHERE o.ServicioId = @sid AND ISNULL(o.Activa, 0) = 1
                          AND @d BETWEEN CAST(o.FechaInicio AS DATE) AND CAST(o.FechaFin AS DATE);

                        SET @r = ABS(CHECKSUM(NEWID())) % 100;
                        SET @estado = CASE
                            WHEN @d < @hoy THEN CASE WHEN @r < 82 THEN 'completada' WHEN @r < 92 THEN 'cancelada' ELSE 'confirmada' END
                            WHEN @d = @hoy THEN CASE WHEN @r < 60 THEN 'confirmada' WHEN @r < 90 THEN 'pendiente' ELSE 'completada' END
                            ELSE                CASE WHEN @r < 60 THEN 'confirmada' WHEN @r < 94 THEN 'pendiente' ELSE 'cancelada' END END;

                        SET @total = ROUND(@precio - (@precio * ISNULL(@desc, 0) / 100), 2);

                        IF @cli IS NOT NULL
                        BEGIN
                            INSERT INTO dbo.Citas (ClienteId, TrabajadorId, ServicioId, OfertaId, Fecha, Hora, Estado,
                                                   CostoBase, DescuentoAplicado, CostoExtra, MotivoExtra, CostoTotal, AgendadoPor)
                            VALUES (@cli, @t, @sid, @of, @d, @hora, @estado, @precio, ISNULL(@desc, 0), 0, NULL, @total, 'demo');
                            SET @n += 1;
                        END
                        SET @m += @dur;
                        SET @sid = NULL;
                        CONTINUE;
                    END
                END
                SET @m += 30;                                  -- hueco libre
            END
            FETCH NEXT FROM doc INTO @t;
        END
        CLOSE doc; DEALLOCATE doc;
    END
    SET @d = DATEADD(DAY, 1, @d);
END

PRINT CONCAT('Citas de ejemplo creadas: ', @n);
SELECT Estado, COUNT(*) AS Citas FROM dbo.Citas WHERE AgendadoPor = 'demo' GROUP BY Estado;
GO
