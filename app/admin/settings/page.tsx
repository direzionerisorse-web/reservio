// =========================
// BLOCK 1/8
// app/admin/settings/page.tsx
// =========================
"use client";

import {
  useEffect,
  useRef,
  useState,
  useCallback,
  useMemo,
  type ChangeEvent,
} from "react";
import Image from "next/image";
import {
  ChevronRight,
  ChevronDown,
  Clock,
  Settings,
  Check,
  RefreshCw,
  Plus,
  Hash,
  Edit2,
  Save,
  Trash2,
  Users,
  AlertCircle,
  Image as ImageIcon,
  Zap,
  Copy,
  Send,
  MessageCircle,
  Link2,
  X,
} from "lucide-react";

import { supabase } from "@/lib/supabaseClient";
import { useRestaurantStore } from "@/lib/store";

// ─────────────────────────────────────────────────────
// TYPES & INTERFACES
// ─────────────────────────────────────────────────────

type TeamRole = "owner" | "director" | "manager" | "admin" | "staff" | "waiter";

type InviteStatus = "pending" | "accepted" | "revoked" | "expired";

interface TeamMemberRow {
  id: string;
  restaurant_id?: string | null;
  auth_user_id?: string | null;
  user_id?: string | null;
  role: TeamRole;
  email: string;
  full_name?: string | null;
  phone?: string | null;
  telegram_chat_id?: string | null;
  created_at?: string;
}

interface NewTeamMember {
  full_name?: string | null;
  email: string;
  role: TeamRole;
  phone: string;
  telegram_chat_id: string;
}

interface InviteRow {
  id: string;
  restaurant_id: string;
  full_name?: string | null;
  email: string;
  role: TeamRole;
  phone?: string | null;
  telegram_chat_id?: string | null;
  token: string;
  status: InviteStatus;
  created_at?: string;
  expires_at?: string | null;
  accepted_at?: string | null;
  accepted_auth_user_id?: string | null;
}

interface Restaurant {
  id: string;
  slug: string;
  name: string;
  phone: string;
  email: string;
  city: string;
  country: string;
  address: string;
  logo_url?: string;
  cover_url?: string;
  global_capacity?: number;
  capacity_per_slot?: number;
  slot_step_minutes?: number;
  public_enabled?: boolean;
  timezone?: string;
  operating_hours?: Record<string, any[]>;
  closed_weekdays?: number[];
  telegram_user_id?: string | null;
  public_place_type?: string | null;
  public_tagline?: string | null;
  public_display_name?: string | null;
}

interface Area {
  id: string;
  restaurant_id?: string | null;
  name: string;
  max_tables?: number;
  max_capacity?: number;
  tables?: Table[];
}

interface Table {
  id?: string;
  table_label: string;
  table_number?: number | null;
  capacity: number;
}


// ─────────────────────────────────────────────────────
// CONSTANTS
// ─────────────────────────────────────────────────────

const TEAM_ROLES: Array<{ value: TeamRole; label: string }> = [
  { value: "owner", label: "Proprietario" },
  { value: "director", label: "Direttore" },
  { value: "manager", label: "Manager" },
  { value: "admin", label: "Admin" },
  { value: "staff", label: "Staff" },
  { value: "waiter", label: "Cameriere" },
];

const DAYS = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"] as const;
const DAY_LABELS: Record<string, string> = {
  sun: "Domenica",
  mon: "Lunedì",
  tue: "Martedì",
  wed: "Mercoledì",
  thu: "Giovedì",
  fri: "Venerdì",
  sat: "Sabato",
};

const STEPS = [
  "generale",
  "orari",
  "aree",
  "team",
  "branding",
  "legale",
  "conferma",
] as const;
type Step = (typeof STEPS)[number];

const STEP_LABELS: Record<Step, string> = {
  generale: "Generale",
  orari: "Orari",
  aree: "Aree",
  team: "Team",
  branding: "Branding",
  legale: "Legale",
  conferma: "Conferma",
};

// ─────────────────────────────────────────────────────
// UTILITY FUNCTIONS
// ─────────────────────────────────────────────────────

const safeInt = (v: any, def: number, min: number = 0, max: number = 9999) => {
  const n = Number(v);
  if (!Number.isFinite(n)) return def;
  return Math.max(min, Math.min(max, Math.trunc(n)));
};

const isValidEmail = (email: string): boolean => {
  const re = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  return re.test(email.trim());
};

const isValidPhone = (phone: string): boolean => {
  const cleaned = String(phone || "")
    .trim()
    .replace(/\D/g, "");
  return cleaned.length >= 10 && cleaned.length <= 15;
};
type ErrInfo = {
  message: string;
  code?: string;
  details?: string;
  hint?: string;
  status?: number;
  name?: string;
};

const normalizeError = (e: any): ErrInfo => {
  try {
    if (!e) return { message: "Errore sconosciuto" };
    if (typeof e === "string") return { message: e };
    if (e instanceof Error)
      return { message: e.message || "Errore", name: e.name };

    const message =
      (e?.message as any) ??
      (e?.msg as any) ??
      (e?.error_description as any) ??
      (e?.error as any) ??
      "";

    const code = e?.code ?? e?.error_code ?? e?.statusCode ?? e?.status;
    const details = e?.details ?? e?.detail;
    const hint = e?.hint;
    const status =
      typeof e?.status === "number"
        ? e.status
        : typeof e?.statusCode === "number"
          ? e.statusCode
          : undefined;

    const msgStr = String(message || "").trim();
    const fallback = msgStr
      ? msgStr
      : (() => {
          try {
            return JSON.stringify(e);
          } catch {
            return String(e);
          }
        })();

    return {
      message: fallback || "Errore sconosciuto",
      code:
        code != null && String(code).trim() !== "" ? String(code) : undefined,
      details:
        details != null && String(details).trim() !== ""
          ? String(details)
          : undefined,
      hint:
        hint != null && String(hint).trim() !== "" ? String(hint) : undefined,
      status,
    };
  } catch {
    return { message: "Errore sconosciuto" };
  }
};

const logError = (label: string, e: any) => {
  const info = normalizeError(e);
  console.error(label, info);
};

const normPhone = (v: any) => {
  return String(v || "")
    .trim()
    .replace(/\s+/g, "");
};

const roleLabel = (r: TeamRole) =>
  TEAM_ROLES.find((x) => x.value === r)?.label || r;

const normalizePhoneForWhatsApp = (raw: string) => {
  let s = String(raw || "").trim();
  s = s.replace(/\s+/g, "").replace(/[()-]/g, "");
  if (s.startsWith("00")) s = s.slice(2);
  s = s.replace(/^\+/, "");
  s = s.replace(/\D/g, "");
  return s;
};

const addDaysISO = (days: number) => {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return d.toISOString();
};

const randomToken = (bytes = 24) => {
  const arr = new Uint8Array(bytes);
  if (typeof crypto !== "undefined" && crypto.getRandomValues)
    crypto.getRandomValues(arr);
  let out = "";
  for (let i = 0; i < arr.length; i++)
    out += arr[i].toString(16).padStart(2, "0");
  return out;
};
// =========================
// BLOCK 2/8
// app/admin/settings/page.tsx
// =========================
export default function SettingsWizard() {
  const store = useRestaurantStore();
  const restaurantId = useMemo(
    () =>
      (store as any)?.restaurantId ||
      (store as any)?.restaurant_id ||
      (store as any)?.selectedRestaurantId ||
      null,
    [store],
  );

  // ─────────────────────────────────────────────────────
  // STATE - RESTAURANT DATA
  // ─────────────────────────────────────────────────────

  const [restaurant, setRestaurant] = useState<Restaurant | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<{
    text: string;
    type: "success" | "error";
  }>({
    text: "",
    type: "success",
  });

  const showMessage = (text: string, type: "success" | "error" = "success") => {
    setMessage({ text, type });
    setTimeout(() => setMessage({ text: "", type: "success" }), 3000);
  };

  // ─────────────────────────────────────────────────────
  // STATE - WIZARD NAVIGATION
  // ─────────────────────────────────────────────────────

  const [currentStep, setCurrentStep] = useState<Step>("generale");
  const [completedSteps, setCompletedSteps] = useState<Set<Step>>(new Set());

  // ─────────────────────────────────────────────────────
  // STATE - FORM DATA (GENERALE)
  // ─────────────────────────────────────────────────────

  const [name, setName] = useState("");
  const [slug, setSlug] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [address, setAddress] = useState("");
  const [city, setCity] = useState("");
  const [country, setCountry] = useState("");
  const [timezone, setTimezone] = useState("Europe/Rome");
  const [globalCapacity, setGlobalCapacity] = useState(200);
  const [capacityPerSlot, setCapacityPerSlot] = useState(200);
  const [slotStepMinutes, setSlotStepMinutes] = useState(15);
  const [publicEnabled, setPublicEnabled] = useState(false);

  useEffect(() => {
    setCapacityPerSlot((prev) =>
      prev > globalCapacity ? globalCapacity : prev,
    );
  }, [globalCapacity]);

  // ─────────────────────────────────────────────────────
  // STATE - FORM DATA (ORARI)
  // ─────────────────────────────────────────────────────

  const [closedWeekdays, setClosedWeekdays] = useState<number[]>([]);
  const [operatingHours, setOperatingHours] = useState<Record<string, any[]>>(
    {},
  );
  const [selectedDay, setSelectedDay] = useState<string | null>(null);
  const [newWindow, setNewWindow] = useState({
    start: "11:00",
    end: "15:00",
    cap: null as number | null,
  });

  // ─────────────────────────────────────────────────────
  // STATE - FORM DATA (AREE)
  // ─────────────────────────────────────────────────────

  const [areas, setAreas] = useState<Area[]>([]);
  const [areaName, setAreaName] = useState("");
  const [loadingArea, setLoadingArea] = useState(false);
  const [newTables, setNewTables] = useState<Table[]>([]);
  const [editingAreaId, setEditingAreaId] = useState<string | null>(null);
  const [editingAreaName, setEditingAreaName] = useState("");
  const [editingTables, setEditingTables] = useState<Table[]>([]);

  // ─────────────────────────────────────────────────────
  // STATE - FORM DATA (TEAM)
  // ─────────────────────────────────────────────────────

  const [teamRows, setTeamRows] = useState<TeamMemberRow[]>([]);
  const [teamLoading, setTeamLoading] = useState(false);
  const [teamError, setTeamError] = useState<string>("");

  const [newMember, setNewMember] = useState<NewTeamMember>({
    full_name: "",
    email: "",
    role: "staff",
    phone: "",
    telegram_chat_id: "",
  });

  // Invites
  const [invites, setInvites] = useState<InviteRow[]>([]);
  const [invitesLoading, setInvitesLoading] = useState(false);
  const [invitesAvailable, setInvitesAvailable] = useState(true);
  const [membersHasFullNameCol, setMembersHasFullNameCol] = useState(true);

  // ─────────────────────────────────────────────────────
  // STATE - TELEGRAM USER ID (GLOBALE)
  // ─────────────────────────────────────────────────────

  const [telegramUserId, setTelegramUserId] = useState("");

  // ─────────────────────────────────────────────────────
  // STATE - FORM DATA (BRANDING)
  // ─────────────────────────────────────────────────────

  const [logoUrl, setLogoUrl] = useState("");
  const [coverUrl, setCoverUrl] = useState("");
  const [, setLogoFile] = useState<File | null>(null);
  const [, setCoverFile] = useState<File | null>(null);
  const [logoPreview, setLogoPreview] = useState<string | null>(null);
  const [coverPreview, setCoverPreview] = useState<string | null>(null);
  const [uploadingLogo, setUploadingLogo] = useState(false);
  const [uploadingCover, setUploadingCover] = useState(false);

  // ─────────────────────────────────────────────────────
  // STATE - ADVANCED OPTIONS
  // ─────────────────────────────────────────────────────

  const [, setAdvancedFieldsUnavailable] = useState(false);
  const [publicPlaceType, setPublicPlaceType] = useState("");
  const [publicTagline, setPublicTagline] = useState("");
  const [publicDisplayName, setPublicDisplayName] = useState("");

  // ─────────────────────────────────────────────────────
  // STATE - FORM DATA (LEGALE)
  // ─────────────────────────────────────────────────────

  const [legalBusinessName, setLegalBusinessName] = useState("");
  const [legalAddress, setLegalAddress] = useState("");
  const [legalCity, setLegalCity] = useState("");
  const [legalPostalCode, setLegalPostalCode] = useState("");
  const [legalCountry, setLegalCountry] = useState("");
  const [legalEmail, setLegalEmail] = useState("");
  const [legalPhone, setLegalPhone] = useState("");
  const [privacyContactEmail, setPrivacyContactEmail] = useState("");
  const [privacyRetentionReservations, setPrivacyRetentionReservations] =
    useState("");
  const [privacyRetentionInquiries, setPrivacyRetentionInquiries] =
    useState("");
  const [privacyExtraText, setPrivacyExtraText] = useState("");
  const [termsCancellationPolicy, setTermsCancellationPolicy] = useState("");
  const [termsNoShowPolicy, setTermsNoShowPolicy] = useState("");
  const [termsEventPolicy, setTermsEventPolicy] = useState("");
  const [termsSupportText, setTermsSupportText] = useState("");
  const [marketingConsentEnabled, setMarketingConsentEnabled] = useState(false);
  const [marketingConsentText, setMarketingConsentText] = useState("");

  // ─────────────────────────────────────────────────────
  // REFS
  // ─────────────────────────────────────────────────────

  const didLoadRef = useRef(false);
  const lastRestaurantIdRef = useRef<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const coverInputRef = useRef<HTMLInputElement>(null);

  // Base URL (per link invito)
  const baseUrl = useMemo(() => {
    if (typeof window === "undefined") return "";
    return window.location.origin;
  }, []);

  const publicPageUrl = useMemo(() => {
    const base = baseUrl || "";
    const s = String(slug || restaurant?.slug || "").trim();
    if (!base || !s) return "";
    return `${base}/r/${encodeURIComponent(s)}`;
  }, [baseUrl, slug, restaurant?.slug]);

  const makeInviteUrl = useCallback(
    (token: string) => {
      return `${baseUrl}/join?token=${encodeURIComponent(token)}`;
    },
    [baseUrl],
  );

  const buildInviteText = useCallback(
    (
      p: { full_name?: string | null; role: TeamRole; email: string },
      inviteUrl: string,
    ) => {
      const rn = restaurant?.name || "il ristorante";
      const who = p.full_name?.trim() ? p.full_name.trim() : p.email;
      return `Ciao ${who}!\n\nSei stato invitato/a nel team di ${rn} come ${roleLabel(p.role)}.\n\nApri il link per accedere:\n${inviteUrl}\n\nSe non hai un account, fai prima login/registrazione e poi riapri il link.\n`;
    },
    [restaurant?.name],
  );

  const copyToClipboard = useCallback(async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      showMessage("Link copiato negli appunti", "success");
    } catch {
      try {
        window.prompt("Copia questo link:", text);
      } catch {
        showMessage("Impossibile copiare automaticamente", "error");
      }
    }
  }, []);

