const router = require("express").Router();
const db = require("../../db/conexion");
const middleware = require("../middleware");
const perteneceAEvento = require("../perteneceAEvento");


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



// GET /api/tickets/evento/:eventoId/gestion
router.get(
    "/evento/:eventoId/gestion",
    middleware,
    perteneceAEvento(),
    async (req, res) => {
        try {
            const eventoId = req.params.eventoId;

            const [eventos] = await db.query(
                `SELECT id_evento, nombre, imagen, fecha, hora, lugar, capacidad
                 FROM eventos
                 WHERE id_evento = ?`,
                [eventoId]
            );

            if (eventos.length === 0) {
                return res.status(404).send("Evento no encontrado");
            }

            const [entradas] = await db.query(
                `SELECT id_entrada, nombre, precio, cantidad
                 FROM entradas
                 WHERE evento_id = ?
                 ORDER BY id_entrada`,
                [eventoId]
            );

            const [tickets] = await db.query(
                `SELECT
                    t.id_ticket,
                    t.codigo,
                    t.estado,
                    en.nombre AS tipo_entrada,
                    c.fecha AS fecha_venta,
                    COALESCE(
                        CONCAT(u.nombre, ' ', u.apellido),
                        'Venta presencial'
                    ) AS comprador,
                    mp.nombre AS metodo_pago
                 FROM tickets t
                 JOIN detalle_compras dc ON dc.id = t.detalle_id
                 JOIN compras c ON c.id_compra = dc.compra_id
                 JOIN entradas en ON en.id_entrada = dc.entrada_id
                 LEFT JOIN usuarios u ON u.id_usuario = t.usuario_id
                 JOIN metodosPagos mp ON mp.id_metodo = c.metodopago_id
                 WHERE en.evento_id = ?
                 ORDER BY t.id_ticket DESC`,
                [eventoId]
            );

            const [resumenFilas] = await db.query(
                `SELECT
                    COUNT(*) AS vendidas,
                    COALESCE(SUM(t.estado = 'usado'), 0) AS utilizadas,
                    COALESCE(SUM(t.estado = 'cancelado'), 0) AS canceladas
                 FROM tickets t
                 JOIN detalle_compras dc ON dc.id = t.detalle_id
                 JOIN entradas en ON en.id_entrada = dc.entrada_id
                 WHERE en.evento_id = ?`,
                [eventoId]
            );

            const [ingresoFilas] = await db.query(
                `SELECT COALESCE(SUM(dc.subtotal), 0) AS ingresos
                 FROM detalle_compras dc
                 JOIN entradas en ON en.id_entrada = dc.entrada_id
                 WHERE en.evento_id = ?`,
                [eventoId]
            );

            const disponibles = entradas.reduce(
                (total, entrada) => total + Number(entrada.cantidad),
                0
            );

            return res.status(200).json({
                evento: eventos[0],
                entradas,
                tickets,
                resumen: {
                    vendidas: Number(resumenFilas[0].vendidas),
                    disponibles,
                    utilizadas: Number(resumenFilas[0].utilizadas),
                    canceladas: Number(resumenFilas[0].canceladas),
                    ingresos: Number(ingresoFilas[0].ingresos),
                },
            });
        } catch (error) {
            console.error(error);
            return res.status(500).send("No se pudo cargar la caja del evento");
        }
    }
);

// PATCH /api/tickets/evento/:eventoId/validar
router.patch(
    "/evento/:eventoId/validar",
    middleware,
    perteneceAEvento(),
    async (req, res) => {
        const codigo = String(req.body.codigo || "").trim();

        if (!codigo) {
            return res.status(400).send("Ingresa el código del ticket");
        }

        try {
            const [resultado] = await db.query(
                `UPDATE tickets t
                 JOIN detalle_compras dc ON dc.id = t.detalle_id
                 JOIN entradas en ON en.id_entrada = dc.entrada_id
                 SET t.estado = 'usado'
                 WHERE t.codigo = ?
                   AND en.evento_id = ?
                   AND t.estado = 'valido'`,
                [codigo, req.params.eventoId]
            );

            if (resultado.affectedRows === 0) {
                return res.status(404).send(
                    "Ticket inválido, ya utilizado o de otro evento"
                );
            }

            return res.status(200).json({
                mensaje: "Ticket validado",
                estado: "usado",
            });
        } catch (error) {
            console.error(error);
            return res.status(500).send("No se pudo validar el ticket");
        }
    }
);

module.exports = router;
