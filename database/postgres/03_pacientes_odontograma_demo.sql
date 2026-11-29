/* =====================================================================
   DENTISSA (PostgreSQL) - 8 pacientes de ejemplo, cada uno con historial clínico distinto
   Ejecutar sobre la base ya creada (la API la crea en su primer arranque).

   Cada paciente trae:
     - cuenta de acceso al portal (correo @demo.dentissa.mx, contraseña: Paciente123)
     - ficha médica (ExamenMedico) con un perfil distinto
     - examen(es) clínico(s) (ExamenClinico)
     - odontograma propio (tabla Odontograma, numeración FDI)
     - tratamientos completados con su nota de consulta (historial clínico)
     - alguna cita próxima (pendiente o confirmada)

   Se puede ejecutar varias veces: no duplica usuarios y deja el expediente
   de estos 8 pacientes como aquí. Para quitarlos, ver el bloque final.
   Ejecutar COMPLETO (usa tablas temporales de la misma sesión).
   ===================================================================== */
BEGIN;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM "Servicios") OR NOT EXISTS (SELECT 1 FROM "Trabajadores") THEN
    RAISE EXCEPTION 'Se necesita al menos un servicio y un doctor.';
  END IF;
END $$;

/* 1. Pacientes y cuentas ------------------------------------------------ */
CREATE TEMP TABLE tmp_p (n int PRIMARY KEY, nombre text, apellido text, email text, tel text, sexo text, nac date) ON COMMIT DROP;
INSERT INTO tmp_p VALUES
(1, 'Valeria', 'Montes', 'valeria.montes@demo.dentissa.mx', '7421000001', 'Femenino', (CURRENT_DATE - INTERVAL '28 years')::date) ,
  (2, 'Ricardo', 'Herrera', 'ricardo.herrera@demo.dentissa.mx', '7421000002', 'Masculino', (CURRENT_DATE - INTERVAL '54 years')::date) ,
  (3, 'Lucía', 'Fernández', 'lucia.fernandez@demo.dentissa.mx', '7421000003', 'Femenino', (CURRENT_DATE - INTERVAL '35 years')::date) ,
  (4, 'Mateo', 'Salazar', 'mateo.salazar@demo.dentissa.mx', '7421000004', 'Masculino', (CURRENT_DATE - INTERVAL '9 years')::date) ,
  (5, 'Elena', 'Ríos', 'elena.rios@demo.dentissa.mx', '7421000005', 'Femenino', (CURRENT_DATE - INTERVAL '67 years')::date) ,
  (6, 'Diego', 'Paz', 'diego.paz@demo.dentissa.mx', '7421000006', 'Masculino', (CURRENT_DATE - INTERVAL '22 years')::date) ,
  (7, 'Sofía', 'Aguilar', 'sofia.aguilar@demo.dentissa.mx', '7421000007', 'Femenino', (CURRENT_DATE - INTERVAL '41 years')::date) ,
  (8, 'Jorge', 'Villanueva', 'jorge.villanueva@demo.dentissa.mx', '7421000008', 'Masculino', (CURRENT_DATE - INTERVAL '48 years')::date) ;

INSERT INTO "Usuarios" ("Nombre", "Apellido", "Email", "Telefono", "Password", "Rol", "FechaRegistro")
SELECT p.nombre, p.apellido, p.email, p.tel, '$2a$11$5kAtDkFdqds8gvw3oiXr.uPwYm/tPCgHCJWPRa9IBExUJ/cWGNnTC', 'cliente', NOW()
FROM tmp_p p WHERE NOT EXISTS (SELECT 1 FROM "Usuarios" u WHERE lower(u."Email") = p.email);

INSERT INTO "Clientes" ("UsuarioId", "Sexo", "FechaNacimiento")
SELECT u."Id", p.sexo, p.nac FROM tmp_p p JOIN "Usuarios" u ON lower(u."Email") = p.email
WHERE NOT EXISTS (SELECT 1 FROM "Clientes" c WHERE c."UsuarioId" = u."Id");

CREATE TEMP TABLE tmp_c (n int PRIMARY KEY, cid int NOT NULL) ON COMMIT DROP;
INSERT INTO tmp_c SELECT p.n, c."Id" FROM tmp_p p JOIN "Usuarios" u ON lower(u."Email") = p.email JOIN "Clientes" c ON c."UsuarioId" = u."Id";

/* 2. Limpia el expediente anterior de estos 8 pacientes ------------------ */
DELETE FROM "ConsultaFotos" WHERE "ConsultaRegistroId" IN (
  SELECT r."Id" FROM "ConsultaRegistros" r JOIN "Citas" ci ON ci."Id" = r."CitaId"
  WHERE ci."ClienteId" IN (SELECT cid FROM tmp_c) AND ci."AgendadoPor" = 'demo-hist');
DELETE FROM "ConsultaRegistros" WHERE "CitaId" IN (
  SELECT "Id" FROM "Citas" WHERE "ClienteId" IN (SELECT cid FROM tmp_c) AND "AgendadoPor" = 'demo-hist');
DELETE FROM "Notificaciones" WHERE "CitaId" IN (
  SELECT "Id" FROM "Citas" WHERE "ClienteId" IN (SELECT cid FROM tmp_c) AND "AgendadoPor" = 'demo-hist');
