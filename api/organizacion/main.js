const router = require("express").Router()
const db = require('../../db/conexion');
const esSocio = require("../esSocio");

const {perteneceAORG, noEsDueno} = require("../pertenece")


const middleware = require("../middleware")

const ROL_DUENO = 1;
const ROLES_ASIGNABLES = [2];

const fileUpload = require("express-fileupload");
const { guardarImagen } = require("../archivos");

router.use(fileUpload({
    createParentPath: true,                  // crea uploads/publicaciones si no existe
    limits: { fileSize: 5 * 1024 * 1024 },   // máximo 5 MB
    abortOnLimit: true,                      // si pasa de 5 MB, responde 413 y corta
}));


//obtener organizaciones
router.get("/", (req, res, next) => {

    const sql = "SELECT * FROM organizaciones"

    db.query(sql)
        .then(([rows]) => {
            res.status(200).json(rows)
            console.log("Se trajeron a las organizaciones")
        })
        .catch((error) => {
            console.error(error);
            res.status(500).send("Ocurrio un error")
        })
})

router.put(
    "/mias/:orgId",
    middleware,
    perteneceAORG(ROL_DUENO),
    async (req, res) => {
        const { nombre, ubicacion } = req.body;

        if (!nombre?.trim() || !ubicacion?.trim()) {
            return res.status(400).send(
                "El nombre y la ubicación son obligatorios"
            );
        }

        try {
            const [organizaciones] = await db.query(
                "SELECT portada FROM organizaciones WHERE id_org = ?",
                [req.org.id]
            );

            if (organizaciones.length === 0) {
                return res.status(404).send("Organización no encontrada");
            }

            // Si no subieron una imagen nueva, se conserva la existente.
            let portada = organizaciones[0].portada || "";

            if (req.files?.portada) {
                portada = await guardarImagen(
                    req.files.portada,
                    "organizaciones"
                );
            }

            await db.query(
                `UPDATE organizaciones
                 SET nombre = ?, ubicacion = ?, portada = ?
                 WHERE id_org = ?`,
                [
                    nombre.trim(),
                    ubicacion.trim(),
                    portada,
                    req.org.id,
                ]
            );

            return res.status(200).json({
                mensaje: "Organización actualizada",
                portada,
            });
        } catch (error) {
            if (error.status) {
                return res.status(error.status).send(error.message);
            }

            console.error(error);
            return res.status(500).send(
                "No se pudo actualizar la organización"
            );
        }
    }
);
// Listar el personal (sin el dueño). Solo el dueño.
router.get("/:orgId/miembros", middleware, perteneceAORG(ROL_DUENO), (req, res) => {
    const sql = `
        SELECT
            usuarios.id_usuario,
            usuarios.nombre,
            usuarios.apellido,
            usuarios.email,
            usuariosOrganizaciones.rol_id
        FROM usuariosOrganizaciones
        JOIN usuarios
            ON usuarios.id_usuario = usuariosOrganizaciones.usuario_id
        WHERE usuariosOrganizaciones.organizacion_id = ?
            AND usuariosOrganizaciones.rol_id <> ?
            AND usuarios.activo = 1
        ORDER BY usuarios.nombre`;

    db.query(sql, [req.org.id, ROL_DUENO])
        .then(([filas]) => res.status(200).json(filas))
        .catch((error) => {
            console.error(error);
            res.status(500).send("Ocurrio un error");
        });
});

// Agregar a alguien del personal por correo. Solo el dueño.
router.post("/:orgId/miembros", middleware, perteneceAORG(ROL_DUENO), async (req, res) => {
    const { email, rol_id } = req.body;
    const rolId = Number(rol_id);

    if (typeof email !== "string" || !email.trim() || !ROLES_ASIGNABLES.includes(rolId)) {
        return res.status(400).send("Faltan datos o el rol no es válido");
    }

    try {
        const [usuarios] = await db.query(
            "SELECT id_usuario FROM usuarios WHERE email = ? AND activo = 1",
            [email.trim()]
        );

        if (usuarios.length === 0) {
            return res.status(404).send("No existe un usuario registrado con ese correo");
        }

        await db.query(
            "INSERT INTO usuariosOrganizaciones (usuario_id, organizacion_id, rol_id) VALUES (?, ?, ?)",
            [usuarios[0].id_usuario, req.org.id, rolId]
        );

        res.status(201).send("Miembro agregado");
    } catch (error) {
        if (error.code === "ER_DUP_ENTRY") {
            return res.status(409).send("Ese usuario ya pertenece a la organización");
        }
        console.error(error);
        res.status(500).send("Ocurrio un error");
    }
});

