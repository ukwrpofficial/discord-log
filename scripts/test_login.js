const http = require("http");
const data = JSON.stringify({ username: "admin", password: "admin123" });

const options = {
  hostname: "localhost",
  port: 3000,
  path: "/api/login",
  method: "POST",
  headers: {
    "Content-Type": "application/json",
    "Content-Length": Buffer.byteLength(data),
  },
};

const req = http.request(options, (res) => {
  console.log(`statusCode: ${res.statusCode}`);
  let body = "";
  res.on("data", (chunk) => (body += chunk));
  res.on("end", () => {
    console.log("response body:", body);
  });
});

req.on("error", (error) => {
  console.error(error);
});

req.write(data);
req.end();