DELETE FROM "Citas"         WHERE "ClienteId" IN (SELECT cid FROM tmp_c) AND "AgendadoPor" = 'demo-hist';
DELETE FROM "Odontograma"   WHERE "ClienteId" IN (SELECT cid FROM tmp_c);
DELETE FROM "ExamenClinico" WHERE "ClienteId" IN (SELECT cid FROM tmp_c);
DELETE FROM "ExamenMedico"  WHERE "ClienteId" IN (SELECT cid FROM tmp_c);

/* 3. Ficha médica -------------------------------------------------------- */
INSERT INTO "ExamenMedico" ("ClienteId", "MotivoConsulta", "AntecedenteFamiliar", "ComentarioAdicional", "PresionAlta", "PresionAltaDetalle", "PresionBaja", "PresionBajaDetalle", "Vih", "Vihdetalle", "Diabetes", "DiabetesDetalle", "Hepatitis", "HepatitisDetalle", "Asma", "AsmaDetalle", "Gastritis", "GastritisDetalle", "Ulceras", "UlcerasDetalle", "Fuma", "FumaDetalle", "EnfermedadesSanguineas", "EnfermedadesSanguineasDetalle", "ProblemasCardiacos", "ProblemasCardiacosDetalle", "OtraEnfermedad", "OtraEnfermedadDetalle", "Alergias", "AlergiasDetalle", "OperacionGrande", "OperacionGrandeDetalle", "MedicacionPermanente", "MedicacionDetalle", "VecesCepilladoDia", "SangraEncias", "HemorragiasExtraccion", "RechinamientoDientes", "OtrasMolestias", "FechaCreacion", "FechaActualizacion")
VALUES ((SELECT cid FROM tmp_c WHERE n = 1), 'Limpieza y revisión de rutina', 'Sin antecedentes relevantes', 'Paciente sin enfermedades ni medicación.', FALSE, NULL, FALSE, NULL, FALSE, NULL, FALSE, NULL, FALSE, NULL, FALSE, NULL, FALSE, NULL, FALSE, NULL, FALSE, NULL, FALSE, NULL, FALSE, NULL, FALSE, NULL, FALSE, NULL, FALSE, NULL, FALSE, NULL, 3, FALSE, FALSE, FALSE, NULL, NOW(), NOW());
INSERT INTO "ExamenMedico" ("ClienteId", "MotivoConsulta", "AntecedenteFamiliar", "ComentarioAdicional", "PresionAlta", "PresionAltaDetalle", "PresionBaja", "PresionBajaDetalle", "Vih", "Vihdetalle", "Diabetes", "DiabetesDetalle", "Hepatitis", "HepatitisDetalle", "Asma", "AsmaDetalle", "Gastritis", "GastritisDetalle", "Ulceras", "UlcerasDetalle", "Fuma", "FumaDetalle", "EnfermedadesSanguineas", "EnfermedadesSanguineasDetalle", "ProblemasCardiacos", "ProblemasCardiacosDetalle", "OtraEnfermedad", "OtraEnfermedadDetalle", "Alergias", "AlergiasDetalle", "OperacionGrande", "OperacionGrandeDetalle", "MedicacionPermanente", "MedicacionDetalle", "VecesCepilladoDia", "SangraEncias", "HemorragiasExtraccion", "RechinamientoDientes", "OtrasMolestias", "FechaCreacion", "FechaActualizacion")
VALUES ((SELECT cid FROM tmp_c WHERE n = 2), 'Dolor en muelas y encías inflamadas', 'Padre con diabetes y presión alta', 'Control irregular de azúcar; fuma desde hace más de 25 años.', TRUE, 'En tratamiento desde hace 8 años', FALSE, NULL, FALSE, NULL, TRUE, 'Tipo 2, glucosa en ayunas cercana a 150 mg/dl', FALSE, NULL, FALSE, NULL, FALSE, NULL, FALSE, NULL, TRUE, 'Una cajetilla al día', FALSE, NULL, FALSE, NULL, FALSE, NULL, FALSE, NULL, FALSE, NULL, TRUE, 'Metformina y losartán', 1, TRUE, FALSE, FALSE, 'Mal aliento y movilidad en dientes inferiores', NOW(), NOW());
INSERT INTO "ExamenMedico" ("ClienteId", "MotivoConsulta", "AntecedenteFamiliar", "ComentarioAdicional", "PresionAlta", "PresionAltaDetalle", "PresionBaja", "PresionBajaDetalle", "Vih", "Vihdetalle", "Diabetes", "DiabetesDetalle", "Hepatitis", "HepatitisDetalle", "Asma", "AsmaDetalle", "Gastritis", "GastritisDetalle", "Ulceras", "UlcerasDetalle", "Fuma", "FumaDetalle", "EnfermedadesSanguineas", "EnfermedadesSanguineasDetalle", "ProblemasCardiacos", "ProblemasCardiacosDetalle", "OtraEnfermedad", "OtraEnfermedadDetalle", "Alergias", "AlergiasDetalle", "OperacionGrande", "OperacionGrandeDetalle", "MedicacionPermanente", "MedicacionDetalle", "VecesCepilladoDia", "SangraEncias", "HemorragiasExtraccion", "RechinamientoDientes", "OtrasMolestias", "FechaCreacion", "FechaActualizacion")
VALUES ((SELECT cid FROM tmp_c WHERE n = 3), 'Dolor intenso al masticar en molar inferior derecho', 'Madre con osteoporosis', 'Aprieta la mandíbula al dormir; usa guarda oclusal de forma irregular.', FALSE, NULL, FALSE, NULL, FALSE, NULL, FALSE, NULL, FALSE, NULL, FALSE, NULL, FALSE, NULL, FALSE, NULL, FALSE, NULL, FALSE, NULL, FALSE, NULL, FALSE, NULL, TRUE, 'Alergia a la penicilina y al látex', FALSE, NULL, FALSE, NULL, 2, FALSE, FALSE, TRUE, 'Dolor de mandíbula por las mañanas', NOW(), NOW());
INSERT INTO "ExamenMedico" ("ClienteId", "MotivoConsulta", "AntecedenteFamiliar", "ComentarioAdicional", "PresionAlta", "PresionAltaDetalle", "PresionBaja", "PresionBajaDetalle", "Vih", "Vihdetalle", "Diabetes", "DiabetesDetalle", "Hepatitis", "HepatitisDetalle", "Asma", "AsmaDetalle", "Gastritis", "GastritisDetalle", "Ulceras", "UlcerasDetalle", "Fuma", "FumaDetalle", "EnfermedadesSanguineas", "EnfermedadesSanguineasDetalle", "ProblemasCardiacos", "ProblemasCardiacosDetalle", "OtraEnfermedad", "OtraEnfermedadDetalle", "Alergias", "AlergiasDetalle", "OperacionGrande", "OperacionGrandeDetalle", "MedicacionPermanente", "MedicacionDetalle", "VecesCepilladoDia", "SangraEncias", "HemorragiasExtraccion", "RechinamientoDientes", "OtrasMolestias", "FechaCreacion", "FechaActualizacion")
VALUES ((SELECT cid FROM tmp_c WHERE n = 4), 'Revisión por manchas oscuras en molares', 'Sin antecedentes', 'Acude con su mamá. Come dulces entre comidas.', FALSE, NULL, FALSE, NULL, FALSE, NULL, FALSE, NULL, FALSE, NULL, FALSE, NULL, FALSE, NULL, FALSE, NULL, FALSE, NULL, FALSE, NULL, FALSE, NULL, FALSE, NULL, FALSE, NULL, FALSE, NULL, FALSE, NULL, 1, FALSE, FALSE, FALSE, 'Se chupa el dedo ocasionalmente', NOW(), NOW());
INSERT INTO "ExamenMedico" ("ClienteId", "MotivoConsulta", "AntecedenteFamiliar", "ComentarioAdicional", "PresionAlta", "PresionAltaDetalle", "PresionBaja", "PresionBajaDetalle", "Vih", "Vihdetalle", "Diabetes", "DiabetesDetalle", "Hepatitis", "HepatitisDetalle", "Asma", "AsmaDetalle", "Gastritis", "GastritisDetalle", "Ulceras", "UlcerasDetalle", "Fuma", "FumaDetalle", "EnfermedadesSanguineas", "EnfermedadesSanguineasDetalle", "ProblemasCardiacos", "ProblemasCardiacosDetalle", "OtraEnfermedad", "OtraEnfermedadDetalle", "Alergias", "AlergiasDetalle", "OperacionGrande", "OperacionGrandeDetalle", "MedicacionPermanente", "MedicacionDetalle", "VecesCepilladoDia", "SangraEncias", "HemorragiasExtraccion", "RechinamientoDientes", "OtrasMolestias", "FechaCreacion", "FechaActualizacion")
VALUES ((SELECT cid FROM tmp_c WHERE n = 5), 'Adaptación de prótesis y revisión de implantes', 'Madre con enfermedad cardiaca', 'Anticoagulada: avisar al cardiólogo antes de cualquier extracción.', TRUE, 'Controlada con medicación', FALSE, NULL, FALSE, NULL, FALSE, NULL, FALSE, NULL, FALSE, NULL, FALSE, NULL, FALSE, NULL, FALSE, NULL, FALSE, NULL, TRUE, 'Fibrilación auricular', FALSE, NULL, TRUE, 'Sulfas', TRUE, 'Colocación de marcapasos hace 5 años', TRUE, 'Warfarina y enalapril', 2, TRUE, TRUE, FALSE, 'Sequedad de boca', NOW(), NOW());
INSERT INTO "ExamenMedico" ("ClienteId", "MotivoConsulta", "AntecedenteFamiliar", "ComentarioAdicional", "PresionAlta", "PresionAltaDetalle", "PresionBaja", "PresionBajaDetalle", "Vih", "Vihdetalle", "Diabetes", "DiabetesDetalle", "Hepatitis", "HepatitisDetalle", "Asma", "AsmaDetalle", "Gastritis", "GastritisDetalle", "Ulceras", "UlcerasDetalle", "Fuma", "FumaDetalle", "EnfermedadesSanguineas", "EnfermedadesSanguineasDetalle", "ProblemasCardiacos", "ProblemasCardiacosDetalle", "OtraEnfermedad", "OtraEnfermedadDetalle", "Alergias", "AlergiasDetalle", "OperacionGrande", "OperacionGrandeDetalle", "MedicacionPermanente", "MedicacionDetalle", "VecesCepilladoDia", "SangraEncias", "HemorragiasExtraccion", "RechinamientoDientes", "OtrasMolestias", "FechaCreacion", "FechaActualizacion")
VALUES ((SELECT cid FROM tmp_c WHERE n = 6), 'Dolor en muelas del juicio y diente frontal fracturado', 'Sin antecedentes', 'Juega fútbol americano; se fracturó el incisivo en un golpe.', FALSE, NULL, FALSE, NULL, FALSE, NULL, FALSE, NULL, FALSE, NULL, TRUE, 'Leve, usa inhalador de rescate', FALSE, NULL, FALSE, NULL, FALSE, NULL, FALSE, NULL, FALSE, NULL, FALSE, NULL, FALSE, NULL, FALSE, NULL, FALSE, NULL, 2, FALSE, FALSE, FALSE, 'Sensibilidad al frío en el diente fracturado', NOW(), NOW());
INSERT INTO "ExamenMedico" ("ClienteId", "MotivoConsulta", "AntecedenteFamiliar", "ComentarioAdicional", "PresionAlta", "PresionAltaDetalle", "PresionBaja", "PresionBajaDetalle", "Vih", "Vihdetalle", "Diabetes", "DiabetesDetalle", "Hepatitis", "HepatitisDetalle", "Asma", "AsmaDetalle", "Gastritis", "GastritisDetalle", "Ulceras", "UlcerasDetalle", "Fuma", "FumaDetalle", "EnfermedadesSanguineas", "EnfermedadesSanguineasDetalle", "ProblemasCardiacos", "ProblemasCardiacosDetalle", "OtraEnfermedad", "OtraEnfermedadDetalle", "Alergias", "AlergiasDetalle", "OperacionGrande", "OperacionGrandeDetalle", "MedicacionPermanente", "MedicacionDetalle", "VecesCepilladoDia", "SangraEncias", "HemorragiasExtraccion", "RechinamientoDientes", "OtrasMolestias", "FechaCreacion", "FechaActualizacion")
VALUES ((SELECT cid FROM tmp_c WHERE n = 7), 'Muelas con caries y sensibilidad', 'Madre con diabetes', 'Reflujo frecuente; toma refresco diario.', FALSE, NULL, FALSE, NULL, FALSE, NULL, FALSE, NULL, FALSE, NULL, FALSE, NULL, TRUE, 'Gastritis crónica con reflujo', FALSE, NULL, FALSE, NULL, FALSE, NULL, FALSE, NULL, TRUE, 'Hipotiroidismo', FALSE, NULL, FALSE, NULL, TRUE, 'Levotiroxina 75 mcg', 2, TRUE, FALSE, FALSE, 'Erosión del esmalte por reflujo', NOW(), NOW());
INSERT INTO "ExamenMedico" ("ClienteId", "MotivoConsulta", "AntecedenteFamiliar", "ComentarioAdicional", "PresionAlta", "PresionAltaDetalle", "PresionBaja", "PresionBajaDetalle", "Vih", "Vihdetalle", "Diabetes", "DiabetesDetalle", "Hepatitis", "HepatitisDetalle", "Asma", "AsmaDetalle", "Gastritis", "GastritisDetalle", "Ulceras", "UlcerasDetalle", "Fuma", "FumaDetalle", "EnfermedadesSanguineas", "EnfermedadesSanguineasDetalle", "ProblemasCardiacos", "ProblemasCardiacosDetalle", "OtraEnfermedad", "OtraEnfermedadDetalle", "Alergias", "AlergiasDetalle", "OperacionGrande", "OperacionGrandeDetalle", "MedicacionPermanente", "MedicacionDetalle", "VecesCepilladoDia", "SangraEncias", "HemorragiasExtraccion", "RechinamientoDientes", "OtrasMolestias", "FechaCreacion", "FechaActualizacion")
VALUES ((SELECT cid FROM tmp_c WHERE n = 8), 'Revisión general y cambio de resinas antiguas', 'Padre con cáncer de colon', 'Varias restauraciones antiguas; viaja con frecuencia.', FALSE, NULL, FALSE, NULL, FALSE, NULL, FALSE, NULL, FALSE, NULL, FALSE, NULL, FALSE, NULL, TRUE, 'Úlcera gástrica tratada hace 3 años', FALSE, NULL, FALSE, NULL, FALSE, NULL, FALSE, NULL, FALSE, NULL, TRUE, 'Apendicectomía y hernia inguinal', FALSE, NULL, 2, FALSE, FALSE, FALSE, NULL, NOW(), NOW());

