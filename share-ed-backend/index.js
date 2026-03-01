require("dotenv").config();
const express = require("express");
const cors = require("cors");
const cookieParser = require("cookie-parser");
const http = require("http");
const { Server } = require("socket.io");

const userRouter = require("./routers/routers");

const app = express();
const PORT = process.env.PORT;
const BASE_URL = process.env.BASE_URL;


app.use(
  cors({
    origin: [BASE_URL],
    methods: ["GET", "POST", "PUT", "DELETE"],
    allowedHeaders: ["Content-Type", "Authorization", "x-access-token"],
    credentials: true,
  }),
);
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(cookieParser());

//routers
app.use("/api/v1/user", userRouter);

// // Socket.io
// const onlineUsers = new Map();
// io.on("connection", (socket) => {
//   socket.on("user:online", (data) => {
//     if (data?.userId) {
//       onlineUsers.set(socket.id, data.userId);
//       io.emit("users:online", Array.from(onlineUsers.values()));
//     }
//   });
//   socket.on("disconnect", () => {
//     onlineUsers.delete(socket.id);
//     io.emit("users:online", Array.from(onlineUsers.values()));
//   });
// });

app.listen(PORT, () => {
  console.log("Server is running on http://localhost:" + PORT);
});
