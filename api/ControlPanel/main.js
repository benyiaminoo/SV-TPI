const router = require("express").Router()
const db = require('../../db/conexion')

const middleware = require("../middleware");
const perteneceAORG = require("../pertenece");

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

//total entradas
router.get("/entradas/:id", middleware, (req, res, next) => {
    const { id } = req.params
    const sql = `
        SELECT SUM(d.cantidad) AS entradas_vendidas
        FROM detalle_compras d
        JOIN entradas e ON e.id_entrada = d.entrada_id
        JOIN eventos ev ON ev.id_evento = e.evento_id
        WHERE ev.organizacion_id = ?;`

    db.query(sql, [id])
        .then(([rows]) => {
            res.status(200).json(rows)
            console.log(`Se trajo el total de entradas de la org ${id}`)
        })
        .catch((error) => {
            console.error(error);
            res.status(500).send("Ocurrio un error")
        })
})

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