const fetchRestaurant = useCallback(async () => {
  if (!restaurantId) {
    setLoading(false);
    return;
  }

  try {
    setLoading(true);

    const { data, error } = await supabase
      .from("restaurants")
      .select("*")
      .eq("id", restaurantId)
      .maybeSingle();

    if (error) throw error;
    if (!data) {
      setLoading(false);
      return;
    }

    setRestaurant(data as Restaurant);

    setName(data.name || "");
    setSlug(data.slug || "");
    setPhone(normPhone(data.phone || ""));
    setEmail(data.email || "");
    setAddress(data.address || "");
    setCity(data.city || "");
    setCountry(data.country || "");
    setTimezone(data.timezone || "Europe/Rome");

    setCapacityPerSlot(
      safeInt((data as any).capacity_per_slot, 200, 1, 5000),
    );
    setSlotStepMinutes(safeInt((data as any).slot_step_minutes, 15, 5, 120));

    let gc = safeInt((data as any).global_capacity, 200, 1, 5000);
    try {
      const { data: rs, error: rsErr } = await supabase
        .from("restaurant_settings")
        .select("global_capacity")
        .eq("restaurant_id", restaurantId)
        .maybeSingle();

      if (
        !rsErr &&
        rs?.global_capacity !== null &&
        rs?.global_capacity !== undefined
      ) {
        gc = safeInt(rs.global_capacity, gc, 1, 5000);
      }
    } catch {
      // ignore
    }
    setGlobalCapacity(gc);

    setPublicEnabled(data.public_enabled === true);
    setLogoUrl(data.logo_url || "");
    setCoverUrl(data.cover_url || "");
    setClosedWeekdays((data.closed_weekdays as number[]) || []);
    setOperatingHours((data.operating_hours as any) || {});

    setPublicPlaceType(data.public_place_type || "");
    setPublicTagline(data.public_tagline || "");
    setPublicDisplayName(data.public_display_name || "");

    setTelegramUserId(data.telegram_user_id || "");

    if (data.logo_url) setLogoPreview(data.logo_url);
    if (data.cover_url) setCoverPreview(data.cover_url);

    // Legal settings
    try {
      const { data: legalData, error: legalError } = await (supabase as any)
        .from("restaurant_legal_settings")
        .select(
          "restaurant_id, legal_business_name, legal_address, legal_city, legal_postal_code, legal_country, legal_email, legal_phone, privacy_contact_email, privacy_retention_reservations, privacy_retention_inquiries, privacy_extra_text, terms_cancellation_policy, terms_no_show_policy, terms_event_policy, terms_support_text, marketing_consent_enabled, marketing_consent_text",
        )
        .eq("restaurant_id", restaurantId)
        .maybeSingle();

      if (legalError) {
        const code = String((legalError as any)?.code || "");
        if (code !== "42P01" && code !== "42703") {
          throw legalError;
        }
      }

      const legal = (legalData || null) as any;

      setLegalBusinessName(legal?.legal_business_name || "");
      setLegalAddress(legal?.legal_address || "");
      setLegalCity(legal?.legal_city || "");
      setLegalPostalCode(legal?.legal_postal_code || "");
      setLegalCountry(legal?.legal_country || "");
      setLegalEmail(legal?.legal_email || "");
      setLegalPhone(legal?.legal_phone || "");
      setPrivacyContactEmail(legal?.privacy_contact_email || "");
      setPrivacyRetentionReservations(
        legal?.privacy_retention_reservations || "",
      );
      setPrivacyRetentionInquiries(legal?.privacy_retention_inquiries || "");
      setPrivacyExtraText(legal?.privacy_extra_text || "");
      setTermsCancellationPolicy(legal?.terms_cancellation_policy || "");
      setTermsNoShowPolicy(legal?.terms_no_show_policy || "");
      setTermsEventPolicy(legal?.terms_event_policy || "");
      setTermsSupportText(legal?.terms_support_text || "");
      setMarketingConsentEnabled(legal?.marketing_consent_enabled === true);
      setMarketingConsentText(legal?.marketing_consent_text || "");
    } catch (legalErr: any) {
      console.error("Errore caricamento impostazioni legali:", legalErr);
    }

    setLoading(false);
  } catch (err: any) {
    console.error("Errore caricamento ristorante:", err);
    setLoading(false);
  }
}, [restaurantId]);

    // =========================
  // BLOCK 3/8
  // app/admin/settings/page.tsx
  // =========================
  // ─────────────────────────────────────────────────────
  // FETCH RESTAURANT DATA
  // ─────────────────────────────────────────────────────

  const progress = useMemo(() => {
  const checks = [
    !!name && name.length >= 2,
    !!slug && slug.length >= 2,
    !!phone && isValidPhone(phone),
    !!email && isValidEmail(email),
    !!address && address.length >= 2,
    !!city && city.length >= 2,
    !!country && country.length >= 2,
    Object.keys(operatingHours).length > 0,
    teamRows.length > 0,
    !!logoUrl,
    !!coverUrl,
    !!legalBusinessName && legalBusinessName.length >= 2,
    !!legalAddress && legalAddress.length >= 4,
    !!privacyContactEmail && isValidEmail(privacyContactEmail),
  ];
  return Math.round((checks.filter(Boolean).length / checks.length) * 100);
}, [
  name,
  slug,
  phone,
  email,
  address,
  city,
  country,
  operatingHours,
  teamRows,
  logoUrl,
  coverUrl,
  legalBusinessName,
  legalAddress,
  privacyContactEmail,
]);

const stepProgress = useMemo(() => {
  const stepIndex = STEPS.indexOf(currentStep);
  return Math.round(((stepIndex + 1) / STEPS.length) * 100);
}, [currentStep]);

const goToStep = useCallback((step: Step) => {
  setCurrentStep(step);
}, []);

const nextStep = useCallback(() => {
  const currentIndex = STEPS.indexOf(currentStep);
  if (currentIndex < STEPS.length - 1) {
    const next = STEPS[currentIndex + 1];
    setCompletedSteps((prev) => new Set([...prev, currentStep]));
    setCurrentStep(next);
  }
}, [currentStep]);

const prevStep = useCallback(() => {
  const currentIndex = STEPS.indexOf(currentStep);
  if (currentIndex > 0) {
    setCurrentStep(STEPS[currentIndex - 1]);
  }
}, [currentStep]);

  // ─────────────────────────────────────────────────────
  // TEAM: LOAD TEAM MEMBERS (con fallback colonna full_name)
  // ─────────────────────────────────────────────────────

  const loadTeam = useCallback(async () => {
    if (!restaurant?.id) return;

    setTeamLoading(true);
    setTeamError("");

    try {
      const { data, error } = await supabase
        .from("restaurant_members")
        .select(
          "id,restaurant_id,auth_user_id,user_id,role,email,full_name,phone,telegram_chat_id,created_at",
        )
        .eq("restaurant_id", restaurant.id)
        .order("created_at", { ascending: true });

      if (error) {
        const code = String((error as any)?.code || "");
        if (code === "42703") throw error;
        throw error;
      }

      setMembersHasFullNameCol(true);
      setTeamRows((data as TeamMemberRow[]) || []);
      setTeamLoading(false);
      return;
    } catch (e: any) {
      const code = String(e?.code || "");
      if (code !== "42703") {
        logError("Errore caricamento team:", e);
        setTeamError(e?.message || "Errore caricamento team");
        setTeamLoading(false);
        return;
      }
    }

    try {
      const { data, error } = await supabase
        .from("restaurant_members")
        .select(
          "id,restaurant_id,auth_user_id,user_id,role,email,phone,telegram_chat_id,created_at",
        )
        .eq("restaurant_id", restaurant.id)
        .order("created_at", { ascending: true });

      if (error) throw error;
      setMembersHasFullNameCol(false);
      setTeamRows((data as TeamMemberRow[]) || []);
    } catch (err: any) {
      logError("Errore caricamento team:", err);
      setTeamError(err?.message || "Errore caricamento team");
    } finally {
      setTeamLoading(false);
    }
  }, [restaurant?.id]);

  // ─────────────────────────────────────────────────────
  // INVITES: LOAD INVITES (con fallback tabella mancante)
  // ─────────────────────────────────────────────────────

  const loadInvites = useCallback(async () => {
    if (!restaurant?.id) return;

    setInvitesLoading(true);

    try {
      const { data, error } = await supabase
        .from("restaurant_member_invites")
        .select(
          "id,restaurant_id,full_name,email,role,phone,telegram_chat_id,token,status,created_at,expires_at,accepted_at,accepted_auth_user_id",
        )
        .eq("restaurant_id", restaurant.id)
        .order("created_at", { ascending: false });

      if (error) {
        const code = String((error as any)?.code || "");
        if (code === "42P01") {
          setInvitesAvailable(false);
          setInvites([]);
          return;
        }
        throw error;
      }

      setInvitesAvailable(true);
      setInvites((data as InviteRow[]) || []);
    } catch (err: any) {
      const code = String(err?.code || "");
      if (code === "42P01") {
        setInvitesAvailable(false);
        setInvites([]);
      } else {
        logError("Errore caricamento inviti:", err);
      }
    } finally {
      setInvitesLoading(false);
    }
  }, [restaurant?.id]);

  // ─────────────────────────────────────────────────────
  // TEAM: UPSERT MEMBER VIA SERVER (email -> user_id -> restaurant_members)
  // NO profiles. server-only lookup email->user_id.
  // ─────────────────────────────────────────────────────

  const upsertMemberViaServer = useCallback(
    async (p: { restaurant_id: string; email: string; role?: TeamRole }) => {
      const emailVal = String(p.email || "").trim();

      // best-effort token (se disponibile): route può usarlo per identificare l'utente
      let token: string | null = null;
      try {
        const { data } = await supabase.auth.getSession();
        token = data?.session?.access_token || null;
      } catch {}

      const res = await fetch("/api/admin/members/upsert", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        credentials: "include",
        body: JSON.stringify({
          restaurant_id: p.restaurant_id,
          email: emailVal,
          role: p.role || "staff",
        }),
      });

      const json = await res.json().catch(() => ({} as any));
      if (!res.ok) {
        const msg = json?.error || json?.message || "Errore upsert membro";
        const err: any = new Error(msg);
        err.status = res.status;
        err.payload = json;
        throw err;
      }
      return json as any;
    },
    [],
  );

    // =========================
  // BLOCK 4/8
  // app/admin/settings/page.tsx
  // =========================
  // ─────────────────────────────────────────────────────
  // INVITES: CREATE OR REUSE (pending) BY EMAIL
  // ─────────────────────────────────────────────────────

  const createOrReuseInvite = useCallback(
    async (p: {
      full_name?: string | null;
      email: string;
      role: TeamRole;
      phone?: string | null;
      telegram_chat_id?: string | null;
    }) => {
      if (!restaurant?.id) return null;

      if (!invitesAvailable) {
        setTeamError(
          "Inviti non disponibili: esegui lo SQL per creare restaurant_member_invites.",
        );
        return null;
      }

      const emailVal = String(p.email || "").trim();
      if (!emailVal || !isValidEmail(emailVal)) {
        setTeamError("Inserisci una email valida per creare l’invito.");
        return null;
      }

      try {
        const { data: existing, error: exErr } = await supabase
          .from("restaurant_member_invites")
          .select("id,token,status,expires_at")
          .eq("restaurant_id", restaurant.id)
          .ilike("email", emailVal)
          .eq("status", "pending")
          .order("created_at", { ascending: false })
          .limit(1)
          .maybeSingle();

        if (!exErr && existing?.token) {
          const exp = existing.expires_at
            ? new Date(existing.expires_at).getTime()
            : null;
          if (!exp || exp > Date.now()) {
            return String(existing.token);
          }
        }
      } catch {
        // ignore
      }

      const token = randomToken(24);
      const expiresAt = addDaysISO(14);

      const payload: any = {
        restaurant_id: restaurant.id,
        full_name: p.full_name ? String(p.full_name).trim() : null,
        email: emailVal,
        role: p.role,
        phone: p.phone ? String(p.phone).trim() : null,
        telegram_chat_id: p.telegram_chat_id
          ? String(p.telegram_chat_id).trim()
          : null,
        token,
        status: "pending",
        expires_at: expiresAt,
      };

      const { error } = await supabase
        .from("restaurant_member_invites")
        .insert(payload);
      if (error) throw error;

      await loadInvites();
      return token;
    },
    [restaurant?.id, invitesAvailable, loadInvites],
  );

  // ─────────────────────────────────────────────────────
  // INVITES: OPEN WHATSAPP / TELEGRAM SHARE
  // ─────────────────────────────────────────────────────

  const openWhatsAppInvite = useCallback(
    async (p: {
      full_name?: string | null;
      email: string;
      role: TeamRole;
      phone?: string | null;
      telegram_chat_id?: string | null;
    }) => {
      const phoneDigits = p.phone ? normalizePhoneForWhatsApp(p.phone) : "";
      if (!phoneDigits || phoneDigits.length < 8) {
        showMessage("Telefono WhatsApp non valido", "error");
        return;
      }

      try {
        const token = await createOrReuseInvite(p);
        if (!token) return;

        const inviteUrl = makeInviteUrl(token);
        const text = buildInviteText(
          { full_name: p.full_name, role: p.role, email: p.email },
          inviteUrl,
        );
        const wa = `https://wa.me/${encodeURIComponent(phoneDigits)}?text=${encodeURIComponent(text)}`;
        window.open(wa, "_blank", "noopener,noreferrer");
      } catch (err: any) {
        console.error("Errore invito WhatsApp:", err);
        showMessage(err?.message || "Errore invito WhatsApp", "error");
      }
    },
    [buildInviteText, createOrReuseInvite, makeInviteUrl],
  );

  const openTelegramInvite = useCallback(
    async (p: {
      full_name?: string | null;
      email: string;
      role: TeamRole;
      phone?: string | null;
      telegram_chat_id?: string | null;
    }) => {
      try {
        const token = await createOrReuseInvite(p);
        if (!token) return;

        const inviteUrl = makeInviteUrl(token);
        const text = buildInviteText(
          { full_name: p.full_name, role: p.role, email: p.email },
          inviteUrl,
        );

        const tg = `https://t.me/share/url?url=${encodeURIComponent(inviteUrl)}&text=${encodeURIComponent(text)}`;
        window.open(tg, "_blank", "noopener,noreferrer");
      } catch (err: any) {
        console.error("Errore invito Telegram:", err);
        showMessage(err?.message || "Errore invito Telegram", "error");
      }
    },
    [buildInviteText, createOrReuseInvite, makeInviteUrl],
  );

  // ─────────────────────────────────────────────────────
  // TEAM: ADD MEMBER (server upsert; se non esiste utente -> INVITO)
  // ─────────────────────────────────────────────────────

  const addMember = useCallback(async () => {
    if (!restaurant?.id) return;

    const emailVal = String(newMember.email || "").trim();
    const roleVal = (newMember.role || "staff") as TeamRole;
    const phoneVal = String(newMember.phone || "").trim();
    const tgramVal = String(newMember.telegram_chat_id || "").trim();
    const fullNameVal = String(newMember.full_name || "").trim();

    if (!emailVal || !isValidEmail(emailVal)) {
      setTeamError("Inserisci una email valida per il membro.");
      return;
    }

    setTeamLoading(true);
    setTeamError("");

    try {
      // 1) upsert server-side: email -> user_id -> restaurant_members
      let upsertRes: any = null;
      try {
        upsertRes = await upsertMemberViaServer({
          restaurant_id: restaurant.id,
          email: emailVal,
          role: roleVal,
        });
      } catch (e: any) {
        const status = Number(e?.status || 0);
        // 404 = utente non registrato
        if (status !== 404) throw e;
      }

      if (upsertRes?.ok) {
        // aggiorna i campi "anagrafici" lato DB (best-effort) usando member_id ritornato
        const memberId = String(upsertRes?.member_id || "").trim();
        if (memberId) {
          const patch: any = {
            role: roleVal,
            email: emailVal,
            phone: phoneVal || null,
            telegram_chat_id: tgramVal || null,
          };
          if (membersHasFullNameCol) patch.full_name = fullNameVal || null;

          await supabase
            .from("restaurant_members")
            .update(patch)
            .eq("id", memberId)
            .eq("restaurant_id", restaurant.id);
        }

        setNewMember({
          full_name: "",
          email: "",
          role: "staff",
          phone: "",
          telegram_chat_id: "",
        });

        await loadTeam();
        showMessage("Membro aggiunto", "success");
        return;
      }

      // 2) utente non registrato -> INVITO
      if (!invitesAvailable) {
        setTeamError(
          "Questo utente non risulta registrato. Per invitarlo devi attivare gli inviti (SQL: restaurant_member_invites).",
        );
        return;
      }

      const token = await createOrReuseInvite({
        full_name: fullNameVal || null,
        email: emailVal,
        role: roleVal,
        phone: phoneVal || null,
        telegram_chat_id: tgramVal || null,
      });

      if (!token) return;

      setNewMember({
        full_name: "",
        email: "",
        role: "staff",
        phone: "",
        telegram_chat_id: "",
      });
      showMessage("Invito creato (utente non ancora registrato)", "success");
      return;
    } catch (err: any) {
      console.error("Errore aggiunta membro:", err);
      setTeamError(err?.message || "Errore aggiunta membro");
    } finally {
      setTeamLoading(false);
    }
  }, [
    restaurant?.id,
    newMember,
    upsertMemberViaServer,
    loadTeam,
    invitesAvailable,
    createOrReuseInvite,
    membersHasFullNameCol,
  ]);

  // =========================
