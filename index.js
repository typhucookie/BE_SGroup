import express from "express";

const app = express();

app.get("/", (req, res) => {
    res.send("<a href='/a'>About me</a>");
})

app.get("/a", (req, res) => {
    res.send("<h1>About me</h1><p>Đây là trang About.</p><a href='/'>Về trang chủ</a>");
})

app.listen(3000, () => {
    console.log("Sever is running on port 300")
})