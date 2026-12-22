const api = require("./src/config/api.json");
const { getDefaultConfig } = require("expo/metro-config");
const http = require("node:http");

const config = getDefaultConfig(__dirname);
// Expo Go already knows Metro's LAN address. Forward only chat and transcription
// so the school API can use its own port during development.
const enhance = config.server.enhanceMiddleware;
config.server.enhanceMiddleware = (middleware, server) => {
  const next = enhance ? enhance(middleware, server) : middleware;
  return (req, res, ...args) => {
    if (
      req.method !== "POST" ||
      ![api.chatPath, api.speechPath].includes(req.url)
    ) {
      return next(req, res, ...args);
    }
    const upstream = http.request(
      {
        hostname: "127.0.0.1",
        port: api.port,
        path: req.url,
        method: "POST",
        headers: {
          "Content-Type":
            req.url === api.speechPath ? "audio/mp4" : "application/json",
        },
      },
      (reply) => {
        res.writeHead(reply.statusCode, { "Content-Type": "application/json" });
        reply.pipe(res);
      },
    );
    upstream.on("error", () => {
      res.writeHead(502);
      res.end();
    });
    req.pipe(upstream);
  };
};
module.exports = config;
