using System.Web;

namespace backend.Data;

/// <summary>
/// Neon entrega la conexión como URL (postgresql://usuario:clave@host/base?sslmode=require).
/// Npgsql espera pares clave=valor; este método acepta ambos formatos.
/// </summary>
public static class ConexionPostgres
{
    public static string Resolver(string? valor)
    {
        if (string.IsNullOrWhiteSpace(valor))
            throw new InvalidOperationException("Falta ConnectionStrings:DefaultConnection (variable ConnectionStrings__DefaultConnection).");

        valor = valor.Trim();
        if (!valor.StartsWith("postgres://", StringComparison.OrdinalIgnoreCase) &&
            !valor.StartsWith("postgresql://", StringComparison.OrdinalIgnoreCase))
            return valor;

        var uri = new Uri(valor);
        var userInfo = uri.UserInfo.Split(':', 2);
        var usuario = HttpUtility.UrlDecode(userInfo[0]);
        var clave = userInfo.Length > 1 ? HttpUtility.UrlDecode(userInfo[1]) : "";
        var baseDatos = uri.AbsolutePath.Trim('/');
        var puerto = uri.Port > 0 ? uri.Port : 5432;

        // Neon exige TLS; Timeout holgado porque la base gratuita se "duerme" y tarda en despertar
        return $"Host={uri.Host};Port={puerto};Database={baseDatos};Username={usuario};Password={clave};" +
               "SSL Mode=Require;Timeout=30;Command Timeout=30;Keepalive=30";
    }
}