/* 4. Examen clínico ------------------------------------------------------ */
INSERT INTO "ExamenClinico" ("ClienteId", "Pa", "FrecuenciaCardiaca", "Temperatura", "FrecuenciaRespiratoria", "ExamenExtraoral", "ExamenIntraoral", "ResultadoExamenesAuxiliares", "Observaciones", "FechaCreacion", "FechaActualizacion")
VALUES ((SELECT cid FROM tmp_c WHERE n = 1), '110/70', 68, 36.5, 16, 'Sin alteraciones. ATM sin ruidos.', 'Encías rosadas sin placa visible; selladores íntegros.', 'No requeridos.', 'Control cada 6 meses.', (NOW() + INTERVAL '-90 days'), (NOW() + INTERVAL '-90 days'));
INSERT INTO "ExamenClinico" ("ClienteId", "Pa", "FrecuenciaCardiaca", "Temperatura", "FrecuenciaRespiratoria", "ExamenExtraoral", "ExamenIntraoral", "ResultadoExamenesAuxiliares", "Observaciones", "FechaCreacion", "FechaActualizacion")
VALUES ((SELECT cid FROM tmp_c WHERE n = 2), '145/90', 80, 36.7, 18, 'Ganglios submandibulares no palpables.', 'Gingivitis generalizada; cálculo supragingival abundante.', 'Radiografía panorámica solicitada.', 'Reforzar higiene; control de glucosa.', (NOW() + INTERVAL '-240 days'), (NOW() + INTERVAL '-240 days'));
INSERT INTO "ExamenClinico" ("ClienteId", "Pa", "FrecuenciaCardiaca", "Temperatura", "FrecuenciaRespiratoria", "ExamenExtraoral", "ExamenIntraoral", "ResultadoExamenesAuxiliares", "Observaciones", "FechaCreacion", "FechaActualizacion")
VALUES ((SELECT cid FROM tmp_c WHERE n = 2), '150/95', 82, 36.8, 18, 'Asimetría leve en el tercio inferior; sin dolor a la palpación.', 'Gingivitis generalizada; movilidad grado I en 31 y 41; ausencias en 36, 38 y 46.', 'Panorámica: pérdida ósea horizontal moderada.', 'Referir a control de glucosa antes de cualquier cirugía.', (NOW() + INTERVAL '-60 days'), (NOW() + INTERVAL '-60 days'));
INSERT INTO "ExamenClinico" ("ClienteId", "Pa", "FrecuenciaCardiaca", "Temperatura", "FrecuenciaRespiratoria", "ExamenExtraoral", "ExamenIntraoral", "ResultadoExamenesAuxiliares", "Observaciones", "FechaCreacion", "FechaActualizacion")
VALUES ((SELECT cid FROM tmp_c WHERE n = 3), '115/75', 72, 36.6, 16, 'Desgaste muscular con dolor a la palpación del masetero.', 'Desgaste incisal por bruxismo; lesión periapical en 46; caries oclusales en 18 y 28.', 'Periapical 46: radiolucidez apical.', 'Tratamiento de conductos en 46 y guarda oclusal. Evitar penicilina y látex.', (NOW() + INTERVAL '-45 days'), (NOW() + INTERVAL '-45 days'));
INSERT INTO "ExamenClinico" ("ClienteId", "Pa", "FrecuenciaCardiaca", "Temperatura", "FrecuenciaRespiratoria", "ExamenExtraoral", "ExamenIntraoral", "ResultadoExamenesAuxiliares", "Observaciones", "FechaCreacion", "FechaActualizacion")
VALUES ((SELECT cid FROM tmp_c WHERE n = 4), '95/60', 90, 36.7, 22, 'Sin alteraciones.', 'Dentición mixta; caries activas en 54, 64, 75 y 84; molares permanentes sin caries.', 'Aleta de mordida solicitada.', 'Aplicar selladores y educar en higiene con apoyo de los padres.', (NOW() + INTERVAL '-30 days'), (NOW() + INTERVAL '-30 days'));
INSERT INTO "ExamenClinico" ("ClienteId", "Pa", "FrecuenciaCardiaca", "Temperatura", "FrecuenciaRespiratoria", "ExamenExtraoral", "ExamenIntraoral", "ResultadoExamenesAuxiliares", "Observaciones", "FechaCreacion", "FechaActualizacion")
VALUES ((SELECT cid FROM tmp_c WHERE n = 5), '140/85', 72, 36.4, 16, 'Sin alteraciones.', 'Edentulismo parcial; prótesis inferior con desajuste.', 'Panorámica.', 'Ajuste de prótesis.', (NOW() + INTERVAL '-300 days'), (NOW() + INTERVAL '-300 days'));
INSERT INTO "ExamenClinico" ("ClienteId", "Pa", "FrecuenciaCardiaca", "Temperatura", "FrecuenciaRespiratoria", "ExamenExtraoral", "ExamenIntraoral", "ResultadoExamenesAuxiliares", "Observaciones", "FechaCreacion", "FechaActualizacion")
VALUES ((SELECT cid FROM tmp_c WHERE n = 5), '135/85', 70, 36.4, 16, 'Sin alteraciones.', 'Implantes 36 y 46 estables; coronas en 14, 15 y 24; recesión gingival generalizada.', 'Panorámica: integración ósea adecuada.', 'Antes de extraer 47, coordinar con cardiología por la warfarina.', (NOW() + INTERVAL '-40 days'), (NOW() + INTERVAL '-40 days'));
INSERT INTO "ExamenClinico" ("ClienteId", "Pa", "FrecuenciaCardiaca", "Temperatura", "FrecuenciaRespiratoria", "ExamenExtraoral", "ExamenIntraoral", "ResultadoExamenesAuxiliares", "Observaciones", "FechaCreacion", "FechaActualizacion")
VALUES ((SELECT cid FROM tmp_c WHERE n = 6), '120/78', 65, 36.6, 15, 'Sin alteraciones.', 'Fractura de borde incisal en 21; muelas 38 y 48 semirretenidas con pericoronitis.', 'Panorámica: 38 y 48 en posición mesioangular.', 'Restaurar 21 y programar extracción de terceros molares.', (NOW() + INTERVAL '-20 days'), (NOW() + INTERVAL '-20 days'));
INSERT INTO "ExamenClinico" ("ClienteId", "Pa", "FrecuenciaCardiaca", "Temperatura", "FrecuenciaRespiratoria", "ExamenExtraoral", "ExamenIntraoral", "ResultadoExamenesAuxiliares", "Observaciones", "FechaCreacion", "FechaActualizacion")
VALUES ((SELECT cid FROM tmp_c WHERE n = 7), '118/76', 74, 36.5, 16, 'Sin alteraciones.', 'Caries en 14, 24, 25, 35 y 37; erosión del esmalte en caras palatinas superiores.', 'Aletas de mordida.', 'Restauraciones y control del reflujo con su médico; evitar refrescos.', (NOW() + INTERVAL '-50 days'), (NOW() + INTERVAL '-50 days'));
INSERT INTO "ExamenClinico" ("ClienteId", "Pa", "FrecuenciaCardiaca", "Temperatura", "FrecuenciaRespiratoria", "ExamenExtraoral", "ExamenIntraoral", "ResultadoExamenesAuxiliares", "Observaciones", "FechaCreacion", "FechaActualizacion")
VALUES ((SELECT cid FROM tmp_c WHERE n = 8), '125/80', 70, 36.6, 16, 'Sin alteraciones.', 'Amalgamas antiguas con filtración en 17, 27 y 47; caries oclusal en 18.', 'Aletas de mordida.', 'Cambiar amalgamas por resinas por etapas.', (NOW() + INTERVAL '-70 days'), (NOW() + INTERVAL '-70 days'));