// BLOCK 5/8
// app/admin/settings/page.tsx
// =========================
// ─────────────────────────────────────────────────────
// TEAM: UPDATE LOCAL STATE (Upsert)
// ─────────────────────────────────────────────────────

const upsertLocal = useCallback(
  (
    id: string,
    patch: Partial<
      Pick<TeamMemberRow, "role" | "phone" | "telegram_chat_id" | "email" | "full_name">
    >,
  ) => {
    setTeamRows((prev) => prev.map((r) => (r.id === id ? { ...r, ...patch } : r)));
  },
  [],
);

// ─────────────────────────────────────────────────────
// TEAM: SAVE MEMBER ROW
// ─────────────────────────────────────────────────────

const saveMemberRow = useCallback(
  async (row: TeamMemberRow) => {
    if (!restaurant?.id) return;

    const emailVal = String(row.email || "").trim();
    if (emailVal && !isValidEmail(emailVal)) {
      setTeamError("Email non valida.");
      return;
    }

    setTeamLoading(true);
    setTeamError("");

    try {
      const payload: any = {
        role: row.role || "staff",
        email: emailVal || null,
        phone: row.phone ? String(row.phone).trim() : null,
        telegram_chat_id: row.telegram_chat_id ? String(row.telegram_chat_id).trim() : null,
      };

      if (membersHasFullNameCol) {
        payload.full_name = row.full_name ? String(row.full_name).trim() : null;
      }

      const { error } = await supabase
        .from("restaurant_members")
        .update(payload)
        .eq("id", row.id)
        .eq("restaurant_id", restaurant.id);
      if (error) throw error;

      showMessage("Membro salvato", "success");
      await loadTeam();
    } catch (err: any) {
      console.error("Errore salvataggio membro:", err);
      setTeamError(err?.message || "Errore salvataggio membro");
    } finally {
      setTeamLoading(false);
    }
  },
  [restaurant?.id, loadTeam, membersHasFullNameCol],
);

// ─────────────────────────────────────────────────────
// TEAM: DELETE MEMBER
// ─────────────────────────────────────────────────────

const deleteMember = useCallback(
  async (id: string) => {
    if (!restaurant?.id) return;
    if (!confirm("Eliminare questo membro?")) return;

    setTeamLoading(true);
    setTeamError("");

    try {
      const { error } = await supabase
        .from("restaurant_members")
        .delete()
        .eq("id", id)
        .eq("restaurant_id", restaurant.id);
      if (error) throw error;

      showMessage("Membro eliminato", "success");
      await loadTeam();
    } catch (err: any) {
      console.error("Errore eliminazione membro:", err);
      setTeamError(err?.message || "Errore eliminazione membro");
    } finally {
      setTeamLoading(false);
    }
  },
  [restaurant?.id, loadTeam],
);

// ─────────────────────────────────────────────────────
// INVITES: DELETE / REVOKE
// ─────────────────────────────────────────────────────

const revokeInvite = useCallback(
  async (inviteId: string) => {
    if (!restaurant?.id) return;
    if (!confirm("Revocare questo invito?")) return;

    try {
      const { error } = await supabase
        .from("restaurant_member_invites")
        .update({ status: "revoked" } as any)
        .eq("id", inviteId)
        .eq("restaurant_id", restaurant.id);

      if (error) throw error;
      await loadInvites();
      showMessage("Invito revocato", "success");
    } catch (err: any) {
      console.error("Errore revoca invito:", err);
      showMessage(err?.message || "Errore revoca invito", "error");
    }
  },
  [restaurant?.id, loadInvites],
);

const deleteInvite = useCallback(
  async (inviteId: string) => {
    if (!restaurant?.id) return;
    if (!confirm("Eliminare questo invito?")) return;

    try {
      const { error } = await supabase
        .from("restaurant_member_invites")
        .delete()
        .eq("id", inviteId)
        .eq("restaurant_id", restaurant.id);
      if (error) throw error;
      await loadInvites();
      showMessage("Invito eliminato", "success");
    } catch (err: any) {
      console.error("Errore eliminazione invito:", err);
      showMessage(err?.message || "Errore eliminazione invito", "error");
    }
  },
  [restaurant?.id, loadInvites],
);

// ─────────────────────────────────────────────────────
// AREAS API HELPERS (usa /api/areas come la pagina che funziona)
// ─────────────────────────────────────────────────────

const getAccessToken = useCallback(async (): Promise<string | null> => {
  // 1) prova session supabase
  try {
    const { data } = await supabase.auth.getSession();
    const tok = data?.session?.access_token || null;
    if (tok) return tok;
  } catch {}

  // 2) fallback cookie auth-token
  try {
    if (typeof document !== "undefined") {
      const m = document.cookie.match(/(?:^|;\s*)auth-token=([^;]+)/i);
      if (m?.[1]) return decodeURIComponent(m[1]);
    }
  } catch {}

  return null;
}, []);

// ─────────────────────────────────────────────────────
// FETCH AREAS (via API)
// ─────────────────────────────────────────────────────

const fetchAreas = useCallback(async () => {
  if (!restaurant?.id) return;

  try {
    const token = await getAccessToken();
    const qs = `?restaurant_id=${encodeURIComponent(restaurant.id)}`;

    const res = await fetch(`/api/areas${qs}`, {
      method: "GET",
      headers: token ? { Authorization: `Bearer ${token}` } : undefined,
      credentials: "include",
    });

    const result = await res.json().catch(() => ({} as any));

    if (!res.ok) {
      const msg = result?.error || result?.message || "Errore caricamento aree";
      throw new Error(msg);
    }

    const list = (result?.areas || []) as any[];

    // Normalizza campi per UI (max_tables, tables)
    const normalized = list.map((a) => ({
      ...a,
      max_tables: a?.max_tables ?? 0,
      tables: Array.isArray(a?.tables) ? a.tables : [],
    }));

    setAreas(normalized as any);
  } catch (err: any) {
    console.error("Errore caricamento aree:", err);
    showMessage(
      err?.message ? `Errore caricamento aree: ${err.message}` : "Errore caricamento aree",
      "error",
    );
  }
}, [restaurant?.id, getAccessToken]);

// ─────────────────────────────────────────────────────
// ADD AREA (via API)
// ─────────────────────────────────────────────────────

const addArea = useCallback(async () => {
  if (!restaurant?.id || !areaName.trim()) return;
  if (loadingArea) return;

  setLoadingArea(true);

  try {
    const token = await getAccessToken();

    // In settings wizard creiamo SOLO l'area.
    // Se la tua API richiede tavoli obbligatori, puoi:
    // - lasciare tables: [] e l'API decide
    // - oppure spostare la creazione tavoli alla pagina dedicata (che già funziona)
    const body = {
      restaurant_id: restaurant.id,
      name: areaName.trim(),
      tables: [],
    };

    const res = await fetch("/api/areas", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      credentials: "include",
      body: JSON.stringify(body),
    });

    const result = await res.json().catch(() => ({} as any));

    if (!res.ok && !(result?.ok || result?.success)) {
      const msg = result?.error || result?.message || "Errore aggiunta area";
      throw new Error(msg);
    }

    setAreaName("");
    setNewTables([]);
    await fetchAreas();
    showMessage(result?.message || "Area aggiunta", "success");
  } catch (err: any) {
    showMessage(err?.message || "Errore aggiunta area", "error");
  } finally {
    setLoadingArea(false);
  }
}, [restaurant?.id, areaName, fetchAreas, getAccessToken, loadingArea]);

// ─────────────────────────────────────────────────────
// DELETE AREA (via API)
// ─────────────────────────────────────────────────────

const deleteArea = useCallback(
  async (areaId: string) => {
    if (loadingArea) return;
    if (!restaurant?.id) return;
    if (!confirm("Eliminare questa area?")) return;

    setLoadingArea(true);

    try {
      const token = await getAccessToken();

      const res = await fetch(`/api/areas?id=${encodeURIComponent(areaId)}`, {
        method: "DELETE",
        headers: token ? { Authorization: `Bearer ${token}` } : undefined,
        credentials: "include",
      });

      const result = await res.json().catch(() => ({} as any));

      if (!res.ok && !(result?.ok || result?.success)) {
        const msg = result?.error || result?.message || "Errore eliminazione area";
        throw new Error(msg);
      }

      await fetchAreas();
      showMessage(result?.message || "Area eliminata", "success");
    } catch (err: any) {
      showMessage(err?.message || "Errore eliminazione area", "error");
    } finally {
      setLoadingArea(false);
    }
  },
  [restaurant?.id, fetchAreas, getAccessToken, loadingArea],
);

// ─────────────────────────────────────────────────────
// EDIT AREA START
// ─────────────────────────────────────────────────────

const startEditArea = useCallback((area: any) => {
  setEditingAreaId(area.id);
  setEditingAreaName(area.name || "");
  // qui arrivano davvero i tables dall'API (come nella pagina funzionante)
  setEditingTables((Array.isArray(area.tables) ? area.tables : []) as any);
}, []);

// ─────────────────────────────────────────────────────
// SAVE AREA EDIT (via API)
// ─────────────────────────────────────────────────────

const saveAreaEdit = useCallback(async () => {
  if (loadingArea) return;
  if (!restaurant?.id) return;
  if (!editingAreaId || !editingAreaName.trim()) return;

  setLoadingArea(true);

  try {
    const token = await getAccessToken();

    // Normalizza tables come fa la pagina funzionante:
    const cleanTables = (editingTables || []).map((t: any) => ({
      id: t?.id || undefined,
      table_label: String(t?.table_label || "").trim(),
      table_number:
        t?.table_number === null ||
        t?.table_number === undefined ||
        String(t?.table_number).trim() === ""
          ? null
          : Number.isFinite(Number(t.table_number))
            ? Math.trunc(Number(t.table_number))
            : null,
      capacity: safeInt(t?.capacity, 4, 1, 50),
    }));

    const body = {
      id: editingAreaId,
      restaurant_id: restaurant.id,
      name: editingAreaName.trim(),
      tables: cleanTables,
    };

    const res = await fetch("/api/areas", {
      method: "PUT",
      headers: {
        "Content-Type": "application/json",
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      credentials: "include",
      body: JSON.stringify(body),
    });

    const result = await res.json().catch(() => ({} as any));

    if (!res.ok && !(result?.ok || result?.success)) {
      const msg = result?.error || result?.message || "Errore salvataggio area";
      throw new Error(msg);
    }

    setEditingAreaId(null);
    setEditingAreaName("");
    setEditingTables([]);
    await fetchAreas();
    showMessage(result?.message || "Area aggiornata", "success");
  } catch (err: any) {
    showMessage(err?.message || "Errore salvataggio area", "error");
  } finally {
    setLoadingArea(false);
  }
}, [
  restaurant?.id,
  editingAreaId,
  editingAreaName,
  editingTables,
  fetchAreas,
  getAccessToken,
  loadingArea,
]);

// ─────────────────────────────────────────────────────
// TABLES (UI helpers)
// ─────────────────────────────────────────────────────

const addTable = useCallback(() => {
  setEditingTables((prev) => [...(prev as any[]), { table_label: "", table_number: null, capacity: 4 }]);
}, []);

const deleteTable = useCallback((index: number) => {
  setEditingTables((prev) => (prev as any[]).filter((_, i) => i !== index) as any);
}, []);

const addNewTable = useCallback(() => {
  setNewTables((prev) => [...prev, { table_label: "", table_number: null, capacity: 4 }]);
}, []);

const deleteNewTable = useCallback((index: number) => {
  setNewTables((prev) => prev.filter((_, i) => i !== index));
}, []);

const updateNewTable = useCallback((index: number, patch: Partial<Table>) => {
  setNewTables((prev) => {
    const next = [...prev];
    next[index] = { ...next[index], ...patch };
    return next;
  });
}, []);

const addWindow = useCallback(() => {
  if (!selectedDay || !newWindow.start || !newWindow.end) return;

  setOperatingHours((prev) => ({
    ...prev,
    [selectedDay]: [
      ...(prev[selectedDay] || []),
      {
        start: newWindow.start,
        end: newWindow.end,
        cap: newWindow.cap,
      },
    ],
  }));

  setNewWindow({ start: "11:00", end: "15:00", cap: null });
}, [selectedDay, newWindow]);

const removeWindow = useCallback((dayKey: string, index: number) => {
  setOperatingHours((prev) => ({
    ...prev,
    [dayKey]: (prev[dayKey] || []).filter((_, i) => i !== index),
  }));
}, []);

// ─────────────────────────────────────────────────────
// OPERATING HOURS - Toggle day closed
// ─────────────────────────────────────────────────────

const toggleClosedDay = useCallback((dayIndex: number) => {
  setClosedWeekdays((prev) =>
    prev.includes(dayIndex) ? prev.filter((d) => d !== dayIndex) : [...prev, dayIndex],
  );
}, []);

// ─────────────────────────────────────────────────────
// IMAGE UPLOAD
// ─────────────────────────────────────────────────────

const handleLogoUpload = useCallback(
  async (file: File) => {
    if (!restaurant?.id) return;
    try {
      setUploadingLogo(true);
      const fileName = `logo_${restaurant.id}_${Date.now()}.webp`;
      const { error: uploadErr } = await supabase.storage
        .from("restaurant-images")
        .upload(fileName, file, { upsert: true });
      if (uploadErr) throw uploadErr;

      const { data } = supabase.storage.from("restaurant-images").getPublicUrl(fileName);
      const publicUrl = data?.publicUrl;

      setLogoUrl(publicUrl || "");
      setLogoPreview(publicUrl || "");
      showMessage("Logo caricato", "success");
    } catch (err: any) {
      console.error("Errore upload logo:", err);
      showMessage("Errore upload logo", "error");
    } finally {
      setUploadingLogo(false);
    }
  },
  [restaurant?.id],
);

const handleCoverUpload = useCallback(
  async (file: File) => {
    if (!restaurant?.id) return;
    try {
      setUploadingCover(true);
      const fileName = `cover_${restaurant.id}_${Date.now()}.webp`;
      const { error: uploadErr } = await supabase.storage
        .from("restaurant-images")
        .upload(fileName, file, { upsert: true });
      if (uploadErr) throw uploadErr;

      const { data } = supabase.storage.from("restaurant-images").getPublicUrl(fileName);
      const publicUrl = data?.publicUrl;

      setCoverUrl(publicUrl || "");
      setCoverPreview(publicUrl || "");
      showMessage("Copertina caricata", "success");
    } catch (err: any) {
      console.error("Errore upload cover:", err);
      showMessage("Errore upload cover", "error");
    } finally {
      setUploadingCover(false);
    }
  },
  [restaurant?.id],
);

const handleLogoFileSelect = useCallback(
  (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setLogoFile(file);
      const reader = new FileReader();
      reader.onload = (event) => setLogoPreview(event.target?.result as string);
      reader.readAsDataURL(file);
      void handleLogoUpload(file);
    }
  },
  [handleLogoUpload],
);

const handleCoverFileSelect = useCallback(
  (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setCoverFile(file);
      const reader = new FileReader();
      reader.onload = (event) => setCoverPreview(event.target?.result as string);
      reader.readAsDataURL(file);
      void handleCoverUpload(file);
    }
  },
  [handleCoverUpload],
);


