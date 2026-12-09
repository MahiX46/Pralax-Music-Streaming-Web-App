require("dotenv").config();
const express = require("express");
const cors = require("cors");
const cookieParser = require("cookie-parser");
const helmet = require("helmet");
const path = require("path");
const fs = require("fs");
const connectDatabase = require("./config/database");
const { ensureAdmin } = require("./controllers/authController");

const app = express();

const PORT = Number(process.env.PORT) || 3000;
const allowedOrigins = [
    ...(process.env.FRONTEND_ORIGIN || "http://localhost:5173")
        .split(",")
        .map((origin) => origin.trim()),
    "https://pralax-music-streaming-web-app.vercel.app",
];
app.set("trust proxy", 1);
app.set("query parser", "simple");


// =====================================
// MIDDLEWARE
// =====================================

app.use(cors({
    origin(origin, callback) {
        const localDevOrigin = process.env.NODE_ENV !== "production" &&
            /^https?:\/\/(localhost|127\.0\.0\.1):\d+$/.test(origin || "");
        if (!origin || allowedOrigins.includes(origin) || localDevOrigin) return callback(null, true);
        return callback(new Error("Origin is not allowed by CORS"));
    },
    credentials: true,
}));

app.use(helmet({ crossOriginResourcePolicy: { policy: "cross-origin" } }));
app.use(express.json({ limit: "32kb", inflate: false }));
app.use(cookieParser());

app.use("/api/auth", require("./routes/authRoutes"));
app.use("/api/library", require("./routes/libraryRoutes"));
app.use("/api/admin", require("./routes/adminRoutes"));

const publicApiBase = (req) =>
    (process.env.PUBLIC_API_URL || `${req.protocol}://${req.get("host")}`).replace(/\/$/, "");


// =====================================
// MUSIC FOLDER LOCATION
// =====================================

const musicFolder = process.env.MUSIC_DIR || path.join(__dirname, "../music");


// =====================================
// MAKE MUSIC FILES ACCESSIBLE
// =====================================

app.use(
    "/music",
    express.static(musicFolder)
);


// =====================================
// HOME ROUTE
// =====================================

app.get("/", (req, res) => {

    res.json({

        message:
            "Pralax Backend is running 🎵"

    });

});


// =====================================
// GET ALL SONGS
// =====================================

app.get(
    "/api/songs",
    async (req, res) => {

        try {

            // Prefer the checked-in catalog when songs are hosted externally.
            // This lets the API serve the same metadata in deployments where
            // the local music folder is not included.
            const catalogPath = path.join(__dirname, "data", "songs.json");

            if (fs.existsSync(catalogPath)) {
                const catalog = JSON.parse(fs.readFileSync(catalogPath, "utf8"));

                if (Array.isArray(catalog)) {
                    return res.json(catalog);
                }
            }

            const musicMetadata =
                await import(
                    "music-metadata"
                );


            // Read files from music folder

            const files =
                fs.readdirSync(
                    musicFolder
                );


            // Keep only audio files

            const audioFiles =
                files.filter(
                    function (file) {

                        const extension =
                            path
                                .extname(file)
                                .toLowerCase();


                        return [

                            ".mp3",
                            ".m4a",
                            ".wav",
                            ".flac"

                        ].includes(
                            extension
                        );

                    }
                );


            const songs = [];


            // Read every song

            for (
                let i = 0;
                i < audioFiles.length;
                i++
            ) {

                const file =
                    audioFiles[i];


                const fullPath =
                    path.join(
                        musicFolder,
                        file
                    );


                try {

                    // Read MP3 metadata

                    const metadata =
                        await musicMetadata
                            .parseFile(
                                fullPath
                            );


                    // Song information

                    const song = {

                        id:
                            i + 1,


                        title:
                            metadata
                                .common
                                .title
                            ||
                            path
                                .parse(file)
                                .name,


                        artist:
                            metadata
                                .common
                                .artist
                            ||
                            "Unknown Artist",


                        album:
                            metadata
                                .common
                                .album
                            ||
                            "Unknown Album",


                        filename:
                            file,


                        audio:
                            `${publicApiBase(req)}/music/${encodeURIComponent(file)}`,


                        cover:
                            `${publicApiBase(req)}/api/cover/${encodeURIComponent(file)}`

                    };


                    songs.push(
                        song
                    );

                }

                catch (metadataError) {

                    console.log(
                        "Could not read metadata:",
                        file
                    );


                    songs.push({

                        id:
                            i + 1,


                        title:
                            path
                                .parse(file)
                                .name,


                        artist:
                            "Unknown Artist",


                        album:
                            "Unknown Album",


                        filename:
                            file,


                        audio:
                            `${publicApiBase(req)}/music/${encodeURIComponent(file)}`,


                        cover:
                            `${publicApiBase(req)}/api/cover/${encodeURIComponent(file)}`

                    });

                }

            }


            // Send songs to frontend

            res.json(
                songs
            );

        }

        catch (error) {

            console.error(
                "Song API error:",
                error
            );


            res
                .status(500)
                .json({

                    message:
                        "Unable to load songs",

                    error:
                        error.message

                });

        }

    }
);


// =====================================
// GET EMBEDDED COVER IMAGE
// =====================================

app.get(
    "/api/cover/:filename",
    async (req, res) => {

        try {

            const musicMetadata =
                await import(
                    "music-metadata"
                );


            const filename =
                req.params.filename;


            const fullPath =
                path.join(
                    musicFolder,
                    filename
                );


            // Check file exists

            if (
                !fs.existsSync(
                    fullPath
                )
            ) {

                return res
                    .status(404)
                    .send(
                        "Song not found"
                    );

            }


            // Read metadata

            const metadata =
                await musicMetadata
                    .parseFile(
                        fullPath
                    );


            // Embedded pictures

            const pictures =
                metadata
                    .common
                    .picture;


            // No image inside MP3

            if (
                !pictures ||
                pictures.length === 0
            ) {

                return res
                    .status(404)
                    .send(
                        "No embedded cover"
                    );

            }


            const picture =
                pictures[0];


            // Tell browser image type

            res.set(
                "Content-Type",
                picture.format
            );


            // Send actual image

            res.send(
                picture.data
            );

        }

        catch (error) {

            console.error(
                "Cover error:",
                error
            );


            res
                .status(500)
                .send(
                    "Unable to load cover"
                );

        }

    }
);


// =====================================
// START SERVER
// =====================================

async function startServer() {
    try {
        const connected = await connectDatabase();
        if (connected) await ensureAdmin();
    } catch (error) {
        console.error("MongoDB setup failed:", error.message);
        console.error("Music APIs will start; account APIs will return a connection error.");
    }

    app.listen(PORT, () => {
        console.log("=================================");
        console.log("🎵 PRALAX BACKEND STARTED");
        console.log(`http://localhost:${PORT}`);
        console.log(`http://localhost:${PORT}/api/songs`);
        console.log("=================================");
    });
}

startServer();