/* 5. Odontograma (diente FDI, cara V/L/M/D/O/T, estado) --------------------- */
CREATE TEMP TABLE tmp_o (n int, diente int, cara text, estado text, notas text) ON COMMIT DROP;
INSERT INTO tmp_o VALUES
(1, 16, 'O', 'sellador', NULL),
  (1, 26, 'O', 'sellador', NULL),
  (1, 36, 'O', 'sellador', NULL),
  (1, 46, 'O', 'sellador', NULL),
  (1, 14, 'M', 'obturado', 'Resina pequeña'),
  (2, 17, 'O', 'caries', 'Caries profunda'),
  (2, 26, 'D', 'caries', NULL),
  (2, 47, 'O', 'caries', NULL),
  (2, 16, 'O', 'obturado', NULL),
  (2, 15, 'M', 'obturado', NULL),
  (2, 25, 'O', 'obturado', NULL),
  (2, 36, 'T', 'ausente', NULL),
  (2, 46, 'T', 'ausente', NULL),
  (2, 38, 'T', 'ausente', NULL),
  (2, 14, 'T', 'corona', 'Corona metal-porcelana'),
  (2, 21, 'T', 'endodoncia', 'Conductos realizados hace años'),
  (2, 31, 'T', 'fractura', 'Movilidad grado I'),
  (3, 46, 'T', 'endodoncia', 'Conductos en proceso; pendiente de corona'),
  (3, 18, 'O', 'caries', NULL),
  (3, 28, 'O', 'caries', NULL),
  (3, 26, 'O', 'obturado', NULL),
  (3, 27, 'O', 'obturado', NULL),
  (3, 36, 'M', 'obturado', NULL),
  (3, 37, 'O', 'obturado', NULL),
  (3, 11, 'O', 'fractura', 'Desgaste incisal por bruxismo'),
  (3, 21, 'O', 'fractura', 'Desgaste incisal por bruxismo'),
  (4, 54, 'O', 'caries', NULL),
  (4, 64, 'O', 'caries', NULL),
  (4, 75, 'O', 'caries', NULL),
  (4, 84, 'D', 'caries', NULL),
  (4, 74, 'O', 'obturado', NULL),
  (4, 51, 'T', 'ausente', 'Exfoliación natural'),
  (4, 61, 'T', 'ausente', 'Exfoliación natural'),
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
  (5, 36, 'T', 'implante', 'Implante con corona'),
  (5, 46, 'T', 'implante', 'Implante con corona'),
  (5, 14, 'T', 'corona', NULL),
  (5, 15, 'T', 'corona', NULL),
  (5, 24, 'T', 'corona', NULL),
  (5, 13, 'T', 'endodoncia', NULL),
  (5, 25, 'O', 'obturado', NULL),
  (5, 34, 'D', 'obturado', NULL),
  (5, 35, 'O', 'obturado', NULL),
  (5, 33, 'V', 'caries', 'Caries radicular'),
  (5, 47, 'T', 'extraccion', 'Extracción pendiente: coordinar con cardiología'),
  (6, 21, 'O', 'fractura', 'Fractura de borde incisal por golpe'),
  (6, 38, 'T', 'extraccion', 'Muela del juicio semirretenida'),
  (6, 48, 'T', 'extraccion', 'Muela del juicio semirretenida'),
  (6, 46, 'O', 'caries', NULL),
  (6, 36, 'O', 'obturado', NULL),
  (7, 14, 'O', 'caries', NULL),
  (7, 24, 'D', 'caries', NULL),
  (7, 25, 'M', 'caries', NULL),
  (7, 35, 'O', 'caries', NULL),
  (7, 37, 'O', 'caries', NULL),
  (7, 13, 'V', 'caries', 'Lesión cervical por erosión'),
  (7, 16, 'O', 'obturado', NULL),
  (7, 26, 'O', 'obturado', NULL),
  (7, 36, 'O', 'obturado', NULL),
  (7, 46, 'O', 'obturado', NULL),
  (8, 16, 'O', 'obturado', 'Amalgama antigua'),
  (8, 17, 'O', 'obturado', 'Amalgama con filtración'),
  (8, 26, 'O', 'obturado', 'Amalgama antigua'),
  (8, 27, 'O', 'obturado', 'Amalgama con filtración'),
  (8, 36, 'O', 'obturado', NULL),
  (8, 37, 'O', 'obturado', NULL),
  (8, 46, 'O', 'obturado', NULL),
  (8, 47, 'O', 'obturado', 'Amalgama con filtración'),
  (8, 15, 'T', 'corona', NULL),
  (8, 24, 'T', 'implante', NULL),
  (8, 18, 'O', 'caries', NULL),
  (8, 28, 'T', 'ausente', NULL);

