const GEMINI_MODEL = 'gemini-3.5-flash-lite';
const GEMINI_API_BASE = 'https://generativelanguage.googleapis.com/v1beta/models';

(() => {
  const API_KEY_STORAGE_KEY = "apiKey";
  const LEADS_STORAGE_KEY = "leads";
  const BOOTHS_STORAGE_KEY = "booths";
  const ABOUT_ME_STORAGE_KEY = "aboutMe";
  const FOLLOWUP_TEMPLATES_STORAGE_KEY = "followupTemplates";
  const CUSTOM_TAGS_STORAGE_KEY = "customTags";
  const MEMORY_DB_NAME = "leadCatcher";
  const MEMORY_STORE_NAME = "memories";
  const CONTEST_SUBMISSION_URL = "https://gitex-lead-catcher-2026-default-rtdb.firebaseio.com/submissions.json";
  const MAX_CARD_IMAGE_PX = 1024;
  const MAX_MEMORY_IMAGE_PX = 800;
  const MEMORY_AVATAR_PX = 96;
  const MEMORY_VCARD_PHOTO_PX = 240;
  const MEMORY_JPEG_QUALITY = 0.8;
  const MAX_MEMORIES_PER_LEAD = 3;
  const THUMBNAIL_MAX_PX = 180;
  const JPEG_QUALITY = 0.85;
  const MAX_DEBRIEF_SECONDS = 60;

  const VOICE_DEBRIEF_SCHEMA = {
    type: "OBJECT",
    properties: {
      notes: { type: "STRING" },
      nextStep: { type: "STRING" },
      followUpDate: { type: "STRING" },
      suggestedTag: { type: "STRING", enum: ["Hot", "Warm", "Cold"] },
      tagReason: { type: "STRING" },
    },
    required: [
      "notes",
      "nextStep",
      "followUpDate",
      "suggestedTag",
      "tagReason",
    ],
  };

  const ASK_LEADS_SCHEMA = {
    type: "OBJECT",
    properties: {
      answer: { type: "STRING" },
      leadIds: {
        type: "ARRAY",
        items: { type: "STRING" },
      },
    },
    required: ["answer", "leadIds"],
  };

  const HIT_LIST_SCHEMA = {
    type: "OBJECT",
    properties: {
      hitList: {
        type: "ARRAY",
        items: {
          type: "OBJECT",
          properties: {
            leadId: { type: "STRING" },
            reason: { type: "STRING" },
            channel: { type: "STRING", enum: ["WhatsApp", "Email", "LinkedIn"] },
          },
          required: ["leadId", "reason", "channel"],
        },
      },
      introOpportunities: {
        type: "ARRAY",
        items: {
          type: "OBJECT",
          properties: {
            leadIdA: { type: "STRING" },
            leadIdB: { type: "STRING" },
            reason: { type: "STRING" },
          },
          required: ["leadIdA", "leadIdB", "reason"],
        },
      },
    },
    required: ["hitList", "introOpportunities"],
  };

  const EVENT_SUMMARY_SCHEMA = {
    type: "OBJECT",
    properties: {
      summary: { type: "STRING" },
    },
    required: ["summary"],
  };

  const CARD_EXTRACTION_PROMPT = [
    "Extract all visible contact details from this image.",
    "The image may be a physical business card, a conference badge, a phone screen showing a LinkedIn profile or digital business card, or an email signature.",
    "The text may be in English, Arabic, or bilingual (Arabic and English).",
    "Rules:",
    "- Extract the same fields (name, nameArabic, jobTitle, company, email, phone, website, linkedin, address, language) regardless of which format the image shows.",
    "- Put the Latin-script (English/French/etc.) person's full name in \"name\", and put the Arabic-script person's full name in \"nameArabic\" if present.",
    "- If only an Arabic name is shown, put it in \"nameArabic\" and set \"name\" to \"\".",
    "- Format phone numbers in international format (for example +971 50 123 4567). If multiple phone numbers appear, pick the primary mobile or direct number.",
    "- Set \"language\" to \"English\", \"Arabic\", or \"Bilingual\" based on the visible text.",
    "- Use an empty string \"\" for any field that is missing or unreadable.",
    "- NEVER invent, guess, or fabricate any information that is not clearly visible in the image.",
  ].join("\n");

  const CARD_RESPONSE_SCHEMA = {
    type: "OBJECT",
    properties: {
      name: { type: "STRING" },
      nameArabic: { type: "STRING" },
      jobTitle: { type: "STRING" },
      company: { type: "STRING" },
      email: { type: "STRING" },
      phone: { type: "STRING" },
      website: { type: "STRING" },
      linkedin: { type: "STRING" },
      address: { type: "STRING" },
      language: { type: "STRING" },
    },
    required: [
      "name",
      "nameArabic",
      "jobTitle",
      "company",
      "email",
      "phone",
      "website",
      "linkedin",
      "address",
      "language",
    ],
  };

  const FOLLOWUP_SCHEMA = {
    type: "OBJECT",
    properties: {
      subject: { type: "STRING" },
      message: { type: "STRING" },
      afterConnectMessage: { type: "STRING" },
      personalHook: { type: "STRING" },
    },
    required: ["subject", "message", "afterConnectMessage", "personalHook"],
  };

  const BOOTH_IDENTIFY_SCHEMA = {
    type: "OBJECT",
    properties: {
      companyName: { type: "STRING" },
      website: { type: "STRING" },
      tagline: { type: "STRING" },
      whatTheyShow: { type: "STRING" },
      boothLocation: { type: "STRING" },
    },
    required: ["companyName", "website", "tagline", "whatTheyShow", "boothLocation"],
  };

  const PRIORITY_META = {
    hot: { label: "🔥 Hot", className: "hot" },
    warm: { label: "☀️ Warm", className: "warm" },
    cold: { label: "❄️ Cold", className: "cold" },
  };

  const screens = {
    scan: document.getElementById("screen-scan"),
    leads: document.getElementById("screen-leads"),
    "my-card": document.getElementById("screen-my-card"),
    settings: document.getElementById("screen-settings"),
    review: document.getElementById("screen-review"),
    detail: document.getElementById("screen-detail"),
    followup: document.getElementById("screen-followup"),
    booth: document.getElementById("screen-booth"),
  };

  const tabButtons = document.querySelectorAll(".bottom-nav__item");
  const headerSettingsBtn = document.getElementById("header-settings-btn");
  const apiStatusDot = document.getElementById("api-status-dot");
  const demoDataBanner = document.getElementById("demo-data-banner");
  const bannerClearDemoBtn = document.getElementById("banner-clear-demo-btn");
  const apiWarningBanner = document.getElementById("api-warning-banner");
  const welcomeStandaloneNote = document.getElementById("welcome-standalone-note");
  const bannerSettingsBtn = document.getElementById("banner-settings-btn");
  const tryDemoBtn = document.getElementById("try-demo-btn");
  const boothDemoBtn = document.getElementById("booth-demo-btn");
  const emptyScanBtn = document.getElementById("empty-scan-btn");
  const navLeadsBadge = document.getElementById("nav-leads-badge");

  const confettiCanvas = document.getElementById("confetti-canvas");
  const scanHeroGreeting = document.getElementById("scan-hero-greeting");
  const scanHeroTitle = document.getElementById("scan-hero-title");
  const scanHeroTagline = document.getElementById("scan-hero-tagline");
  const scanTotalLeadsEl = document.getElementById("scan-total-leads");
  const scanHotLeadsEl = document.getElementById("scan-hot-leads");
  const scanFollowedPctEl = document.getElementById("scan-followed-pct");
  const scanFollowedRingEl = document.getElementById("scan-followed-ring");
  const statTotalBtn = document.getElementById("stat-total-btn");
  const statHotBtn = document.getElementById("stat-hot-btn");
  const statFollowedBtn = document.getElementById("stat-followed-btn");
  const scanRecentHeader = document.getElementById("scan-recent-header");
  const scanSeeAllBtn = document.getElementById("scan-see-all-btn");
  const scanRecentEmpty = document.getElementById("scan-recent-empty");
  const scanRecentList = document.getElementById("scan-recent-list");

  const cameraInput = document.getElementById("camera-input");
  const uploadInput = document.getElementById("upload-input");
  const boothCameraInput = document.getElementById("booth-camera-input");
  const boothUploadInput = document.getElementById("booth-upload-input");
  const selectedFileCard = document.getElementById("selected-file-card");
  const previewCardTitle = document.getElementById("preview-card-title");
  const selectedImagePreview = document.getElementById("selected-image-preview");
  const selectedFileName = document.getElementById("selected-file-name");
  const clearPreviewBtn = document.getElementById("clear-preview-btn");
  const scanLoadingOverlay = document.getElementById("scan-loading-overlay");
  const scanLoadingText = document.getElementById("scan-loading-text");
  const boothsVisitedSection = document.getElementById("booths-visited-section");
  const boothsCountPill = document.getElementById("booths-count-pill");
  const boothsVisitedList = document.getElementById("booths-visited-list");

  const boothBackBtn = document.getElementById("booth-back-btn");
  const boothLiveBadge = document.getElementById("booth-live-badge");
  const boothThumbnail = document.getElementById("booth-thumbnail");
  const boothCompanyInput = document.getElementById("booth-company-input");
  const boothRefreshBtn = document.getElementById("booth-refresh-btn");
  const boothMetaChips = document.getElementById("booth-meta-chips");
  const boothBannerSummary = document.getElementById("booth-banner-summary");
  const boothDeleteBtn = document.getElementById("booth-delete-btn");
  const boothBriefingLoading = document.getElementById("booth-briefing-loading");
  const boothBriefingBody = document.getElementById("booth-briefing-body");
  const boothSourcesSection = document.getElementById("booth-sources-section");
  const boothSourcesList = document.getElementById("booth-sources-list");

  const reviewBackBtn = document.getElementById("review-back-btn");
  const reviewRescanBtn = document.getElementById("review-rescan-btn");
  const reviewLangPill = document.getElementById("review-lang-pill");
  const reviewThumbnail = document.getElementById("review-thumbnail");
  const reviewLeadForm = document.getElementById("review-lead-form");
  const priorityButtons = document.querySelectorAll(".priority-pill");
  const contextChipsGroup = document.getElementById("context-chips-group");
  const BUILT_IN_CHIPS = Array.from(
    contextChipsGroup.querySelectorAll("[data-chip]:not([data-custom-tag])")
  )
    .map((btn) => btn.dataset.chip)
    .filter(Boolean);
  const addCustomTagBtn = document.getElementById("add-custom-tag-btn");
  const customTagInline = document.getElementById("custom-tag-inline");
  const customTagInput = document.getElementById("custom-tag-input");
  const saveCustomTagBtn = document.getElementById("save-custom-tag-btn");
  const cancelCustomTagBtn = document.getElementById("cancel-custom-tag-btn");
  const reviewMemoriesCount = document.getElementById("review-memories-count");
  const reviewAddMemoryBtn = document.getElementById("review-add-memory-btn");
  const reviewMemoriesGrid = document.getElementById("review-memories-grid");
  const tagReasonHint = document.getElementById("tag-reason-hint");
  const voiceDebriefBtn = document.getElementById("voice-debrief-btn");
  const voiceBtnDot = document.getElementById("voice-btn-dot");
  const voiceBtnLabel = document.getElementById("voice-btn-label");
  const voiceTimerEl = document.getElementById("voice-timer");
  const voiceStatusText = document.getElementById("voice-status-text");
  const leadNotesInput = document.getElementById("lead-notes");
  const leadNextStepInput = document.getElementById("lead-next-step");
  const leadFollowUpDateInput = document.getElementById("lead-follow-up-date");

  const reviewFields = {
    name: document.getElementById("lead-name"),
    nameArabic: document.getElementById("lead-name-arabic"),
    jobTitle: document.getElementById("lead-job-title"),
    company: document.getElementById("lead-company"),
    email: document.getElementById("lead-email"),
    phone: document.getElementById("lead-phone"),
    website: document.getElementById("lead-website"),
    linkedin: document.getElementById("lead-linkedin"),
    address: document.getElementById("lead-address"),
    language: document.getElementById("lead-language"),
  };

  const leadsCountPill = document.getElementById("leads-count-pill");
  const leadsControls = document.getElementById("leads-controls");
  const askLeadsForm = document.getElementById("ask-leads-form");
  const askLeadsInput = document.getElementById("ask-leads-input");
  const askLeadsSubmitBtn = document.getElementById("ask-leads-submit");
  const hitListBtn = document.getElementById("hit-list-btn");
  const eventSummaryBtn = document.getElementById("event-summary-btn");
  const askResultsCard = document.getElementById("ask-results-card");
  const askResultsTitle = document.getElementById("ask-results-title");
  const askCloseBtn = document.getElementById("ask-close-btn");
  const askLoading = document.getElementById("ask-loading");
  const askLoadingText = document.getElementById("ask-loading-text");
  const askAnswerText = document.getElementById("ask-answer-text");
  const askSummaryBox = document.getElementById("ask-summary-box");
  const askSummaryText = document.getElementById("ask-summary-text");
  const askCopyBtn = document.getElementById("ask-copy-btn");
  const askResultsList = document.getElementById("ask-results-list");
  const askIntrosSection = document.getElementById("ask-intros-section");
  const askIntrosList = document.getElementById("ask-intros-list");
  const leadsSearchInput = document.getElementById("leads-search-input");
  const filterButtons = document.querySelectorAll(".filter-pill");
  const leadsTagFilterRow = document.getElementById("leads-tag-filter-row");
  const leadsEmptyState = document.getElementById("leads-empty-state");
  const leadsNoMatches = document.getElementById("leads-no-matches");
  const resetFiltersBtn = document.getElementById("reset-filters-btn");
  const leadsListEl = document.getElementById("leads-list");

  const detailBackBtn = document.getElementById("detail-back-btn");
  const detailPriorityBadge = document.getElementById("detail-priority-badge");
  const detailThumbnail = document.getElementById("detail-thumbnail");
  const detailName = document.getElementById("detail-name");
  const detailNameArabic = document.getElementById("detail-name-arabic");
  const detailRole = document.getElementById("detail-role");
  const detailMeta = document.getElementById("detail-meta");
  const detailFollowupLogBadge = document.getElementById("detail-followup-log-badge");
  const detailEditBtn = document.getElementById("detail-edit-btn");
  const detailDeleteBtn = document.getElementById("detail-delete-btn");
  const detailFollowupBtn = document.getElementById("detail-followup-btn");
  const detailVcfBtn = document.getElementById("detail-vcf-btn");
  const detailChipsEl = document.getElementById("detail-chips");
  const detailNotes = document.getElementById("detail-notes");
  const detailFollowup = document.getElementById("detail-followup");
  const detailNextStepRow = document.getElementById("detail-next-step-row");
  const detailNextStep = document.getElementById("detail-next-step");
  const detailFollowUpDateRow = document.getElementById("detail-follow-up-date-row");
  const detailFollowUpDate = document.getElementById("detail-follow-up-date");
  const detailBoothCard = document.getElementById("detail-booth-card");
  const detailBoothOpenBtn = document.getElementById("detail-booth-open-btn");
  const detailBoothPreview = document.getElementById("detail-booth-preview");
  const detailMemoriesCard = document.getElementById("detail-memories-card");
  const detailMemoriesCount = document.getElementById("detail-memories-count");
  const detailAddMemoryBtn = document.getElementById("detail-add-memory-btn");
  const detailMemoriesGrid = document.getElementById("detail-memories-grid");
  const detailFieldsEl = document.getElementById("detail-fields");
  const detailLinkedinStatusButtons = document.querySelectorAll("[data-linkedin-status]");

  const followupBackBtn = document.getElementById("followup-back-btn");
  const followupLeadPill = document.getElementById("followup-lead-pill");
  const followupChannelButtons = document.querySelectorAll("[data-channel]");
  const followupToneButtons = document.querySelectorAll("[data-tone]");
  const followupLangButtons = document.querySelectorAll("[data-followup-lang]");
  const followupGoalButtons = document.querySelectorAll("[data-followup-goal]");
  const followupSpecificsInput = document.getElementById("followup-specifics");
  const followupGenerateBtn = document.getElementById("followup-generate-btn");
  const followupUseTemplateBtn = document.getElementById("followup-use-template-btn");
  const followupTemplatePicker = document.getElementById("followup-template-picker");
  const followupLoading = document.getElementById("followup-loading");
  const followupSubjectGroup = document.getElementById("followup-subject-group");
  const followupSubjectInput = document.getElementById("followup-subject");
  const followupMessageLabel = document.getElementById("followup-message-label");
  const followupCounterEl = document.getElementById("followup-counter");
  const followupMessageInput = document.getElementById("followup-message");
  const followupHookPill = document.getElementById("followup-hook-pill");
  const followupUndoBtn = document.getElementById("followup-undo-btn");
  const followupRefineButtons = document.querySelectorAll("[data-refine]");
  const followupSaveTemplateBtn = document.getElementById("followup-save-template-btn");
  const followupRegenerateBtn = document.getElementById("followup-regenerate-btn");
  const followupCopyBtn = document.getElementById("followup-copy-btn");
  const followupWhatsappBtn = document.getElementById("followup-whatsapp-btn");
  const followupEmailBtn = document.getElementById("followup-email-btn");
  const followupLinkedinBtn = document.getElementById("followup-linkedin-btn");
  const followupAfterConnectGroup = document.getElementById("followup-after-connect-group");
  const followupAfterConnectInput = document.getElementById("followup-after-connect");
  const followupAfterConnectCounterEl = document.getElementById("followup-after-connect-counter");
  const followupCopyAfterBtn = document.getElementById("followup-copy-after-btn");
  const followupMessageLinkedinBtn = document.getElementById("followup-message-linkedin-btn");
  const contestSubmitBtn = document.getElementById("contest-submit-btn");

  const apiKeyForm = document.getElementById("api-key-form");
  const apiKeyInput = document.getElementById("api-key-input");
  const toggleKeyVisibilityBtn = document.getElementById("toggle-key-visibility");
  const clearKeyBtn = document.getElementById("clear-key-btn");
  const settingsKeyBadge = document.getElementById("settings-key-badge");
  const settingsFeedback = document.getElementById("settings-feedback");
  const aboutMeForm = document.getElementById("about-me-form");
  const aboutMeNameInput = document.getElementById("about-me-name");
  const aboutMeTitleInput = document.getElementById("about-me-title");
  const aboutMeCompanyRoleInput = document.getElementById("about-me-company-role");
  const aboutMePhoneInput = document.getElementById("about-me-phone");
  const aboutMeWhatsappInput = document.getElementById("about-me-whatsapp");
  const aboutMeEmailInput = document.getElementById("about-me-email");
  const aboutMeLinkedinInput = document.getElementById("about-me-linkedin");
  const aboutMeWebsiteInput = document.getElementById("about-me-website");
  const aboutMeBioInput = document.getElementById("about-me-bio");
  const aboutMeInput = document.getElementById("about-me-input");
  const aboutMeWritingStyleInput = document.getElementById("about-me-writing-style");
  const aboutMeSigWhatsappInput = document.getElementById("about-me-sig-whatsapp");
  const aboutMeSigEmailInput = document.getElementById("about-me-sig-email");
  const aboutMeSigLinkedinInput = document.getElementById("about-me-sig-linkedin");
  const aboutMeHeroHeadlineInput = document.getElementById("about-me-hero-headline");
  const aboutMeHeroTaglineInput = document.getElementById("about-me-hero-tagline");
  const voiceRegisterButtons = document.querySelectorAll("[data-voice-register]");
  const voiceEmojiButtons = document.querySelectorAll("[data-voice-emoji]");
  const aboutMeBadge = document.getElementById("about-me-badge");
  const clearAboutMeBtn = document.getElementById("clear-about-me-btn");
  const settingsNewTemplateBtn = document.getElementById("settings-new-template-btn");
  const settingsTemplateForm = document.getElementById("settings-template-form");
  const templateChannelSelect = document.getElementById("template-channel-select");
  const templateNameInput = document.getElementById("template-name-input");
  const templateSubjectGroup = document.getElementById("template-subject-group");
  const templateSubjectInput = document.getElementById("template-subject-input");
  const templateMessageInput = document.getElementById("template-message-input");
  const templateAfterGroup = document.getElementById("template-after-group");
  const templateAfterInput = document.getElementById("template-after-input");
  const templateCancelBtn = document.getElementById("template-cancel-btn");
  const settingsTemplatesEmpty = document.getElementById("settings-templates-empty");
  const settingsTemplatesList = document.getElementById("settings-templates-list");

  const myCardEditBtn = document.getElementById("my-card-edit-btn");
  const myCardEmpty = document.getElementById("my-card-empty");
  const myCardSetupBtn = document.getElementById("my-card-setup-btn");
  const myCardContent = document.getElementById("my-card-content");
  const myCardNameEl = document.getElementById("my-card-name");
  const myCardRoleEl = document.getElementById("my-card-role");
  const myCardBioEl = document.getElementById("my-card-bio");
  const myCardPitchBox = document.getElementById("my-card-pitch-box");
  const myCardPitchEl = document.getElementById("my-card-pitch");
  const myCardLinksEl = document.getElementById("my-card-links");
  const qrModeButtons = document.querySelectorAll("[data-qr-mode]");
  const myCardQrCanvas = document.getElementById("my-card-qr-canvas");
  const myCardQrNote = document.getElementById("my-card-qr-note");
  const myCardFullscreenBtn = document.getElementById("my-card-fullscreen-btn");
  const myCardShareBtn = document.getElementById("my-card-share-btn");
  const myCardDownloadVcfBtn = document.getElementById("my-card-download-vcf-btn");
  const myCardFullscreen = document.getElementById("my-card-fullscreen");
  const myCardFullscreenCloseBtn = document.getElementById("my-card-fullscreen-close");
  const myCardFullscreenCanvas = document.getElementById("my-card-fullscreen-canvas");
  const myCardFullscreenName = document.getElementById("my-card-fullscreen-name");
  const myCardFullscreenSub = document.getElementById("my-card-fullscreen-sub");
  const exportCsvBtn = document.getElementById("export-csv-btn");
  const exportVcfBtn = document.getElementById("export-vcf-btn");
  const settingsClearDemoBtn = document.getElementById("settings-clear-demo-btn");
  const deleteAllDataBtn = document.getElementById("delete-all-data-btn");
  const manaswaOverlay = document.getElementById("manaswa-overlay");
  const manaswaOverlayStatus = document.getElementById("manaswa-overlay-status");
  const manaswaRotatingLine = document.getElementById("manaswa-rotating-line");
  const manaswaSheetBackdrop = document.getElementById("manaswa-sheet-backdrop");
  const manaswaSheetCloseBtn = document.getElementById("manaswa-sheet-close");
  const manaswaOpenButtons = document.querySelectorAll("[data-manaswa-open]");
  const memoryPickerBackdrop = document.getElementById("memory-picker-backdrop");
  const memoryPickerCloseBtn = document.getElementById("memory-picker-close");
  const memorySelfieInput = document.getElementById("memory-selfie-input");
  const memoryBoothInput = document.getElementById("memory-booth-input");
  const memoryGalleryInput = document.getElementById("memory-gallery-input");
  const memoryUseBoothBtn = document.getElementById("memory-use-booth-btn");
  const memoryLightbox = document.getElementById("memory-lightbox");
  const memoryLightboxImg = document.getElementById("memory-lightbox-img");
  const memoryLightboxMeta = document.getElementById("memory-lightbox-meta");
  const memoryLightboxDeleteBtn = document.getElementById("memory-lightbox-delete");
  const memoryLightboxCloseBtn = document.getElementById("memory-lightbox-close");
  const toastEl = document.getElementById("toast");

  const DEFAULT_HERO_HEADLINE = "Every conversation, caught.";
  const DEFAULT_HERO_TAGLINE = "my voice, my universe · by Akanksha Swarnim";
  const STAT_RING_CIRCUMFERENCE = 87.96;

  const MANASWA_ROTATING_LINES = [
    "Every connection starts with a conversation",
    "my voice, my universe",
    "From the maker of Manaswa",
  ];

  let toastTimer = null;
  let manaswaRotateTimer = null;
  let manaswaHideTimer = null;
  let manaswaSheetHideTimer = null;
  let myCardQrMode = "vcard";
  let wakeLockSentinel = null;
  let isScanning = false;
  let isAskBusy = false;
  let isGeneratingFollowup = false;
  let followupChannel = "whatsapp";
  let followupTone = "friendly";
  let followupLanguage = "english";
  let followupGoals = [];
  let currentPersonalHook = "";
  let followupUndoSnapshot = null;
  let followupTemplates = [];
  let editingTemplateId = null;
  let selectedVoiceRegister = "casual";
  let selectedVoiceEmoji = true;
  let selectedPriority = "warm";
  let selectedContextChips = [];
  let customTags = [];
  let pendingReviewMemories = [];
  let activeDetailMemories = [];
  let memoryTargetMode = "review";
  let lightboxState = null;
  let activeTagFilter = "";
  let pendingReviewIsDemo = false;
  let currentThumbnailDataUrl = "";
  let editingLeadId = null;
  let activeLeadId = null;
  let activeFilter = "all";
  let searchQuery = "";
  let leads = [];
  let booths = [];
  let activeBoothId = null;
  let boothBackTarget = "scan";
  let isBriefingBooth = false;
  let mediaRecorder = null;
  let mediaStream = null;
  let recordedChunks = [];
  let recordingInterval = null;
  let recordingStartMs = 0;
  let cancelPendingRecording = false;
  let isProcessingVoice = false;

  function getSavedApiKey() {
    return (localStorage.getItem(API_KEY_STORAGE_KEY) || "").trim();
  }

  function getAboutMeProfile() {
    const emptyProfile = {
      name: "",
      title: "",
      companyRole: "",
      phone: "",
      whatsapp: "",
      email: "",
      linkedin: "",
      website: "",
      bio: "",
      pitch: "",
      writingStyle: "",
      signatureWhatsapp: "",
      signatureEmail: "",
      signatureLinkedin: "",
      heroHeadline: "",
      heroTagline: "",
      writingRegister: "casual",
      useEmoji: true,
    };
    const raw = (localStorage.getItem(ABOUT_ME_STORAGE_KEY) || "").trim();
    if (!raw) {
      return emptyProfile;
    }
    try {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
        const next = { ...emptyProfile };
        Object.keys(emptyProfile).forEach((key) => {
          if (key === "useEmoji") {
            if (typeof parsed.useEmoji === "boolean") {
              next.useEmoji = parsed.useEmoji;
            }
          } else if (key === "writingRegister") {
            if (parsed.writingRegister === "formal" || parsed.writingRegister === "casual") {
              next.writingRegister = parsed.writingRegister;
            }
          } else if (typeof parsed[key] === "string") {
            next[key] = parsed[key].trim();
          }
        });
        return next;
      }
    } catch {
      // Preserve legacy plain-text aboutMe value in the pitch field
    }
    return { ...emptyProfile, pitch: raw };
  }

  function hasAboutMeData(profile) {
    return Object.entries(profile).some(
      ([key, val]) =>
        key !== "writingRegister" &&
        key !== "useEmoji" &&
        typeof val === "string" &&
        val.length > 0
    );
  }

  function formatAboutMeForPrompt() {
    const profile = getAboutMeProfile();
    const parts = [];
    if (profile.name) parts.push(`Name: ${profile.name}`);
    if (profile.title) parts.push(`Title: ${profile.title}`);
    if (profile.companyRole) parts.push(`Company & Role: ${profile.companyRole}`);
    if (profile.bio) parts.push(`About me: ${profile.bio}`);
    if (profile.pitch) parts.push(`What I do / Looking for at GITEX: ${profile.pitch}`);
    return parts.join("\n");
  }

  function formatVoiceStyleForPrompt(profile) {
    const parts = [
      `Register preference: ${profile.writingRegister === "formal" ? "Formal" : "Casual"}`,
      profile.useEmoji
        ? "Emoji preference: Use natural, tasteful emojis where helpful."
        : "Emoji preference: Do NOT use any emojis.",
    ];
    if (profile.writingStyle) {
      parts.push(`Sample messages written by the user (mimic this tone, sentence length, and voice):\n${profile.writingStyle}`);
    }
    return parts.join("\n");
  }

  function syncVoiceToggleUI(register, useEmoji) {
    selectedVoiceRegister = register === "formal" ? "formal" : "casual";
    selectedVoiceEmoji = useEmoji !== false;

    voiceRegisterButtons.forEach((btn) => {
      const active = btn.dataset.voiceRegister === selectedVoiceRegister;
      btn.classList.toggle("segment-pill--active", active);
      btn.setAttribute("aria-pressed", String(active));
    });

    voiceEmojiButtons.forEach((btn) => {
      const active = (btn.dataset.voiceEmoji === "true") === selectedVoiceEmoji;
      btn.classList.toggle("segment-pill--active", active);
      btn.setAttribute("aria-pressed", String(active));
    });
  }

  function syncAboutMeUI() {
    const profile = getAboutMeProfile();
    const hasProfile = hasAboutMeData(profile);
    aboutMeBadge.textContent = hasProfile ? "Saved" : "Empty";
    aboutMeBadge.classList.toggle("key-badge--saved", hasProfile);
    aboutMeBadge.classList.toggle("key-badge--missing", !hasProfile);
    syncHeroPersonalisation();
  }

  function populateAboutMeInputs(profile) {
    aboutMeNameInput.value = profile.name;
    aboutMeTitleInput.value = profile.title;
    aboutMeCompanyRoleInput.value = profile.companyRole;
    aboutMePhoneInput.value = profile.phone;
    aboutMeWhatsappInput.value = profile.whatsapp;
    aboutMeEmailInput.value = profile.email;
    aboutMeLinkedinInput.value = profile.linkedin;
    aboutMeWebsiteInput.value = profile.website;
    aboutMeBioInput.value = profile.bio;
    aboutMeInput.value = profile.pitch;
    aboutMeWritingStyleInput.value = profile.writingStyle;
    aboutMeSigWhatsappInput.value = profile.signatureWhatsapp;
    aboutMeSigEmailInput.value = profile.signatureEmail;
    aboutMeSigLinkedinInput.value = profile.signatureLinkedin;
    aboutMeHeroHeadlineInput.value = profile.heroHeadline;
    aboutMeHeroTaglineInput.value = profile.heroTagline;
    syncVoiceToggleUI(profile.writingRegister, profile.useEmoji);
  }

  function serializeLeadsForAi() {
    const fields = [
      "id",
      "name",
      "nameArabic",
      "jobTitle",
      "company",
      "email",
      "phone",
      "website",
      "linkedin",
      "address",
      "language",
      "tag",
      "notes",
      "nextStep",
      "followUpDate",
      "createdAt",
    ];
    return leads.map((lead) => {
      const compact = {};
      fields.forEach((key) => {
        const value = lead[key];
        if (typeof value === "string" && value.trim()) {
          compact[key] = value.trim();
        }
      });
      if (Array.isArray(lead.chips) && lead.chips.length > 0) {
        compact.chips = lead.chips;
      }
      return compact;
    });
  }

  function loadLeads() {
    try {
      const raw = localStorage.getItem(LEADS_STORAGE_KEY);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }

  function persistLeads(nextLeads) {
    localStorage.setItem(LEADS_STORAGE_KEY, JSON.stringify(nextLeads));
    leads = nextLeads;
  }

  function loadBooths() {
    try {
      const raw = localStorage.getItem(BOOTHS_STORAGE_KEY);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }

  function persistBooths(nextBooths) {
    localStorage.setItem(BOOTHS_STORAGE_KEY, JSON.stringify(nextBooths));
    booths = nextBooths;
  }

  function loadCustomTags() {
    try {
      const raw = localStorage.getItem(CUSTOM_TAGS_STORAGE_KEY);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed)
        ? parsed.filter((t) => typeof t === "string" && t.trim()).map((t) => t.trim())
        : [];
    } catch {
      return [];
    }
  }

  function persistCustomTags(nextTags) {
    localStorage.setItem(CUSTOM_TAGS_STORAGE_KEY, JSON.stringify(nextTags));
    customTags = nextTags;
  }

  // IndexedDB helpers for device-only lead memories
  let memoriesDbPromise = null;

  function openMemoriesDb() {
    if (!window.indexedDB) {
      return Promise.reject(new Error("IndexedDB is not supported in this browser."));
    }
    if (memoriesDbPromise) return memoriesDbPromise;

    memoriesDbPromise = new Promise((resolve, reject) => {
      const request = window.indexedDB.open(MEMORY_DB_NAME, 1);
      request.onupgradeneeded = () => {
        const db = request.result;
        if (!db.objectStoreNames.contains(MEMORY_STORE_NAME)) {
          db.createObjectStore(MEMORY_STORE_NAME, { keyPath: "leadId" });
        }
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => {
        memoriesDbPromise = null;
        reject(request.error || new Error("Could not open IndexedDB."));
      };
    });
    return memoriesDbPromise;
  }

  async function getMemoriesForLead(leadId) {
    if (!leadId) return [];
    try {
      const db = await openMemoriesDb();
      return await new Promise((resolve, reject) => {
        const tx = db.transaction(MEMORY_STORE_NAME, "readonly");
        const store = tx.objectStore(MEMORY_STORE_NAME);
        const req = store.get(leadId);
        req.onsuccess = () => {
          const photos = req.result?.photos;
          resolve(Array.isArray(photos) ? photos : []);
        };
        req.onerror = () => reject(req.error);
      });
    } catch {
      return [];
    }
  }

  async function saveMemoriesForLead(leadId, photos) {
    if (!leadId) return;
    const db = await openMemoriesDb();
    await new Promise((resolve, reject) => {
      const tx = db.transaction(MEMORY_STORE_NAME, "readwrite");
      const store = tx.objectStore(MEMORY_STORE_NAME);
      const req = photos.length > 0
        ? store.put({ leadId, photos })
        : store.delete(leadId);
      req.onsuccess = () => resolve();
      req.onerror = () => reject(req.error);
    });
  }

  async function deleteMemoriesForLead(leadId) {
    if (!leadId) return;
    try {
      const db = await openMemoriesDb();
      await new Promise((resolve, reject) => {
        const tx = db.transaction(MEMORY_STORE_NAME, "readwrite");
        const req = tx.objectStore(MEMORY_STORE_NAME).delete(leadId);
        req.onsuccess = () => resolve();
        req.onerror = () => reject(req.error);
      });
    } catch {
      // Ignore if IndexedDB unavailable
    }
  }

  async function clearAllMemories() {
    try {
      const db = await openMemoriesDb();
      await new Promise((resolve, reject) => {
        const tx = db.transaction(MEMORY_STORE_NAME, "readwrite");
        const req = tx.objectStore(MEMORY_STORE_NAME).clear();
        req.onsuccess = () => resolve();
        req.onerror = () => reject(req.error);
      });
    } catch {
      // Ignore if IndexedDB unavailable
    }
  }

  function findMatchingBoothForCompany(companyName) {
    const normalized = (companyName || "").trim().toLowerCase();
    if (!normalized) return null;

    const sorted = [...booths].sort(
      (a, b) => new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime()
    );
    return sorted.find(
      (booth) => (booth.companyName || "").trim().toLowerCase() === normalized
    ) || null;
  }

  function getLinkedBoothForLead(lead) {
    if (!lead) return null;
    if (lead.boothId) {
      const byId = booths.find((booth) => booth.id === lead.boothId);
      if (byId) return byId;
    }
    return findMatchingBoothForCompany(lead.company);
  }

  function generateLeadId() {
    if (window.crypto && typeof window.crypto.randomUUID === "function") {
      return window.crypto.randomUUID();
    }
    return `lead_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  }

  function getPriorityMeta(tag) {
    return PRIORITY_META[tag] || PRIORITY_META.warm;
  }

  function formatLeadDate(isoString) {
    if (!isoString) return "";
    const date = new Date(isoString);
    if (Number.isNaN(date.getTime())) return "";
    return new Intl.DateTimeFormat(undefined, {
      month: "short",
      day: "numeric",
      hour: "numeric",
      minute: "2-digit",
    }).format(date);
  }

  function formatShortDayMonth(isoString) {
    if (!isoString) return "";
    const date = new Date(isoString);
    if (Number.isNaN(date.getTime())) return "";
    return new Intl.DateTimeFormat("en-GB", {
      day: "numeric",
      month: "short",
    }).format(date);
  }

  function getLatestFollowUp(lead) {
    if (!lead || !lead.followupLog) return null;
    if (Array.isArray(lead.followupLog)) {
      return lead.followupLog.length > 0
        ? lead.followupLog[lead.followupLog.length - 1]
        : null;
    }
    if (typeof lead.followupLog === "object" && lead.followupLog.channel) {
      return lead.followupLog;
    }
    return null;
  }

  function formatFollowUpBadgeText(entry) {
    if (!entry || !entry.channel) return "";
    const dateLabel = formatShortDayMonth(entry.date);
    return dateLabel
      ? `✅ Followed up via ${entry.channel} · ${dateLabel}`
      : `✅ Followed up via ${entry.channel}`;
  }

  function getInitials(lead) {
    const source = (lead.name || lead.nameArabic || lead.company || "?").trim();
    const parts = source.split(/\s+/).filter(Boolean);
    if (parts.length >= 2) {
      return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
    }
    return source.slice(0, 2).toUpperCase();
  }

  function buildSafeExternalUrl(rawValue, kind) {
    const trimmed = (rawValue || "").trim();
    if (!trimmed) return null;

    let candidate = trimmed;
    if (!/^https?:\/\//i.test(candidate)) {
      if (kind === "linkedin" && !/linkedin\.com/i.test(candidate)) {
        const cleanPath = candidate.replace(/^@/, "").replace(/^\/+/, "");
        candidate = cleanPath.startsWith("in/") || cleanPath.startsWith("company/")
          ? `https://www.linkedin.com/${cleanPath}`
          : `https://www.linkedin.com/in/${cleanPath}`;
      } else {
        candidate = `https://${candidate}`;
      }
    }

    try {
      const url = new URL(candidate);
      if (url.protocol === "http:" || url.protocol === "https:") {
        return url.href;
      }
      return null;
    } catch {
      return null;
    }
  }

  function buildTelHref(phone) {
    const sanitized = (phone || "").replace(/[^\d+]/g, "");
    return sanitized ? `tel:${sanitized}` : null;
  }

  function showToast(message, type = "info", durationMs = 4000, action = null) {
    if (toastTimer) {
      clearTimeout(toastTimer);
    }

    toastEl.replaceChildren();
    const textSpan = document.createElement("span");
    textSpan.textContent = message;
    toastEl.appendChild(textSpan);

    if (action && action.label && typeof action.onClick === "function") {
      const actionBtn = document.createElement("button");
      actionBtn.type = "button";
      actionBtn.className = "toast__action";
      actionBtn.textContent = action.label;
      actionBtn.addEventListener("click", () => {
        toastEl.hidden = true;
        action.onClick();
      });
      toastEl.appendChild(actionBtn);
    }

    toastEl.className = `toast toast--${type}`;
    toastEl.hidden = false;

    toastTimer = setTimeout(() => {
      toastEl.hidden = true;
      toastTimer = null;
    }, durationMs);
  }

  function showMissingKeyToast() {
    showToast("Add your free Gemini key in Settings to try this live", "info", 5500, {
      label: "Settings",
      onClick: () => {
        showScreen("settings");
        apiKeyInput.focus();
      },
    });
  }

  function hasDemoData() {
    return leads.some((item) => item.isDemo) || booths.some((item) => item.isDemo);
  }

  function syncDemoBanner() {
    const hasDemo = hasDemoData();
    demoDataBanner.hidden = !hasDemo;
    settingsClearDemoBtn.hidden = !hasDemo;
  }

  function showScreen(screenName) {
    if (!screens[screenName]) return;

    if (screenName !== "review" && mediaRecorder && mediaRecorder.state === "recording") {
      cancelVoiceRecording();
    }

    Object.entries(screens).forEach(([name, section]) => {
      const isActive = name === screenName;
      section.hidden = !isActive;
      section.classList.toggle("screen--active", isActive);
    });

    const activeTabName = screenName === "detail" || screenName === "followup"
      ? "leads"
      : screenName === "booth"
        ? (boothBackTarget === "detail" ? "leads" : "scan")
        : screenName === "review"
          ? "scan"
          : screenName;

    tabButtons.forEach((btn) => {
      const isActive = btn.dataset.screen === activeTabName;
      btn.classList.toggle("bottom-nav__item--active", isActive);
      btn.setAttribute("aria-selected", String(isActive));
    });
  }

  function syncApiKeyUI() {
    const hasKey = getSavedApiKey().length > 0;

    apiStatusDot.classList.toggle("status-dot--saved", hasKey);
    apiStatusDot.classList.toggle("status-dot--missing", !hasKey);
    headerSettingsBtn.setAttribute(
      "aria-label",
      hasKey ? "Open Settings (API key saved)" : "Open Settings (API key not saved)"
    );

    apiWarningBanner.hidden = hasKey;
    const isStandalone = Boolean(
      (window.matchMedia && window.matchMedia("(display-mode: standalone)").matches)
      || window.navigator.standalone === true
    );
    welcomeStandaloneNote.hidden = hasKey || !isStandalone;

    settingsKeyBadge.textContent = hasKey ? "Saved" : "Not Saved";
    settingsKeyBadge.classList.toggle("key-badge--saved", hasKey);
    settingsKeyBadge.classList.toggle("key-badge--missing", !hasKey);
  }

  function showSettingsFeedback(message, type) {
    settingsFeedback.textContent = message;
    settingsFeedback.className = `form-feedback form-feedback--${type}`;
    settingsFeedback.hidden = false;
  }

  function prefersReducedMotion() {
    return Boolean(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  }

  function showManaswaOverlay(statusMessage) {
    if (manaswaHideTimer) {
      clearTimeout(manaswaHideTimer);
      manaswaHideTimer = null;
    }
    if (manaswaRotateTimer) {
      clearInterval(manaswaRotateTimer);
      manaswaRotateTimer = null;
    }

    let lineIndex = 0;
    manaswaOverlayStatus.textContent = statusMessage || "Reading card with Gemini AI…";
    manaswaRotatingLine.textContent = MANASWA_ROTATING_LINES[0];
    manaswaOverlay.hidden = false;

    if (prefersReducedMotion()) {
      manaswaOverlay.classList.add("is-visible");
    } else {
      requestAnimationFrame(() => {
        manaswaOverlay.classList.add("is-visible");
      });
    }

    manaswaRotateTimer = setInterval(() => {
      lineIndex = (lineIndex + 1) % MANASWA_ROTATING_LINES.length;
      manaswaRotatingLine.textContent = MANASWA_ROTATING_LINES[lineIndex];
    }, 1500);
  }

  function hideManaswaOverlay() {
    if (manaswaRotateTimer) {
      clearInterval(manaswaRotateTimer);
      manaswaRotateTimer = null;
    }
    manaswaOverlay.classList.remove("is-visible");
    if (prefersReducedMotion()) {
      manaswaOverlay.hidden = true;
      return;
    }
    manaswaHideTimer = setTimeout(() => {
      if (!manaswaOverlay.classList.contains("is-visible")) {
        manaswaOverlay.hidden = true;
      }
      manaswaHideTimer = null;
    }, 360);
  }

  function openManaswaSheet() {
    if (manaswaSheetHideTimer) {
      clearTimeout(manaswaSheetHideTimer);
      manaswaSheetHideTimer = null;
    }
    manaswaSheetBackdrop.hidden = false;
    if (prefersReducedMotion()) {
      manaswaSheetBackdrop.classList.add("is-visible");
    } else {
      requestAnimationFrame(() => {
        manaswaSheetBackdrop.classList.add("is-visible");
      });
    }
  }

  function closeManaswaSheet() {
    manaswaSheetBackdrop.classList.remove("is-visible");
    if (prefersReducedMotion()) {
      manaswaSheetBackdrop.hidden = true;
      return;
    }
    manaswaSheetHideTimer = setTimeout(() => {
      if (!manaswaSheetBackdrop.classList.contains("is-visible")) {
        manaswaSheetBackdrop.hidden = true;
      }
      manaswaSheetHideTimer = null;
    }, 260);
  }

  function setLoadingState(loading, statusMessage = "Reading card with Gemini AI…") {
    isScanning = loading;
    scanLoadingOverlay.hidden = true;
    clearPreviewBtn.disabled = loading;
    if (loading) {
      showManaswaOverlay(statusMessage);
    } else {
      hideManaswaOverlay();
    }
  }

  function clearSelectedPreview() {
    if (isScanning) return;
    selectedImagePreview.removeAttribute("src");
    selectedFileName.textContent = "";
    selectedFileCard.hidden = true;
    cameraInput.value = "";
    uploadInput.value = "";
    boothCameraInput.value = "";
    boothUploadInput.value = "";
  }

  function loadImageFromFile(file) {
    return new Promise((resolve, reject) => {
      const objectUrl = URL.createObjectURL(file);
      const img = new Image();

      img.onload = () => {
        URL.revokeObjectURL(objectUrl);
        resolve(img);
      };

      img.onerror = () => {
        URL.revokeObjectURL(objectUrl);
        reject(new Error("Could not read the selected image file."));
      };

      img.src = objectUrl;
    });
  }

  function resizeImageOnCanvas(img, maxDimension, quality) {
    const srcWidth = img.naturalWidth || img.width;
    const srcHeight = img.naturalHeight || img.height;
    const longestSide = Math.max(srcWidth, srcHeight);
    const scale = longestSide > maxDimension ? maxDimension / longestSide : 1;

    const targetWidth = Math.max(1, Math.round(srcWidth * scale));
    const targetHeight = Math.max(1, Math.round(srcHeight * scale));

    const canvas = document.createElement("canvas");
    canvas.width = targetWidth;
    canvas.height = targetHeight;

    const ctx = canvas.getContext("2d");
    if (!ctx) {
      throw new Error("Canvas 2D context is not available.");
    }

    ctx.drawImage(img, 0, 0, targetWidth, targetHeight);
    return {
      dataUrl: canvas.toDataURL("image/jpeg", quality),
      width: targetWidth,
      height: targetHeight,
    };
  }

  function parseGeminiJson(rawText) {
    const cleaned = rawText
      .trim()
      .replace(/^```(?:json)?\s*/i, "")
      .replace(/\s*```$/, "");
    return JSON.parse(cleaned);
  }

  async function postGeminiGenerateContent(apiKey, requestBody, emptyMessage) {
    const endpoint = `${GEMINI_API_BASE}/${GEMINI_MODEL}:generateContent?key=${encodeURIComponent(apiKey)}`;

    const response = await fetch(endpoint, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify(requestBody),
    });

    const payload = await response.json().catch(() => null);
    if (!response.ok) {
      const apiMessage = payload?.error?.message || `Gemini API request failed (${response.status}).`;
      throw new Error(apiMessage);
    }

    const candidate = payload?.candidates?.[0] || null;
    const text = candidate?.content?.parts
      ?.map((part) => part.text || "")
      .join("")
      .trim();

    if (!text) {
      throw new Error(emptyMessage);
    }

    return { text, candidate };
  }

  async function callGeminiStructured(apiKey, parts, responseSchema, emptyMessage) {
    const { text } = await postGeminiGenerateContent(
      apiKey,
      {
        contents: [{ parts }],
        generationConfig: {
          responseMimeType: "application/json",
          responseSchema,
        },
      },
      emptyMessage
    );
    return parseGeminiJson(text);
  }

  function extractGroundingSources(candidate) {
    const chunks = candidate?.groundingMetadata?.groundingChunks;
    if (!Array.isArray(chunks)) return [];

    const seen = new Set();
    const sources = [];

    chunks.forEach((chunk) => {
      const uri = chunk?.web?.uri;
      if (typeof uri !== "string" || !uri.trim()) return;
      const safeUrl = buildSafeExternalUrl(uri, "website");
      if (!safeUrl || seen.has(safeUrl)) return;
      seen.add(safeUrl);
      sources.push({
        uri: safeUrl,
        title: (chunk?.web?.title || safeUrl).trim(),
      });
    });

    return sources;
  }

  async function identifyBoothWithGemini(apiKey, base64Jpeg) {
    const prompt = [
      "Inspect this exhibition booth / company stand photo from GITEX.",
      "Extract:",
      "- \"companyName\": the main company or brand name on the booth.",
      "- \"website\": any website URL visible (or \"\").",
      "- \"tagline\": any tagline or slogan visible (or \"\").",
      "- \"whatTheyShow\": products, solutions, or services visible on the booth screens/banners (or \"\").",
      "- \"boothLocation\": hall, stand, or booth number if visible (otherwise \"\").",
      "Rules: Use empty strings \"\" for anything not clearly visible. NEVER invent data.",
    ].join("\n");

    return callGeminiStructured(
      apiKey,
      [
        { text: prompt },
        {
          inlineData: {
            mimeType: "image/jpeg",
            data: base64Jpeg,
          },
        },
      ],
      BOOTH_IDENTIFY_SCHEMA,
      "Gemini could not identify the booth from this photo."
    );
  }

  function buildBoothBriefingPrompt(booth) {
    const aboutMe = formatAboutMeForPrompt();
    const todayIso = new Date().toISOString().slice(0, 10);

    const parts = [
      `Create a crisp 30-second GITEX booth scouting briefing for "${booth.companyName || "Unknown Company"}".`,
      `Today's date is ${todayIso}.`,
      `Observed booth details: website="${booth.website || ""}", tagline="${booth.tagline || ""}", whatTheyShow="${booth.whatTheyShow || ""}", boothLocation="${booth.boothLocation || ""}".`,
    ];

    if (aboutMe) {
      parts.push("", "My profile & what I am looking for at GITEX:", aboutMe);
    }

    parts.push(
      "",
      "Format as short, scannable plain-text sections with these exact headings:",
      "WHAT THEY DO",
      "- 2 concise bullets",
      "",
      "LATEST NEWS",
      "- Up to 2 recent items with dates (or state if no recent news found)",
      "",
      "WORTH STOPPING?",
      "High / Medium / Low + one line why based on what I'm looking for",
      "",
      "3 OPENERS",
      "1. One-sentence opener tailored to me",
      "2. One-sentence opener tailored to me",
      "3. One-sentence opener tailored to me",
      "",
      "1 SMART QUESTION",
      "One sharp, relevant question to ask at the booth.",
      "",
      "Keep it concise enough to read in 30 seconds. Do not use markdown code fences."
    );

    return parts.join("\n");
  }

  async function callGeminiBoothBriefing(apiKey, prompt) {
    try {
      const { text, candidate } = await postGeminiGenerateContent(
        apiKey,
        {
          contents: [{ parts: [{ text: prompt }] }],
          tools: [{ google_search: {} }],
        },
        "Gemini returned an empty booth briefing."
      );
      return {
        text,
        sources: extractGroundingSources(candidate),
        isLive: true,
      };
    } catch {
      const { text } = await postGeminiGenerateContent(
        apiKey,
        {
          contents: [{ parts: [{ text: prompt }] }],
        },
        "Gemini returned an empty booth briefing."
      );
      return {
        text,
        sources: [],
        isLive: false,
      };
    }
  }

  async function extractCardWithGemini(apiKey, base64Jpeg) {
    return callGeminiStructured(
      apiKey,
      [
        { text: CARD_EXTRACTION_PROMPT },
        {
          inlineData: {
            mimeType: "image/jpeg",
            data: base64Jpeg,
          },
        },
      ],
      CARD_RESPONSE_SCHEMA,
      "Gemini returned an empty response for this card."
    );
  }

  function buildVoiceDebriefPrompt() {
    const todayIso = new Date().toISOString().slice(0, 10);
    return [
      "I'm debriefing right after meeting this person at GITEX.",
      "I may mix English and Arabic in my voice memo.",
      `Today's date is ${todayIso}.`,
      "Rules:",
      "- Write \"notes\" cleanly in English, summarizing what we discussed and any context from the meeting.",
      "- Keep all person, product, and company names exactly as spoken (do not translate or alter proper names).",
      "- Extract the primary action item into \"nextStep\" (or \"\" if none was mentioned).",
      "- Set \"followUpDate\" in YYYY-MM-DD format if a specific date or relative timeframe (like tomorrow or next Tuesday) was mentioned; otherwise use \"\".",
      "- Set \"suggestedTag\" to \"Hot\", \"Warm\", or \"Cold\" based on buying intent and urgency.",
      "- Explain the tag choice concisely in \"tagReason\".",
      "- NEVER invent, guess, or fabricate any details not spoken in the audio.",
    ].join("\n");
  }

  function blobToBase64(blob) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onloadend = () => {
        const result = typeof reader.result === "string" ? reader.result : "";
        const base64 = result.split(",")[1];
        if (!base64) {
          reject(new Error("Could not encode recorded audio."));
          return;
        }
        resolve(base64);
      };
      reader.onerror = () => reject(new Error("Could not read recorded audio."));
      reader.readAsDataURL(blob);
    });
  }

  async function debriefVoiceWithGemini(apiKey, base64Audio, cleanMimeType) {
    return callGeminiStructured(
      apiKey,
      [
        { text: buildVoiceDebriefPrompt() },
        {
          inline_data: {
            mime_type: cleanMimeType,
            data: base64Audio,
          },
        },
      ],
      VOICE_DEBRIEF_SCHEMA,
      "Gemini returned an empty response for this voice debrief."
    );
  }

  function setPriority(priority) {
    selectedPriority = PRIORITY_META[priority] ? priority : "warm";
    priorityButtons.forEach((btn) => {
      const isSelected = btn.dataset.priority === selectedPriority;
      btn.classList.toggle("priority-pill--active", isSelected);
      btn.setAttribute("aria-pressed", String(isSelected));
    });
  }

  function setFilter(filter) {
    activeFilter = filter;
    filterButtons.forEach((btn) => {
      const isSelected = btn.dataset.filter === filter;
      btn.classList.toggle("filter-pill--active", isSelected);
      btn.setAttribute("aria-pressed", String(isSelected));
    });
    renderLeadsList();
  }

  function getTimeOfDayGreeting() {
    const hour = new Date().getHours();
    if (hour < 12) return "Good morning";
    if (hour < 17) return "Good afternoon";
    return "Good evening";
  }

  function countLeadsCapturedToday() {
    const now = new Date();
    const y = now.getFullYear();
    const m = now.getMonth();
    const d = now.getDate();
    return leads.filter((lead) => {
      if (!lead.createdAt) return false;
      const dt = new Date(lead.createdAt);
      return !Number.isNaN(dt.getTime())
        && dt.getFullYear() === y
        && dt.getMonth() === m
        && dt.getDate() === d;
    }).length;
  }

  function syncHeroPersonalisation() {
    const profile = getAboutMeProfile();
    const greeting = getTimeOfDayGreeting();
    const firstName = (profile.name || "").trim().split(/\s+/)[0] || "";
    const todayCount = countLeadsCapturedToday();
    const countLabel = `${todayCount} ${todayCount === 1 ? "lead" : "leads"} today`;
    scanHeroGreeting.textContent = firstName
      ? `${greeting}, ${firstName} · ${countLabel}`
      : `${greeting} · ${countLabel}`;

    scanHeroTitle.textContent = profile.heroHeadline || DEFAULT_HERO_HEADLINE;
    scanHeroTagline.textContent = profile.heroTagline || DEFAULT_HERO_TAGLINE;
  }

  function animateStatValue(el, targetValue, suffix = "") {
    if (!el) return;
    const prevValue = Number.isFinite(el._statCurrent) ? el._statCurrent : 0;
    if (el._statRaf) {
      cancelAnimationFrame(el._statRaf);
      el._statRaf = null;
    }

    if (prefersReducedMotion() || prevValue === targetValue) {
      el._statCurrent = targetValue;
      el.textContent = `${targetValue}${suffix}`;
      return;
    }

    const duration = 360;
    const start = performance.now();
    const step = (now) => {
      const progress = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - progress, 3);
      const val = Math.round(prevValue + (targetValue - prevValue) * eased);
      el.textContent = `${val}${suffix}`;
      if (progress < 1) {
        el._statRaf = requestAnimationFrame(step);
      } else {
        el._statCurrent = targetValue;
        el.textContent = `${targetValue}${suffix}`;
        el._statRaf = null;
      }
    };
    el._statRaf = requestAnimationFrame(step);
  }

  function renderRecentLeads() {
    if (!scanRecentList) return;
    scanRecentList.replaceChildren();

    if (leads.length === 0) {
      scanRecentHeader.hidden = true;
      scanRecentList.hidden = true;
      scanRecentEmpty.hidden = false;
      return;
    }

    scanRecentHeader.hidden = false;
    scanRecentEmpty.hidden = true;
    scanRecentList.hidden = false;

    const recent = [...leads]
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
      .slice(0, 3);

    const fragment = document.createDocumentFragment();
    recent.forEach((lead) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "recent-lead-btn";
      btn.addEventListener("click", () => openLeadDetail(lead.id));

      if (lead.memoryAvatar) {
        const img = document.createElement("img");
        img.className = "recent-lead-avatar-img";
        img.src = lead.memoryAvatar;
        img.alt = "";
        btn.appendChild(img);
      } else {
        const avatar = document.createElement("div");
        avatar.className = "recent-lead-avatar";
        avatar.setAttribute("aria-hidden", "true");
        avatar.textContent = getInitials(lead);
        btn.appendChild(avatar);
      }

      const nameEl = document.createElement("span");
      nameEl.className = "recent-lead-name";
      const displayName = (lead.name || lead.nameArabic || lead.company || "Lead").trim();
      nameEl.textContent = displayName.split(/\s+/)[0];
      btn.appendChild(nameEl);

      fragment.appendChild(btn);
    });

    scanRecentList.appendChild(fragment);
  }

  function createSvgElement(pathMarkup, className = "btn-icon btn-icon--sm") {
    const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    svg.setAttribute("viewBox", "0 0 24 24");
    svg.setAttribute("fill", "none");
    svg.setAttribute("stroke", "currentColor");
    svg.setAttribute("stroke-width", "1.75");
    svg.setAttribute("stroke-linecap", "round");
    svg.setAttribute("stroke-linejoin", "round");
    svg.setAttribute("aria-hidden", "true");
    svg.setAttribute("class", className);
    svg.innerHTML = pathMarkup;
    return svg;
  }

  function launchHotLeadConfetti() {
    if (!confettiCanvas || prefersReducedMotion()) return;
    const ctx = confettiCanvas.getContext("2d");
    if (!ctx) return;

    const width = window.innerWidth;
    const height = window.innerHeight;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    confettiCanvas.width = width * dpr;
    confettiCanvas.height = height * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const colors = ["#1a73e8", "#4f8ff7", "#818cf8", "#D4A827", "#E8907A", "#6BBF6A", "#f87171"];
    const particles = Array.from({ length: 44 }, () => {
      const angle = (Math.random() * Math.PI) + Math.PI; // upward fan
      const speed = 4 + Math.random() * 7;
      return {
        x: width * (0.25 + Math.random() * 0.5),
        y: height * 0.42,
        vx: Math.cos(angle) * speed + (Math.random() - 0.5) * 4,
        vy: Math.sin(angle) * speed - 2,
        size: 5 + Math.random() * 5,
        rotation: Math.random() * Math.PI * 2,
        vRot: (Math.random() - 0.5) * 0.25,
        color: colors[Math.floor(Math.random() * colors.length)],
      };
    });

    const duration = 950;
    const start = performance.now();

    function frame(now) {
      const elapsed = now - start;
      const progress = Math.min(1, elapsed / duration);
      ctx.clearRect(0, 0, width, height);
      ctx.globalAlpha = 1 - Math.pow(progress, 2);

      particles.forEach((p) => {
        p.vy += 0.28;
        p.x += p.vx;
        p.y += p.vy;
        p.rotation += p.vRot;

        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rotation);
        ctx.fillStyle = p.color;
        ctx.fillRect(-p.size / 2, -p.size / 3, p.size, p.size * 0.66);
        ctx.restore();
      });

      if (progress < 1) {
        requestAnimationFrame(frame);
      } else {
        ctx.clearRect(0, 0, width, height);
      }
    }

    requestAnimationFrame(frame);
  }

  function updateLeadCounters() {
    const total = leads.length;
    const hotCount = leads.filter((lead) => lead.tag === "hot").length;
    const followedCount = leads.filter((lead) => Boolean(getLatestFollowUp(lead))).length;
    const followedPct = total > 0 ? Math.round((followedCount / total) * 100) : 0;

    animateStatValue(scanTotalLeadsEl, total);
    animateStatValue(scanHotLeadsEl, hotCount);
    animateStatValue(scanFollowedPctEl, followedPct, "%");
    if (scanFollowedRingEl) {
      const offset = STAT_RING_CIRCUMFERENCE * (1 - followedPct / 100);
      scanFollowedRingEl.style.strokeDashoffset = String(offset.toFixed(2));
    }

    leadsCountPill.textContent = `${total} saved`;

    if (total > 0) {
      navLeadsBadge.textContent = total > 99 ? "99+" : String(total);
      navLeadsBadge.hidden = false;
    } else {
      navLeadsBadge.hidden = true;
    }

    syncHeroPersonalisation();
    renderRecentLeads();
  }

  function buildLeadListItem(lead) {
    const li = document.createElement("li");

    const cardBtn = document.createElement("button");
    cardBtn.type = "button";
    cardBtn.className = "lead-card";
    cardBtn.addEventListener("click", () => openLeadDetail(lead.id));

    if (lead.memoryAvatar) {
      const avatarImg = document.createElement("img");
      avatarImg.className = "lead-card__avatar-img";
      avatarImg.src = lead.memoryAvatar;
      avatarImg.alt = "";
      cardBtn.appendChild(avatarImg);
    } else if (lead.thumbnail) {
      const img = document.createElement("img");
      img.className = "lead-card__thumb";
      img.src = lead.thumbnail;
      img.alt = "";
      cardBtn.appendChild(img);
    } else {
      const avatar = document.createElement("div");
      avatar.className = "lead-card__avatar";
      avatar.setAttribute("aria-hidden", "true");
      avatar.textContent = getInitials(lead);
      cardBtn.appendChild(avatar);
    }

    const body = document.createElement("div");
    body.className = "lead-card__body";

    const topRow = document.createElement("div");
    topRow.className = "lead-card__top";

    const namesWrap = document.createElement("div");
    namesWrap.className = "lead-card__names";

    const primaryName = lead.name || lead.nameArabic || "Unnamed Lead";
    const nameEl = document.createElement("span");
    nameEl.className = "lead-card__name";
    nameEl.textContent = primaryName;
    namesWrap.appendChild(nameEl);

    if (lead.name && lead.nameArabic) {
      const arEl = document.createElement("span");
      arEl.className = "lead-card__name-ar";
      arEl.dir = "auto";
      arEl.textContent = lead.nameArabic;
      namesWrap.appendChild(arEl);
    }

    const badgesWrap = document.createElement("div");
    badgesWrap.className = "lead-card__badges";

    const latestFollowUp = getLatestFollowUp(lead);
    if (latestFollowUp) {
      const doneBadge = document.createElement("span");
      doneBadge.className = "followup-done-badge";
      doneBadge.textContent = "✅";
      const label = formatFollowUpBadgeText(latestFollowUp);
      doneBadge.title = label;
      doneBadge.setAttribute("aria-label", label);
      badgesWrap.appendChild(doneBadge);
    }

    if (lead.linkedinStatus === "invite sent" || lead.linkedinStatus === "connected") {
      const liBadge = document.createElement("span");
      liBadge.className = lead.linkedinStatus === "connected"
        ? "linkedin-badge linkedin-badge--connected"
        : "linkedin-badge linkedin-badge--sent";
      liBadge.textContent = lead.linkedinStatus === "connected"
        ? "🔗 Connected"
        : "🔗 Invite sent";
      badgesWrap.appendChild(liBadge);
    }

    const priorityMeta = getPriorityMeta(lead.tag);
    const badge = document.createElement("span");
    badge.className = `priority-badge priority-badge--${priorityMeta.className}`;
    badge.textContent = priorityMeta.label;
    badgesWrap.appendChild(badge);

    topRow.appendChild(namesWrap);
    topRow.appendChild(badgesWrap);
    body.appendChild(topRow);

    const roleText = [lead.jobTitle, lead.company].filter(Boolean).join(" • ");
    if (roleText) {
      const roleEl = document.createElement("p");
      roleEl.className = "lead-card__role";
      roleEl.textContent = roleText;
      body.appendChild(roleEl);
    }

    if (lead.notes) {
      const noteEl = document.createElement("p");
      noteEl.className = "lead-card__note";
      noteEl.textContent = `📍 ${lead.notes}`;
      body.appendChild(noteEl);
    }

    const dateText = formatLeadDate(lead.createdAt);
    if (dateText) {
      const dateEl = document.createElement("span");
      dateEl.className = "lead-card__date";
      dateEl.textContent = dateText;
      body.appendChild(dateEl);
    }

    cardBtn.appendChild(body);
    li.appendChild(cardBtn);
    return li;
  }

  function renderLeadsTagFilterRow() {
    const tagSet = new Set();
    customTags.forEach((t) => tagSet.add(t));
    leads.forEach((lead) => {
      if (Array.isArray(lead.chips)) {
        lead.chips.forEach((c) => {
          if (typeof c === "string" && c.trim()) tagSet.add(c.trim());
        });
      }
    });

    const allTags = Array.from(tagSet);
    if (allTags.length === 0) {
      activeTagFilter = "";
      leadsTagFilterRow.hidden = true;
      leadsTagFilterRow.replaceChildren();
      return;
    }

    if (activeTagFilter && !tagSet.has(activeTagFilter)) {
      activeTagFilter = "";
    }

    const fragment = document.createDocumentFragment();
    allTags.forEach((tag) => {
      const btn = document.createElement("button");
      btn.type = "button";
      const isSelected = activeTagFilter === tag;
      btn.className = isSelected ? "tag-filter-pill tag-filter-pill--active" : "tag-filter-pill";
      btn.textContent = tag;
      btn.setAttribute("aria-pressed", String(isSelected));
      btn.addEventListener("click", () => {
        activeTagFilter = activeTagFilter === tag ? "" : tag;
        renderLeadsList();
      });
      fragment.appendChild(btn);
    });

    leadsTagFilterRow.replaceChildren(fragment);
    leadsTagFilterRow.hidden = false;
  }

  function renderLeadsList() {
    updateLeadCounters();
    syncDemoBanner();
    renderLeadsTagFilterRow();

    if (leads.length === 0) {
      leadsControls.hidden = true;
      leadsNoMatches.hidden = true;
      leadsListEl.hidden = true;
      leadsEmptyState.hidden = false;
      leadsListEl.replaceChildren();
      return;
    }

    leadsEmptyState.hidden = true;
    leadsControls.hidden = false;

    const query = searchQuery.trim().toLowerCase();
    const sorted = [...leads].sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );

    const filtered = sorted.filter((lead) => {
      if (activeFilter !== "all" && lead.tag !== activeFilter) {
        return false;
      }
      if (activeTagFilter) {
        const leadChips = Array.isArray(lead.chips) ? lead.chips : [];
        if (!leadChips.includes(activeTagFilter)) {
          return false;
        }
      }
      if (!query) return true;

      const haystack = [
        lead.name,
        lead.nameArabic,
        lead.company,
        lead.jobTitle,
        lead.email,
        lead.phone,
        lead.notes,
        ...(Array.isArray(lead.chips) ? lead.chips : []),
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();

      return haystack.includes(query);
    });

    if (filtered.length === 0) {
      leadsListEl.hidden = true;
      leadsNoMatches.hidden = false;
      leadsListEl.replaceChildren();
      return;
    }

    leadsNoMatches.hidden = true;
    leadsListEl.hidden = false;

    const fragment = document.createDocumentFragment();
    filtered.forEach((lead) => {
      fragment.appendChild(buildLeadListItem(lead));
    });
    leadsListEl.replaceChildren(fragment);
  }

  function appendDetailField(label, value, href, isExternal = false) {
    if (!value) return;

    const row = document.createElement("div");
    row.className = "detail-field-row";

    const dt = document.createElement("dt");
    dt.className = "detail-field-label";
    dt.textContent = label;

    const dd = document.createElement("dd");
    dd.className = "detail-field-value";

    if (href) {
      const link = document.createElement("a");
      link.className = "detail-link";
      link.href = href;
      link.textContent = value;
      if (isExternal) {
        link.target = "_blank";
        link.rel = "noopener noreferrer";
      }
      dd.appendChild(link);
    } else {
      dd.textContent = value;
    }

    row.appendChild(dt);
    row.appendChild(dd);
    detailFieldsEl.appendChild(row);
  }

  function openLeadDetail(leadId) {
    const lead = leads.find((item) => item.id === leadId);
    if (!lead) return;

    activeLeadId = lead.id;

    const priorityMeta = getPriorityMeta(lead.tag);
    detailPriorityBadge.textContent = priorityMeta.label;
    detailPriorityBadge.className = `priority-badge priority-badge--${priorityMeta.className}`;

    if (lead.thumbnail) {
      detailThumbnail.src = lead.thumbnail;
      detailThumbnail.hidden = false;
    } else {
      detailThumbnail.removeAttribute("src");
      detailThumbnail.hidden = true;
    }

    detailName.textContent = lead.name || lead.nameArabic || "Unnamed Lead";

    if (lead.name && lead.nameArabic) {
      detailNameArabic.textContent = lead.nameArabic;
      detailNameArabic.hidden = false;
    } else {
      detailNameArabic.textContent = "";
      detailNameArabic.hidden = true;
    }

    const roleText = [lead.jobTitle, lead.company].filter(Boolean).join(" • ");
    if (roleText) {
      detailRole.textContent = roleText;
      detailRole.hidden = false;
    } else {
      detailRole.textContent = "";
      detailRole.hidden = true;
    }

    const dateLabel = formatLeadDate(lead.createdAt);
    const langLabel = lead.language ? ` • ${lead.language}` : "";
    detailMeta.textContent = dateLabel ? `Captured ${dateLabel}${langLabel}` : lead.language || "";

    detailNotes.textContent = lead.notes || "No meeting notes added.";

    const chips = Array.isArray(lead.chips) ? lead.chips.filter(Boolean) : [];
    detailChipsEl.replaceChildren();
    if (chips.length > 0) {
      chips.forEach((chip) => {
        const pill = document.createElement("span");
        pill.className = "detail-chip";
        pill.textContent = chip;
        detailChipsEl.appendChild(pill);
      });
      detailChipsEl.hidden = false;
    } else {
      detailChipsEl.hidden = true;
    }

    const hasNextStep = Boolean(lead.nextStep);
    const hasFollowUpDate = Boolean(lead.followUpDate);
    detailNextStep.textContent = lead.nextStep || "";
    detailNextStepRow.hidden = !hasNextStep;
    detailFollowUpDate.textContent = lead.followUpDate || "";
    detailFollowUpDateRow.hidden = !hasFollowUpDate;
    detailFollowup.hidden = !hasNextStep && !hasFollowUpDate;

    detailFieldsEl.replaceChildren();
    appendDetailField("Phone", lead.phone, buildTelHref(lead.phone));
    appendDetailField("Email", lead.email, lead.email ? `mailto:${lead.email.trim()}` : null);
    appendDetailField("Website", lead.website, buildSafeExternalUrl(lead.website, "website"), true);
    appendDetailField("LinkedIn", lead.linkedin, buildSafeExternalUrl(lead.linkedin, "linkedin"), true);
    appendDetailField("Address", lead.address, null);

    if (detailFieldsEl.children.length === 0) {
      appendDetailField("Info", "No contact fields captured.", null);
    }

    const linkedBooth = getLinkedBoothForLead(lead);
    if (linkedBooth) {
      const snippet = linkedBooth.briefingText
        ? linkedBooth.briefingText.replace(/\s+/g, " ").trim()
        : linkedBooth.whatTheyShow || linkedBooth.tagline || "View saved booth briefing";
      detailBoothPreview.textContent = `${linkedBooth.companyName}: ${snippet}`;
      detailBoothCard.hidden = false;
    } else {
      detailBoothPreview.textContent = "";
      detailBoothCard.hidden = true;
    }

    syncDetailLinkedinStatusUI(lead.linkedinStatus || "");
    syncDetailFollowUpLogUI(lead);
    activeDetailMemories = [];
    renderMemoriesGrid(detailMemoriesGrid, detailMemoriesCount, [], "detail");
    showScreen("detail");

    getMemoriesForLead(lead.id).then((photos) => {
      if (activeLeadId !== lead.id) return;
      activeDetailMemories = photos;
      renderMemoriesGrid(detailMemoriesGrid, detailMemoriesCount, photos, "detail");
    });
  }

  function renderBoothsList() {
    syncDemoBanner();
    if (booths.length === 0) {
      boothsVisitedSection.hidden = true;
      boothsVisitedList.replaceChildren();
      boothsCountPill.textContent = "0 saved";
      return;
    }

    boothsVisitedSection.hidden = false;
    boothsCountPill.textContent = `${booths.length} saved`;

    const sorted = [...booths].sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );

    const fragment = document.createDocumentFragment();
    sorted.forEach((booth) => {
      const li = document.createElement("li");
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "booth-mini-card";
      btn.addEventListener("click", () => openBoothScreen(booth, "scan"));

      const top = document.createElement("div");
      top.className = "booth-mini-card__top";

      if (booth.thumbnail) {
        const img = document.createElement("img");
        img.className = "booth-mini-card__thumb";
        img.src = booth.thumbnail;
        img.alt = "";
        top.appendChild(img);
      } else {
        const iconWrap = document.createElement("div");
        iconWrap.className = "booth-mini-card__icon";
        iconWrap.appendChild(
          createSvgElement(
            '<path d="M6 22V4a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v18Z"></path><path d="M10 6h4"></path><path d="M10 10h4"></path><path d="M10 14h4"></path>',
            "btn-icon"
          )
        );
        top.appendChild(iconWrap);
      }

      const statusBadge = document.createElement("span");
      statusBadge.className = booth.isLive === false
        ? "priority-badge priority-badge--warm"
        : "linkedin-badge linkedin-badge--connected";
      statusBadge.textContent = booth.isLive === false ? "Offline" : "Live";
      top.appendChild(statusBadge);
      btn.appendChild(top);

      const nameEl = document.createElement("span");
      nameEl.className = "booth-mini-card__name";
      nameEl.textContent = booth.companyName || "Unnamed Booth";
      btn.appendChild(nameEl);

      const metaText = booth.boothLocation || booth.tagline || formatLeadDate(booth.createdAt) || "";
      if (metaText) {
        const metaEl = document.createElement("span");
        metaEl.className = "booth-mini-card__meta";
        metaEl.textContent = metaText;
        btn.appendChild(metaEl);
      }

      li.appendChild(btn);
      fragment.appendChild(li);
    });

    boothsVisitedList.replaceChildren(fragment);
  }

  function renderBoothDetail(booth) {
    if (booth.thumbnail) {
      boothThumbnail.src = booth.thumbnail;
      boothThumbnail.hidden = false;
    } else {
      boothThumbnail.removeAttribute("src");
      boothThumbnail.hidden = true;
    }

    boothCompanyInput.value = booth.companyName || "";

    boothMetaChips.replaceChildren();
    if (booth.boothLocation) {
      const locChip = document.createElement("span");
      locChip.className = "booth-chip";
      locChip.textContent = `📍 ${booth.boothLocation}`;
      boothMetaChips.appendChild(locChip);
    }

    const safeWebsite = buildSafeExternalUrl(booth.website, "website");
    if (safeWebsite) {
      const siteChip = document.createElement("span");
      siteChip.className = "booth-chip";
      const link = document.createElement("a");
      link.href = safeWebsite;
      link.target = "_blank";
      link.rel = "noopener noreferrer";
      link.textContent = booth.website;
      siteChip.appendChild(link);
      boothMetaChips.appendChild(siteChip);
    }

    const bannerParts = [booth.tagline, booth.whatTheyShow].filter(Boolean);
    if (bannerParts.length > 0) {
      boothBannerSummary.textContent = bannerParts.join(" — ");
      boothBannerSummary.hidden = false;
    } else {
      boothBannerSummary.textContent = "";
      boothBannerSummary.hidden = true;
    }

    if (booth.briefingText) {
      boothLiveBadge.hidden = false;
      if (booth.isLive === false) {
        boothLiveBadge.textContent = "Not live: may be out of date";
        boothLiveBadge.className = "key-badge key-badge--missing";
      } else {
        boothLiveBadge.textContent = "Live Google Search";
        boothLiveBadge.className = "key-badge key-badge--saved";
      }
      boothBriefingBody.textContent = booth.briefingText;
    } else {
      boothLiveBadge.hidden = true;
      boothBriefingBody.textContent = "";
    }

    const sources = Array.isArray(booth.sources) ? booth.sources : [];
    if (sources.length > 0) {
      const frag = document.createDocumentFragment();
      sources.forEach((src) => {
        const li = document.createElement("li");
        const a = document.createElement("a");
        a.href = src.uri;
        a.target = "_blank";
        a.rel = "noopener noreferrer";
        a.textContent = src.title || src.uri;
        li.appendChild(a);
        frag.appendChild(li);
      });
      boothSourcesList.replaceChildren(frag);
      boothSourcesSection.hidden = false;
    } else {
      boothSourcesList.replaceChildren();
      boothSourcesSection.hidden = true;
    }
  }

  function openBoothScreen(booth, backTarget = "scan") {
    activeBoothId = booth.id;
    boothBackTarget = backTarget;
    boothBackBtn.textContent = backTarget === "detail" ? "← Lead" : "← Scan";
    renderBoothDetail(booth);
    showScreen("booth");
  }

  async function runBoothBriefing(boothId) {
    const idx = booths.findIndex((item) => item.id === boothId);
    if (idx === -1) return;

    const apiKey = getSavedApiKey();
    if (!apiKey) {
      showMissingKeyToast();
      return;
    }

    if (isBriefingBooth) return;
    isBriefingBooth = true;
    boothBriefingLoading.hidden = true;
    boothRefreshBtn.disabled = true;
    showManaswaOverlay("Researching booth with Google Search…");

    const editedCompany = boothCompanyInput.value.trim();
    const targetBooth = {
      ...booths[idx],
      companyName: editedCompany || booths[idx].companyName,
    };

    try {
      const briefing = await callGeminiBoothBriefing(apiKey, buildBoothBriefingPrompt(targetBooth));
      const updated = {
        ...targetBooth,
        briefingText: briefing.text,
        sources: briefing.sources,
        isLive: briefing.isLive,
        updatedAt: new Date().toISOString(),
      };

      const nextBooths = booths.map((item) => (item.id === boothId ? updated : item));
      persistBooths(nextBooths);
      renderBoothsList();
      if (activeBoothId === boothId) {
        renderBoothDetail(updated);
      }
      if (!briefing.isLive) {
        showToast("Live search unavailable — generated offline briefing.", "info");
      }
    } catch (error) {
      showToast(error.message || "Could not generate booth briefing.", "error", 5000);
    } finally {
      isBriefingBooth = false;
      boothBriefingLoading.hidden = true;
      boothRefreshBtn.disabled = false;
      hideManaswaOverlay();
    }
  }

  function syncDetailLinkedinStatusUI(status) {
    detailLinkedinStatusButtons.forEach((btn) => {
      const isSelected = btn.dataset.linkedinStatus === status;
      btn.classList.toggle("segment-pill--active", isSelected);
      btn.setAttribute("aria-pressed", String(isSelected));
    });
  }

  function renderCustomTagChips() {
    contextChipsGroup.querySelectorAll("[data-custom-tag]").forEach((el) => el.remove());

    customTags.forEach((tag) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "context-chip";
      btn.dataset.chip = tag;
      btn.dataset.customTag = "true";
      btn.textContent = tag;
      btn.setAttribute("aria-pressed", "false");
      contextChipsGroup.insertBefore(btn, addCustomTagBtn);
    });
  }

  function setContextChips(chipsArray) {
    const clean = Array.isArray(chipsArray) ? chipsArray.filter(Boolean) : [];
    selectedContextChips = clean;
    contextChipsGroup.querySelectorAll("[data-chip]").forEach((btn) => {
      const isSelected = clean.includes(btn.dataset.chip);
      btn.classList.toggle("context-chip--active", isSelected);
      btn.setAttribute("aria-pressed", String(isSelected));
    });
  }

  function loadImageFromDataUrl(dataUrl) {
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => reject(new Error("Could not decode image."));
      img.src = dataUrl;
    });
  }

  async function resizeDataUrlToMax(dataUrl, maxDimension, quality) {
    const img = await loadImageFromDataUrl(dataUrl);
    return resizeImageOnCanvas(img, maxDimension, quality).dataUrl;
  }

  async function computeMemoryAvatar(photos) {
    if (!Array.isArray(photos) || photos.length === 0) return "";
    return resizeDataUrlToMax(photos[0].dataUrl, MEMORY_AVATAR_PX, MEMORY_JPEG_QUALITY);
  }

  function renderMemoriesGrid(gridEl, countEl, photos, mode) {
    const list = Array.isArray(photos) ? photos : [];
    countEl.textContent = `${list.length}/${MAX_MEMORIES_PER_LEAD}`;

    if (list.length === 0) {
      gridEl.hidden = true;
      gridEl.replaceChildren();
      return;
    }

    const fragment = document.createDocumentFragment();
    list.forEach((photo, index) => {
      const card = document.createElement("div");
      card.className = "memory-thumb-card";

      const thumbBtn = document.createElement("button");
      thumbBtn.type = "button";
      thumbBtn.className = "memory-thumb-btn";
      thumbBtn.setAttribute("aria-label", `View ${photo.label || "Memory"} photo`);
      thumbBtn.addEventListener("click", () => openMemoryLightbox(mode, index));

      const img = document.createElement("img");
      img.className = "memory-thumb-img";
      img.src = photo.dataUrl;
      img.alt = photo.label || "Memory";
      thumbBtn.appendChild(img);

      const label = document.createElement("span");
      label.className = "memory-thumb-label";
      label.textContent = photo.label || "Other";

      const delBtn = document.createElement("button");
      delBtn.type = "button";
      delBtn.className = "memory-thumb-del";
      delBtn.setAttribute("aria-label", "Delete memory photo");
      delBtn.textContent = "✕";
      delBtn.addEventListener("click", (event) => {
        event.stopPropagation();
        deleteMemoryAtIndex(mode, index);
      });

      card.appendChild(thumbBtn);
      card.appendChild(label);
      card.appendChild(delBtn);
      fragment.appendChild(card);
    });

    gridEl.replaceChildren(fragment);
    gridEl.hidden = false;
  }

  function openMemoryLightbox(mode, index) {
    const photos = mode === "review" ? pendingReviewMemories : activeDetailMemories;
    const photo = photos[index];
    if (!photo) return;

    lightboxState = { mode, index };
    memoryLightboxImg.src = photo.dataUrl;
    const dateLabel = formatLeadDate(photo.createdAt);
    memoryLightboxMeta.textContent = dateLabel
      ? `${photo.label || "Memory"} • ${dateLabel}`
      : photo.label || "Memory";
    memoryLightbox.hidden = false;
  }

  function closeMemoryLightbox() {
    lightboxState = null;
    memoryLightbox.hidden = true;
    memoryLightboxImg.removeAttribute("src");
  }

  async function deleteMemoryAtIndex(mode, index) {
    if (mode === "review") {
      pendingReviewMemories = pendingReviewMemories.filter((_, idx) => idx !== index);
      renderMemoriesGrid(reviewMemoriesGrid, reviewMemoriesCount, pendingReviewMemories, "review");
      showToast("Memory photo removed.", "info");
      return;
    }

    const leadIndex = leads.findIndex((item) => item.id === activeLeadId);
    if (leadIndex === -1) return;

    const lead = leads[leadIndex];
    const nextPhotos = activeDetailMemories.filter((_, idx) => idx !== index);
    await saveMemoriesForLead(lead.id, nextPhotos);
    activeDetailMemories = nextPhotos;

    const nextAvatar = await computeMemoryAvatar(nextPhotos);
    const nextLeads = [...leads];
    nextLeads[leadIndex] = {
      ...lead,
      memoryAvatar: nextAvatar,
      updatedAt: new Date().toISOString(),
    };
    persistLeads(nextLeads);
    renderLeadsList();
    renderMemoriesGrid(detailMemoriesGrid, detailMemoriesCount, nextPhotos, "detail");
    showToast("Memory photo deleted.", "info");
  }

  function openMemoryPicker(mode) {
    memoryTargetMode = mode;
    const currentCount = mode === "review"
      ? pendingReviewMemories.length
      : activeDetailMemories.length;

    if (currentCount >= MAX_MEMORIES_PER_LEAD) {
      showToast(`Maximum ${MAX_MEMORIES_PER_LEAD} memory photos per lead. Delete one first.`, "info");
      return;
    }

    let linkedBooth = null;
    if (mode === "review") {
      linkedBooth = findMatchingBoothForCompany(reviewFields.company.value);
    } else {
      const lead = leads.find((item) => item.id === activeLeadId);
      linkedBooth = getLinkedBoothForLead(lead);
    }

    if (linkedBooth && linkedBooth.thumbnail) {
      memoryUseBoothBtn.dataset.boothId = linkedBooth.id;
      memoryUseBoothBtn.hidden = false;
    } else {
      memoryUseBoothBtn.dataset.boothId = "";
      memoryUseBoothBtn.hidden = true;
    }

    memoryPickerBackdrop.hidden = false;
  }

  function closeMemoryPicker() {
    memoryPickerBackdrop.hidden = true;
    memorySelfieInput.value = "";
    memoryBoothInput.value = "";
    memoryGalleryInput.value = "";
  }

  async function addMemoryPhotoDataUrl(resized800DataUrl, label) {
    const entry = {
      id: generateLeadId(),
      dataUrl: resized800DataUrl,
      label,
      createdAt: new Date().toISOString(),
    };

    if (memoryTargetMode === "review") {
      if (pendingReviewMemories.length >= MAX_MEMORIES_PER_LEAD) {
        showToast(`Maximum ${MAX_MEMORIES_PER_LEAD} memory photos per lead.`, "info");
        return;
      }
      pendingReviewMemories = [...pendingReviewMemories, entry];
      renderMemoriesGrid(reviewMemoriesGrid, reviewMemoriesCount, pendingReviewMemories, "review");
      showToast(`${label} memory added!`, "success");
      return;
    }

    const leadIndex = leads.findIndex((item) => item.id === activeLeadId);
    if (leadIndex === -1) return;
    if (activeDetailMemories.length >= MAX_MEMORIES_PER_LEAD) {
      showToast(`Maximum ${MAX_MEMORIES_PER_LEAD} memory photos per lead.`, "info");
      return;
    }

    const lead = leads[leadIndex];
    const nextPhotos = [...activeDetailMemories, entry];
    await saveMemoriesForLead(lead.id, nextPhotos);
    activeDetailMemories = nextPhotos;

    const nextAvatar = await computeMemoryAvatar(nextPhotos);
    const nextLeads = [...leads];
    nextLeads[leadIndex] = {
      ...lead,
      memoryAvatar: nextAvatar,
      updatedAt: new Date().toISOString(),
    };
    persistLeads(nextLeads);
    renderLeadsList();
    renderMemoriesGrid(detailMemoriesGrid, detailMemoriesCount, nextPhotos, "detail");
    showToast(`${label} memory saved on this device!`, "success");
  }

  async function handleMemoryFileSelected(file, label) {
    if (!file) return;
    closeMemoryPicker();

    try {
      const img = await loadImageFromFile(file);
      const resized = resizeImageOnCanvas(img, MAX_MEMORY_IMAGE_PX, MEMORY_JPEG_QUALITY);
      await addMemoryPhotoDataUrl(resized.dataUrl, label);
    } catch (error) {
      showToast(error.message || "Could not save memory photo.", "error");
    }
  }

  function openReviewScreen(leadData, thumbnailDataUrl, existingLeadId = null) {
    editingLeadId = existingLeadId;
    pendingReviewIsDemo = Boolean(leadData.isDemo);
    currentThumbnailDataUrl = thumbnailDataUrl || "";

    if (currentThumbnailDataUrl) {
      reviewThumbnail.src = currentThumbnailDataUrl;
      reviewThumbnail.hidden = false;
    } else {
      reviewThumbnail.removeAttribute("src");
      reviewThumbnail.hidden = true;
    }

    reviewBackBtn.textContent = existingLeadId ? "← Detail" : "← Scan";
    reviewRescanBtn.hidden = Boolean(existingLeadId);
    reviewLangPill.textContent = leadData.language || "Detected";

    Object.entries(reviewFields).forEach(([key, input]) => {
      input.value = typeof leadData[key] === "string" ? leadData[key] : "";
    });

    const leadChips = Array.isArray(leadData.chips) ? leadData.chips : [];
    let addedNewTag = false;
    leadChips.forEach((chip) => {
      const existsInUi = Array.from(contextChipsGroup.querySelectorAll("[data-chip]"))
        .some((btn) => btn.dataset.chip.toLowerCase() === chip.toLowerCase());
      if (!existsInUi && !customTags.some((t) => t.toLowerCase() === chip.toLowerCase())) {
        customTags = [...customTags, chip];
        addedNewTag = true;
      }
    });
    if (addedNewTag) {
      persistCustomTags(customTags);
      renderCustomTagChips();
    }

    setPriority(leadData.tag || "warm");
    setContextChips(leadChips);
    customTagInline.hidden = true;
    customTagInput.value = "";
    tagReasonHint.textContent = "";
    tagReasonHint.hidden = true;
    leadNotesInput.value = typeof leadData.notes === "string" ? leadData.notes : "";
    leadNextStepInput.value = typeof leadData.nextStep === "string" ? leadData.nextStep : "";
    leadFollowUpDateInput.value = typeof leadData.followUpDate === "string" ? leadData.followUpDate : "";
    pendingReviewMemories = [];
    renderMemoriesGrid(reviewMemoriesGrid, reviewMemoriesCount, [], "review");
    resetVoiceUI();
    showScreen("review");

    if (existingLeadId) {
      getMemoriesForLead(existingLeadId).then((photos) => {
        if (editingLeadId !== existingLeadId) return;
        pendingReviewMemories = photos;
        renderMemoriesGrid(reviewMemoriesGrid, reviewMemoriesCount, photos, "review");
      });
    }
  }

  function formatRecordingTimer(totalSeconds) {
    const clamped = Math.min(MAX_DEBRIEF_SECONDS, Math.max(0, totalSeconds));
    const mins = Math.floor(clamped / 60);
    const secs = String(clamped % 60).padStart(2, "0");
    return `${mins}:${secs}`;
  }

  function releaseMediaStream() {
    if (recordingInterval) {
      clearInterval(recordingInterval);
      recordingInterval = null;
    }
    if (mediaStream) {
      mediaStream.getTracks().forEach((track) => track.stop());
      mediaStream = null;
    }
  }

  function resetVoiceUI() {
    voiceDebriefBtn.disabled = false;
    voiceDebriefBtn.classList.remove("voice-btn--recording");
    voiceDebriefBtn.setAttribute("aria-pressed", "false");
    voiceBtnDot.hidden = true;
    voiceTimerEl.hidden = true;
    voiceTimerEl.textContent = "0:00";
    voiceBtnLabel.textContent = "Voice Debrief · inspired by Manaswa";
    voiceStatusText.textContent = "";
    voiceStatusText.hidden = true;
  }

  function cancelVoiceRecording() {
    cancelPendingRecording = true;
    if (mediaRecorder && mediaRecorder.state === "recording") {
      mediaRecorder.stop();
    } else {
      releaseMediaStream();
      resetVoiceUI();
    }
  }

  function stopVoiceRecording() {
    if (mediaRecorder && mediaRecorder.state === "recording") {
      mediaRecorder.stop();
    }
  }

  function applyVoiceDebriefResult(result) {
    const additions = [];
    const spokenNotes = typeof result.notes === "string" ? result.notes.trim() : "";
    const nextStep = typeof result.nextStep === "string" ? result.nextStep.trim() : "";
    const followUpDate = typeof result.followUpDate === "string" ? result.followUpDate.trim() : "";
    const suggestedTag = typeof result.suggestedTag === "string" ? result.suggestedTag.trim().toLowerCase() : "";
    const tagReason = typeof result.tagReason === "string" ? result.tagReason.trim() : "";

    if (spokenNotes) {
      additions.push(spokenNotes);
    }
    if (nextStep) {
      additions.push(`Next step: ${nextStep}`);
      leadNextStepInput.value = nextStep;
    }
    if (/^\d{4}-\d{2}-\d{2}$/.test(followUpDate)) {
      leadFollowUpDateInput.value = followUpDate;
    }

    if (additions.length > 0) {
      const existing = leadNotesInput.value.trim();
      leadNotesInput.value = existing
        ? `${existing}\n\n${additions.join("\n")}`
        : additions.join("\n");
    }

    if (PRIORITY_META[suggestedTag]) {
      setPriority(suggestedTag);
    }

    if (tagReason) {
      tagReasonHint.textContent = `Suggested (${result.suggestedTag}): ${tagReason}`;
      tagReasonHint.hidden = false;
    }
  }

  function pickSupportedAudioMimeType() {
    if (typeof MediaRecorder === "undefined" || typeof MediaRecorder.isTypeSupported !== "function") {
      return "";
    }
    const candidates = [
      "audio/webm;codecs=opus",
      "audio/mp4",
      "audio/webm",
      "audio/ogg;codecs=opus",
    ];
    return candidates.find((type) => MediaRecorder.isTypeSupported(type)) || "";
  }

  async function startVoiceRecording() {
    const apiKey = getSavedApiKey();
    if (!apiKey) {
      showMissingKeyToast();
      return;
    }

    if (!navigator.mediaDevices || typeof navigator.mediaDevices.getUserMedia !== "function" || typeof MediaRecorder === "undefined") {
      showToast("Voice recording is not supported in this browser.", "error");
      return;
    }

    try {
      cancelPendingRecording = false;
      recordedChunks = [];
      mediaStream = await navigator.mediaDevices.getUserMedia({ audio: true });

      const preferredType = pickSupportedAudioMimeType();
      mediaRecorder = preferredType
        ? new MediaRecorder(mediaStream, { mimeType: preferredType })
        : new MediaRecorder(mediaStream);

      const recorderMimeType = mediaRecorder.mimeType || preferredType || "audio/webm";

      mediaRecorder.ondataavailable = (event) => {
        if (event.data && event.data.size > 0) {
          recordedChunks.push(event.data);
        }
      };

      mediaRecorder.onerror = () => {
        releaseMediaStream();
        mediaRecorder = null;
        recordedChunks = [];
        resetVoiceUI();
        showToast("Microphone recording failed. Your typed notes are intact.", "error");
      };

      mediaRecorder.onstop = async () => {
        const rawMime = recorderMimeType || (recordedChunks[0] && recordedChunks[0].type) || "audio/webm";
        const cleanMimeType = rawMime.split(";")[0].trim() || "audio/webm";
        const audioBlob = new Blob(recordedChunks, { type: cleanMimeType });

        recordedChunks = [];
        mediaRecorder = null;
        releaseMediaStream();

        if (cancelPendingRecording) {
          cancelPendingRecording = false;
          resetVoiceUI();
          return;
        }

        if (audioBlob.size === 0) {
          resetVoiceUI();
          showToast("No audio was captured. Please try speaking again.", "error");
          return;
        }

        isProcessingVoice = true;
        voiceDebriefBtn.disabled = true;
        voiceDebriefBtn.classList.remove("voice-btn--recording");
        voiceDebriefBtn.setAttribute("aria-pressed", "false");
        voiceBtnDot.hidden = true;
        voiceTimerEl.hidden = true;
        voiceBtnLabel.textContent = "Processing…";
        voiceStatusText.textContent = "Gemini is listening…";
        voiceStatusText.hidden = false;
        showManaswaOverlay("Gemini is listening…");

        try {
          const base64Audio = await blobToBase64(audioBlob);
          const result = await debriefVoiceWithGemini(apiKey, base64Audio, cleanMimeType);
          applyVoiceDebriefResult(result);
          showToast("Voice debrief added to Notes!", "success");
        } catch (error) {
          showToast(error.message || "Could not process voice debrief.", "error", 5000);
        } finally {
          isProcessingVoice = false;
          hideManaswaOverlay();
          resetVoiceUI();
        }
      };

      recordingStartMs = Date.now();
      voiceDebriefBtn.classList.add("voice-btn--recording");
      voiceDebriefBtn.setAttribute("aria-pressed", "true");
      voiceBtnDot.hidden = false;
      voiceTimerEl.hidden = false;
      voiceTimerEl.textContent = "0:00";
      voiceBtnLabel.textContent = "Stop";
      voiceStatusText.textContent = "Recording… tap Stop when done (max 1:00)";
      voiceStatusText.hidden = false;

      recordingInterval = setInterval(() => {
        const elapsedSec = Math.floor((Date.now() - recordingStartMs) / 1000);
        voiceTimerEl.textContent = formatRecordingTimer(elapsedSec);
        if (elapsedSec >= MAX_DEBRIEF_SECONDS) {
          stopVoiceRecording();
        }
      }, 250);

      mediaRecorder.start();
    } catch (error) {
      releaseMediaStream();
      mediaRecorder = null;
      recordedChunks = [];
      resetVoiceUI();
      showToast(error.message || "Microphone access was denied.", "error", 5000);
    }
  }

  async function handleCardPhotoSelected(file) {
    if (!file) return;

    const apiKey = getSavedApiKey();
    if (!apiKey) {
      cameraInput.value = "";
      uploadInput.value = "";
      showMissingKeyToast();
      return;
    }

    if (isScanning) return;

    try {
      const img = await loadImageFromFile(file);
      const resized = resizeImageOnCanvas(img, MAX_CARD_IMAGE_PX, JPEG_QUALITY);
      const thumbnail = resizeImageOnCanvas(img, THUMBNAIL_MAX_PX, JPEG_QUALITY);

      previewCardTitle.textContent = "Card Preview";
      scanLoadingText.textContent = "Reading card with Gemini AI…";
      selectedImagePreview.src = resized.dataUrl;
      selectedFileName.textContent = `${file.name} • Resized to ${resized.width}×${resized.height}px`;
      selectedFileCard.hidden = false;
      setLoadingState(true, "Reading card with Gemini AI…");

      const base64Jpeg = resized.dataUrl.split(",")[1];
      const extracted = await extractCardWithGemini(apiKey, base64Jpeg);

      setLoadingState(false);
      openReviewScreen(extracted, thumbnail.dataUrl, null);
    } catch (error) {
      setLoadingState(false);
      showToast(error.message || "Could not read card. Please try another photo.", "error", 5000);
    } finally {
      cameraInput.value = "";
      uploadInput.value = "";
    }
  }

  async function handleBoothPhotoSelected(file) {
    if (!file) return;

    const apiKey = getSavedApiKey();
    if (!apiKey) {
      boothCameraInput.value = "";
      boothUploadInput.value = "";
      showMissingKeyToast();
      return;
    }

    if (isScanning) return;

    try {
      const img = await loadImageFromFile(file);
      const resized = resizeImageOnCanvas(img, MAX_CARD_IMAGE_PX, JPEG_QUALITY);
      const thumbnail = resizeImageOnCanvas(img, THUMBNAIL_MAX_PX, JPEG_QUALITY);

      previewCardTitle.textContent = "Booth Preview";
      scanLoadingText.textContent = "Identifying booth with Gemini AI…";
      selectedImagePreview.src = resized.dataUrl;
      selectedFileName.textContent = `${file.name} • Resized to ${resized.width}×${resized.height}px`;
      selectedFileCard.hidden = false;
      setLoadingState(true, "Identifying booth with Gemini AI…");

      const base64Jpeg = resized.dataUrl.split(",")[1];
      const identified = await identifyBoothWithGemini(apiKey, base64Jpeg);
      setLoadingState(false);
      clearSelectedPreview();

      const now = new Date().toISOString();
      const newBooth = {
        id: generateLeadId(),
        createdAt: now,
        updatedAt: now,
        companyName: (identified.companyName || "").trim() || "Unknown Booth",
        website: (identified.website || "").trim(),
        tagline: (identified.tagline || "").trim(),
        whatTheyShow: (identified.whatTheyShow || "").trim(),
        boothLocation: (identified.boothLocation || "").trim(),
        briefingText: "",
        sources: [],
        isLive: true,
        thumbnail: thumbnail.dataUrl,
      };

      persistBooths([newBooth, ...booths]);
      renderBoothsList();
      openBoothScreen(newBooth, "scan");
      await runBoothBriefing(newBooth.id);
    } catch (error) {
      setLoadingState(false);
      showToast(error.message || "Could not identify booth. Please try another photo.", "error", 5000);
    } finally {
      boothCameraInput.value = "";
      boothUploadInput.value = "";
    }
  }

  // Demo Mode: canvas generators, canned data & clear helper
  const DEMO_CARD_EXTRACTION = {
    name: "Nadia Al-Mansoor",
    nameArabic: "نادية المنصور",
    jobTitle: "VP of Digital Partnerships",
    company: "Qantara Horizon Labs",
    email: "nadia@qantarahorizon.example",
    phone: "+971 50 019 4482",
    website: "https://qantarahorizon.example",
    linkedin: "https://linkedin.com/in/nadia-al-mansoor-demo",
    address: "Tower 4, Innovation District, Dubai, UAE",
    language: "Bilingual",
    tag: "hot",
    chips: ["Requested Demo", "Decision Maker"],
    notes: "Demo scan: interested in a Q1 pilot integration across Gulf branches.",
    nextStep: "Send product deck and propose Tuesday demo slot",
    isDemo: true,
  };

  function getDemoSampleLeads() {
    const now = Date.now();
    const tomorrowIso = new Date(now + 86400000).toISOString().slice(0, 10);
    return [
      {
        id: "demo-lead-hot-1",
        createdAt: new Date(now - 1000 * 60 * 18).toISOString(),
        updatedAt: new Date(now - 1000 * 60 * 18).toISOString(),
        name: "Tariq Haddad",
        nameArabic: "طارق حداد",
        jobTitle: "Chief Technology Officer",
        company: "DunePay Financial Systems",
        email: "tariq@dunepay.example",
        phone: "+966 55 014 8821",
        website: "https://dunepay.example",
        linkedin: "https://linkedin.com/in/tariq-haddad-demo",
        linkedinStatus: "",
        address: "King Abdullah Financial District, Riyadh, Saudi Arabia",
        language: "Bilingual",
        tag: "hot",
        chips: ["Main Stage", "Requested Demo", "Decision Maker"],
        notes: "Fintech speaker from Riyadh — wants a live API demo for their merchant onboarding flow.",
        nextStep: "Schedule technical demo and share sandbox docs",
        followUpDate: tomorrowIso,
        thumbnail: "",
        isDemo: true,
      },
      {
        id: "demo-lead-warm-2",
        createdAt: new Date(now - 1000 * 60 * 52).toISOString(),
        updatedAt: new Date(now - 1000 * 60 * 52).toISOString(),
        name: "Layla Al-Rashid",
        nameArabic: "",
        jobTitle: "Head of Cloud Architecture",
        company: "CedarGrid Compute",
        email: "layla@cedargrid.example",
        phone: "+971 52 018 3310",
        website: "https://cedargrid.example",
        linkedin: "https://linkedin.com/in/layla-al-rashid-demo",
        linkedinStatus: "invite sent",
        address: "Media City, Dubai, UAE",
        language: "English",
        tag: "warm",
        chips: ["Send Deck", "Partner"],
        notes: "Exploring regional partnership for enterprise AI infrastructure.",
        nextStep: "Send partnership deck next week",
        followUpDate: "",
        thumbnail: "",
        isDemo: true,
      },
      {
        id: "demo-lead-cold-3",
        createdAt: new Date(now - 1000 * 60 * 95).toISOString(),
        updatedAt: new Date(now - 1000 * 60 * 95).toISOString(),
        name: "Omar Al-Khatib",
        nameArabic: "",
        jobTitle: "Venture Analyst",
        company: "Crescent Peak Ventures",
        email: "omar@crescentpeak.example",
        phone: "+971 58 011 7740",
        website: "https://crescentpeak.example",
        linkedin: "https://linkedin.com/in/omar-al-khatib-demo",
        linkedinStatus: "",
        address: "DIFC Gate Avenue, Dubai, UAE",
        language: "English",
        tag: "cold",
        chips: ["Investor"],
        notes: "Brief hall conversation — tracking MENA enterprise SaaS seed rounds.",
        nextStep: "Connect on LinkedIn after GITEX",
        followUpDate: "",
        thumbnail: "",
        isDemo: true,
      },
    ];
  }

  function createDemoCanvasImages(kind) {
    const canvas = document.createElement("canvas");
    canvas.width = 960;
    canvas.height = 560;
    const ctx = canvas.getContext("2d");

    if (kind === "booth") {
      // Fictional booth banner for Qantara Horizon Labs
      const grad = ctx.createLinearGradient(0, 0, 960, 560);
      grad.addColorStop(0, "#0b2545");
      grad.addColorStop(1, "#134074");
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, 960, 560);

      ctx.fillStyle = "rgba(126, 184, 218, 0.16)";
      ctx.fillRect(48, 48, 864, 464);

      ctx.fillStyle = "#8da9c4";
      ctx.font = "600 26px sans-serif";
      ctx.fillText("HALL 5 • STAND H5-210", 88, 115);

      ctx.fillStyle = "#ffffff";
      ctx.font = "700 54px sans-serif";
      ctx.fillText("Qantara Horizon Labs", 88, 210);

      ctx.fillStyle = "#7eb8da";
      ctx.font = "500 28px sans-serif";
      ctx.fillText("Intelligent Treasury & Cross-Border Workflows", 88, 268);

      ctx.fillStyle = "#e8f0fe";
      ctx.font = "400 24px sans-serif";
      ctx.fillText("Live Demos: Instant Settlement • Bilingual Risk Copilot", 88, 360);
      ctx.fillText("qantarahorizon.example", 88, 420);
    } else {
      // Fictional bilingual business card for Nadia Al-Mansoor
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(0, 0, 960, 560);

      ctx.fillStyle = "#1a73e8";
      ctx.fillRect(0, 0, 26, 560);

      ctx.fillStyle = "#e8f0fe";
      ctx.fillRect(620, 0, 340, 560);

      ctx.fillStyle = "#1a73e8";
      ctx.font = "700 26px sans-serif";
      ctx.fillText("QANTARA HORIZON LABS", 68, 92);

      ctx.fillStyle = "#202124";
      ctx.font = "700 44px sans-serif";
      ctx.fillText("Nadia Al-Mansoor", 68, 195);

      ctx.fillStyle = "#1557b0";
      ctx.font = "600 34px sans-serif";
      ctx.fillText("نادية المنصور", 68, 250);

      ctx.fillStyle = "#5f6368";
      ctx.font = "500 25px sans-serif";
      ctx.fillText("VP of Digital Partnerships", 68, 305);

      ctx.fillStyle = "#202124";
      ctx.font = "400 22px sans-serif";
      ctx.fillText("+971 50 019 4482", 68, 395);
      ctx.fillText("nadia@qantarahorizon.example", 68, 435);
      ctx.fillText("qantarahorizon.example", 68, 475);

      ctx.fillStyle = "#1557b0";
      ctx.font = "600 22px sans-serif";
      ctx.fillText("Tower 4, Innovation District", 652, 260);
      ctx.fillText("Dubai, UAE", 652, 296);
    }

    const previewDataUrl = canvas.toDataURL("image/jpeg", JPEG_QUALITY);

    const thumbCanvas = document.createElement("canvas");
    const scale = THUMBNAIL_MAX_PX / 960;
    thumbCanvas.width = THUMBNAIL_MAX_PX;
    thumbCanvas.height = Math.round(560 * scale);
    const thumbCtx = thumbCanvas.getContext("2d");
    thumbCtx.drawImage(canvas, 0, 0, thumbCanvas.width, thumbCanvas.height);

    return {
      previewDataUrl,
      thumbnailDataUrl: thumbCanvas.toDataURL("image/jpeg", JPEG_QUALITY),
    };
  }

  function seedDemoSampleLeadsIfNeeded() {
    const existingIds = new Set(leads.map((item) => item.id));
    const samplesToAdd = getDemoSampleLeads().filter((sample) => !existingIds.has(sample.id));
    if (samplesToAdd.length > 0) {
      persistLeads([...leads, ...samplesToAdd]);
      renderLeadsList();
    }
  }

  function clearDemoData() {
    const demoLeadIds = leads.filter((item) => item.isDemo).map((item) => item.id);
    const nextLeads = leads.filter((item) => !item.isDemo);
    const nextBooths = booths.filter((item) => !item.isDemo);
    persistLeads(nextLeads);
    persistBooths(nextBooths);
    demoLeadIds.forEach((id) => {
      deleteMemoriesForLead(id);
    });

    if (activeLeadId && !nextLeads.some((item) => item.id === activeLeadId)) {
      activeLeadId = null;
    }
    if (activeBoothId && !nextBooths.some((item) => item.id === activeBoothId)) {
      activeBoothId = null;
    }
    if (pendingReviewIsDemo) {
      pendingReviewIsDemo = false;
    }

    renderLeadsList();
    renderBoothsList();
    if (!screens.detail.hidden && !activeLeadId) {
      showScreen("leads");
    }
    if (!screens.booth.hidden && !activeBoothId) {
      showScreen("scan");
    }
    showToast("Demo data cleared.", "info");
  }

  async function runDemoCardScan() {
    if (isScanning) return;
    seedDemoSampleLeadsIfNeeded();

    const demoImages = createDemoCanvasImages("card");
    previewCardTitle.textContent = "Demo Card Preview";
    scanLoadingText.textContent = "Reading card with Gemini AI…";
    selectedImagePreview.src = demoImages.previewDataUrl;
    selectedFileName.textContent = "demo-card-qantara.jpg • Sample Demo";
    selectedFileCard.hidden = false;
    setLoadingState(true, "Reading card with Gemini AI…");

    await new Promise((resolve) => setTimeout(resolve, 1500));

    setLoadingState(false);
    clearSelectedPreview();
    openReviewScreen(DEMO_CARD_EXTRACTION, demoImages.thumbnailDataUrl, null);
    showToast("Demo mode: sample bilingual card extracted!", "info");
  }

  async function runDemoBoothScan() {
    if (isScanning) return;
    seedDemoSampleLeadsIfNeeded();

    const demoImages = createDemoCanvasImages("booth");
    previewCardTitle.textContent = "Demo Booth Preview";
    scanLoadingText.textContent = "Identifying booth with Gemini AI…";
    selectedImagePreview.src = demoImages.previewDataUrl;
    selectedFileName.textContent = "demo-booth-qantara.jpg • Sample Demo";
    selectedFileCard.hidden = false;
    setLoadingState(true, "Identifying booth with Gemini AI…");

    await new Promise((resolve) => setTimeout(resolve, 1500));

    setLoadingState(false);
    clearSelectedPreview();

    const now = new Date().toISOString();
    const demoBooth = {
      id: generateLeadId(),
      createdAt: now,
      updatedAt: now,
      companyName: "Qantara Horizon Labs",
      website: "https://qantarahorizon.example",
      tagline: "Intelligent Treasury & Cross-Border Workflows",
      whatTheyShow: "Instant Settlement • Bilingual Risk Copilot",
      boothLocation: "Hall 5 • Stand H5-210",
      briefingText: [
        "WHAT THEY DO",
        "- Builds real-time cross-border treasury settlement APIs for regional banks and fintechs.",
        "- Offers a bilingual Arabic/English compliance and risk copilot for onboarding.",
        "",
        "LATEST NEWS",
        "- Demo briefing: showcased multi-currency GCC payout rails at GITEX Hall 5.",
        "- Announced pilot program for mid-market treasury teams in UAE and Saudi Arabia.",
        "",
        "WORTH STOPPING?",
        "High — strong alignment with partnership and API pilot conversations at GITEX.",
        "",
        "3 OPENERS",
        "1. Loved the live Bilingual Risk Copilot on your screen—how fast can a partner team pilot it?",
        "2. Are most visitors at Stand H5-210 looking at instant GCC settlement or compliance automation?",
        "3. Who on your partnerships team handles joint go-to-market pilots in Dubai and Riyadh?",
        "",
        "1 SMART QUESTION",
        "What is the biggest bottleneck your enterprise clients face when connecting regional banks to your settlement rails?",
      ].join("\n"),
      sources: [],
      isLive: false,
      isDemo: true,
      thumbnail: demoImages.thumbnailDataUrl,
    };

    persistBooths([demoBooth, ...booths]);
    renderBoothsList();
    openBoothScreen(demoBooth, "scan");
    showToast("Demo mode: sample Booth Scout briefing loaded!", "info");
  }

  // Tab & screen navigation listeners
  tabButtons.forEach((btn) => {
    btn.addEventListener("click", () => {
      if (typeof navigator.vibrate === "function") {
        navigator.vibrate(10);
      }
      showScreen(btn.dataset.screen);
    });
  });

  headerSettingsBtn.addEventListener("click", () => showScreen("settings"));
  bannerSettingsBtn.addEventListener("click", () => {
    showScreen("settings");
    apiKeyInput.focus();
  });
  tryDemoBtn.addEventListener("click", runDemoCardScan);
  boothDemoBtn.addEventListener("click", runDemoBoothScan);
  bannerClearDemoBtn.addEventListener("click", clearDemoData);
  settingsClearDemoBtn.addEventListener("click", clearDemoData);
  emptyScanBtn.addEventListener("click", () => showScreen("scan"));
  scanSeeAllBtn.addEventListener("click", () => showScreen("leads"));
  detailBackBtn.addEventListener("click", () => showScreen("leads"));

  statTotalBtn.addEventListener("click", () => {
    setFilter("all");
    showScreen("leads");
  });

  statHotBtn.addEventListener("click", () => {
    setFilter("hot");
    showScreen("leads");
  });

  statFollowedBtn.addEventListener("click", () => {
    setFilter("all");
    showScreen("leads");
  });

  reviewBackBtn.addEventListener("click", () => {
    if (editingLeadId) {
      openLeadDetail(editingLeadId);
    } else {
      showScreen("scan");
    }
  });

  reviewRescanBtn.addEventListener("click", () => {
    editingLeadId = null;
    clearSelectedPreview();
    showScreen("scan");
  });

  // File input listeners
  cameraInput.addEventListener("change", (event) => {
    const file = event.target.files?.[0];
    handleCardPhotoSelected(file);
  });

  uploadInput.addEventListener("change", (event) => {
    const file = event.target.files?.[0];
    handleCardPhotoSelected(file);
  });

  boothCameraInput.addEventListener("change", (event) => {
    const file = event.target.files?.[0];
    handleBoothPhotoSelected(file);
  });

  boothUploadInput.addEventListener("change", (event) => {
    const file = event.target.files?.[0];
    handleBoothPhotoSelected(file);
  });

  boothBackBtn.addEventListener("click", () => {
    if (boothBackTarget === "detail" && activeLeadId) {
      openLeadDetail(activeLeadId);
    } else {
      showScreen("scan");
    }
  });

  boothRefreshBtn.addEventListener("click", () => {
    if (activeBoothId) {
      runBoothBriefing(activeBoothId);
    }
  });

  boothDeleteBtn.addEventListener("click", () => {
    const booth = booths.find((item) => item.id === activeBoothId);
    if (!booth) return;
    if (!window.confirm(`Delete booth briefing for ${booth.companyName}?`)) return;

    const nextBooths = booths.filter((item) => item.id !== booth.id);
    persistBooths(nextBooths);
    activeBoothId = null;
    renderBoothsList();
    showToast("Booth briefing deleted.", "info");
    showScreen("scan");
  });

  detailBoothOpenBtn.addEventListener("click", () => {
    const lead = leads.find((item) => item.id === activeLeadId);
    const linkedBooth = getLinkedBoothForLead(lead);
    if (linkedBooth) {
      openBoothScreen(linkedBooth, "detail");
    }
  });

  clearPreviewBtn.addEventListener("click", clearSelectedPreview);

  // Review screen: priority pills, context chips, Voice Debrief & Save Lead submit
  priorityButtons.forEach((btn) => {
    btn.addEventListener("click", () => {
      setPriority(btn.dataset.priority);
    });
  });

  contextChipsGroup.addEventListener("click", (event) => {
    const btn = event.target.closest("[data-chip]");
    if (!btn) return;
    const chip = btn.dataset.chip;
    if (!chip) return;
    const next = selectedContextChips.includes(chip)
      ? selectedContextChips.filter((item) => item !== chip)
      : [...selectedContextChips, chip];
    setContextChips(next);
  });

  function openCustomTagInline() {
    customTagInline.hidden = false;
    customTagInput.value = "";
    customTagInput.focus();
  }

  function closeCustomTagInline() {
    customTagInline.hidden = true;
    customTagInput.value = "";
  }

  function commitCustomTag() {
    const raw = customTagInput.value.trim().replace(/\s+/g, " ");
    if (!raw) {
      closeCustomTagInline();
      return;
    }

    const existsBuiltIn = BUILT_IN_CHIPS.some(
      (item) => item.toLowerCase() === raw.toLowerCase()
    );
    const existingCustom = customTags.find(
      (item) => item.toLowerCase() === raw.toLowerCase()
    );
    const canonical = existsBuiltIn
      ? BUILT_IN_CHIPS.find((item) => item.toLowerCase() === raw.toLowerCase())
      : existingCustom || raw;

    if (!existsBuiltIn && !existingCustom) {
      customTags = [...customTags, canonical];
      persistCustomTags(customTags);
      renderCustomTagChips();
    }

    if (!selectedContextChips.includes(canonical)) {
      setContextChips([...selectedContextChips, canonical]);
    }
    closeCustomTagInline();
  }

  addCustomTagBtn.addEventListener("click", openCustomTagInline);
  saveCustomTagBtn.addEventListener("click", commitCustomTag);
  cancelCustomTagBtn.addEventListener("click", closeCustomTagInline);
  customTagInput.addEventListener("keydown", (event) => {
    if (event.key === "Enter") {
      event.preventDefault();
      commitCustomTag();
    } else if (event.key === "Escape") {
      event.preventDefault();
      closeCustomTagInline();
    }
  });

  // Memory photos listeners
  reviewAddMemoryBtn.addEventListener("click", () => openMemoryPicker("review"));
  detailAddMemoryBtn.addEventListener("click", () => openMemoryPicker("detail"));
  memoryPickerCloseBtn.addEventListener("click", closeMemoryPicker);
  memoryPickerBackdrop.addEventListener("click", (event) => {
    if (event.target === memoryPickerBackdrop) {
      closeMemoryPicker();
    }
  });

  memorySelfieInput.addEventListener("change", (event) => {
    const file = event.target.files && event.target.files[0];
    event.target.value = "";
    if (file) handleMemoryFileSelected(file, "Selfie");
  });

  memoryBoothInput.addEventListener("change", (event) => {
    const file = event.target.files && event.target.files[0];
    event.target.value = "";
    if (file) handleMemoryFileSelected(file, "Booth");
  });

  memoryGalleryInput.addEventListener("change", (event) => {
    const file = event.target.files && event.target.files[0];
    event.target.value = "";
    if (file) handleMemoryFileSelected(file, "Other");
  });

  memoryUseBoothBtn.addEventListener("click", async () => {
    const boothId = memoryUseBoothBtn.dataset.boothId || "";
    const booth = booths.find((item) => item.id === boothId);
    closeMemoryPicker();
    if (!booth || !booth.thumbnail) {
      showToast("No booth photo available for this company.", "info");
      return;
    }
    try {
      const resized800 = await resizeDataUrlToMax(
        booth.thumbnail,
        MAX_MEMORY_IMAGE_PX,
        MEMORY_JPEG_QUALITY
      );
      await addMemoryPhotoDataUrl(resized800, "Booth");
    } catch {
      showToast("Could not copy booth photo.", "error");
    }
  });

  memoryLightboxCloseBtn.addEventListener("click", closeMemoryLightbox);
  memoryLightbox.addEventListener("click", (event) => {
    if (event.target === memoryLightbox) {
      closeMemoryLightbox();
    }
  });
  memoryLightboxDeleteBtn.addEventListener("click", () => {
    if (!lightboxState) return;
    deleteMemoryAtIndex(lightboxState.mode, lightboxState.index);
  });

  voiceDebriefBtn.addEventListener("click", () => {
    if (isProcessingVoice) return;
    if (mediaRecorder && mediaRecorder.state === "recording") {
      stopVoiceRecording();
    } else {
      startVoiceRecording();
    }
  });

  reviewLeadForm.addEventListener("submit", async (event) => {
    event.preventDefault();

    if (mediaRecorder && mediaRecorder.state === "recording") {
      showToast("Please stop the voice recording before saving.", "info");
      return;
    }

    const now = new Date().toISOString();
    const contactData = {};
    Object.entries(reviewFields).forEach(([key, input]) => {
      contactData[key] = input.value.trim();
    });

    const notes = leadNotesInput.value.trim();
    const nextStep = leadNextStepInput.value.trim();
    const followUpDate = leadFollowUpDateInput.value.trim();

    const matchedBooth = findMatchingBoothForCompany(contactData.company);

    try {
      const memoryAvatar = await computeMemoryAvatar(pendingReviewMemories);

      if (editingLeadId) {
        const existingIndex = leads.findIndex((item) => item.id === editingLeadId);
        if (existingIndex === -1) {
          throw new Error("Could not find the lead being edited.");
        }

        const existing = leads[existingIndex];
        const updatedLead = {
          ...existing,
          ...contactData,
          notes,
          nextStep,
          followUpDate,
          chips: [...selectedContextChips],
          boothId: matchedBooth ? matchedBooth.id : (existing.boothId || ""),
          tag: selectedPriority,
          thumbnail: currentThumbnailDataUrl || existing.thumbnail || "",
          memoryAvatar,
          isDemo: Boolean(existing.isDemo || pendingReviewIsDemo),
          updatedAt: now,
        };

        const nextLeads = [...leads];
        nextLeads[existingIndex] = updatedLead;
        persistLeads(nextLeads);
        await saveMemoriesForLead(updatedLead.id, pendingReviewMemories);

        const editedId = editingLeadId;
        editingLeadId = null;
        pendingReviewIsDemo = false;
        pendingReviewMemories = [];
        renderLeadsList();
        showToast("Lead updated!", "success");
        if (updatedLead.tag === "hot" && existing.tag !== "hot") {
          launchHotLeadConfetti();
        }
        openLeadDetail(editedId);
      } else {
        const newLead = {
          id: generateLeadId(),
          createdAt: now,
          updatedAt: now,
          ...contactData,
          notes,
          nextStep,
          followUpDate,
          chips: [...selectedContextChips],
          linkedinStatus: "",
          boothId: matchedBooth ? matchedBooth.id : "",
          tag: selectedPriority,
          thumbnail: currentThumbnailDataUrl,
          memoryAvatar,
          isDemo: pendingReviewIsDemo,
        };

        const nextLeads = [newLead, ...leads];
        persistLeads(nextLeads);
        await saveMemoriesForLead(newLead.id, pendingReviewMemories);
        pendingReviewIsDemo = false;
        pendingReviewMemories = [];
        clearSelectedPreview();
        renderLeadsList();
        showToast("Lead saved to My Leads!", "success");
        if (newLead.tag === "hot") {
          launchHotLeadConfetti();
        }
        showScreen("leads");
      }
    } catch (error) {
      showToast(error.message || "Could not save lead.", "error", 5000);
    }
  });

  // My Leads search & filter listeners
  leadsSearchInput.addEventListener("input", (event) => {
    searchQuery = event.target.value;
    renderLeadsList();
  });

  filterButtons.forEach((btn) => {
    btn.addEventListener("click", () => {
      setFilter(btn.dataset.filter);
    });
  });

  resetFiltersBtn.addEventListener("click", () => {
    searchQuery = "";
    leadsSearchInput.value = "";
    activeTagFilter = "";
    setFilter("all");
  });

  // AI Ask, Hit List & Event Summary helpers
  function resetAskResults() {
    askAnswerText.textContent = "";
    askAnswerText.hidden = true;
    askSummaryText.textContent = "";
    askSummaryBox.hidden = true;
    askResultsList.replaceChildren();
    askResultsList.hidden = true;
    askIntrosList.replaceChildren();
    askIntrosSection.hidden = true;
  }

  function setAskBusy(busy, loadingLabel = "Thinking with Gemini…") {
    isAskBusy = busy;
    askLeadsSubmitBtn.disabled = busy;
    hitListBtn.disabled = busy;
    eventSummaryBtn.disabled = busy;
    askLoadingText.textContent = loadingLabel;
    askLoading.hidden = !busy;
  }

  function runDemoAskQuery(question) {
    const tokens = question
      .toLowerCase()
      .split(/\s+/)
      .filter((t) => t.length > 2 && !["who", "was", "the", "from", "for", "and", "with", "wanted"].includes(t));

    const matched = leads.filter((lead) => {
      const hay = [
        lead.name,
        lead.nameArabic,
        lead.jobTitle,
        lead.company,
        lead.address,
        lead.notes,
        lead.nextStep,
        ...(Array.isArray(lead.chips) ? lead.chips : []),
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      return tokens.length === 0 ? true : tokens.some((tok) => hay.includes(tok));
    });

    if (matched.length === 0) {
      return {
        answer: `Demo mode: no saved leads matched "${question}". Try "fintech", "Riyadh", or "demo".`,
        leadIds: [],
      };
    }

    const names = matched.map((l) => `${l.name || l.nameArabic} (${l.company || "Lead"})`).join(", ");
    return {
      answer: `Demo mode match (${matched.length}): ${names}. Tap a card below to open details.`,
      leadIds: matched.map((l) => l.id),
    };
  }

  function runDemoHitList() {
    const priorityRank = { hot: 0, warm: 1, cold: 2 };
    const top = [...leads]
      .sort((a, b) => (priorityRank[a.tag] ?? 1) - (priorityRank[b.tag] ?? 1))
      .slice(0, 5);

    const hitList = top.map((lead) => ({
      leadId: lead.id,
      reason: lead.nextStep || lead.notes || "Follow up on GITEX conversation",
      channel: lead.phone ? "WhatsApp" : lead.email ? "Email" : "LinkedIn",
    }));

    const introOpportunities = [];
    if (top.length >= 2) {
      introOpportunities.push({
        leadIdA: top[0].id,
        leadIdB: top[1].id,
        reason: `Demo intro: ${top[0].company || top[0].name} and ${top[1].company || top[1].name} share complementary regional GCC tech goals.`,
      });
    }

    return { hitList, introOpportunities };
  }

  function runDemoEventSummary() {
    const hot = leads.filter((l) => l.tag === "hot");
    const warm = leads.filter((l) => l.tag === "warm");
    const cold = leads.filter((l) => l.tag === "cold");

    const lines = [
      `GITEX Demo Event Recap (${leads.length} leads)`,
      `• Breakdown: ${hot.length} Hot, ${warm.length} Warm, ${cold.length} Cold`,
    ];

    if (hot.length > 0) {
      lines.push(
        `• Top Hot Leads: ${hot.map((l) => `${l.name || l.nameArabic} (${l.company || "N/A"})`).join(", ")}`
      );
    }

    const nextSteps = leads.map((l) => l.nextStep).filter(Boolean).slice(0, 3);
    if (nextSteps.length > 0) {
      lines.push(`• Priority Next Steps: ${nextSteps.join("; ")}`);
    }

    lines.push("• Note: Generated from offline Demo Mode. Add a Gemini API key in Settings for live AI summaries.");
    return lines.join("\n");
  }

  async function runLeadsAiTask(title, loadingLabel, runner, demoRunner = null) {
    if (leads.length === 0) {
      showToast("Save at least one lead before asking AI.", "info");
      return;
    }

    const apiKey = getSavedApiKey();
    if (!apiKey) {
      if (typeof demoRunner === "function" && leads.some((item) => item.isDemo)) {
        askResultsTitle.textContent = `${title} (Demo)`;
        resetAskResults();
        askResultsCard.hidden = false;
        demoRunner();
        return;
      }
      showMissingKeyToast();
      return;
    }

    if (isAskBusy) return;

    askResultsTitle.textContent = title;
    resetAskResults();
    askResultsCard.hidden = false;
    setAskBusy(true, loadingLabel);

    try {
      await runner(apiKey);
    } catch (error) {
      askResultsCard.hidden = true;
      showToast(error.message || "AI request failed. Please try again.", "error", 5000);
    } finally {
      setAskBusy(false);
    }
  }

  function renderAskAnswerResults(data) {
    askAnswerText.textContent = data.answer || "No answer returned.";
    askAnswerText.hidden = false;

    const idSet = new Set(Array.isArray(data.leadIds) ? data.leadIds : []);
    const matchedLeads = leads.filter((lead) => idSet.has(lead.id));

    if (matchedLeads.length > 0) {
      const fragment = document.createDocumentFragment();
      matchedLeads.forEach((lead) => {
        fragment.appendChild(buildLeadListItem(lead));
      });
      askResultsList.replaceChildren(fragment);
      askResultsList.hidden = false;
    }
  }

  function buildHitListItem(item) {
    const lead = leads.find((entry) => entry.id === item.leadId);
    if (!lead) return null;

    const li = document.createElement("li");
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "hit-card";
    btn.addEventListener("click", () => openLeadDetail(lead.id));

    const top = document.createElement("div");
    top.className = "hit-card__top";

    const title = document.createElement("span");
    title.className = "hit-card__title";
    const displayName = lead.name || lead.nameArabic || "Unnamed Lead";
    title.textContent = lead.company ? `${displayName} • ${lead.company}` : displayName;

    const channelPill = document.createElement("span");
    channelPill.className = "channel-pill";
    channelPill.textContent = item.channel || "Email";

    top.appendChild(title);
    top.appendChild(channelPill);

    const reason = document.createElement("p");
    reason.className = "hit-card__reason";
    reason.textContent = item.reason || "";

    btn.appendChild(top);
    btn.appendChild(reason);
    li.appendChild(btn);
    return li;
  }

  function createIntroLeadLink(lead) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "intro-lead-link";
    const name = lead.name || lead.nameArabic || "Lead";
    btn.textContent = lead.company ? `${name} (${lead.company})` : name;
    btn.addEventListener("click", () => openLeadDetail(lead.id));
    return btn;
  }

  function renderHitListResults(data) {
    const hitItems = Array.isArray(data.hitList) ? data.hitList.slice(0, 5) : [];
    const fragment = document.createDocumentFragment();

    hitItems.forEach((item) => {
      const el = buildHitListItem(item);
      if (el) fragment.appendChild(el);
    });

    if (fragment.childNodes.length > 0) {
      askResultsList.replaceChildren(fragment);
      askResultsList.hidden = false;
    } else {
      askAnswerText.textContent = "No follow-up recommendations found.";
      askAnswerText.hidden = false;
    }

    const intros = Array.isArray(data.introOpportunities)
      ? data.introOpportunities.slice(0, 2)
      : [];
    const introFragment = document.createDocumentFragment();

    intros.forEach((intro) => {
      const leadA = leads.find((entry) => entry.id === intro.leadIdA);
      const leadB = leads.find((entry) => entry.id === intro.leadIdB);
      if (!leadA || !leadB || leadA.id === leadB.id) return;

      const card = document.createElement("div");
      card.className = "intro-card";

      const pair = document.createElement("div");
      pair.className = "intro-card__pair";
      pair.appendChild(createIntroLeadLink(leadA));

      const sep = document.createElement("span");
      sep.textContent = "↔";
      pair.appendChild(sep);

      pair.appendChild(createIntroLeadLink(leadB));

      const reason = document.createElement("p");
      reason.className = "intro-card__reason";
      reason.textContent = intro.reason || "";

      card.appendChild(pair);
      card.appendChild(reason);
      introFragment.appendChild(card);
    });

    if (introFragment.childNodes.length > 0) {
      askIntrosList.replaceChildren(introFragment);
      askIntrosSection.hidden = false;
    }
  }

  askLeadsForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    const question = askLeadsInput.value.trim();
    if (!question) {
      showToast("Enter a question about your leads first.", "info");
      askLeadsInput.focus();
      return;
    }

    await runLeadsAiTask("🧠 AI Answer", "Searching your leads with Gemini…", async (apiKey) => {
      const compactLeads = serializeLeadsForAi();
      const prompt = [
        "You are an assistant helping me search and analyze my saved GITEX business leads.",
        "Here are all my saved leads as JSON (each has an \"id\" field):",
        JSON.stringify(compactLeads),
        "",
        `Question: ${question}`,
        "Rules:",
        "- Answer concisely using ONLY facts present in the leads JSON.",
        "- Return matching lead \"id\" strings in \"leadIds\" (empty array [] if none match).",
        "- Never invent or assume details not in the JSON.",
      ].join("\n");

      const result = await callGeminiStructured(
        apiKey,
        [{ text: prompt }],
        ASK_LEADS_SCHEMA,
        "Gemini returned an empty answer."
      );
      renderAskAnswerResults(result);
    }, () => {
      renderAskAnswerResults(runDemoAskQuery(question));
    });
  });

  hitListBtn.addEventListener("click", async () => {
    await runLeadsAiTask("📋 Today's Hit List", "Building your priority hit list…", async (apiKey) => {
      const compactLeads = serializeLeadsForAi();
      const aboutMe = formatAboutMeForPrompt();
      const todayIso = new Date().toISOString().slice(0, 10);

      const promptParts = [
        "You are my GITEX sales & networking strategist.",
        `Today's date is ${todayIso}.`,
      ];

      if (aboutMe) {
        promptParts.push(`About Me / My Pitch:\n${aboutMe}`);
      }

      promptParts.push(
        "Saved leads JSON:",
        JSON.stringify(compactLeads),
        "",
        "Tasks:",
        "- Pick up to the top 5 leads to follow up with first (prioritizing Hot leads, urgent next steps, upcoming follow-up dates, and relevance to my profile if provided).",
        "- For each hit-list item, return its exact \"leadId\", a crisp one-line \"reason\", and a suggested \"channel\" (\"WhatsApp\", \"Email\", or \"LinkedIn\").",
        "- Also suggest up to 2 \"introOpportunities\" (pairs of distinct leads from my list who would mutually benefit from meeting each other, with \"leadIdA\", \"leadIdB\", and a concise \"reason\"). Return [] if fewer than 2 leads or no strong match.",
        "- Use ONLY lead IDs and facts present in the JSON. Never invent leads or details."
      );

      const result = await callGeminiStructured(
        apiKey,
        [{ text: promptParts.join("\n") }],
        HIT_LIST_SCHEMA,
        "Gemini returned an empty hit list."
      );
      renderHitListResults(result);
    }, () => {
      renderHitListResults(runDemoHitList());
    });
  });

  eventSummaryBtn.addEventListener("click", async () => {
    await runLeadsAiTask("📊 Event Summary", "Drafting your GITEX recap…", async (apiKey) => {
      const compactLeads = serializeLeadsForAi();
      const aboutMe = formatAboutMeForPrompt();

      const promptParts = [
        "Write a short, crisp, copy-ready GITEX event recap I can paste into Slack, WhatsApp, or email for my team or manager.",
      ];

      if (aboutMe) {
        promptParts.push(`My Profile / Context:\n${aboutMe}`);
      }

      promptParts.push(
        "Saved leads JSON:",
        JSON.stringify(compactLeads),
        "",
        "Include:",
        "- Total number of leads captured (and Hot/Warm/Cold breakdown)",
        "- Top Hot leads (names, companies, and why they matter)",
        "- Key industries or sectors represented",
        "- Priority next steps",
        "Rules: Keep it concise, well-formatted with plain bullet points, and NEVER invent facts not present in the JSON."
      );

      const result = await callGeminiStructured(
        apiKey,
        [{ text: promptParts.join("\n") }],
        EVENT_SUMMARY_SCHEMA,
        "Gemini returned an empty summary."
      );

      askSummaryText.textContent = result.summary || "";
      askSummaryBox.hidden = false;
    }, () => {
      askSummaryText.textContent = runDemoEventSummary();
      askSummaryBox.hidden = false;
    });
  });

  askCloseBtn.addEventListener("click", () => {
    askResultsCard.hidden = true;
    resetAskResults();
  });

  async function copyTextWithToast(text, successMessage) {
    if (!text) {
      showToast("Nothing to copy yet.", "info");
      return;
    }
    try {
      await navigator.clipboard.writeText(text);
      showToast(successMessage, "success");
    } catch {
      if (copySyncFallback(text)) {
        showToast(successMessage, "success");
      } else {
        showToast("Could not access clipboard automatically. Please select and copy the text.", "info");
      }
    }
  }

  askCopyBtn.addEventListener("click", async () => {
    await copyTextWithToast(askSummaryText.textContent.trim(), "Summary copied to clipboard!");
  });

  // Follow-up Writer helpers & listeners
  function countWords(text) {
    const trimmed = (text || "").trim();
    return trimmed ? trimmed.split(/\s+/).length : 0;
  }

  function updateFollowupCounter() {
    const text = followupMessageInput.value;
    const charCount = text.length;
    const wordCount = countWords(text);

    let isOverLimit = false;
    if (followupChannel === "linkedin") {
      isOverLimit = charCount > 200;
      followupCounterEl.textContent = isOverLimit
        ? `${charCount} / 200 chars (over LinkedIn limit!)`
        : `${charCount} / 200 chars`;
    } else if (followupChannel === "whatsapp") {
      isOverLimit = wordCount > 60;
      followupCounterEl.textContent = isOverLimit
        ? `${wordCount} words (over 60-word target) • ${charCount} chars`
        : `${wordCount} words • ${charCount} chars`;
    } else {
      followupCounterEl.textContent = `${wordCount} words • ${charCount} chars`;
    }

    followupCounterEl.classList.toggle("followup-counter--over", isOverLimit);

    const afterText = followupAfterConnectInput.value;
    const afterWords = countWords(afterText);
    const afterOver = afterWords > 80;
    followupAfterConnectCounterEl.textContent = afterOver
      ? `${afterWords} / 80 words (over target)`
      : `${afterWords} words`;
    followupAfterConnectCounterEl.classList.toggle("followup-counter--over", afterOver);
  }

  function setFollowupChannel(channel) {
    followupChannel = channel;
    followupChannelButtons.forEach((btn) => {
      const isSelected = btn.dataset.channel === channel;
      btn.classList.toggle("segment-pill--active", isSelected);
      btn.setAttribute("aria-pressed", String(isSelected));
    });
    followupSubjectGroup.hidden = channel !== "email";
    followupAfterConnectGroup.hidden = channel !== "linkedin";
    followupMessageLabel.textContent = channel === "linkedin" ? "Connection Note" : "Message";
    updateFollowupCounter();
  }

  function setFollowupTone(tone) {
    followupTone = tone;
    followupToneButtons.forEach((btn) => {
      const isSelected = btn.dataset.tone === tone;
      btn.classList.toggle("segment-pill--active", isSelected);
      btn.setAttribute("aria-pressed", String(isSelected));
    });
  }

  function setFollowupLanguage(lang) {
    followupLanguage = lang;
    followupLangButtons.forEach((btn) => {
      const isSelected = btn.dataset.followupLang === lang;
      btn.classList.toggle("segment-pill--active", isSelected);
      btn.setAttribute("aria-pressed", String(isSelected));
    });
  }

  function setFollowupBusy(busy) {
    isGeneratingFollowup = busy;
    followupLoading.hidden = !busy;
    followupGenerateBtn.disabled = busy;
    followupRegenerateBtn.disabled = busy;
    followupUseTemplateBtn.disabled = busy;
    followupChannelButtons.forEach((btn) => {
      btn.disabled = busy;
    });
    followupToneButtons.forEach((btn) => {
      btn.disabled = busy;
    });
    followupLangButtons.forEach((btn) => {
      btn.disabled = busy;
    });
    followupGoalButtons.forEach((btn) => {
      btn.disabled = busy;
    });
    followupRefineButtons.forEach((btn) => {
      btn.disabled = busy;
    });
  }

  function setFollowupGoals(goalsArray) {
    const clean = Array.isArray(goalsArray) ? goalsArray.filter(Boolean) : [];
    followupGoals = clean;
    followupGoalButtons.forEach((btn) => {
      const active = clean.includes(btn.dataset.followupGoal);
      btn.classList.toggle("context-chip--active", active);
      btn.setAttribute("aria-pressed", String(active));
    });
  }

  function syncFollowupHookUI(hookText) {
    currentPersonalHook = (hookText || "").trim();
    if (currentPersonalHook) {
      followupHookPill.textContent = `✨ Personalised with: ${currentPersonalHook}`;
      followupHookPill.hidden = false;
    } else {
      followupHookPill.textContent = "";
      followupHookPill.hidden = true;
    }
  }

  function syncFollowupUndoUI() {
    followupUndoBtn.hidden = !followupUndoSnapshot;
  }

  function pushFollowupUndoSnapshot() {
    const hasContent =
      followupMessageInput.value.trim() ||
      followupSubjectInput.value.trim() ||
      followupAfterConnectInput.value.trim();
    if (!hasContent) return;

    followupUndoSnapshot = {
      subject: followupSubjectInput.value,
      message: followupMessageInput.value,
      afterConnectMessage: followupAfterConnectInput.value,
      hook: currentPersonalHook,
      language: followupLanguage,
    };
    syncFollowupUndoUI();
  }

  function clearFollowupUndoSnapshot() {
    followupUndoSnapshot = null;
    syncFollowupUndoUI();
  }

  function getChannelSignature(channel, profile = getAboutMeProfile()) {
    if (channel === "whatsapp") return profile.signatureWhatsapp || "";
    if (channel === "email") return profile.signatureEmail || "";
    if (channel === "linkedin") return profile.signatureLinkedin || "";
    return "";
  }

  function appendSignatureIfNeeded(text, channel, profile = getAboutMeProfile(), options = {}) {
    const cleanText = (text || "").trim();
    const sig = getChannelSignature(channel, profile).trim();
    if (!cleanText || !sig) return cleanText;

    if (cleanText.endsWith(sig)) return cleanText;

    const separator = channel === "email" ? "\n\n" : "\n";
    const candidate = `${cleanText}${separator}${sig}`;
    if (options.maxChars && candidate.length > options.maxChars) {
      return cleanText;
    }
    return candidate;
  }

  function applyDraftToFollowupUI(draft, channel) {
    const profile = getAboutMeProfile();
    const rawSubject = channel === "email" && typeof draft.subject === "string"
      ? draft.subject.trim()
      : "";
    const rawMessage = typeof draft.message === "string"
      ? draft.message.trim()
      : "";
    const rawAfter = channel === "linkedin" && typeof draft.afterConnectMessage === "string"
      ? draft.afterConnectMessage.trim()
      : "";

    followupSubjectInput.value = rawSubject;
    followupMessageInput.value = channel === "linkedin"
      ? appendSignatureIfNeeded(rawMessage, channel, profile, { maxChars: 200 })
      : appendSignatureIfNeeded(rawMessage, channel, profile);
    followupAfterConnectInput.value = channel === "linkedin"
      ? appendSignatureIfNeeded(rawAfter, channel, profile)
      : "";

    if (typeof draft.personalHook === "string") {
      syncFollowupHookUI(draft.personalHook);
    }
    updateFollowupCounter();
  }

  function saveLeadFollowupPrefs(leadId) {
    if (!leadId) return;
    const idx = leads.findIndex((item) => item.id === leadId);
    if (idx === -1) return;

    const nextLeads = [...leads];
    nextLeads[idx] = {
      ...nextLeads[idx],
      followupPrefs: {
        channel: followupChannel,
        tone: followupTone,
        language: followupLanguage,
        goals: [...followupGoals],
        specifics: followupSpecificsInput.value.trim(),
      },
    };
    persistLeads(nextLeads);
  }

  function buildFollowupLeadSummary(lead) {
    return {
      name: lead.name || "",
      nameArabic: lead.nameArabic || "",
      jobTitle: lead.jobTitle || "",
      company: lead.company || "",
      chips: Array.isArray(lead.chips) ? lead.chips : [],
      notes: lead.notes || "",
      nextStep: lead.nextStep || "",
      followUpDate: lead.followUpDate || "",
      tag: lead.tag || "",
      language: lead.language || "",
    };
  }

  function buildFollowupBoothContext(lead) {
    const linkedBooth = getLinkedBoothForLead(lead);
    if (!linkedBooth) return "";
    return [
      `Company: ${linkedBooth.companyName}`,
      linkedBooth.boothLocation ? `Booth: ${linkedBooth.boothLocation}` : "",
      linkedBooth.whatTheyShow ? `Shown at booth: ${linkedBooth.whatTheyShow}` : "",
      linkedBooth.briefingText ? `Briefing summary:\n${linkedBooth.briefingText}` : "",
    ].filter(Boolean).join("\n");
  }

  function buildFollowupPrompt(lead) {
    const profile = getAboutMeProfile();
    const aboutMeText = formatAboutMeForPrompt();
    const voiceText = formatVoiceStyleForPrompt(profile);
    const channelRules = {
      whatsapp: "Channel: WhatsApp. Write a short, natural, conversational message strictly under 60 words. Set \"subject\" to \"\" and \"afterConnectMessage\" to \"\".",
      email: "Channel: Email. Write a specific, relevant \"subject\" line and a concise email body referencing where we met at GITEX. Set \"afterConnectMessage\" to \"\".",
      linkedin: [
        "Channel: LinkedIn two-step outreach.",
        "- \"message\": A connection invite note strictly under 200 characters total (hard limit for free LinkedIn accounts).",
        "- \"afterConnectMessage\": A warmer follow-up message under 80 words to send once they accept the invite.",
        "- Set \"subject\" to \"\".",
      ].join("\n"),
    };

    const languageRules = {
      english: "Language: Write in clear, natural English.",
      arabic: "Language: Write in professional Modern Standard Arabic suited to the Gulf region. Keep person names, company names, and URLs in their original script.",
      both: "Language: Write in English first, followed by a blank line and a professional Modern Standard Arabic version suited to the Gulf region. Keep person names, company names, and URLs in their original script. (If LinkedIn connection note, keep the combined \"message\" strictly under 200 characters if possible, or prioritize a crisp bilingual note within 200 characters.)",
    };

    const parts = [
      "Draft a personalized post-GITEX follow-up message to the lead below.",
      channelRules[followupChannel] || channelRules.whatsapp,
      languageRules[followupLanguage] || languageRules.english,
      `Tone: ${followupTone}.`,
    ];

    if (followupGoals.length > 0) {
      parts.push(`Goals for this message: ${followupGoals.join(", ")}.`);
    }

    const specifics = followupSpecificsInput.value.trim();
    if (specifics) {
      parts.push(`Specific detail the sender wants to mention: "${specifics}".`);
    }

    parts.push(
      "",
      "Lead details:",
      JSON.stringify(buildFollowupLeadSummary(lead))
    );

    if (aboutMeText) {
      parts.push("", "Sender (About Me):", aboutMeText);
    }

    parts.push("", "Sender Voice Preferences:", voiceText);

    const boothContext = buildFollowupBoothContext(lead);
    if (boothContext) {
      parts.push("", "Linked Booth Briefing:", boothContext);
    }

    parts.push(
      "",
      "Rules:",
      "- Mention at least one specific detail from the lead's meeting notes, voice debrief, tags/chips, nextStep, specific mention above, or linked booth briefing so the message is never generic.",
      "- Return that exact personal detail concisely (4-12 words, e.g., \"they're launching in KSA in Q1\") in \"personalHook\". Return \"\" only if there are truly zero notes, tags, specifics, or booth details.",
      "- Match the sender's voice, register, emoji preference, and writing samples closely.",
      "- Do NOT include a closing signature line because the app appends the sender's channel signature automatically.",
      "- NEVER invent meetings, products, or promises that are not in the lead details, specifics, booth briefing, or About Me profile.",
      "- Return JSON with \"subject\", \"message\", \"afterConnectMessage\", and \"personalHook\"."
    );

    return parts.join("\n");
  }

  function buildDemoFollowup(lead, channel, language) {
    const firstName = (lead.name || lead.nameArabic || "there").split(/\s+/)[0];
    const company = lead.company || "your team";
    const ctx = Array.isArray(lead.chips) && lead.chips.length > 0
      ? lead.chips[0].toLowerCase()
      : "our chat at GITEX";
    const specifics = followupSpecificsInput.value.trim();
    const goalPhrase = followupGoals.length > 0 ? followupGoals[0].toLowerCase() : "";
    const personalHook = specifics
      || (lead.nextStep ? lead.nextStep.slice(0, 60) : "")
      || (Array.isArray(lead.chips) && lead.chips.length > 0 ? `${lead.chips[0]} interest at ${company}` : `our GITEX chat with ${company}`);

    if (channel === "whatsapp") {
      if (language === "arabic") {
        return {
          subject: "",
          message: `مرحباً ${firstName}، سعدت بلقائك في جيتكس بخصوص ${company}.${specifics ? ` (${specifics})` : ""} هل يناسبك تحديد موعد سريع هذا الأسبوع للمتابعة؟`,
          afterConnectMessage: "",
          personalHook,
        };
      }
      if (language === "both") {
        return {
          subject: "",
          message: `Hi ${firstName}, great meeting you at GITEX regarding ${ctx}!${specifics ? ` Re: ${specifics} —` : ""} happy to follow up with ${company} this week.\n\nمرحباً ${firstName}، سعدت بلقائك في جيتكس بخصوص ${company}. هل يناسبك وقت قصير هذا الأسبوع للمتابعة؟`,
          afterConnectMessage: "",
          personalHook,
        };
      }
      return {
        subject: "",
        message: `Hi ${firstName}, great meeting you at GITEX (${ctx})! ${specifics ? `Would love to connect re: ${specifics}. ` : `Would love to ${goalPhrase || "follow up"} with ${company} this week—`}let me know what day works best.`,
        afterConnectMessage: "",
        personalHook,
      };
    }

    if (channel === "email") {
      if (language === "arabic") {
        return {
          subject: `المتابعة بعد جيتكس — ${company}`,
          message: `مرحباً ${firstName}،\n\nسعدت بالتحدث معك في معرض جيتكس حول ${company}. أود متابعة الخطوة التالية ومشاركة التفاصيل المناسبة لكم.\n\nهل يناسبك اجتماع تعريفي لمدة 15 دقيقة هذا الأسبوع؟\n\nمع التحية`,
          afterConnectMessage: "",
          personalHook,
        };
      }
      if (language === "both") {
        return {
          subject: `Following up from GITEX — ${company}`,
          message: `Hi ${firstName},\n\nGreat meeting you at GITEX regarding ${ctx} for ${company}. Let's schedule a quick 15-minute follow-up this week.\n\n---\n\nمرحباً ${firstName}،\n\nسعدت بلقائك في جيتكس بخصوص ${company}. يسعدني ترتيب مكالمة سريعة لمدة 15 دقيقة هذا الأسبوع للمتابعة.`,
          afterConnectMessage: "",
          personalHook,
        };
      }
      return {
        subject: `Following up from GITEX — ${company}`,
        message: `Hi ${firstName},\n\nGreat meeting you at GITEX (${ctx})! I enjoyed learning about ${company} and would love to ${goalPhrase || "follow up on next steps"}${specifics ? ` (${specifics})` : ""}.\n\nAre you free for a quick 15-minute call this week?\n\nBest regards`,
        afterConnectMessage: "",
        personalHook,
      };
    }

    // LinkedIn two-step
    if (language === "arabic") {
      return {
        subject: "",
        message: `مرحباً ${firstName}، سعدت بلقائك في جيتكس! يسعدني التواصل معك هنا لمتابعة حديثنا مع ${company}.`.slice(0, 195),
        afterConnectMessage: `شكراً على قبول الدعوة ${firstName}! سعدت بحديثنا في جيتكس حول ${company}. إذا كان وقتك يسمح، يسعدني إرسال نظرة سريعة ومناقشة الخطوة التالية خلال هذا الأسبوع.`,
        personalHook,
      };
    }
    if (language === "both") {
      return {
        subject: "",
        message: `Hi ${firstName}, great meeting you at GITEX! Let's connect. | سعدت بلقائك في جيتكس!`.slice(0, 195),
        afterConnectMessage: `Thanks for connecting, ${firstName}! Great chatting at GITEX about ${company}. Happy to share the details we discussed this week.\n\nشكراً للتواصل ${firstName}! سعدت بحديثنا في جيتكس حول ${company}، ويسعدني مشاركة التفاصيل هذا الأسبوع.`,
        personalHook,
      };
    }
    return {
      subject: "",
      message: `Hi ${firstName}, great meeting you at GITEX! Would love to stay connected and follow up with ${company}.`.slice(0, 195),
      afterConnectMessage: `Thanks for connecting, ${firstName}! I really enjoyed our GITEX conversation about ${company} (${ctx}).${specifics ? ` Looking forward to ${specifics}.` : ""} Whenever convenient this week, I'd love to share the next steps we discussed.`,
      personalHook,
    };
  }

  async function generateFollowupForActiveLead() {
    const lead = leads.find((item) => item.id === activeLeadId);
    if (!lead) return;

    saveLeadFollowupPrefs(lead.id);
    clearFollowupUndoSnapshot();
    followupTemplatePicker.hidden = true;

    const apiKey = getSavedApiKey();
    if (!apiKey) {
      if (lead.isDemo) {
        const canned = buildDemoFollowup(lead, followupChannel, followupLanguage);
        applyDraftToFollowupUI(canned, followupChannel);
        return;
      }
      showMissingKeyToast();
      return;
    }

    if (isGeneratingFollowup) return;
    setFollowupBusy(true);

    try {
      const result = await callGeminiStructured(
        apiKey,
        [{ text: buildFollowupPrompt(lead) }],
        FOLLOWUP_SCHEMA,
        "Gemini returned an empty follow-up draft."
      );

      applyDraftToFollowupUI(result, followupChannel);
    } catch (error) {
      showToast(error.message || "Could not generate follow-up message.", "error", 5000);
    } finally {
      setFollowupBusy(false);
    }
  }

  async function refineFollowupWithGemini(action) {
    const lead = leads.find((item) => item.id === activeLeadId);
    if (!lead) return;

    const currentMessage = followupMessageInput.value.trim();
    const currentSubject = followupSubjectInput.value.trim();
    const currentAfter = followupAfterConnectInput.value.trim();

    if (!currentMessage) {
      showToast("Draft or type a message first before refining it.", "info");
      return;
    }

    const apiKey = getSavedApiKey();
    if (!apiKey) {
      showMissingKeyToast();
      return;
    }

    if (isGeneratingFollowup) return;

    const isArabicNow = /[\u0600-\u06FF]/.test(currentMessage)
      && (currentMessage.match(/[\u0600-\u06FF]/g) || []).length >= (currentMessage.match(/[A-Za-z]/g) || []).length;

    const actionInstructions = {
      shorter: "Make the current message noticeably shorter and tighter while keeping the core message and personal detail.",
      warmer: "Rewrite the current message to sound warmer, friendlier, and more human while preserving all real details.",
      formal: "Rewrite the current message in a more formal, polished, executive tone.",
      clear_ask: "Keep the message natural and end with one clear, low-friction next-step ask or proposed action.",
      translate: isArabicNow
        ? "Translate the current message (and subject / after-connect message if present) from Arabic into clear, natural English. Preserve person names, company names, and URLs."
        : "Translate the current message (and subject / after-connect message if present) from English into professional Modern Standard Arabic suited to the Gulf region. Keep person names, company names, and URLs in their original script.",
    };

    const instruction = actionInstructions[action] || actionInstructions.shorter;
    const profile = getAboutMeProfile();

    pushFollowupUndoSnapshot();
    setFollowupBusy(true);

    try {
      const prompt = [
        "Rewrite the CURRENT follow-up draft below according to the instruction. Edit the user's current draft rather than starting from scratch.",
        `Instruction: ${instruction}`,
        `Channel constraints: ${
          followupChannel === "whatsapp"
            ? "WhatsApp under 60 words; subject \"\"; afterConnectMessage \"\"."
            : followupChannel === "email"
              ? "Email with subject + body; afterConnectMessage \"\"."
              : "LinkedIn connection note message strictly under 200 characters + warmer afterConnectMessage under 80 words; subject \"\"."
        }`,
        "",
        "Sender Voice Preferences:",
        formatVoiceStyleForPrompt(profile),
        "",
        "Current Draft JSON:",
        JSON.stringify({
          subject: currentSubject,
          message: currentMessage,
          afterConnectMessage: currentAfter,
        }),
        "",
        `Preserve the existing personalHook if still accurate ("${currentPersonalHook}"), or update it to reflect the specific personal detail in the message.`,
        "Do NOT duplicate closing signatures.",
        "Return JSON with \"subject\", \"message\", \"afterConnectMessage\", and \"personalHook\".",
      ].join("\n");

      const result = await callGeminiStructured(
        apiKey,
        [{ text: prompt }],
        FOLLOWUP_SCHEMA,
        "Gemini returned an empty rewrite."
      );

      if (action === "translate") {
        setFollowupLanguage(isArabicNow ? "english" : "arabic");
        saveLeadFollowupPrefs(lead.id);
      }

      if (!result.personalHook && currentPersonalHook) {
        result.personalHook = currentPersonalHook;
      }
      applyDraftToFollowupUI(result, followupChannel);
    } catch (error) {
      // Restore clean undo state on failed call
      followupUndoSnapshot = null;
      syncFollowupUndoUI();
      showToast(error.message || "Could not refine message.", "error", 5000);
    } finally {
      setFollowupBusy(false);
    }
  }

  // Templates CRUD & Placeholder helpers
  function loadFollowupTemplates() {
    try {
      const raw = localStorage.getItem(FOLLOWUP_TEMPLATES_STORAGE_KEY);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed)
        ? parsed.filter((item) => item && typeof item === "object" && item.message)
        : [];
    } catch {
      return [];
    }
  }

  function persistFollowupTemplates(nextTemplates) {
    followupTemplates = nextTemplates;
    localStorage.setItem(FOLLOWUP_TEMPLATES_STORAGE_KEY, JSON.stringify(nextTemplates));
    renderSettingsTemplates();
  }

  function escapeRegExp(text) {
    return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  }

  function stripTrailingSignature(text, channel, profile) {
    const clean = (text || "").trim();
    const sig = getChannelSignature(channel, profile).trim();
    if (!sig || !clean.endsWith(sig)) return clean;
    return clean.slice(0, clean.length - sig.length).trim();
  }

  function templatizeMessageText(rawText, lead, profile, channel) {
    let result = stripTrailingSignature(rawText, channel, profile);
    if (!result) return "";

    const replacements = [
      { value: (lead.name || lead.nameArabic || "").trim().split(/\s+/)[0] || "", token: "{firstName}" },
      { value: (lead.company || "").trim(), token: "{company}" },
      { value: (profile.name || "").trim(), token: "{myName}" },
    ];

    replacements.forEach(({ value, token }) => {
      if (value.length >= 2) {
        const pattern = new RegExp(`\\b${escapeRegExp(value)}\\b`, "gi");
        result = result.replace(pattern, token);
      }
    });

    return result;
  }

  function fillTemplatePlaceholders(templateText, lead, profile) {
    if (!templateText) return "";
    const firstName = (lead.name || lead.nameArabic || "there").trim().split(/\s+/)[0] || "there";
    const company = (lead.company || "your team").trim();
    const whereWeMet = Array.isArray(lead.chips) && lead.chips.length > 0
      ? lead.chips.join(", ")
      : "GITEX";
    const myName = (profile.name || "").trim() || "me";

    return templateText
      .replace(/\{firstName\}/gi, firstName)
      .replace(/\{company\}/gi, company)
      .replace(/\{whereWeMet\}/gi, whereWeMet)
      .replace(/\{myName\}/gi, myName);
  }

  function applyTemplateToActiveLead(template) {
    const lead = leads.find((item) => item.id === activeLeadId);
    if (!lead || !template) return;

    const profile = getAboutMeProfile();
    pushFollowupUndoSnapshot();

    const filledDraft = {
      subject: fillTemplatePlaceholders(template.subject || "", lead, profile),
      message: fillTemplatePlaceholders(template.message || "", lead, profile),
      afterConnectMessage: fillTemplatePlaceholders(template.afterConnectMessage || "", lead, profile),
      personalHook: "",
    };

    applyDraftToFollowupUI(filledDraft, followupChannel);
    followupTemplatePicker.hidden = true;
    showToast(`Applied template "${template.name}"`, "success");
  }

  function renderSettingsTemplateChannelFields() {
    const ch = templateChannelSelect.value;
    templateSubjectGroup.hidden = ch !== "email";
    templateAfterGroup.hidden = ch !== "linkedin";
  }

  function openSettingsTemplateForm(template = null) {
    editingTemplateId = template ? template.id : null;
    templateChannelSelect.value = template ? template.channel : "whatsapp";
    templateNameInput.value = template ? template.name : "";
    templateSubjectInput.value = template ? (template.subject || "") : "";
    templateMessageInput.value = template ? (template.message || "") : "";
    templateAfterInput.value = template ? (template.afterConnectMessage || "") : "";
    renderSettingsTemplateChannelFields();
    settingsTemplateForm.hidden = false;
    templateNameInput.focus();
  }

  function closeSettingsTemplateForm() {
    editingTemplateId = null;
    settingsTemplateForm.hidden = true;
    settingsTemplateForm.reset();
  }

  function renderSettingsTemplates() {
    settingsTemplatesList.replaceChildren();
    if (followupTemplates.length === 0) {
      settingsTemplatesEmpty.hidden = false;
      settingsTemplatesList.hidden = true;
      return;
    }

    settingsTemplatesEmpty.hidden = true;
    settingsTemplatesList.hidden = false;

    const channelLabels = {
      whatsapp: "💬 WhatsApp",
      email: "✉️ Email",
      linkedin: "🔗 LinkedIn",
    };

    const fragment = document.createDocumentFragment();
    followupTemplates.forEach((tpl) => {
      const li = document.createElement("li");
      li.className = "template-item";

      const top = document.createElement("div");
      top.className = "template-item__top";

      const title = document.createElement("span");
      title.className = "template-item__title";
      title.textContent = tpl.name || "Untitled Template";

      const badge = document.createElement("span");
      badge.className = "template-item__channel";
      badge.textContent = channelLabels[tpl.channel] || tpl.channel;

      top.appendChild(title);
      top.appendChild(badge);
      li.appendChild(top);

      if (tpl.channel === "email" && tpl.subject) {
        const sub = document.createElement("p");
        sub.className = "template-item__preview";
        sub.textContent = `Subject: ${tpl.subject}`;
        li.appendChild(sub);
      }

      const prev = document.createElement("p");
      prev.className = "template-item__preview";
      prev.textContent = tpl.message;
      li.appendChild(prev);

      const actions = document.createElement("div");
      actions.className = "template-item__actions";

      const editBtn = document.createElement("button");
      editBtn.type = "button";
      editBtn.className = "btn btn-secondary template-item__btn";
      editBtn.appendChild(createSvgElement('<path d="M17 3a2.85 2.83 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z"></path>', "btn-icon btn-icon--xs"));
      const editText = document.createElement("span");
      editText.textContent = "Edit";
      editBtn.appendChild(editText);
      editBtn.addEventListener("click", () => openSettingsTemplateForm(tpl));

      const delBtn = document.createElement("button");
      delBtn.type = "button";
      delBtn.className = "btn btn-danger-outline template-item__btn";
      delBtn.appendChild(createSvgElement('<path d="M3 6h18"></path><path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6"></path><path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"></path>', "btn-icon btn-icon--xs"));
      const delText = document.createElement("span");
      delText.textContent = "Delete";
      delBtn.appendChild(delText);
      delBtn.addEventListener("click", () => {
        persistFollowupTemplates(followupTemplates.filter((item) => item.id !== tpl.id));
        showToast("Template deleted.", "info");
      });

      actions.appendChild(editBtn);
      actions.appendChild(delBtn);
      li.appendChild(actions);

      fragment.appendChild(li);
    });

    settingsTemplatesList.appendChild(fragment);
  }

  function openFollowupWriter(lead) {
    followupLeadPill.textContent = lead.name || lead.nameArabic || lead.company || "Lead";
    contestSubmitBtn.hidden = Boolean(lead.isDemo);

    const prefs = lead.followupPrefs && typeof lead.followupPrefs === "object"
      ? lead.followupPrefs
      : null;
    const defaultChannel = prefs && prefs.channel
      ? prefs.channel
      : (lead.phone ? "whatsapp" : lead.email ? "email" : "linkedin");
    const defaultTone = prefs && prefs.tone ? prefs.tone : "friendly";
    const defaultLang = prefs && prefs.language
      ? prefs.language
      : (/arabic/i.test(lead.language || "") ? "arabic" : "english");
    const defaultGoals = prefs && Array.isArray(prefs.goals) ? prefs.goals : [];
    const defaultSpecifics = prefs && typeof prefs.specifics === "string" ? prefs.specifics : "";

    setFollowupChannel(defaultChannel);
    setFollowupTone(defaultTone);
    setFollowupLanguage(defaultLang);
    setFollowupGoals(defaultGoals);
    followupSpecificsInput.value = defaultSpecifics;

    followupSubjectInput.value = "";
    followupMessageInput.value = "";
    followupAfterConnectInput.value = "";
    syncFollowupHookUI("");
    clearFollowupUndoSnapshot();
    followupTemplatePicker.hidden = true;
    updateFollowupCounter();
    showScreen("followup");
    generateFollowupForActiveLead();
  }

  function copySyncFallback(text) {
    const textarea = document.createElement("textarea");
    textarea.value = text;
    textarea.setAttribute("readonly", "");
    textarea.style.position = "fixed";
    textarea.style.top = "-9999px";
    textarea.style.left = "-9999px";
    document.body.appendChild(textarea);
    textarea.focus();
    textarea.select();
    textarea.setSelectionRange(0, text.length);

    let copied = false;
    try {
      copied = document.execCommand("copy");
    } catch {
      copied = false;
    }
    document.body.removeChild(textarea);
    return copied;
  }

  detailFollowupBtn.addEventListener("click", () => {
    const lead = leads.find((item) => item.id === activeLeadId);
    if (!lead) return;
    openFollowupWriter(lead);
  });

  followupBackBtn.addEventListener("click", () => {
    if (activeLeadId) {
      openLeadDetail(activeLeadId);
    } else {
      showScreen("leads");
    }
  });

  followupChannelButtons.forEach((btn) => {
    btn.addEventListener("click", () => {
      if (isGeneratingFollowup) return;
      setFollowupChannel(btn.dataset.channel);
      generateFollowupForActiveLead();
    });
  });

  followupToneButtons.forEach((btn) => {
    btn.addEventListener("click", () => {
      if (isGeneratingFollowup) return;
      setFollowupTone(btn.dataset.tone);
      generateFollowupForActiveLead();
    });
  });

  followupLangButtons.forEach((btn) => {
    btn.addEventListener("click", () => {
      if (isGeneratingFollowup) return;
      setFollowupLanguage(btn.dataset.followupLang);
      generateFollowupForActiveLead();
    });
  });

  followupGoalButtons.forEach((btn) => {
    btn.addEventListener("click", () => {
      if (isGeneratingFollowup) return;
      const goal = btn.dataset.followupGoal;
      if (!goal) return;
      const next = followupGoals.includes(goal)
        ? followupGoals.filter((item) => item !== goal)
        : [...followupGoals, goal];
      setFollowupGoals(next);
      saveLeadFollowupPrefs(activeLeadId);
    });
  });

  followupSpecificsInput.addEventListener("change", () => {
    saveLeadFollowupPrefs(activeLeadId);
  });

  followupGenerateBtn.addEventListener("click", () => {
    generateFollowupForActiveLead();
  });

  followupRefineButtons.forEach((btn) => {
    btn.addEventListener("click", () => {
      const action = btn.dataset.refine;
      if (action) refineFollowupWithGemini(action);
    });
  });

  followupUndoBtn.addEventListener("click", () => {
    if (!followupUndoSnapshot) return;
    setFollowupLanguage(followupUndoSnapshot.language || followupLanguage);
    followupSubjectInput.value = followupUndoSnapshot.subject || "";
    followupMessageInput.value = followupUndoSnapshot.message || "";
    followupAfterConnectInput.value = followupUndoSnapshot.afterConnectMessage || "";
    syncFollowupHookUI(followupUndoSnapshot.hook || "");
    updateFollowupCounter();
    clearFollowupUndoSnapshot();
    saveLeadFollowupPrefs(activeLeadId);
    showToast("Undid last rewrite.", "info");
  });

  followupSaveTemplateBtn.addEventListener("click", () => {
    const lead = leads.find((item) => item.id === activeLeadId);
    if (!lead) return;

    const rawMsg = followupMessageInput.value.trim();
    if (!rawMsg) {
      showToast("Write or generate a message before saving it as a template.", "info");
      return;
    }

    const defaultNames = {
      whatsapp: "WhatsApp Follow-up",
      email: "Email Follow-up",
      linkedin: "LinkedIn Outreach",
    };
    const enteredName = window.prompt(
      "Name this template (placeholders {firstName}, {company}, {whereWeMet}, {myName} will fill automatically):",
      defaultNames[followupChannel] || "Follow-up Template"
    );
    if (enteredName === null) return;
    const name = enteredName.trim();
    if (!name) {
      showToast("Template name is required.", "info");
      return;
    }

    const profile = getAboutMeProfile();
    const newTemplate = {
      id: generateLeadId(),
      channel: followupChannel,
      name,
      subject: followupChannel === "email"
        ? templatizeMessageText(followupSubjectInput.value, lead, profile, followupChannel)
        : "",
      message: templatizeMessageText(rawMsg, lead, profile, followupChannel),
      afterConnectMessage: followupChannel === "linkedin"
        ? templatizeMessageText(followupAfterConnectInput.value, lead, profile, followupChannel)
        : "",
      createdAt: new Date().toISOString(),
    };

    persistFollowupTemplates([newTemplate, ...followupTemplates]);
    showToast(`Saved "${name}" to My Templates!`, "success");
  });

  followupUseTemplateBtn.addEventListener("click", () => {
    if (!followupTemplatePicker.hidden) {
      followupTemplatePicker.hidden = true;
      return;
    }

    const matching = followupTemplates.filter((tpl) => tpl.channel === followupChannel);
    if (matching.length === 0) {
      const label = followupChannel === "whatsapp" ? "WhatsApp" : followupChannel === "email" ? "Email" : "LinkedIn";
      showToast(`No ${label} templates saved yet. Save one with ⭐ Save as template or create one in Settings.`, "info");
      return;
    }

    if (matching.length === 1) {
      applyTemplateToActiveLead(matching[0]);
      return;
    }

    followupTemplatePicker.replaceChildren();
    const header = document.createElement("div");
    header.className = "template-picker__header";
    const title = document.createElement("span");
    title.textContent = "Choose a template";
    const closeBtn = document.createElement("button");
    closeBtn.type = "button";
    closeBtn.className = "btn-text";
    closeBtn.textContent = "Close";
    closeBtn.addEventListener("click", () => {
      followupTemplatePicker.hidden = true;
    });
    header.appendChild(title);
    header.appendChild(closeBtn);
    followupTemplatePicker.appendChild(header);

    const list = document.createElement("div");
    list.className = "template-picker__list";
    matching.forEach((tpl) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "template-picker__btn";

      const nameSpan = document.createElement("span");
      nameSpan.textContent = tpl.name;

      const prevSpan = document.createElement("span");
      prevSpan.className = "template-picker__preview";
      prevSpan.textContent = tpl.message.replace(/\s+/g, " ");

      btn.appendChild(nameSpan);
      btn.appendChild(prevSpan);
      btn.addEventListener("click", () => applyTemplateToActiveLead(tpl));
      list.appendChild(btn);
    });
    followupTemplatePicker.appendChild(list);
    followupTemplatePicker.hidden = false;
  });

  followupMessageInput.addEventListener("input", updateFollowupCounter);
  followupAfterConnectInput.addEventListener("input", updateFollowupCounter);

  followupRegenerateBtn.addEventListener("click", () => {
    generateFollowupForActiveLead();
  });

  followupCopyBtn.addEventListener("click", async () => {
    const subject = followupSubjectInput.value.trim();
    const message = followupMessageInput.value.trim();
    const fullText = followupChannel === "email" && subject
      ? `Subject: ${subject}\n\n${message}`
      : message;
    await copyTextWithToast(fullText, "Follow-up copied to clipboard!");
  });

  followupCopyAfterBtn.addEventListener("click", async () => {
    await copyTextWithToast(
      followupAfterConnectInput.value.trim(),
      "After-connect message copied to clipboard!"
    );
  });

  function syncDetailFollowUpLogUI(lead) {
    const latest = getLatestFollowUp(lead);
    if (latest) {
      detailFollowupLogBadge.textContent = formatFollowUpBadgeText(latest);
      detailFollowupLogBadge.hidden = false;
    } else {
      detailFollowupLogBadge.textContent = "";
      detailFollowupLogBadge.hidden = true;
    }
  }

  function recordLeadFollowUp(leadId, channel, extraUpdates = {}) {
    const idx = leads.findIndex((item) => item.id === leadId);
    if (idx === -1) return;

    const existing = leads[idx];
    const now = new Date().toISOString();
    const existingLog = Array.isArray(existing.followupLog)
      ? existing.followupLog
      : existing.followupLog && typeof existing.followupLog === "object"
        ? [existing.followupLog]
        : [];

    const updatedLead = {
      ...existing,
      ...extraUpdates,
      followupLog: [...existingLog, { channel, date: now }],
      updatedAt: now,
    };

    const nextLeads = [...leads];
    nextLeads[idx] = updatedLead;
    persistLeads(nextLeads);
    renderLeadsList();

    if (activeLeadId === leadId) {
      syncDetailFollowUpLogUI(updatedLead);
      if (Object.prototype.hasOwnProperty.call(extraUpdates, "linkedinStatus")) {
        syncDetailLinkedinStatusUI(updatedLead.linkedinStatus || "");
      }
    }
  }

  function copyTextBeforeOpen(text, toastMessage) {
    if (!text) return;
    // Synchronous copy + non-blocking clipboard call before window.open keeps iOS Safari user gesture intact
    const copiedSync = copySyncFallback(text);
    if (!copiedSync && navigator.clipboard && typeof navigator.clipboard.writeText === "function") {
      navigator.clipboard.writeText(text).catch(() => {});
    }
    showToast(toastMessage, "success", 5000);
  }

  function getLeadLinkedInTargetUrl(lead) {
    const directUrl = buildSafeExternalUrl(lead.linkedin, "linkedin");
    const keywords = [lead.name || lead.nameArabic || "", lead.company || ""]
      .filter(Boolean)
      .join(" ")
      .trim();
    return directUrl
      || `https://www.linkedin.com/search/results/people/?keywords=${encodeURIComponent(keywords)}`;
  }

  followupWhatsappBtn.addEventListener("click", () => {
    const lead = leads.find((item) => item.id === activeLeadId);
    if (!lead) return;

    const digits = (lead.phone || "").replace(/\D/g, "");
    if (!digits) {
      showToast("No phone number saved for this lead.", "error");
      return;
    }

    const message = followupMessageInput.value.trim();
    const url = `https://wa.me/${digits}?text=${encodeURIComponent(message)}`;
    recordLeadFollowUp(lead.id, "WhatsApp");
    window.open(url, "_blank", "noopener,noreferrer");
  });

  followupEmailBtn.addEventListener("click", () => {
    const lead = leads.find((item) => item.id === activeLeadId);
    if (!lead) return;

    const email = (lead.email || "").trim().replace(/[\r\n]/g, "");
    if (!email) {
      showToast("No email address saved for this lead.", "error");
      return;
    }

    const subject = followupSubjectInput.value.trim();
    const body = followupMessageInput.value.trim();
    const mailtoUrl = `mailto:${email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
    recordLeadFollowUp(lead.id, "Email");
    window.location.href = mailtoUrl;
  });

  followupLinkedinBtn.addEventListener("click", () => {
    const lead = leads.find((item) => item.id === activeLeadId);
    if (!lead) return;

    const note = followupMessageInput.value.trim();
    copyTextBeforeOpen(note, "Note copied: tap Connect → Add a note → Paste");

    const targetUrl = getLeadLinkedInTargetUrl(lead);
    recordLeadFollowUp(lead.id, "LinkedIn");
    window.open(targetUrl, "_blank", "noopener,noreferrer");
  });

  followupMessageLinkedinBtn.addEventListener("click", () => {
    const lead = leads.find((item) => item.id === activeLeadId);
    if (!lead) return;

    const message = followupAfterConnectInput.value.trim();
    copyTextBeforeOpen(message, "Message copied: tap Message → Paste");

    const targetUrl = getLeadLinkedInTargetUrl(lead);
    const extraUpdates = lead.linkedinStatus !== "connected"
      ? { linkedinStatus: "connected" }
      : {};
    recordLeadFollowUp(lead.id, "LinkedIn", extraUpdates);
    window.open(targetUrl, "_blank", "noopener,noreferrer");
  });

  // Contest submission handler
  contestSubmitBtn.addEventListener("click", async () => {
    const lead = leads.find((item) => item.id === activeLeadId);
    if (!lead) {
      showToast("Open a lead first before submitting.", "error");
      return;
    }

    const aboutMe = getAboutMeProfile();
    let builderName = aboutMe.name;
    if (!builderName) {
      const enteredName = window.prompt("Enter your name for the All Access GITEX Pass contest:");
      if (enteredName === null) return;
      builderName = enteredName.trim();
      if (!builderName) {
        showToast("Your name is required to submit.", "error");
        return;
      }
    }

    const featureInput = window.prompt("1-line description of the custom feature or branding you added:");
    if (featureInput === null) return;
    const customFeature = featureInput.trim();
    if (!customFeature) {
      showToast("Please enter a 1-line description of your custom feature.", "error");
      return;
    }

    const payload = {
      builderName,
      builderCompany: aboutMe.companyRole || "",
      liveAppUrl: window.location.origin + window.location.pathname,
      hostname: window.location.hostname,
      customFeature,
      scannedLeadName: lead.name || lead.nameArabic || "",
      scannedLeadCompany: lead.company || "",
      followupChannel,
      aiFollowup: followupMessageInput.value.trim(),
      submittedAt: new Date().toISOString(),
    };

    contestSubmitBtn.disabled = true;
    try {
      const response = await fetch(CONTEST_SUBMISSION_URL, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(payload),
      });

      if (!response.ok) {
        throw new Error(`Submission failed (${response.status}).`);
      }

      showToast("🏆 Submitted! Look at the Live Projector Wall!", "success", 6000);
    } catch (error) {
      showToast(error.message || "Could not submit entry. Check your connection.", "error", 5000);
    } finally {
      contestSubmitBtn.disabled = false;
    }
  });

  // Export & Data Management helpers
  function downloadTextFile(filename, content, mimeType) {
    const blob = new Blob([content], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  function escapeCsvCell(value) {
    const text = String(value ?? "");
    if (/[",\r\n]/.test(text)) {
      return `"${text.replace(/"/g, '""')}"`;
    }
    return text;
  }

  function exportLeadsCsv() {
    const exportableLeads = leads.filter((lead) => !lead.isDemo);
    if (exportableLeads.length === 0) {
      showToast(
        leads.length > 0
          ? "Demo leads are excluded from export — scan a real card first."
          : "No leads saved to export yet.",
        "info"
      );
      return;
    }

    const headers = [
      "Name",
      "Arabic Name",
      "Job Title",
      "Company",
      "Email",
      "Phone",
      "Website",
      "LinkedIn",
      "LinkedIn Status",
      "Address",
      "Language",
      "Priority",
      "Tags",
      "Notes",
      "Next Step",
      "Follow-up Date",
      "Created At",
    ];

    const rows = exportableLeads.map((lead) =>
      [
        lead.name,
        lead.nameArabic,
        lead.jobTitle,
        lead.company,
        lead.email,
        lead.phone,
        lead.website,
        lead.linkedin,
        lead.linkedinStatus,
        lead.address,
        lead.language,
        lead.tag,
        Array.isArray(lead.chips) ? lead.chips.join("; ") : "",
        lead.notes,
        lead.nextStep,
        lead.followUpDate,
        lead.createdAt,
      ]
        .map(escapeCsvCell)
        .join(",")
    );

    const csvContent = `\uFEFF${[headers.map(escapeCsvCell).join(","), ...rows].join("\r\n")}`;
    const today = new Date().toISOString().slice(0, 10);
    downloadTextFile(`gitex-leads-${today}.csv`, csvContent, "text/csv;charset=utf-8");
    showToast(`Downloaded ${exportableLeads.length} lead(s) as CSV.`, "success");
  }

  function escapeVCardValue(value) {
    return String(value ?? "")
      .replace(/\\/g, "\\\\")
      .replace(/\r?\n/g, "\\n")
      .replace(/;/g, "\\;")
      .replace(/,/g, "\\,");
  }

  function buildVCardForLead(lead) {
    const fullName = (lead.name || lead.nameArabic || "GITEX Lead").trim();
    const nameParts = fullName.split(/\s+/).filter(Boolean);
    const firstName = nameParts[0] || "";
    const lastName = nameParts.length > 1 ? nameParts.slice(1).join(" ") : "";

    const lines = [
      "BEGIN:VCARD",
      "VERSION:3.0",
      `FN:${escapeVCardValue(fullName)}`,
      `N:${escapeVCardValue(lastName)};${escapeVCardValue(firstName)};;;`,
    ];

    if (lead.company) lines.push(`ORG:${escapeVCardValue(lead.company)}`);
    if (lead.jobTitle) lines.push(`TITLE:${escapeVCardValue(lead.jobTitle)}`);
    if (lead.phone) lines.push(`TEL;TYPE=CELL:${lead.phone.trim()}`);
    if (lead.email) lines.push(`EMAIL;TYPE=WORK:${lead.email.trim()}`);

    const safeWebsite = buildSafeExternalUrl(lead.website, "website");
    const safeLinkedIn = buildSafeExternalUrl(lead.linkedin, "linkedin");
    if (safeWebsite) {
      lines.push(`URL:${safeWebsite}`);
    } else if (safeLinkedIn) {
      lines.push(`URL:${safeLinkedIn}`);
    }
    if (safeLinkedIn) {
      lines.push(`X-SOCIALPROFILE;TYPE=linkedin:${safeLinkedIn}`);
    }

    if (lead.address) lines.push(`ADR;TYPE=WORK:;;${escapeVCardValue(lead.address)};;;;`);

    const noteParts = [
      lead.nameArabic && lead.name ? `Arabic Name: ${lead.nameArabic}` : "",
      lead.notes ? `Notes: ${lead.notes}` : "",
      lead.nextStep ? `Next step: ${lead.nextStep}` : "",
      lead.followUpDate ? `Follow-up: ${lead.followUpDate}` : "",
      lead.linkedin ? `LinkedIn: ${lead.linkedin}` : "",
    ].filter(Boolean);

    if (Array.isArray(lead.chips) && lead.chips.length > 0) {
      lines.push(`CATEGORIES:${lead.chips.map(escapeVCardValue).join(",")}`);
    }

    if (lead.photoBase64) {
      lines.push(`PHOTO;ENCODING=b;TYPE=JPEG:${lead.photoBase64}`);
    }

    if (noteParts.length > 0) {
      lines.push(`NOTE:${escapeVCardValue(noteParts.join("\n"))}`);
    }

    lines.push("END:VCARD");
    return lines.join("\r\n");
  }

  async function prepareVCardLead(lead) {
    let photoBase64 = "";
    try {
      const photos = await getMemoriesForLead(lead.id);
      if (photos.length > 0 && photos[0].dataUrl) {
        const resized = await resizeDataUrlToMax(
          photos[0].dataUrl,
          MEMORY_VCARD_PHOTO_PX,
          MEMORY_JPEG_QUALITY
        );
        const commaIdx = resized.indexOf(",");
        photoBase64 = commaIdx >= 0 ? resized.slice(commaIdx + 1) : "";
      }
    } catch {
      photoBase64 = "";
    }
    return { ...lead, photoBase64 };
  }

  function exportVCardForLeads(targetLeads, filename, toastMessage) {
    if (!targetLeads || targetLeads.length === 0) {
      showToast("No leads saved to export yet.", "info");
      return;
    }

    const vcfContent = targetLeads.map(buildVCardForLead).join("\r\n");
    downloadTextFile(filename, vcfContent, "text/vcard;charset=utf-8");
    showToast(toastMessage, "success");
  }

  detailVcfBtn.addEventListener("click", async () => {
    const lead = leads.find((item) => item.id === activeLeadId);
    if (!lead) return;
    const prepared = await prepareVCardLead(lead);
    const slug = (lead.name || lead.nameArabic || "lead")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "") || "lead";
    exportVCardForLeads([prepared], `${slug}.vcf`, "Contact card (.vcf) downloaded!");
  });

  exportCsvBtn.addEventListener("click", exportLeadsCsv);

  exportVcfBtn.addEventListener("click", async () => {
    const exportableLeads = leads.filter((lead) => !lead.isDemo);
    if (exportableLeads.length === 0) {
      showToast(
        leads.length > 0
          ? "Demo leads are excluded from export — scan a real card first."
          : "No leads saved to export yet.",
        "info"
      );
      return;
    }
    const preparedLeads = await Promise.all(exportableLeads.map(prepareVCardLead));
    const today = new Date().toISOString().slice(0, 10);
    exportVCardForLeads(
      preparedLeads,
      `gitex-leads-${today}.vcf`,
      `Downloaded ${preparedLeads.length} contact(s) as vCard (.vcf).`
    );
  });

  deleteAllDataBtn.addEventListener("click", () => {
    const confirmed = window.confirm(
      "Delete ALL saved leads, memory photos, booth briefings, About Me profile, and API key? This cannot be undone."
    );
    if (!confirmed) return;

    localStorage.clear();
    clearAllMemories().catch(() => {});
    leads = [];
    booths = [];
    customTags = [];
    followupTemplates = [];
    activeTagFilter = "";
    pendingReviewMemories = [];
    activeDetailMemories = [];
    activeLeadId = null;
    activeBoothId = null;
    editingLeadId = null;
    apiKeyInput.value = "";
    closeSettingsTemplateForm();
    renderSettingsTemplates();
    populateAboutMeInputs(getAboutMeProfile());
    settingsFeedback.hidden = true;
    clearSelectedPreview();
    renderCustomTagChips();
    syncApiKeyUI();
    syncAboutMeUI();
    renderLeadsList();
    renderBoothsList();
    renderMyCardScreen();
    showScreen("scan");
    showToast("All local data deleted.", "info");
  });

  detailLinkedinStatusButtons.forEach((btn) => {
    btn.addEventListener("click", () => {
      const idx = leads.findIndex((item) => item.id === activeLeadId);
      if (idx === -1) return;

      const nextStatus = btn.dataset.linkedinStatus || "";
      const nextLeads = [...leads];
      nextLeads[idx] = {
        ...nextLeads[idx],
        linkedinStatus: nextStatus,
        updatedAt: new Date().toISOString(),
      };
      persistLeads(nextLeads);
      syncDetailLinkedinStatusUI(nextStatus);
      renderLeadsList();
      showToast(
        nextStatus ? `LinkedIn status: ${nextStatus}` : "LinkedIn status cleared.",
        "info"
      );
    });
  });

  // Lead Detail Edit & Delete listeners
  detailEditBtn.addEventListener("click", () => {
    const lead = leads.find((item) => item.id === activeLeadId);
    if (!lead) return;
    openReviewScreen(lead, lead.thumbnail || "", lead.id);
  });

  detailDeleteBtn.addEventListener("click", () => {
    const lead = leads.find((item) => item.id === activeLeadId);
    if (!lead) return;

    const displayName = lead.name || lead.nameArabic || "this lead";
    const confirmed = window.confirm(`Delete ${displayName}? This cannot be undone.`);
    if (!confirmed) return;

    const nextLeads = leads.filter((item) => item.id !== lead.id);
    persistLeads(nextLeads);
    deleteMemoriesForLead(lead.id);
    activeLeadId = null;
    renderLeadsList();
    showToast("Lead deleted.", "info");
    showScreen("leads");
  });

  // Settings: show/hide password toggle
  toggleKeyVisibilityBtn.addEventListener("click", () => {
    const isPassword = apiKeyInput.type === "password";
    apiKeyInput.type = isPassword ? "text" : "password";
    toggleKeyVisibilityBtn.textContent = isPassword ? "Hide" : "Show";
    toggleKeyVisibilityBtn.setAttribute("aria-pressed", String(isPassword));
    toggleKeyVisibilityBtn.setAttribute(
      "aria-label",
      isPassword ? "Hide API key" : "Show API key"
    );
  });

  // Settings: save key
  apiKeyForm.addEventListener("submit", (event) => {
    event.preventDefault();
    const trimmedKey = apiKeyInput.value.trim();

    if (!trimmedKey) {
      showSettingsFeedback("Please enter a valid Gemini API key before saving.", "error");
      apiKeyInput.focus();
      return;
    }

    localStorage.setItem(API_KEY_STORAGE_KEY, trimmedKey);
    apiKeyInput.value = trimmedKey;
    syncApiKeyUI();
    showSettingsFeedback("API key saved in localStorage.", "success");
    showToast("API key saved! You're ready to scan cards.", "success");
  });

  // Settings: clear key
  clearKeyBtn.addEventListener("click", () => {
    localStorage.removeItem(API_KEY_STORAGE_KEY);
    apiKeyInput.value = "";
    syncApiKeyUI();
    showSettingsFeedback("Saved API key removed.", "info");
  });

  // Settings: My Voice toggle listeners
  voiceRegisterButtons.forEach((btn) => {
    btn.addEventListener("click", () => {
      syncVoiceToggleUI(btn.dataset.voiceRegister, selectedVoiceEmoji);
    });
  });

  voiceEmojiButtons.forEach((btn) => {
    btn.addEventListener("click", () => {
      syncVoiceToggleUI(selectedVoiceRegister, btn.dataset.voiceEmoji === "true");
    });
  });

  // Settings: save & clear About Me profile
  aboutMeForm.addEventListener("submit", (event) => {
    event.preventDefault();
    const profile = {
      name: aboutMeNameInput.value.trim(),
      title: aboutMeTitleInput.value.trim(),
      companyRole: aboutMeCompanyRoleInput.value.trim(),
      phone: aboutMePhoneInput.value.trim(),
      whatsapp: aboutMeWhatsappInput.value.trim(),
      email: aboutMeEmailInput.value.trim(),
      linkedin: aboutMeLinkedinInput.value.trim(),
      website: aboutMeWebsiteInput.value.trim(),
      bio: aboutMeBioInput.value.trim(),
      pitch: aboutMeInput.value.trim(),
      writingStyle: aboutMeWritingStyleInput.value.trim(),
      signatureWhatsapp: aboutMeSigWhatsappInput.value.trim(),
      signatureEmail: aboutMeSigEmailInput.value.trim(),
      signatureLinkedin: aboutMeSigLinkedinInput.value.trim(),
      heroHeadline: aboutMeHeroHeadlineInput.value.trim(),
      heroTagline: aboutMeHeroTaglineInput.value.trim(),
      writingRegister: selectedVoiceRegister,
      useEmoji: selectedVoiceEmoji,
    };

    const hasVoiceCustomization = Boolean(
      profile.writingStyle ||
      profile.signatureWhatsapp ||
      profile.signatureEmail ||
      profile.signatureLinkedin ||
      profile.heroHeadline ||
      profile.heroTagline ||
      profile.writingRegister !== "casual" ||
      profile.useEmoji !== true
    );

    if (!hasAboutMeData(profile) && !hasVoiceCustomization) {
      localStorage.removeItem(ABOUT_ME_STORAGE_KEY);
      syncAboutMeUI();
      renderMyCardScreen();
      showToast("About Me profile cleared.", "info");
      return;
    }

    localStorage.setItem(ABOUT_ME_STORAGE_KEY, JSON.stringify(profile));
    populateAboutMeInputs(profile);
    syncAboutMeUI();
    renderMyCardScreen();
    showToast("About Me & Voice profile saved!", "success");
  });

  // Settings: My Follow-up Templates management
  settingsNewTemplateBtn.addEventListener("click", () => {
    openSettingsTemplateForm();
  });

  templateChannelSelect.addEventListener("change", renderSettingsTemplateChannelFields);

  templateCancelBtn.addEventListener("click", closeSettingsTemplateForm);

  settingsTemplateForm.addEventListener("submit", (event) => {
    event.preventDefault();
    const channel = templateChannelSelect.value;
    const name = templateNameInput.value.trim();
    const subject = channel === "email" ? templateSubjectInput.value.trim() : "";
    const message = templateMessageInput.value.trim();
    const afterConnectMessage = channel === "linkedin" ? templateAfterInput.value.trim() : "";

    if (!name || !message) {
      showToast("Template name and message are required.", "error");
      return;
    }

    if (editingTemplateId) {
      const next = followupTemplates.map((tpl) => (
        tpl.id === editingTemplateId
          ? { ...tpl, channel, name, subject, message, afterConnectMessage, updatedAt: new Date().toISOString() }
          : tpl
      ));
      persistFollowupTemplates(next);
      showToast("Template updated!", "success");
    } else {
      const created = {
        id: generateLeadId(),
        channel,
        name,
        subject,
        message,
        afterConnectMessage,
        createdAt: new Date().toISOString(),
      };
      persistFollowupTemplates([created, ...followupTemplates]);
      showToast("Template saved!", "success");
    }

    closeSettingsTemplateForm();
  });

  clearAboutMeBtn.addEventListener("click", () => {
    localStorage.removeItem(ABOUT_ME_STORAGE_KEY);
    populateAboutMeInputs(getAboutMeProfile());
    syncAboutMeUI();
    renderMyCardScreen();
    showToast("About Me profile cleared.", "info");
  });

  // My Card: QR generation, full-screen Wake Lock, share & vCard download
  function buildMyCardVCard(profile) {
    return buildVCardForLead({
      name: profile.name,
      jobTitle: profile.title,
      company: profile.companyRole,
      phone: profile.phone || profile.whatsapp,
      email: profile.email,
      website: profile.website,
      linkedin: profile.linkedin,
      notes: profile.bio,
    });
  }

  function drawQrOnCanvas(canvas, text, sizePx) {
    if (typeof window.qrcode !== "function") {
      return false;
    }

    if (window.qrcode.stringToBytesFuncs && window.qrcode.stringToBytesFuncs["UTF-8"]) {
      window.qrcode.stringToBytes = window.qrcode.stringToBytesFuncs["UTF-8"];
    }

    const qr = window.qrcode(0, "M");
    qr.addData(text);
    qr.make();

    const moduleCount = qr.getModuleCount();
    const quietZone = 4;
    const totalModules = moduleCount + quietZone * 2;

    canvas.width = sizePx;
    canvas.height = sizePx;
    const ctx = canvas.getContext("2d");
    if (!ctx) return false;

    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, sizePx, sizePx);

    const cellSize = sizePx / totalModules;
    ctx.fillStyle = "#000000";

    for (let row = 0; row < moduleCount; row += 1) {
      for (let col = 0; col < moduleCount; col += 1) {
        if (qr.isDark(row, col)) {
          const x = Math.floor((col + quietZone) * cellSize);
          const y = Math.floor((row + quietZone) * cellSize);
          const w = Math.ceil((col + quietZone + 1) * cellSize) - x;
          const h = Math.ceil((row + quietZone + 1) * cellSize) - y;
          ctx.fillRect(x, y, w, h);
        }
      }
    }

    return true;
  }

  function getMyCardQrPayload(profile) {
    if (myCardQrMode === "linkedin") {
      return buildSafeExternalUrl(profile.linkedin, "linkedin");
    }
    return buildMyCardVCard(profile);
  }

  function renderMyCardQr() {
    const profile = getAboutMeProfile();
    if (!hasAboutMeData(profile)) return;

    const payload = getMyCardQrPayload(profile);
    if (!payload) {
      myCardQrCanvas.hidden = true;
      myCardQrNote.textContent = "Add your LinkedIn URL in Settings to generate a LinkedIn QR code.";
      myCardQrNote.hidden = false;
      return;
    }

    myCardQrNote.hidden = true;
    myCardQrCanvas.hidden = false;
    const rendered = drawQrOnCanvas(myCardQrCanvas, payload, 240);
    if (!rendered) {
      myCardQrCanvas.hidden = true;
      myCardQrNote.textContent = "Offline QR library unavailable.";
      myCardQrNote.hidden = false;
      return;
    }

    if (!myCardFullscreen.hidden) {
      drawQrOnCanvas(myCardFullscreenCanvas, payload, 360);
    }
  }

  function addMyCardLink(label, href, isExternal = false) {
    if (!href) return;
    const a = document.createElement("a");
    a.className = "my-card-link-pill";
    a.href = href;
    a.textContent = label;
    if (isExternal) {
      a.target = "_blank";
      a.rel = "noopener noreferrer";
    }
    myCardLinksEl.appendChild(a);
  }

  function renderMyCardScreen() {
    const profile = getAboutMeProfile();
    if (!hasAboutMeData(profile)) {
      myCardEmpty.hidden = false;
      myCardContent.hidden = true;
      return;
    }

    myCardEmpty.hidden = true;
    myCardContent.hidden = false;

    myCardNameEl.textContent = profile.name || profile.companyRole || "My GITEX Card";

    const roleParts = [profile.title, profile.companyRole].filter(Boolean);
    if (roleParts.length > 0) {
      myCardRoleEl.textContent = roleParts.join(" • ");
      myCardRoleEl.hidden = false;
    } else {
      myCardRoleEl.textContent = "";
      myCardRoleEl.hidden = true;
    }

    if (profile.bio) {
      myCardBioEl.textContent = profile.bio;
      myCardBioEl.hidden = false;
    } else {
      myCardBioEl.textContent = "";
      myCardBioEl.hidden = true;
    }

    if (profile.pitch) {
      myCardPitchEl.textContent = profile.pitch;
      myCardPitchBox.hidden = false;
    } else {
      myCardPitchEl.textContent = "";
      myCardPitchBox.hidden = true;
    }

    myCardLinksEl.replaceChildren();
    addMyCardLink("📞 Call", buildTelHref(profile.phone));

    const waDigits = (profile.whatsapp || "").replace(/\D/g, "");
    if (waDigits) {
      addMyCardLink("💬 WhatsApp", `https://wa.me/${waDigits}`, true);
    }

    if (profile.email) {
      addMyCardLink("✉️ Email", `mailto:${profile.email}`);
    }

    addMyCardLink("🔗 LinkedIn", buildSafeExternalUrl(profile.linkedin, "linkedin"), true);
    addMyCardLink("🌐 Website", buildSafeExternalUrl(profile.website, "website"), true);
    myCardLinksEl.hidden = myCardLinksEl.children.length === 0;

    renderMyCardQr();
  }

  async function requestWakeLock() {
    if (!("wakeLock" in navigator) || !navigator.wakeLock || typeof navigator.wakeLock.request !== "function") {
      return;
    }
    try {
      wakeLockSentinel = await navigator.wakeLock.request("screen");
    } catch {
      wakeLockSentinel = null;
    }
  }

  function releaseWakeLock() {
    if (wakeLockSentinel) {
      wakeLockSentinel.release().catch(() => {});
      wakeLockSentinel = null;
    }
  }

  function openFullscreenQr() {
    const profile = getAboutMeProfile();
    const payload = getMyCardQrPayload(profile);
    if (!payload) {
      showToast("Add your LinkedIn URL in Settings first, or switch to Save my contact.", "info");
      return;
    }

    drawQrOnCanvas(myCardFullscreenCanvas, payload, 360);
    myCardFullscreenName.textContent = profile.name || profile.companyRole || "My GITEX Card";
    myCardFullscreenSub.textContent = myCardQrMode === "linkedin"
      ? "Scan to open my LinkedIn"
      : "Scan to save my contact";
    myCardFullscreen.hidden = false;
    requestWakeLock();
  }

  function closeFullscreenQr() {
    myCardFullscreen.hidden = true;
    releaseWakeLock();
  }

  myCardEditBtn.addEventListener("click", () => showScreen("settings"));
  myCardSetupBtn.addEventListener("click", () => showScreen("settings"));

  qrModeButtons.forEach((btn) => {
    btn.addEventListener("click", () => {
      myCardQrMode = btn.dataset.qrMode === "linkedin" ? "linkedin" : "vcard";
      qrModeButtons.forEach((item) => {
        const isSelected = item.dataset.qrMode === myCardQrMode;
        item.classList.toggle("segment-pill--active", isSelected);
        item.setAttribute("aria-pressed", String(isSelected));
      });
      renderMyCardQr();
    });
  });

  myCardFullscreenBtn.addEventListener("click", openFullscreenQr);
  myCardFullscreenCloseBtn.addEventListener("click", closeFullscreenQr);

  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible" && !myCardFullscreen.hidden) {
      requestWakeLock();
    }
  });

  myCardDownloadVcfBtn.addEventListener("click", () => {
    const profile = getAboutMeProfile();
    if (!hasAboutMeData(profile)) {
      showToast("Set up your profile in Settings first.", "info");
      return;
    }
    const vcf = buildMyCardVCard(profile);
    const slug = (profile.name || "my-card")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "") || "my-card";
    downloadTextFile(`${slug}.vcf`, vcf, "text/vcard;charset=utf-8");
    showToast("Downloaded your contact card (.vcf).", "success");
  });

  myCardShareBtn.addEventListener("click", async () => {
    const profile = getAboutMeProfile();
    if (!hasAboutMeData(profile)) {
      showToast("Set up your profile in Settings first.", "info");
      return;
    }

    const vcf = buildMyCardVCard(profile);
    const slug = (profile.name || "my-card")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "") || "my-card";
    const linkedinUrl = buildSafeExternalUrl(profile.linkedin, "linkedin");
    const shareTitle = profile.name ? `${profile.name} — GITEX Contact Card` : "My GITEX Contact Card";

    if (typeof navigator.share === "function") {
      try {
        const vcfFile = new File([vcf], `${slug}.vcf`, { type: "text/vcard" });
        if (typeof navigator.canShare === "function" && navigator.canShare({ files: [vcfFile] })) {
          await navigator.share({
            title: shareTitle,
            text: "Great meeting you at GITEX! Here is my contact card.",
            files: [vcfFile],
          });
          return;
        }
      } catch (error) {
        if (error && error.name === "AbortError") return;
      }

      if (linkedinUrl) {
        try {
          await navigator.share({
            title: shareTitle,
            text: "Great meeting you at GITEX! Let's connect on LinkedIn.",
            url: linkedinUrl,
          });
          return;
        } catch (error) {
          if (error && error.name === "AbortError") return;
        }
      }
    }

    if (linkedinUrl) {
      await copyTextWithToast(linkedinUrl, "LinkedIn link copied to clipboard!");
    } else {
      downloadTextFile(`${slug}.vcf`, vcf, "text/vcard;charset=utf-8");
      showToast("Share sheet unavailable — downloaded .vcf file instead.", "info");
    }
  });

  // Manaswa bottom sheet listeners
  manaswaOpenButtons.forEach((btn) => {
    btn.addEventListener("click", openManaswaSheet);
  });

  manaswaSheetCloseBtn.addEventListener("click", closeManaswaSheet);

  manaswaSheetBackdrop.addEventListener("click", (event) => {
    if (event.target === manaswaSheetBackdrop) {
      closeManaswaSheet();
    }
  });

  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape") {
      if (!memoryLightbox.hidden) {
        closeMemoryLightbox();
      } else if (!memoryPickerBackdrop.hidden) {
        closeMemoryPicker();
      } else if (!myCardFullscreen.hidden) {
        closeFullscreenQr();
      } else if (!manaswaSheetBackdrop.hidden) {
        closeManaswaSheet();
      }
    }
  });

  // Initialize state on load
  const initialKey = getSavedApiKey();
  if (initialKey) {
    apiKeyInput.value = initialKey;
  }
  populateAboutMeInputs(getAboutMeProfile());
  leads = loadLeads();
  booths = loadBooths();
  customTags = loadCustomTags();
  followupTemplates = loadFollowupTemplates();
  renderCustomTagChips();
  renderSettingsTemplates();
  syncApiKeyUI();
  syncAboutMeUI();
  renderLeadsList();
  renderBoothsList();
  renderMyCardScreen();
  showScreen("scan");

  if ("serviceWorker" in navigator && window.location.protocol.startsWith("http")) {
    window.addEventListener("load", () => {
      navigator.serviceWorker.register("./sw.js").catch(() => {});
    });
  }
})();
