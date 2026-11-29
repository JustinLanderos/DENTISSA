import { authFetch, API_URL } from "./authService";

// Convierte cualquier respuesta del backend en datos o en un Error con mensaje legible
async function parse(res) {
  const text = await res.text();
  let data = null;
  try { data = text ? JSON.parse(text) : null; } catch { data = text; }

  if (!res.ok) {
    let msg = null;
    if (data && typeof data === "object") {
      msg = data.mensaje || (data.errors && Object.values(data.errors).flat()[0]) || data.title;
    } else if (typeof data === "string" && data) {
      msg = data;
    }
    if (!msg) {
      msg = res.status === 403 ? "No tienes permiso para esta acción"
          : res.status === 404 ? "No se encontró lo que buscas"
          : "Ocurrió un error. Intenta de nuevo.";
    }
    throw new Error(msg);
  }
  return data;
}

const body = (b) => (b === undefined ? undefined : JSON.stringify(b));

export const api = {
  get:   (p)    => authFetch(API_URL + p).then(parse),
  post:  (p, b) => authFetch(API_URL + p, { method: "POST",  body: body(b) }).then(parse),
  put:   (p, b) => authFetch(API_URL + p, { method: "PUT",   body: body(b) }).then(parse),
  patch: (p, b) => authFetch(API_URL + p, { method: "PATCH", body: body(b) }).then(parse),
  del:   (p)    => authFetch(API_URL + p, { method: "DELETE" }).then(parse),
};

// Catálogos públicos (no requieren sesión)
export const pub = {
  get: (p) => fetch(API_URL + p).then(parse),
};