// Organizaciones a las que pertenece el usuario logueado
router.get("/mias", middleware, (req, res) => {
    console.log("usuario del token:", req.user);
    const sql = `
        SELECT
            organizaciones.id_org,
            organizaciones.nombre,
            organizaciones.ubicacion,
            organizaciones.creacion,
            organizaciones.portada,
            usuariosOrganizaciones.rol_id
        FROM usuariosOrganizaciones
        JOIN organizaciones
            ON organizaciones.id_org = usuariosOrganizaciones.organizacion_id
        WHERE usuariosOrganizaciones.usuario_id = ?
            AND organizaciones.activo = 1`;

    db.query(sql, [req.user.id])
        .then(([filas]) => res.status(200).json(filas))
        .catch((error) => {
            console.error(error);
            res.status(500).send("Ocurrio un error");
        });
});

//Obtener ORGS por id usuario
router.get("/user", middleware, (req, res, next) => {

    const usuarioId = req.user.id; //token

    const sql = "SELECT o.id_org, o.nombre, o.ubicacion, o.portada FROM organizaciones o INNER JOIN usuariosOrganizaciones u ON o.id_org = u.organizacion_id WHERE u.usuario_id = ?"


    db.query(sql, [usuarioId])
        .then(([rows]) => {
            res.status(200).json(rows)
            console.log("Se trajo a la organizacion DEL TOUKEN PADRE")
        })
        .catch((error) => {
            console.error(error);
            res.status(500).send("Ocurrio un error")
        })
})


router.get("/mias/:orgId", middleware, perteneceAORG(), async (req, res, nex) => {

    try {
        const [filas] = await db.query(
            `SELECT id_org, nombre, ubicacion, creacion, portada
         FROM organizaciones
         WHERE id_org = ?`,
            [req.org.id]
        )

        if (filas.length === 0) {
            return res.status(404).send("Organización no encontrada");
        }
        res.status(200).json(filas[0]);
    } catch (error) {
        console.error(error);
        res.status(500).send("Ocurrió un error");
    }
})


//obtener organizacion por id
router.get("/:id", (req, res, next) => {
    const { id } = req.params
    const sql = "SELECT * FROM organizaciones WHERE id_org = ?"

    db.query(sql, [id])
        .then(([rows]) => {
            res.status(200).json(rows)
            console.log("Se trajo a la organizacion")
        })
        .catch((error) => {
            console.error(error);
            res.status(500).send("Ocurrio un error")
        })
})



//crear org con autorizacion
router.post("/crear", middleware, esSocio, noEsDueno, async (req, res) => {
    console.log("LLEGÓ A /crear");

    const { nombre, ubicacion } = req.body;
    const creacion = new Date().toISOString().split("T")[0];
    const usuarioId = req.user.id;

    const conexion = await db.getConnection();

    try {
        // Si subió un archivo, se guarda y devuelve la URL (si no, queda vacía)
        let portada = "";
        if (req.files?.portada) {
            portada = await guardarImagen(req.files.portada, "organizaciones");
        }

        await conexion.beginTransaction();

        const [resultado] = await conexion.query(
            "INSERT INTO organizaciones (nombre, ubicacion, creacion, portada) VALUES (?, ?, ?, ?)",
            [nombre, ubicacion, creacion, portada]
        );
        const organizacionId = resultado.insertId;

        await conexion.query(
            "INSERT INTO usuariosOrganizaciones (usuario_id, organizacion_id, rol_id) VALUES (?, ?, ?)",
            [usuarioId, organizacionId, ROL_DUENO]
        );

        await conexion.commit();
        res.status(201).json({ id_organizacion: organizacionId, nombre });
    } catch (error) {
        await conexion.rollback();
        if (error.status) {
            return res.status(error.status).send(error.message);
        }
        console.error(error);
        res.status(500).send("Ocurrio un error");
    } finally {
        conexion.release();
    }
});


//eliminar organizacion
router.delete("/:id", middleware, (req, res, next) => {
    const { id } = req.params

    const sql = "UPDATE organizaciones SET activo = 0 WHERE id_org = ?";

    db.query(sql, [id])
        .then(() => {
            res.status(201).send("Organización Eliminada")
            console.log("Se eliminó una organizacion")
        })
        .catch((error) => {
            console.error(error);
            res.status(500).send("Ocurrio un error")
        })

})

module.exports = router;