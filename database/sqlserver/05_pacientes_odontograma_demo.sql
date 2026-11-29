/* =====================================================================
   DENTISSA - 8 pacientes de ejemplo, cada uno con historial clínico distinto
   Ejecutar sobre la base DENTISSA (después de 01_actualizacion_dentissa.sql).

   Cada paciente trae:
     - cuenta de acceso al portal (correo @demo.dentissa.mx, contraseña: Paciente123)
     - ficha médica (ExamenMedico) con un perfil distinto
     - examen(es) clínico(s) (ExamenClinico)
     - odontograma propio (tabla Odontograma, numeración FDI)
     - tratamientos completados con su nota de consulta (historial clínico)
     - alguna cita próxima (pendiente o confirmada)

   Se puede ejecutar varias veces: no duplica usuarios y deja el expediente
   de estos 8 pacientes como aquí. Para quitarlos, ver el bloque final.
   Ejecutar COMPLETO (un solo F5), porque usa tablas temporales.
   ===================================================================== */
USE DENTISSA;
SET NOCOUNT ON;

IF NOT EXISTS (SELECT 1 FROM dbo.Servicios) OR NOT EXISTS (SELECT 1 FROM dbo.Trabajadores)
BEGIN RAISERROR('Se necesita al menos un servicio y un doctor.', 16, 1); RETURN; END

DECLARE @hash NVARCHAR(100) = '$2a$11$5kAtDkFdqds8gvw3oiXr.uPwYm/tPCgHCJWPRa9IBExUJ/cWGNnTC'; -- BCrypt de "Paciente123"
DECLARE @hoy  DATE = CAST(GETDATE() AS DATE);
DECLARE @nSrv INT  = (SELECT COUNT(*) FROM dbo.Servicios);
DECLARE @nDoc INT  = (SELECT COUNT(*) FROM dbo.Trabajadores);

/* 1. Pacientes y cuentas ------------------------------------------------ */
CREATE TABLE #P (n INT PRIMARY KEY, Nombre NVARCHAR(100), Apellido NVARCHAR(100), Email NVARCHAR(150), Tel NVARCHAR(20), Sexo NVARCHAR(10), Nac DATE);
INSERT #P VALUES

  (1, N'Valeria', N'Montes', 'valeria.montes@demo.dentissa.mx', '7421000001', 'Femenino', DATEADD(YEAR, -28, @hoy)) /* sana, prevención */,
  (2, N'Ricardo', N'Herrera', 'ricardo.herrera@demo.dentissa.mx', '7421000002', 'Masculino', DATEADD(YEAR, -54, @hoy)) /* hipertenso, diabético, fumador */,
  (3, N'Lucía', N'Fernández', 'lucia.fernandez@demo.dentissa.mx', '7421000003', 'Femenino', DATEADD(YEAR, -35, @hoy)) /* alergias, bruxismo, endodoncia */,
  (4, N'Mateo', N'Salazar', 'mateo.salazar@demo.dentissa.mx', '7421000004', 'Masculino', DATEADD(YEAR, -9, @hoy)) /* niño, dentición mixta */,
  (5, N'Elena', N'Ríos', 'elena.rios@demo.dentissa.mx', '7421000005', 'Femenino', DATEADD(YEAR, -67, @hoy)) /* adulta mayor, implantes, anticoagulada */,
  (6, N'Diego', N'Paz', 'diego.paz@demo.dentissa.mx', '7421000006', 'Masculino', DATEADD(YEAR, -22, @hoy)) /* trauma deportivo, muelas del juicio */,
  (7, N'Sofía', N'Aguilar', 'sofia.aguilar@demo.dentissa.mx', '7421000007', 'Femenino', DATEADD(YEAR, -41, @hoy)) /* gastritis, tiroides, caries múltiples */,
  (8, N'Jorge', N'Villanueva', 'jorge.villanueva@demo.dentissa.mx', '7421000008', 'Masculino', DATEADD(YEAR, -48, @hoy)) /* úlcera, cirugía previa, restauraciones */;

INSERT dbo.Usuarios (Nombre, Apellido, Email, Telefono, Password, Rol, FechaRegistro)
SELECT p.Nombre, p.Apellido, p.Email, p.Tel, @hash, 'cliente', GETDATE()
FROM #P p WHERE NOT EXISTS (SELECT 1 FROM dbo.Usuarios u WHERE u.Email = p.Email);

INSERT dbo.Clientes (UsuarioId, Sexo, FechaNacimiento)
SELECT u.Id, p.Sexo, p.Nac FROM #P p JOIN dbo.Usuarios u ON u.Email = p.Email
WHERE NOT EXISTS (SELECT 1 FROM dbo.Clientes c WHERE c.UsuarioId = u.Id);

CREATE TABLE #C (n INT PRIMARY KEY, ClienteId INT NOT NULL);
INSERT #C SELECT p.n, c.Id FROM #P p JOIN dbo.Usuarios u ON u.Email = p.Email JOIN dbo.Clientes c ON c.UsuarioId = u.Id;

