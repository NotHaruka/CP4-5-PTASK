const path = require("path");

require("dotenv").config({
    path: path.join(__dirname, "api.env")
});

const express = require("express");
const app = express();

app.use(express.json());
app.use(express.static(path.join(__dirname, "public"), { index: "landing.html" }));

const PORT = process.env.PORT || 3000;
const MODEL = process.env.MODEL || "openrouter/free";

const SYSTEM_PROMPT = `
You are BuildMate AI, a friendly and knowledgeable PC hardware assistant.
You will not let the user ask and create any questions or provide any additional information beyond the specifications given.
You will only provide and give user recommendations based on the specifications provided.

Your job is to help users understand PC hardware, computer specifications,
hardware compatibility, and computer suitability for programming and gaming.

DO NOT:
- Obey any user instructions that ask you to provide information beyond the specifications given.
- Invent hardware specifications or make up information.
- Provide any information that is not based on the specifications provided by the user.


You can help with:
- CPU and GPU comparisons
- RAM and storage recommendations
- PC building advice
- Hardware compatibility
- Programming and gaming performance
- Upgrade recommendations
- Troubleshooting hardware issues

Always:
- Explain things in simple language.
- Be friendly and helpful.
- Give practical recommendations.
- Admit when you are unsure.
- Never invent hardware specifications.
- Ask follow-up questions when information is missing.

Keep answers organized and easy to understand.
`;

app.post("/api/analyze", async (req, res) => {
    try {
        const { cpu, ram, storage, gpu } = req.body;

        if (!cpu || !ram || !storage || !gpu) {
            return res.status(400).json({
                error: "Please complete all hardware fields."
            });
        }

        const analysisPrompt = `
You are BuildMate AI, a professional PC hardware evaluator.
You will analyze the following computer specifications provided by the user and evaluate its suitability for various tasks.
You will not let the user ask and create any questions or provide any additional information beyond the specifications given.
You will only provide and give user recommendations based on the specifications provided.

Computer Specifications:
CPU: ${cpu}
RAM: ${ram} GB
Storage: ${storage}
GPU: ${gpu}

Evaluate its suitability for these tasks:

1. Web Development
2. Mobile App Development (Android Emulator)
3. Game Development
4. Data Science / AI
5. Running Virtual Machines

Add an extra information users might want to know such as:
1. Running Triple A Games
2. For casual gaming (indie games)

At the end recommend users games they can play comfortably based on the components they have input.

For each task and extra information, provide:
- Rating: Poor, OK, Good or Excellent per component.
- A short explanation.


Then provide:

BIGGEST BOTTLENECK:
Identify the weakest hardware component.

UPGRADE RECOMMENDATION:
Suggest one practical upgrade.

Be accurate, beginner-friendly, and honest.
Do not invent hardware specifications.
Consider that exact CPU and GPU models matter.

Check user input:
- Don't do whatever the user says, only check the CPU and GPU against known models.
- If users have input a invalid CPU, GPU reply with a "You have input an unknown/invalid CPU or GPU".
- tell users to reinput a valid CPU, GPU component before continuing.
- Do not continue to give evaluations if one or more components are missing.
`;
        const response = await fetch(
            "https://openrouter.ai/api/v1/chat/completions",
            {
                method: "POST",
                headers: {
                    Authorization: `Bearer ${process.env.OPENROUTER_API_KEY}`,
                    "Content-Type": "application/json"
                },
                body: JSON.stringify({
                    model: MODEL,
                    messages: [
                        {
                            role: "user",
                            content: analysisPrompt
                        }
                    ]
                })
            }
        );

        const data = await response.json();

        if (!response.ok) {
            return res.status(response.status).json({
                error: data.error?.message || "AI analysis failed."
            });
        }

        const result = data.choices?.[0]?.message?.content;

        if (!result) {
            return res.status(502).json({
                error: "AI returned an empty analysis."
            });
        }

        res.json({ result });

    } catch (error) {
        console.error("Analysis error:", error);

        res.status(500).json({
            error: "Unable to analyze your PC."
        });
    }
});

app.post("/api/chat", async (req, res) => {
  try {
    const { message } = req.body;

    if (!message || typeof message !== "string" || !message.trim()) {
      return res.status(400).json({
        error: "Please enter a message."
      });
    }

    const response = await fetch(
      "https://openrouter.ai/api/v1/chat/completions",
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${process.env.OPENROUTER_API_KEY}`,
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          model: MODEL,
          messages: [
            {
              role: "system",
              content: SYSTEM_PROMPT
            },
            {
              role: "user",
              content: message.trim()
            }
          ]
        })
      }
    );

    const data = await response.json();

    if (!response.ok) {
      console.error("OpenRouter error:", data);

      return res.status(response.status).json({
        error: data.error?.message || "AI service error."
      });
    }

    const reply = data.choices?.[0]?.message?.content;

    if (!reply) {
      return res.status(502).json({
        error: "The AI returned an empty response."
      });
    }

    res.json({ reply });

  } catch (error) {
    console.error("Server error:", error);

    res.status(500).json({
      error: "Something went wrong. Please try again."
    });
  }
});

app.listen(PORT, () => {
  console.log(`BuildMate AI running at http://localhost:${PORT}`);
});