// =========================
  // BLOCK 7/8
  // app/admin/settings/page.tsx
  // =========================
  // ─────────────────────────────────────────────────────
  // SAVE RESTAURANT DATA (MAIN HANDLER)
  // ─────────────────────────────────────────────────────

    const handleSave = useCallback(async () => {
    if (!restaurant?.id) return;

    setSaving(true);

    try {
      const gc = safeInt(globalCapacity, 200, 1, 5000);
      const cps = safeInt(capacityPerSlot, 200, 1, 5000);
      const stepMin = safeInt(slotStepMinutes, 15, 5, 120);

      if (cps > gc) {
        showMessage(
          "❌ Capienza per slot non può superare la capienza globale.",
          "error",
        );
        return;
      }
      if (stepMin < 5 || stepMin > 120) {
        showMessage("❌ Step slot deve essere tra 5 e 120 minuti.", "error");
        return;
      }

      // 1) GLOBAL CAPACITY su restaurant_settings (upsert) con fallback
      let settingsOk = true;
      try {
        const { error: rsErr } = await supabase
          .from("restaurant_settings")
          .upsert(
            { restaurant_id: restaurant.id, global_capacity: gc } as any,
            { onConflict: "restaurant_id" } as any,
          );

        if (rsErr) {
          const code = String((rsErr as any)?.code || "");
          if (code === "42P01" || code === "42703") settingsOk = false;
          else throw rsErr;
        }
      } catch (e: any) {
        const code = String(e?.code || "");
        if (code === "42P01" || code === "42703") settingsOk = false;
        else throw e;
      }

      // 2) restaurants payload
      const payloadWithAdvanced: any = {
        name: name || null,
        slug: slug.toLowerCase().trim() || null,
        phone: normPhone(phone) || null,
        email: email || null,
        address: address || null,
        city: city || null,
        country: country || null,
        timezone: timezone || "Europe/Rome",

        capacity_per_slot: cps,
        slot_step_minutes: stepMin,

        public_enabled: publicEnabled,
        operating_hours: operatingHours,
        closed_weekdays: closedWeekdays,
        logo_url: logoUrl || null,
        cover_url: coverUrl || null,

        telegram_user_id: telegramUserId || null,

        public_place_type: publicPlaceType || null,
        public_tagline: publicTagline || null,
        public_display_name: publicDisplayName || null,
      };

      if (!settingsOk) payloadWithAdvanced.global_capacity = gc;

      let { data, error } = await supabase
        .from("restaurants")
        .update(payloadWithAdvanced as any)
        .eq("id", restaurant.id)
        .select("*")
        .maybeSingle();

      if (error?.code === "42703") {
        setAdvancedFieldsUnavailable(true);
        const payloadBase: any = { ...payloadWithAdvanced };
        delete payloadBase.public_place_type;
        delete payloadBase.public_tagline;
        delete payloadBase.public_display_name;
        delete payloadBase.slot_step_minutes;
        ({ data, error } = await supabase
          .from("restaurants")
          .update(payloadBase)
          .eq("id", restaurant.id)
          .select("*")
          .maybeSingle());
      }

      if (error) throw error;
      if (data) setRestaurant(data as Restaurant);

      // 3) legal settings payload
      try {
        const legalPayload: any = {
          restaurant_id: restaurant.id,
          legal_business_name: legalBusinessName || null,
          legal_address: legalAddress || null,
          legal_city: legalCity || null,
          legal_postal_code: legalPostalCode || null,
          legal_country: legalCountry || null,
          legal_email: legalEmail || null,
          legal_phone: normPhone(legalPhone) || null,
          privacy_contact_email: privacyContactEmail || null,
          privacy_retention_reservations:
            privacyRetentionReservations || null,
          privacy_retention_inquiries: privacyRetentionInquiries || null,
          privacy_extra_text: privacyExtraText || null,
          terms_cancellation_policy: termsCancellationPolicy || null,
          terms_no_show_policy: termsNoShowPolicy || null,
          terms_event_policy: termsEventPolicy || null,
          terms_support_text: termsSupportText || null,
          marketing_consent_enabled: marketingConsentEnabled,
          marketing_consent_text: marketingConsentText || null,
        };

        const { error: legalError } = await (supabase as any)
          .from("restaurant_legal_settings")
          .upsert(legalPayload, { onConflict: "restaurant_id" } as any);

        if (legalError) throw legalError;
      } catch (legalErr: any) {
        console.error("Errore salvataggio impostazioni legali:", legalErr);
        throw new Error(
          legalErr?.message || "Errore salvataggio impostazioni legali",
        );
      }

      showMessage("Impostazioni salvate", "success");
      setCompletedSteps((prev) => new Set([...prev, currentStep]));
    } catch (err: any) {
      console.error("Errore salvataggio:", err);
      showMessage(err?.message || "Errore salvataggio", "error");
    } finally {
      setSaving(false);
    }
  }, [
    restaurant?.id,
    name,
    slug,
    phone,
    email,
    address,
    city,
    country,
    timezone,
    globalCapacity,
    capacityPerSlot,
    slotStepMinutes,
    publicEnabled,
    operatingHours,
    closedWeekdays,
    logoUrl,
    coverUrl,
    telegramUserId,
    publicPlaceType,
    publicTagline,
    publicDisplayName,
    legalBusinessName,
    legalAddress,
    legalCity,
    legalPostalCode,
    legalCountry,
    legalEmail,
    legalPhone,
    privacyContactEmail,
    privacyRetentionReservations,
    privacyRetentionInquiries,
    privacyExtraText,
    termsCancellationPolicy,
    termsNoShowPolicy,
    termsEventPolicy,
    termsSupportText,
    marketingConsentEnabled,
    marketingConsentText,
    currentStep,
  ]);

  // ─────────────────────────────────────────────────────
  // EFFECTS - Initial load + step loaders
  // ─────────────────────────────────────────────────────

  useEffect(() => {
    if (!restaurantId) {
      // Nessun ristorante selezionato (ancora). Evita spinner infinito.
      setLoading(false);
      return;
    }

    // Evita doppio fetch in React 18 StrictMode (dev)
    if (didLoadRef.current && lastRestaurantIdRef.current === restaurantId)
      return;

    didLoadRef.current = true;
    lastRestaurantIdRef.current = restaurantId;
    void fetchRestaurant();
  }, [restaurantId, fetchRestaurant]);

  useEffect(() => {
    if (!restaurant?.id) return;
    if (currentStep === "team" || currentStep === "conferma") {
      void loadTeam();
      void loadInvites();
    }
  }, [currentStep, restaurant?.id, loadTeam, loadInvites]);

  useEffect(() => {
    if (!restaurant?.id) return;
    if (currentStep === "aree") {
      void fetchAreas();
    }
  }, [currentStep, restaurant?.id, fetchAreas]);

  // ─────────────────────────────────────────────────────
  // RENDER GUARDS
  // ─────────────────────────────────────────────────────

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-950">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-cyan-400 mx-auto mb-4"></div>
          <p className="text-slate-300">Caricamento impostazioni...</p>
        </div>
      </div>
    );
  }

  if (!restaurant) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-950">
        <div className="text-center text-slate-300">
          ⚠️ Ristorante non trovato
        </div>
      </div>
    );
  }

  const isFieldFilled = (value: any): boolean => {
    if (typeof value === "string") return value.trim().length > 0;
    if (typeof value === "number") return value > 0;
    return !!value;
  };

  // ─────────────────────────────────────────────────────
  // RENDER
  // ─────────────────────────────────────────────────────
    return (
    <div className="min-h-screen text-slate-100 bg-slate-950 [background:radial-gradient(1200px_circle_at_15%_0%,rgba(34,211,238,0.10),transparent_55%),radial-gradient(900px_circle_at_85%_20%,rgba(16,185,129,0.08),transparent_55%),radial-gradient(800px_circle_at_50%_100%,rgba(59,130,246,0.06),transparent_60%)]">
      {/* HEADER */}
      <div className="border-b border-white/10 bg-gradient-to-b from-slate-950 via-slate-900 to-slate-950 px-6 py-6 backdrop-blur supports-[backdrop-filter]:bg-slate-950/70">
        <div className="mx-auto max-w-7xl">
          <div className="flex items-start justify-between gap-4">
            <div>
              <h1 className="text-4xl font-bold text-white flex items-center gap-3">
                <Settings className="w-8 h-8 text-cyan-400" />
                Impostazioni
              </h1>
              <p className="mt-1 text-sm text-slate-300">
                Wizard pulito: poche cose per pagina, zero confusione.
              </p>
            </div>

            <div className="flex items-center gap-3">
              {publicEnabled ? (
                <button className="inline-flex items-center gap-2 rounded-xl bg-emerald-600/20 px-4 py-2 text-sm font-semibold text-emerald-300 border border-emerald-500/40">
                  ✓ Pagina pubblica attiva
                </button>
              ) : (
                <button className="inline-flex items-center gap-2 rounded-xl bg-slate-600/20 px-4 py-2 text-sm font-semibold text-slate-300 border border-slate-500/40">
                  ⊘ Pagina pubblica disattiva
                </button>
              )}

              {publicEnabled && publicPageUrl ? (
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => void copyToClipboard(publicPageUrl)}
                    className="inline-flex items-center gap-2 rounded-xl border border-white/10 bg-white/[0.03] px-3 py-2 text-sm font-semibold text-slate-200 hover:bg-white/[0.06] transition"
                    title="Copia link pagina pubblica"
                  >
                    <Copy className="w-4 h-4" />
                    Copia link
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      window.open(
                        publicPageUrl,
                        "_blank",
                        "noopener,noreferrer",
                      )
                    }
                    className="inline-flex items-center gap-2 rounded-xl border border-white/10 bg-white/[0.03] px-3 py-2 text-sm font-semibold text-slate-200 hover:bg-white/[0.06] transition"
                    title="Apri pagina pubblica"
                  >
                    <Link2 className="w-4 h-4" />
                    Apri
                  </button>
                </div>
              ) : null}
              <button
                type="button"
                onClick={() => void handleSave()}
                disabled={saving}
                className="inline-flex items-center gap-2 rounded-xl bg-cyan-600 px-4 py-2 text-sm font-semibold text-white hover:bg-cyan-700 disabled:opacity-50 transition"
              >
                <Check
                  className={saving ? "animate-spin w-4 h-4" : "w-4 h-4"}
                />
                {saving ? "Salvataggio..." : "Salva"}
              </button>
            </div>
          </div>

          {/* PROGRESS BAR */}
          <div className="mt-4">
            <div className="h-1.5 rounded-full bg-slate-800 overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-cyan-500 to-emerald-500 transition-all duration-300"
                style={{ width: `${stepProgress}%` }}
              ></div>
            </div>
          </div>

          {/* STEP TABS */}
          <div className="mt-4 flex flex-wrap gap-2">
            {STEPS.map((step) => (
              <button
                key={step}
                onClick={() => goToStep(step)}
                className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold transition ${
                  currentStep === step
                    ? "bg-cyan-600 text-white shadow-lg shadow-cyan-500/20"
                    : completedSteps.has(step)
                      ? "bg-emerald-600/30 text-emerald-200 border border-emerald-500/40"
                      : "bg-slate-700/40 text-slate-300 border border-slate-600/40 hover:bg-slate-700/60"
                }`}
              >
                {completedSteps.has(step) && <Check className="w-4 h-4" />}
                {step === currentStep && <Zap className="w-4 h-4" />}
                {STEP_LABELS[step]}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* MESSAGE */}
      {message.text && (
        <div
          className={`border-b px-6 py-3 text-sm font-semibold ${
            message.type === "success"
              ? "border-emerald-500/40 bg-emerald-950/20 text-emerald-200"
              : "border-rose-500/40 bg-rose-950/20 text-rose-200"
          }`}
        >
          {message.text}
        </div>
      )}

      {/* CONTENT */}
      <div className="mx-auto max-w-7xl px-6 py-8">
        {/* STEP: GENERALE */}
        {currentStep === "generale" && (
          <div className="space-y-6">
            <div className="rounded-3xl border border-white/10 bg-white/[0.03] p-6">
              <h2 className="text-xl font-bold mb-6 text-cyan-200">
                Dati generali
              </h2>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-semibold mb-2">
                    Nome ristorante
                  </label>
                  <input
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Es. La Bella Pizzeria"
                    className="w-full px-4 py-2 bg-white/5 border border-white/15 rounded-lg focus:outline-none focus:ring-2 focus:ring-cyan-400"
                  />
                </div>

                <div>
                  <label className="block text-sm font-semibold mb-2">
                    Slug (URL)
                  </label>
                  <input
                    value={slug}
                    onChange={(e) => setSlug(e.target.value.toLowerCase())}
                    placeholder="es. la-bella-pizzeria"
                    className="w-full px-4 py-2 bg-white/5 border border-white/15 rounded-lg focus:outline-none focus:ring-2 focus:ring-cyan-400"
                  />
                </div>

                <div>
                  <label className="block text-sm font-semibold mb-2">
                    Email
                  </label>
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="info@ristorante.it"
                    className="w-full px-4 py-2 bg-white/5 border border-white/15 rounded-lg focus:outline-none focus:ring-2 focus:ring-cyan-400"
                  />
                </div>

                <div>
                  <label className="block text-sm font-semibold mb-2">
                    Telefono
                  </label>
                  <input
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="+39 123 456 7890"
                    className="w-full px-4 py-2 bg-white/5 border border-white/15 rounded-lg focus:outline-none focus:ring-2 focus:ring-cyan-400"
                  />
                </div>

                <div className="md:col-span-2">
                  <label className="block text-sm font-semibold mb-2">
                    Indirizzo
                  </label>
                  <input
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                    placeholder="Via Roma 123"
                    className="w-full px-4 py-2 bg-white/5 border border-white/15 rounded-lg focus:outline-none focus:ring-2 focus:ring-cyan-400"
                  />
                </div>

                <div>
                  <label className="block text-sm font-semibold mb-2">
                    Città
                  </label>
                  <input
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    placeholder="Es. Milano"
                    className="w-full px-4 py-2 bg-white/5 border border-white/15 rounded-lg focus:outline-none focus:ring-2 focus:ring-cyan-400"
                  />
                </div>

                <div>
                  <label className="block text-sm font-semibold mb-2">
                    Paese
                  </label>
                  <input
                    value={country}
                    onChange={(e) => setCountry(e.target.value)}
                    placeholder="Es. Italia"
                    className="w-full px-4 py-2 bg-white/5 border border-white/15 rounded-lg focus:outline-none focus:ring-2 focus:ring-cyan-400"
                  />
                </div>

                <div>
                  <label className="block text-sm font-semibold mb-2">
                    Fuso orario
                  </label>
                  <select
                    value={timezone}
                    onChange={(e) => setTimezone(e.target.value)}
                    className="w-full px-4 py-2 bg-white/5 border border-white/15 rounded-lg focus:outline-none focus:ring-2 focus:ring-cyan-400"
                    style={{ colorScheme: "dark" }}
                  >
                    <option value="Europe/Rome">Europe/Rome (CET)</option>
                    <option value="Europe/London">Europe/London (GMT)</option>
                    <option value="Europe/Paris">Europe/Paris (CET)</option>
                    <option value="America/New_York">
                      America/New_York (EST)
                    </option>
                  </select>
                </div>
              </div>

              <div className="mt-6 grid grid-cols-1 md:grid-cols-4 gap-4 border-t border-white/10 pt-6">
                <div>
                  <label className="block text-sm font-semibold mb-2">
                    Capienza globale
                  </label>
                  <input
                    type="number"
                    value={globalCapacity}
                    onChange={(e) =>
                      setGlobalCapacity(safeInt(e.target.value, 200, 1, 5000))
                    }
                    className="w-full px-4 py-2 bg-white/5 border border-white/15 rounded-lg focus:outline-none focus:ring-2 focus:ring-cyan-400"
                  />
                  <p className="text-xs text-slate-400 mt-1">
                    {globalCapacity} pax
                  </p>
                </div>

                <div>
                  <label className="block text-sm font-semibold mb-2">
                    Capienza per slot
                  </label>
                  <input
                    type="number"
                    value={capacityPerSlot}
                    onChange={(e) =>
                      setCapacityPerSlot(
                        Math.min(
                          globalCapacity,
                          safeInt(e.target.value, 200, 1, 5000),
                        ),
                      )
                    }
                    className="w-full px-4 py-2 bg-white/5 border border-white/15 rounded-lg focus:outline-none focus:ring-2 focus:ring-cyan-400"
                  />
                  <p className="text-xs text-slate-400 mt-1">
                    {capacityPerSlot} pax{" "}
                    {capacityPerSlot > globalCapacity ? "(> globale)" : ""}
                  </p>
                </div>

                <div>
                  <label className="block text-sm font-semibold mb-2">
                    Step slot (minuti)
                  </label>
                  <input
                    type="number"
                    value={slotStepMinutes}
                    onChange={(e) =>
                      setSlotStepMinutes(safeInt(e.target.value, 15, 5, 120))
                    }
                    className="w-full px-4 py-2 bg-white/5 border border-white/15 rounded-lg focus:outline-none focus:ring-2 focus:ring-cyan-400"
                  />
                  <p className="text-xs text-slate-400 mt-1">Min 5, max 120</p>
                </div>

                <div>
                  <label className="block text-sm font-semibold mb-2">
                    Fasce orarie
                  </label>
                  <div className="text-2xl font-bold text-cyan-400">
                    {Object.keys(operatingHours).length}
                  </div>
                  <p className="text-xs text-slate-400 mt-1">
                    giorni configurati
                  </p>
                </div>
              </div>

              <div className="mt-6 border-t border-white/10 pt-6">
                <label className="flex items-center gap-3 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={publicEnabled}
                    onChange={(e) => setPublicEnabled(e.target.checked)}
                    className="w-5 h-5 rounded bg-white/10 border-white/20 accent-cyan-400"
                  />
                  <span className="text-sm font-semibold">
                    Abilita pagina pubblica (/r/{slug || "slug"})
                  </span>
                </label>
                <p className="text-xs text-slate-400 mt-2">
                  Se attiva, il ristorante sarà raggiungibile pubblicamente via
                  link.
                </p>
                {publicEnabled ? (
                  <div className="mt-6 rounded-2xl border border-white/10 bg-black/20 p-5">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <div className="text-sm font-semibold text-cyan-200">
                          Pagina pubblica · Intestazione
                        </div>
                        <div className="mt-1 text-xs text-slate-400 leading-relaxed">
                          Questi testi compaiono nella pagina{" "}
                          <span className="text-slate-200 font-semibold">
                            /r/{slug || "slug"}
                          </span>
                          . Se lasci vuoto, WePAX usa un fallback elegante.
                        </div>
                      </div>
                    </div>

                    <div className="mt-4 grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div>
                        <label className="block text-sm font-semibold mb-2">
                          Nome pubblico
                        </label>
                        <input
                          value={publicDisplayName}
                          onChange={(e) => setPublicDisplayName(e.target.value)}
                          placeholder={name ? name : "Es. Solstitium"}
                          className="w-full px-4 py-2 bg-white/5 border border-white/15 rounded-lg focus:outline-none focus:ring-2 focus:ring-cyan-400"
                        />
                        <p className="text-xs text-slate-400 mt-2">
                          Se vuoto, usa “Nome ristorante”.
                        </p>
                      </div>

                      <div>
                        <label className="block text-sm font-semibold mb-2">
                          Categoria breve
                        </label>
                        <input
                          value={publicPlaceType}
                          onChange={(e) => setPublicPlaceType(e.target.value)}
                          placeholder="Es. RISTORANTE & PIZZERIA"
                          className="w-full px-4 py-2 bg-white/5 border border-white/15 rounded-lg focus:outline-none focus:ring-2 focus:ring-cyan-400"
                        />
                        <p className="text-xs text-slate-400 mt-2">
                          Linea piccola sotto al nome (opzionale).
                        </p>
                      </div>

                      <div className="md:col-span-2">
                        <label className="block text-sm font-semibold mb-2">
                          Nota / Tagline
                        </label>
                        <input
                          value={publicTagline}
                          onChange={(e) => setPublicTagline(e.target.value)}
                          placeholder="Es. Chiuso il Lunedì, da Martedì a Domenica 18–24"
                          className="w-full px-4 py-2 bg-white/5 border border-white/15 rounded-lg focus:outline-none focus:ring-2 focus:ring-cyan-400"
                        />
                        <p className="text-xs text-slate-400 mt-2">
                          Testo “umano”: orari, chiusure, eventi (opzionale).
                        </p>
                      </div>
                    </div>

                    {/* Preview header (leggera, pulita) */}
                    <div className="mt-5 rounded-2xl border border-white/10 bg-white/[0.03] p-4">
                      <div className="flex items-center gap-4">
                        <div className="h-16 w-16 rounded-2xl border border-white/10 bg-black/20 p-2 flex items-center justify-center overflow-hidden">
                          {logoUrl ? (
                            <Image
                              src={logoUrl}
                              alt="Logo"
                              width={64}
                              height={64}
                              sizes="64px"
                              className="h-full w-full object-contain"
                              unoptimized
                            />
                          ) : (
                            <div className="text-xs text-slate-500 text-center leading-tight px-1">
                              Logo
                            </div>
                          )}
                        </div>

                        <div className="min-w-0">
                          <div className="text-lg font-extrabold text-white leading-tight truncate">
                            {(publicDisplayName || name || "Ristorante").trim()}
                          </div>

                          {(publicPlaceType || "").trim() ? (
                            <div className="mt-0.5 text-[11px] tracking-wide text-slate-300/80 uppercase">
                              {publicPlaceType.trim()}
                            </div>
                          ) : null}

                          {(publicTagline || "").trim() ? (
                            <div className="mt-1 text-sm text-slate-300/90">
                              {publicTagline.trim()}
                            </div>
                          ) : (
                            <div className="mt-1 text-sm text-slate-400">
                              (Nessuna nota impostata)
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>
                ) : null}
              </div>
            </div>
          </div>
        )}

        {/* STEP: ORARI */}
        {currentStep === "orari" && (
          <div className="space-y-6">
            <div className="rounded-3xl border border-white/10 bg-white/[0.03] p-6">
              <h2 className="text-xl font-bold mb-6 text-cyan-200 flex items-center gap-2">
                <Clock className="w-5 h-5" />
                Fasce Orarie
              </h2>

              <div className="mb-8 p-4 rounded-2xl border border-white/10 bg-white/[0.02]">
                <h3 className="font-semibold mb-4 text-sm">
                  Chiusura settimanale
                </h3>
                <div className="grid grid-cols-2 md:grid-cols-7 gap-2">
                  {DAYS.map((day, idx) => (
                    <label
                      key={day}
                      className="flex items-center gap-2 cursor-pointer"
                    >
                      <input
                        type="checkbox"
                        checked={closedWeekdays.includes(idx)}
                        onChange={() => toggleClosedDay(idx)}
                        className="w-4 h-4 rounded bg-white/10 border-white/20 accent-rose-400"
                      />
                      <span className="text-xs">{DAY_LABELS[day]}</span>
                    </label>
                  ))}
                </div>
              </div>

              <div className="space-y-4">
                {DAYS.map((day) => {
                  const isClosedWeekday = closedWeekdays.includes(
                    DAYS.indexOf(day),
                  );
                  const windows = operatingHours[day] || [];

                  return (
                    <div
                      key={day}
                      className="p-4 rounded-2xl border border-white/10 bg-white/[0.02]"
                    >
                      <button
                        type="button"
                        onClick={() =>
                          setSelectedDay(selectedDay === day ? null : day)
                        }
                        className="w-full text-left flex items-center justify-between font-semibold text-sm hover:text-cyan-300 transition"
                      >
                        <span>
                          {isClosedWeekday ? "🔴" : "🟢"} {DAY_LABELS[day]}
                        </span>
                        <ChevronDown
                          className={`w-4 h-4 transition ${selectedDay === day ? "rotate-180" : ""}`}
                        />
                      </button>

                      {selectedDay === day && !isClosedWeekday && (
                        <div className="mt-4 space-y-4 border-t border-white/10 pt-4">
                          {windows.map((w, idx) => (
                            <div
                              key={idx}
                              className="flex items-center gap-2 text-xs"
                            >
                              <span className="font-mono bg-white/5 px-2 py-1 rounded">
                                {w.start} - {w.end}
                              </span>
                              {w.cap ? (
                                <span className="bg-emerald-600/30 text-emerald-200 px-2 py-1 rounded border border-emerald-500/40">
                                  Max: {w.cap}
                                </span>
                              ) : null}
                              <button
                                type="button"
                                onClick={() => removeWindow(day, idx)}
                                className="ml-auto text-rose-400 hover:text-rose-300"
                              >
                                ✕
                              </button>
                            </div>
                          ))}

                          <div className="grid grid-cols-3 gap-2 pt-3 border-t border-white/10">
                            <input
                              type="time"
                              value={newWindow.start}
                              onChange={(e) =>
                                setNewWindow({
                                  ...newWindow,
                                  start: e.target.value,
                                })
                              }
                              className="px-2 py-1 bg-white/5 border border-white/15 rounded text-xs"
                              style={{ colorScheme: "dark" }}
                            />
                            <input
                              type="time"
                              value={newWindow.end}
                              onChange={(e) =>
                                setNewWindow({
                                  ...newWindow,
                                  end: e.target.value,
                                })
                              }
                              className="px-2 py-1 bg-white/5 border border-white/15 rounded text-xs"
                              style={{ colorScheme: "dark" }}
                            />
                            <button
                              type="button"
                              onClick={() => addWindow()}
                              className="px-3 py-1 bg-cyan-600 text-white rounded text-xs font-semibold hover:bg-cyan-700 transition"
                            >
                              Aggiungi
                            </button>
                          </div>

                          <div className="mt-2">
                            <label className="text-xs font-semibold flex items-center gap-2">
                              <input
                                type="checkbox"
                                checked={newWindow.cap !== null}
                                onChange={(e) =>
                                  setNewWindow({
                                    ...newWindow,
                                    cap: e.target.checked
                                      ? globalCapacity
                                      : null,
                                  })
                                }
                                className="w-3 h-3 rounded bg-white/10 border-white/20 accent-emerald-400"
                              />
                              Capienza custom
                            </label>
                            {newWindow.cap !== null && (
                              <input
                                type="number"
                                value={newWindow.cap}
                                onChange={(e) =>
                                  setNewWindow({
                                    ...newWindow,
                                    cap: safeInt(
                                      e.target.value,
                                      globalCapacity,
                                      1,
                                      5000,
                                    ),
                                  })
                                }
                                className="w-full mt-1 px-2 py-1 bg-white/5 border border-white/15 rounded text-xs"
                              />
                            )}
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>

              <div className="mt-6 text-xs text-slate-400 border-t border-white/10 pt-4">
                Tip: per includere 21:00, metti fine 21:15.
              </div>
            </div>
          </div>
        )}

        {/* STEP: AREE */}
        {currentStep === "aree" && (
          <div className="space-y-6">
            <div className="rounded-3xl border border-white/10 bg-white/[0.03] p-6">
              <div className="mb-6">
                <h2 className="text-xl font-extrabold text-white">
                  Aree & Tavoli
                </h2>
                <p className="text-sm text-white/55 mt-1">
                  Crea aree e assegna numeri liberi (22, 30, 999...) e nomi
                  (VIP-1, Direzione...).
                </p>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                {/* FORM */}
                <div className="lg:col-span-1">
                  <div className="rounded-[22px] border border-white/10 bg-black/20 p-5 sticky top-6 shadow-2xl">
                    <div className="flex items-center justify-between mb-4">
                      <h3 className="text-base font-extrabold text-white flex items-center gap-2">
                        <Plus className="w-4 h-4 text-primary-200" />
                        {editingAreaId ? "Modifica Area" : "Nuova Area"}
                      </h3>

                      {editingAreaId ? (
                        <button
                          type="button"
                          onClick={() => {
                            setEditingAreaId(null);
                            setEditingAreaName("");
                            setEditingTables([]);
                          }}
                          className="p-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-white/80 transition-all"
                          title="Chiudi"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      ) : null}
                    </div>

                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        if (editingAreaId) void saveAreaEdit();
                        else void addArea();
                      }}
                      className="space-y-4"
                    >
                      {/* Nome Area */}
                      <div>
                        <label className="block text-sm font-semibold text-primary-200 mb-2">
                          Nome Area *
                        </label>
                        <input
                          type="text"
                          value={editingAreaId ? editingAreaName : areaName}
                          onChange={(e) => {
                            if (editingAreaId)
                              setEditingAreaName(e.target.value);
                            else setAreaName(e.target.value);
                          }}
                          placeholder="es. Sala Principale, Terrazza, Lounge..."
                          className="w-full px-4 py-3 bg-white/5 border border-white/10 rounded-2xl text-white placeholder-white/30 focus:border-primary-500 focus:bg-white/10 outline-none transition-all"
                        />
                      </div>

                      {/* Tavoli */}
                      <div>
                        <div className="flex items-center justify-between mb-3">
                          <label className="text-sm font-semibold text-white">
                            Tavoli (
                            {(editingAreaId ? editingTables : newTables).length}
                            )
                          </label>

                          <button
                            type="button"
                            onClick={() =>
                              editingAreaId ? addTable() : addNewTable()
                            }
                            className="text-xs px-3 py-2 rounded-xl bg-white/10 hover:bg-white/15 border border-white/15 text-white font-semibold transition-all"
                          >
                            + Aggiungi tavolo
                          </button>
                        </div>

                        <div className="space-y-2 max-h-80 overflow-y-auto pr-1">
                          {(editingAreaId ? editingTables : newTables).map(
                            (t, idx) => (
                              <div key={idx} className="flex gap-2 items-end">
                                {/* Label */}
                                <div className="flex-1">
                                  <label className="block text-[11px] text-white/50 mb-1">
                                    Nome
                                  </label>
                                  <input
                                    type="text"
                                    placeholder="VIP-1 / Direzione / Fronte Bar 22..."
                                    value={t.table_label || ""}
                                    onChange={(e) => {
                                      const v = e.target.value;
                                      if (editingAreaId) {
                                        setEditingTables((prev) => {
                                          const next = [...prev];
                                          next[idx] = {
                                            ...next[idx],
                                            table_label: v,
                                          };
                                          return next;
                                        });
                                      } else {
                                        updateNewTable(idx, { table_label: v });
                                      }
                                    }}
                                    className="w-full px-3 py-2 bg-white/5 border border-white/10 rounded-xl text-white text-sm placeholder-white/30 focus:border-primary-500 focus:bg-white/10 outline-none transition-all"
                                  />
                                </div>

                                {/* Number */}
                                <div className="w-24">
                                  <label className="block text-[11px] text-white/50 mb-1">
                                    Numero
                                  </label>
                                  <div className="relative">
                                    <Hash className="w-4 h-4 text-white/30 absolute left-2 top-2.5" />
                                    <input
                                      type="number"
                                      min="1"
                                      max="9999"
                                      placeholder="22"
                                      value={t.table_number ?? ""}
                                      onChange={(e) => {
                                        const v =
                                          e.target.value === ""
                                            ? null
                                            : parseInt(e.target.value, 10);
                                        if (editingAreaId) {
                                          setEditingTables((prev) => {
                                            const next = [...prev];
                                            next[idx] = {
                                              ...next[idx],
                                              table_number: Number.isFinite(
                                                v as any,
                                              )
                                                ? (v as any)
                                                : null,
                                            };
                                            return next;
                                          });
                                        } else {
                                          updateNewTable(idx, {
                                            table_number: Number.isFinite(
                                              v as any,
                                            )
                                              ? (v as any)
                                              : null,
                                          });
                                        }
                                      }}
                                      className="w-full pl-8 pr-2 py-2 bg-white/5 border border-white/10 rounded-xl text-white text-sm focus:border-primary-500 focus:bg-white/10 outline-none transition-all"
                                    />
                                  </div>
                                </div>

                                {/* Cap */}
                                <div className="w-20">
                                  <label className="block text-[11px] text-white/50 mb-1">
                                    Cap
                                  </label>
                                  <input
                                    type="number"
                                    min="1"
                                    max="50"
                                    placeholder="4"
                                    value={safeInt(
                                      (t as any)?.capacity,
                                      4,
                                      1,
                                      100,
                                    )}
                                    onChange={(e) => {
                                      const v =
                                        parseInt(e.target.value, 10) || 1;
                                      if (editingAreaId) {
                                        setEditingTables((prev) => {
                                          const next = [...prev];
                                          next[idx] = {
                                            ...next[idx],
                                            capacity: v,
                                          };
                                          return next;
                                        });
                                      } else {
                                        updateNewTable(idx, { capacity: v });
                                      }
                                    }}
                                    className="w-full px-2 py-2 bg-white/5 border border-white/10 rounded-xl text-white text-sm focus:border-primary-500 focus:bg-white/10 outline-none transition-all"
                                  />
                                </div>

                                {/* Remove */}
                                <button
                                  type="button"
                                  onClick={() =>
                                    editingAreaId
                                      ? deleteTable(idx)
                                      : deleteNewTable(idx)
                                  }
                                  className="p-2 rounded-xl bg-red-500/10 hover:bg-red-500/20 border border-red-500/20 text-red-200 transition-all"
                                  title="Rimuovi tavolo"
                                >
                                  <X className="w-4 h-4" />
                                </button>
                              </div>
                            ),
                          )}

                          {(editingAreaId ? editingTables : newTables)
                            .length === 0 ? (
                            <div className="rounded-2xl border border-white/10 bg-white/5 p-6 text-center text-white/50">
                              Nessun tavolo. Premi “Aggiungi tavolo”.
                            </div>
                          ) : null}
                        </div>

                        <p className="text-[11px] text-white/40 mt-3">
                          Il{" "}
                          <span className="text-white/70 font-semibold">
                            Numero
                          </span>{" "}
                          è unico nel ristorante (es. 22, 30, 999). Il{" "}
                          <span className="text-white/70 font-semibold">
                            Nome
                          </span>{" "}
                          è libero (VIP-1, Direzione…).
                        </p>
                      </div>

                      {/* Buttons */}
                      <div className="flex gap-2 pt-2">
                        <button
                          type="submit"
                          disabled={loadingArea}
                          className="flex-1 px-4 py-3 rounded-2xl bg-gradient-to-r from-primary-600 to-primary-700 hover:from-primary-500 hover:to-primary-600 text-white font-extrabold transition-all disabled:opacity-50 disabled:cursor-not-allowed"
                        >
                          {editingAreaId ? "Aggiorna" : "Crea"}
                        </button>

                        {editingAreaId ? (
                          <button
                            type="button"
                            onClick={() => {
                              setEditingAreaId(null);
                              setEditingAreaName("");
                              setEditingTables([]);
                            }}
                            className="flex-1 px-4 py-3 rounded-2xl bg-white/10 hover:bg-white/15 border border-white/15 text-white font-semibold transition-all"
                          >
                            Annulla
                          </button>
                        ) : null}
                      </div>
                    </form>
                  </div>
                </div>

                {/* LISTA AREE */}
                <div className="lg:col-span-2">
                  <div className="space-y-3">
                    {areas.length === 0 ? (
                      <div className="bg-white/5 border border-white/10 rounded-[22px] p-10 text-center">
                        <p className="text-white/60 font-semibold">
                          Nessuna area creata. Crea la prima area! ➕
                        </p>
                      </div>
                    ) : (
                      areas.map((area) => {
                        const sortedTables = (area.tables || [])
                          .slice()
                          .sort((a, b) => {
                            const na = (a as any)?.table_number ?? 999999;
                            const nb = (b as any)?.table_number ?? 999999;
                            if (na !== nb) return na - nb;
                            return String(
                              (a as any)?.table_label || "",
                            ).localeCompare(
                              String((b as any)?.table_label || ""),
                            );
                          });

                        return (
                          <div
                            key={area.id}
                            className="bg-white/5 border border-white/10 rounded-[22px] p-6 hover:border-white/20 transition-all shadow-2xl"
                          >
                            {/* Header area */}
                            <div className="flex items-center justify-between mb-4">
                              <div className="flex-1 min-w-0">
                                <h3 className="text-lg font-extrabold text-white truncate">
                                  {area.name}
                                </h3>
                                <p className="text-sm text-white/60">
                                  🪑 {area.tables?.length || 0} tavoli
                                </p>
                              </div>

                              <div className="flex gap-2">
                                <button
                                  type="button"
                                  onClick={() => startEditArea(area)}
                                  className="p-2 rounded-xl bg-sky-500/10 hover:bg-sky-500/20 border border-sky-500/20 text-sky-200 transition-all"
                                  title="Modifica"
                                >
                                  <Edit2 className="w-5 h-5" />
                                </button>

                                <button
                                  type="button"
                                  onClick={() => deleteArea(area.id)}
                                  className="p-2 rounded-xl bg-red-500/10 hover:bg-red-500/20 border border-red-500/20 text-red-200 transition-all"
                                  title="Elimina"
                                >
                                  <Trash2 className="w-5 h-5" />
                                </button>
                              </div>
                            </div>

                            {/* Lista tavoli */}
                            {sortedTables.length > 0 ? (
                              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                                {sortedTables.map((table, idx) => (
                                  <div
                                    key={idx}
                                    className="bg-neutral-950/30 border border-white/10 rounded-2xl p-3"
                                  >
                                    <div className="flex items-center justify-between gap-2">
                                      <p className="text-base font-extrabold text-white truncate">
                                        {String(
                                          (table as any)?.table_label || "",
                                        )}
                                      </p>
                                      {(table as any)?.table_number ? (
                                        <span className="text-[11px] px-2 py-1 rounded-full bg-white/5 border border-white/10 text-white/80 font-semibold">
                                          #{(table as any)?.table_number}
                                        </span>
                                      ) : null}
                                    </div>
                                    <p className="text-xs text-white/50 mt-1">
                                      {safeInt(
                                        (table as any)?.capacity,
                                        4,
                                        1,
                                        100,
                                      )}{" "}
                                      coperti
                                    </p>
                                  </div>
                                ))}
                              </div>
                            ) : (
                              <div className="rounded-2xl border border-white/10 bg-white/5 p-5 text-center text-white/50">
                                Nessun tavolo in quest’area.
                              </div>
                            )}
                          </div>
                        );
                      })
                    )}
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {currentStep === "branding" && (
          <div className="space-y-6">
            <div className="rounded-3xl border border-white/10 bg-white/[0.03] p-6">
              <h2 className="text-xl font-bold mb-6 text-cyan-200 flex items-center gap-2">
                <ImageIcon className="w-5 h-5" />
                Logo e Copertina
              </h2>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-8">
                <div>
                  <label className="block text-sm font-semibold mb-3">
                    Logo
                  </label>
                  <div className="relative">
                    {logoPreview && (
                      <Image
                        src={logoPreview}
                        alt="Logo preview"
                        width={1200}
                        height={384}
                        sizes="(max-width: 768px) 100vw, 50vw"
                        className="w-full h-32 object-cover rounded-lg border border-white/10 mb-2"
                        unoptimized
                      />
                    )}
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      disabled={uploadingLogo}
                      className="w-full px-4 py-2 bg-cyan-600 text-white rounded-lg font-semibold hover:bg-cyan-700 disabled:opacity-50 transition flex items-center justify-center gap-2"
                    >
                      {uploadingLogo ? (
                        <>
                          <div className="animate-spin h-4 w-4 border-2 border-white border-t-transparent rounded-full"></div>
                          Caricamento...
                        </>
                      ) : (
                        <>
                          <Plus className="w-4 h-4" />
                          Carica logo
                        </>
                      )}
                    </button>
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept="image/*"
                      onChange={handleLogoFileSelect}
                      className="hidden"
                    />
                  </div>
                  <p className="text-xs text-slate-400 mt-2">
                    PNG/WEBP consigliato
                  </p>
                </div>

                <div>
                  <label className="block text-sm font-semibold mb-3">
                    Copertina
                  </label>
                  <div className="relative">
                    {coverPreview && (
                      <Image
                        src={coverPreview}
                        alt="Cover preview"
                        width={1200}
                        height={384}
                        sizes="(max-width: 768px) 100vw, 50vw"
                        className="w-full h-32 object-cover rounded-lg border border-white/10 mb-2"
                        unoptimized
                      />
                    )}
                    <button
                      type="button"
                      onClick={() => coverInputRef.current?.click()}
                      disabled={uploadingCover}
                      className="w-full px-4 py-2 bg-cyan-600 text-white rounded-lg font-semibold hover:bg-cyan-700 disabled:opacity-50 transition flex items-center justify-center gap-2"
                    >
                      {uploadingCover ? (
                        <>
                          <div className="animate-spin h-4 w-4 border-2 border-white border-t-transparent rounded-full"></div>
                          Caricamento...
                        </>
                      ) : (
                        <>
                          <Plus className="w-4 h-4" />
                          Carica copertina
                        </>
                      )}
                    </button>
                    <input
                      ref={coverInputRef}
                      type="file"
                      accept="image/*"
                      onChange={handleCoverFileSelect}
                      className="hidden"
                    />
                  </div>
                  <p className="text-xs text-slate-400 mt-2">
                    Immagine orizzontale consigliata
                  </p>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* STEP: TEAM */}
        {currentStep === "team" && (
          <div className="space-y-4">
            <div className="rounded-3xl border border-white/10 bg-white/[0.03] p-6">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h2 className="text-lg font-semibold text-slate-100 flex items-center gap-2">
                    <Users className="w-5 h-5 text-cyan-200" />
                    Team, Ruoli & Inviti
                  </h2>
                  <p className="mt-1 text-sm text-slate-400">
                    Campi chiari: <b>Nome</b>, <b>Email</b>, <b>Ruolo</b>,{" "}
                    <b>Telefono WhatsApp</b>, <b>Telegram Chat ID</b>.
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      void loadTeam();
                      void loadInvites();
                    }}
                    className="inline-flex items-center gap-2 rounded-2xl border border-white/10 bg-white/[0.03] px-4 py-2 text-sm font-semibold text-slate-200 hover:bg-white/[0.06] transition"
                  >
                    <RefreshCw
                      className={
                        teamLoading || invitesLoading
                          ? "w-4 h-4 animate-spin"
                          : "w-4 h-4"
                      }
                    />
                    Aggiorna
                  </button>
                </div>
              </div>

              {teamError ? (
                <div className="mt-4 rounded-2xl border border-rose-400/40 bg-rose-950/20 p-3 text-sm text-rose-100">
                  {teamError}
                </div>
              ) : null}

              {!membersHasFullNameCol ? (
                <div className="mt-4 rounded-2xl border border-amber-400/40 bg-amber-950/10 p-3 text-sm text-amber-100">
                  Nota: la colonna{" "}
                  <code className="bg-white/10 px-2 py-0.5 rounded">
                    full_name
                  </code>{" "}
                  non esiste su <b>restaurant_members</b>. Esegui lo SQL.
                </div>
              ) : null}

              {!invitesAvailable ? (
                <div className="mt-4 rounded-2xl border border-amber-400/40 bg-amber-950/10 p-3 text-sm text-amber-100">
                  Nota: tabella inviti non disponibile. Esegui lo SQL per{" "}
                  <b>restaurant_member_invites</b> per inviti WhatsApp/Telegram.
                </div>
              ) : null}

              {/* ADD MEMBER / INVITE FORM */}
              <div className="mt-5 rounded-2xl border border-white/10 bg-black/20 p-4">
                <div className="text-sm font-semibold text-slate-100">
                  Aggiungi membro (se registrato) o crea invito (se non
                  registrato)
                </div>

                <div className="mt-3 grid grid-cols-1 md:grid-cols-5 gap-2">
                  <input
                    value={newMember.full_name || ""}
                    onChange={(e) =>
                      setNewMember((p) => ({ ...p, full_name: e.target.value }))
                    }
                    placeholder="nome (es. Mario Rossi)"
                    className="rounded-xl border border-white/10 bg-white/[0.03] px-3 py-2 text-sm text-slate-100 placeholder:text-slate-500 outline-none focus:border-white/20"
                    style={{ colorScheme: "dark" }}
                  />

                  <input
                    value={newMember.email}
                    onChange={(e) =>
                      setNewMember((p) => ({ ...p, email: e.target.value }))
                    }
                    placeholder="email (es. mario@...)"
                    className="rounded-xl border border-white/10 bg-white/[0.03] px-3 py-2 text-sm text-slate-100 placeholder:text-slate-500 outline-none focus:border-white/20"
                    style={{ colorScheme: "dark" }}
                  />

                  <select
                    value={newMember.role}
                    onChange={(e) =>
                      setNewMember((p) => ({
                        ...p,
                        role: e.target.value as any,
                      }))
                    }
                    className="rounded-xl border border-white/10 bg-white/[0.03] px-3 py-2 text-sm text-slate-100 outline-none focus:border-white/20"
                    style={{ colorScheme: "dark" }}
                  >
                    {TEAM_ROLES.map((r) => (
                      <option
                        key={r.value}
                        value={r.value}
                        className="bg-neutral-950 text-white"
                      >
                        {r.label}
                      </option>
                    ))}
                  </select>

                  <input
                    value={newMember.phone}
                    onChange={(e) =>
                      setNewMember((p) => ({ ...p, phone: e.target.value }))
                    }
                    placeholder="telefono WhatsApp (es. +39...)"
                    className="rounded-xl border border-white/10 bg-white/[0.03] px-3 py-2 text-sm text-slate-100 placeholder:text-slate-500 outline-none focus:border-white/20"
                    style={{ colorScheme: "dark" }}
                  />

                  <input
                    value={newMember.telegram_chat_id}
                    onChange={(e) =>
                      setNewMember((p) => ({
                        ...p,
                        telegram_chat_id: e.target.value,
                      }))
                    }
                    placeholder="telegram_chat_id (opzionale)"
                    className="rounded-xl border border-white/10 bg-white/[0.03] px-3 py-2 text-sm text-slate-100 placeholder:text-slate-500 outline-none focus:border-white/20"
                    style={{ colorScheme: "dark" }}
                  />
                </div>

                <div className="mt-3 flex flex-wrap items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => void addMember()}
                    className="inline-flex items-center gap-2 rounded-2xl border border-cyan-400/70 bg-cyan-950/20 px-4 py-2 text-sm font-semibold text-cyan-100 hover:bg-cyan-500/10 transition"
                  >
                    <Plus className="w-4 h-4" />
                    Aggiungi / Crea invito
                  </button>

                  <button
                    type="button"
                    onClick={() =>
                      void openWhatsAppInvite({
                        email: newMember.email,
                        role: newMember.role,
                        full_name: newMember.full_name || null,
                        phone: newMember.phone || null,
                        telegram_chat_id: newMember.telegram_chat_id || null,
                      })
                    }
                    className="inline-flex items-center gap-2 rounded-2xl border border-emerald-400/60 bg-emerald-950/15 px-4 py-2 text-sm font-semibold text-emerald-100 hover:bg-emerald-500/10 transition"
                  >
                    <MessageCircle className="w-4 h-4" />
                    Invita WhatsApp
                  </button>

                  <button
                    type="button"
                    onClick={() =>
                      void openTelegramInvite({
                        email: newMember.email,
                        role: newMember.role,
                        full_name: newMember.full_name || null,
                        phone: newMember.phone || null,
                        telegram_chat_id: newMember.telegram_chat_id || null,
                      })
                    }
                    className="inline-flex items-center gap-2 rounded-2xl border border-sky-400/60 bg-sky-950/15 px-4 py-2 text-sm font-semibold text-sky-100 hover:bg-sky-500/10 transition"
                  >
                    <Send className="w-4 h-4" />
                    Invita Telegram
                  </button>
                </div>
              </div>

              {/* TEAM MEMBERS LIST */}
              <div className="mt-5 space-y-2">
                {teamLoading ? (
                  <div className="text-sm text-slate-400">
                    Caricamento team…
                  </div>
                ) : teamRows.length === 0 ? (
                  <div className="text-sm text-slate-400">
                    Nessun membro ancora. Aggiungi il primo.
                  </div>
                ) : (
                  teamRows.map((m) => (
                    <div
                      key={m.id}
                      className="rounded-2xl border border-white/10 bg-white/[0.03] p-4"
                    >
                      <div className="grid grid-cols-1 md:grid-cols-6 gap-2 items-center">
                        <div className="md:col-span-2">
                          <div className="text-sm font-semibold text-slate-100">
                            {m.full_name?.trim()
                              ? m.full_name
                              : "Nome non impostato"}
                          </div>
                          <div className="text-xs text-slate-400">
                            {m.email || "email non presente"}
                          </div>
                          <div className="text-[11px] text-slate-500 mt-1 flex items-center gap-2">
                            <span className="tabular-nums">id: {m.id}</span>
                            <button
                              type="button"
                              onClick={() => void copyToClipboard(m.id)}
                              className="text-slate-300 hover:text-white inline-flex items-center gap-1"
                            >
                              <Copy className="w-3 h-3" /> copia
                            </button>
                          </div>
                        </div>

                        <select
                          value={(m.role || "staff").toLowerCase()}
                          onChange={(e) =>
                            upsertLocal(m.id, { role: e.target.value as any })
                          }
                          className="rounded-xl border border-white/10 bg-white/[0.03] px-3 py-2 text-sm text-slate-100 outline-none focus:border-white/20"
                          style={{ colorScheme: "dark" }}
                        >
                          {TEAM_ROLES.map((r) => (
                            <option key={r.value} value={r.value}>
                              {r.label}
                            </option>
                          ))}
                        </select>

                        <input
                          value={m.phone || ""}
                          onChange={(e) =>
                            upsertLocal(m.id, { phone: e.target.value })
                          }
                          placeholder="WhatsApp +39..."
                          className="rounded-xl border border-white/10 bg-white/[0.03] px-3 py-2 text-sm text-slate-100 placeholder:text-slate-500 outline-none focus:border-white/20"
                          style={{ colorScheme: "dark" }}
                        />

                        <input
                          value={m.telegram_chat_id || ""}
                          onChange={(e) =>
                            upsertLocal(m.id, {
                              telegram_chat_id: e.target.value,
                            })
                          }
                          placeholder="telegram_chat_id"
                          className="rounded-xl border border-white/10 bg-white/[0.03] px-3 py-2 text-sm text-slate-100 placeholder:text-slate-500 outline-none focus:border-white/20"
                          style={{ colorScheme: "dark" }}
                        />

                        <input
                          value={m.full_name || ""}
                          onChange={(e) =>
                            upsertLocal(m.id, { full_name: e.target.value })
                          }
                          placeholder="Nome"
                          className="rounded-xl border border-white/10 bg-white/[0.03] px-3 py-2 text-sm text-slate-100 placeholder:text-slate-500 outline-none focus:border-white/20"
                          style={{ colorScheme: "dark" }}
                        />
                      </div>

                      <div className="mt-3 flex flex-wrap items-center justify-end gap-2">
                        <button
                          type="button"
                          onClick={() =>
                            void openWhatsAppInvite({
                              email: m.email,
                              role: m.role,
                              full_name: m.full_name || null,
                              phone: m.phone || null,
                              telegram_chat_id: m.telegram_chat_id || null,
                            })
                          }
                          className="inline-flex items-center gap-2 rounded-2xl border border-emerald-400/40 bg-emerald-950/10 px-3 py-2 text-xs font-semibold text-emerald-100 hover:bg-emerald-500/10 transition"
                        >
                          <MessageCircle className="w-4 h-4" />
                          WhatsApp
                        </button>

                        <button
                          type="button"
                          onClick={() =>
                            void openTelegramInvite({
                              email: m.email,
                              role: m.role,
                              full_name: m.full_name || null,
                              phone: m.phone || null,
                              telegram_chat_id: m.telegram_chat_id || null,
                            })
                          }
                          className="inline-flex items-center gap-2 rounded-2xl border border-sky-400/40 bg-sky-950/10 px-3 py-2 text-xs font-semibold text-sky-100 hover:bg-sky-500/10 transition"
                        >
                          <Send className="w-4 h-4" />
                          Telegram
                        </button>

                        <button
                          type="button"
                          onClick={() => void saveMemberRow(m)}
                          className="inline-flex items-center gap-2 rounded-2xl border border-emerald-400/70 bg-emerald-950/15 px-4 py-2 text-sm font-semibold text-emerald-100 hover:bg-emerald-500/10 transition"
                        >
                          <Save className="w-4 h-4" />
                          Salva
                        </button>

                        <button
                          type="button"
                          onClick={() => void deleteMember(m.id)}
                          className="inline-flex items-center gap-2 rounded-2xl border border-rose-400/60 bg-rose-950/15 px-4 py-2 text-sm font-semibold text-rose-100 hover:bg-rose-500/10 transition"
                        >
                          <Trash2 className="w-4 h-4" />
                          Elimina
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>

              {/* INVITES LIST */}
              <div className="mt-8 border-t border-white/10 pt-6">
                <h3 className="text-lg font-semibold text-slate-100 mb-3 flex items-center gap-2">
                  <Link2 className="w-5 h-5 text-cyan-200" />
                  Inviti pendenti
                </h3>

                {!invitesAvailable ? (
                  <div className="rounded-2xl border border-amber-400/40 bg-amber-950/10 p-3 text-sm text-amber-100">
                    Inviti non disponibili. Esegui lo SQL per attivarli.
                  </div>
                ) : invitesLoading ? (
                  <div className="text-sm text-slate-400">
                    Caricamento inviti…
                  </div>
                ) : invites.length === 0 ? (
                  <div className="text-sm text-slate-400">
                    Nessun invito ancora.
                  </div>
                ) : (
                  <div className="space-y-2">
                    {invites.map((inv) => {
                      const inviteUrl = makeInviteUrl(inv.token);
                      const statusColor =
                        inv.status === "accepted"
                          ? "text-emerald-200"
                          : inv.status === "revoked"
                            ? "text-rose-200"
                            : inv.status === "expired"
                              ? "text-amber-200"
                              : "text-cyan-200";

                      return (
                        <div
                          key={inv.id}
                          className="rounded-2xl border border-white/10 bg-white/[0.03] p-4"
                        >
                          <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3">
                            <div>
                              <div className="text-sm font-semibold text-slate-100">
                                {inv.full_name?.trim()
                                  ? inv.full_name
                                  : inv.email}
                              </div>
                              <div className="text-xs text-slate-400">
                                {inv.email} · {roleLabel(inv.role)} ·{" "}
                                <span className={statusColor}>
                                  {inv.status}
                                </span>
                              </div>
                              <div className="text-[11px] text-slate-500 mt-1 tabular-nums">
                                token: {inv.token.slice(0, 10)}...
                              </div>
                            </div>

                            <div className="flex flex-wrap items-center gap-2 justify-end">
                              <button
                                type="button"
                                onClick={() => void copyToClipboard(inviteUrl)}
                                className="inline-flex items-center gap-2 rounded-2xl border border-white/10 bg-white/[0.03] px-3 py-2 text-xs font-semibold text-slate-200 hover:bg-white/[0.06] transition"
                              >
                                <Copy className="w-4 h-4" />
                                Copia link
                              </button>

                              <button
                                type="button"
                                onClick={() =>
                                  void openWhatsAppInvite({
                                    email: inv.email,
                                    role: inv.role,
                                    full_name: inv.full_name || null,
                                    phone: inv.phone || null,
                                    telegram_chat_id:
                                      inv.telegram_chat_id || null,
                                  })
                                }
                                className="inline-flex items-center gap-2 rounded-2xl border border-emerald-400/40 bg-emerald-950/10 px-3 py-2 text-xs font-semibold text-emerald-100 hover:bg-emerald-500/10 transition"
                              >
                                <MessageCircle className="w-4 h-4" />
                                WhatsApp
                              </button>

                              <button
                                type="button"
                                onClick={() =>
                                  void openTelegramInvite({
                                    email: inv.email,
                                    role: inv.role,
                                    full_name: inv.full_name || null,
                                    phone: inv.phone || null,
                                    telegram_chat_id:
                                      inv.telegram_chat_id || null,
                                  })
                                }
                                className="inline-flex items-center gap-2 rounded-2xl border border-sky-400/40 bg-sky-950/10 px-3 py-2 text-xs font-semibold text-sky-100 hover:bg-sky-500/10 transition"
                              >
                                <Send className="w-4 h-4" />
                                Telegram
                              </button>

                              {inv.status === "pending" ? (
                                <button
                                  type="button"
                                  onClick={() => void revokeInvite(inv.id)}
                                  className="inline-flex items-center gap-2 rounded-2xl border border-amber-400/40 bg-amber-950/10 px-3 py-2 text-xs font-semibold text-amber-100 hover:bg-amber-500/10 transition"
                                >
                                  <X className="w-4 h-4" />
                                  Revoca
                                </button>
                              ) : null}

                              <button
                                type="button"
                                onClick={() => void deleteInvite(inv.id)}
                                className="inline-flex items-center gap-2 rounded-2xl border border-rose-400/50 bg-rose-950/10 px-3 py-2 text-xs font-semibold text-rose-100 hover:bg-rose-500/10 transition"
                              >
                                <Trash2 className="w-4 h-4" />
                                Elimina
                              </button>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* NOTIFICHE GLOBALI - DIRETTORE */}
              <div className="mt-8 border-t border-white/10 pt-6">
                <h3 className="text-lg font-semibold text-slate-100 mb-4">
                  📱 Notifiche Globali - Direttore
                </h3>

                <div className="rounded-2xl border border-white/10 bg-white/[0.02] p-4 space-y-3">
                  <div>
                    <label className="block text-sm font-semibold text-slate-100 mb-2">
                      Telegram User ID (Direttore)
                    </label>
                    <input
                      type="text"
                      value={telegramUserId}
                      onChange={(e) => setTelegramUserId(e.target.value)}
                      placeholder="Inserisci il tuo Telegram User ID"
                      className="w-full px-4 py-2 rounded-xl border border-white/10 bg-white/[0.03] text-sm text-slate-100 placeholder:text-slate-500 outline-none focus:border-white/20"
                      style={{ colorScheme: "dark" }}
                    />
                    <p className="text-xs text-slate-400 mt-2 leading-relaxed">
                      Per ottenere il tuo ID: scrivi a{" "}
                      <code className="bg-white/5 px-2 py-0.5 rounded text-cyan-300 font-mono">
                        @userinfobot
                      </code>
                      .
                    </p>
                  </div>
                </div>
              </div>

              <div className="mt-6 text-[12px] text-slate-400 border-t border-white/10 pt-4 leading-relaxed">
                Tip: per inviti WhatsApp/Telegram, se l’utente non è registrato
                viene creato un invito “pending” con link copiabile.
              </div>
            </div>
          </div>
        )}

        {/* STEP: CONFERMA (uguale alla tua versione, mantenuto) */}
        {currentStep === "legale" && (
          <div className="space-y-6">
            <div className="rounded-3xl border border-white/10 bg-white/[0.03] p-6">
              <h2 className="text-xl font-bold mb-2 text-cyan-200">
                Privacy, termini e contatti legali
              </h2>
              <p className="text-sm text-slate-400 mb-6">
                Compila qui i dati minimi che compariranno nelle pagine pubbliche
                del locale. Sono i riferimenti utili per prenotazioni, richieste
                evento, privacy e condizioni del servizio.
              </p>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-semibold mb-2">
                    Ragione sociale / intestazione legale
                  </label>
                  <input
                    value={legalBusinessName}
                    onChange={(e) => setLegalBusinessName(e.target.value)}
                    placeholder="Es. Solstitium SRL"
                    className="w-full px-4 py-2 bg-white/5 border border-white/15 rounded-lg focus:outline-none focus:ring-2 focus:ring-cyan-400"
                  />
                </div>

                <div>
                  <label className="block text-sm font-semibold mb-2">
                    Email legale
                  </label>
                  <input
                    type="email"
                    value={legalEmail}
                    onChange={(e) => setLegalEmail(e.target.value)}
                    placeholder="info@ristorante.it"
                    className="w-full px-4 py-2 bg-white/5 border border-white/15 rounded-lg focus:outline-none focus:ring-2 focus:ring-cyan-400"
                  />
                </div>

                <div className="md:col-span-2">
                  <label className="block text-sm font-semibold mb-2">
                    Indirizzo legale
                  </label>
                  <input
                    value={legalAddress}
                    onChange={(e) => setLegalAddress(e.target.value)}
                    placeholder="Via Roma 12"
                    className="w-full px-4 py-2 bg-white/5 border border-white/15 rounded-lg focus:outline-none focus:ring-2 focus:ring-cyan-400"
                  />
                </div>

                <div>
                  <label className="block text-sm font-semibold mb-2">
                    Città legale
                  </label>
                  <input
                    value={legalCity}
                    onChange={(e) => setLegalCity(e.target.value)}
                    placeholder="Es. Olbia"
                    className="w-full px-4 py-2 bg-white/5 border border-white/15 rounded-lg focus:outline-none focus:ring-2 focus:ring-cyan-400"
                  />
                </div>

                <div>
                  <label className="block text-sm font-semibold mb-2">
                    CAP legale
                  </label>
                  <input
                    value={legalPostalCode}
                    onChange={(e) => setLegalPostalCode(e.target.value)}
                    placeholder="07026"
                    className="w-full px-4 py-2 bg-white/5 border border-white/15 rounded-lg focus:outline-none focus:ring-2 focus:ring-cyan-400"
                  />
                </div>

                <div>
                  <label className="block text-sm font-semibold mb-2">
                    Paese legale
                  </label>
                  <input
                    value={legalCountry}
                    onChange={(e) => setLegalCountry(e.target.value)}
                    placeholder="Italia"
                    className="w-full px-4 py-2 bg-white/5 border border-white/15 rounded-lg focus:outline-none focus:ring-2 focus:ring-cyan-400"
                  />
                </div>

                <div>
                  <label className="block text-sm font-semibold mb-2">
                    Telefono legale
                  </label>
                  <input
                    value={legalPhone}
                    onChange={(e) => setLegalPhone(e.target.value)}
                    placeholder="+39 123 456 7890"
                    className="w-full px-4 py-2 bg-white/5 border border-white/15 rounded-lg focus:outline-none focus:ring-2 focus:ring-cyan-400"
                  />
                </div>
              </div>

              <div className="mt-8 border-t border-white/10 pt-6">
                <h3 className="text-base font-semibold text-slate-100 mb-4">
                  Privacy
                </h3>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-semibold mb-2">
                      Email contatto privacy
                    </label>
                    <input
                      type="email"
                      value={privacyContactEmail}
                      onChange={(e) => setPrivacyContactEmail(e.target.value)}
                      placeholder="privacy@ristorante.it"
                      className="w-full px-4 py-2 bg-white/5 border border-white/15 rounded-lg focus:outline-none focus:ring-2 focus:ring-cyan-400"
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-semibold mb-2">
                      Conservazione prenotazioni
                    </label>
                    <input
                      value={privacyRetentionReservations}
                      onChange={(e) =>
                        setPrivacyRetentionReservations(e.target.value)
                      }
                      placeholder="Es. 12 mesi"
                      className="w-full px-4 py-2 bg-white/5 border border-white/15 rounded-lg focus:outline-none focus:ring-2 focus:ring-cyan-400"
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-semibold mb-2">
                      Conservazione richieste info / eventi
                    </label>
                    <input
                      value={privacyRetentionInquiries}
                      onChange={(e) =>
                        setPrivacyRetentionInquiries(e.target.value)
                      }
                      placeholder="Es. 12 mesi"
                      className="w-full px-4 py-2 bg-white/5 border border-white/15 rounded-lg focus:outline-none focus:ring-2 focus:ring-cyan-400"
                    />
                  </div>

                  <div className="md:col-span-2">
                    <label className="block text-sm font-semibold mb-2">
                      Nota extra privacy
                    </label>
                    <textarea
                      value={privacyExtraText}
                      onChange={(e) => setPrivacyExtraText(e.target.value)}
                      placeholder="Inserisci eventuali note aggiuntive utili per la pagina privacy."
                      rows={4}
                      className="w-full px-4 py-3 bg-white/5 border border-white/15 rounded-lg focus:outline-none focus:ring-2 focus:ring-cyan-400 resize-y"
                    />
                  </div>
                </div>
              </div>

              <div className="mt-8 border-t border-white/10 pt-6">
                <h3 className="text-base font-semibold text-slate-100 mb-4">
                  Termini del servizio
                </h3>

                <div className="grid grid-cols-1 gap-4">
                  <div>
                    <label className="block text-sm font-semibold mb-2">
                      Policy cancellazione
                    </label>
                    <textarea
                      value={termsCancellationPolicy}
                      onChange={(e) =>
                        setTermsCancellationPolicy(e.target.value)
                      }
                      placeholder="Es. Le cancellazioni sono gradite con anticipo."
                      rows={3}
                      className="w-full px-4 py-3 bg-white/5 border border-white/15 rounded-lg focus:outline-none focus:ring-2 focus:ring-cyan-400 resize-y"
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-semibold mb-2">
                      Policy no-show
                    </label>
                    <textarea
                      value={termsNoShowPolicy}
                      onChange={(e) => setTermsNoShowPolicy(e.target.value)}
                      placeholder="Es. In caso di mancata presentazione senza avviso, il locale si riserva future limitazioni di prenotazione."
                      rows={3}
                      className="w-full px-4 py-3 bg-white/5 border border-white/15 rounded-lg focus:outline-none focus:ring-2 focus:ring-cyan-400 resize-y"
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-semibold mb-2">
                      Policy eventi / richieste gruppo
                    </label>
                    <textarea
                      value={termsEventPolicy}
                      onChange={(e) => setTermsEventPolicy(e.target.value)}
                      placeholder="Es. Le richieste evento sono soggette a conferma del locale."
                      rows={3}
                      className="w-full px-4 py-3 bg-white/5 border border-white/15 rounded-lg focus:outline-none focus:ring-2 focus:ring-cyan-400 resize-y"
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-semibold mb-2">
                      Testo assistenza / supporto
                    </label>
                    <textarea
                      value={termsSupportText}
                      onChange={(e) => setTermsSupportText(e.target.value)}
                      placeholder="Es. Per modifiche o assistenza puoi contattare il locale via telefono o email."
                      rows={3}
                      className="w-full px-4 py-3 bg-white/5 border border-white/15 rounded-lg focus:outline-none focus:ring-2 focus:ring-cyan-400 resize-y"
                    />
                  </div>
                </div>
              </div>

              <div className="mt-8 border-t border-white/10 pt-6">
                <label className="flex items-center gap-3 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={marketingConsentEnabled}
                    onChange={(e) =>
                      setMarketingConsentEnabled(e.target.checked)
                    }
                    className="w-5 h-5 rounded bg-white/10 border-white/20 accent-cyan-400"
                  />
                  <span className="text-sm font-semibold">
                    Mostra consenso marketing nel form pubblico
                  </span>
                </label>

                <p className="text-xs text-slate-400 mt-2">
                  Se attivo, nella pagina pubblica comparirà una spunta
                  facoltativa per ricevere comunicazioni commerciali del locale.
                </p>

                {marketingConsentEnabled ? (
                  <div className="mt-5">
                    <label className="block text-sm font-semibold mb-2">
                      Testo consenso marketing
                    </label>
                    <textarea
                      value={marketingConsentText}
                      onChange={(e) => setMarketingConsentText(e.target.value)}
                      placeholder="Acconsento a ricevere aggiornamenti, promozioni e comunicazioni commerciali dal locale. Consenso facoltativo."
                      rows={3}
                      className="w-full px-4 py-3 bg-white/5 border border-white/15 rounded-lg focus:outline-none focus:ring-2 focus:ring-cyan-400 resize-y"
                    />
                  </div>
                ) : null}
              </div>
            </div>
          </div>
        )}


        {currentStep === "conferma" && (
          <div className="space-y-6">
            <div className="rounded-3xl border border-white/10 bg-white/[0.03] p-6">
              <h2 className="text-xl font-bold mb-6 text-cyan-200">
                Checklist qualità
              </h2>

              <div className="space-y-3">
                <div className="flex items-center gap-3 p-3 rounded-xl bg-white/[0.02] border border-white/10">
                  {isFieldFilled(name) ? (
                    <Check className="w-5 h-5 text-emerald-400" />
                  ) : (
                    <AlertCircle className="w-5 h-5 text-slate-500" />
                  )}
                  <div className="flex-1">
                    <div className="text-sm font-semibold">Nome ristorante</div>
                    <div className="text-xs text-slate-400">
                      {name || "Non compilato"}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-3 p-3 rounded-xl bg-white/[0.02] border border-white/10">
                  {isFieldFilled(slug) ? (
                    <Check className="w-5 h-5 text-emerald-400" />
                  ) : (
                    <AlertCircle className="w-5 h-5 text-slate-500" />
                  )}
                  <div className="flex-1">
                    <div className="text-sm font-semibold">Slug</div>
                    <div className="text-xs text-slate-400">
                      {slug || "Non compilato"}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-3 p-3 rounded-xl bg-white/[0.02] border border-white/10">
                  {isFieldFilled(email) && isValidEmail(email) ? (
                    <Check className="w-5 h-5 text-emerald-400" />
                  ) : (
                    <AlertCircle className="w-5 h-5 text-slate-500" />
                  )}
                  <div className="flex-1">
                    <div className="text-sm font-semibold">Email</div>
                    <div className="text-xs text-slate-400">
                      {email || "Non compilato"}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-3 p-3 rounded-xl bg-white/[0.02] border border-white/10">
                  {isFieldFilled(phone) && isValidPhone(phone) ? (
                    <Check className="w-5 h-5 text-emerald-400" />
                  ) : (
                    <AlertCircle className="w-5 h-5 text-slate-500" />
                  )}
                  <div className="flex-1">
                    <div className="text-sm font-semibold">Telefono</div>
                    <div className="text-xs text-slate-400">
                      {phone || "Non compilato"}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-3 p-3 rounded-xl bg-white/[0.02] border border-white/10">
                  {isFieldFilled(address) ? (
                    <Check className="w-5 h-5 text-emerald-400" />
                  ) : (
                    <AlertCircle className="w-5 h-5 text-slate-500" />
                  )}
                  <div className="flex-1">
                    <div className="text-sm font-semibold">Indirizzo</div>
                    <div className="text-xs text-slate-400">
                      {address || "Non compilato"}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-3 p-3 rounded-xl bg-white/[0.02] border border-white/10">
                  {isFieldFilled(city) ? (
                    <Check className="w-5 h-5 text-emerald-400" />
                  ) : (
                    <AlertCircle className="w-5 h-5 text-slate-500" />
                  )}
                  <div className="flex-1">
                    <div className="text-sm font-semibold">Città</div>
                    <div className="text-xs text-slate-400">
                      {city || "Non compilato"}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-3 p-3 rounded-xl bg-white/[0.02] border border-white/10">
                  {isFieldFilled(country) ? (
                    <Check className="w-5 h-5 text-emerald-400" />
                  ) : (
                    <AlertCircle className="w-5 h-5 text-slate-500" />
                  )}
                  <div className="flex-1">
                    <div className="text-sm font-semibold">Paese</div>
                    <div className="text-xs text-slate-400">
                      {country || "Non compilato"}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-3 p-3 rounded-xl bg-white/[0.02] border border-white/10">
                  {Object.keys(operatingHours).length > 0 ? (
                    <Check className="w-5 h-5 text-emerald-400" />
                  ) : (
                    <AlertCircle className="w-5 h-5 text-slate-500" />
                  )}
                  <div className="flex-1">
                    <div className="text-sm font-semibold">Fasce orarie</div>
                    <div className="text-xs text-slate-400">
                      {Object.keys(operatingHours).length > 0
                        ? `${Object.keys(operatingHours).length} giorni configurati`
                        : "Non configurate"}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-3 p-3 rounded-xl bg-white/[0.02] border border-white/10">
                  {teamRows.length > 0 ? (
                    <Check className="w-5 h-5 text-emerald-400" />
                  ) : (
                    <AlertCircle className="w-5 h-5 text-slate-500" />
                  )}
                  <div className="flex-1">
                    <div className="text-sm font-semibold">Team</div>
                    <div className="text-xs text-slate-400">
                      {teamRows.length > 0
                        ? `${teamRows.length} membro/i`
                        : "Nessun membro"}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-3 p-3 rounded-xl bg-white/[0.02] border border-white/10">
                  {isFieldFilled(logoUrl) ? (
                    <Check className="w-5 h-5 text-emerald-400" />
                  ) : (
                    <AlertCircle className="w-5 h-5 text-slate-500" />
                  )}
                  <div className="flex-1">
                    <div className="text-sm font-semibold">Logo</div>
                    <div className="text-xs text-slate-400">
                      {logoUrl ? "Caricato" : "Non caricato"}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-3 p-3 rounded-xl bg-white/[0.02] border border-white/10">
                  {isFieldFilled(coverUrl) ? (
                    <Check className="w-5 h-5 text-emerald-400" />
                  ) : (
                    <AlertCircle className="w-5 h-5 text-slate-500" />
                  )}
                  <div className="flex-1">
                    <div className="text-sm font-semibold">Copertina</div>
                    <div className="text-xs text-slate-400">
                      {coverUrl ? "Caricata" : "Non caricata"}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-3 p-3 rounded-xl bg-white/[0.02] border border-white/10">
                  {isFieldFilled(telegramUserId) ? (
                    <Check className="w-5 h-5 text-emerald-400" />
                  ) : (
                    <AlertCircle className="w-5 h-5 text-slate-500" />
                  )}
                  <div className="flex-1">
                    <div className="text-sm font-semibold">
                      Telegram User ID
                    </div>
                    <div className="text-xs text-slate-400">
                      {telegramUserId ? `${telegramUserId}` : "Non compilato"}
                    </div>
                  </div>
                </div>
                                <div className="flex items-center gap-3 p-3 rounded-xl bg-white/[0.02] border border-white/10">
                  {isFieldFilled(legalBusinessName) &&
                  isFieldFilled(legalAddress) &&
                  isFieldFilled(privacyContactEmail) &&
                  isValidEmail(privacyContactEmail) ? (
                    <Check className="w-5 h-5 text-emerald-400" />
                  ) : (
                    <AlertCircle className="w-5 h-5 text-slate-500" />
                  )}
                  <div className="flex-1">
                    <div className="text-sm font-semibold">Dati legali</div>
                    <div className="text-xs text-slate-400">
                      {legalBusinessName || "Ragione sociale non compilata"}
                    </div>
                  </div>
                </div>
              </div>
            </div>

            <div className="rounded-3xl border border-cyan-500/40 bg-gradient-to-br from-cyan-950/30 to-blue-950/30 p-6">
              <div className="mb-4">
                {/* Link pagina pubblica */}
                <div className="mt-4 rounded-2xl border border-white/10 bg-white/[0.03] p-4">
                  <div className="flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-slate-100 flex items-center gap-2">
                        <Link2 className="w-4 h-4 text-cyan-200" />
                        Link pagina pubblica
                      </div>
                      {publicEnabled && publicPageUrl ? (
                        <div className="mt-1 text-xs text-slate-300 break-all">
                          {publicPageUrl}
                        </div>
                      ) : (
                        <div className="mt-1 text-xs text-slate-400">
                          Attiva la pagina pubblica e verifica lo <b>slug</b>{" "}
                          per generare il link.
                        </div>
                      )}
                    </div>

                    {publicEnabled && publicPageUrl ? (
                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => void copyToClipboard(publicPageUrl)}
                          className="inline-flex items-center gap-2 rounded-xl border border-white/10 bg-white/[0.03] px-3 py-2 text-xs font-semibold text-slate-200 hover:bg-white/[0.06] transition"
                          title="Copia link"
                        >
                          <Copy className="w-4 h-4" />
                          Copia
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            window.open(
                              publicPageUrl,
                              "_blank",
                              "noopener,noreferrer",
                            )
                          }
                          className="inline-flex items-center gap-2 rounded-xl border border-white/10 bg-white/[0.03] px-3 py-2 text-xs font-semibold text-slate-200 hover:bg-white/[0.06] transition"
                          title="Apri"
                        >
                          <Link2 className="w-4 h-4" />
                          Apri
                        </button>
                      </div>
                    ) : null}
                  </div>
                </div>
                <div className="text-sm font-semibold text-cyan-200 mb-2">
                  Ristorante attuale
                </div>
                <div className="text-2xl font-bold text-white">
                  {restaurant?.name ? restaurant.name : "Seleziona un locale"}
                </div>
              </div>

              <div className="text-sm text-slate-300 mb-6 border-t border-cyan-500/20 pt-4">
                ✅ Ultimo step: clicca "Salva e Pubblica" per applicare tutte le
                impostazioni.
              </div>

              <div className="mb-6">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs font-semibold text-slate-300">
                    Completamento globale
                  </span>
                  <span className="text-sm font-bold text-cyan-300">
                    {progress}%
                  </span>
                </div>
                <div className="h-2 rounded-full bg-slate-800 overflow-hidden">
                  <div
                    className="h-full bg-gradient-to-r from-cyan-500 to-emerald-500 transition-all duration-300"
                    style={{ width: `${progress}%` }}
                  ></div>
                </div>
              </div>

              <button
                type="button"
                onClick={() => void handleSave()}
                disabled={saving}
                className="w-full px-4 py-3 bg-gradient-to-r from-cyan-600 to-cyan-500 text-white rounded-xl font-bold hover:from-cyan-700 hover:to-cyan-600 disabled:opacity-50 transition flex items-center justify-center gap-2"
              >
                {saving ? (
                  <>
                    <div className="animate-spin h-5 w-5 border-2 border-white border-t-transparent rounded-full"></div>
                    Salvataggio...
                  </>
                ) : (
                  <>
                    <Check className="w-5 h-5" />
                    Salva e Pubblica
                  </>
                )}
              </button>
            </div>
          </div>
        )}

        {/* BOTTOM NAVIGATION */}
        <div className="mt-12 flex items-center justify-between gap-4 pb-12">
          <button
            type="button"
            onClick={() => prevStep()}
            disabled={currentStep === "generale"}
            className="flex items-center gap-2 px-6 py-2.5 rounded-xl border border-white/10 bg-white/[0.03] text-slate-200 hover:bg-white/[0.06] disabled:opacity-30 disabled:cursor-not-allowed transition"
          >
            <ChevronDown className="w-4 h-4 rotate-90" />
            Indietro
          </button>

          <div className="text-sm text-slate-400 font-semibold">
            {STEPS.indexOf(currentStep) + 1} / {STEPS.length}
          </div>

          <button
            type="button"
            onClick={() => nextStep()}
            disabled={currentStep === "conferma"}
            className="flex items-center gap-2 px-6 py-2.5 rounded-xl bg-cyan-600 text-white hover:bg-cyan-700 disabled:opacity-30 disabled:cursor-not-allowed transition font-semibold"
          >
            Avanti
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
}