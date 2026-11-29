using backend.Entities;

namespace backend.Repositories
{
    public interface ICitasRepository
    {
        Task<List<Cita>>          GetAllAsync();
        Task<Cita?>               GetByIdAsync(int id);
        Task<List<string>>        GetHorariosDisponiblesAsync(DateOnly fecha, int? trabajadorId = null, int? servicioId = null);
        Task<bool>                TrabajadorOcupadoAsync(int trabajadorId, DateOnly fecha, TimeOnly hora, int? excluirId = null, int? servicioId = null);
        Task<Cita>                CreateAsync(Cita cita);
        Task                      UpdateAsync(Cita cita);
        Task                      DeleteAsync(Cita cita);
        Task<Oferta?>             GetOfertaActivaAsync(int servicioId);
        Task<Servicio?>           GetServicioAsync(int servicioId);
        Task<List<Cliente>>       GetClientesAsync();
        Task<List<Trabajadore>>   GetTrabajadoresAsync();
        Task<List<Servicio>>      GetServiciosAsync();
        Task<Cliente?>            GetClientePorUsuarioIdAsync(int usuarioId); // busca por UsuarioId
        Task<Cliente?>            GetClienteByIdAsync(int clienteId);         // ✅ busca por Id de Clientes
    }
}