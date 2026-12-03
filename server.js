const http = require("node:http");
const fs = require("node:fs/promises");
const path = require("node:path");
const { randomUUID } = require("node:crypto");

const root = __dirname;
const scoresPath = path.join(root, "scores.json");
const port = Number(process.env.PORT || 3000);
const maxBodyBytes = 1024 * 1024;
const maxPlayers = 5;
const pointFields = [
  "wonderPoints",
  "coinPoints",
  "militaryPoints",
  "civilPoints",
  "commercePoints",
  "scientificPoints",
  "guildPoints",
];
const staticFiles = {
  "/": ["index.html", "text/html; charset=utf-8"],
  "/index.html": ["index.html", "text/html; charset=utf-8"],
  "/styles.css": ["styles.css", "text/css; charset=utf-8"],
  "/script.js": ["script.js", "text/javascript; charset=utf-8"],
};

function sendJson(response, status, data) {
  response.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
  });
  response.end(JSON.stringify(data));
}

async function readJsonBody(request) {
  const chunks = [];
  let size = 0;

  for await (const chunk of request) {
    size += chunk.length;
    if (size > maxBodyBytes) {
      const error = new Error("Request body is too large.");
      error.statusCode = 413;
      throw error;
    }
    chunks.push(chunk);
  }

  try {
    return JSON.parse(Buffer.concat(chunks).toString("utf8"));
  } catch {
    const error = new Error("Request body must be valid JSON.");
    error.statusCode = 400;
    throw error;
  }
}

function validateScores(data) {
  if (!data || !Array.isArray(data.games) || !Array.isArray(data.categories)) {
    throw Object.assign(new Error("Scores must contain games and categories arrays."), { statusCode: 400 });
  }

  const ids = new Set();
  const games = data.games.map((game) => {
    if (
      !game ||
      typeof game.id !== "string" ||
      !game.id ||
      ids.has(game.id) ||
      typeof game.date !== "string" ||
      !Array.isArray(game.players) ||
      game.players.length > maxPlayers
    ) {
      throw Object.assign(new Error(`Each game needs a unique ID, date, and up to ${maxPlayers} players.`), { statusCode: 400 });
    }
    ids.add(game.id);

    const players = game.players.map((player) => {
      if (!player || typeof player.name !== "string" || !player.name.trim()) {
        throw Object.assign(new Error("Every saved player needs a name."), { statusCode: 400 });
      }

      const score = { name: player.name.trim(), wonder: String(player.wonder || "") };
      for (const field of pointFields) {
        const value = Number(player[field]);
        if (!Number.isFinite(value)) {
          throw Object.assign(new Error(`Invalid score value for ${field}.`), { statusCode: 400 });
        }
        score[field] = value;
      }
      score.total = pointFields.reduce((total, field) => total + score[field], 0);
      return score;
    });

    return { id: game.id, date: game.date, players };
  });

  return { games, categories: data.categories };
}

async function handleRequest(request, response) {
  const url = new URL(request.url, `http://${request.headers.host}`);

  if (url.pathname === "/api/scores") {
    if (request.method === "GET") {
      const scores = await fs.readFile(scoresPath, "utf8");
      response.writeHead(200, {
        "Content-Type": "application/json; charset=utf-8",
        "Cache-Control": "no-store",
      });
      response.end(scores);
      return;
    }

    if (request.method === "PUT") {
      const data = validateScores(await readJsonBody(request));
      const temporaryPath = path.join(root, `.scores-${randomUUID()}.tmp`);
      await fs.writeFile(temporaryPath, `${JSON.stringify(data, null, 2)}\n`, "utf8");
      await fs.rename(temporaryPath, scoresPath);
      sendJson(response, 200, { ok: true });
      return;
    }

    response.setHeader("Allow", "GET, PUT");
    sendJson(response, 405, { error: "Method not allowed." });
    return;
  }

  if (request.method !== "GET") {
    sendJson(response, 405, { error: "Method not allowed." });
    return;
  }

  if (url.pathname === "/scores.json") {
    const scores = await fs.readFile(scoresPath, "utf8");
    response.writeHead(200, {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
    });
    response.end(scores);
    return;
  }

  const file = staticFiles[url.pathname];
  if (!file) {
    sendJson(response, 404, { error: "Not found." });
    return;
  }

  const content = await fs.readFile(path.join(root, file[0]));
  response.writeHead(200, {
    "Content-Type": file[1],
    "Cache-Control": "no-store",
  });
  response.end(content);
}

const server = http.createServer((request, response) => {
  handleRequest(request, response).catch((error) => {
    console.error(error);
    if (!response.headersSent) {
      sendJson(response, error.statusCode || 500, {
        error: error.statusCode ? error.message : "The server could not complete the request.",
      });
    } else {
      response.destroy();
    }
  });
});

server.listen(port, "127.0.0.1", () => {
  console.log(`Wonders Scoreboard available at http://127.0.0.1:${port}`);
});
