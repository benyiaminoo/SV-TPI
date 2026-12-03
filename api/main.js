const router = require("express").Router();
const comprasRouter = require("./compras/main");
const usuariosRouter = require('./usuarios/main');
const LoginRouter = require('./usuarios/login');
const organizacionRouter = require('./organizacion/main');
const publicacionRouter = require('./publicaciones/main');
const eventosRouter = require("./eventos/main");
const membresiaRouter = require("./membresia/main");
const entradasRouter = require("./entradas/main")
const CPRouter = require("./ControlPanel/main")
const ticketsRouter = require("./tickets/main");
const adminRouter = require("./admin/main");

router.use("/usuarios", usuariosRouter);
router.use("/org", organizacionRouter);
router.use("/login", LoginRouter);
router.use("/publicaciones", publicacionRouter);
router.use("/eventos/:eventoId/entradas", entradasRouter);
router.use("/eventos", eventosRouter);
router.use("/membresia", membresiaRouter);
router.use("/compras", comprasRouter);
router.use("/controlPanel", CPRouter)
router.use("/tickets", ticketsRouter);
router.use("/admin", adminRouter);

router.get("/", (req, res, next) => {
    res.send("Endpoint de API");
})

module.exports = router;