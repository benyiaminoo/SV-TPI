const router = require("express").Router()
const db = require('../../db/conexion')

const fileUpload = require("express-fileupload");
const { guardarImagen } = require("../archivos");

const middleware = require("../middleware");
const {perteneceAORG} = require("../pertenece");


router.use(fileUpload({
    createParentPath: true,                  // crea uploads/publicaciones si no existe
    limits: { fileSize: 5 * 1024 * 1024 },   // máximo 5 MB
    abortOnLimit: true,                      // si pasa de 5 MB, responde 413 y corta
}));

//obtener publicaciones
router.get("/", (req, res, next) => {

    const { orden, limite } = req.query;

    let sql = "SELECT p.id_publicacion, p.titulo, p.descripcion, p.img_url, p.organizador_id,  p.fecha_creacion, o.nombre, o.portada FROM publicaciones p INNER JOIN organizaciones o ON p.organizador_id = o.id_org WHERE p.activo = 1 ORDER BY fecha_creacion DESC"
    const valores = [];


    if (orden === "viejo") {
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
router.post("/crear", middleware, perteneceAORG(1), async (req, res) => {
    const { titulo, descripcion, activo = 1 } = req.body;

    try {
        let imgUrl = typeof req.body.img_url === "string"
            ? req.body.img_url.trim()
            : "";

        // Si se subió un archivo, tiene prioridad sobre la URL.
        if (req.files?.imagen) {
            imgUrl = await guardarImagen(req.files.imagen, "publicaciones");
        }

        const sql = `
            INSERT INTO publicaciones
                (titulo, descripcion, img_url, organizador_id, activo)
            VALUES (?, ?, ?, ?, ?)
        `;

        await db.query(sql, [titulo, descripcion, imgUrl, req.org.id, activo]);

        return res.status(201).send("Publicación creada");
    } catch (error) {
        console.error(error);
        return res.status(500).send("Ocurrió un error");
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

//actualizar publicacion
router.put("/:id", middleware, perteneceAORG(1), async (req, res) => {
    const { id } = req.params;
    const { titulo, descripcion } = req.body;

    try {
        let imgUrl = typeof req.body.img_url === "string"
            ? req.body.img_url.trim()
            : "";

        if (req.files?.imagen) {
            imgUrl = await guardarImagen(req.files.imagen, "publicaciones");
        }

        // Si no llega imagen nueva, se conserva la actual
        const sql = `
            UPDATE publicaciones
            SET titulo = ?, descripcion = ?, img_url = COALESCE(NULLIF(?, ''), img_url)
            WHERE id_publicacion = ? AND organizador_id = ?
        `;

        const [resultado] = await db.query(sql, [titulo, descripcion, imgUrl, id, req.org.id]);

        if (resultado.affectedRows === 0) {
            return res.status(404).send("Publicación no encontrada");
        }

        return res.status(200).send("Publicación actualizada");
    } catch (error) {
        console.error(error);
        return res.status(500).send("Ocurrió un error");
    }
});


module.exports = router;