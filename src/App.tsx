const generateClientSide = async (themePrompt: string, stylePrompt: string, userApiKey: string): Promise<SermonMaterial> => {
    const ai = new GoogleGenAI({ apiKey: userApiKey });

    const prompt = `Susunlah naskah ceramah ilmiah berbasis kitab Turats dengan tema: "${themePrompt}".
Style/Format: "${stylePrompt}".
Pastikan mengutip minimal 1 Ayat Al-Qur'an (teks Arab & terjemah), 1 Hadis Shahih, 1 Atsar Sahabat, dan 1 Qaul Ulama Salaf.`;

    const responseSchema = {
      type: Type.OBJECT,
      properties: {
        themeName: { type: Type.STRING },
        style: { type: Type.STRING },
        expandedKeywords: { 
          type: Type.ARRAY, 
          items: { type: Type.STRING } 
        },
        summary: { type: Type.STRING },
        points: { 
          type: Type.ARRAY, 
          items: { type: Type.STRING } 
        },
        verses: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              surah: { type: Type.STRING },
              arabic: { type: Type.STRING },
              translation: { type: Type.STRING },
              tafsirSnippet: { type: Type.STRING },
            },
            required: ["surah", "arabic", "translation", "tafsirSnippet"]
          }
        },
        hadiths: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              narrator: { type: Type.STRING },
              arabic: { type: Type.STRING },
              translation: { type: Type.STRING },
              grade: { type: Type.STRING },
              notes: { type: Type.STRING }
            },
            required: ["narrator", "arabic", "translation", "grade", "notes"]
          }
        },
        atsars: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              figure: { type: Type.STRING },
              arabic: { type: Type.STRING },
              translation: { type: Type.STRING },
              sourceBook: { type: Type.STRING }
            },
            required: ["figure", "translation", "sourceBook"]
          }
        },
        qauls: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              scholar: { type: Type.STRING },
              arabic: { type: Type.STRING },
              quote: { type: Type.STRING },
              sourceBook: { type: Type.STRING }
            },
            required: ["scholar", "quote", "sourceBook"]
          }
        },
        scientificCaution: { 
          type: Type.STRING, 
          description: "Peringatan ilmiah penting tentang kehati-hatian mengutip" 
        },
        draft: { 
          type: Type.STRING, 
          description: "Draft naskah ceramah lengkap yang siap dibacakan" 
        }
      },
      required: [
        "themeName", "style", "expandedKeywords", "summary", "points",
        "verses", "hadiths", "atsars", "qauls", "scientificCaution", "draft"
      ]
    };

    // Daftar model sapu jagat (pindah otomatis jika salah satu model 404/deprecated)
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