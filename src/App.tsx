/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState, useEffect, useRef, FormEvent, MouseEvent } from "react";
import { GoogleGenAI, Type } from "@google/genai";
import {
  Search,
  BookOpen,
  Award,
  FileText,
  Download,
  Printer,
  History,
  Clock,
  Sparkles,
  AlertTriangle,
  CheckCircle2,
  Copy,
  Volume2,
  VolumeX,
  Trash2,
  ChevronRight,
  Menu,
  X,
  HelpCircle,
  FileSpreadsheet,
  Info,
  KeyRound,
  ExternalLink
} from "lucide-react";
import { SermonMaterial, SermonHistoryItem } from "./types";

const SUGGESTED_THEMES = [
  { title: "Sabar dan Syukur", desc: "Dua pilar utama kedamaian & keteguhan hati seorang mukmin." },
  { title: "Adab Menuntut Ilmu", desc: "Keberkahan ilmu berawal dari adab yang mulia sebelum ilmu." },
  { title: "Birrul Walidain (Bakti Orang Tua)", desc: "Kunci meraih ridha Allah melalui pengabdian tulus." },
  { title: "Bahaya Lisan & Fitnah Ghibah", desc: "Menjaga kehormatan diri dan persaudaraan sesama muslim." },
  { title: "Sedekah & Keberkahan Rezeki", desc: "Bagaimana kedermawanan melapangkan harta dan menyucikan jiwa." }
];

const SPEECH_STYLES = [
  { id: "Bahasa masjid umum", name: "Masjid Umum", desc: "Sederhana, hangat, tazkiyah (menyentuh kalbu), & aplikatif." },
  { id: "Bahasa khutbah Jumat", name: "Khutbah Jumat", desc: "Wibawa, khidmat, dimulai rukun khutbah (puji-pujian Arab)." },
  { id: "Bahasa majelis taklim ibu-ibu", name: "Majelis Ibu-ibu", desc: "Lembut, fokus keluarga, mendidik anak, penuh teladan." },
  { id: "Bahasa anak muda", name: "Anak Muda / Remaja", desc: "Komunikatif, santai, relevan isu mental health & tren." },
  { id: "Bahasa kultum 7 menit", name: "Kultum Kilat", desc: "Padat, to-the-point, fokus pada satu ayat & hadis utama." },
  { id: "Bahasa ceramah 30 menit", name: "Kajian Panjang", desc: "Komprehensif, kupas tuntas latar belakang, tafsir luas." },
  { id: "Formal akademik", name: "Formal Akademik", desc: "Bahasa baku, ilmiah, runut teologis, cocok untuk seminar." },
  { id: "Bahasa dosen/kajian kampus", name: "Kajian Ilmiah Kampus", desc: "Analitis kritis, integrasi dalil turats dengan sains modern." }
];

const LOADING_QUOTES = [
  { quote: "Barangsiapa menempuh suatu jalan untuk mencari ilmu, maka Allah akan memudahkan baginya jalan menuju surga.", source: "HR. Muslim" },
  { quote: "Al-Ilmu qabla al-qawl wa al-amal (Ilmu itu sebelum berkata dan beramal).", source: "Imam Bukhari" },
  { quote: "Ilmu tidak akan diperoleh kecuali dengan kesabaran, kerendahan hati, dan waktu yang lapang.", source: "Ulama Salaf" },
  { quote: "Belajarlah adab sebelum kamu mempelajari suatu ilmu.", source: "Imam Malik" },
  { quote: "Sesungguhnya para ulama adalah pewaris para nabi.", source: "HR. Abu Dawud" }
];