INSERT INTO "Odontograma" ("ClienteId", "Diente", "Cara", "Estado", "Notas", "TrabajadorId", "FechaActualizacion")
SELECT c.cid, o.diente, o.cara, o.estado, o.notas, (SELECT MIN("Id") FROM "Trabajadores"), NOW()
FROM tmp_o o JOIN tmp_c c ON c.n = o.n;

/* 6. Historial: tratamientos completados con nota de consulta + próximas citas */
CREATE TEMP TABLE tmp_h (orden serial, n int, dias int, patron text, nota text, estado text) ON COMMIT DROP;
INSERT INTO tmp_h (n, dias, patron, nota, estado) VALUES
(1, -200, '%Limpieza%', 'Profilaxis y aplicación de flúor. Sin hallazgos; refuerzo de técnica de cepillado.', 'completada'),
  (1, -60, '%Resina%', 'Resina pequeña en 14 (mesial). Sin molestias postoperatorias.', 'completada'),
  (2, -150, '%Limpieza%', 'Eliminación de cálculo. Se indica seda dental y enjuague. Control en 3 meses.', 'completada'),
  (2, -75, '%Resina%', 'Obturación en 16 y 15. Glucosa controlada el día de la cita.', 'completada'),
  (3, -100, '%Resina%', 'Obturaciones en 26 y 27. Se recomienda guarda oclusal.', 'completada'),
  (3, -45, '%conducto%', 'Primera sesión de conductos en 46: apertura, limpieza y medicación intraconducto. Sin penicilina por alergia.', 'completada'),
  (4, -120, '%Limpieza%', 'Profilaxis infantil y enseñanza de cepillado con ayuda de los padres.', 'completada'),
  (4, -50, '%Resina%', 'Resina en 74. Se aplican selladores en molares de los 6 años.', 'completada'),
  (5, -260, '%Limpieza%', 'Limpieza y ajuste de prótesis inferior.', 'completada'),
  (5, -110, '%conducto%', 'Endodoncia en 13 sin complicaciones; se coordinó con cardiología.', 'completada'),
  (5, -40, '%Valoraci%', 'Revisión de implantes 36 y 46: estables, sin movilidad. Se programa extracción de 47.', 'completada'),
  (6, -60, '%Valoraci%', 'Valoración de terceros molares. Se solicita panorámica.', 'completada'),
  (6, -20, '%Resina%', 'Restauración provisional de borde incisal en 21 por fractura.', 'completada'),
  (7, -140, '%Limpieza%', 'Limpieza y control de erosión. Se recomienda crema remineralizante.', 'completada'),
  (7, -50, '%Resina%', 'Obturaciones en 24 y 25. Dieta con menos bebidas ácidas.', 'completada'),
  (8, -220, '%Limpieza%', 'Limpieza dental y revisión de amalgamas.', 'completada'),
  (8, -70, '%Resina%', 'Cambio de amalgama por resina en 16.', 'completada'),
  (1, 5, '%Limpieza%', NULL, 'confirmada'),
  (2, 3, '%Limpieza%', NULL, 'pendiente'),
  (4, 4, '%Resina%', NULL, 'pendiente'),
  (5, 7, '%Valoraci%', NULL, 'confirmada');

