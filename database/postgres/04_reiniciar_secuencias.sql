/* =====================================================================
   DENTISSA (PostgreSQL) - Ejecutar DESPUÉS de importar datos con ids propios
   (por ejemplo, copiados desde SQL Server). Ajusta los contadores de Id para
   que los registros nuevos no choquen con los importados.
   ===================================================================== */
DO $$
DECLARE r record;
BEGIN
  FOR r IN SELECT table_name FROM information_schema.columns
           WHERE table_schema = 'public' AND column_name = 'Id' AND is_identity = 'YES'
  LOOP
    EXECUTE format(
      'SELECT setval(pg_get_serial_sequence(%L, ''Id''), COALESCE(MAX("Id"), 1), MAX("Id") IS NOT NULL) FROM %I',
      '"' || r.table_name || '"', r.table_name);
  END LOOP;
END $$;
