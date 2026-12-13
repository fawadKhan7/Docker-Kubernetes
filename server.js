const express = require("express");

const app = express();
const PORT = process.env.PORT || 3000;

// A lightweight endpoint to confirm that the application is running.
app.get("/", (req, res) => {
  res.json({
    message: "My Node.js server is running!",
    hostname: process.env.HOSTNAME || "local"
  });
});

// Deliberately CPU-intensive endpoint for the Kubernetes autoscaling demo.
// This is a learning workload, not a real application workload.
app.get("/work", (req, res) => {
  let result = 0;

  for (let i = 0; i < 100_000_000; i++) {
    result += Math.sqrt(i);
  }

  res.json({
    message: "Work completed!",
    result
  });
});

app.listen(PORT, "0.0.0.0", () => {
  console.log(`Server running on port ${PORT}`);
});
