const router = require("express").Router()
const db = require('../../db/conexion')

const fileUpload = require("express-fileupload");
const { guardarImagen } = require("../archivos");

const middleware = require("../middleware");
const perteneceAORG = require("../pertenece");


router.use(fileUpload({
    createParentPath: true,                  // crea uploads/publicaciones si no existe
    limits: { fileSize: 5 * 1024 * 1024 },   // máximo 5 MB
    abortOnLimit: true,                      // si pasa de 5 MB, responde 413 y corta
}));

//obtener publicaciones
router.get("/", (req, res, next) => {

    const { orden, limite } = req.query;

    let sql = "SELECT p.id_publicacion, p.titulo, p.descripcion, p.img_url, p.organizador_id,  p.fecha_creacion, o.nombre, o.portada FROM publicaciones p INNER JOIN organizaciones o ON p.organizador_id = o.id_org WHERE p.activo = 1 "
    const valores = [];

    if (orden === "nuevo") {
        sql += " ORDER BY fecha_creacion DESC"
    } else if (orden === "viejo") {
        sql += " ORDER BY fecha_creacion ASC"
    }

    if (limite) {
        const n = parseInt(limite);
        if (!Number.isNaN(n) && n > 0) {
            sql += " LIMIT ? "  ;
            valores.push(Math.min(n,50));
        }
    }



    db.query(sql, valores)
        .then(([rows]) => {
            res.status(200).json(rows)
            console.log("Se trajeron las publicaciones")
        })
        .catch((error) => {
            console.error(error);
            res.status(500).send("Ocurrio un error")
        })
})

//obtener publicaciones por id
router.get("/:id", (req, res, next) => {
    const { id } = req.params
    const sql = "SELECT * FROM publicaciones WHERE id_publicacion = ? "

    db.query(sql, [id])
        .then(([rows]) => {
            res.status(200).json(rows)
            console.log("Se trajeron las publicaciones")
        })
        .catch((error) => {
            console.error(error);
            res.status(500).send("Ocurrio un error")
        })
})

//obtener publicaciones por id de organizacion
router.get("/org/:id", (req, res, next) => {
    const { id } = req.params
    const sql = "SELECT * FROM publicaciones WHERE organizador_id = ? ORDER BY fecha_creacion DESC"

    db.query(sql, [id])
        .then(([rows]) => {
            res.status(200).json(rows)
            console.log(`Se trajeron las publicaciones de la organizacion N${id}`)
        })
        .catch((error) => {
            console.error(error);
            res.status(500).send("Ocurrio un error")
        })
})


//crear publicaciones con autorizacion
router.post("/crear", middleware, perteneceAORG(1), async (req, res, next) => {
    const { titulo, descripcion, img_url, organizador_id, activo } = req.body

  try {
        // Por defecto, la URL que escribió el usuario (puede venir vacía)
        let imgUrl = req.body.img_url || "";

        // Si subió un archivo, tiene prioridad sobre la URL
        if (req.files?.imagen) {
            imgUrl = await guardarImagen(req.files.imagen, "publicaciones");
        }

        const sql = "INSERT INTO publicaciones (titulo, descripcion, img_url, organizador_id, activo) VALUES (?, ?, ?, ? ,?)";
        await db.query(sql, [titulo, descripcion, imgUrl, organizador_id, activo]);

        res.status(201).send("Publicacion creada");
        console.log("Se creó una publicacion");
    } catch (error) {
        if (error.status) {
            return res.status(error.status).send(error.message);
        }
        console.error(error);
        res.status(500).send("Ocurrio un error");
    }
});


//eliminar organizacion
router.delete("/:id", middleware, (req, res, next) => {
    const { id } = req.params

    const sql = "UPDATE publicaciones SET activo = 0 WHERE id_publicacion= ?";

    db.query(sql, [id])
        .then(() => {
            res.status(201).send("Publicacion Eliminada")
            console.log("Se eliminó una publicacion")
        })
        .catch((error) => {
            console.error(error);
            res.status(500).send("Ocurrio un error")
        })

})

//actualizar organizacion
router.put("/:id", middleware, (req, res, next) => {
    const { id } = req.params;
    const { titulo, descripcion, img_url, organizador_id, activo } = req.body

    const sql = "UPDATE publicaciones SET titulo = ?, descripcion = ?, img_url = ?, organizador_id = ?, activo = ? WHERE id_publicacion = ?"

    db.query(sql, [titulo, descripcion, img_url, organizador_id, activo, id])
        .then(() => {
            res.status(201).send("Publicación actualizada")
            console.log("Se actualizó una publicacion")
        })
        .catch((error) => {
            console.error(error);
            res.status(500).send("Ocurrio un error")
        })
})



module.exports = router;