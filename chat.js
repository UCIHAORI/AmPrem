
module.exports = async function handler(req, res) {
    if (req.method !== "POST") {
        return res.status(405).json({
            error: "Method not allowed"
        });
    }

    try {
        const { messages } = req.body || {};

        if (!process.env.ICHIKA_API_KEY) {
            return res.status(500).json({
                error: "ICHIKA_API_KEY belum dikonfigurasi di Vercel."
            });
        }

        if (!Array.isArray(messages) || messages.length === 0) {
            return res.status(400).json({
                error: "Messages tidak valid."
            });
        }

        if (messages.length > 50) {
            return res.status(400).json({
                error: "Riwayat chat terlalu panjang."
            });
        }

        for (const message of messages) {
            if (
                !message ||
                !["user", "assistant"].includes(message.role) ||
                !(
                    typeof message.content === "string" ||
                    Array.isArray(message.content)
                )
            ) {
                return res.status(400).json({
                    error: "Format pesan tidak valid."
                });
            }
        }

        const response = await fetch(
            "https://ichika.up.railway.app/v1/chat/completions",
            {
                method: "POST",
                headers: {
                    "Authorization": `Bearer ${process.env.ICHIKA_API_KEY}`,
                    "Content-Type": "application/json"
                },
                body: JSON.stringify({
                    model: "claude-sonnet-5",
                    messages
                }),
                signal: AbortSignal.timeout(90000)
            }
        );

        const raw = await response.text();

        let data;

        try {
            data = JSON.parse(raw);
        } catch {
            throw new Error("Respons Hexa API bukan JSON yang valid.");
        }

        if (!response.ok) {
            return res.status(response.status).json({
                error: data.error?.message || "Hexa API request gagal."
            });
        }

        const answer = data.choices?.[0]?.message?.content;

        if (typeof answer !== "string") {
            return res.status(502).json({
                error: "Format jawaban AI tidak valid."
            });
        }

        return res.status(200).json({
            choices: [{
                message: {
                    role: "assistant",
                    content: answer
                }
            }]
        });

    } catch (error) {
        console.error("ICHIKA ERROR:", error.message);

        return res.status(500).json({
            error: error.name === "TimeoutError"
                ? "Hexa API timeout."
                : "Gagal menghubungi Hexa API."
        });
    }
};
