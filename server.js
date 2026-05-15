const http = require("http");
const https = require("https");
const url = require("url");

const API_KEY =
  "test_4f47078e4c8a647b5e6af8855e5822f7944ba6ff82bc7f508f72ee22211b968fefe8d04e6d233bd35cf2fabdeb93fb0d";
const PORT = process.env.PORT || 3000;

function fetchNexon(path) {
  return new Promise((resolve, reject) => {
    const options = {
      hostname: "open.api.nexon.com",
      path: path,
      method: "GET",
      headers: {
        "x-nxopen-api-key": API_KEY,
      },
    };
    const req = https.request(options, (res) => {
      let data = "";
      res.on("data", (chunk) => (data += chunk));
      res.on("end", () => {
        try {
          resolve({ status: res.statusCode, body: JSON.parse(data) });
        } catch {
          resolve({ status: res.statusCode, body: data });
        }
      });
    });
    req.on("error", reject);
    req.end();
  });
}

const server = http.createServer(async (req, res) => {
  // CORS
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "GET, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");

  if (req.method === "OPTIONS") {
    res.writeHead(200);
    res.end();
    return;
  }

  const parsed = url.parse(req.url, true);
  const pathname = parsed.pathname;
  const query = parsed.query;

  res.setHeader("Content-Type", "application/json; charset=utf-8");

  try {
    // 1. 닉네임 → ouid
    if (pathname === "/api/ouid") {
      const nickname = query.nickname;
      if (!nickname) {
        res.writeHead(400);
        res.end(JSON.stringify({ error: "nickname required" }));
        return;
      }
      const result = await fetchNexon(
        `/fconline/v1/id?nickname=${encodeURIComponent(nickname)}`
      );
      res.writeHead(result.status);
      res.end(JSON.stringify(result.body));
      return;
    }

    // 2. 매치 목록
    if (pathname === "/api/matches") {
      const { ouid, matchtype, offset = 0, limit = 100 } = query;
      if (!ouid || !matchtype) {
        res.writeHead(400);
        res.end(JSON.stringify({ error: "ouid and matchtype required" }));
        return;
      }
      const result = await fetchNexon(
        `/fconline/v1/user/match?ouid=${ouid}&matchtype=${matchtype}&offset=${offset}&limit=${limit}`
      );
      res.writeHead(result.status);
      res.end(JSON.stringify(result.body));
      return;
    }

    // 3. 매치 상세
    if (pathname === "/api/match/detail") {
      const { matchid } = query;
      if (!matchid) {
        res.writeHead(400);
        res.end(JSON.stringify({ error: "matchid required" }));
        return;
      }
      const result = await fetchNexon(`/fconline/v1/match-detail?matchid=${matchid}`);
      res.writeHead(result.status);
      res.end(JSON.stringify(result.body));
      return;
    }

    // 4. matchtype 메타데이터
    if (pathname === "/api/metadata/matchtype") {
      const result = await fetchNexon(`/static/fconline/meta/matchtype.json`);
      res.writeHead(result.status);
      res.end(JSON.stringify(result.body));
      return;
    }

    // 5. 유저 기본 정보
    if (pathname === "/api/userinfo") {
      const { ouid } = query;
      const result = await fetchNexon(`/fconline/v1/user/basic?ouid=${ouid}`);
      res.writeHead(result.status);
      res.end(JSON.stringify(result.body));
      return;
    }

    // static file 서빙 (index.html)
    if (pathname === "/" || pathname === "/index.html") {
      const fs = require("fs");
      const filePath = __dirname + "/index.html";
      if (fs.existsSync(filePath)) {
        res.setHeader("Content-Type", "text/html; charset=utf-8");
        res.writeHead(200);
        res.end(fs.readFileSync(filePath));
      } else {
        res.writeHead(404);
        res.end("index.html not found");
      }
      return;
    }

    res.writeHead(404);
    res.end(JSON.stringify({ error: "not found" }));
  } catch (err) {
    res.writeHead(500);
    res.end(JSON.stringify({ error: err.message }));
  }
});

server.listen(PORT, () => {
  console.log(`✅ FC Online API 서버 실행 중: http://localhost:${PORT}`);
  console.log(`   브라우저에서 http://localhost:${PORT} 열어서 사용하세요`);
});
