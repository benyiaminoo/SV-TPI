const path = require("path");
const crypto = require("crypto");

const EXTENSIONES_PERMITIDAS = [".jpg", ".jpeg", ".png", ".webp"];

// Carpeta física donde se guardan: la carpeta uploads/ en la raíz del proyecto
const CARPETA_UPLOADS = path.join(__dirname, "..", "uploads");

function crearError(status, mensaje) {
    const error = new Error(mensaje);
    error.status = status;
    return error;
}

// Valida y guarda una imagen. Devuelve la URL pública para guardar en la base.
async function guardarImagen(archivo, subcarpeta) {
    // Si mandaron varios archivos con el mismo nombre, llega un arreglo
    if (Array.isArray(archivo)) {
        throw crearError(400, "Subí una sola imagen");
    }

    const extension = path.extname(archivo.name).toLowerCase();

    if (!EXTENSIONES_PERMITIDAS.includes(extension) || !archivo.mimetype.startsWith("image/")) {
        throw crearError(400, "El archivo tiene que ser una imagen (jpg, png, webp o gif)");
    }

    // Nombre nuevo, único: nunca se usa el nombre que mandó el usuario
    const nombreFinal = `${Date.now()}-${crypto.randomUUID()}${extension}`;
    const rutaGuardado = path.join(CARPETA_UPLOADS, subcarpeta, nombreFinal);

    await archivo.mv(rutaGuardado);

    return `${process.env.URL_BASE}/archivos/${subcarpeta}/${nombreFinal}`;
}

module.exports = { guardarImagen };