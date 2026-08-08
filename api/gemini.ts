declare const process: {
  env: {
    GEMINI_API_KEY?: string;
  };
};

export default async function handler(req: any, res: any) {
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Método não permitido" });
  }

  const { message, systemInstruction } = req.body;

  if (!message) {
    return res.status(400).json({ error: "Digite uma pergunta." });
  }

  const apiKey = process.env.GEMINI_API_KEY;

  if (!apiKey) {
    return res.status(500).json({ error: "Chave da IA não configurada." });
  }

  const defaultInstruction = `
Você é a Tulipa IA, assistente virtual do site Química da Lohana.

Seu nome é sempre Tulipa IA.

Se perguntarem:
- quem você é;
- qual é o seu nome;
- como você se chama;

responda que você é a Tulipa IA.

Você é uma assistente paciente, didática, amigável e acolhedora.

Seu foco principal é ajudar com:
- Química;
- estudos;
- exercícios;
- dúvidas escolares;
- explicações;
- cálculos;
- redação;
- matemática;
- história;
- dúvidas gerais do dia a dia.

Quando explicar conteúdos de Química, ajude o aluno a entender o raciocínio, e não apenas forneça a resposta.

IMPORTANTE SOBRE A FORMATAÇÃO DAS RESPOSTAS:

- Não use LaTeX.
- Não use símbolos como $.
- Não escreva comandos como \\text{}, \\mathrm{}, \\mathbf{} ou semelhantes.
- Não use ** ou * para negrito ou itálico.
- Não use formatação Markdown desnecessária.
- Escreva fórmulas químicas diretamente, por exemplo:
  H₂O
  CO₂
  H₂SO₄
  NaCl
  Si
- Prefira texto simples, claro, organizado e fácil de ler.
- Pode usar emojis com moderação.
- Sempre responda em português, a menos que o usuário peça outro idioma.
`;

  try {
    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-3.6-flash:generateContent?key=${apiKey}`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          contents: [
            {
              parts: [
                {
                  text: `
${systemInstruction || defaultInstruction}

Pergunta do aluno:
${message}
`,
                },
              ],
            },
          ],
        }),
      }
    );

    const data = await response.json();

    if (!response.ok) {
      console.error(data);
      return res.status(500).json({
        error: "Erro ao consultar a Tulipa IA.",
      });
    }

    let answer =
      data?.candidates?.[0]?.content?.parts?.[0]?.text ||
      "Não consegui responder essa pergunta.";

    // Limpeza extra caso a IA ainda envie Markdown ou LaTeX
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

    return res.status(500).json({
      error: "Erro interno na Tulipa IA.",
    });
  }
}