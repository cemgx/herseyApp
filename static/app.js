const TOKEN = window.__LV_TOKEN__;
let OUTPUT_DIR = localStorage.getItem("lv_output_dir") || window.__LV_OUTPUT_DIR__;
let ACTIVE_CAT = "all";
let SEARCH_Q = "";
let CURRENT_TOOL = null;
let SELECTED_FILES = [];

// Inline Crisp SVG Icons (100% offline)
const ICONS = {
  merge: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M8 6l4-4 4 4"/><path d="M12 2v10.3a4 4 0 0 1-1.17 2.83L4 22"/><path d="M20 22l-5-5"/></svg>`,
  split: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M16 3h5v5"/><path d="M8 3H3v5"/><path d="M12 22v-8.3a4 4 0 0 0-1.17-2.83L3 3"/><path d="M21 3l-7.5 7.5"/></svg>`,
  compress: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 14h6v6"/><path d="M20 10h-6V4"/><path d="M14 10l7-7"/><path d="M3 21l7-7"/></svg>`,
  lock: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg>`,
  rotate: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 12a9 9 0 1 1-9-9c2.52 0 4.93 1 6.74 2.74L21 8"/><path d="M21 3v5h-5"/></svg>`,
  image: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/><path d="M21 15l-5-5L5 21"/></svg>`,
  text: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6"/><path d="M16 13H8"/><path d="M16 17H8"/></svg>`,
  stamp: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M5 22h14"/><path d="M19.27 13.73A2.5 2.5 0 0 0 17.5 13h-11A2.5 2.5 0 0 0 4 15.5V17a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-1.5c0-.66-.26-1.3-.73-1.77z"/><path d="M14 13V8.5C14 7 15 7 15 5a3 3 0 0 0-6 0c0 2 1 2 1 3.5V13"/></svg>`,
  scissors: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="6" cy="6" r="3"/><circle cx="6" cy="18" r="3"/><path d="M20 4L8.12 15.88"/><path d="M14.47 14.48L20 20"/><path d="M8.12 8.12L12 12"/></svg>`,
  video: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="2" y="4" width="20" height="16" rx="2"/><path d="M10 9l5 3-5 3V9z"/></svg>`,
  audio: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/></svg>`,
  sliders: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="4" y1="21" x2="4" y2="14"/><line x1="4" y1="10" x2="4" y2="3"/><line x1="12" y1="21" x2="12" y2="12"/><line x1="12" y1="8" x2="12" y2="3"/><line x1="20" y1="21" x2="20" y2="16"/><line x1="20" y1="12" x2="20" y2="3"/></svg>`,
  shield: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><path d="M9 12l2 2 4-4"/></svg>`,
  qr: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/><path d="M14 14h3v3h-3zM20 14v3h-3M14 20h7"/></svg>`,
  key: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="7.5" cy="15.5" r="5.5"/><path d="M21 2l-9.6 9.6"/><path d="M15.5 7.5l3 3L22 7l-3-3"/></svg>`,
  hash: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="4" y1="9" x2="20" y2="9"/><line x1="4" y1="15" x2="20" y2="15"/><line x1="10" y1="3" x2="8" y2="21"/><line x1="16" y1="3" x2="14" y2="21"/></svg>`,
  code: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="16 18 22 12 16 6"/><polyline points="8 6 2 12 8 18"/></svg>`,
  swap: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M16 3l4 4-4 4"/><path d="M20 7H4"/><path d="M8 21l-4-4 4-4"/><path d="M4 17h16"/></svg>`,
};

const CAT_LABELS = {
  pdf: "PDF",
  video: "Video",
  audio: "Ses",
  image: "Görsel",
  privacy: "Gizlilik",
};