-- Servicio: el que coincide con el patrón (si no existe, otro). Doctor rotativo.
-- Hora única por fila (8:00 + 30 min); se omite si el doctor ya tiene una cita a esa hora.
INSERT INTO "Citas" ("ClienteId", "TrabajadorId", "ServicioId", "Fecha", "Hora", "Estado", "CostoBase", "DescuentoAplicado", "CostoExtra", "CostoTotal", "AgendadoPor")
SELECT c.cid, t."Id", s."Id", CURRENT_DATE + h.dias, TIME '08:00' + ((h.orden - 1) % 22) * INTERVAL '30 minutes',
       h.estado, s."Precio", 0, 0, s."Precio", 'demo-hist'
FROM tmp_h h
JOIN tmp_c c ON c.n = h.n
CROSS JOIN LATERAL (SELECT x."Id", x."Precio" FROM "Servicios" x
                    ORDER BY CASE WHEN x."Nombre" ILIKE h.patron THEN 0 ELSE 1 END,
                             (x."Id" + h.orden) % (SELECT COUNT(*) FROM "Servicios") LIMIT 1) s
CROSS JOIN LATERAL (SELECT x."Id" FROM (SELECT "Id", ROW_NUMBER() OVER (ORDER BY "Id") - 1 AS rn FROM "Trabajadores") x
                    WHERE x.rn = (h.orden + h.n) % (SELECT COUNT(*) FROM "Trabajadores")) t
