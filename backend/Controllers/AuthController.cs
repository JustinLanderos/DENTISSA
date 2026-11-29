using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using backend.DTOs;
using backend.Services;
using System.Security.Claims;

namespace backend.Controllers
{
    [ApiController]
    [Route("api/auth")]
    public class AuthController : ControllerBase
    {
        private readonly IAuthService _authService;
        private readonly IConfiguration _config;

        public AuthController(IAuthService authService, IConfiguration config)
        {
            _authService = authService;
            _config = config;
        }

        [HttpPost("register")]
        public async Task<IActionResult> Register([FromBody] RegisterDto registerDto)
        {
            if (!ModelState.IsValid)
                return BadRequest(ModelState);

            try
            {
                var usuario = await _authService.RegisterAsync(registerDto);
                return Ok(usuario);
            }
            catch (InvalidOperationException ex)
            {
                return BadRequest(ex.Message);
            }
        }

        [HttpPost("login")]
        public async Task<IActionResult> Login([FromBody] LoginDto loginDto)
        {
            if (!ModelState.IsValid)
                return BadRequest(ModelState);

            try
            {
                var response = await _authService.LoginAsync(loginDto);
                return ConCookies(response);
            }
            catch (UnauthorizedAccessException ex)
            {
                return Unauthorized(ex.Message);
            }
        }

        // El refresh token viaja en una cookie HttpOnly (el body queda como alternativa para Swagger/pruebas)
        [HttpPost("refresh")]
        public async Task<IActionResult> Refresh([FromBody(EmptyBodyBehavior = Microsoft.AspNetCore.Mvc.ModelBinding.EmptyBodyBehavior.Allow)] RefreshTokenDto? refreshTokenDto)
        {
            var token = Request.Cookies[CookieRefresh];
            if (string.IsNullOrEmpty(token)) token = refreshTokenDto?.RefreshToken;
            if (string.IsNullOrEmpty(token)) return Unauthorized("Sin sesión");

            try
            {
                var response = await _authService.RefreshTokenAsync(token);
                return ConCookies(response);
            }
            catch (UnauthorizedAccessException ex)
            {
                BorrarCookies();
                return Unauthorized(ex.Message);
            }
        }

        [HttpPost("logout")]
        [AllowAnonymous]
        public async Task<IActionResult> Logout()
        {
            var userIdClaim = User.FindFirst(ClaimTypes.NameIdentifier)?.Value;
            if (userIdClaim != null) await _authService.RevokeTokenAsync(int.Parse(userIdClaim));
            BorrarCookies();
            return Ok(new { mensaje = "Sesión cerrada correctamente" });
        }

        [HttpPost("change-password")]
        [Authorize]
        public async Task<IActionResult> ChangePassword([FromBody] ChangePasswordDto dto)
        {
            if (!ModelState.IsValid)
                return BadRequest(ModelState);

            var userIdClaim = User.FindFirst(ClaimTypes.NameIdentifier)?.Value;
            if (userIdClaim == null) return Unauthorized();

            try
            {
                await _authService.ChangePasswordAsync(int.Parse(userIdClaim), dto);
                return Ok(new { mensaje = "Contraseña actualizada" });
            }
            catch (UnauthorizedAccessException ex) { return BadRequest(new { mensaje = ex.Message }); }
            catch (InvalidOperationException ex)   { return BadRequest(new { mensaje = ex.Message }); }
        }

        // ── Cookies de sesión ────────────────────────────────
        private const string CookieAcceso = "dentissa_at";
        private const string CookieRefresh = "dentissa_rt";

        private CookieOptions Opciones(DateTimeOffset expira, string path) => new()
        {
            HttpOnly = true,                 // JavaScript no puede leerla (protege contra XSS)
            Secure = Request.IsHttps,        // en producción llega por HTTPS (ver ForwardedHeaders)
            SameSite = SameSiteMode.Lax,     // no se envía en POST de otros sitios (protege contra CSRF)
            Path = path,
            Expires = expira
        };

        private IActionResult ConCookies(AuthResponseDto r)
        {
            var refreshDays = int.Parse(_config["JwtSettings:RefreshTokenExpirationDays"] ?? "7");
            var expira = DateTime.SpecifyKind(r.AccessTokenExpiration ?? DateTime.UtcNow.AddMinutes(60), DateTimeKind.Utc);
            Response.Cookies.Append(CookieAcceso, r.AccessToken, Opciones(new DateTimeOffset(expira), "/"));
            Response.Cookies.Append(CookieRefresh, r.RefreshToken, Opciones(DateTimeOffset.UtcNow.AddDays(refreshDays), "/api/auth"));
            // Los tokens ya no se devuelven en el cuerpo: solo lo que la interfaz necesita
            return Ok(new { accessTokenExpiration = r.AccessTokenExpiration, usuario = r.Usuario });
        }

        private void BorrarCookies()
        {
            Response.Cookies.Delete(CookieAcceso, new CookieOptions { Path = "/" });
            Response.Cookies.Delete(CookieRefresh, new CookieOptions { Path = "/api/auth" });
        }
    }
}
