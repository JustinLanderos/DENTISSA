using backend.Entities;
using Microsoft.EntityFrameworkCore;

namespace backend.Repositories
{
    public class CitasRepository : ICitasRepository
    {
        private readonly DentissaDbContext _context;

        public CitasRepository(DentissaDbContext context)
        {
            _context = context;
        }

        public async Task<List<Cita>> GetAllAsync()
        {
            return await _context.Citas
                .Include(c => c.Cliente).ThenInclude(cl => cl.Usuario)
                .Include(c => c.Trabajador).ThenInclude(t => t.Usuario)
                .Include(c => c.Servicio)
                .Include(c => c.Oferta)
                .ToListAsync();
        }

        public async Task<Cita?> GetByIdAsync(int id)
        {
            return await _context.Citas
                .Include(c => c.Cliente).ThenInclude(cl => cl.Usuario)
                .Include(c => c.Trabajador).ThenInclude(t => t.Usuario)
                .Include(c => c.Servicio)
                .Include(c => c.Oferta)
                .FirstOrDefaultAsync(c => c.Id == id);
        }

        // Horario de atención: citas desde las 08:00 y hasta terminar a las 19:30, en bloques de 30 min.
        private const int Apertura = 8 * 60;
        private const int Cierre   = 19 * 60 + 30;
        private const int Bloque   = 30;

        private static int Minutos(TimeOnly h) => h.Hour * 60 + h.Minute;

        private async Task<int> DuracionAsync(int? servicioId)
        {
            if (servicioId == null) return Bloque;
            var s = await _context.Servicios.FindAsync(servicioId.Value);
            return Math.Max(Bloque, s?.Duracion ?? Bloque);
        }

        // Citas (inicio, fin) en minutos de un día; si se da trabajadorId solo las de ese doctor.
        private async Task<List<(int Id, int Ini, int Fin)>> IntervalosAsync(DateOnly fecha, int? trabajadorId)
        {
            var q = _context.Citas
                .Include(c => c.Servicio)
                .Where(c => c.Fecha == fecha && c.Estado != "cancelada");
            if (trabajadorId.HasValue) q = q.Where(c => c.TrabajadorId == trabajadorId.Value);

            var citas = await q.ToListAsync();
            return citas
                .Select(c => (c.Id, Minutos(c.Hora), Minutos(c.Hora) + Math.Max(Bloque, c.Servicio?.Duracion ?? Bloque)))
                .ToList();
        }

        public async Task<List<string>> GetHorariosDisponiblesAsync(DateOnly fecha, int? trabajadorId = null, int? servicioId = null)
        {
            var dur = await DuracionAsync(servicioId);
            var ocupados = await IntervalosAsync(fecha, trabajadorId);

            var ahora = DateTime.Now;
            var esHoy = fecha == DateOnly.FromDateTime(ahora);
            var minutosAhora = ahora.Hour * 60 + ahora.Minute;

            var libres = new List<string>();
            for (int m = Apertura; m + dur <= Cierre; m += Bloque)
            {
                if (esHoy && m <= minutosAhora) continue;
                var fin = m + dur;
                if (ocupados.Any(o => m < o.Fin && o.Ini < fin)) continue;
                libres.Add($"{m / 60:00}:{m % 60:00}");
            }
            return libres;
        }

        public async Task<bool> TrabajadorOcupadoAsync(int trabajadorId, DateOnly fecha, TimeOnly hora, int? excluirId = null, int? servicioId = null)
        {
            var dur = await DuracionAsync(servicioId);
            var ini = Minutos(hora);
            var fin = ini + dur;
            var ocupados = await IntervalosAsync(fecha, trabajadorId);
            return ocupados.Any(o => (excluirId == null || o.Id != excluirId) && ini < o.Fin && o.Ini < fin);
        }

        public async Task<Cita> CreateAsync(Cita cita)
        {
            _context.Citas.Add(cita);
            await _context.SaveChangesAsync();
            return cita;
        }

        public async Task UpdateAsync(Cita cita)
        {
            _context.Citas.Update(cita);
            await _context.SaveChangesAsync();
        }

        public async Task DeleteAsync(Cita cita)
        {
            _context.Citas.Remove(cita);
            await _context.SaveChangesAsync();
        }

        public async Task<Oferta?> GetOfertaActivaAsync(int servicioId)
        {
            return await _context.Ofertas.FirstOrDefaultAsync(o =>
                o.ServicioId  == servicioId &&
                o.Activa      == true       &&
                o.FechaInicio <= DateTime.Now &&
                o.FechaFin    >= DateTime.Now);
        }

        public async Task<Servicio?> GetServicioAsync(int servicioId)
        {
            return await _context.Servicios.FindAsync(servicioId);
        }

        public async Task<List<Cliente>> GetClientesAsync()
        {
            return await _context.Clientes
                .Include(c => c.Usuario)
                .ToListAsync();
        }

        public async Task<List<Trabajadore>> GetTrabajadoresAsync()
        {
            return await _context.Trabajadores
                .Include(t => t.Usuario)
                .Include(t => t.TrabajadorServicios)
                .ToListAsync();
        }

        public async Task<List<Servicio>> GetServiciosAsync()
        {
            return await _context.Servicios
                .Include(s => s.Oferta)
                .Where(s => s.Disponible == true)
                .ToListAsync();
        }

        // Busca por UsuarioId (por si se necesita)
        public async Task<Cliente?> GetClientePorUsuarioIdAsync(int usuarioId)
        {
            return await _context.Clientes
                .FirstOrDefaultAsync(c => c.UsuarioId == usuarioId);
        }

        // ✅ Busca directamente por el Id de la tabla Clientes
        public async Task<Cliente?> GetClienteByIdAsync(int clienteId)
        {
            return await _context.Clientes
                .FirstOrDefaultAsync(c => c.Id == clienteId);
        }
    }
}