WHERE NOT EXISTS (SELECT 1 FROM "Citas" k
                  WHERE k."TrabajadorId" = t."Id" AND k."Fecha" = CURRENT_DATE + h.dias
                    AND k."Hora" = TIME '08:00' + ((h.orden - 1) % 22) * INTERVAL '30 minutes' AND k."Estado" <> 'cancelada');

-- Nota de consulta ligada a cada cita completada
INSERT INTO "ConsultaRegistros" ("CitaId", "Observaciones", "Fecha")
SELECT ci."Id", h.nota, ci."Fecha"::timestamp
FROM tmp_h h JOIN tmp_c c ON c.n = h.n
JOIN "Citas" ci ON ci."ClienteId" = c.cid AND ci."AgendadoPor" = 'demo-hist' AND ci."Fecha" = CURRENT_DATE + h.dias
               AND ci."Hora" = TIME '08:00' + ((h.orden - 1) % 22) * INTERVAL '30 minutes'
WHERE h.estado = 'completada' AND h.nota IS NOT NULL;

/* 7. Resumen ------------------------------------------------------------- */
SELECT u."Nombre" || ' ' || u."Apellido" AS "Paciente",
       (SELECT COUNT(*) FROM "Odontograma"   x WHERE x."ClienteId" = c."Id") AS "RegistrosOdontograma",
       (SELECT COUNT(*) FROM "ExamenClinico" x WHERE x."ClienteId" = c."Id") AS "ExamenesClinicos",
       (SELECT COUNT(*) FROM "Citas" x WHERE x."ClienteId" = c."Id" AND x."Estado" = 'completada') AS "TratamientosCompletados",
       (SELECT COUNT(*) FROM "Citas" x WHERE x."ClienteId" = c."Id" AND x."Fecha" >= CURRENT_DATE AND x."Estado" IN ('pendiente','confirmada')) AS "CitasProximas",
       u."Email"
