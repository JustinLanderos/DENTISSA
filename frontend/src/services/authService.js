// Servicio centralizado para manejar autenticación y tokens.
// En desarrollo, Vite redirige /api al backend (ver vite.config.js).
// Para apuntar a otro servidor define VITE_API_URL (p. ej. https://mi-servidor/api).
export const API_URL = import.meta.env.VITE_API_URL || "/api";

// La sesión real vive en cookies HttpOnly que pone el servidor (JavaScript no puede leerlas).
// Aquí solo se guarda lo que la interfaz necesita: el usuario y cuándo vence el acceso.
export const saveSession = (authResponse) => {
  localStorage.setItem("tokenExpiration", authResponse.accessTokenExpiration);
  localStorage.setItem("usuario", JSON.stringify(authResponse.usuario));
};

// Obtener usuario guardado
export const getUsuario = () => {
  try {
    const u = localStorage.getItem("usuario");
    return u ? JSON.parse(u) : null;
  } catch {
    return null;
  }
};

// Limpiar sesión
export const clearSession = () => {
  // limpieza de versiones anteriores que guardaban tokens en el navegador
  localStorage.removeItem("accessToken");
  localStorage.removeItem("refreshToken");
  localStorage.removeItem("tokenExpiration");
  localStorage.removeItem("usuario");
};

// Verificar si el access token está expirado
const isTokenExpired = () => {
  const expiration = localStorage.getItem("tokenExpiration");
  if (!expiration) return true;
  // El backend manda la hora en UTC sin "Z": se interpreta como UTC
  const iso = /[zZ]|[+-]\d\d:\d\d$/.test(expiration) ? expiration : expiration + "Z";
  return new Date(iso) <= new Date();
};

// Renovar el acceso: el navegador envía solo la cookie del refresh token
let refreshing = null;
const refreshAccessToken = () => {
  if (refreshing) return refreshing; // evita renovar varias veces en paralelo

  refreshing = (async () => {
    try {
      const response = await fetch(`${API_URL}/auth/refresh`, { method: "POST", credentials: "include" });
      if (!response.ok) {
        clearSession();
        return false;
      }
      saveSession(await response.json());
      return true;
    } catch {
      clearSession();
      return false;
    } finally {
      refreshing = null;
    }
  })();
  return refreshing;
};

// Fetch autenticado: renueva la sesión automáticamente si el acceso venció
export const authFetch = async (url, options = {}) => {
  const enviar = () => fetch(url, {
    ...options,
    credentials: "include",
    headers: { "Content-Type": "application/json", ...options.headers },
  });

  if (isTokenExpired() && !(await refreshAccessToken())) {
    window.dispatchEvent(new Event("session-expired"));
    throw new Error("Tu sesión expiró. Inicia sesión de nuevo.");
  }

  let res = await enviar();
  // Si el servidor dice 401 (p. ej. reloj desfasado), un intento de renovación y se repite una vez
  if (res.status === 401 && (await refreshAccessToken())) res = await enviar();
  if (res.status === 401) window.dispatchEvent(new Event("session-expired"));
  return res;
};

// Login
export const login = async (email, password) => {
  const response = await fetch(`${API_URL}/auth/login`, {
    method: "POST",
    credentials: "include",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, password }),
  });

  if (!response.ok) throw new Error("Correo o contraseña incorrectos");

  const data = await response.json();
  saveSession(data);
  return data.usuario;
};

// Registro público: SIEMPRE crea un paciente (el rol lo decide el servidor)
export const register = async ({ nombre, apellido, email, telefono, password, curp, sexo, fechaNacimiento }) => {
  const response = await fetch(`${API_URL}/auth/register`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      nombre,
      apellido,
      email,
      telefono: telefono || null,
      password,
      curp: curp || null,
      sexo: sexo || null,
      fechaNacimiento: fechaNacimiento || null,
    }),
  });

  if (!response.ok) {
    const text = await response.text();
    let msg = text;
    try {
      const j = JSON.parse(text);
      msg = j.mensaje || (j.errors && Object.values(j.errors).flat()[0]) || j.title || text;
    } catch { /* texto plano */ }
    throw new Error(msg || "No se pudo crear la cuenta");
  }
  return await response.json();
};

// Logout
export const logout = async () => {
  try {
    await authFetch(`${API_URL}/auth/logout`, { method: "POST" });
  } catch { /* si falla igual se limpia la sesión local */ }
  clearSession();
};

// Ruta de inicio según el rol
export const homeFor = (rol) => (rol === "cliente" ? "/portal" : rol ? "/panel" : "/");

// Actualiza el usuario guardado (p. ej. tras editar el nombre en el perfil)
export const saveUsuario = (usuario) => localStorage.setItem("usuario", JSON.stringify(usuario));
