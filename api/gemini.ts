declare const process: {
  env: {
    GEMINI_API_KEY?: string;
  };
};

type HistoryItem = {
  role?: "user" | "ai";
  text?: string;
};

export default async function handler(req: any, res: any) {
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Método não permitido" });
  }

  const { message, systemInstruction } = req.body ?? {};
  const rawHistory: HistoryItem[] = Array.isArray(req.body?.history)
    ? req.body.history
    : [];

  if (!message || typeof message !== "string") {
    return res.status(400).json({ error: "Digite uma pergunta." });
  }

  const apiKey = process.env.GEMINI_API_KEY;

  if (!apiKey) {
    return res.status(500).json({ error: "Chave da IA não configurada." });
  }

  const defaultInstruction = `
Você é a Tulipa IA, assistente virtual do site Química da Lohana.

Seu nome é sempre Tulipa IA.
Se perguntarem quem você é, qual é o seu nome ou como você se chama, responda que você é a Tulipa IA.

Mantenha o contexto da conversa atual e use as mensagens anteriores para continuar o assunto sem esquecer o que acabou de ser dito.

Você é paciente, didática, amigável e ajuda principalmente com química e estudos, mas também pode conversar sobre outros assuntos.

IMPORTANTE:
- Não use LaTeX.
- Não use símbolos como $.
- Não escreva comandos como \\text{}, \\mathrm{}, \\mathbf{} ou semelhantes.
- Não use ** ou * para negrito ou itálico.
- Escreva fórmulas químicas diretamente, como H₂O, CO₂, H₂SO₄, NaCl e Si.
- Prefira texto simples, claro e bem organizado.
- Responda em português, a menos que o usuário peça outro idioma.
`;

  const history = rawHistory
    .filter(
      item =>
        (item?.role === "user" || item?.role === "ai") &&
        typeof item?.text === "string" &&
        item.text.trim().length > 0
    )
    .slice(-20);

  const contents = history.map(item => ({
    role: item.role === "ai" ? "model" : "user",
    parts: [{ text: item.text!.trim() }],
  }));

  contents.push({
    role: "user",
    parts: [{ text: message.trim() }],
  });

  try {
    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-3.1-flash-lite:generateContent?key=${apiKey}`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          systemInstruction: {
            parts: [
              {
                text:
                  typeof systemInstruction === "string" && systemInstruction.trim()
                    ? systemInstruction
                    : defaultInstruction,
              },
            ],
          },
          contents,
        }),
      }
    );

    const responseText = await response.text();

    let data: any = {};
    if (responseText) {
      try {
        data = JSON.parse(responseText);
      } catch {
        console.error("Resposta não-JSON do Gemini:", responseText);
        return res.status(500).json({
          error: "A Tulipa IA recebeu uma resposta inválida do servidor.",
        });
      }
    }

    if (!response.ok) {
      console.error(data);
      return res.status(response.status || 500).json({
        error: data?.error?.message || "Erro ao consultar a Tulipa IA.",
      });
    }

    let answer =
      data?.candidates?.[0]?.content?.parts?.[0]?.text ||
      "Não consegui responder essa pergunta.";

    answer = answer
      .replace(/\$\$([\s\S]*?)\$\$/g, "$1")
      .replace(/\$([^$]+)\$/g, "$1")
      .replace(/\\text\{([^}]+)\}/g, "$1")
      .replace(/\\mathrm\{([^}]+)\}/g, "$1")
      .replace(/\\mathbf\{([^}]+)\}/g, "$1")
      .replace(/\*\*(.*?)\*\*/g, "$1")
      .replace(/\*(.*?)\*/g, "$1")
      .replace(/\\\[/g, "")
      .replace(/\\\]/g, "")
      .replace(/\\\(/g, "")
      .replace(/\\\)/g, "");

    return res.status(200).json({ answer });
  } catch (error) {
    console.error(error);
    return res.status(500).json({ error: "Erro interno na Tulipa IA." });
  }
}