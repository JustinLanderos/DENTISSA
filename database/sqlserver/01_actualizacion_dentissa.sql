/* =====================================================================
   DENTISSA - Script de actualización (idempotente: se puede correr varias veces)
   Ejecutar sobre la base DENTISSA restaurada desde el .bak.

   Qué hace:
   1. Permite el rol 'doctor' en Usuarios.Rol (quita el CHECK viejo si existía).
   2. Agrega Trabajadores.CedulaProfesional (registro propio del doctor).
   3. Crea la tabla Secretarias (registro propio de la secretaria).
   4. Crea la tabla Odontograma (estado por diente y por cara, por paciente).
   5. Corrige datos: crea la fila en Clientes de usuarios 'cliente' que no la
      tenían (el registro público antes no la creaba) y marca como 'doctor' a
      los usuarios que ya están en Trabajadores.
   ===================================================================== */
USE DENTISSA;
GO

/* 1. Rol 'doctor' ---------------------------------------------------- */
DECLARE @sql NVARCHAR(MAX) = N'';
SELECT @sql += N'ALTER TABLE dbo.Usuarios DROP CONSTRAINT ' + QUOTENAME(name) + N';'
FROM sys.check_constraints
WHERE parent_object_id = OBJECT_ID(N'dbo.Usuarios') AND definition LIKE N'%Rol%';
IF LEN(@sql) > 0 EXEC sp_executesql @sql;
GO

UPDATE dbo.Usuarios SET Rol = 'doctor'
WHERE Id IN (SELECT UsuarioId FROM dbo.Trabajadores) AND Rol <> 'admin';
GO

IF NOT EXISTS (SELECT 1 FROM sys.check_constraints WHERE name = 'CK_Usuarios_Rol')
    ALTER TABLE dbo.Usuarios WITH NOCHECK
    ADD CONSTRAINT CK_Usuarios_Rol CHECK (Rol IN ('admin','doctor','secretaria','cliente'));
GO

/* 2. Doctor: cédula profesional ------------------------------------- */
IF COL_LENGTH('dbo.Trabajadores', 'CedulaProfesional') IS NULL
    ALTER TABLE dbo.Trabajadores ADD CedulaProfesional NVARCHAR(20) NULL;
GO

/* 3. Secretaria: registro propio ------------------------------------ */
IF OBJECT_ID('dbo.Secretarias', 'U') IS NULL
BEGIN
    CREATE TABLE dbo.Secretarias (
        Id             INT IDENTITY(1,1) NOT NULL PRIMARY KEY,
        UsuarioId      INT NOT NULL,
        Turno          NVARCHAR(20) NULL,      -- matutino | vespertino | mixto
        FechaIngreso   DATETIME NULL,
        Extension      NVARCHAR(10) NULL,
        NumeroEmpleado NVARCHAR(20) NULL,
        CONSTRAINT FK_Secretarias_Usuarios FOREIGN KEY (UsuarioId) REFERENCES dbo.Usuarios(Id),
        CONSTRAINT UQ_Secretarias_Usuario UNIQUE (UsuarioId)
    );
END
GO

/* 4. Odontograma ------------------------------------------------------
   Diente: numeración FDI (11-48 permanentes, 51-85 temporales)
   Cara:   V vestibular, L lingual/palatina, M mesial, D distal,
           O oclusal/incisal, T diente completo
   Estado: caries, obturado, endodoncia, corona, implante, fractura,
           sellador, extraccion, ausente  (un diente 'sano' no se guarda) */
IF OBJECT_ID('dbo.Odontograma', 'U') IS NULL
BEGIN
    CREATE TABLE dbo.Odontograma (
        Id                 INT IDENTITY(1,1) NOT NULL PRIMARY KEY,
        ClienteId          INT NOT NULL,
        Diente             INT NOT NULL,
        Cara               NVARCHAR(1) NOT NULL,
        Estado             NVARCHAR(20) NOT NULL,
        Notas              NVARCHAR(300) NULL,
        TrabajadorId       INT NULL,
        FechaActualizacion DATETIME NOT NULL CONSTRAINT DF_Odontograma_Fecha DEFAULT (GETDATE()),
        CONSTRAINT FK_Odontograma_Clientes     FOREIGN KEY (ClienteId)    REFERENCES dbo.Clientes(Id),
        CONSTRAINT FK_Odontograma_Trabajadores FOREIGN KEY (TrabajadorId) REFERENCES dbo.Trabajadores(Id),
        CONSTRAINT UQ_Odontograma_Diente UNIQUE (ClienteId, Diente, Cara),
        CONSTRAINT CK_Odontograma_Cara CHECK (Cara IN ('V','L','M','D','O','T'))
    );
END
GO

/* 5. Corrección de datos -------------------------------------------- */
INSERT INTO dbo.Clientes (UsuarioId)
SELECT u.Id FROM dbo.Usuarios u
WHERE u.Rol = 'cliente'
  AND NOT EXISTS (SELECT 1 FROM dbo.Clientes c WHERE c.UsuarioId = u.Id);
GO

PRINT 'DENTISSA actualizada correctamente.';
GO
