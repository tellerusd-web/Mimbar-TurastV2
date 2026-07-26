// Tambahkan fungsi generateClientSide menggunakan SDK @google/genai
const generateClientSide = async (theme: string, style: string, clientKey: string): Promise<SermonMaterial> => {
  const ai = new GoogleGenAI({ apiKey: clientKey.trim() });
  
  // Konfigurasi Prompt & Structured JSON Schema
  const response = await ai.models.generateContent({
    model: "gemini-2.5-flash",
    contents: `Buatkan draf materi ceramah/khotbah ilmiah berdasarkan tema: "${theme}". Gaya: "${style}".`,
    config: {
      systemInstruction: "Anda adalah Ulama Akademisi dan Ahli Metodologi Dakwah...",
      responseMimeType: "application/json",
      responseSchema: { ... },
      temperature: 0.2,
    },
  });

  return JSON.parse(response.text.trim());
};

// Di dalam fungsi handleGenerate:
const controller = new AbortController();
const timeoutId = setTimeout(() => controller.abort(), 8000); // Timeout 8 detik

try {
  const response = await fetch("/api/generate-ceramah", {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-api-key": effectiveApiKey },
    body: JSON.stringify({ theme: finalTheme, style: selectedStyle, userApiKey: effectiveApiKey }),
    signal: controller.signal,
  });
  
  clearTimeout(timeoutId);
  const contentType = response.headers.get("content-type") || "";
  if (contentType.includes("application/json")) {
    data = await response.json();
  }
  
  if (!response.ok || !data || data.error) {
    throw new Error(data?.error || `Serverless response invalid (${response.status})`);
  }
} catch (serverErr) {
  // Jika Netlify timeout / merespons HTML, beralih langsung ke Client-Side
  if (effectiveApiKey) {
    data = await generateClientSide(finalTheme, selectedStyle, effectiveApiKey);
  } else {
    setShowApiKeyModal(true);
    throw new Error("Silakan masukkan Google AI Studio API Key Anda melalui tombol 'Kunci API' untuk memproses kajian langsung dari browser.");
  }
}