const TOOLS = [
  // PDF
  {
    id: "pdf_merge", cat: "pdf", icon: "merge",
    title: "PDF Birleştir",
    desc: "Birden fazla PDF dosyasını istediğiniz sırada tek belgede birleştirin.",
    keywords: "pdf birlestir merge ekle uc uca",
    multiple: true, reorder: true, filter: "PDF Dosyaları (*.pdf)", accept: ".pdf",
    fields: [{ name: "output_name", label: "Çıktı Dosya Adı (Opsiyonel)", type: "text", placeholder: "birlesmis_pdf" }],
  },
  {
    id: "pdf_split", cat: "pdf", icon: "split",
    title: "PDF Böl & Sayfa Çıkar",
    desc: "Belirli sayfaları (örn. 1-3, 5) ayırın veya her sayfayı tek tek bölün.",
    keywords: "pdf bol ayir sayfa cikar split",
    multiple: false, filter: "PDF Dosyaları (*.pdf)", accept: ".pdf",
    fields: [
      { name: "mode", label: "Bölme Modu", type: "select", value: "range", options: [["range", "Belirli sayfa aralığını çıkar"], ["all", "Her sayfayı ayrı PDF yap"]] },
      { name: "pages", label: "Sayfa Aralığı (Mod: aralık)", type: "text", placeholder: "Örn: 1-3, 5, 8-10" },
    ],
  },
  {
    id: "pdf_compress", cat: "pdf", icon: "compress",
    title: "PDF Sıkıştır",
    desc: "Büyük PDF dosyalarını yerel olarak küçültün ve optimize edin.",
    keywords: "pdf sikistir kucult boyut compress optimize",
    multiple: true, filter: "PDF Dosyaları (*.pdf)", accept: ".pdf",
    fields: [
      { name: "level", label: "Sıkıştırma Seviyesi", type: "select", value: "medium", options: [["low", "Düşük (Sadece yapısal temizlik)"], ["medium", "Orta (Dengeli kalite/boyut)"], ["high", "Yüksek (Maksimum küçültme)"]] },
    ],
  },
  {
    id: "pdf_security", cat: "pdf", icon: "lock",
    title: "PDF Şifrele / Şifre Kaldır",
    desc: "PDF'lerinizi AES-256 ile kilitleyin veya şifresini bildiğiniz PDF'i açın.",
    keywords: "pdf sifrele kilit parola kaldir unlock protect",
    multiple: false, filter: "PDF Dosyaları (*.pdf)", accept: ".pdf",
    fields: [
      { name: "action", label: "İşlem", type: "select", value: "encrypt", options: [["encrypt", "PDF'i Şifrele (AES-256)"], ["decrypt", "PDF Şifresini Kaldır"]] },
      { name: "password", label: "Parola", type: "password", placeholder: "Güçlü bir parola girin" },
    ],
  },
  {
    id: "pdf_rotate", cat: "pdf", icon: "rotate",
    title: "PDF Sayfa Döndür",
    desc: "Ters veya yan taranmış PDF sayfalarını 90°, 180° veya 270° çevirin.",
    keywords: "pdf dondur cevir rotate yan ters",
    multiple: true, filter: "PDF Dosyaları (*.pdf)", accept: ".pdf",
    fields: [
      { name: "angle", label: "Döndürme Açısı", type: "select", value: "90", options: [["90", "90° Saat yönünde"], ["180", "180° Ters çevir"], ["270", "90° Sola (270°)"]] },
      { name: "pages", label: "Sayfalar (Boş = Tümü)", type: "text", placeholder: "Örn: 1, 3-5" },
    ],
  },
  {
    id: "pdf_from_images", cat: "pdf", icon: "image",
    title: "Görsellerden PDF Yap",
    desc: "JPG, PNG, WEBP fotoğrafları sıralı şekilde tek PDF belgesine dönüştürün.",
    keywords: "jpg png resim gorsel pdf yap olustur",
    multiple: true, reorder: true, filter: "Görseller (*.png;*.jpg;*.jpeg;*.webp;*.bmp)", accept: "image/*",
    fields: [
      { name: "page_size", label: "Sayfa Düzeni", type: "select", value: "fit", options: [["fit", "Görsel Boyutuna Uydur"], ["a4", "A4 Sayfasına Ortala"]] },
      { name: "output_name", label: "PDF Adı", type: "text", placeholder: "gorsellerden_pdf" },
    ],
  },
  {
    id: "pdf_to_images", cat: "pdf", icon: "image",
    title: "PDF → Görsele Çevir",
    desc: "PDF sayfalarını yüksek çözünürlüklü PNG veya JPG olarak dışa aktarın.",
    keywords: "pdf png jpg resim gorsel cevir export",
    multiple: false, filter: "PDF Dosyaları (*.pdf)", accept: ".pdf",
    fields: [
      { name: "fmt", label: "Format", type: "select", value: "png", options: [["png", "PNG (Kayıpsız)"], ["jpg", "JPG (Daha küçük)"]] },
      { name: "dpi", label: "Çözünürlük (DPI)", type: "select", value: "200", options: [["150", "150 DPI (Standart)"], ["200", "200 DPI (Yüksek)"], ["300", "300 DPI (Baskı Kalitesi)"]] },
    ],
  },
  {
    id: "pdf_extract_text", cat: "pdf", icon: "text",
    title: "PDF Metin Çıkar",
    desc: "PDF içindeki tüm metinleri kopyalayın veya .txt dosyası olarak kaydedin.",
    keywords: "pdf metin yazi cikar txt text copy",
    multiple: false, filter: "PDF Dosyaları (*.pdf)", accept: ".pdf",
    fields: [{ name: "save_txt", label: ".txt dosyası olarak da kaydet", type: "checkbox", value: true }],
  },
  {
    id: "pdf_watermark", cat: "pdf", icon: "stamp",
    title: "PDF Filigran (Damga) Ekle",
    desc: "Kimlik/belge paylaşırken 'Sadece X Kurumu İçindir' gibi çapraz damga ekleyin.",
    keywords: "pdf filigran damga watermark gizli kimlik ikametgah",
    multiple: true, filter: "PDF Dosyaları (*.pdf)", accept: ".pdf",
    fields: [
      { name: "text", label: "Filigran Metni (Türkçe destekli)", type: "text", value: "GİZLİ • SADECE İLGİLİ KURUM İÇİNDİR", full: true },
      { name: "opacity", label: "Saydamlık (0.1 - 0.8)", type: "number", value: 0.25, step: 0.05, min: 0.1, max: 0.8 },
      { name: "font_size", label: "Yazı Boyutu", type: "number", value: 36, min: 14, max: 96 },
      { name: "angle", label: "Açı", type: "select", value: "45", options: [["45", "45° Çapraz"], ["0", "0° Yatay"]] },
    ],
  },

  // VIDEO
  {
    id: "video_trim", cat: "video", icon: "scissors",
    title: "Video Kırp (Kayıpsız)",
    desc: "Canlı önizleme ile MP4/MKV videoları sıfır kalite kaybıyla saniyeler içinde kesin.",
    keywords: "video mp4 kirp kes trim kayipsiz lossless",
    multiple: false, preview: "video", filter: "Video Dosyaları (*.mp4;*.mkv;*.mov;*.webm;*.avi)", accept: "video/*",
    fields: [
      { name: "start", label: "Başlangıç (SS veya DD:SS)", type: "text", placeholder: "00:00:00" },
      { name: "end", label: "Bitiş (SS veya DD:SS)", type: "text", placeholder: "00:00:15" },
      { name: "mode", label: "Kesim Modu", type: "select", value: "lossless", options: [["lossless", "Kayıpsız & Anında (-c copy)"], ["precise", "Kare Hassasiyetli (Yeniden Kodla)"]] },
    ],
  },
  {
    id: "video_merge", cat: "video", icon: "merge",
    title: "Video Birleştir",
    desc: "Birden fazla MP4/MOV videoyu sıralayıp kayıpsız olarak uç uca birleştirin.",
    keywords: "video mp4 birlestir merge concat",
    multiple: true, reorder: true, filter: "Video Dosyaları (*.mp4;*.mkv;*.mov;*.webm)", accept: "video/*",
    fields: [
      { name: "mode", label: "Birleştirme Modu", type: "select", value: "lossless", options: [["lossless", "Kayıpsız (Aynı format/çözünürlükler için)"], ["reencode", "Uyumlu Birleştir (Farklı videolar için)"]] },
      { name: "output_name", label: "Çıktı Adı", type: "text", placeholder: "birlesmis_video" },
    ],
  },
  {
    id: "video_compress", cat: "video", icon: "compress",
    title: "Video Sıkıştır",
    desc: "WhatsApp / E-posta için büyük videoların boyutunu H.264 ile küçültün.",
    keywords: "video mp4 sikistir kucult whatsapp compress",
    multiple: false, filter: "Video Dosyaları (*.mp4;*.mkv;*.mov;*.avi;*.webm)", accept: "video/*",
    fields: [
      { name: "preset", label: "Kalite / Boyut Dengesi", type: "select", value: "balanced", options: [["high", "Yüksek Kalite (CRF 20)"], ["balanced", "Dengeli (CRF 25)"], ["small", "En Küçük Boyut (CRF 30)"]] },
      { name: "resolution", label: "Çözünürlük", type: "select", value: "keep", options: [["keep", "Orijinali Koru"], ["1080", "Maks. 1080p"], ["720", "Maks. 720p"], ["480", "Maks. 480p"]] },
    ],
  },
  {
    id: "video_to_gif", cat: "video", icon: "video",
    title: "Video → GIF Yap",
    desc: "Videonun seçtiğiniz kesitini canlı renk paletli akıcı GIF'e dönüştürün.",
    keywords: "video mp4 gif cevir animasyon",
    multiple: false, preview: "video", filter: "Video Dosyaları (*.mp4;*.mkv;*.mov;*.webm)", accept: "video/*",
    fields: [
      { name: "start", label: "Başlangıç", type: "text", placeholder: "00:00:00" },
      { name: "end", label: "Bitiş", type: "text", placeholder: "00:00:05" },
      { name: "fps", label: "FPS", type: "select", value: "15", options: [["10", "10 FPS"], ["15", "15 FPS (Önerilen)"], ["20", "20 FPS"]] },
      { name: "width", label: "Genişlik (px)", type: "select", value: "480", options: [["360", "360 px"], ["480", "480 px"], ["640", "640 px"]] },
    ],
  },
  {
    id: "video_audio_ops", cat: "video", icon: "audio",
    title: "Videodan Ses Ayır / Sessize Al",
    desc: "Videonun sesini MP3/WAV olarak çıkarın veya videoyu kayıpsız sessize alın.",
    keywords: "video mp3 ses cikar ayir mute sessiz",
    multiple: false, filter: "Video Dosyaları (*.mp4;*.mkv;*.mov;*.webm;*.avi)", accept: "video/*",
    fields: [
      { name: "action", label: "İşlem", type: "select", value: "extract_mp3", options: [["extract_mp3", "Sesi MP3 Olarak Çıkar"], ["extract_wav", "Sesi WAV Olarak Çıkar"], ["mute", "Videonun Sesini Sil (Kayıpsız)"]] },
    ],
  },
  {
    id: "video_convert", cat: "video", icon: "swap",
    title: "Video Format Dönüştür",
    desc: "MP4, MKV, MOV ve WebM formatları arasında temiz dönüşüm yapın.",
    keywords: "video format cevir donustur mp4 mkv mov webm",
    multiple: false, filter: "Video Dosyaları (*.mp4;*.mkv;*.mov;*.webm;*.avi)", accept: "video/*",
    fields: [
      { name: "fmt", label: "Hedef Format", type: "select", value: "mp4", options: [["mp4", "MP4 (H.264)"], ["mkv", "MKV"], ["mov", "MOV"], ["webm", "WebM (VP9)"]] },
    ],
  },

  // AUDIO
  {
    id: "audio_trim", cat: "audio", icon: "scissors",
    title: "Ses / MP3 Kırp",
    desc: "Canlı ses oynatıcı üzerinden MP3/WAV dosyalarını anında kırpın.",
    keywords: "mp3 ses kirp kes trim zil sesi",
    multiple: false, preview: "audio", filter: "Ses Dosyaları (*.mp3;*.wav;*.m4a;*.ogg;*.flac)", accept: "audio/*",
    fields: [
      { name: "start", label: "Başlangıç", type: "text", placeholder: "00:00:00" },
      { name: "end", label: "Bitiş", type: "text", placeholder: "00:00:30" },
      { name: "mode", label: "Mod", type: "select", value: "lossless", options: [["lossless", "Kayıpsız Kırpma"], ["reencode", "Yeniden Kodla (Hassas)"]] },
    ],
  },
  {
    id: "audio_merge", cat: "audio", icon: "merge",
    title: "Ses / MP3 Birleştir",
    desc: "Birden fazla ses kaydını veya şarkıyı sırayla tek dosyada birleştirin.",
    keywords: "mp3 ses birlestir merge kayit",
    multiple: true, reorder: true, filter: "Ses Dosyaları (*.mp3;*.wav;*.m4a;*.ogg;*.flac)", accept: "audio/*",
    fields: [
      { name: "fmt", label: "Çıktı Formatı", type: "select", value: "mp3", options: [["mp3", "MP3 (192 kbps)"], ["wav", "WAV (Kayıpsız)"], ["m4a", "M4A (AAC)"]] },
      { name: "output_name", label: "Çıktı Adı", type: "text", placeholder: "birlesmis_ses" },
    ],
  },
  {
    id: "audio_convert", cat: "audio", icon: "swap",
    title: "Ses Format Dönüştür",
    desc: "MP3, WAV, FLAC, OGG ve M4A arasında toplu format dönüşümü yapın.",
    keywords: "ses mp3 wav flac ogg m4a cevir donustur",
    multiple: true, filter: "Ses Dosyaları (*.mp3;*.wav;*.m4a;*.ogg;*.flac;*.aac)", accept: "audio/*",
    fields: [
      { name: "fmt", label: "Hedef Format", type: "select", value: "mp3", options: [["mp3", "MP3"], ["wav", "WAV"], ["flac", "FLAC"], ["m4a", "M4A"], ["ogg", "OGG"]] },
      { name: "bitrate", label: "Bit Hızı (MP3/OGG/M4A)", type: "select", value: "192k", options: [["128k", "128 kbps"], ["192k", "192 kbps"], ["320k", "320 kbps (Yüksek)"]] },
    ],
  },
  {
    id: "audio_adjust", cat: "audio", icon: "sliders",
    title: "Ses Seviyesi & Hız Ayarla",
    desc: "Kısık kayıtların sesini yükseltin (dB) veya konuşma/müzik hızını ayarlayın.",
    keywords: "ses yukselt volume desibel hiz speed yavaslat",
    multiple: false, filter: "Ses Dosyaları (*.mp3;*.wav;*.m4a;*.ogg)", accept: "audio/*",
    fields: [
      { name: "volume_db", label: "Ses Değişimi (dB, -20 ile +20)", type: "number", value: 3, min: -20, max: 20, step: 1 },
      { name: "speed", label: "Hız Çarpanı (0.5x - 2.0x)", type: "number", value: 1.0, min: 0.5, max: 2.0, step: 0.05 },
    ],
  },

  // IMAGE
  {
    id: "img_convert", cat: "image", icon: "swap",
    title: "Görsel Format Dönüştür",
    desc: "PNG, JPG, WEBP, BMP ve Windows ikonu (ICO) arasında toplu dönüşüm.",
    keywords: "resim gorsel png jpg webp ico cevir donustur",
    multiple: true, filter: "Görseller (*.png;*.jpg;*.jpeg;*.webp;*.bmp;*.tiff)", accept: "image/*",
    fields: [
      { name: "fmt", label: "Hedef Format", type: "select", value: "webp", options: [["webp", "WEBP (Web İçin En Hafif)"], ["png", "PNG"], ["jpg", "JPG"], ["ico", "ICO (Windows İkonu)"], ["bmp", "BMP"]] },
      { name: "quality", label: "Kalite (JPG/WEBP)", type: "number", value: 90, min: 30, max: 100 },
    ],
  },
  {
    id: "img_compress", cat: "image", icon: "compress",
    title: "Görsel Sıkıştır & Boyutlandır",
    desc: "Fotoğrafların dosya boyutunu düşürün ve maksimum genişliğini ayarlayın.",
    keywords: "resim gorsel sikistir boyutlandir resize kucult",
    multiple: true, filter: "Görseller (*.png;*.jpg;*.jpeg;*.webp)", accept: "image/*",
    fields: [
      { name: "quality", label: "Kalite (%20 - %95)", type: "number", value: 75, min: 20, max: 95 },
      { name: "max_width", label: "Maks. Genişlik px (0 = Değiştirme)", type: "number", value: 0, min: 0, max: 8000 },
    ],
  },
  {
    id: "img_strip_exif", cat: "image", icon: "shield",
    title: "EXIF & Konum Verisi Temizle",
    desc: "Fotoğraflardaki gizli GPS koordinatı, telefon modeli ve çekim bilgilerini silin.",
    keywords: "exif gps konum metadata gizlilik temizle sil fotograf",
    multiple: true, filter: "Görseller (*.jpg;*.jpeg;*.png;*.webp)", accept: "image/*",
    fields: [],
  },
  {
    id: "img_transform", cat: "image", icon: "rotate",
    title: "Görsel Döndür & Aynala",
    desc: "Görselleri toplu olarak döndürün veya yatay/dikey ters çevirin.",
    keywords: "resim gorsel dondur cevir aynala flip rotate",
    multiple: true, filter: "Görseller (*.png;*.jpg;*.jpeg;*.webp)", accept: "image/*",
    fields: [
      { name: "action", label: "Dönüşüm", type: "select", value: "rot90", options: [["rot90", "90° Sağa Döndür"], ["rot270", "90° Sola Döndür"], ["rot180", "180° Döndür"], ["flip_h", "Yatay Aynala"], ["flip_v", "Dikey Aynala"]] },
    ],
  },

  // PRIVACY & UTILS
  {
    id: "file_encrypt", cat: "privacy", icon: "lock",
    title: "AES-256 Dosya Kasası",
    desc: "Herhangi bir dosyayı askeri düzeyde AES-256-GCM ile şifreleyin (.lvault) veya çözün.",
    keywords: "dosya sifrele kasa aes gizli kilitle coz lvault",
    multiple: true, filter: "Tüm Dosyalar (*.*)", accept: "*/*",
    fields: [
      { name: "action", label: "İşlem", type: "select", value: "encrypt", options: [["encrypt", "Dosyaları Şifrele (.lvault)"], ["decrypt", ".lvault Dosyasını Çöz"]] },
      { name: "password", label: "Kasa Parolası", type: "password", placeholder: "Unutmayacağınız güçlü parola" },
    ],
  },
  {
    id: "qr_generate", cat: "privacy", icon: "qr",
    title: "Çevrimdışı QR Kod Üretici",
    desc: "Wi-Fi, IBAN, web bağlantısı veya metin için internetsiz yüksek kaliteli QR üretin.",
    keywords: "qr kod olustur uret wifi iban barkod",
    noFiles: true,
    fields: [
      { name: "content", label: "QR İçeriği (Metin, URL, IBAN vb.)", type: "textarea", placeholder: "https://... veya TR00 0000 ...", full: true },
      { name: "box_size", label: "Boyut Ölçeği (4-20)", type: "number", value: 10, min: 4, max: 20 },
      { name: "save_file", label: "PNG olarak çıktı klasörüne de kaydet", type: "checkbox", value: true },
    ],
  },
  {
    id: "password_gen", cat: "privacy", icon: "key",
    title: "Güçlü Parola Üretici",
    desc: "Kriptografik rastgelelikle kırılması imkansız parolalar oluşturun.",
    keywords: "sifre parola uretici password generator guvenli",
    noFiles: true,
    fields: [
      { name: "length", label: "Parola Uzunluğu (6-128)", type: "number", value: 20, min: 6, max: 128 },
      { name: "upper", label: "Büyük Harf (A-Z)", type: "checkbox", value: true },
      { name: "lower", label: "Küçük Harf (a-z)", type: "checkbox", value: true },
      { name: "digits", label: "Rakam (0-9)", type: "checkbox", value: true },
      { name: "symbols", label: "Sembol (!@#$)", type: "checkbox", value: true },
    ],
  },
  {
    id: "file_hash", cat: "privacy", icon: "hash",
    title: "Dosya Hash & Bütünlük Kontrolü",
    desc: "İndirdiğiniz dosyaların MD5, SHA-1, SHA-256 ve SHA-512 imzalarını doğrulayın.",
    keywords: "hash sha256 md5 checksum dogrula guvenlik",
    multiple: false, filter: "Tüm Dosyalar (*.*)", accept: "*/*",
    fields: [
      { name: "compare_hash", label: "Karşılaştırılacak Hash (Opsiyonel)", type: "text", placeholder: "Beklenen SHA-256 veya MD5 değerini yapıştırın", full: true },
    ],
  },
  {
    id: "text_studio", cat: "privacy", icon: "code",
    title: "JSON / Base64 / Metin Stüdyosu",
    desc: "JSON biçimlendir, Base64 & URL kodla/çöz, karakter/kelime say — anında çevrimdışı.",
    keywords: "json base64 url decode encode metin kelime sayaci format",
    noFiles: true, clientOnly: true,
    fields: [],
  },
];