FROM tmp_c k JOIN "Clientes" c ON c."Id" = k.cid JOIN "Usuarios" u ON u."Id" = c."UsuarioId" ORDER BY k.n;

COMMIT;

/* ---------------------------------------------------------------------------
   Para quitar estos 8 pacientes y todo su expediente (quita los comentarios):

-- DELETE FROM "ConsultaFotos" WHERE "ConsultaRegistroId" IN (SELECT r."Id" FROM "ConsultaRegistros" r JOIN "Citas" ci ON ci."Id" = r."CitaId" JOIN "Clientes" c ON c."Id" = ci."ClienteId" JOIN "Usuarios" u ON u."Id" = c."UsuarioId" WHERE u."Email" LIKE '%@demo.dentissa.mx');
-- DELETE FROM "ConsultaRegistros" WHERE "CitaId" IN (SELECT ci."Id" FROM "Citas" ci JOIN "Clientes" c ON c."Id" = ci."ClienteId" JOIN "Usuarios" u ON u."Id" = c."UsuarioId" WHERE u."Email" LIKE '%@demo.dentissa.mx');
-- DELETE FROM "Notificaciones" WHERE "CitaId" IN (SELECT ci."Id" FROM "Citas" ci JOIN "Clientes" c ON c."Id" = ci."ClienteId" JOIN "Usuarios" u ON u."Id" = c."UsuarioId" WHERE u."Email" LIKE '%@demo.dentissa.mx');
-- DELETE FROM "Citas" WHERE "ClienteId" IN (SELECT c."Id" FROM "Clientes" c JOIN "Usuarios" u ON u."Id" = c."UsuarioId" WHERE u."Email" LIKE '%@demo.dentissa.mx');
-- DELETE FROM "Odontograma" WHERE "ClienteId" IN (SELECT c."Id" FROM "Clientes" c JOIN "Usuarios" u ON u."Id" = c."UsuarioId" WHERE u."Email" LIKE '%@demo.dentissa.mx');
-- DELETE FROM "ExamenClinico" WHERE "ClienteId" IN (SELECT c."Id" FROM "Clientes" c JOIN "Usuarios" u ON u."Id" = c."UsuarioId" WHERE u."Email" LIKE '%@demo.dentissa.mx');
-- DELETE FROM "ExamenMedico" WHERE "ClienteId" IN (SELECT c."Id" FROM "Clientes" c JOIN "Usuarios" u ON u."Id" = c."UsuarioId" WHERE u."Email" LIKE '%@demo.dentissa.mx');
-- DELETE FROM "Clientes" WHERE "UsuarioId" IN (SELECT "Id" FROM "Usuarios" WHERE "Email" LIKE '%@demo.dentissa.mx');
-- DELETE FROM "Usuarios" WHERE "Email" LIKE '%@demo.dentissa.mx';
   --------------------------------------------------------------------------- */
