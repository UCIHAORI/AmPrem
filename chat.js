
module.exports = async (req, res) => {
  if (req.method !== "POST") {
    return res.status(405).json({
      error: "Method not allowed"
    });
  }

  try {
    const apiKey = process.env.ICHIKA_API_KEY;

    if (!apiKey) {
      return res.status(500).json({
        error: "ICHIKA_API_KEY belum diatur di Vercel."
      });
    }

    const { messages } = req.body || {};

    if (!Array.isArray(messages) || messages.length === 0) {
      return res.status(400).json({
        error: "Messages tidak valid."
      });
    }

    // Batasi ukuran request agar tidak melewati batas payload Vercel.
    const body = JSON.stringify({
      model: "claude-sonnet-5",
      messages
    });

    if (Buffer.byteLength(body, "utf8") > 3 * 1024 * 1024) {
      return res.status(413).json({
        error: "Ukuran pesan terlalu besar. Kurangi ukuran atau jumlah foto."
      });
    }

    const response = await fetch(
      "https://ichika.up.railway.app/v1/chat/completions",
      {
        method: "POST",
        headers: {
          "Authorization": `Bearer ${apiKey}`,
          "Content-Type": "application/json"
        },
        body
      }
    );

    const raw = await response.text();

    let data;
    try {
      data = JSON.parse(raw);
    } catch {
      console.error("Ichika API returned non-JSON:", raw.slice(0, 500));

      return res.status(502).json({
        error: "Ichika API mengirim respons yang bukan JSON.",
        detail: raw.slice(0, 250)
      });
    }

    if (!response.ok) {
      const message =
        data?.error?.message ||
        data?.message ||
        `Ichika API error (${response.status})`;

      return res.status(response.status).json({
        error: message
      });
    }

    return res.status(200).json(data);

  } catch (error) {
    console.error("ICHIKA SERVER ERROR:", error);

    return res.status(500).json({
      error: error.message || "Internal server error."
    });
  }
};
