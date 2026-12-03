const router = require("express").Router()
const db = require('../../db/conexion')

const middleware = require("../middleware")
const {perteneceAORG} = require("../pertenece")

const fileUpload = require("express-fileupload");
const { guardarImagen } = require("../archivos");
const permitirRoles = require("../permisos");

router.use(fileUpload({
    createParentPath: true,                  // crea uploads/publicaciones si no existe
    limits: { fileSize: 5 * 1024 * 1024 },   // máximo 5 MB
    abortOnLimit: true,                      // si pasa de 5 MB, responde 413 y corta
}));


//obtener eventos
router.get("/", (req, res, next) => {

    const { orden, limite } = req.query;


    let sql = "SELECT * FROM eventos WHERE activo = 1"
    const valores = [];

    if (orden === "nuevo") {
        sql += " ORDER BY fecha DESC"
    } else if (orden === "viejo") {
        sql += " ORDER BY fecha ASC"
    }

    if (limite) {
        const n = parseInt(limite);
        if (!Number.isNaN(n) && n > 0) {
            sql += " LIMIT ?";
            valores.push(Math.min(n, 50));
        }
    }

    db.query(sql, valores)
        .then(([rows]) => {
            res.status(200).json(rows)
            console.log("Se trajeron los eventos")
        })
        .catch((error) => {
            console.error(error);
            res.status(500).send("Ocurrio un error")
        })
})

// obtener eventos destacados
router.get("/destacados", async (req, res) => {
    try {
        const [rows] = await db.query(
            `SELECT ev.*,
                    COALESCE(SUM(d.cantidad), 0) AS entradas_vendidas
             FROM eventos ev
             LEFT JOIN entradas e ON e.evento_id = ev.id_evento
             LEFT JOIN detalle_compras d ON d.entrada_id = e.id_entrada
             WHERE ev.fecha >= CURDATE()
             GROUP BY ev.id_evento
             HAVING entradas_vendidas < ev.capacidad
             ORDER BY entradas_vendidas DESC
             LIMIT 5
             `
        );
        res.status(200).json(rows);
    } catch (error) {
        console.error(error);
        res.status(500).send("Ocurrio un error");
    }
});

//obtener eventos por id
router.get("/:id", (req, res, next) => {
    const { id } = req.params
    const sql = "SELECT * FROM eventos WHERE id_evento = ? "

    db.query(sql, [id])
        .then(([rows]) => {
            res.status(200).json(rows)
            console.log("Se trajo al evento")
        })
        .catch((error) => {
            console.error(error);
            res.status(500).send("Ocurrio un error")
        })
})

//obtener eventos por id de organizacion
router.get("/org/:id", (req, res, next) => {
    const { id } = req.params
    const sql = "SELECT * FROM eventos WHERE organizacion_id = ? AND activo = 1 ORDER BY fecha ASC"

    db.query(sql, [id])
        .then(([rows]) => {
            res.status(200).json(rows)
            console.log("Se trajeron los eventos")
        })
        .catch((error) => {
            console.error(error);
            res.status(500).send("Ocurrio un error")
        })
})

//cuenta la cantidad d eventos jaj
router.get("/count/:id", (req, res, next) => {
    const { id } = req.params
    const sql = "SELECT COUNT(*) AS total_eventos FROM eventos WHERE organizacion_id = ? AND activo = 1 ORDER BY fecha ASC"

    db.query(sql, [id])
        .then(([rows]) => {
            res.status(200).json(rows[0])
            console.log("Se trajeron los eventos")
        })
        .catch((error) => {
            console.error(error);
            res.status(500).send("Ocurrio un error")
        })
})


router.get(
    "/org/:orgId/archivados",
    middleware,
    perteneceAORG(),
    async (req, res) => {
        try {
            const [eventos] = await db.query(
                `SELECT *
                 FROM eventos
                 WHERE organizacion_id = ?
                   AND activo = 0
                 ORDER BY fecha DESC`,
                [req.org.id]
            );

            return res.status(200).json(eventos);
        } catch (error) {
            console.error(error);
            return res.status(500).send("No se pudieron cargar los eventos finalizados");
        }
    }
);



//crear eventos con autorizacion
router.post("/crear", middleware, perteneceAORG(1), async (req, res, next) => {
    const { nombre, fecha, capacidad, imagen, lugar, hora, descripcion } = req.body

    try {
        // Por defecto, la URL que escribió el usuario (puede venir vacía)
        let imgUrl = req.body.imagen || "";

        // Si subió un archivo, tiene prioridad sobre la URL
        if (req.files?.imagen) {
            imgUrl = await guardarImagen(req.files.imagen, "eventos");
        }

        const sql = "INSERT INTO eventos (nombre, organizacion_id, fecha, capacidad, imagen, lugar, hora, descripcion) VALUES (?, ?, ?, ?, ?, ?, ?, ?)";
        const [resultado] = await db.query(sql, [nombre, req.org.id, fecha, capacidad, imgUrl, lugar, hora, descripcion])

        res.status(201).json({ id_evento: resultado.insertId });
        console.log("Se creó un evento");
    } catch (error) {
        if (error.status) {
            return res.status(error.status).send(error.message);
        }
        console.error(error);
        res.status(500).send("Ocurrio un error");
    }
});

//eliminar evento
router.delete("/:orgId/:id", middleware, perteneceAORG(1), async (req, res) => {
    try {
        await db.query(
            "UPDATE eventos SET activo = 0 WHERE id_evento = ? AND organizacion_id = ?",
            [req.params.id, req.org.id]
        );
        res.status(200).send("Evento eliminado");
    } catch (error) {
        console.error(error);
        res.status(500).send("Ocurrio un error");
    }
});

router.put(
    "/org/:orgId/:id",
    middleware,
    perteneceAORG(1),
    async (req, res) => {
        const { nombre, descripcion, fecha, hora, lugar, capacidad } = req.body;
        const capacidadNumero = Number(capacidad);

        if (
            !nombre?.trim() ||
            !fecha ||
            !hora ||
            !lugar?.trim() ||
            !Number.isInteger(capacidadNumero) ||
            capacidadNumero < 1
        ) {
            return res.status(400).send("Revisa los datos del evento");
        }

        try {
            let imagen = "";

            if (req.files?.imagen) {
                imagen = await guardarImagen(req.files.imagen, "eventos");
            }

            const [resultado] = await db.query(
                `UPDATE eventos
                 SET nombre = ?,
                     descripcion = ?,
                     fecha = ?,
                     hora = ?,
                     lugar = ?,
                     capacidad = ?,
                     imagen = COALESCE(NULLIF(?, ''), imagen)
                 WHERE id_evento = ?
                   AND organizacion_id = ?`,
                [
                    nombre.trim(),
                    descripcion?.trim() || "",
                    fecha,
                    hora,
                    lugar.trim(),
                    capacidadNumero,
                    imagen,
                    req.params.id,
                    req.org.id,
                ]
            );

            if (resultado.affectedRows === 0) {
                return res.status(404).send("Evento no encontrado");
            }

            return res.status(200).json({ mensaje: "Evento actualizado" });
        } catch (error) {
            console.error(error);
            return res.status(500).send("No se pudo actualizar el evento");
        }
    }
);

module.exports = router;