const router = require("express").Router();
const db = require("../../db/conexion");
const middleware = require("../middleware");

router.get("/mias", middleware, async (req, res) => {
    try {
        const sql = `
            SELECT
                t.id_ticket,
                t.codigo,
                t.estado,
                en.nombre AS tipo_entrada,
                ev.id_evento,
                ev.nombre AS evento,
                ev.imagen AS imagen_evento,
                ev.fecha,
                ev.hora,
                ev.lugar,
                org.nombre AS organizador,
                c.id_compra,
                c.fecha AS fecha_compra,
                mp.nombre AS metodo_pago
            FROM tickets t
            JOIN detalle_compras dc
                ON dc.id = t.detalle_id
            JOIN compras c
                ON c.id_compra = dc.compra_id
            JOIN entradas en
                ON en.id_entrada = dc.entrada_id
            JOIN eventos ev
                ON ev.id_evento = en.evento_id
            JOIN organizaciones org
                ON org.id_org = ev.organizacion_id
            JOIN metodosPagos mp
                ON mp.id_metodo = c.metodopago_id
            WHERE t.usuario_id = ?
            ORDER BY c.fecha DESC, t.id_ticket DESC
        `;

        const [tickets] = await db.query(sql, [req.user.id]);
        return res.status(200).json(tickets);
    } catch (error) {
        console.error(error);
        return res.status(500).send("No se pudieron cargar tus tickets");
    }
});

module.exports = router;