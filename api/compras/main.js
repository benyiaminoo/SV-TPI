const router = require("express").Router();
const db = require("../../db/conexion");
const middleware = require("../middleware");
const {
    validarCompra,
    crearCompra,
    descontarStock,
    crearDetalle,
    crearTickets,
    guardarTotal,
} = require("./funciones");

// Registra una compra de prueba y devuelve sus tickets para mostrarlos al cliente.
router.post("/", middleware, async (req, res) => {
    const usuarioId = req.user.id;
    const conexion = await db.getConnection();

    try {
        const { metodoPagoId, items } = validarCompra(req.body);

        await conexion.beginTransaction();

        const compra = await crearCompra(conexion, usuarioId, metodoPagoId);
        let total = 0;

        for (const item of items) {
            const precio = await descontarStock(conexion, item.entradaId, item.cantidad);
            const detalleId = await crearDetalle(
                conexion,
                compra.id,
                item.entradaId,
                item.cantidad,
                precio
            );
            await crearTickets(conexion, detalleId, usuarioId, item.cantidad);
            total += precio * item.cantidad;
        }

        await guardarTotal(conexion, compra.id, total);

        const [tickets] = await conexion.query(
            `SELECT
                t.id_ticket,
                t.codigo,
                t.estado,
                en.nombre AS tipo_entrada,
                ev.id_evento,
                ev.nombre AS evento,
                ev.imagen AS imagen_evento,
                ev.fecha,
                ev.hora,
                ev.lugar
             FROM tickets t
             JOIN detalle_compras dc ON dc.id = t.detalle_id
             JOIN entradas en ON en.id_entrada = dc.entrada_id
             JOIN eventos ev ON ev.id_evento = en.evento_id
             WHERE dc.compra_id = ?
             ORDER BY t.id_ticket`,
            [compra.id]
        );

        await conexion.commit();
        return res.status(201).json({
            id_compra: compra.id,
            codigo: compra.codigo,
            total,
            tickets,
        });
    } catch (error) {
        await conexion.rollback();

        if (error.status) {
            return res.status(error.status).send(error.message);
        }
        if (error.code === "ER_NO_REFERENCED_ROW_2") {
            return res.status(400).send("Método de pago inválido");
        }

        console.error(error);
        return res.status(500).send("Ocurrió un error");
    } finally {
        conexion.release();
    }
});

module.exports = router;
