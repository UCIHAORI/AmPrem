
"use strict";

module.exports = async (req, res) => {
  console.log("================================");
  console.log("[HEXA AI] New request");
  console.log("[HEXA AI] Method:", req.method);
  console.log("[HEXA AI] Time:", new Date().toISOString());

  // METHOD CHECK
  if (req.method !== "POST") {
    return res.status(405).json({
      success: false,
      error: "Method not allowed",
      detail: "Gunakan HTTP POST untuk mengirim pesan."
    });
  }

  try {
    // API KEY CHECK
    const apiKey = process.env.ICHIKA_API_KEY;

    if (!apiKey) {
      console.error("[HEXA ERROR] API KEY NOT FOUND");

      return res.status(500).json({
        success: false,
        error: "API KEY tidak ditemukan",
        detail: "Atur ICHIKA_API_KEY di Vercel Environment Variables."
      });
    }

    // REQUEST BODY CHECK
    const body = req.body || {};
    const messages = body.messages;

    if (!Array.isArray(messages) || messages.length === 0) {
      console.error("[HEXA ERROR] INVALID MESSAGES");

      return res.status(400).json({
        success: false,
        error: "Messages tidak valid",
        detail: "Array messages wajib diisi."
      });
    }

    // MESSAGE VALIDATION
    for (const message of messages) {
      if (
        !message ||
        typeof message !== "object" ||
        !["user", "assistant", "system"].includes(message.role) ||
        (
          typeof message.content !== "string" &&
          !Array.isArray(message.content)
        )
      ) {
        return res.status(400).json({
          success: false,
          error: "Format pesan tidak valid",
          detail: "Periksa role dan content pada setiap message."
        });
      }
    }

    console.log("[HEXA] Messages:", messages.length);
    console.log("[HEXA] Model: claude-sonnet-5");
    console.log("[HEXA] Connecting to Ichika API...");

    // UPSTREAM REQUEST
    const controller = new AbortController();

    const timeout = setTimeout(() => {
      controller.abort();
    }, 60000);

    let upstream;

    try {
      upstream = await fetch(
        "https://ichika.up.railway.app/v1/chat/completions",
        {
          method: "POST",
          headers: {
            "Authorization": `Bearer ${apiKey}`,
            "Content-Type": "application/json",
            "Accept": "application/json"
          },
          body: JSON.stringify({
            model: "claude-sonnet-5",
            messages: messages
          }),
          signal: controller.signal
        }
      );
    } finally {
      clearTimeout(timeout);
    }

    console.log("[HEXA] Upstream status:", upstream.status);

    // READ UPSTREAM RESPONSE
    const raw = await upstream.text();

    console.log(
      "[HEXA] Upstream response:",
      raw.slice(0, 1500)
    );

    let data;

    try {
      data = JSON.parse(raw);
    } catch (parseError) {
      console.error("[HEXA ERROR] UPSTREAM NON JSON");

      return res.status(502).json({
        success: false,
        error: "Ichika API memberikan respons bukan JSON",
        detail: raw.slice(0, 1000),
        upstreamStatus: upstream.status
      });
    }

    // UPSTREAM ERROR
    if (!upstream.ok) {
      console.error("[HEXA ERROR] UPSTREAM REQUEST FAILED");

      return res.status(502).json({
        success: false,
        error:
          data?.error?.message ||
          data?.error ||
          data?.message ||
          "Ichika API request gagal",

        detail: data,
        upstreamStatus: upstream.status
      });
    }

    // RESPONSE VALIDATION
    if (!data || typeof data !== "object") {
      return res.status(502).json({
        success: false,
        error: "Respons API tidak valid",
        detail: "Ichika API mengembalikan format yang tidak dikenali."
      });
    }

    console.log("[HEXA] Request successful");
    console.log("================================");

    // SUCCESS
    return res.status(200).json({
      ...data,
      success: true
    });

  } catch (error) {
    console.error("================================");
    console.error("[HEXA BACKEND ERROR]");
    console.error("Name:", error.name);
    console.error("Message:", error.message);
    console.error("Stack:", error.stack);
    console.error("================================");

    // TIMEOUT ERROR
    if (error.name === "AbortError") {
      return res.status(504).json({
        success: false,
        error: "Request timeout",
        detail: "Ichika API tidak memberikan respons dalam 60 detik."
      });
    }

    // GENERAL ERROR
    return res.status(500).json({
      success: false,
      error: "Backend HEXA AI mengalami error",
      detail: error.message || String(error)
    });
  }
};
