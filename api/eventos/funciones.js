const db = require("../../db/conexion");

async function desactivarEventosVencidos() {
    try {
        await db.query(`
            UPDATE eventos
            SET activo = 0
            WHERE activo = 1
              AND fecha <= CURDATE()
        `);
    } catch (error) {
        console.error("No se pudieron actualizar los eventos vencidos:", error);
    }
}

module.exports = desactivarEventosVencidos;