// Helpers
const $ = (sel) => document.querySelector(sel);

function normalizeTR(str) {
  return (str || "")
    .toLocaleLowerCase("tr-TR")
    .replace(/ğ/g, "g").replace(/ü/g, "u").replace(/ş/g, "s")
    .replace(/ı/g, "i").replace(/ö/g, "o").replace(/ç/g, "c");
}

function formatBytes(bytes) {
  if (!bytes || bytes <= 0) return "0 B";
  const units = ["B", "KB", "MB", "GB"];
  const i = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1);
  return `${(bytes / Math.pow(1024, i)).toFixed(i === 0 ? 0 : 2)} ${units[i]}`;
}

function formatTimeSec(sec) {
  const s = Math.max(0, sec || 0);
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const r = (s % 60).toFixed(1).padStart(4, "0");
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}:${r}`;
}

function toast(msg, type = "info") {
  const el = document.createElement("div");
  el.className = `toast ${type}`;
  el.textContent = msg;
  $("#toastStack").appendChild(el);
  setTimeout(() => el.remove(), 3400);
}

async function apiPost(url, body) {
  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json", "X-LV-Token": TOKEN },
    body: JSON.stringify(body),
  });
  const data = await res.json();
  if (!res.ok || !data.ok) throw new Error(data.error || "Bir hata oluştu.");
  return data;
}

function revealPath(path) {
  if (window.pywebview?.api?.reveal_in_explorer) {
    window.pywebview.api.reveal_in_explorer(path);
  } else {
    apiPost("/api/fs/reveal", { path }).catch(() => {});
  }
}

function openFile(path) {
  if (window.pywebview?.api?.open_file) {
    window.pywebview.api.open_file(path);
  } else {
    apiPost("/api/fs/open", { path }).catch(() => {});
  }
}

async function pickOutputFolder() {
  if (window.pywebview?.api?.pick_folder) {
    const dir = await window.pywebview.api.pick_folder();
    if (dir) {
      OUTPUT_DIR = dir;
      localStorage.setItem("lv_output_dir", dir);
      updateOutPathHint();
      toast("Çıktı klasörü güncellendi.", "success");
    }
  } else {
    revealPath(OUTPUT_DIR);
  }
}

function updateOutPathHint() {
  const el = $("#outPathHint");
  if (el) el.textContent = `Çıktı: ${OUTPUT_DIR}`;
}

// Render Tools Grid
function renderGrid() {
  const q = normalizeTR(SEARCH_Q.trim());
  const grid = $("#toolsGrid");
  const filtered = TOOLS.filter((t) => {
    if (ACTIVE_CAT !== "all" && t.cat !== ACTIVE_CAT) return false;
    if (!q) return true;
    const hay = normalizeTR(`${t.title} ${t.desc} ${t.keywords} ${CAT_LABELS[t.cat]}`);
    return hay.includes(q);
  });

  grid.innerHTML = "";
  $("#emptyState").classList.toggle("hidden", filtered.length > 0);

  filtered.forEach((tool, idx) => {
    const card = document.createElement("article");
    card.className = "tool-card";
    card.style.animationDelay = `${Math.min(idx * 22, 240)}ms`;
    card.innerHTML = `
      <div class="card-top">
        <div class="card-icon cat-${tool.cat}">${ICONS[tool.icon] || ICONS.shield}</div>
        <span class="card-badge">${CAT_LABELS[tool.cat]}</span>
      </div>
      <div class="card-title">${tool.title}</div>
      <div class="card-desc">${tool.desc}</div>
    `;
    card.addEventListener("mousemove", (e) => {
      const r = card.getBoundingClientRect();
      card.style.setProperty("--mx", `${e.clientX - r.left}px`);
      card.style.setProperty("--my", `${e.clientY - r.top}px`);
    });
    card.addEventListener("click", () => openToolModal(tool));
    grid.appendChild(card);
  });
}

// Modal Workspace
function openToolModal(tool) {
  CURRENT_TOOL = tool;
  SELECTED_FILES = [];

  $("#modalTitle").textContent = tool.title;
  $("#modalDesc").textContent = tool.desc;
  const iconEl = $("#modalIcon");
  iconEl.className = `card-icon cat-${tool.cat}`;
  iconEl.innerHTML = ICONS[tool.icon] || ICONS.shield;

  updateOutPathHint();
  $("#modalFooter").classList.toggle("hidden", !!tool.clientOnly);
  $("#runBtn .btn-text").textContent = tool.id === "password_gen" ? "Yeni Parola Üret" : "İşlemi Başlat";

  if (tool.clientOnly && tool.id === "text_studio") {
    renderTextStudio();
  } else {
    renderStandardWorkspace(tool);
  }

  $("#modalBackdrop").classList.remove("hidden");
}

function closeToolModal() {
  $("#modalBackdrop").classList.add("hidden");
  CURRENT_TOOL = null;
  SELECTED_FILES = [];
}

function renderStandardWorkspace(tool) {
  const body = $("#modalBody");
  body.innerHTML = "";

  if (!tool.noFiles) {
    const dz = document.createElement("div");
    dz.className = "dropzone";
    dz.id = "dropzone";
    dz.innerHTML = `
      <div style="font-size:26px">📂</div>
      <div class="dropzone-title">${tool.multiple ? "Dosyaları buraya sürükleyin veya seçmek için tıklayın" : "Dosyayı buraya sürükleyin veya seçmek için tıklayın"}</div>
      <div class="dropzone-sub">Tamamen yerel işlenir • Hiçbir dosya internete yüklenmez</div>
      <input type="file" id="hiddenFileInput" class="hidden" ${tool.multiple ? "multiple" : ""} accept="${tool.accept || "*/*"}" />
    `;
    body.appendChild(dz);

    const fileList = document.createElement("div");
    fileList.className = "file-list";
    fileList.id = "fileList";
    body.appendChild(fileList);

    if (tool.preview) {
      const prev = document.createElement("div");
      prev.id = "mediaPreviewWrap";
      prev.className = "hidden";
      body.appendChild(prev);
    }

    setupDropzone(dz, tool);
  }

  if (tool.fields && tool.fields.length) {
    const grid = document.createElement("div");
    grid.className = "options-grid";
    grid.id = "optionsGrid";

    const checkboxes = tool.fields.filter((f) => f.type === "checkbox");
    const others = tool.fields.filter((f) => f.type !== "checkbox");

    others.forEach((f) => {
      const wrap = document.createElement("div");
      wrap.className = `field ${f.full ? "full" : ""}`;
      let ctrl = "";
      if (f.type === "select") {
        const opts = f.options.map(([v, l]) => `<option value="${v}" ${v === f.value ? "selected" : ""}>${l}</option>`).join("");
        ctrl = `<select data-opt="${f.name}">${opts}</select>`;
      } else if (f.type === "textarea") {
        ctrl = `<textarea data-opt="${f.name}" placeholder="${f.placeholder || ""}">${f.value || ""}</textarea>`;
      } else {
        ctrl = `<input type="${f.type}" data-opt="${f.name}" value="${f.value ?? ""}" placeholder="${f.placeholder || ""}" ${f.min !== undefined ? `min="${f.min}"` : ""} ${f.max !== undefined ? `max="${f.max}"` : ""} ${f.step !== undefined ? `step="${f.step}"` : ""} />`;
      }
      wrap.innerHTML = `<label>${f.label}</label>${ctrl}`;
      grid.appendChild(wrap);
    });

    if (checkboxes.length) {
      const row = document.createElement("div");
      row.className = "field full checkbox-row";
      checkboxes.forEach((f) => {
        const lbl = document.createElement("label");
        lbl.className = "checkbox-item";
        lbl.innerHTML = `<input type="checkbox" data-opt="${f.name}" ${f.value ? "checked" : ""} /> <span>${f.label}</span>`;
        row.appendChild(lbl);
      });
      grid.appendChild(row);
    }
    body.appendChild(grid);
  }

  const resArea = document.createElement("div");
  resArea.id = "resultArea";
  body.appendChild(resArea);
}

function setupDropzone(dz, tool) {
  const input = dz.querySelector("#hiddenFileInput");

  dz.addEventListener("click", async () => {
    if (window.pywebview?.api?.pick_files) {
      const picked = await window.pywebview.api.pick_files(!!tool.multiple, tool.filter || "Tüm Dosyalar (*.*)");
      if (picked && picked.length) addPickedFiles(picked, tool);
    } else {
      input.click();
    }
  });

  input.addEventListener("change", async () => {
    if (input.files.length) await uploadDroppedFiles(Array.from(input.files), tool);
    input.value = "";
  });

  dz.addEventListener("dragover", (e) => {
    e.preventDefault();
    dz.classList.add("dragover");
  });
  dz.addEventListener("dragleave", () => dz.classList.remove("dragover"));
  dz.addEventListener("drop", async (e) => {
    e.preventDefault();
    dz.classList.remove("dragover");
    const dropped = Array.from(e.dataTransfer.files || []);
    if (!dropped.length) return;

    const nativePaths = dropped
      .filter((f) => f.pywebviewFullPath)
      .map((f) => ({ path: f.pywebviewFullPath, name: f.name, size: f.size }));

    if (nativePaths.length === dropped.length) {
      addPickedFiles(nativePaths, tool);
    } else {
      await uploadDroppedFiles(dropped, tool);
    }
  });
}

async function uploadDroppedFiles(fileObjs, tool) {
  const list = tool.multiple ? fileObjs : [fileObjs[0]];
  const fd = new FormData();
  list.forEach((f) => fd.append("files", f));
  try {
    toast("Dosya yerel çalışma alanına hazırlanıyor...");
    const res = await fetch("/api/upload", {
      method: "POST",
      headers: { "X-LV-Token": TOKEN },
      body: fd,
    });
    const data = await res.json();
    if (!data.ok) throw new Error(data.error || "Yükleme başarısız.");
    addPickedFiles(data.files, tool);
  } catch (err) {
    toast(err.message, "error");
  }
}

function addPickedFiles(items, tool) {
  if (tool.multiple) {
    SELECTED_FILES = SELECTED_FILES.concat(items);
  } else {
    SELECTED_FILES = [items[0]];
  }
  renderFileList(tool);
  if (tool.preview && SELECTED_FILES.length) renderMediaPreview(SELECTED_FILES[0], tool.preview);
}

function renderFileList(tool) {
  const list = $("#fileList");
  if (!list) return;
  list.innerHTML = "";
  SELECTED_FILES.forEach((f, idx) => {
    const row = document.createElement("div");
    row.className = "file-item";
    row.innerHTML = `
      <div class="file-info">
        <span>📄</span>
        <span class="file-name" title="${f.path}">${f.name}</span>
        <span class="file-size">${formatBytes(f.size)}</span>
      </div>
      <div class="file-actions">
        ${tool.reorder && idx > 0 ? `<button class="mini-btn" data-act="up" title="Yukarı taşı">↑</button>` : ""}
        ${tool.reorder && idx < SELECTED_FILES.length - 1 ? `<button class="mini-btn" data-act="down" title="Aşağı taşı">↓</button>` : ""}
        <button class="mini-btn del" data-act="del" title="Kaldır">✕</button>
      </div>
    `;
    row.querySelectorAll(".mini-btn").forEach((b) => {
      b.addEventListener("click", () => {
        const act = b.dataset.act;
        if (act === "del") SELECTED_FILES.splice(idx, 1);
        else if (act === "up") [SELECTED_FILES[idx - 1], SELECTED_FILES[idx]] = [SELECTED_FILES[idx], SELECTED_FILES[idx - 1]];
        else if (act === "down") [SELECTED_FILES[idx + 1], SELECTED_FILES[idx]] = [SELECTED_FILES[idx], SELECTED_FILES[idx + 1]];
        renderFileList(tool);
        if (tool.preview && !SELECTED_FILES.length) $("#mediaPreviewWrap")?.classList.add("hidden");
      });
    });
    list.appendChild(row);
  });
}

function renderMediaPreview(file, type) {
  const wrap = $("#mediaPreviewWrap");
  if (!wrap) return;
  const src = `/api/stream?path=${encodeURIComponent(file.path)}&token=${TOKEN}`;
  wrap.className = "media-preview";
  wrap.innerHTML = `
    ${type === "video" ? `<video id="mediaPlayer" controls src="${src}"></video>` : `<audio id="mediaPlayer" controls src="${src}"></audio>`}
    <div class="trim-bar">
      <span style="font-size:12px;color:#a1a1aa">Oynatıcıyı istediğiniz saniyeye getirip butonlara basın:</span>
      <div style="display:flex;gap:8px">
        <button type="button" class="btn btn-ghost btn-sm" id="setStartBtn">⏮ Başlangıç Yap</button>
        <button type="button" class="btn btn-ghost btn-sm" id="setEndBtn">Bitiş Yap ⏭</button>
      </div>
    </div>
  `;
  const player = wrap.querySelector("#mediaPlayer");
  wrap.querySelector("#setStartBtn").addEventListener("click", () => {
    const inp = document.querySelector('[data-opt="start"]');
    if (inp) inp.value = formatTimeSec(player.currentTime);
  });
  wrap.querySelector("#setEndBtn").addEventListener("click", () => {
    const inp = document.querySelector('[data-opt="end"]');
    if (inp) inp.value = formatTimeSec(player.currentTime);
  });
}

function collectOptions() {
  const opts = {};
  document.querySelectorAll("#modalBody [data-opt]").forEach((el) => {
    const key = el.dataset.opt;
    if (el.type === "checkbox") opts[key] = el.checked;
    else opts[key] = el.value;
  });
  return opts;
}

async function runCurrentTool() {
  if (!CURRENT_TOOL) return;
  const btn = $("#runBtn");
  const spinner = btn.querySelector(".spinner");
  const textEl = btn.querySelector(".btn-text");
  const origText = textEl.textContent;

  btn.disabled = true;
  spinner.classList.remove("hidden");
  textEl.textContent = "İşleniyor...";

  try {
    const res = await apiPost(`/api/run/${CURRENT_TOOL.id}`, {
      files: SELECTED_FILES.map((f) => f.path),
      options: collectOptions(),
      output_dir: OUTPUT_DIR,
    });
    renderResult(res);
    toast(res.message || "İşlem tamamlandı!", "success");
  } catch (err) {
    toast(err.message, "error");
  } finally {
    btn.disabled = false;
    spinner.classList.add("hidden");
    textEl.textContent = origText;
  }
}

function renderResult(res) {
  const area = $("#resultArea");
  area.innerHTML = "";
  const card = document.createElement("div");
  card.className = "result-card";

  let sizeHtml = "";
  if (res.stats && res.stats.before_size > 0 && res.stats.after_size > 0) {
    const diff = res.stats.before_size - res.stats.after_size;
    const pct = Math.round((diff / res.stats.before_size) * 100);
    const pctText = pct > 0 ? ` (%${pct} küçüldü)` : "";
    sizeHtml = `<span class="size-badge">${formatBytes(res.stats.before_size)} → ${formatBytes(res.stats.after_size)}${pctText}</span>`;
  }

  card.innerHTML = `
    <div class="result-head">
      <div class="result-msg">✓ ${res.message}</div>
      ${sizeHtml}
    </div>
  `;

  // Extra data views
  const d = res.data || {};
  if (d.qr_base64) {
    card.innerHTML += `<div class="qr-preview"><img src="${d.qr_base64}" alt="QR" /></div>`;
  }
  if (d.password) {
    card.innerHTML += `
      <div class="pwd-display">
        <span id="genPwdVal">${d.password}</span>
        <button class="btn btn-primary btn-sm" id="copyPwdBtn">Kopyala</button>
      </div>
      <div style="font-size:12px;color:var(--text-muted)">Entropi: <strong>${d.entropy} bit</strong></div>
    `;
  }
  if (d.text !== undefined) {
    card.innerHTML += `
      <div class="code-box" id="extractedTextBox"></div>
      <div><button class="btn btn-ghost btn-sm" id="copyTextBtn">Metni Kopyala</button></div>
    `;
  }
  if (d.hashes) {
    const matchBadge =
      d.match === true ? `<div style="color:var(--success);font-weight:700">✓ Girdiğiniz Hash ile %100 EŞLEŞİYOR!</div>` :
      d.match === false ? `<div style="color:var(--danger);font-weight:700">✕ Girdiğiniz Hash ile EŞLEŞMİYOR!</div>` : "";
    card.innerHTML += `
      ${matchBadge}
      <div class="code-box">MD5:    ${d.hashes.md5}
SHA1:   ${d.hashes.sha1}
SHA256: ${d.hashes.sha256}
SHA512: ${d.hashes.sha512}</div>
    `;
  }
  if (d.exif_report) {
    const lines = d.exif_report.map((r) =>
      `• ${r.file}: ${r.removed_count} gizli etiket temizlendi` + (r.tags.length ? `\n   ${r.tags.join(" | ")}` : "")
    ).join("\n");
    card.innerHTML += `<div class="code-box">${lines}</div>`;
  }

  // Output file action buttons
  if (res.output_files && res.output_files.length) {
    const first = res.output_files[0];
    const actRow = document.createElement("div");
    actRow.className = "result-actions";
    actRow.innerHTML = `
      <button class="btn btn-primary btn-sm" id="revealBtn">📁 Klasörde Göster</button>
      ${res.output_files.length === 1 ? `<button class="btn btn-ghost btn-sm" id="openFileBtn">↗ Dosyayı Aç</button>` : ""}
    `;
    actRow.querySelector("#revealBtn").addEventListener("click", () => revealPath(first));
    actRow.querySelector("#openFileBtn")?.addEventListener("click", () => openFile(first));
    card.appendChild(actRow);
  }

  area.appendChild(card);

  if (d.text !== undefined) {
    card.querySelector("#extractedTextBox").textContent = d.text;
    card.querySelector("#copyTextBtn").addEventListener("click", () => {
      navigator.clipboard.writeText(d.text);
      toast("Metin panoya kopyalandı.", "success");
    });
  }
  if (d.password) {
    card.querySelector("#copyPwdBtn").addEventListener("click", () => {
      navigator.clipboard.writeText(d.password);
      toast("Parola panoya kopyalandı.", "success");
    });
  }
}

// Offline Text / JSON / Base64 Studio
function renderTextStudio() {
  const body = $("#modalBody");
  body.innerHTML = `
    <div class="field">
      <label>Girdi Metni / JSON / Base64</label>
      <textarea id="tsInput" placeholder="Buraya metin, JSON veya Base64 yapıştırın..."></textarea>
    </div>
    <div style="display:flex;flex-wrap:wrap;gap:8px">
      <button class="btn btn-primary btn-sm" data-ts="json_pretty">JSON Güzelleştir</button>
      <button class="btn btn-ghost btn-sm" data-ts="json_min">JSON Küçült</button>
      <button class="btn btn-ghost btn-sm" data-ts="b64_enc">Base64 Kodla</button>
      <button class="btn btn-ghost btn-sm" data-ts="b64_dec">Base64 Çöz</button>
      <button class="btn btn-ghost btn-sm" data-ts="url_enc">URL Kodla</button>
      <button class="btn btn-ghost btn-sm" data-ts="url_dec">URL Çöz</button>
      <button class="btn btn-ghost btn-sm" data-ts="upper">BÜYÜK HARF</button>
      <button class="btn btn-ghost btn-sm" data-ts="lower">küçük harf</button>
    </div>
    <div class="field">
      <label style="display:flex;justify-content:space-between">
        <span>Sonuç</span>
        <span id="tsStats" style="font-weight:400;color:var(--text-dim)">0 karakter • 0 kelime • 0 satır</span>
      </label>
      <textarea id="tsOutput" readonly placeholder="Sonuç burada görünür..."></textarea>
    </div>
    <div><button class="btn btn-primary btn-sm" id="tsCopy">Sonucu Kopyala</button></div>
  `;

  const inp = $("#tsInput");
  const out = $("#tsOutput");
  const updateStats = () => {
    const v = inp.value;
    const words = v.trim() ? v.trim().split(/\s+/).length : 0;
    const lines = v ? v.split(/\r?\n/).length : 0;
    $("#tsStats").textContent = `${v.length} karakter • ${words} kelime • ${lines} satır`;
  };
  inp.addEventListener("input", updateStats);

  body.querySelectorAll("[data-ts]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const v = inp.value;
      try {
        switch (btn.dataset.ts) {
          case "json_pretty": out.value = JSON.stringify(JSON.parse(v), null, 2); break;
          case "json_min": out.value = JSON.stringify(JSON.parse(v)); break;
          case "b64_enc": out.value = btoa(unescape(encodeURIComponent(v))); break;
          case "b64_dec": out.value = decodeURIComponent(escape(atob(v.trim()))); break;
          case "url_enc": out.value = encodeURIComponent(v); break;
          case "url_dec": out.value = decodeURIComponent(v); break;
          case "upper": out.value = v.toLocaleUpperCase("tr-TR"); break;
          case "lower": out.value = v.toLocaleLowerCase("tr-TR"); break;
        }
      } catch (e) {
        toast("Biçim dönüştürme hatası: " + e.message, "error");
      }
    });
  });

  $("#tsCopy").addEventListener("click", () => {
    if (!out.value) return;
    navigator.clipboard.writeText(out.value);
    toast("Sonuç kopyalandı.", "success");
  });
}

// Events & Init
document.addEventListener("DOMContentLoaded", () => {
  // Theme restore
  const savedTheme = localStorage.getItem("lv_theme") || "dark";
  document.documentElement.setAttribute("data-theme", savedTheme);

  $("#themeBtn").addEventListener("click", () => {
    const next = document.documentElement.getAttribute("data-theme") === "dark" ? "light" : "dark";
    document.documentElement.setAttribute("data-theme", next);
    localStorage.setItem("lv_theme", next);
  });

  $("#outputDirBtn").addEventListener("click", pickOutputFolder);
  $("#outPathHint").addEventListener("click", pickOutputFolder);

  $("#categoryBar").addEventListener("click", (e) => {
    const pill = e.target.closest(".cat-pill");
    if (!pill) return;
    document.querySelectorAll(".cat-pill").forEach((p) => p.classList.remove("active"));
    pill.classList.add("active");
    ACTIVE_CAT = pill.dataset.cat;
    renderGrid();
  });

  $("#searchInput").addEventListener("input", (e) => {
    SEARCH_Q = e.target.value;
    renderGrid();
  });

  $("#brandHome").addEventListener("click", () => {
    SEARCH_Q = "";
    $("#searchInput").value = "";
    ACTIVE_CAT = "all";
    document.querySelectorAll(".cat-pill").forEach((p) => p.classList.toggle("active", p.dataset.cat === "all"));
    renderGrid();
  });

  $("#closeModalBtn").addEventListener("click", closeToolModal);
  $("#cancelBtn").addEventListener("click", closeToolModal);
  $("#modalBackdrop").addEventListener("click", (e) => {
    if (e.target.id === "modalBackdrop") closeToolModal();
  });
  $("#runBtn").addEventListener("click", runCurrentTool);

  document.addEventListener("keydown", (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
      e.preventDefault();
      $("#searchInput").focus();
      $("#searchInput").select();
    } else if (e.key === "Escape" && CURRENT_TOOL) {
      closeToolModal();
    }
  });

  renderGrid();
});
