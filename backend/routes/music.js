const express = require("express");
const multer = require("multer");
const path = require("path");
const { v4: uuidv4 } = require("uuid");
const QRCode = require("qrcode");
const router = express.Router();
const deviceAuth = require("../middleware/deviceAuth");
const db = require("../config/db");
const verifyToken = require("../middleware/auth");


const FRONTEND_URL =
process.env.FRONTEND_URL ||
"http://localhost:5173";

// ============================================
// MULTER STORAGE
// ============================================

const storage = multer.diskStorage({

    destination: (req, file, cb) => {

        if (file.fieldname === "music") {

            cb(null, "uploads/music");

        }

        else if (file.fieldname === "cover") {

            cb(null, "uploads/covers");

        }

    },

    filename: (req, file, cb) => {

        const filename =
            Date.now() +
            "-" +
            Math.round(Math.random() * 1000000) +
            path.extname(file.originalname);

        cb(null, filename);

    }

});

const upload = multer({
    storage
});

// ============================================
// ADMIN UPLOAD MUSIC
// ============================================

router.post(

    "/upload",

    verifyToken,

    upload.fields([
        {
            name: "music",
            maxCount: 1
        },
        {
            name: "cover",
            maxCount: 1
        }
    ]),


    async (req, res) => {

        try {


            const {

                title,
                artist,

            } = req.body;



            const uploadedBy = req.user.id;



            // ==============================
            // VALIDATION
            // ==============================

            if (!title || !artist) {

                return res.status(400).json({

                    success:false,
                    message:"Title and Artist are required."

                });

            }



            if (!req.files || !req.files.music) {

                return res.status(400).json({

                    success:false,
                    message:"Music file is required."

                });

            }



            // ==============================
            // FILE PATHS
            // ==============================


            const musicFile =

                "uploads/music/" +
                req.files.music[0].filename;



            let coverImage = null;



            if (req.files.cover) {


                coverImage =

                    "uploads/covers/" +
                    req.files.cover[0].filename;


            }





            // ==============================
            // INSERT MUSIC
            // ==============================


            const [musicResult] = await db.query(

                `
                INSERT INTO music
                (
                    title,
                    artist,
                    music_file,
                    cover_image,
                    uploaded_by
                )

                VALUES
                (
                    ?,?,?,?,?
                )
                `,


                [

                    title,

                    artist,

                    musicFile,

                    coverImage,

                    uploadedBy

                ]

            );



            const musicId = musicResult.insertId;





            // ==============================
            // BARCODE GENERATION
            // ADD HERE LATER
            // ==============================






            // ==============================
            // SUCCESS RESPONSE
            // ==============================


            return res.status(201).json({

                success:true,

                message:"Music uploaded successfully.",

                musicId:musicId,


                data:{

                    title,

                    artist,

                    musicFile,

                    coverImage

                }

            });



        }


        catch(err){


            console.log("UPLOAD ERROR:",err);



            return res.status(500).json({

                success:false,

                message:"Server error during music upload."

            });


        }


    }

);

router.get(
    "/all",
    verifyToken,

    async(req,res)=>{

        try{


            const [music] =
            await db.query(
                `
                SELECT
                id,
                title,
                artist,
                music_file,
                cover_image

                FROM music

                ORDER BY id DESC
                `
            );



            res.json({

                success:true,

                music:music

            });



        }
        catch(err){


            console.log(err);


            res.status(500).json({

                success:false,

                message:"Failed loading music"

            });


        }


    }

);


router.get(
            "/my-music",
            deviceAuth,
            async(req,res)=>{

            try{


            const [music] = await db.query(
            `
            SELECT 
            id,
            title,
            artist,
            music_file,
            cover_image

            FROM music

            ORDER BY id DESC
            `
            );



            res.json({

            success:true,

            music

            });


            }
            catch(error){

            console.log(error);


            res.status(500).json({

            success:false,

            message:"Failed to load music"

            });


            }


            });


// ============================================
// GET ALL MUSIC
// ============================================

router.get("/", async (req, res) => {
  try {
    const [music] = await db.query(`
      SELECT
        id,
        title,
        artist,
        music_file,
        cover_image
      FROM music
      ORDER BY id ASC
    `);

    res.json({
      success: true,
      music
    });

  } catch (err) {
    console.log(err);

    res.status(500).json({
      success: false,
      message: "Failed to load music"
    });
  }
});
// ============================================
// GET SINGLE MUSIC
// ============================================

router.get("/:id", async (req, res) => {
  try {

    const [rows] = await db.query(
      `
      SELECT
        id,
        title,
        artist,
        music_file,
        cover_image
      FROM music
      WHERE id=?
      `,
      [req.params.id]
    );

    if (rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Music not found"
      });
    }

    res.json({
      success: true,
      music: rows[0]
    });

  } catch (err) {
    console.log(err);

    res.status(500).json({
      success: false,
      message: "Server Error"
    });
  }
});
// =====================================
// UPDATE MUSIC
// =====================================

router.put(
    "/:id",

    verifyToken,


    upload.fields([
        {
            name:"music",
            maxCount:1
        },
        {
            name:"cover",
            maxCount:1
        }
    ]),


    async(req,res)=>{


        try{


            const id = req.params.id;


            const {
                title,
                artist
            } = req.body;



            let musicFile = null;

            let coverImage = null;




            // Check new music file

            if(
                req.files &&
                req.files.music
            ){

                musicFile =
                "uploads/music/" +
                req.files.music[0].filename;

            }




            // Check new cover image

            if(
                req.files &&
                req.files.cover
            ){

                coverImage =
                "uploads/covers/" +
                req.files.cover[0].filename;

            }






            let query = `

            UPDATE music

            SET

            title=?,

            artist=?

            `;



            let values=[

                title,

                artist

            ];







            if(musicFile){


                query += `,

                music_file=?

                `;


                values.push(
                    musicFile
                );

            }






            if(coverImage){


                query += `,

                cover_image=?

                `;


                values.push(
                    coverImage
                );

            }






            query += `

            WHERE id=?

            `;



            values.push(id);







            const [result] = await db.query(

                query,

                values

            );






            if(result.affectedRows===0){


                return res.status(404).json({

                    success:false,

                    message:
                    "Music not found"

                });


            }







            return res.json({

                success:true,

                message:
                "Music updated successfully"

            });




        }


        catch(err){


            console.log(
                "UPDATE ERROR:",
                err
            );



            return res.status(500).json({

                success:false,

                message:
                err.message

            });


        }


    }

);

// =====================================
// DELETE MUSIC
// =====================================


router.delete(

    "/:id",

    verifyToken,


    async(req,res)=>{


        try{


            const musicId =
                req.params.id;



            // Check music exists

            const [music] =
                await db.query(

                "SELECT * FROM music WHERE id=?",

                [musicId]

            );



            if(music.length===0){


                return res.status(404).json({

                    success:false,

                    message:"Music not found."

                });


            }





            await db.query(

                "DELETE FROM music WHERE id=?",

                [musicId]

            );





            return res.json({

                success:true,

                message:
                "Music deleted successfully."

            });




        }


        catch(err){


            console.log(
                "DELETE ERROR:",
                err
            );



            return res.status(500).json({

                success:false,

                message:
                "Server error."

            });


        }


    }

);
module.exports = router;