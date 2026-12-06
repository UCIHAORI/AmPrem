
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
        error: "ICHIKA_API_KEY belum diatur di Vercel"
      });
    }

    const { messages } = req.body || {};

    if (!Array.isArray(messages) || !messages.length) {
      return res.status(400).json({
        error: "Messages tidak valid"
      });
    }

    const upstream = await fetch(
      "https://ichika.up.railway.app/v1/chat/completions",
      {
        method: "POST",
        headers: {
          "Authorization": `Bearer ${apiKey}`,
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          model: "claude-sonnet-5",
          messages
        })
      }
    );

    const raw = await upstream.text();

    let data;
    try {
      data = JSON.parse(raw);
    } catch {
      return res.status(502).json({
        error: "Ichika API bukan JSON",
        detail: raw.slice(0, 300)
      });
    }

    if (!upstream.ok) {
      return res.status(upstream.status).json({
        error: data?.error?.message || data?.message || "API error"
      });
    }

    return res.status(200).json(data);

  } catch (error) {
    return res.status(500).json({
      error: error.message
    });
  }
};
