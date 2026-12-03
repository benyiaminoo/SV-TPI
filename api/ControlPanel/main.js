const router = require("express").Router()
const db = require('../../db/conexion')

const middleware = require("../middleware");
const {perteneceAORG} = require("../pertenece");

//total recaudado
router.get("/recaudado/:id", middleware, (req, res, next) => {
    const { id } = req.params
    const sql = `
        SELECT SUM(d.cantidad * d.precio_unitario) AS total_recaudado
        FROM detalle_compras d
        JOIN entradas e ON e.id_entrada = d.entrada_id
        JOIN eventos ev ON ev.id_evento = e.evento_id
        WHERE ev.organizacion_id = ?;`

    db.query(sql, [id])
        .then(([rows]) => {
            res.status(200).json(rows)
            console.log(`Se trajo el total recaudado de la org ${id}`)
        })
        .catch((error) => {
            console.error(error);
            res.status(500).send("Ocurrio un error")
        })
})

// Eventos de la organización con entradas vendidas por evento
router.get("/entradas/:orgId/eventos",middleware,perteneceAORG(), async (req, res) => {
        try {
            const sql = `
                SELECT
                    ev.id_evento,
                    ev.nombre,
                    ev.fecha,
                    ev.hora,
                    ev.capacidad,
                    ev.imagen,
                    COALESCE(SUM(dc.cantidad), 0) AS entradas_vendidas
                FROM eventos ev
                LEFT JOIN entradas en
                    ON en.evento_id = ev.id_evento
                LEFT JOIN detalle_compras dc
                    ON dc.entrada_id = en.id_entrada
                WHERE ev.organizacion_id = ?
                    AND ev.activo = 1
                GROUP BY
                    ev.id_evento,
                    ev.nombre,
                    ev.fecha,
                    ev.hora,
                    ev.capacidad,
                    ev.imagen
                ORDER BY ev.fecha ASC
            `;

            const [eventos] = await db.query(sql, [req.org.id]);
            return res.status(200).json(eventos);
        } catch (error) {
            console.error(error);
            return res.status(500).send("No se pudieron cargar los eventos");
        }
    }
);

// Total de entradas vendidas por la organización
router.get("/entradas/:orgId",middleware,perteneceAORG(), async (req, res) => {
        try {
            const sql = `
                SELECT COALESCE(SUM(dc.cantidad), 0) AS entradas_vendidas
                FROM eventos ev
                JOIN entradas en
                    ON en.evento_id = ev.id_evento
                JOIN detalle_compras dc
                    ON dc.entrada_id = en.id_entrada
                WHERE ev.organizacion_id = ?
            `;

            const [filas] = await db.query(sql, [req.org.id]);
            return res.status(200).json(filas[0]);
        } catch (error) {
            console.error(error);
            return res.status(500).send("No se pudo obtener el total de entradas");
        }
    }
);

//total rrpp
router.get("/RRPP/:id", middleware, (req, res, next) => {
    const { id } = req.params
    const sql = `
        SELECT COUNT(*) AS total_rrpp
        FROM usuariosOrganizaciones 
        WHERE rol_id = 2 AND organizacion_id = ?`

    db.query(sql, [id])
        .then(([rows]) => {
            res.status(200).json(rows)
            console.log(`Se trajo el total de RRPP's de la org ${id}`)
        })
        .catch((error) => {
            console.error(error);
            res.status(500).send("Ocurrio un error")
        })
})






module.exports = router;