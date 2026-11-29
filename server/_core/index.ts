import "dotenv/config";
import express from "express";
import { createServer } from "http";
import { createExpressMiddleware } from "@trpc/server/adapters/express";
import { registerOAuthRoutes } from "./oauth";
import { publicPlatformScript } from "./publicConfig";
import { appRouter } from "../routers";
import { createContext } from "./context";
import { serveStatic, setupVite } from "./vite";

async function startServer() {
  const app = express();
  const server = createServer(app);
  // Configure body parser with larger size limit for file uploads
  app.use(express.json({ limit: "50mb" }));
  app.use(express.urlencoded({ limit: "50mb", extended: true }));
  app.get("/api/health", (_req, res) => res.json({ status: "ok" }));
  const compileRate = new Map<string, { count: number; resetAt: number }>();
  app.post("/api/compile", async (req, res) => {
    const ip = req.ip || "unknown";
    const now = Date.now();
    const current = compileRate.get(ip);
    if (!current || now >= current.resetAt) compileRate.set(ip, { count: 1, resetAt: now + 60_000 });
    else if (current.count >= 20) return res.status(429).json({ error: "Too many runs. Please wait a minute and try again." });
    else current.count += 1;

    const { code, stdin } = req.body ?? {};
    if (typeof code !== "string" || code.length === 0 || code.length > 100_000) {
      return res.status(400).json({ error: "Code must be between 1 and 100,000 characters." });
    }
    if (typeof stdin !== "string" || stdin.length > 5_000) {
      return res.status(400).json({ error: "Input must be text no longer than 5,000 characters." });
    }

    try {
      const upstream = await fetch("https://wandbox.org/api/compile.json", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: AbortSignal.timeout(20_000),
        body: JSON.stringify({ compiler: "gcc-12.3.0-c", code, stdin, save: false }),
      });
      if (!upstream.ok) return res.status(502).json({ error: "The C compiler service is temporarily unavailable. Please try again." });
      const result = await upstream.json() as {
        status?: string;
        compiler_output?: string;
        compiler_error?: string;
        compiler_message?: string;
        program_output?: string;
        program_error?: string;
        program_message?: string;
      };
      const compileText = result.compiler_error || result.compiler_output || result.compiler_message || "";
      const runText = result.program_output || result.program_message || result.program_error || "";
      res.json({ output: runText, compilerOutput: compileText, exitCode: result.status ?? "unknown" });
    } catch {
      res.status(502).json({ error: "Could not reach the C compiler. Check your connection and try again." });
    }
  });
  app.get("/api/platform/config.js", (_req, res) => {
    res.set("Cache-Control", "no-store").type("application/javascript").send(publicPlatformScript());
  });
  registerOAuthRoutes(app);
  // tRPC API
  app.use(
    "/api/trpc",
    createExpressMiddleware({
      router: appRouter,
      createContext,
    })
  );
  // development mode uses Vite, production mode uses static files
  if (process.env.NODE_ENV === "development") {
    await setupVite(app, server);
  } else {
    serveStatic(app);
  }

  const port = Number(process.env.PORT || "3000");
  if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error("Invalid PORT");
  server.on("error", error => { console.error("Server failed:", error.message); process.exit(1); });
  server.listen(port, "0.0.0.0", () => console.log(`Server listening on port ${port}`));
}

startServer().catch(error => { console.error(error); process.exit(1); });