export default function App() {
  const [themeInput, setThemeInput] = useState("");
  const [selectedStyle, setSelectedStyle] = useState("Bahasa masjid umum");
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [currentMaterial, setCurrentMaterial] = useState<SermonMaterial | null>(null);
  const [history, setHistory] = useState<SermonHistoryItem[]>([]);
  const [activeTab, setActiveTab] = useState<"summary" | "quran" | "hadith" | "atsar" | "qaul" | "draft" | "caution">("summary");
  
  const [apiKey, setApiKey] = useState<string>(() => localStorage.getItem("turats_gemini_api_key") || "");
  const [showApiKeyModal, setShowApiKeyModal] = useState<boolean>(false);
  const [apiKeyInput, setApiKeyInput] = useState<string>("");

  const [loadingQuoteIndex, setLoadingQuoteIndex] = useState(0);
  const [copiedSection, setCopiedSection] = useState<string | null>(null);

  const [isPlayingTts, setIsPlayingTts] = useState(false);
  const [isTtsPaused, setIsTtsPaused] = useState(false);
  const synthRef = useRef<SpeechSynthesis | null>(null);

  const [showHistoryModal, setShowHistoryModal] = useState(false);
  const [showGuideModal, setShowGuideModal] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  useEffect(() => {
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      synthRef.current = window.speechSynthesis;
    }

    const stored = localStorage.getItem("turats_sermon_history");
    if (stored) {
      try {
        setHistory(JSON.parse(stored));
      } catch (err) {
        console.error("Gagal membaca riwayat:", err);
      }
    }
  }, []);

  useEffect(() => {
    let interval: any;
    if (isLoading) {
      interval = setInterval(() => {
        setLoadingQuoteIndex((prev) => (prev + 1) % LOADING_QUOTES.length);
      }, 4000);
    }
    return () => clearInterval(interval);
  }, [isLoading]);

  const saveToHistory = (material: SermonMaterial) => {
    const newItem: SermonHistoryItem = {
      id: Date.now().toString(),
      timestamp: Date.now(),
      material,
    };
    const newHistory = [newItem, ...history.filter((h) => h.material.themeName !== material.themeName)].slice(0, 15);
    setHistory(newHistory);
    localStorage.setItem("turats_sermon_history", JSON.stringify(newHistory));
  };

  const deleteHistoryItem = (id: string, e: MouseEvent) => {
    e.stopPropagation();
    const filtered = history.filter((item) => item.id !== id);
    setHistory(filtered);
    localStorage.setItem("turats_sermon_history", JSON.stringify(filtered));
  };

  const handleSaveApiKey = (e: FormEvent) => {
    e.preventDefault();
    const cleanKey = apiKeyInput.trim();
    setApiKey(cleanKey);
    localStorage.setItem("turats_gemini_api_key", cleanKey);
    setShowApiKeyModal(false);
  };

  const handleClearApiKey = () => {
    setApiKey("");
    setApiKeyInput("");
    localStorage.removeItem("turats_gemini_api_key");
  };

  const stopTts = () => {
    if (synthRef.current) {
      synthRef.current.cancel();
      setIsPlayingTts(false);
      setIsTtsPaused(false);
    }
  };

  const generateClientSide = async (theme: string, style: string, clientKey: string): Promise<SermonMaterial> => {
    if (!clientKey || !clientKey.trim()) {
      throw new Error("Layanan backend serverless sedang tidak merespons. Mohon masukkan Google AI Studio API Key Anda melalui tombol 'Kunci API' di pojok kanan atas untuk memproses kajian langsung dari browser Anda.");
    }

    const ai = new GoogleGenAI({
      apiKey: clientKey.trim(),
    });

    const systemInstruction = `Anda adalah seorang Senior Ulama Akademisi dan Ahli Metodologi Dakwah yang menguasai Kitab-Kitab Turats klasik (Tafsir, Hadis, Fikih, Tazkiyatun Nufus). 
Tugas Anda adalah membuat bahan rujukan ceramah ilmiah berdasarkan query tema.
Output HARUS berupa JSON valid sesuai schema.
Rujukan Kitab Turats yang wajib Anda gunakan (pilih minimal 3-5 kitab yang relevan):
- Tafsir: Tafsir Ath-Thabari, Tafsir Ibn Kathir, Tafsir Al-Qurthubi, Tafsir Al-Baghawi, Tafsir As-Sa'di, Tafsir Al-Munir.
- Hadis & Syarah: Sahih Al-Bukhari (Fathul Bari - Ibnu Hajar Al-Asqalani), Sahih Muslim (Al-Minhaj - An-Nawawi), Sunan Abu Dawud (Awn al-Ma'bud), Jami' at-Tirmidhi (Tuhfat al-Ahwadhi).
- Fikih & Ushul: Al-Majmu' Syarh Al-Muhadzdzab, Al-Mughni (Ibnu Qudamah), Bidayatul Mujtahid (Ibnu Rusyd), Al-Umm (Imam Asy-Syafi'i).
- Tazkiyah, Tasawuf & Akhlak: Ihya 'Ulumuddin (Imam Al-Ghazali), Madarijus Salikin (Ibnul Qayyim), Siyar A'lam An-Nubala (Adz-Dzahabi), Minhajul Qashidin (Ibnu Qudamah Al-Maqdisi).`;

    const prompt = `Buatkan draf materi ceramah/khotbah ilmiah berdasarkan tema berikut: "${theme}". 
Gaya penyampaian/audiens yang diinginkan: "${style}".
Pastikan naskah kaya akan ayat Al-Qur'an (dengan sanad/tafsir), hadis shahih (dengan nama kitab & nomor/rawi), atsar sahabat, dan qaul ulama dari kitab-kitab turats bermutu.`;

    const responseSchema = {
      type: Type.OBJECT,
      properties: {
        themeName: { type: Type.STRING, description: "Judul resmi materi ceramah yang menarik dan islami" },
        style: { type: Type.STRING, description: "Gaya penyampaian" },
        expandedKeywords: {
          type: Type.ARRAY,
          items: { type: Type.STRING },
          description: "4-6 kata kunci akademik terkait tema ini dalam terminologi Islam/Arab"
        },
        summary: { type: Type.STRING, description: "Ringkasan eksekutif draf ceramah dalam 2-3 kalimat" },
        points: {
          type: Type.ARRAY,
          items: { type: Type.STRING },
          description: "3-4 poin utama pembahasan yang sistematis"
        },
        verses: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              surah: { type: Type.STRING, description: "Nama Surah dan Nomor Ayat" },
              arabic: { type: Type.STRING, description: "Teks Arab ayat lengkap dengan harakat" },
              translation: { type: Type.STRING, description: "Terjemahan ayat bahasa Indonesia" },
              tafsirSummary: { type: Type.STRING, description: "Ringkasan penjelasan tafsir turats" }
            },
            required: ["surah", "arabic", "translation", "tafsirSummary"]
          },
          description: "Minimal 2 ayat Al-Qur'an utama beserta tafsirnya"
        },
        hadiths: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              rawi: { type: Type.STRING, description: "Periwayat/Kitab Hadis" },
              arabic: { type: Type.STRING, description: "Teks Arab hadis" },
              translation: { type: Type.STRING, description: "Terjemahan bahasa Indonesia" },
              status: { type: Type.STRING, description: "Kualitas hadis dan penjelasan singkat syarah" }
            },
            required: ["rawi", "arabic", "translation", "status"]
          },
          description: "Minimal 2 hadis shahih/hasan beserta syarahnya"
        },
        atsars: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              figure: { type: Type.STRING, description: "Nama Sahabat Nabi" },
              text: { type: Type.STRING, description: "Teks Arab/Matan riwayat sahabat" },
              translation: { type: Type.STRING, description: "Terjemahan Indonesia" },
              source: { type: Type.STRING, description: "Kitab rujukan" }
            },
            required: ["figure", "text", "translation", "source"]
          },
          description: "Minimal 2 atsar/riwayat dari Sahabat Nabi RA"
        },
        qauls: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              field: { type: Type.STRING, description: "Bidang ilmu" },
              book: { type: Type.STRING, description: "Nama kitab turats spesifik" },
              author: { type: Type.STRING, description: "Nama ulama penyusun" },
              text: { type: Type.STRING, description: "Kutipan teks Arab perkataan ulama" },
              translation: { type: Type.STRING, description: "Terjemahan Indonesia" },
              relevance: { type: Type.STRING, description: "Relevansi penjelasan ulama" }
            },
            required: ["field", "book", "author", "text", "translation", "relevance"]
          },
          description: "Minimal 3 kutipan ulama dari kitab-kitab turats terkenal"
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

    if (!response.text) {
      throw new Error("Gagal menghasilkan konten dari Gemini API.");
    }

    return JSON.parse(response.text.trim());
  };

  const handleGenerate = async (e?: FormEvent, customTheme?: string) => {
    if (e) e.preventDefault();
    const finalTheme = customTheme || themeInput;
    if (!finalTheme.trim()) return;

    setIsLoading(true);
    setError(null);
    stopTts();

    const effectiveApiKey = apiKey.trim() || (((import.meta as any).env?.VITE_GEMINI_API_KEY as string) || "").trim();

    try {
      let data: (SermonMaterial & { error?: string }) | null = null;

      try {
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), 8000); // 8s timeout

        const response = await fetch("/api/generate-ceramah", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "x-api-key": effectiveApiKey,
          },
          body: JSON.stringify({
            theme: finalTheme,
            style: selectedStyle,
            userApiKey: effectiveApiKey,
          }),
          signal: controller.signal,
        });

        clearTimeout(timeoutId);

        const contentType = response.headers.get("content-type") || "";
        if (contentType.includes("application/json")) {
          data = await response.json().catch(() => null);
        }

        if (!response.ok || !data || data.error) {
          throw new Error(data?.error || `Serverless response status ${response.status}`);
        }
      } catch (serverErr: any) {
        console.warn("Backend serverless tidak merespons JSON atau timeout, beralih ke direct client generation...", serverErr);
        if (effectiveApiKey) {
          data = await generateClientSide(finalTheme, selectedStyle, effectiveApiKey);
        } else {
          setApiKeyInput(apiKey);
          setShowApiKeyModal(true);
          throw new Error("Layanan backend serverless (Netlify) tidak merespons atau melebihi batas waktu (timeout). Silakan isi Google AI Studio API Key Anda pada tombol 'Kunci API' di kanan atas untuk memproses kajian langsung dari browser (Client-Side).");
        }
      }

      if (!data) {
        throw new Error("Gagal memproses naskah ceramah.");
      }

      if (data && data.draft) {
        setCurrentMaterial(data);
        saveToHistory(data);
        setActiveTab("summary");
      } else {
        throw new Error("Respon tidak lengkap atau tidak sesuai format yang diharapkan.");
      }
    } catch (err: any) {
      console.error(err);
      setError(err.message || "Terjadi kesalahan tidak terduga saat menghubungi layanan AI.");
    } finally {
      setIsLoading(false);
    }
  };

  const handleCopyText = (text: string, sectionName: string) => {
    navigator.clipboard.writeText(text);
    setCopiedSection(sectionName);
    setTimeout(() => setCopiedSection(null), 2500);
  };

  const handlePrint = () => {
    window.print();
  };

  const handleTts = (text: string) => {
    if (!synthRef.current) {
      alert("Fitur baca teks suara tidak didukung di browser Anda.");
      return;
    }

    if (isPlayingTts) {
      if (isTtsPaused) {
        synthRef.current.resume();
        setIsTtsPaused(false);
      } else {
        synthRef.current.pause();
        setIsTtsPaused(true);
      }
      return;
    }

    synthRef.current.cancel();

    const cleanText = text.replace(/[*#_~`]/g, "");
    const utterance = new SpeechSynthesisUtterance(cleanText);
    utterance.lang = "id-ID";
    utterance.rate = 0.95;

    utterance.onend = () => {
      setIsPlayingTts(false);
      setIsTtsPaused(false);
    };

    utterance.onerror = () => {
      setIsPlayingTts(false);
      setIsTtsPaused(false);
    };

    synthRef.current.speak(utterance);
    setIsPlayingTts(true);
    setIsTtsPaused(false);
  };

  return (
    <div className="min-h-screen bg-emerald-950/20 text-slate-800 flex flex-col font-sans antialiased selection:bg-emerald-200 selection:text-emerald-900">
      {/* HEADER BAR */}
      <header className="bg-gradient-to-r from-emerald-900 via-emerald-800 to-teal-900 text-amber-50 shadow-md sticky top-0 z-30 border-b border-emerald-700/50 print:hidden">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="bg-amber-400/10 p-2 rounded-xl border border-amber-400/30 text-amber-300">
              <BookOpen className="w-6 h-6" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="font-serif text-xl font-bold tracking-tight text-amber-100">
                  Mimbar Turats
                </h1>
                <span className="text-[10px] font-mono uppercase bg-amber-400/20 text-amber-300 px-2 py-0.5 rounded-full border border-amber-400/30">
                  Dakwah AI
                </span>
              </div>
              <p className="text-xs text-emerald-200 hidden sm:block">
                Penyusun Bahan Ceramah Ilmiah berdasarkan Rujukan Kitab Turats
              </p>
            </div>
          </div>

          {/* Desktop Right Nav */}
          <div className="hidden md:flex items-center gap-3">
            <button
              onClick={() => {
                setApiKeyInput(apiKey);
                setShowApiKeyModal(true);
              }}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-all ${
                apiKey.trim()
                  ? "bg-emerald-900/80 hover:bg-emerald-900 text-emerald-200 border border-emerald-600/60"
                  : "bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold shadow-sm"
              }`}
            >
              <KeyRound className="w-3.5 h-3.5" />
              <span>{apiKey.trim() ? "Kunci API" : "Kunci API"}</span>
              <span className={`w-2 h-2 rounded-full ${apiKey.trim() ? "bg-emerald-400 animate-pulse" : "bg-amber-950"}`} />
            </button>

            <button
              onClick={() => setShowHistoryModal(true)}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-800/80 hover:bg-emerald-700/80 text-amber-200 text-xs font-medium border border-emerald-600/50 transition-all"
            >
              <History className="w-3.5 h-3.5" />
              <span>Sejarah Kajian ({history.length})</span>
            </button>

            <button
              onClick={() => setShowGuideModal(true)}
              className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-emerald-200 hover:text-amber-200 text-xs font-medium hover:bg-emerald-800/50 transition-all"
            >
              <HelpCircle className="w-4 h-4" />
              <span className="hidden lg:inline">Panduan Kitab</span>
            </button>
          </div>

          {/* Mobile Menu Toggle */}
          <button
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            className="md:hidden p-2 text-emerald-100 hover:text-white"
          >
            {mobileMenuOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
          </button>
        </div>

        {/* Mobile Dropdown */}
        {mobileMenuOpen && (
          <div className="md:hidden bg-emerald-900 border-b border-emerald-700 p-4 space-y-2">
            <button
              onClick={() => {
                setApiKeyInput(apiKey);
                setShowApiKeyModal(true);
                setMobileMenuOpen(false);
              }}
              className="w-full flex items-center justify-between p-2.5 rounded-lg bg-emerald-800/60 text-amber-200 text-xs font-medium"
            >
              <div className="flex items-center gap-2">
                <KeyRound className="w-4 h-4" />
                <span>Pengaturan Kunci API</span>
              </div>
              <span className={`text-[10px] px-2 py-0.5 rounded ${apiKey.trim() ? "bg-emerald-700 text-emerald-200" : "bg-amber-500 text-slate-900 font-bold"}`}>
                {apiKey.trim() ? "Aktif" : "Opsional"}
              </span>
            </button>

            <button
              onClick={() => {
                setShowHistoryModal(true);
                setMobileMenuOpen(false);
              }}
              className="w-full flex items-center justify-between p-2.5 rounded-lg bg-emerald-800/60 text-amber-200 text-xs font-medium"
            >
              <div className="flex items-center gap-2">
                <History className="w-4 h-4" />
                <span>Riwayat Kajian</span>
              </div>
              <span className="bg-emerald-950 px-2 py-0.5 rounded text-[10px] text-emerald-300">
                {history.length}
              </span>
            </button>

            <button
              onClick={() => {
                setShowGuideModal(true);
                setMobileMenuOpen(false);
              }}
              className="w-full flex items-center gap-2 p-2.5 rounded-lg text-emerald-200 text-xs font-medium"
            >
              <HelpCircle className="w-4 h-4" />
              <span>Panduan Rujukan Kitab Turats</span>
            </button>
          </div>
        )}
      </header>

      {/* MAIN CONTAINER */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-6">
        {/* INPUT & GENERATOR SECTION */}
        <section className="bg-white rounded-2xl shadow-sm border border-emerald-900/10 p-5 sm:p-6 transition-all print:hidden">
          <form onSubmit={(e) => handleGenerate(e)}>
            <div className="space-y-4">
              <div>
                <label htmlFor="themeInput" className="block text-xs font-semibold uppercase tracking-wider text-emerald-900/70 mb-1.5">
                  Tema Ceramah / Ayat / Masalah Fikih:
                </label>
                <div className="relative">
                  <input
                    id="themeInput"
                    type="text"
                    value={themeInput}
                    onChange={(e) => setThemeInput(e.target.value)}
                    placeholder="Contoh: 'Keutamaan Menuntut Ilmu', 'Ancaman Riba Dalam Fikih', 'Menjaga Lisan'..."
                    className="w-full pl-11 pr-4 py-3 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:ring-2 focus:ring-emerald-700/30 focus:border-emerald-700 text-slate-800 placeholder-slate-400 font-medium transition-all"
                  />
                  <Search className="w-5 h-5 text-slate-400 absolute left-3.5 top-3.5" />
                </div>
              </div>

              {/* SUGGESTED THEMES */}
              <div className="flex items-center gap-2 overflow-x-auto pb-1 scrollbar-none text-xs">
                <span className="text-slate-400 text-[11px] font-semibold whitespace-nowrap uppercase">
                  Rekomendasi Tema Klasik:
                </span>
                {SUGGESTED_THEMES.map((item, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => {
                      setThemeInput(item.title);
                      handleGenerate(undefined, item.title);
                    }}
                    className="whitespace-nowrap bg-slate-100 hover:bg-emerald-50 hover:text-emerald-800 text-slate-600 px-3 py-1 rounded-full border border-slate-200/80 transition-all font-medium"
                  >
                    {item.title}
                  </button>
                ))}
              </div>

              {/* STYLE SELECTION GRID */}
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-emerald-900/70 mb-2">
                  Target Audiens & Gaya Bahasa Ceramah:
                </label>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {SPEECH_STYLES.map((style) => {
                    const isSelected = selectedStyle === style.id;
                    return (
                      <button
                        key={style.id}
                        type="button"
                        onClick={() => setSelectedStyle(style.id)}
                        className={`text-left p-2.5 rounded-xl border text-xs transition-all relative ${
                          isSelected
                            ? "bg-emerald-800/10 border-emerald-700 text-emerald-900 font-semibold ring-1 ring-emerald-700/50"
                            : "bg-slate-50 hover:bg-slate-100 border-slate-200 text-slate-600"
                        }`}
                      >
                        <div className="font-medium text-slate-800">{style.name}</div>
                        <div className="text-[10px] text-slate-500 line-clamp-1 mt-0.5">{style.desc}</div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* SUBMIT BUTTON */}
              <div className="pt-2 flex items-center justify-between flex-wrap gap-3">
                <div className="text-xs text-slate-500 flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5 text-amber-600" />
                  <span>Didukung rujukan Tafsir, Hadis Shahih, Atsar Sahabat & Kutipan Turats</span>
                </div>

                <button
                  type="submit"
                  disabled={isLoading || !themeInput.trim()}
                  className="w-full sm:w-auto px-6 py-3 bg-gradient-to-r from-emerald-800 to-teal-800 hover:from-emerald-700 hover:to-teal-700 text-amber-50 font-medium rounded-xl shadow-md disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2 transition-all"
                >
                  {isLoading ? (
                    <>
                      <div className="w-4 h-4 border-2 border-amber-200 border-t-transparent rounded-full animate-spin" />
                      <span>Mengurai Kitab Turats...</span>
                    </>
                  ) : (
                    <>
                      <BookOpen className="w-4 h-4 text-amber-300" />
                      <span>Susun Bahan Ceramah</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          </form>
        </section>

        {/* ERROR STATE */}
        {error && (
          <div className="bg-rose-50 border border-rose-200 text-rose-800 p-4 rounded-xl flex items-start gap-3 shadow-sm">
            <AlertTriangle className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
            <div className="flex-1 text-sm">
              <h3 className="font-semibold text-rose-900 mb-1">Gagal Memproses Kajian Turats</h3>
              <p className="text-xs leading-relaxed">{error}</p>
              <div className="mt-3 flex items-center gap-2">
                <button
                  onClick={() => handleGenerate()}
                  className="px-3 py-1 bg-rose-600 hover:bg-rose-700 text-white text-xs font-medium rounded-lg transition-all"
                >
                  Coba Lagi (Hubungi AI Kembali)
                </button>
              </div>
            </div>
          </div>
        )}

        {/* LOADING DISPLAY WITH ISLAMIC QUOTES */}
        {isLoading && (
          <div className="bg-white rounded-2xl border border-emerald-900/10 p-8 text-center space-y-4 shadow-sm">
            <div className="inline-flex items-center justify-center w-12 h-12 rounded-full bg-emerald-50 text-emerald-800 mb-2 animate-bounce">
              <BookOpen className="w-6 h-6" />
            </div>
            <h3 className="font-serif text-lg font-bold text-emerald-950">
              Sedang Mencari Dalil & Kutipan Turats
            </h3>
            <p className="text-xs text-slate-500 max-w-md mx-auto">
              Sistem AI sedang meneliti tafsir Al-Qur'an, memeriksa syarah hadis, atsar sahabat, serta perkataan para imam mazhab...
            </p>

            <div className="max-w-lg mx-auto bg-amber-50/60 border border-amber-200/60 rounded-xl p-4 text-amber-950 text-xs italic transition-all">
              <p className="font-serif text-sm">"{LOADING_QUOTES[loadingQuoteIndex].quote}"</p>
              <p className="text-[11px] font-sans font-semibold text-amber-800/80 mt-1 not-italic">
                — {LOADING_QUOTES[loadingQuoteIndex].source}
              </p>
            </div>
          </div>
        )}

        {/* MAIN RESULT DISPLAY */}
        {currentMaterial && !isLoading && (
          <div className="space-y-6">
            {/* MATERIAL HEADER */}
            <div className="bg-gradient-to-r from-emerald-900 via-emerald-800 to-teal-900 rounded-2xl p-6 text-amber-50 shadow-md border border-emerald-700">
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div>
                  <div className="flex items-center gap-2 text-amber-300 text-xs font-semibold mb-1">
                    <Award className="w-4 h-4" />
                    <span>Draf Ceramah Ilmiah Sahih</span>
                    <span className="text-emerald-300">• {currentMaterial.style}</span>
                  </div>
                  <h2 className="font-serif text-2xl font-bold text-amber-100">
                    {currentMaterial.themeName}
                  </h2>
                  <div className="flex flex-wrap items-center gap-1.5 mt-3">
                    {currentMaterial.expandedKeywords?.map((kw, i) => (
                      <span key={i} className="text-[11px] bg-emerald-950/60 text-emerald-200 px-2.5 py-0.5 rounded-full border border-emerald-700/60">
                        #{kw}
                      </span>
                    ))}
                  </div>
                </div>

                {/* ACTION BUTTONS */}
                <div className="flex items-center gap-2 flex-wrap print:hidden">
                  <button
                    onClick={() => handleTts(currentMaterial.draft || currentMaterial.summary)}
                    className={`flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-medium border transition-all ${
                      isPlayingTts
                        ? "bg-amber-400 text-slate-950 border-amber-300"
                        : "bg-emerald-800/80 hover:bg-emerald-700 text-amber-100 border-emerald-600/60"
                    }`}
                  >
                    {isPlayingTts ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
                    <span>{isPlayingTts ? (isTtsPaused ? "Lanjutkan Suara" : "Jeda Suara") : "Dengar Suara"}</span>
                  </button>

                  <button
                    onClick={() => handleCopyText(currentMaterial.draft, "draft_all")}
                    className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-emerald-800/80 hover:bg-emerald-700 text-amber-100 text-xs font-medium border border-emerald-600/60 transition-all"
                  >
                    {copiedSection === "draft_all" ? <CheckCircle2 className="w-4 h-4 text-emerald-300" /> : <Copy className="w-4 h-4" />}
                    <span>{copiedSection === "draft_all" ? "Tersalin!" : "Salin Naskah"}</span>
                  </button>

                  <button
                    onClick={handlePrint}
                    className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-emerald-800/80 hover:bg-emerald-700 text-amber-100 text-xs font-medium border border-emerald-600/60 transition-all"
                  >
                    <Printer className="w-4 h-4" />
                    <span>Cetak PDF</span>
                  </button>
                </div>
              </div>
            </div>

            {/* TAB NAVIGATION */}
            <div className="flex overflow-x-auto gap-2 border-b border-slate-200 pb-2 print:hidden scrollbar-none">
              <button
                onClick={() => setActiveTab("summary")}
                className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold whitespace-nowrap transition-all ${
                  activeTab === "summary"
                    ? "bg-emerald-900 text-amber-100 shadow-sm"
                    : "bg-white hover:bg-slate-100 text-slate-600 border border-slate-200"
                }`}
              >
                <Info className="w-4 h-4" />
                <span>Ringkasan & Poin</span>
              </button>

              <button
                onClick={() => setActiveTab("quran")}
                className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold whitespace-nowrap transition-all ${
                  activeTab === "quran"
                    ? "bg-emerald-900 text-amber-100 shadow-sm"
                    : "bg-white hover:bg-slate-100 text-slate-600 border border-slate-200"
                }`}
              >
                <BookOpen className="w-4 h-4" />
                <span>Ayat & Tafsir ({currentMaterial.verses?.length || 0})</span>
              </button>

              <button
                onClick={() => setActiveTab("hadith")}
                className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold whitespace-nowrap transition-all ${
                  activeTab === "hadith"
                    ? "bg-emerald-900 text-amber-100 shadow-sm"
                    : "bg-white hover:bg-slate-100 text-slate-600 border border-slate-200"
                }`}
              >
                <Award className="w-4 h-4" />
                <span>Hadis & Syarah ({currentMaterial.hadiths?.length || 0})</span>
              </button>

              <button
                onClick={() => setActiveTab("atsar")}
                className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold whitespace-nowrap transition-all ${
                  activeTab === "atsar"
                    ? "bg-emerald-900 text-amber-100 shadow-sm"
                    : "bg-white hover:bg-slate-100 text-slate-600 border border-slate-200"
                }`}
              >
                <Clock className="w-4 h-4" />
                <span>Atsar Sahabat ({currentMaterial.atsars?.length || 0})</span>
              </button>

              <button
                onClick={() => setActiveTab("qaul")}
                className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold whitespace-nowrap transition-all ${
                  activeTab === "qaul"
                    ? "bg-emerald-900 text-amber-100 shadow-sm"
                    : "bg-white hover:bg-slate-100 text-slate-600 border border-slate-200"
                }`}
              >
                <FileSpreadsheet className="w-4 h-4" />
                <span>Perkataan Ulama ({currentMaterial.qauls?.length || 0})</span>
              </button>

              <button
                onClick={() => setActiveTab("draft")}
                className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold whitespace-nowrap transition-all ${
                  activeTab === "draft"
                    ? "bg-emerald-900 text-amber-100 shadow-sm"
                    : "bg-white hover:bg-slate-100 text-slate-600 border border-slate-200"
                }`}
              >
                <FileText className="w-4 h-4" />
                <span>Draf Khotbah/Ceramah Complete</span>
              </button>

              <button
                onClick={() => setActiveTab("caution")}
                className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold whitespace-nowrap transition-all ${
                  activeTab === "caution"
                    ? "bg-amber-600 text-white shadow-sm"
                    : "bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200"
                }`}
              >
                <AlertTriangle className="w-4 h-4" />
                <span>Peringatan Ilmiah</span>
              </button>
            </div>

            {/* TAB CONTENT: SUMMARY */}
            {(activeTab === "summary" || typeof window !== "undefined" && window.matchMedia("print").matches) && (
              <div className="bg-white rounded-2xl border border-slate-200/80 p-6 space-y-6 shadow-sm">
                <div>
                  <h3 className="text-xs font-bold uppercase tracking-wider text-emerald-900/80 mb-2 flex items-center gap-1.5">
                    <Info className="w-4 h-4 text-emerald-700" />
                    Ringkasan Eksekutif Ceramah:
                  </h3>
                  <p className="text-sm text-slate-700 leading-relaxed bg-slate-50 p-4 rounded-xl border border-slate-200/60 font-serif">
                    {currentMaterial.summary}
                  </p>
                </div>

                <div>
                  <h3 className="text-xs font-bold uppercase tracking-wider text-emerald-900/80 mb-3">
                    Poin Utama Sistematika Ceramah:
                  </h3>
                  <div className="grid sm:grid-cols-2 gap-3">
                    {currentMaterial.points?.map((pt, i) => (
                      <div key={i} className="flex items-start gap-3 p-3.5 bg-emerald-50/40 rounded-xl border border-emerald-900/10">
                        <span className="w-6 h-6 rounded-full bg-emerald-800 text-amber-100 text-xs font-bold flex items-center justify-center shrink-0">
                          {i + 1}
                        </span>
                        <p className="text-xs text-slate-800 font-medium leading-relaxed mt-0.5">{pt}</p>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {/* TAB CONTENT: QURAN */}
            {activeTab === "quran" && (
              <div className="space-y-4">
                {currentMaterial.verses?.map((verse, i) => (
                  <div key={i} className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-4">
                    <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                      <span className="font-serif font-bold text-sm text-emerald-900 flex items-center gap-2">
                        <BookOpen className="w-4 h-4 text-emerald-700" />
                        {verse.surah}
                      </span>
                      <button
                        onClick={() => handleCopyText(`${verse.surah}\n${verse.arabic}\n${verse.translation}\n${verse.tafsirSummary}`, `verse_${i}`)}
                        className="text-slate-400 hover:text-emerald-700 p-1 text-xs flex items-center gap-1"
                      >
                        {copiedSection === `verse_${i}` ? <CheckCircle2 className="w-4 h-4 text-emerald-600" /> : <Copy className="w-4 h-4" />}
                      </button>
                    </div>

                    <div className="text-right py-3 font-arabic text-2xl sm:text-3xl leading-loose text-slate-900 dir-rtl">
                      {verse.arabic}
                    </div>

                    <div className="space-y-2">
                      <p className="text-xs text-slate-700 italic bg-slate-50 p-3 rounded-lg border border-slate-100">
                        "{verse.translation}"
                      </p>
                      <div className="text-xs text-slate-600 bg-emerald-50/50 p-3.5 rounded-xl border border-emerald-900/10">
                        <span className="font-semibold text-emerald-900 block mb-1">Rujukan Tafsir Turats:</span>
                        {verse.tafsirSummary}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* TAB CONTENT: HADITH */}
            {activeTab === "hadith" && (
              <div className="space-y-4">
                {currentMaterial.hadiths?.map((hadith, i) => (
                  <div key={i} className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-4">
                    <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                      <span className="font-serif font-bold text-sm text-emerald-900 flex items-center gap-2">
                        <Award className="w-4 h-4 text-amber-600" />
                        {hadith.rawi}
                      </span>
                      <span className="text-[10px] bg-amber-100 text-amber-900 px-2 py-0.5 rounded font-semibold">
                        {hadith.status}
                      </span>
                    </div>

                    <div className="text-right py-3 font-arabic text-xl sm:text-2xl leading-loose text-slate-900 dir-rtl">
                      {hadith.arabic}
                    </div>

                    <div className="space-y-2">
                      <p className="text-xs text-slate-700 italic bg-slate-50 p-3 rounded-lg border border-slate-100">
                        "{hadith.translation}"
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* TAB CONTENT: ATSAR */}
            {activeTab === "atsar" && (
              <div className="space-y-4">
                {currentMaterial.atsars?.map((atsar, i) => (
                  <div key={i} className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-3">
                    <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                      <span className="font-serif font-bold text-sm text-emerald-900">
                        {atsar.figure}
                      </span>
                      <span className="text-xs text-slate-500 italic">{atsar.source}</span>
                    </div>

                    <div className="text-right py-2 font-arabic text-xl leading-relaxed text-slate-900 dir-rtl">
                      {atsar.text}
                    </div>

                    <p className="text-xs text-slate-700 bg-slate-50 p-3 rounded-lg">
                      "{atsar.translation}"
                    </p>
                  </div>
                ))}
              </div>
            )}

            {/* TAB CONTENT: QAUL ULAMA */}
            {activeTab === "qaul" && (
              <div className="space-y-4">
                {currentMaterial.qauls?.map((qaul, i) => (
                  <div key={i} className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-3">
                    <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                      <div>
                        <span className="font-serif font-bold text-sm text-emerald-900 block">
                          {qaul.author}
                        </span>
                        <span className="text-xs text-amber-800 font-medium">Kitab: {qaul.book} ({qaul.field})</span>
                      </div>
                    </div>

                    <div className="text-right py-2 font-arabic text-xl leading-relaxed text-slate-900 dir-rtl">
                      {qaul.text}
                    </div>

                    <p className="text-xs text-slate-700 bg-slate-50 p-3 rounded-lg italic">
                      "{qaul.translation}"
                    </p>

                    <p className="text-xs text-emerald-900 bg-emerald-50/60 p-2.5 rounded-lg border border-emerald-100">
                      <strong>Relevansi Dakwah:</strong> {qaul.relevance}
                    </p>
                  </div>
                ))}
              </div>
            )}

            {/* TAB CONTENT: DRAFT COMPLETE */}
            {activeTab === "draft" && (
              <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-4">
                <div className="flex items-center justify-between border-b border-slate-200 pb-4">
                  <h3 className="font-serif font-bold text-base text-emerald-950 flex items-center gap-2">
                    <FileText className="w-5 h-5 text-emerald-700" />
                    Naskah Lengkap Siap Dibaca:
                  </h3>
                  <button
                    onClick={() => handleCopyText(currentMaterial.draft, "draft_tab")}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-800 text-amber-50 text-xs font-medium hover:bg-emerald-700 transition-all"
                  >
                    {copiedSection === "draft_tab" ? <CheckCircle2 className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                    <span>{copiedSection === "draft_tab" ? "Tersalin!" : "Salin Naskah"}</span>
                  </button>
                </div>

                <div className="prose prose-slate max-w-none text-sm leading-relaxed whitespace-pre-wrap font-serif text-slate-800 bg-slate-50/50 p-6 rounded-xl border border-slate-200/60">
                  {currentMaterial.draft}
                </div>
              </div>
            )}

            {/* TAB CONTENT: SCIENTIFIC CAUTION */}
            {activeTab === "caution" && (
              <div className="bg-amber-50 border border-amber-200 rounded-2xl p-6 shadow-sm space-y-3">
                <div className="flex items-center gap-2 text-amber-900 font-bold font-serif text-base">
                  <AlertTriangle className="w-5 h-5 text-amber-700" />
                  <span>Peringatan Amanah Ilmiah Dakwah</span>
                </div>
                <p className="text-xs text-amber-950 leading-relaxed font-medium">
                  {currentMaterial.scientificCaution}
                </p>
                <div className="text-[11px] text-amber-800/80 pt-2 border-t border-amber-200/80">
                  *Setiap da'i & penceramah disunnahkan untuk melakukan muraja'ah (pengecekan ulang) cetakan kitab turats fisik untuk menyelaraskan syarah & konteks jamaah lokal.
                </div>
              </div>
            )}
          </div>
        )}
      </main>

      {/* API KEY MODAL */}
      {showApiKeyModal && (
        <div className="fixed inset-0 bg-slate-950/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-xl border border-slate-200 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2 text-emerald-900 font-serif font-bold text-lg">
                <KeyRound className="w-5 h-5 text-emerald-700" />
                <span>Google AI Studio API Key</span>
              </div>
              <button
                onClick={() => setShowApiKeyModal(false)}
                className="text-slate-400 hover:text-slate-600"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <p className="text-xs text-slate-600 leading-relaxed">
              Jika serverless Netlify mengalami batas waktu (timeout), masukkan Google AI Studio API Key Anda untuk mengaktifkan mode <strong>Direct Client Generation</strong> secara langsung dari browser Anda tanpa kendala.
            </p>

            <form onSubmit={handleSaveApiKey} className="space-y-3">
              <div>
                <label className="block text-xs font-semibold uppercase text-slate-600 mb-1">
                  API Key Kustom:
                </label>
                <input
                  type="password"
                  value={apiKeyInput}
                  onChange={(e) => setApiKeyInput(e.target.value)}
                  placeholder="AIzaSy..."
                  className="w-full px-3 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-mono focus:ring-2 focus:ring-emerald-700/30 focus:border-emerald-700"
                />
              </div>

              <div className="flex items-center justify-between pt-2">
                {apiKey.trim() ? (
                  <button
                    type="button"
                    onClick={handleClearApiKey}
                    className="text-xs text-rose-600 hover:underline flex items-center gap-1 font-medium"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Hapus Kunci</span>
                  </button>
                ) : (
                  <a
                    href="https://aistudio.google.com/app/apikey"
                    target="_blank"
                    rel="noreferrer"
                    className="text-xs text-emerald-800 hover:underline flex items-center gap-1 font-medium"
                  >
                    <span>Dapatkan Key Gratis</span>
                    <ExternalLink className="w-3 h-3" />
                  </a>
                )}

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setShowApiKeyModal(false)}
                    className="px-3 py-2 text-xs font-medium text-slate-600 hover:bg-slate-100 rounded-lg"
                  >
                    Batal
                  </button>
                  <button
                    type="submit"
                    className="px-4 py-2 text-xs font-semibold bg-emerald-800 hover:bg-emerald-700 text-amber-50 rounded-xl shadow-sm"
                  >
                    Simpan Kunci
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* HISTORY MODAL */}
      {showHistoryModal && (
        <div className="fixed inset-0 bg-slate-950/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-2xl w-full p-6 shadow-xl border border-slate-200 space-y-4 max-h-[85vh] flex flex-col">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2 text-emerald-900 font-serif font-bold text-lg">
                <History className="w-5 h-5 text-emerald-700" />
                <span>Riwayat Kajian Ceramah</span>
              </div>
              <button
                onClick={() => setShowHistoryModal(false)}
                className="text-slate-400 hover:text-slate-600"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto space-y-2 pr-1">
              {history.length === 0 ? (
                <div className="text-center py-8 text-xs text-slate-400">
                  Belum ada riwayat ceramah yang tersimpan.
                </div>
              ) : (
                history.map((item) => (
                  <div
                    key={item.id}
                    onClick={() => {
                      setCurrentMaterial(item.material);
                      setShowHistoryModal(false);
                      setActiveTab("summary");
                    }}
                    className="p-3.5 bg-slate-50 hover:bg-emerald-50/50 rounded-xl border border-slate-200/80 cursor-pointer flex items-center justify-between gap-3 transition-all"
                  >
                    <div>
                      <h4 className="font-serif font-bold text-sm text-slate-900">
                        {item.material.themeName}
                      </h4>
                      <p className="text-[11px] text-slate-500 mt-0.5">
                        {new Date(item.timestamp).toLocaleDateString("id-ID", {
                          day: "numeric",
                          month: "short",
                          year: "numeric",
                          hour: "2-digit",
                          minute: "2-digit",
                        })}{" "}
                        • {item.material.style}
                      </p>
                    </div>

                    <div className="flex items-center gap-2">
                      <ChevronRight className="w-4 h-4 text-slate-400" />
                      <button
                        onClick={(e) => deleteHistoryItem(item.id, e)}
                        className="text-slate-400 hover:text-rose-600 p-1"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* GUIDE MODAL */}
      {showGuideModal && (
        <div className="fixed inset-0 bg-slate-950/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 shadow-xl border border-slate-200 space-y-4 max-h-[85vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2 text-emerald-900 font-serif font-bold text-lg">
                <BookOpen className="w-5 h-5 text-emerald-700" />
                <span>Rujukan Kitab Turats Muktabar</span>
              </div>
              <button
                onClick={() => setShowGuideModal(false)}
                className="text-slate-400 hover:text-slate-600"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-3 text-xs text-slate-700 leading-relaxed">
              <p>
                Aplikasi <strong>Mimbar Turats</strong> mengambil rujukan ilmiah dari kitab-kitab turats muktabar berikut:
              </p>

              <div className="bg-emerald-50/60 p-3 rounded-xl border border-emerald-900/10 space-y-1">
                <span className="font-bold text-emerald-900">1. Bidang Tafsir Al-Qur'an:</span>
                <p className="text-slate-600">Tafsir Ath-Thabari, Tafsir Ibnu Katsir, Tafsir Al-Qurthubi, Tafsir Al-Baghawi, Tafsir As-Sa'di, Tafsir Al-Munir.</p>
              </div>

              <div className="bg-emerald-50/60 p-3 rounded-xl border border-emerald-900/10 space-y-1">
                <span className="font-bold text-emerald-900">2. Bidang Hadis & Syarah:</span>
                <p className="text-slate-600">Sahih Bukhari (Fathul Bari - Ibnu Hajar), Sahih Muslim (Al-Minhaj - An-Nawawi), Sunan Abu Dawud (Awn al-Ma'bud), Jami' at-Tirmidhi (Tuhfat al-Ahwadhi).</p>
              </div>

              <div className="bg-emerald-50/60 p-3 rounded-xl border border-emerald-900/10 space-y-1">
                <span className="font-bold text-emerald-900">3. Bidang Fikih Mazhab:</span>
                <p className="text-slate-600">Al-Majmu' Syarh Al-Muhadzdzab, Al-Mughni (Ibnu Qudamah), Bidayatul Mujtahid (Ibnu Rusyd), Al-Umm (Imam Asy-Syafi'i).</p>
              </div>

              <div className="bg-emerald-50/60 p-3 rounded-xl border border-emerald-900/10 space-y-1">
                <span className="font-bold text-emerald-900">4. Bidang Tazkiyatun Nufus & Akhlak:</span>
                <p className="text-slate-600">Ihya 'Ulumuddin (Imam Al-Ghazali), Madarijus Salikin (Ibnul Qayyim), Siyar A'lam An-Nubala (Adz-Dzahabi), Minhajul Qashidin.</p>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* FOOTER */}
      <footer className="bg-emerald-950 text-emerald-200/70 border-t border-emerald-800/50 py-6 text-center text-xs print:hidden mt-auto">
        <div className="max-w-7xl mx-auto px-4 flex flex-col sm:flex-row items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <BookOpen className="w-4 h-4 text-amber-400" />
            <span className="font-serif font-semibold text-amber-100">Mimbar Turats AI</span>
            <span>— Asisten Penyusun Khotbah & Ceramah Ilmiah</span>
          </div>
          <p className="text-[11px] text-emerald-400/80">
            © {new Date().getFullYear()} Mimbar Turats. Rujukan Kitab Kuning Muktabar Salafush Shalih.
          </p>
        </div>
      </footer>
    </div>
  );
}