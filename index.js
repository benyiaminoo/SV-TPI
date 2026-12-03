require('dotenv').config();
const cors = require("cors")
const express = require('express');
const path = require("path");
const apiRouter = require("./api/main")

const {PORT} = process.env; 

const app = express();

app.use(cors());
app.use(express.json());

// Todo lo que esté en la carpeta uploads/ se puede pedir por URL
app.use("/archivos", express.static(path.join(__dirname, "uploads")));

app.use("/api", apiRouter)

app.get('/', function(req,res,next){
    console.log("Ingreso a /");
    res.send("primer proyecto")

})

app.listen(PORT, function(error){
    if (error) {
        console.error(error)
        proccess.exit(1);
    }
    
    console.log(`Servidor escuchando en puerto ${PORT} `);

})