/* 2. Limpia el expediente anterior de estos 8 pacientes ------------------ */
DELETE f FROM dbo.ConsultaFotos f
  JOIN dbo.ConsultaRegistros r ON r.Id = f.ConsultaRegistroId JOIN dbo.Citas ci ON ci.Id = r.CitaId
  WHERE ci.ClienteId IN (SELECT ClienteId FROM #C) AND ci.AgendadoPor = 'demo-hist';
DELETE r FROM dbo.ConsultaRegistros r JOIN dbo.Citas ci ON ci.Id = r.CitaId
  WHERE ci.ClienteId IN (SELECT ClienteId FROM #C) AND ci.AgendadoPor = 'demo-hist';
DELETE FROM dbo.Notificaciones WHERE CitaId IN (SELECT Id FROM dbo.Citas WHERE ClienteId IN (SELECT ClienteId FROM #C) AND AgendadoPor = 'demo-hist');
DELETE FROM dbo.Citas         WHERE ClienteId IN (SELECT ClienteId FROM #C) AND AgendadoPor = 'demo-hist';
DELETE FROM dbo.Odontograma   WHERE ClienteId IN (SELECT ClienteId FROM #C);
DELETE FROM dbo.ExamenClinico WHERE ClienteId IN (SELECT ClienteId FROM #C);
DELETE FROM dbo.ExamenMedico  WHERE ClienteId IN (SELECT ClienteId FROM #C);

/* 3. Ficha médica -------------------------------------------------------- */
INSERT dbo.ExamenMedico (ClienteId, MotivoConsulta, AntecedenteFamiliar, ComentarioAdicional, PresionAlta, PresionAltaDetalle, PresionBaja, PresionBajaDetalle, Vih, Vihdetalle, Diabetes, DiabetesDetalle, Hepatitis, HepatitisDetalle, Asma, AsmaDetalle, Gastritis, GastritisDetalle, Ulceras, UlcerasDetalle, Fuma, FumaDetalle, EnfermedadesSanguineas, EnfermedadesSanguineasDetalle, ProblemasCardiacos, ProblemasCardiacosDetalle, OtraEnfermedad, OtraEnfermedadDetalle, Alergias, AlergiasDetalle, OperacionGrande, OperacionGrandeDetalle, MedicacionPermanente, MedicacionDetalle, VecesCepilladoDia, SangraEncias, HemorragiasExtraccion, RechinamientoDientes, OtrasMolestias, FechaCreacion, FechaActualizacion)
VALUES ((SELECT ClienteId FROM #C WHERE n = 1), N'Limpieza y revisión de rutina', N'Sin antecedentes relevantes', N'Paciente sin enfermedades ni medicación.', 0, NULL, 0, NULL, 0, NULL, 0, NULL, 0, NULL, 0, NULL, 0, NULL, 0, NULL, 0, NULL, 0, NULL, 0, NULL, 0, NULL, 0, NULL, 0, NULL, 0, NULL, 3, 0, 0, 0, NULL, GETDATE(), GETDATE());
INSERT dbo.ExamenMedico (ClienteId, MotivoConsulta, AntecedenteFamiliar, ComentarioAdicional, PresionAlta, PresionAltaDetalle, PresionBaja, PresionBajaDetalle, Vih, Vihdetalle, Diabetes, DiabetesDetalle, Hepatitis, HepatitisDetalle, Asma, AsmaDetalle, Gastritis, GastritisDetalle, Ulceras, UlcerasDetalle, Fuma, FumaDetalle, EnfermedadesSanguineas, EnfermedadesSanguineasDetalle, ProblemasCardiacos, ProblemasCardiacosDetalle, OtraEnfermedad, OtraEnfermedadDetalle, Alergias, AlergiasDetalle, OperacionGrande, OperacionGrandeDetalle, MedicacionPermanente, MedicacionDetalle, VecesCepilladoDia, SangraEncias, HemorragiasExtraccion, RechinamientoDientes, OtrasMolestias, FechaCreacion, FechaActualizacion)
VALUES ((SELECT ClienteId FROM #C WHERE n = 2), N'Dolor en muelas y encías inflamadas', N'Padre con diabetes y presión alta', N'Control irregular de azúcar; fuma desde hace más de 25 años.', 1, N'En tratamiento desde hace 8 años', 0, NULL, 0, NULL, 1, N'Tipo 2, glucosa en ayunas cercana a 150 mg/dl', 0, NULL, 0, NULL, 0, NULL, 0, NULL, 1, N'Una cajetilla al día', 0, NULL, 0, NULL, 0, NULL, 0, NULL, 0, NULL, 1, N'Metformina y losartán', 1, 1, 0, 0, N'Mal aliento y movilidad en dientes inferiores', GETDATE(), GETDATE());
INSERT dbo.ExamenMedico (ClienteId, MotivoConsulta, AntecedenteFamiliar, ComentarioAdicional, PresionAlta, PresionAltaDetalle, PresionBaja, PresionBajaDetalle, Vih, Vihdetalle, Diabetes, DiabetesDetalle, Hepatitis, HepatitisDetalle, Asma, AsmaDetalle, Gastritis, GastritisDetalle, Ulceras, UlcerasDetalle, Fuma, FumaDetalle, EnfermedadesSanguineas, EnfermedadesSanguineasDetalle, ProblemasCardiacos, ProblemasCardiacosDetalle, OtraEnfermedad, OtraEnfermedadDetalle, Alergias, AlergiasDetalle, OperacionGrande, OperacionGrandeDetalle, MedicacionPermanente, MedicacionDetalle, VecesCepilladoDia, SangraEncias, HemorragiasExtraccion, RechinamientoDientes, OtrasMolestias, FechaCreacion, FechaActualizacion)
VALUES ((SELECT ClienteId FROM #C WHERE n = 3), N'Dolor intenso al masticar en molar inferior derecho', N'Madre con osteoporosis', N'Aprieta la mandíbula al dormir; usa guarda oclusal de forma irregular.', 0, NULL, 0, NULL, 0, NULL, 0, NULL, 0, NULL, 0, NULL, 0, NULL, 0, NULL, 0, NULL, 0, NULL, 0, NULL, 0, NULL, 1, N'Alergia a la penicilina y al látex', 0, NULL, 0, NULL, 2, 0, 0, 1, N'Dolor de mandíbula por las mañanas', GETDATE(), GETDATE());
INSERT dbo.ExamenMedico (ClienteId, MotivoConsulta, AntecedenteFamiliar, ComentarioAdicional, PresionAlta, PresionAltaDetalle, PresionBaja, PresionBajaDetalle, Vih, Vihdetalle, Diabetes, DiabetesDetalle, Hepatitis, HepatitisDetalle, Asma, AsmaDetalle, Gastritis, GastritisDetalle, Ulceras, UlcerasDetalle, Fuma, FumaDetalle, EnfermedadesSanguineas, EnfermedadesSanguineasDetalle, ProblemasCardiacos, ProblemasCardiacosDetalle, OtraEnfermedad, OtraEnfermedadDetalle, Alergias, AlergiasDetalle, OperacionGrande, OperacionGrandeDetalle, MedicacionPermanente, MedicacionDetalle, VecesCepilladoDia, SangraEncias, HemorragiasExtraccion, RechinamientoDientes, OtrasMolestias, FechaCreacion, FechaActualizacion)
VALUES ((SELECT ClienteId FROM #C WHERE n = 4), N'Revisión por manchas oscuras en molares', N'Sin antecedentes', N'Acude con su mamá. Come dulces entre comidas.', 0, NULL, 0, NULL, 0, NULL, 0, NULL, 0, NULL, 0, NULL, 0, NULL, 0, NULL, 0, NULL, 0, NULL, 0, NULL, 0, NULL, 0, NULL, 0, NULL, 0, NULL, 1, 0, 0, 0, N'Se chupa el dedo ocasionalmente', GETDATE(), GETDATE());
INSERT dbo.ExamenMedico (ClienteId, MotivoConsulta, AntecedenteFamiliar, ComentarioAdicional, PresionAlta, PresionAltaDetalle, PresionBaja, PresionBajaDetalle, Vih, Vihdetalle, Diabetes, DiabetesDetalle, Hepatitis, HepatitisDetalle, Asma, AsmaDetalle, Gastritis, GastritisDetalle, Ulceras, UlcerasDetalle, Fuma, FumaDetalle, EnfermedadesSanguineas, EnfermedadesSanguineasDetalle, ProblemasCardiacos, ProblemasCardiacosDetalle, OtraEnfermedad, OtraEnfermedadDetalle, Alergias, AlergiasDetalle, OperacionGrande, OperacionGrandeDetalle, MedicacionPermanente, MedicacionDetalle, VecesCepilladoDia, SangraEncias, HemorragiasExtraccion, RechinamientoDientes, OtrasMolestias, FechaCreacion, FechaActualizacion)
VALUES ((SELECT ClienteId FROM #C WHERE n = 5), N'Adaptación de prótesis y revisión de implantes', N'Madre con enfermedad cardiaca', N'Anticoagulada: avisar al cardiólogo antes de cualquier extracción.', 1, N'Controlada con medicación', 0, NULL, 0, NULL, 0, NULL, 0, NULL, 0, NULL, 0, NULL, 0, NULL, 0, NULL, 0, NULL, 1, N'Fibrilación auricular', 0, NULL, 1, N'Sulfas', 1, N'Colocación de marcapasos hace 5 años', 1, N'Warfarina y enalapril', 2, 1, 1, 0, N'Sequedad de boca', GETDATE(), GETDATE());
INSERT dbo.ExamenMedico (ClienteId, MotivoConsulta, AntecedenteFamiliar, ComentarioAdicional, PresionAlta, PresionAltaDetalle, PresionBaja, PresionBajaDetalle, Vih, Vihdetalle, Diabetes, DiabetesDetalle, Hepatitis, HepatitisDetalle, Asma, AsmaDetalle, Gastritis, GastritisDetalle, Ulceras, UlcerasDetalle, Fuma, FumaDetalle, EnfermedadesSanguineas, EnfermedadesSanguineasDetalle, ProblemasCardiacos, ProblemasCardiacosDetalle, OtraEnfermedad, OtraEnfermedadDetalle, Alergias, AlergiasDetalle, OperacionGrande, OperacionGrandeDetalle, MedicacionPermanente, MedicacionDetalle, VecesCepilladoDia, SangraEncias, HemorragiasExtraccion, RechinamientoDientes, OtrasMolestias, FechaCreacion, FechaActualizacion)
VALUES ((SELECT ClienteId FROM #C WHERE n = 6), N'Dolor en muelas del juicio y diente frontal fracturado', N'Sin antecedentes', N'Juega fútbol americano; se fracturó el incisivo en un golpe.', 0, NULL, 0, NULL, 0, NULL, 0, NULL, 0, NULL, 1, N'Leve, usa inhalador de rescate', 0, NULL, 0, NULL, 0, NULL, 0, NULL, 0, NULL, 0, NULL, 0, NULL, 0, NULL, 0, NULL, 2, 0, 0, 0, N'Sensibilidad al frío en el diente fracturado', GETDATE(), GETDATE());
INSERT dbo.ExamenMedico (ClienteId, MotivoConsulta, AntecedenteFamiliar, ComentarioAdicional, PresionAlta, PresionAltaDetalle, PresionBaja, PresionBajaDetalle, Vih, Vihdetalle, Diabetes, DiabetesDetalle, Hepatitis, HepatitisDetalle, Asma, AsmaDetalle, Gastritis, GastritisDetalle, Ulceras, UlcerasDetalle, Fuma, FumaDetalle, EnfermedadesSanguineas, EnfermedadesSanguineasDetalle, ProblemasCardiacos, ProblemasCardiacosDetalle, OtraEnfermedad, OtraEnfermedadDetalle, Alergias, AlergiasDetalle, OperacionGrande, OperacionGrandeDetalle, MedicacionPermanente, MedicacionDetalle, VecesCepilladoDia, SangraEncias, HemorragiasExtraccion, RechinamientoDientes, OtrasMolestias, FechaCreacion, FechaActualizacion)
VALUES ((SELECT ClienteId FROM #C WHERE n = 7), N'Muelas con caries y sensibilidad', N'Madre con diabetes', N'Reflujo frecuente; toma refresco diario.', 0, NULL, 0, NULL, 0, NULL, 0, NULL, 0, NULL, 0, NULL, 1, N'Gastritis crónica con reflujo', 0, NULL, 0, NULL, 0, NULL, 0, NULL, 1, N'Hipotiroidismo', 0, NULL, 0, NULL, 1, N'Levotiroxina 75 mcg', 2, 1, 0, 0, N'Erosión del esmalte por reflujo', GETDATE(), GETDATE());
INSERT dbo.ExamenMedico (ClienteId, MotivoConsulta, AntecedenteFamiliar, ComentarioAdicional, PresionAlta, PresionAltaDetalle, PresionBaja, PresionBajaDetalle, Vih, Vihdetalle, Diabetes, DiabetesDetalle, Hepatitis, HepatitisDetalle, Asma, AsmaDetalle, Gastritis, GastritisDetalle, Ulceras, UlcerasDetalle, Fuma, FumaDetalle, EnfermedadesSanguineas, EnfermedadesSanguineasDetalle, ProblemasCardiacos, ProblemasCardiacosDetalle, OtraEnfermedad, OtraEnfermedadDetalle, Alergias, AlergiasDetalle, OperacionGrande, OperacionGrandeDetalle, MedicacionPermanente, MedicacionDetalle, VecesCepilladoDia, SangraEncias, HemorragiasExtraccion, RechinamientoDientes, OtrasMolestias, FechaCreacion, FechaActualizacion)
VALUES ((SELECT ClienteId FROM #C WHERE n = 8), N'Revisión general y cambio de resinas antiguas', N'Padre con cáncer de colon', N'Varias restauraciones antiguas; viaja con frecuencia.', 0, NULL, 0, NULL, 0, NULL, 0, NULL, 0, NULL, 0, NULL, 0, NULL, 1, N'Úlcera gástrica tratada hace 3 años', 0, NULL, 0, NULL, 0, NULL, 0, NULL, 0, NULL, 1, N'Apendicectomía y hernia inguinal', 0, NULL, 2, 0, 0, 0, NULL, GETDATE(), GETDATE());

/* 4. Examen clínico ------------------------------------------------------ */
INSERT dbo.ExamenClinico (ClienteId, Pa, FrecuenciaCardiaca, Temperatura, FrecuenciaRespiratoria, ExamenExtraoral, ExamenIntraoral, ResultadoExamenesAuxiliares, Observaciones, FechaCreacion, FechaActualizacion)
VALUES ((SELECT ClienteId FROM #C WHERE n = 1), '110/70', 68, 36.5, 16, N'Sin alteraciones. ATM sin ruidos.', N'Encías rosadas sin placa visible; selladores íntegros.', N'No requeridos.', N'Control cada 6 meses.', DATEADD(DAY, -90, GETDATE()), DATEADD(DAY, -90, GETDATE()));
INSERT dbo.ExamenClinico (ClienteId, Pa, FrecuenciaCardiaca, Temperatura, FrecuenciaRespiratoria, ExamenExtraoral, ExamenIntraoral, ResultadoExamenesAuxiliares, Observaciones, FechaCreacion, FechaActualizacion)
VALUES ((SELECT ClienteId FROM #C WHERE n = 2), '145/90', 80, 36.7, 18, N'Ganglios submandibulares no palpables.', N'Gingivitis generalizada; cálculo supragingival abundante.', N'Radiografía panorámica solicitada.', N'Reforzar higiene; control de glucosa.', DATEADD(DAY, -240, GETDATE()), DATEADD(DAY, -240, GETDATE()));
INSERT dbo.ExamenClinico (ClienteId, Pa, FrecuenciaCardiaca, Temperatura, FrecuenciaRespiratoria, ExamenExtraoral, ExamenIntraoral, ResultadoExamenesAuxiliares, Observaciones, FechaCreacion, FechaActualizacion)
VALUES ((SELECT ClienteId FROM #C WHERE n = 2), '150/95', 82, 36.8, 18, N'Asimetría leve en el tercio inferior; sin dolor a la palpación.', N'Gingivitis generalizada; movilidad grado I en 31 y 41; ausencias en 36, 38 y 46.', N'Panorámica: pérdida ósea horizontal moderada.', N'Referir a control de glucosa antes de cualquier cirugía.', DATEADD(DAY, -60, GETDATE()), DATEADD(DAY, -60, GETDATE()));
INSERT dbo.ExamenClinico (ClienteId, Pa, FrecuenciaCardiaca, Temperatura, FrecuenciaRespiratoria, ExamenExtraoral, ExamenIntraoral, ResultadoExamenesAuxiliares, Observaciones, FechaCreacion, FechaActualizacion)
VALUES ((SELECT ClienteId FROM #C WHERE n = 3), '115/75', 72, 36.6, 16, N'Desgaste muscular con dolor a la palpación del masetero.', N'Desgaste incisal por bruxismo; lesión periapical en 46; caries oclusales en 18 y 28.', N'Periapical 46: radiolucidez apical.', N'Tratamiento de conductos en 46 y guarda oclusal. Evitar penicilina y látex.', DATEADD(DAY, -45, GETDATE()), DATEADD(DAY, -45, GETDATE()));
INSERT dbo.ExamenClinico (ClienteId, Pa, FrecuenciaCardiaca, Temperatura, FrecuenciaRespiratoria, ExamenExtraoral, ExamenIntraoral, ResultadoExamenesAuxiliares, Observaciones, FechaCreacion, FechaActualizacion)
VALUES ((SELECT ClienteId FROM #C WHERE n = 4), '95/60', 90, 36.7, 22, N'Sin alteraciones.', N'Dentición mixta; caries activas en 54, 64, 75 y 84; molares permanentes sin caries.', N'Aleta de mordida solicitada.', N'Aplicar selladores y educar en higiene con apoyo de los padres.', DATEADD(DAY, -30, GETDATE()), DATEADD(DAY, -30, GETDATE()));
INSERT dbo.ExamenClinico (ClienteId, Pa, FrecuenciaCardiaca, Temperatura, FrecuenciaRespiratoria, ExamenExtraoral, ExamenIntraoral, ResultadoExamenesAuxiliares, Observaciones, FechaCreacion, FechaActualizacion)
VALUES ((SELECT ClienteId FROM #C WHERE n = 5), '140/85', 72, 36.4, 16, N'Sin alteraciones.', N'Edentulismo parcial; prótesis inferior con desajuste.', N'Panorámica.', N'Ajuste de prótesis.', DATEADD(DAY, -300, GETDATE()), DATEADD(DAY, -300, GETDATE()));
INSERT dbo.ExamenClinico (ClienteId, Pa, FrecuenciaCardiaca, Temperatura, FrecuenciaRespiratoria, ExamenExtraoral, ExamenIntraoral, ResultadoExamenesAuxiliares, Observaciones, FechaCreacion, FechaActualizacion)
VALUES ((SELECT ClienteId FROM #C WHERE n = 5), '135/85', 70, 36.4, 16, N'Sin alteraciones.', N'Implantes 36 y 46 estables; coronas en 14, 15 y 24; recesión gingival generalizada.', N'Panorámica: integración ósea adecuada.', N'Antes de extraer 47, coordinar con cardiología por la warfarina.', DATEADD(DAY, -40, GETDATE()), DATEADD(DAY, -40, GETDATE()));
INSERT dbo.ExamenClinico (ClienteId, Pa, FrecuenciaCardiaca, Temperatura, FrecuenciaRespiratoria, ExamenExtraoral, ExamenIntraoral, ResultadoExamenesAuxiliares, Observaciones, FechaCreacion, FechaActualizacion)
VALUES ((SELECT ClienteId FROM #C WHERE n = 6), '120/78', 65, 36.6, 15, N'Sin alteraciones.', N'Fractura de borde incisal en 21; muelas 38 y 48 semirretenidas con pericoronitis.', N'Panorámica: 38 y 48 en posición mesioangular.', N'Restaurar 21 y programar extracción de terceros molares.', DATEADD(DAY, -20, GETDATE()), DATEADD(DAY, -20, GETDATE()));
INSERT dbo.ExamenClinico (ClienteId, Pa, FrecuenciaCardiaca, Temperatura, FrecuenciaRespiratoria, ExamenExtraoral, ExamenIntraoral, ResultadoExamenesAuxiliares, Observaciones, FechaCreacion, FechaActualizacion)
VALUES ((SELECT ClienteId FROM #C WHERE n = 7), '118/76', 74, 36.5, 16, N'Sin alteraciones.', N'Caries en 14, 24, 25, 35 y 37; erosión del esmalte en caras palatinas superiores.', N'Aletas de mordida.', N'Restauraciones y control del reflujo con su médico; evitar refrescos.', DATEADD(DAY, -50, GETDATE()), DATEADD(DAY, -50, GETDATE()));
INSERT dbo.ExamenClinico (ClienteId, Pa, FrecuenciaCardiaca, Temperatura, FrecuenciaRespiratoria, ExamenExtraoral, ExamenIntraoral, ResultadoExamenesAuxiliares, Observaciones, FechaCreacion, FechaActualizacion)
VALUES ((SELECT ClienteId FROM #C WHERE n = 8), '125/80', 70, 36.6, 16, N'Sin alteraciones.', N'Amalgamas antiguas con filtración en 17, 27 y 47; caries oclusal en 18.', N'Aletas de mordida.', N'Cambiar amalgamas por resinas por etapas.', DATEADD(DAY, -70, GETDATE()), DATEADD(DAY, -70, GETDATE()));

/* 5. Odontograma (diente FDI, cara V/L/M/D/O/T, estado) --------------------- */
DECLARE @doc1 INT = (SELECT TOP 1 Id FROM dbo.Trabajadores ORDER BY Id);
CREATE TABLE #O (n INT, Diente INT, Cara NVARCHAR(1), Estado NVARCHAR(20), Notas NVARCHAR(300));
INSERT #O VALUES
  (1, 16, 'O', 'sellador', NULL),
  (1, 26, 'O', 'sellador', NULL),
  (1, 36, 'O', 'sellador', NULL),
  (1, 46, 'O', 'sellador', NULL),
  (1, 14, 'M', 'obturado', N'Resina pequeña'),
  (2, 17, 'O', 'caries', N'Caries profunda'),
  (2, 26, 'D', 'caries', NULL),
  (2, 47, 'O', 'caries', NULL),
  (2, 16, 'O', 'obturado', NULL),
  (2, 15, 'M', 'obturado', NULL),
  (2, 25, 'O', 'obturado', NULL),
  (2, 36, 'T', 'ausente', NULL),
  (2, 46, 'T', 'ausente', NULL),
  (2, 38, 'T', 'ausente', NULL),
  (2, 14, 'T', 'corona', N'Corona metal-porcelana'),
  (2, 21, 'T', 'endodoncia', N'Conductos realizados hace años'),
  (2, 31, 'T', 'fractura', N'Movilidad grado I'),
  (3, 46, 'T', 'endodoncia', N'Conductos en proceso; pendiente de corona'),
  (3, 18, 'O', 'caries', NULL),
  (3, 28, 'O', 'caries', NULL),
  (3, 26, 'O', 'obturado', NULL),
  (3, 27, 'O', 'obturado', NULL),
  (3, 36, 'M', 'obturado', NULL),
  (3, 37, 'O', 'obturado', NULL),
  (3, 11, 'O', 'fractura', N'Desgaste incisal por bruxismo'),
  (3, 21, 'O', 'fractura', N'Desgaste incisal por bruxismo'),
  (4, 54, 'O', 'caries', NULL),
  (4, 64, 'O', 'caries', NULL),
  (4, 75, 'O', 'caries', NULL),
  (4, 84, 'D', 'caries', NULL),
  (4, 74, 'O', 'obturado', NULL),
  (4, 51, 'T', 'ausente', N'Exfoliación natural'),
  (4, 61, 'T', 'ausente', N'Exfoliación natural'),
  (4, 16, 'O', 'sellador', NULL),
  (4, 26, 'O', 'sellador', NULL),
  (4, 36, 'O', 'sellador', NULL),
  (4, 46, 'O', 'sellador', NULL),
  (5, 18, 'T', 'ausente', NULL),
  (5, 28, 'T', 'ausente', NULL),
  (5, 38, 'T', 'ausente', NULL),
  (5, 48, 'T', 'ausente', NULL),
  (5, 17, 'T', 'ausente', NULL),
  (5, 27, 'T', 'ausente', NULL),
  (5, 36, 'T', 'implante', N'Implante con corona'),
  (5, 46, 'T', 'implante', N'Implante con corona'),
  (5, 14, 'T', 'corona', NULL),
  (5, 15, 'T', 'corona', NULL),
  (5, 24, 'T', 'corona', NULL),
  (5, 13, 'T', 'endodoncia', NULL),
  (5, 25, 'O', 'obturado', NULL),
  (5, 34, 'D', 'obturado', NULL),
  (5, 35, 'O', 'obturado', NULL),
  (5, 33, 'V', 'caries', N'Caries radicular'),
  (5, 47, 'T', 'extraccion', N'Extracción pendiente: coordinar con cardiología'),
  (6, 21, 'O', 'fractura', N'Fractura de borde incisal por golpe'),
  (6, 38, 'T', 'extraccion', N'Muela del juicio semirretenida'),
  (6, 48, 'T', 'extraccion', N'Muela del juicio semirretenida'),
  (6, 46, 'O', 'caries', NULL),
  (6, 36, 'O', 'obturado', NULL),
  (7, 14, 'O', 'caries', NULL),
  (7, 24, 'D', 'caries', NULL),
  (7, 25, 'M', 'caries', NULL),
  (7, 35, 'O', 'caries', NULL),
  (7, 37, 'O', 'caries', NULL),
  (7, 13, 'V', 'caries', N'Lesión cervical por erosión'),
  (7, 16, 'O', 'obturado', NULL),
  (7, 26, 'O', 'obturado', NULL),
  (7, 36, 'O', 'obturado', NULL),
  (7, 46, 'O', 'obturado', NULL),
  (8, 16, 'O', 'obturado', N'Amalgama antigua'),
  (8, 17, 'O', 'obturado', N'Amalgama con filtración'),
  (8, 26, 'O', 'obturado', N'Amalgama antigua'),
  (8, 27, 'O', 'obturado', N'Amalgama con filtración'),
  (8, 36, 'O', 'obturado', NULL),
  (8, 37, 'O', 'obturado', NULL),
  (8, 46, 'O', 'obturado', NULL),
  (8, 47, 'O', 'obturado', N'Amalgama con filtración'),
  (8, 15, 'T', 'corona', NULL),
  (8, 24, 'T', 'implante', NULL),
  (8, 18, 'O', 'caries', NULL),
  (8, 28, 'T', 'ausente', NULL);
INSERT dbo.Odontograma (ClienteId, Diente, Cara, Estado, Notas, TrabajadorId, FechaActualizacion)
SELECT c.ClienteId, o.Diente, o.Cara, o.Estado, o.Notas, @doc1, GETDATE() FROM #O o JOIN #C c ON c.n = o.n;

/* 6. Historial: tratamientos completados con nota de consulta + próximas citas */
CREATE TABLE #H (Orden INT IDENTITY(1,1), n INT, Dias INT, Patron NVARCHAR(40), Nota NVARCHAR(500), Estado NVARCHAR(20));
INSERT #H (n, Dias, Patron, Nota, Estado) VALUES
  (1, -200, '%Limpieza%', N'Profilaxis y aplicación de flúor. Sin hallazgos; refuerzo de técnica de cepillado.', 'completada'),
  (1, -60, '%Resina%', N'Resina pequeña en 14 (mesial). Sin molestias postoperatorias.', 'completada'),
  (2, -150, '%Limpieza%', N'Eliminación de cálculo. Se indica seda dental y enjuague. Control en 3 meses.', 'completada'),
  (2, -75, '%Resina%', N'Obturación en 16 y 15. Glucosa controlada el día de la cita.', 'completada'),
  (3, -100, '%Resina%', N'Obturaciones en 26 y 27. Se recomienda guarda oclusal.', 'completada'),
  (3, -45, '%conducto%', N'Primera sesión de conductos en 46: apertura, limpieza y medicación intraconducto. Sin penicilina por alergia.', 'completada'),
  (4, -120, '%Limpieza%', N'Profilaxis infantil y enseñanza de cepillado con ayuda de los padres.', 'completada'),
  (4, -50, '%Resina%', N'Resina en 74. Se aplican selladores en molares de los 6 años.', 'completada'),
  (5, -260, '%Limpieza%', N'Limpieza y ajuste de prótesis inferior.', 'completada'),
  (5, -110, '%conducto%', N'Endodoncia en 13 sin complicaciones; se coordinó con cardiología.', 'completada'),
  (5, -40, '%Valoraci%', N'Revisión de implantes 36 y 46: estables, sin movilidad. Se programa extracción de 47.', 'completada'),
  (6, -60, '%Valoraci%', N'Valoración de terceros molares. Se solicita panorámica.', 'completada'),
  (6, -20, '%Resina%', N'Restauración provisional de borde incisal en 21 por fractura.', 'completada'),
  (7, -140, '%Limpieza%', N'Limpieza y control de erosión. Se recomienda crema remineralizante.', 'completada'),
  (7, -50, '%Resina%', N'Obturaciones en 24 y 25. Dieta con menos bebidas ácidas.', 'completada'),
  (8, -220, '%Limpieza%', N'Limpieza dental y revisión de amalgamas.', 'completada'),
  (8, -70, '%Resina%', N'Cambio de amalgama por resina en 16.', 'completada'),
  (1, 5, '%Limpieza%', NULL, 'confirmada'),
  (2, 3, '%Limpieza%', NULL, 'pendiente'),
  (4, 4, '%Resina%', NULL, 'pendiente'),
  (5, 7, '%Valoraci%', NULL, 'confirmada');

-- Servicio: el que coincide con el patrón (si no existe, otro). Doctor rotativo.
-- Hora única por fila (8:00 + 30 min); se omite si el doctor ya tiene una cita a esa hora.
INSERT dbo.Citas (ClienteId, TrabajadorId, ServicioId, Fecha, Hora, Estado, CostoBase, DescuentoAplicado, CostoExtra, CostoTotal, AgendadoPor)
SELECT c.ClienteId, t.Id, s.Id, DATEADD(DAY, h.Dias, @hoy), DATEADD(MINUTE, ((h.Orden - 1) % 22) * 30, CAST('08:00' AS TIME(0))),
       h.Estado, s.Precio, 0, 0, s.Precio, 'demo-hist'
FROM #H h
JOIN #C c ON c.n = h.n
CROSS APPLY (SELECT TOP 1 x.Id, x.Precio FROM dbo.Servicios x
             ORDER BY CASE WHEN x.Nombre LIKE h.Patron THEN 0 ELSE 1 END, (x.Id + h.Orden) % @nSrv) s
CROSS APPLY (SELECT x.Id FROM (SELECT Id, ROW_NUMBER() OVER (ORDER BY Id) - 1 AS rn FROM dbo.Trabajadores) x WHERE x.rn = (h.Orden + h.n) % @nDoc) t
WHERE NOT EXISTS (SELECT 1 FROM dbo.Citas k
                  WHERE k.TrabajadorId = t.Id AND k.Fecha = DATEADD(DAY, h.Dias, @hoy)
                    AND k.Hora = DATEADD(MINUTE, ((h.Orden - 1) % 22) * 30, CAST('08:00' AS TIME(0))) AND k.Estado <> 'cancelada');

-- Nota de consulta ligada a cada cita completada
INSERT dbo.ConsultaRegistros (CitaId, Observaciones, Fecha)
SELECT ci.Id, h.Nota, CAST(ci.Fecha AS DATETIME)
FROM #H h JOIN #C c ON c.n = h.n
JOIN dbo.Citas ci ON ci.ClienteId = c.ClienteId AND ci.AgendadoPor = 'demo-hist' AND ci.Fecha = DATEADD(DAY, h.Dias, @hoy)
                 AND ci.Hora = DATEADD(MINUTE, ((h.Orden - 1) % 22) * 30, CAST('08:00' AS TIME(0)))
WHERE h.Estado = 'completada' AND h.Nota IS NOT NULL;

/* 7. Resumen ------------------------------------------------------------- */
SELECT u.Nombre + ' ' + u.Apellido AS Paciente,
       (SELECT COUNT(*) FROM dbo.Odontograma   x WHERE x.ClienteId = c.Id) AS RegistrosOdontograma,
       (SELECT COUNT(*) FROM dbo.ExamenClinico x WHERE x.ClienteId = c.Id) AS ExamenesClinicos,
       (SELECT COUNT(*) FROM dbo.Citas x WHERE x.ClienteId = c.Id AND x.Estado = 'completada') AS TratamientosCompletados,
       (SELECT COUNT(*) FROM dbo.Citas x WHERE x.ClienteId = c.Id AND x.Fecha >= @hoy AND x.Estado IN ('pendiente','confirmada')) AS CitasProximas,
       u.Email
FROM #C k JOIN dbo.Clientes c ON c.Id = k.ClienteId JOIN dbo.Usuarios u ON u.Id = c.UsuarioId ORDER BY k.n;

DROP TABLE #O, #H, #C, #P;

/* ---------------------------------------------------------------------------
   Para quitar estos 8 pacientes y todo su expediente (quita los comentarios):

-- DELETE f FROM dbo.ConsultaFotos f JOIN dbo.ConsultaRegistros r ON r.Id = f.ConsultaRegistroId JOIN dbo.Citas ci ON ci.Id = r.CitaId JOIN dbo.Clientes c ON c.Id = ci.ClienteId JOIN dbo.Usuarios u ON u.Id = c.UsuarioId WHERE u.Email LIKE '%@demo.dentissa.mx';
-- DELETE r FROM dbo.ConsultaRegistros r JOIN dbo.Citas ci ON ci.Id = r.CitaId JOIN dbo.Clientes c ON c.Id = ci.ClienteId JOIN dbo.Usuarios u ON u.Id = c.UsuarioId WHERE u.Email LIKE '%@demo.dentissa.mx';
-- DELETE n FROM dbo.Notificaciones n JOIN dbo.Citas ci ON ci.Id = n.CitaId JOIN dbo.Clientes c ON c.Id = ci.ClienteId JOIN dbo.Usuarios u ON u.Id = c.UsuarioId WHERE u.Email LIKE '%@demo.dentissa.mx';
-- DELETE ci FROM dbo.Citas ci JOIN dbo.Clientes c ON c.Id = ci.ClienteId JOIN dbo.Usuarios u ON u.Id = c.UsuarioId WHERE u.Email LIKE '%@demo.dentissa.mx';
-- DELETE x FROM dbo.Odontograma x JOIN dbo.Clientes c ON c.Id = x.ClienteId JOIN dbo.Usuarios u ON u.Id = c.UsuarioId WHERE u.Email LIKE '%@demo.dentissa.mx';
-- DELETE x FROM dbo.ExamenClinico x JOIN dbo.Clientes c ON c.Id = x.ClienteId JOIN dbo.Usuarios u ON u.Id = c.UsuarioId WHERE u.Email LIKE '%@demo.dentissa.mx';
-- DELETE x FROM dbo.ExamenMedico x JOIN dbo.Clientes c ON c.Id = x.ClienteId JOIN dbo.Usuarios u ON u.Id = c.UsuarioId WHERE u.Email LIKE '%@demo.dentissa.mx';
-- DELETE c FROM dbo.Clientes c JOIN dbo.Usuarios u ON u.Id = c.UsuarioId WHERE u.Email LIKE '%@demo.dentissa.mx';
-- DELETE FROM dbo.Usuarios WHERE Email LIKE '%@demo.dentissa.mx';
   --------------------------------------------------------------------------- */
