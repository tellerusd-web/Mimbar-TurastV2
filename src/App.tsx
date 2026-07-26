const generateClientSide = async (
    finalTheme: string,
    selectedStyle: SermonStyle,
    userKey: string
  ): Promise<SermonMaterial> => {
    const ai = new GoogleGenAI({ apiKey: userKey });
    const prompt = `Buatkan naskah ceramah/khotbah Islam lengkap dengan tema: "${finalTheme}". Gaya penyampaian: "${selectedStyle.label}" (${selectedStyle.desc}).`;

    const candidateModels = ["gemini-3.6-flash", "gemini-flash-latest", "gemini-3.1-flash-lite"];
    let lastError: any = null;

    for (const modelName of candidateModels) {
      try {
        console.log(`[Client-Side] Menghubungi Gemini API dengan model ${modelName}...`);
        const response = await ai.models.generateContent({
          model: modelName,
          contents: prompt,
          config: {
            systemInstruction,
            responseMimeType: "application/json",
            responseSchema,
            temperature: 0.2,
          },
        });

        if (response.text) {
          return JSON.parse(response.text.trim());
        }
      } catch (err: any) {
        lastError = err;
        console.warn(`[Client-Side] Gagal dengan model ${modelName}:`, err.message || err);
      }
    }

    throw lastError || new Error("Gagal menghasilkan konten dari seluruh pilihan model Gemini API.");
  };