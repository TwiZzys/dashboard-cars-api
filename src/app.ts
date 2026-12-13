import express from "express";

export const app = express();

app.use(express.json()); // дозволяє читати JSON з тіла запиту

app.get("/health", (_req, res) => {
  res.json({ status: "ok" });
});
