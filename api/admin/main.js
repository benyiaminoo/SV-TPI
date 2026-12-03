const router = require("express").Router();
const db = require("../../db/conexion");
const middleware = require("../middleware");
const permitirRoles = require("../permisos");
// Protege todas las rutas de este router.

router.use(middleware, permitirRoles("admin"));


router.get("/contenido", middleware, async (req, res) => {
    try {
        const [eventos] = await db.query(
            `SELECT id_evento, nombre, fecha, lugar, activo
             FROM eventos
             ORDER BY fecha DESC`
        );

        const [publicaciones] = await db.query(
            `SELECT id_publicacion, titulo, fecha_creacion, activo
             FROM publicaciones
             ORDER BY fecha_creacion DESC`
        );

        return res.status(200).json({ eventos, publicaciones });
    } catch (error) {
        console.error(error);
        return res.status(500).send("No se pudo cargar el contenido");
    }
});

router.delete("/eventos/:id", middleware, async (req, res) => {
    try {
        const [resultado] = await db.query(
            "UPDATE eventos SET activo = 0 WHERE id_evento = ?",
            [req.params.id]
        );

        if (resultado.affectedRows === 0) {
            return res.status(404).send("Evento no encontrado");
        }

        return res.status(200).send("Evento desactivado");
    } catch (error) {
        console.error(error);
        return res.status(500).send("No se pudo desactivar el evento");
    }
});

router.delete(
    "/publicaciones/:id",
    middleware,
    async (req, res) => {
        try {
            const [resultado] = await db.query(
                "UPDATE publicaciones SET activo = 0 WHERE id_publicacion = ?",
                [req.params.id]
            );

            if (resultado.affectedRows === 0) {
                return res.status(404).send("Publicación no encontrada");
            }

            return res.status(200).send("Publicación desactivada");
        } catch (error) {
            console.error(error);
            return res.status(500).send("No se pudo desactivar la publicación");
        }
    }
);

module.exports = router;