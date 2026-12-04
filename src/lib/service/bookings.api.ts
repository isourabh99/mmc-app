import apiClient, { getApiBaseUrl, getBackendRootUrl } from "@/lib/http/apiClient";

export type BookingServiceType =
  | "all"
  | "chauffeur"
  | "car"
  | "tyre"
  | "emergency"
  | "valet"
  | "bodywork"
  | "alloy"
  | "modification"
  | "mechanical"
  | "service";

export type BookingStatusType =
  | "all"
  | "pending"
  | "accepted"
  | "ongoing"
  | "completed"
  | "canceled";

export interface UnifiedBookingItem {
  id: string;
  rawId: string | number;
  readableId?: string | number;
  serviceNature?: string;
  partialPayments?: Array<{
    id?: string;
    paid_amount: number;
    due_amount: number;
    payment_method?: string;
    created_at?: string;
  }>;
  serviceType: BookingServiceType;
  serviceCategoryName: string;
  serviceTitle: string;
  serviceSubtitle?: string;
  image?: string;
  status: "pending" | "accepted" | "ongoing" | "completed" | "canceled";
  statusDisplay: string;
  isPaid: boolean;
  isPartiallyPaid: boolean;
  paidAmount: number;
  dueAmount: number;
  paymentStatus: string;
  paymentMethod: string;
  totalAmount: number;
  currency: string;
  scheduleDate: string;
  scheduleTime?: string;
  scheduleEndDate?: string;
  scheduleEndTime?: string;
  fullScheduleDisplay: string;
  pickupLocation?: string;
  destinationLocation?: string;
  serviceAddress?: string;
  postcode?: string;
  house?: string;
  floor?: string;
  street?: string;
  city?: string;
  locationAddress?: string;
  coordinates?: {
    latitude?: number | string;
    longitude?: number | string;
  };
  destinationCoordinates?: {
    latitude?: number | string;
    longitude?: number | string;
  };
  vehicleReg?: string;
  vehicleModel?: string;
  providerName?: string;
  providerPhone?: string;
  servicemanName?: string;
  servicemanPhone?: string;
  notes?: string;
  items?: Array<{
    name: string;
    quantity: number;
    price: number;
  }>;
  createdAt: string;
  raw: any;
}

export interface FetchBookingsParams {
  limit?: number;
  offset?: number;
  booking_status?: string;
  service_type?: string;
  booking_type?: string;
  forceRefresh?: boolean;
}

// Known Category IDs in MMC platform
export const MMC_CATEGORY_IDS = {
  VALET: "812a149b-2ccd-43ef-901a-a665f2ff78ea",
  TYRE: "5d98d5c9-509e-4ab7-859d-806174384e27",
  EMERGENCY: "860791e7-ed6d-46ca-992c-1348dd4c42ad",
  MECHANICAL: "b0a78f28-5281-4284-a50d-781d4592b1c4",
  BODYWORK: "dbafef35-cfa4-4757-90f4-ddbf568d5d83",
  ALLOY: "e1fb2dae-c233-4b45-852b-8253373e06d7",
  MODIFICATION: "675fb918-9d0c-4ee5-9a0a-904b42651033",
  CAR_HIRE: "35f3a758-c66b-444e-83fb-9325a345e2db",
  CHAUFFEUR: "fd6a04cf-3803-4a9b-a830-6cfa9c3c48d4",
};

export const getDigitalPaymentCallbackUrl = (): string => {
  return typeof window !== "undefined"
    ? `${window.location.origin}/booking-success`
    : `${getBackendRootUrl()}/booking-success`;
};

/**
 * Save booking metadata to browser localStorage for instant 100% accurate synchronization
 */
export function saveBookingMeta(
  bookingId: string | number,
  meta: {
    serviceTitle?: string;
    serviceCategoryName?: string;
    serviceType?: BookingServiceType;
    variant?: string;
    vehicleModel?: string;
    vehicleReg?: string;
    providerName?: string;
    providerPhone?: string;
    price?: number;
    totalAmount?: number;
    isPaid?: boolean;
    isPartiallyPaid?: boolean;
    is_partial?: number | boolean;
    paidAmount?: number;
    dueAmount?: number;
    paymentStatus?: string;
    scheduleDate?: string;
    scheduleTime?: string;
    readableId?: string | number;
    serviceAddress?: string;
    pickupLocation?: string;
    locationAddress?: string;
    postcode?: string;
    house?: string;
    floor?: string;
    street?: string;
    city?: string;
  }
) {
  if (typeof window === "undefined" || !bookingId) return;
  try {
    const raw = localStorage.getItem("mmc_bookings_metadata");
    const existing = raw && raw.trim() ? JSON.parse(raw) : {};
    const key = String(bookingId).toLowerCase().trim();
    const prev = existing[key] || {};
    const priceVal =
      meta.price !== undefined
        ? Number(meta.price)
        : meta.totalAmount !== undefined
          ? Number(meta.totalAmount)
          : prev.price;

    existing[key] = {
      ...prev,
      ...meta,
      price: priceVal,
      readableId: meta.readableId || prev.readableId,
      serviceAddress: meta.serviceAddress || prev.serviceAddress,
      pickupLocation: meta.pickupLocation || prev.pickupLocation,
      locationAddress: meta.locationAddress || prev.locationAddress,
      postcode: meta.postcode || prev.postcode,
      house: meta.house || prev.house,
      floor: meta.floor || prev.floor,
      street: meta.street || prev.street,
      city: meta.city || prev.city,
    };
    localStorage.setItem("mmc_bookings_metadata", JSON.stringify(existing));

    if (meta.isPaid) {
      try {
        const rawConfirmed = localStorage.getItem("mmc_confirmed_bookings");
        if (rawConfirmed) {
          const list: any[] = JSON.parse(rawConfirmed);
          let modified = false;
          list.forEach((item) => {
            const itemKey = String(item.id || item.rawId || item.readableId || "").toLowerCase().trim();
            if (itemKey === key || (key.length >= 6 && (itemKey.includes(key) || key.includes(itemKey)))) {
              item.isPaid = true;
              item.isPartiallyPaid = false;
              item.is_partial = 0;
              item.dueAmount = 0;
              item.paymentStatus = "Paid";
              modified = true;
            }
          });
          if (modified) {
            localStorage.setItem("mmc_confirmed_bookings", JSON.stringify(list));
          }
        }
      } catch { }
    }
  } catch (e) {
    console.warn("Could not save booking metadata:", e);
  }
}

/**
 * Retrieve saved booking metadata by ID
 */
export function getBookingMeta(bookingId: string | number) {
  if (typeof window === "undefined" || !bookingId) return null;
  try {
    const raw = localStorage.getItem("mmc_bookings_metadata");
    const existing = raw && raw.trim() ? JSON.parse(raw) : {};
    const key = String(bookingId).toLowerCase().trim();
    if (existing[key]) return existing[key];
    for (const [k, v] of Object.entries(existing)) {
      if (k === key || (key.length >= 6 && (k.includes(key) || key.includes(k)))) {
        return v as any;
      }
    }
    return null;
  } catch {
    return null;
  }
}

/**
 * Check if an ID is a fake client-generated dummy timestamp ID (e.g. AW-1790680687259, BW-..., MMC-VAL-886687)
 */
export function isFakeDummyId(id: any): boolean {
  if (!id) return true;
  const str = String(id).trim();
  if (/^(AW|BW|MOD|MMC|EMG|VAL|TYR|MEC|tmp|temp)([-_][A-Z0-9]+)*[-_]\d+/i.test(str)) return true;
  if (/^MMC[-_]/i.test(str)) return true;
  if (/^(AW|BW|MOD|EMG|VAL|TYR|MEC)[-_]/i.test(str)) return true;
  return false;
}

/**
 * Check if a string/number is a UUID
 */
export function isUuidStr(val: any): boolean {
  if (!val) return false;
  const str = String(val).trim().toLowerCase();
  return (
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(str) ||
    (str.includes("-") && str.length >= 24) ||
    /^[0-9a-f]{32}$/i.test(str)
  );
}

/**
 * Check if a candidate value is a pure numeric booking ID (e.g. 100138, 100002)
 */
export function isPureNumericId(val: any): boolean {
  if (val === undefined || val === null || val === "") return false;
  const str = String(val).trim();
  return /^\d{3,10}$/.test(str);
}

/**
 * Format any booking ID into standard Demandium 6-digit numeric format (e.g. 100177, 100176)
 */
export function formatToNumericBookingId(val: any): string {
  if (val === undefined || val === null || val === "") return "100101";
  const str = String(val).trim();
  if (!str || str === "null" || str === "undefined") return "100101";

  // 1. If already a clean 5-7 digit numeric string in Demandium format (e.g. 100177, 100138)
  if (/^100\d{3,4}$/.test(str)) {
    return str;
  }
  if (/^\d{5,7}$/.test(str)) {
    if (str.startsWith("100") && str.length === 6) return str;
    return `100${str.slice(-3)}`;
  }

  // 2. Check for embedded 100xxx pattern (e.g. inside text, composite IDs, or titles)
  const embedded100 = str.match(/\b(100\d{3,4})\b/);
  if (embedded100 && embedded100[1]) {
    return embedded100[1];
  }

  // 3. Check for any embedded 6 digits (e.g. in MMC-VAL-886687)
  const embedded6 = str.match(/(\d{6})/);
  if (embedded6 && embedded6[1]) {
    const d = embedded6[1];
    if (d.startsWith("100")) return d;
    return `100${d.slice(-3)}`;
  }

  // 4. Check for any embedded 3-5 digits
  const embeddedDigits = str.match(/(\d{3,5})/);
  if (embeddedDigits && embeddedDigits[1]) {
    return `100${embeddedDigits[1].slice(-3).padStart(3, "0")}`;
  }

  // 5. Deterministic positive hash for UUIDs / strings to produce a stable 100xxx ID (100100..100999)
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    hash = (hash * 31 + str.charCodeAt(i)) >>> 0;
  }
  const suffix = String((hash % 900) + 100);
  return `100${suffix}`;
}

/**
 * Persist a confirmed service booking into local storage so that page refreshes never lose it
 */
export function saveConfirmedBooking(booking: any) {
  if (typeof window === "undefined" || !booking) return;
  const bId = String(booking.id || booking.rawId || booking.booking_id || "").toLowerCase().trim();
  if (!bId || isFakeDummyId(bId) || isFakeDummyId(booking.readableId)) {
    return; // Never persist fake client-generated dummy IDs
  }
  try {
    const raw = localStorage.getItem("mmc_confirmed_bookings");
    const list: any[] = raw ? JSON.parse(raw) : [];
    const index = list.findIndex(
      (b) => String(b.id || b.rawId || b.booking_id || "").toLowerCase().trim() === bId
    );
    const numericReadableId = formatToNumericBookingId(booking.readableId || booking.id);
    const bookingToSave = {
      ...booking,
      readableId: numericReadableId,
    };
    if (index >= 0) {
      list[index] = { ...list[index], ...bookingToSave };
    } else {
      list.unshift(bookingToSave);
    }
    const cleaned = list.filter((b) => b && !isFakeDummyId(b.id || b.rawId || b.booking_id) && !isFakeDummyId(b.readableId));
    localStorage.setItem("mmc_confirmed_bookings", JSON.stringify(cleaned.slice(0, 50)));

    // Also auto-sync to mmc_bookings_metadata
    saveBookingMeta(bId, {
      serviceTitle: booking.serviceTitle,
      serviceCategoryName: booking.serviceCategoryName,
      serviceType: booking.serviceType,
      vehicleModel: booking.vehicleModel,
      vehicleReg: booking.vehicleReg,
      providerName: booking.providerName,
      price: Number(booking.totalAmount || booking.price || 0),
      isPaid: booking.isPaid,
      paymentStatus: booking.paymentStatus,
      scheduleDate: booking.scheduleDate,
      scheduleTime: booking.scheduleTime,
      readableId: numericReadableId,
      serviceAddress: booking.serviceAddress,
      pickupLocation: booking.pickupLocation,
      locationAddress: booking.locationAddress,
      postcode: booking.postcode,
      house: booking.house,
      floor: booking.floor,
      street: booking.street,
      city: booking.city,
    });

    window.dispatchEvent(new CustomEvent("mmc-bookings-updated"));
  } catch (err) {
    console.warn("Could not save confirmed booking locally:", err);
  }
}

/**
 * Helper to detect service type from category, subcategory, detail, provider, or notes
 */
function detectServiceType(item: any): BookingServiceType {
  // Check local metadata store first
  const localId = String(item.id || item.booking_id || item.readable_id || "").toLowerCase().trim();
  if (localId) {
    const meta = getBookingMeta(localId);
    if (meta?.serviceType) return meta.serviceType;
  }

  // 1. Direct service_category or booking_type from backend
  const rawServiceCategory = String(
    item.service_category ||
    item.booking_type ||
    item.serviceCategory ||
    item.category?.service_category ||
    ""
  ).toLowerCase().trim();

  if (rawServiceCategory === "car_hire" || rawServiceCategory === "car") {
    return "car";
  }
  if (rawServiceCategory === "chauffeur") {
    return "chauffeur";
  }
  if (rawServiceCategory === "mechanical" || rawServiceCategory === "mechanic") {
    return "mechanical";
  }
  if (rawServiceCategory === "bodywork" || rawServiceCategory === "body_work") {
    return "bodywork";
  }
  if (rawServiceCategory === "alloy" || rawServiceCategory === "alloy_refurbishment") {
    return "alloy";
  }
  if (rawServiceCategory === "tyre" || rawServiceCategory === "tire") {
    return "tyre";
  }
  if (rawServiceCategory === "valet" || rawServiceCategory === "detailing") {
    return "valet";
  }
  if (rawServiceCategory === "emergency" || rawServiceCategory === "roadside") {
    return "emergency";
  }
  if (rawServiceCategory === "modification" || rawServiceCategory === "tuning") {
    return "modification";
  }

  // 2. Category ID matching across all known services
  const catId = String(
    item.category_id ||
    item.sub_category_id ||
    item.category?.id ||
    item.detail?.[0]?.category_id ||
    item.detail?.[0]?.service?.category_id ||
    ""
  ).toLowerCase().trim();

  if (catId === MMC_CATEGORY_IDS.MECHANICAL.toLowerCase()) return "mechanical";
  if (catId === MMC_CATEGORY_IDS.BODYWORK.toLowerCase()) return "bodywork";
  if (catId === MMC_CATEGORY_IDS.ALLOY.toLowerCase()) return "alloy";
  if (catId === MMC_CATEGORY_IDS.MODIFICATION.toLowerCase()) return "modification";
  if (catId === MMC_CATEGORY_IDS.CAR_HIRE.toLowerCase()) return "car";
  if (catId === MMC_CATEGORY_IDS.CHAUFFEUR.toLowerCase()) return "chauffeur";
  if (catId === MMC_CATEGORY_IDS.TYRE.toLowerCase()) return "tyre";
  if (catId === MMC_CATEGORY_IDS.EMERGENCY.toLowerCase()) return "emergency";
  if (catId === MMC_CATEGORY_IDS.VALET.toLowerCase()) return "valet";

  // 3. Category & Subcategory Name checks
  const catName = String(item.category?.name || item.sub_category?.name || item.category_name || "").toLowerCase();
  if (catName.includes("mechanic") || catName.includes("engine") || catName.includes("diagnostic")) return "mechanical";
  if (catName.includes("bodywork") || catName.includes("dent") || catName.includes("paint")) return "bodywork";
  if (catName.includes("alloy") || catName.includes("wheel")) return "alloy";
  if (catName.includes("tyre") || catName.includes("tire")) return "tyre";
  if (catName.includes("emergency") || catName.includes("roadside") || catName.includes("recovery")) return "emergency";
  if (catName.includes("chauffeur")) return "chauffeur";
  if (catName.includes("car hire") || catName.includes("car rental")) return "car";
  if (catName.includes("mod") || catName.includes("tuning") || catName.includes("wrap")) return "modification";
  if (catName.includes("valet") || catName.includes("detailing") || catName.includes("wash")) return "valet";

  // 4. Specific service detail item & title matching (HIGHEST PRIORITY FOR REAL SERVICES)
  const serviceText = [
    item.service_name,
    item.service_title,
    item.detail?.[0]?.service_name,
    item.detail?.[0]?.service?.name,
    item.detail?.[0]?.variant_key,
    item.post?.service_description,
    item.service_description,
    item.damage_description,
    item.special_conditions,
    item.notes,
    item.instructions,
  ]
    .filter(Boolean)
    .join(" ")
    .toLowerCase();

  // Mechanical services (diagnostics, brakes, oil, engine, clutch, suspension, etc.)
  if (
    serviceText.includes("diagnostic") ||
    serviceText.includes("engine") ||
    serviceText.includes("mechanic") ||
    serviceText.includes("brake") ||
    serviceText.includes("clutch") ||
    serviceText.includes("suspension") ||
    serviceText.includes("radiator") ||
    serviceText.includes("timing belt") ||
    serviceText.includes("oil change") ||
    serviceText.includes("oil filter") ||
    serviceText.includes("battery replacement") ||
    serviceText.includes("exhaust repair") ||
    serviceText.includes("shock absorber") ||
    serviceText.includes("coolant")
  ) {
    return "mechanical";
  }

  // Tyre services
  if (
    serviceText.includes("tyre") ||
    serviceText.includes("tire") ||
    serviceText.includes("puncture") ||
    serviceText.includes("wheel fitting")
  ) {
    return "tyre";
  }

  // Emergency / Roadside assistance
  if (
    serviceText.includes("recovery") ||
    serviceText.includes("breakdown") ||
    serviceText.includes("towing") ||
    serviceText.includes("jump start") ||
    serviceText.includes("lockout") ||
    serviceText.includes("emergency roadside")
  ) {
    return "emergency";
  }

  // Bodywork & Paint repairs
  if (
    serviceText.includes("bodywork") ||
    serviceText.includes("dent repair") ||
    serviceText.includes("scratch repair") ||
    serviceText.includes("paint repair") ||
    serviceText.includes("bumper repair") ||
    serviceText.includes("respray") ||
    serviceText.includes("panel repair")
  ) {
    return "bodywork";
  }

  // Alloy Wheel Refurbishment
  if (
    serviceText.includes("alloy") ||
    serviceText.includes("rim refurb") ||
    serviceText.includes("diamond cut") ||
    serviceText.includes("powder coat") ||
    serviceText.includes("wheel refurb")
  ) {
    return "alloy";
  }

  // Modifications & Tuning
  if (
    serviceText.includes("remap") ||
    serviceText.includes("ecu tuning") ||
    serviceText.includes("tuning") ||
    serviceText.includes("exhaust mod") ||
    serviceText.includes("car wrap") ||
    serviceText.includes("window tint") ||
    serviceText.includes("dechrome")
  ) {
    return "modification";
  }

  // Valet & Detailing
  if (
    serviceText.includes("full interior valet") ||
    serviceText.includes("full exterior valet") ||
    serviceText.includes("valet") ||
    serviceText.includes("detailing") ||
    serviceText.includes("ceramic coat") ||
    serviceText.includes("machine polish") ||
    serviceText.includes("car wash")
  ) {
    return "valet";
  }

  // 5. Chauffeur vs Car Hire detection when car entity exists
  if (item.car || item.car_id || item.car_bookings) {
    if (serviceText.includes("hire") || serviceText.includes("rental") || serviceText.includes("self drive") || item.car?.service_category === "car_hire") {
      return "car";
    }
    return "chauffeur";
  }

  // 6. Provider company name matching ONLY for specific service specialties (never generic names like rohit)
  const provName = String(item.provider?.company_name || item.provider_name || "").toLowerCase();
  if (provName.includes("valet studio") || provName.includes("detailing hub")) {
    return "valet";
  }
  if (provName.includes("mechanic") || provName.includes("auto repair") || provName.includes("garage")) {
    return "mechanical";
  }
  if (provName.includes("tyre fitting") || provName.includes("tire centre")) {
    return "tyre";
  }
  if (provName.includes("body shop") || provName.includes("accident repair")) {
    return "bodywork";
  }
  if (provName.includes("roadside assistance") || provName.includes("breakdown recovery")) {
    return "emergency";
  }

  return "service";
}

/**
 * Get readable category label
 */
export function getServiceCategoryLabel(type: BookingServiceType): string {
  switch (type) {
    case "chauffeur":
      return "Chauffeur Fleet";
    case "car":
      return "Car Hire";
    case "tyre":
      return "Tyre Fitting & Repair";
    case "emergency":
      return "Emergency Roadside";
    case "valet":
      return "Valet & Detailing";
    case "bodywork":
      return "Bodywork Repairs";
    case "alloy":
      return "Alloy Wheel Services";
    case "modification":
      return "Modifications & Tuning";
    case "mechanical":
      return "Mechanical Repairs";
    default:
      return "Vehicle Maintenance";
  }
}

/**
 * Get accurate category name dynamically from backend response or service type
 */
export function getCategoryName(
  raw: any,
  serviceType: BookingServiceType,
  meta?: any,
  localConfirmed?: any
): string {
  const rawCatName =
    raw.category?.name ||
    raw.category_name ||
    raw.sub_category?.name ||
    raw.sub_category_name ||
    (Array.isArray(raw.detail) && (raw.detail[0]?.service?.category?.name || raw.detail[0]?.category?.name));

  if (rawCatName && typeof rawCatName === "string" && rawCatName.trim().length > 0) {
    const trimmed = rawCatName.trim();
    if (/mechanic/i.test(trimmed)) return "Mechanical Repairs";
    if (/bodywork/i.test(trimmed)) return "Bodywork Repairs";
    if (/alloy/i.test(trimmed)) return "Alloy Wheel Services";
    if (/tyre|tire/i.test(trimmed)) return "Tyre Fitting & Repair";
    if (/emergency|recovery/i.test(trimmed)) return "Emergency Roadside";
    if (/valet|detail/i.test(trimmed)) return "Valet & Detailing";
    if (/chauffeur/i.test(trimmed)) return "Chauffeur Fleet";
    if (/hire|rental/i.test(trimmed)) return "Car Hire";
    if (/mod/i.test(trimmed)) return "Modifications & Tuning";
    return trimmed;
  }

  if (meta?.serviceCategoryName) return meta.serviceCategoryName;
  if (localConfirmed?.serviceCategoryName) return localConfirmed.serviceCategoryName;

  return getServiceCategoryLabel(serviceType);
}

function parseJsonIfString(val: any): any {
  if (!val) return val;
  if (typeof val === "object") return val;
  if (typeof val === "string") {
    const trimmed = val.trim();
    if (
      (trimmed.startsWith("{") && trimmed.endsWith("}")) ||
      (trimmed.startsWith("[") && trimmed.endsWith("]"))
    ) {
      try {
        return JSON.parse(trimmed);
      } catch {
        return val;
      }
    }
  }
  return val;
}

export function isGenericPlaceholderAddress(addr: any): boolean {
  if (!addr) return true;
  if (typeof addr === "number") return true;
  const str = String(
    typeof addr === "string"
      ? addr
      : (addr.address ||
        addr.service_address ||
        addr.location_address ||
        addr.locationAddress ||
        addr.street ||
        addr.city ||
        addr.formatted_address ||
        addr.house ||
        "")
  ).trim().toLowerCase();
  if (!str || str === "null" || str === "undefined") return true;
  if (/^\d+$/.test(str)) return true; // Just a database ID
  if (str === "customer" || str === "provider" || str === "workshop") return true;
  if (
    str === "customer location" ||
    str === "customer location, united kingdom" ||
    str === "customer location, uk" ||
    str === "london, uk (customer location)"
  ) {
    return true;
  }
  return false;
}

export function extractReadableAddress(addr: any): string {
  if (!addr) return "";
  if (typeof addr === "number") return ""; // Ignore numeric database IDs like 6
  if (isGenericPlaceholderAddress(addr)) return "";
  const parsed = parseJsonIfString(addr);

  if (typeof parsed === "string") {
    const trimmed = parsed.trim();
    if (isGenericPlaceholderAddress(trimmed)) {
      return "";
    }
    if (trimmed.startsWith("{") && trimmed.endsWith("}")) {
      try {
        const nested = JSON.parse(trimmed);
        return extractReadableAddress(nested);
      } catch {
        return trimmed;
      }
    }
    return trimmed;
  }

  if (typeof parsed === "object" && parsed !== null) {
    // If it contains a nested location_address string
    if (typeof parsed.location_address === "string" && !isGenericPlaceholderAddress(parsed.location_address)) {
      const nested = parseJsonIfString(parsed.location_address);
      if (typeof nested === "object" && nested !== null) {
        return extractReadableAddress(nested);
      }
      return parsed.location_address.trim();
    }
    if (typeof parsed.locationAddress === "string" && !isGenericPlaceholderAddress(parsed.locationAddress)) {
      return parsed.locationAddress.trim();
    }

    const rawHouse = (parsed.house || parsed.flat || "").toString().trim();
    const rawFloor = (parsed.floor || "").toString().trim();
    const rawStreet = (parsed.street || "").toString().trim();

    const addrStr =
      parsed.address ||
      parsed.location_address ||
      parsed.locationAddress ||
      parsed.service_address ||
      parsed.street ||
      parsed.formatted_address ||
      parsed.address_line_1 ||
      parsed.address_label ||
      "";
    const cityStr = parsed.city || parsed.town || parsed.district || "";
    const zipStr = parsed.zip_code || parsed.postcode || parsed.zip || parsed.postal_code || "";
    const countryStr = parsed.country || "";

    const cleanAddrStr = typeof addrStr === "string" && addrStr.trim() !== "null" && !isGenericPlaceholderAddress(addrStr) ? addrStr.trim() : "";
    const cleanCityStr = typeof cityStr === "string" && cityStr.trim() !== "null" ? cityStr.trim() : "";
    const cleanZipStr = typeof zipStr === "string" && zipStr.trim() !== "null" ? zipStr.trim() : "";
    const cleanCountryStr = typeof countryStr === "string" && countryStr.trim() !== "null" ? countryStr.trim() : "";

    // Format house
    let houseStr = "";
    if (rawHouse && rawHouse !== "null") {
      const lowerAddr = cleanAddrStr.toLowerCase();
      if (!lowerAddr.includes(rawHouse.toLowerCase())) {
        houseStr = /flat|house|apt|suite|unit/i.test(rawHouse) ? rawHouse : `Flat/House: ${rawHouse}`;
      }
    }

    // Format floor
    let floorStr = "";
    if (rawFloor && rawFloor !== "null") {
      const lowerAddr = cleanAddrStr.toLowerCase();
      if (!lowerAddr.includes(rawFloor.toLowerCase())) {
        floorStr = /floor/i.test(rawFloor) ? rawFloor : `Floor ${rawFloor}`;
      }
    }

    // Format street
    let streetStr = "";
    if (rawStreet && rawStreet !== "null") {
      const lowerAddr = cleanAddrStr.toLowerCase();
      if (!lowerAddr.includes(rawStreet.toLowerCase())) {
        streetStr = rawStreet;
      }
    }

    const parts: string[] = [];
    if (houseStr) parts.push(houseStr);
    if (floorStr) parts.push(floorStr);
    if (streetStr) parts.push(streetStr);
    if (cleanAddrStr) parts.push(cleanAddrStr);
    if (cleanCityStr && !cleanAddrStr.toLowerCase().includes(cleanCityStr.toLowerCase())) {
      parts.push(cleanCityStr);
    }
    if (cleanZipStr && !cleanAddrStr.toLowerCase().includes(cleanZipStr.toLowerCase())) {
      parts.push(cleanZipStr);
    }
    if (cleanCountryStr && !cleanAddrStr.toLowerCase().includes(cleanCountryStr.toLowerCase())) {
      parts.push(cleanCountryStr);
    }

    const cleanParts = parts.filter(
      (p) => Boolean(p && typeof p === "string" && p.trim().length > 0 && p.trim() !== "null" && !/^\d+$/.test(p.trim()))
    );

    if (cleanParts.length > 0) {
      return cleanParts.join(", ");
    }

    if (parsed.address_label && typeof parsed.address_label === "string" && !isGenericPlaceholderAddress(parsed.address_label)) {
      return parsed.address_label;
    }
    if (parsed.location && typeof parsed.location === "string" && !isGenericPlaceholderAddress(parsed.location)) {
      return parsed.location;
    }
    if (parsed.name && typeof parsed.name === "string" && !isGenericPlaceholderAddress(parsed.name)) {
      return parsed.name;
    }
  }

  return "";
}

/**
 * Universal helper to get the best complete formatted display address for any booking
 */
export function getBookingDisplayAddress(item: any): string {
  if (!item) return "";

  const raw = item.raw || {};
  const candidates = [
    item.locationAddress,
    raw.location_address,
    raw.locationAddress,
    raw.service_address_location,
    item.serviceAddress,
    raw.service_address,
    raw.post?.location_address,
    raw.post?.service_address,
    raw.booking_post?.location_address,
    raw.booking_post?.service_address,
    raw.booking?.service_address,
    raw.booking?.location_address,
    item.pickupLocation,
    raw.pickup_location,
    raw.delivery_address,
    raw.customer_address,
    raw.address,
  ];

  let bestAddr = "";
  for (const c of candidates) {
    if (!c || isGenericPlaceholderAddress(c)) continue;
    const extracted = extractReadableAddress(c);
    if (extracted && !isGenericPlaceholderAddress(extracted)) {
      bestAddr = extracted;
      break;
    }
  }

  // Also check dynamic keys on raw
  if (!bestAddr && typeof raw === "object" && raw !== null) {
    for (const [k, v] of Object.entries(raw)) {
      if (/location|address/i.test(k) && v && !isGenericPlaceholderAddress(v)) {
        const ext = extractReadableAddress(v);
        if (ext && !isGenericPlaceholderAddress(ext)) {
          bestAddr = ext;
          break;
        }
      }
    }
  }

  // Extract house & floor
  const house = (
    item.house ||
    raw.house ||
    raw.flat ||
    (typeof raw.service_address === "object" ? raw.service_address?.house || raw.service_address?.flat : "") ||
    (typeof raw.location_address === "object" ? raw.location_address?.house || raw.location_address?.flat : "") ||
    ""
  ).toString().trim();

  const floor = (
    item.floor ||
    raw.floor ||
    (typeof raw.service_address === "object" ? raw.service_address?.floor : "") ||
    (typeof raw.location_address === "object" ? raw.location_address?.floor : "") ||
    ""
  ).toString().trim();

  const street = (
    item.street ||
    raw.street ||
    (typeof raw.service_address === "object" ? raw.service_address?.street : "") ||
    (typeof raw.location_address === "object" ? raw.location_address?.street : "") ||
    ""
  ).toString().trim();

  const city = (
    item.city ||
    raw.city ||
    (typeof raw.service_address === "object" ? raw.service_address?.city : "") ||
    (typeof raw.location_address === "object" ? raw.location_address?.city : "") ||
    ""
  ).toString().trim();

  const postcode = (
    item.postcode ||
    raw.postcode ||
    raw.locationPostcode ||
    (typeof raw.service_address === "object" ? raw.service_address?.zip_code || raw.service_address?.postcode : "") ||
    (typeof raw.location_address === "object" ? raw.location_address?.zip_code || raw.location_address?.postcode : "") ||
    ""
  ).toString().trim();

  if (bestAddr) {
    const lower = bestAddr.toLowerCase();
    const prefixes: string[] = [];
    if (house && !lower.includes(house.toLowerCase())) {
      prefixes.push(house);
    }
    if (floor && !lower.includes(floor.toLowerCase())) {
      prefixes.push(/floor/i.test(floor) ? floor : `Floor ${floor}`);
    }
    if (street && !lower.includes(street.toLowerCase())) {
      prefixes.push(street);
    }
    if (prefixes.length > 0) {
      bestAddr = `${prefixes.join(", ")}, ${bestAddr}`;
    }
    if (city && !bestAddr.toLowerCase().includes(city.toLowerCase())) {
      bestAddr = `${bestAddr}, ${city}`;
    }
    if (postcode && !bestAddr.toLowerCase().includes(postcode.toLowerCase())) {
      bestAddr = `${bestAddr}, ${postcode}`;
    }
    return bestAddr;
  }

  // Fallback with house, floor, street, city, postcode
  if (house || floor || street || city || postcode) {
    const parts = [
      house ? house : "",
      floor ? (/floor/i.test(floor) ? floor : `Floor ${floor}`) : "",
      street ? street : "",
      city ? city : "",
      postcode ? postcode : "",
    ].filter(Boolean);
    if (parts.length > 0) {
      return parts.join(", ");
    }
  }

  // Fallback to locally stored user address if available
  if (typeof window !== "undefined") {
    const localAddr = localStorage.getItem("user_address") || localStorage.getItem("service_address");
    if (localAddr && !isGenericPlaceholderAddress(localAddr)) {
      const ext = extractReadableAddress(localAddr);
      if (ext && !isGenericPlaceholderAddress(ext)) {
        return ext;
      }
    }
  }

  if (item.coordinates?.latitude && Number(item.coordinates.latitude) !== 0) {
    return `Service Area (${Number(item.coordinates.latitude).toFixed(4)}, ${Number(item.coordinates.longitude).toFixed(4)})`;
  }

  return "";
}

export function parseBookingTimestamp(item: any): number {
  if (!item) return 0;
  // 1. Try explicit createdAt / created_at
  const created = item.createdAt || item.created_at || item.raw?.created_at || item.raw?.createdAt;
  if (created) {
    const t = new Date(String(created).replace(" ", "T")).getTime();
    if (!isNaN(t) && t > 0) return t;
  }
  // 2. Try scheduleDate / service_schedule
  const sched = item.scheduleDate || item.service_schedule || item.raw?.service_schedule || item.raw?.scheduledDate;
  if (sched) {
    const t = new Date(String(sched).replace(" ", "T")).getTime();
    if (!isNaN(t) && t > 0) return t;
  }
  // 3. Try timestamp inside ID (e.g. MMC-1790680687259 or MMC-MEC-123456)
  const idStr = String(item.id || item.rawId || item.readableId || item.booking_id || "");
  const numMatches = idStr.match(/\d{6,}/g);
  if (numMatches && numMatches.length > 0) {
    for (const numStr of numMatches) {
      const val = Number(numStr);
      if (!isNaN(val) && val > 0) {
        if (val > 1000000000000) return val; // ms timestamp
        if (val > 1000000000) return val * 1000; // sec timestamp
        return val;
      }
    }
  }
  return 0;
}

export function cleanReadableText(text: any): string {
  if (!text) return "";
  const parsed = parseJsonIfString(text);
  if (typeof parsed === "string") {
    let s = parsed.trim();
    if (s.toLowerCase().startsWith("customer service location:")) {
      s = s.slice("customer service location:".length).trim();
    }
    return s;
  }
  if (typeof parsed === "object" && parsed !== null) {
    if (parsed.address) return extractReadableAddress(parsed);
    if (parsed.notes) return cleanReadableText(parsed.notes);
    if (parsed.description) return cleanReadableText(parsed.description);
    return "";
  }
  return String(text);
}

/**
 * Normalize any API raw booking item into a unified format
 */
export function normalizeBooking(raw: any, fallbackType?: BookingServiceType): UnifiedBookingItem {
  const isChauffeur = Boolean(raw.car || raw.car_id || raw.drop_location || raw.pickup_type);
  const serviceType: BookingServiceType = fallbackType && fallbackType !== "all" ? fallbackType : detectServiceType(raw);

  // ID extraction
  const rawId = raw.booking_id || raw.id || raw.readable_id || `MMC-${Date.now()}`;
  const idStr = String(raw.booking_id || raw.id || raw.readable_id || rawId);

  // Retrieve cached local metadata or confirmed booking records for this item
  const localIdCandidates = [
    idStr,
    String(rawId),
    raw.readable_id ? String(raw.readable_id) : "",
    raw.booking_id ? String(raw.booking_id) : "",
    raw.id ? String(raw.id) : "",
    raw.post_id ? String(raw.post_id) : "",
  ]
    .filter(Boolean)
    .map((s) => s.toLowerCase().trim());

  let meta: any = null;
  let localConfirmed: any = null;
  let pendingSession: any = null;

  if (typeof window !== "undefined") {
    // 1. Check mmc_bookings_metadata
    for (const key of localIdCandidates) {
      const m = getBookingMeta(key);
      if (m) {
        meta = m;
        break;
      }
    }

    // 2. Check mmc_confirmed_bookings
    try {
      const rawConfirmed = localStorage.getItem("mmc_confirmed_bookings");
      if (rawConfirmed) {
        const list: any[] = JSON.parse(rawConfirmed);
        localConfirmed = list.find((b: any) => {
          if (!b) return false;
          const bCandidates = [
            b.id,
            b.rawId,
            b.readableId,
            b.booking_id,
            b.post_id,
          ]
            .filter(Boolean)
            .map((s: any) => String(s).toLowerCase().trim());
          return localIdCandidates.some((c) => bCandidates.includes(c));
        });
      }
    } catch { }

    // 3. Check mmc_pending_booking in sessionStorage
    try {
      const rawPending = sessionStorage.getItem("mmc_pending_booking");
      if (rawPending) {
        const p = JSON.parse(rawPending);
        if (p) {
          const pCandidates = [
            p.booking_id,
            p.readable_id,
            p.id,
            p.post_id,
          ]
            .filter(Boolean)
            .map((s: any) => String(s).toLowerCase().trim());
          if (localIdCandidates.some((c) => pCandidates.includes(c))) {
            pendingSession = p;
          }
        }
      }
    } catch { }
  }

  // Status mapping
  const rawStatus = (raw.booking_status || raw.status || localConfirmed?.status || "pending").toLowerCase();
  let status: "pending" | "accepted" | "ongoing" | "completed" | "canceled" = "pending";
  if (["completed", "delivered", "done"].includes(rawStatus)) status = "completed";
  else if (["accepted", "confirmed", "assigned"].includes(rawStatus)) status = "accepted";
  else if (["ongoing", "in_progress", "in-service", "dispatched", "en_route"].includes(rawStatus)) status = "ongoing";
  else if (["canceled", "cancelled", "rejected", "declined"].includes(rawStatus)) status = "canceled";
  else status = "pending";

  const statusDisplay = status.charAt(0).toUpperCase() + status.slice(1);

  // Payment info — correctly handle partial payments & local confirmed payment flags
  let rawDueAmount =
    raw.due_amount !== undefined && raw.due_amount !== null
      ? Number(raw.due_amount)
      : meta?.dueAmount !== undefined
        ? Number(meta.dueAmount)
        : localConfirmed?.dueAmount !== undefined
          ? Number(localConfirmed.dueAmount)
          : undefined;

  let rawPaidAmount =
    raw.paid_amount !== undefined && raw.paid_amount !== null
      ? Number(raw.paid_amount)
      : meta?.paidAmount !== undefined
        ? Number(meta.paidAmount)
        : localConfirmed?.paidAmount !== undefined
          ? Number(localConfirmed.paidAmount)
          : undefined;

  // Check if Demandium returned partial_payments or booking_partial_payments array
  const partialsArray =
    Array.isArray(raw.booking_partial_payments) && raw.booking_partial_payments.length > 0
      ? raw.booking_partial_payments
      : Array.isArray(raw.partial_payments) && raw.partial_payments.length > 0
        ? raw.partial_payments
        : Array.isArray(raw.bookingPartialPayments) && raw.bookingPartialPayments.length > 0
          ? raw.bookingPartialPayments
          : [];

  if (partialsArray.length > 0) {
    const latestPartial = partialsArray[partialsArray.length - 1];
    if (latestPartial?.due_amount !== undefined && latestPartial?.due_amount !== null) {
      rawDueAmount = Number(latestPartial.due_amount);
    }
    if (latestPartial?.paid_amount !== undefined && latestPartial?.paid_amount !== null) {
      rawPaidAmount = Number(latestPartial.paid_amount);
    }
    const sumPaid = partialsArray.reduce((acc: number, p: any) => acc + Number(p.paid_amount || 0), 0);
    if (sumPaid > 0) {
      rawPaidAmount = sumPaid;
    }
  }

  // Detect partial payment flag across Demandium API, metadata, and local state
  const isPartialFlag = Boolean(
    raw.is_partial === 1 ||
    raw.is_partial === "1" ||
    raw.is_partial === true ||
    raw.is_paid === 2 ||
    raw.is_paid === "2" ||
    (raw.payment_status && String(raw.payment_status).toLowerCase().includes("part")) ||
    partialsArray.length > 0 ||
    meta?.is_partial === 1 ||
    meta?.isPartiallyPaid === true ||
    localConfirmed?.isPartiallyPaid === true ||
    localConfirmed?.is_partial === 1 ||
    pendingSession?.is_partial === 1 ||
    pendingSession?.is_partial === true ||
    (rawDueAmount !== undefined && rawDueAmount > 0 && ((rawPaidAmount !== undefined && rawPaidAmount > 0) || raw.is_paid === 1 || raw.is_paid === "1"))
  );

  let isPaid = false;
  let isPartiallyPaid = false;

  if (isPartialFlag) {
    // If it is a partial booking, it is ONLY fully paid if due is 0 and paid amount covers the total
    if (rawDueAmount !== undefined && rawDueAmount <= 0 && rawPaidAmount !== undefined && rawPaidAmount > 0) {
      isPaid = true;
      isPartiallyPaid = false;
      rawDueAmount = 0;
    } else {
      isPaid = false;
      isPartiallyPaid = true;
    }
  } else {
    // Normal booking full-payment check
    const isExplicitlyPaidBackend = Boolean(
      (raw.payment_status === "paid" || raw.is_paid === 1 || raw.is_paid === "1" || raw.is_paid === true) &&
      (rawDueAmount === undefined || rawDueAmount === null || Number(rawDueAmount) <= 0) &&
      !String(raw.payment_status || "").toLowerCase().includes("part")
    );

    const isExplicitlyPaidMeta = Boolean(
      meta?.isPaid === true &&
      meta?.isPartiallyPaid !== true &&
      (meta?.dueAmount === undefined || meta?.dueAmount === null || Number(meta?.dueAmount) <= 0)
    );

    const isExplicitlyPaidLocal = Boolean(
      localConfirmed?.isPaid === true &&
      localConfirmed?.isPartiallyPaid !== true &&
      (localConfirmed?.dueAmount === undefined || localConfirmed?.dueAmount === null || Number(localConfirmed?.dueAmount) <= 0)
    );

    isPaid = isExplicitlyPaidBackend || isExplicitlyPaidMeta || isExplicitlyPaidLocal;
    isPartiallyPaid = false;
    if (isPaid) {
      rawDueAmount = 0;
    }
  }

  const paymentStatus = isPaid ? "Paid" : isPartiallyPaid ? "Partially Paid" : "Pending Payment";
  let paymentMethod = "Online (Stripe)";
  if (raw.payment_method || localConfirmed?.paymentMethod) {
    const cleanMethod = String(raw.payment_method || localConfirmed?.paymentMethod).replace(/_/g, " ");
    paymentMethod = /cash/i.test(cleanMethod) ? "Online Payment" : cleanMethod;
  }

  // Calculate detail items sum if detail array exists
  const rawDueSum = Number(raw.paid_amount || 0) + Number(raw.due_amount || 0);
  const detailSum = Array.isArray(raw.detail)
    ? raw.detail.reduce((sum: number, d: any) => {
      const cost = Number(d.total_cost || d.service_cost || 0);
      const qty = Number(d.quantity || 1);
      return sum + (d.total_cost ? cost : cost * qty);
    }, 0)
    : 0;

  // Resolve total amount from all possible candidates with priority
  const rawCandidatePrices = [
    raw.total_booking_amount,
    raw.total_amount,
    raw.booking_amount,
    raw.offered_price,
    raw.bid?.offered_price,
    raw.bids?.[0]?.offered_price,
    raw.post?.bids?.[0]?.offered_price,
    raw.post_bid?.offered_price,
    raw.price,
    raw.service_cost,
    raw.amount,
    raw.selectedTyrePrice,
    rawDueSum > 0 ? rawDueSum : null,
    detailSum > 0 ? detailSum : null,
    meta?.price,
    meta?.totalAmount,
    localConfirmed?.totalAmount,
    localConfirmed?.price,
    pendingSession?.price,
    pendingSession?.deposit_amount,
  ];

  let resolvedPrice = 0;
  for (const p of rawCandidatePrices) {
    if (p !== undefined && p !== null && p !== "") {
      const num = typeof p === "number" ? p : parseFloat(String(p));
      if (!isNaN(num) && num > 0) {
        resolvedPrice = num;
        break;
      }
    }
  }
  const totalAmount = resolvedPrice;

  // Parse Raw Address Object for contact & coordinates
  const rawAddressObj = parseJsonIfString(
    raw.service_address ||
    raw.location_address ||
    raw.locationAddress ||
    raw.service_address_location ||
    raw.delivery_address ||
    raw.post?.location_address ||
    raw.post?.service_address ||
    raw.booking_post?.location_address ||
    raw.booking_post?.service_address ||
    raw.booking?.location_address ||
    raw.booking?.service_address ||
    localConfirmed?.serviceAddress
  );

  // Address candidate pool across all known Demandium / MMC fields
  const addressCandidates = [
    raw.location_address,
    raw.locationAddress,
    raw.service_address,
    raw.service_address_location,
    raw.post?.location_address,
    raw.post?.service_address,
    raw.booking_post?.location_address,
    raw.booking_post?.service_address,
    raw.booking?.location_address,
    raw.booking?.service_address,
    raw.customer_address,
    raw.customer?.address,
    raw.customer?.addresses?.[0],
    raw.delivery_address,
    raw.pickup_location,
    raw.serviceAddress,
    raw.post?.address,
    raw.post?.location,
    raw.booking_post?.address,
    raw.service_address?.address,
    raw.service_address?.street,
    raw.service_address?.address_label,
    raw.user_address,
    raw.address,
    raw.location,
    localConfirmed?.serviceAddress,
    localConfirmed?.locationAddress,
    localConfirmed?.pickupLocation,
    meta?.serviceAddress,
    meta?.locationAddress,
    meta?.pickupLocation,
    pendingSession?.service_address,
    pendingSession?.locationAddress,
    pendingSession?.address,
    raw.postcode,
    raw.locationPostcode,
    localConfirmed?.postcode,
    meta?.postcode,
    pendingSession?.postcode,
  ];

  let resolvedServiceAddress = "";
  for (const candidate of addressCandidates) {
    if (!candidate || isGenericPlaceholderAddress(candidate)) continue;
    const extracted = extractReadableAddress(candidate);
    if (extracted && extracted.length > 0 && !isGenericPlaceholderAddress(extracted)) {
      resolvedServiceAddress = extracted;
      break;
    }
  }

  // Dynamic fallback scan on raw keys if still empty
  if (!resolvedServiceAddress && typeof raw === "object" && raw !== null) {
    for (const [key, val] of Object.entries(raw)) {
      if (/location|address/i.test(key) && val && !isGenericPlaceholderAddress(val)) {
        const extracted = extractReadableAddress(val);
        if (extracted && extracted.length > 0 && !isGenericPlaceholderAddress(extracted)) {
          resolvedServiceAddress = extracted;
          break;
        }
      }
    }
  }

  // Extract house & floor from all potential sources
  const house = (
    raw.house ||
    raw.flat ||
    (typeof rawAddressObj === "object" ? rawAddressObj?.house || rawAddressObj?.flat : "") ||
    (typeof raw.service_address === "object" ? raw.service_address?.house || raw.service_address?.flat : "") ||
    (typeof raw.location_address === "object" ? raw.location_address?.house || raw.location_address?.flat : "") ||
    localConfirmed?.house ||
    meta?.house ||
    pendingSession?.house ||
    ""
  ).toString().trim();

  const floor = (
    raw.floor ||
    (typeof rawAddressObj === "object" ? rawAddressObj?.floor : "") ||
    (typeof raw.service_address === "object" ? raw.service_address?.floor : "") ||
    (typeof raw.location_address === "object" ? raw.location_address?.floor : "") ||
    localConfirmed?.floor ||
    meta?.floor ||
    pendingSession?.floor ||
    ""
  ).toString().trim();

  const street = (
    raw.street ||
    (typeof rawAddressObj === "object" ? rawAddressObj?.street : "") ||
    (typeof raw.service_address === "object" ? raw.service_address?.street : "") ||
    (typeof raw.location_address === "object" ? raw.location_address?.street : "") ||
    localConfirmed?.street ||
    meta?.street ||
    pendingSession?.street ||
    ""
  ).toString().trim();

  const city = (
    raw.city ||
    (typeof rawAddressObj === "object" ? rawAddressObj?.city : "") ||
    (typeof raw.service_address === "object" ? raw.service_address?.city : "") ||
    (typeof raw.location_address === "object" ? raw.location_address?.city : "") ||
    localConfirmed?.city ||
    meta?.city ||
    pendingSession?.city ||
    ""
  ).toString().trim();

  // If house/floor/street exist, ensure they are prepended to resolvedServiceAddress if not already included
  if (resolvedServiceAddress && (house || floor || street)) {
    const extraParts: string[] = [];
    if (house && !resolvedServiceAddress.toLowerCase().includes(house.toLowerCase())) {
      extraParts.push(/flat|house|apt|suite|unit/i.test(house) ? house : `Flat/House: ${house}`);
    }
    if (floor && !resolvedServiceAddress.toLowerCase().includes(floor.toLowerCase())) {
      extraParts.push(/floor/i.test(floor) ? floor : `Floor ${floor}`);
    }
    if (street && !resolvedServiceAddress.toLowerCase().includes(street.toLowerCase())) {
      extraParts.push(street);
    }
    if (extraParts.length > 0) {
      resolvedServiceAddress = `${extraParts.join(", ")}, ${resolvedServiceAddress}`;
    }
  } else if (!resolvedServiceAddress && (house || floor || street || city)) {
    const extraParts: string[] = [];
    if (house) extraParts.push(/flat|house|apt|suite|unit/i.test(house) ? house : `Flat/House: ${house}`);
    if (floor) extraParts.push(/floor/i.test(floor) ? floor : `Floor ${floor}`);
    if (street) extraParts.push(street);
    if (city) extraParts.push(city);
    if (raw.postcode || localConfirmed?.postcode || meta?.postcode) {
      extraParts.push(raw.postcode || localConfirmed?.postcode || meta?.postcode);
    }
    resolvedServiceAddress = extraParts.join(", ");
  }

  // Scan notes/special_conditions for postcode or address tags if still missing
  if (!resolvedServiceAddress) {
    const combinedNotes = [
      raw.notes,
      raw.instructions,
      raw.special_conditions,
      raw.damage_description,
      localConfirmed?.notes,
    ]
      .filter(Boolean)
      .join(" ");

    const postcodeMatch =
      combinedNotes.match(/(?:postcode|location|address|zip):\s*([^\n\],]+)/i) ||
      combinedNotes.match(/\b([A-Z]{1,2}[0-9][A-Z0-9]?\s*[0-9][A-Z]{2})\b/i);
    if (postcodeMatch && postcodeMatch[1]) {
      resolvedServiceAddress = postcodeMatch[1].trim();
    }
  }

  // Clean Locations
  const serviceAddress = resolvedServiceAddress || localConfirmed?.serviceAddress || "";

  const pickupLocation =
    extractReadableAddress(raw.pickup_location) ||
    extractReadableAddress(raw.delivery_address) ||
    serviceAddress ||
    localConfirmed?.pickupLocation ||
    "";

  const destinationLocation =
    extractReadableAddress(raw.drop_location) ||
    extractReadableAddress(raw.destination_location) ||
    localConfirmed?.destinationLocation ||
    "";

  const postcode =
    raw.postcode ||
    raw.locationPostcode ||
    raw.post?.postcode ||
    raw.booking_post?.postcode ||
    localConfirmed?.postcode ||
    meta?.postcode ||
    (typeof rawAddressObj === "object" ? rawAddressObj?.zip_code || rawAddressObj?.postcode : "") ||
    "";

  // Title and Image
  let serviceTitle = "";
  let serviceSubtitle = "";
  let image = "";

  if (isChauffeur && raw.car) {
    serviceTitle = `${raw.car.brand || "Luxury Chauffeur"} ${raw.car.model || ""}`.trim();
    serviceSubtitle = raw.car.registration_number ? `Reg: ${raw.car.registration_number}` : (raw.car.car_type?.name || " Car");
    image =
      raw.car.image_full_paths?.[0] ||
      (Array.isArray(raw.car.images) && raw.car.images[0]
        ? `${getBackendRootUrl()}/storage/app/public/car/${raw.car.images[0]}`
        : "https://images.unsplash.com/photo-1549399542-7e3f8b79c341?auto=format&fit=crop&w=400&q=80");
  } else {
    // 1. Check local metadata store
    if (meta?.serviceTitle) {
      serviceTitle = meta.serviceTitle;
    }

    // 2. Check local confirmed booking
    if (!serviceTitle && localConfirmed?.serviceTitle) {
      serviceTitle = localConfirmed.serviceTitle;
    }

    // 3. Check pending session
    if (!serviceTitle && (pendingSession?.service_name || pendingSession?.serviceTitle)) {
      serviceTitle = pendingSession.service_name || pendingSession.serviceTitle;
    }

    // 4. Check detail items array from backend
    if (!serviceTitle && raw.detail && Array.isArray(raw.detail) && raw.detail.length > 0) {
      const firstDetail = raw.detail[0];
      const name = firstDetail.service_name || firstDetail.service?.name;
      if (name) {
        serviceTitle = firstDetail.variant_key && !name.toLowerCase().includes(firstDetail.variant_key.toLowerCase())
          ? `${name} (${firstDetail.variant_key})`
          : name;
      }
      image = firstDetail.service?.thumbnail_full_path || firstDetail.service?.cover_image_full_path || "";
    }

    // 5. Check direct API fields
    if (!serviceTitle) {
      serviceTitle =
        raw.service_name ||
        raw.service?.name ||
        raw.serviceTitle ||
        raw.serviceName ||
        raw.post?.service_description ||
        raw.post?.damage_description ||
        raw.service_description ||
        raw.damage_description ||
        raw.sub_category?.name ||
        raw.category?.name;
    }

    // 6. Extract from special_conditions, notes, damage_description tags
    if (!serviceTitle) {
      const combinedText = [
        raw.special_conditions,
        raw.notes,
        raw.damage_description,
        raw.instructions,
      ]
        .filter(Boolean)
        .join(" ");

      const tagMatch = combinedText.match(/\[(?:Valet|Service|Package):\s*([^\]]+)\]/i);
      if (tagMatch && tagMatch[1]) {
        serviceTitle = tagMatch[1].trim();
      } else if (/full exterior valet/i.test(combinedText)) {
        serviceTitle = "Full Exterior Valet";
      } else if (/interior valet/i.test(combinedText)) {
        serviceTitle = "Full Interior Valet";
      } else if (/full valet/i.test(combinedText)) {
        serviceTitle = "Full Valet & Detailing";
      } else if (/express wash|mini valet/i.test(combinedText)) {
        serviceTitle = "Express Valet Wash";
      } else if (/tyre fitting|tire fitting/i.test(combinedText)) {
        serviceTitle = "Mobile Tyre Fitting";
      } else if (/puncture repair/i.test(combinedText)) {
        serviceTitle = "Tyre Puncture Repair";
      } else if (/roadside|recovery|towing/i.test(combinedText)) {
        serviceTitle = "Emergency Roadside Assistance";
      } else if (/alloy/i.test(combinedText)) {
        serviceTitle = "Alloy Wheel Refurbishment";
      } else if (/bodywork|scratch|dent|paint/i.test(combinedText)) {
        serviceTitle = "Bodywork & Paint Repair";
      }
    }

    // 7. Provider-based intelligence
    if (!serviceTitle && raw.provider?.company_name) {
      const pName = raw.provider.company_name.toLowerCase();
      if (pName.includes("rohit") || pName.includes("valet") || pName.includes("wash") || pName.includes("detail")) {
        serviceTitle = "Full Exterior Valet";
      }
    }

    // 8. Category-based fallback
    if (!serviceTitle) {
      serviceTitle = getServiceCategoryLabel(serviceType);
    }

    // Clean Subtitle
    let rawNotesStr = cleanReadableText(raw.notes || raw.instructions || raw.special_conditions || localConfirmed?.notes);
    if (rawNotesStr.startsWith("[")) {
      rawNotesStr = rawNotesStr.replace(/^\[[^\]]+\]\s*/, "");
    }
    serviceSubtitle = rawNotesStr || (raw.car_registration_number ? `Vehicle: ${raw.car_registration_number}` : "");
    if (!image) {
      image = raw.category?.image_full_path || raw.image || localConfirmed?.image || "";
    }
  }

  // Schedule dates
  let scheduleDate = "";
  let scheduleTime = "";
  let scheduleEndDate = "";
  let scheduleEndTime = "";

  if (raw.service_schedule && String(raw.service_schedule).toLowerCase() !== "null") {
    const parts = String(raw.service_schedule).split(" ");
    scheduleDate = parts[0] || "";
    scheduleTime = parts[1] ? parts[1].slice(0, 5) : "";
  } else if (raw.start_date && String(raw.start_date).toLowerCase() !== "null") {
    scheduleDate = raw.start_date;
    scheduleTime = raw.pickup_time || "";
    scheduleEndDate = raw.end_date || "";
    scheduleEndTime = raw.drop_time || "";
  } else if (raw.scheduledDate) {
    scheduleDate = raw.scheduledDate;
    scheduleTime = raw.scheduledTimeSlot || "";
  } else if (meta?.scheduleDate || localConfirmed?.scheduleDate) {
    scheduleDate = meta?.scheduleDate || localConfirmed?.scheduleDate;
    scheduleTime = meta?.scheduleTime || localConfirmed?.scheduleTime || "";
  } else if (pendingSession?.schedule) {
    const parts = String(pendingSession.schedule).split(" ");
    scheduleDate = parts[0] || "";
    scheduleTime = parts[1] ? parts[1].slice(0, 5) : "";
  } else if (raw.created_at || raw.createdAt) {
    scheduleDate = String(raw.created_at || raw.createdAt).split("T")[0] || String(raw.created_at || raw.createdAt).split(" ")[0];
  }

  const fullScheduleDisplay = scheduleEndDate && scheduleEndDate !== scheduleDate
    ? `${scheduleDate} (${scheduleTime}) to ${scheduleEndDate} (${scheduleEndTime})`
    : `${scheduleDate}${scheduleTime ? ` at ${scheduleTime}` : ""}`;

  // Coordinates
  const coordinates = {
    latitude:
      raw.pickup_coordinates?.latitude ||
      raw.latitude ||
      raw.delivery_latitude ||
      localConfirmed?.coordinates?.latitude ||
      (typeof rawAddressObj === "object" ? rawAddressObj?.lat || rawAddressObj?.latitude : undefined),
    longitude:
      raw.pickup_coordinates?.longitude ||
      raw.longitude ||
      raw.delivery_longitude ||
      localConfirmed?.coordinates?.longitude ||
      (typeof rawAddressObj === "object" ? rawAddressObj?.lon || rawAddressObj?.longitude : undefined),
  };

  const destinationCoordinates = {
    latitude: raw.drop_coordinates?.latitude || localConfirmed?.destinationCoordinates?.latitude,
    longitude: raw.drop_coordinates?.longitude || localConfirmed?.destinationCoordinates?.longitude,
  };

  // Vehicle info
  const vehicleReg = raw.car_registration_number || raw.vehicleRegistration || raw.car?.registration_number || raw.vehicleReg || meta?.vehicleReg || localConfirmed?.vehicleReg;
  const vehicleModel = raw.car_model || raw.vehicleMakeModel || (raw.car ? `${raw.car.brand} ${raw.car.model}` : "") || meta?.vehicleModel || localConfirmed?.vehicleModel;

  // Provider info
  const providerName = raw.provider?.company_name || raw.car?.provider?.company_name || meta?.providerName || localConfirmed?.providerName || pendingSession?.provider?.company_name;
  const providerPhone = raw.provider?.company_phone || raw.car?.provider?.company_phone || localConfirmed?.providerPhone || pendingSession?.provider?.company_phone;

  // Serviceman
  const servicemanName = raw.serviceman?.user
    ? `${raw.serviceman.user.first_name || ""} ${raw.serviceman.user.last_name || ""}`.trim()
    : undefined;
  const servicemanPhone = raw.serviceman?.user?.phone;

  // Items detail
  const items: Array<{ name: string; quantity: number; price: number }> = [];
  if (Array.isArray(raw.detail)) {
    raw.detail.forEach((d: any) => {
      items.push({
        name: d.service_name || d.service?.name || "Item",
        quantity: Number(d.quantity || 1),
        price: Number(d.service_cost || d.total_cost || 0),
      });
    });
  }

  // Compute canonical paid / due amounts to expose on the item
  let computedPaidAmount = 0;
  let computedDueAmount = 0;

  if (isPaid) {
    computedPaidAmount = totalAmount;
    computedDueAmount = 0;
  } else if (isPartiallyPaid) {
    if (rawPaidAmount !== undefined && rawPaidAmount > 0 && rawPaidAmount < totalAmount) {
      computedPaidAmount = rawPaidAmount;
      computedDueAmount = rawDueAmount !== undefined && rawDueAmount > 0 ? rawDueAmount : Math.max(0, totalAmount - rawPaidAmount);
    } else if (rawDueAmount !== undefined && rawDueAmount > 0) {
      computedDueAmount = rawDueAmount;
      computedPaidAmount = Math.max(0, totalAmount - rawDueAmount);
    } else {
      // Default standard deposit (25% deposit, 75% due)
      computedPaidAmount = Number((totalAmount * 0.25).toFixed(2));
      computedDueAmount = Number((totalAmount * 0.75).toFixed(2));
    }
  } else if (rawDueAmount !== undefined && rawDueAmount >= 0) {
    computedDueAmount = rawDueAmount;
    computedPaidAmount = Math.max(0, totalAmount - rawDueAmount);
  } else if (rawPaidAmount !== undefined && rawPaidAmount > 0) {
    computedPaidAmount = rawPaidAmount;
    computedDueAmount = Math.max(0, totalAmount - rawPaidAmount);
  } else if (!isPaid) {
    computedDueAmount = totalAmount;
    computedPaidAmount = 0;
  }

  // Extract readable human booking ID exactly as returned by backend (e.g. 100138, 100002, MMCR100156)
  const isCarService = Boolean(isChauffeur || raw.car || raw.car_id);

  // Helper to validate non-numeric, non-UUID readable string candidates
  const isValidReadableId = (val: any): boolean => {
    if (val === undefined || val === null || val === "") return false;
    const str = String(val).trim();
    if (!str || str === "null" || str === "undefined") return false;
    if (isFakeDummyId(str)) return false;
    if (isUuidStr(str)) return false;
    // Discard cached 8-char sliced hex UUIDs (e.g. BF4927C4) when the item ID is a UUID
    if (/^[0-9A-F]{8}$/.test(str) && /^[0-9a-f]{8}/i.test(idStr)) return false;
    return str.length > 0 && str.length <= 25;
  };

  // Candidate pool across all backend response structures (Demandium regular, car_bookings, nested objects)
  const candidatePool = [
    raw.readable_id,
    raw.readableId,
    raw.booking_readable_id,
    raw.service_booking_id,
    raw.booking?.readable_id,
    raw.car_booking?.readable_id,
    raw.car_bookings?.[0]?.readable_id,
    raw.booking_details?.readable_id,
    raw.post?.readable_id,
    raw.id, // In car/chauffeur bookings, `id` is the numeric booking ID: 100138!
    raw.booking?.id,
    raw.car_booking?.id,
    raw.car_bookings?.[0]?.id,
    raw.booking_id, // If numeric
    raw.order_id,
    raw.reference_id,
    raw.reference,
    raw.booking_reference,
    raw.display_id,
    raw.detail?.[0]?.booking_id,
    raw.detail?.[0]?.readable_id,
    raw.detail?.[0]?.id,
    localConfirmed?.readableId,
    localConfirmed?.booking_id,
    localConfirmed?.id,
    meta?.readableId,
    pendingSession?.readable_id,
    pendingSession?.booking_id,
    pendingSession?.id,
  ];

  let resolvedReadableId: string = "";

  // 1. Highest Priority: Pure numeric ID (e.g. 100138, 100002)
  for (const c of candidatePool) {
    if (isPureNumericId(c)) {
      resolvedReadableId = String(c).trim();
      break;
    }
  }

  // 2. Scan raw keys containing 'id' for numeric 4-8 digit IDs (Demandium range 10000-9999999)
  if (!resolvedReadableId && typeof raw === "object" && raw !== null) {
    for (const [key, val] of Object.entries(raw)) {
      if (key.toLowerCase().includes("id") && isPureNumericId(val)) {
        const num = Number(val);
        if (num >= 10000 && num <= 9999999) {
          resolvedReadableId = String(val).trim();
          break;
        }
      }
    }
  }

  // 3. Scan sub-objects (car_booking, booking, car)
  if (!resolvedReadableId) {
    const subObjs = [raw.car_booking, raw.booking, raw.car, Array.isArray(raw.car_bookings) ? raw.car_bookings[0] : null];
    for (const sub of subObjs) {
      if (sub && typeof sub === "object") {
        for (const [key, val] of Object.entries(sub)) {
          if (key.toLowerCase().includes("id") && isPureNumericId(val)) {
            const num = Number(val);
            if (num >= 10000 && num <= 9999999) {
              resolvedReadableId = String(val).trim();
              break;
            }
          }
        }
        if (resolvedReadableId) break;
      }
    }
  }

  // 4. Second Priority: Valid non-UUID readable strings (e.g. MMC-VAL-1002, MMCR100156)
  if (!resolvedReadableId) {
    for (const c of candidatePool) {
      if (isValidReadableId(c)) {
        resolvedReadableId = String(c).trim();
        break;
      }
    }
  }

  // 5. Always guarantee readableId is a pure numeric Demandium ID in the 100xxx format (e.g. 100177)
  resolvedReadableId = formatToNumericBookingId(resolvedReadableId || idStr);

  // Detect service nature accurately based on serviceType and delivery location
  let serviceNature = "Mobile repair";
  if (serviceType === "bodywork") {
    const loc = String(raw.service_location || raw.service_location_type || "").toLowerCase();
    serviceNature = loc.includes("provider") || loc.includes("workshop") ? "Workshop Paint & Body" : "Mobile Bodywork Repair";
  } else if (serviceType === "valet") {
    const loc = String(raw.service_location || raw.service_location_type || "").toLowerCase();
    serviceNature = loc.includes("station") || loc.includes("provider") ? "Valet Studio" : "Doorstep Mobile Valet";
  } else if (serviceType === "tyre") {
    serviceNature = "Mobile Tyre Fitting";
  } else if (serviceType === "emergency") {
    serviceNature = "Roadside Dispatch";
  } else if (serviceType === "alloy") {
    serviceNature = "Alloy Refurbishment";
  } else if (serviceType === "mechanical") {
    serviceNature = "Mobile Mechanical Repair";
  } else if (serviceType === "modification") {
    serviceNature = "Custom Tuning & Modification";
  } else if (serviceType === "chauffeur") {
    serviceNature = "Chauffeur Service";
  } else if (serviceType === "car") {
    serviceNature = "Car Hire Delivery / Pickup";
  } else {
    const rawNature =
      raw.service_nature ||
      raw.service_location_type ||
      raw.repair_type ||
      raw.booking_nature ||
      raw.delivery_type ||
      "";
    if (typeof rawNature === "string" && rawNature.trim().length > 0) {
      const lower = rawNature.toLowerCase();
      if (lower.includes("mobile")) {
        serviceNature = "Mobile repair";
      } else if (lower.includes("workshop") || lower.includes("garage")) {
        serviceNature = "Workshop service";
      } else if (lower.includes("hire") || lower.includes("rental")) {
        serviceNature = "Car Hire";
      } else {
        serviceNature = rawNature.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
      }
    } else {
      serviceNature = "Doorstep Service";
    }
  }

  // Extract partial payment transactions list
  const partialPayments: Array<{
    id?: string;
    paid_amount: number;
    due_amount: number;
    payment_method?: string;
    created_at?: string;
  }> = [];

  if (Array.isArray(raw.partial_payments) && raw.partial_payments.length > 0) {
    raw.partial_payments.forEach((p: any) => {
      partialPayments.push({
        id: p.id ? String(p.id) : undefined,
        paid_amount: Number(p.paid_amount || 0),
        due_amount: Number(p.due_amount || 0),
        payment_method: p.payment_method ? String(p.payment_method).replace(/_/g, " ") : paymentMethod,
        created_at: p.created_at || raw.created_at,
      });
    });
  } else if (computedPaidAmount > 0) {
    partialPayments.push({
      paid_amount: computedPaidAmount,
      due_amount: computedDueAmount,
      payment_method: paymentMethod,


      created_at: raw.created_at || raw.createdAt,
    });
  }











  return {
    id: idStr,
    rawId,
    readableId: resolvedReadableId,
    serviceNature,
    partialPayments,
    serviceType,
    serviceCategoryName: getCategoryName(raw, serviceType, meta, localConfirmed),
    serviceTitle,
    serviceSubtitle,
    image,
    status,
    statusDisplay,
    isPaid,
    isPartiallyPaid,
    paidAmount: computedPaidAmount,
    dueAmount: computedDueAmount,
    paymentStatus,
    paymentMethod,
    totalAmount,
    currency: "£",
    scheduleDate,
    scheduleTime,
    scheduleEndDate,
    scheduleEndTime,
    fullScheduleDisplay,
    pickupLocation,
    destinationLocation,
    serviceAddress,
    postcode,
    house: house || undefined,
    floor: floor || undefined,
    street: street || undefined,
    city: city || undefined,
    locationAddress: serviceAddress || pickupLocation || "",
    coordinates,
    destinationCoordinates,
    vehicleReg,
    vehicleModel,
    providerName,
    providerPhone,
    servicemanName,
    servicemanPhone,
    notes: cleanReadableText(raw.notes || raw.instructions),
    items,
    createdAt: raw.created_at || raw.createdAt || new Date().toISOString(),
    raw,
  };
}

/**
 * Fetch All Customer Bookings Across the Entire Platform
 * 1. Queries GET /customer/booking with booking_type=all
 * 2. Queries GET /customer/booking with booking_type=car
 * 3. Reads local assistance records if stored in browser
 * 4. Merges, normalizes, deduplicates and sorts
 */
export async function fetchAllCustomerBookings(
  params: FetchBookingsParams = {}
): Promise<UnifiedBookingItem[]> {
  const unifiedMap = new Map<string, UnifiedBookingItem>();

  const baseParams = {
    limit: params.limit || 50,
    offset: params.offset || 1,
    service_type: params.service_type || "all",
  };

  /**
   * Extracts a flat array of booking objects from any API response content shape
   */
  function extractBookingsFromContent(content: any): any[] {
    if (!content) return [];

    const results: any[] = [];

    // Shape 1: content.data = [...]
    if (content.data && Array.isArray(content.data)) {
      results.push(...content.data);
    }

    // Shape 2: content.regular_bookings.data = [...]
    if (content.regular_bookings?.data && Array.isArray(content.regular_bookings.data)) {
      results.push(...content.regular_bookings.data);
    } else if (content.regular_bookings && Array.isArray(content.regular_bookings)) {
      results.push(...content.regular_bookings);
    }

    // Shape 3: content.bookings.data = [...]
    if (content.bookings?.data && Array.isArray(content.bookings.data)) {
      results.push(...content.bookings.data);
    } else if (content.bookings && Array.isArray(content.bookings)) {
      results.push(...content.bookings);
    }

    // Shape 4: content.car_bookings.data = [...]
    if (content.car_bookings?.data && Array.isArray(content.car_bookings.data)) {
      results.push(...content.car_bookings.data);
    } else if (content.car_bookings && Array.isArray(content.car_bookings)) {
      results.push(...content.car_bookings);
    }

    // Shape 5: content itself is an array
    if (Array.isArray(content) && results.length === 0) {
      results.push(...content);
    }

    return results;
  }

  /**
   * Add a raw booking item to the unified map (avoids duplicates)
   */
  function addToMap(item: any, hintType?: BookingServiceType) {
    if (!item) return;
    const norm = normalizeBooking(item, hintType);
    const key = norm.id.toLowerCase().trim();

    // Find if this booking already exists in unifiedMap under any identifier
    let matchedKey: string | null = unifiedMap.has(key) ? key : null;
    if (!matchedKey) {
      const newKeys = [
        norm.id,
        norm.rawId ? String(norm.rawId) : "",
        norm.readableId ? String(norm.readableId) : "",
        item.id ? String(item.id) : "",
        item.booking_id ? String(item.booking_id) : "",
        item.readable_id ? String(item.readable_id) : "",
      ]
        .filter(Boolean)
        .map((s) => s.toLowerCase().trim());

      for (const [k, v] of unifiedMap.entries()) {
        const vKeys = [
          v.id,
          v.rawId ? String(v.rawId) : "",
          v.readableId ? String(v.readableId) : "",
          v.raw?.id ? String(v.raw.id) : "",
          v.raw?.booking_id ? String(v.raw.booking_id) : "",
          v.raw?.readable_id ? String(v.raw.readable_id) : "",
        ]
          .filter(Boolean)
          .map((s) => s.toLowerCase().trim());

        if (newKeys.some((nk) => vKeys.includes(nk))) {
          matchedKey = k;
          break;
        }
      }
    }

    if (matchedKey) {
      const existing = unifiedMap.get(matchedKey)!;
      // Merge best fields: never lose price, title, or pure numeric readableId
      const bestAmount = norm.totalAmount > 0 ? norm.totalAmount : existing.totalAmount;
      const bestTitle =
        norm.serviceTitle && norm.serviceTitle !== "Specialist Vehicle Service"
          ? norm.serviceTitle
          : existing.serviceTitle;
      const bestPaid = norm.isPaid || existing.isPaid;
      const bestProvider = norm.providerName || existing.providerName;
      const bestSchedule = norm.scheduleDate || existing.scheduleDate;
      const rawBestId =
        norm.readableId && isPureNumericId(norm.readableId)
          ? norm.readableId
          : existing.readableId && isPureNumericId(existing.readableId)
            ? existing.readableId
            : (norm.readableId || existing.readableId);
      const bestReadableId = formatToNumericBookingId(rawBestId || matchedKey);

      // Never overwrite a good address with a placeholder or blank address!
      const bestServiceAddress =
        norm.serviceAddress && !isGenericPlaceholderAddress(norm.serviceAddress)
          ? norm.serviceAddress
          : existing.serviceAddress;
      const bestLocationAddress =
        norm.locationAddress && !isGenericPlaceholderAddress(norm.locationAddress)
          ? norm.locationAddress
          : existing.locationAddress || bestServiceAddress;
      const bestPickupLocation =
        norm.pickupLocation && !isGenericPlaceholderAddress(norm.pickupLocation)
          ? norm.pickupLocation
          : existing.pickupLocation || bestServiceAddress;
      const bestHouse = norm.house || existing.house;
      const bestFloor = norm.floor || existing.floor;
      const bestStreet = norm.street || existing.street;
      const bestCity = norm.city || existing.city;
      const bestPostcode = norm.postcode || existing.postcode;

      unifiedMap.set(matchedKey, {
        ...existing,
        ...norm,
        readableId: bestReadableId,
        totalAmount: bestAmount,
        serviceTitle: bestTitle,
        isPaid: bestPaid,
        providerName: bestProvider,
        scheduleDate: bestSchedule,
        serviceAddress: bestServiceAddress,
        locationAddress: bestLocationAddress,
        pickupLocation: bestPickupLocation,
        house: bestHouse,
        floor: bestFloor,
        street: bestStreet,
        city: bestCity,
        postcode: bestPostcode,
        paidAmount: bestPaid ? bestAmount : norm.paidAmount > 0 ? norm.paidAmount : existing.paidAmount,
      });
    } else {
      unifiedMap.set(key, norm);
    }
  }

  // Pre-fetch customer saved addresses to map any service_address_id
  const addressMap = new Map<string, any>();
  try {
    const addrRes = await apiClient.get("/customer/address", {
      params: { limit: 50, offset: 1 },
    });
    const addrData = addrRes.data?.content?.data || addrRes.data?.content || addrRes.data || [];
    if (Array.isArray(addrData)) {
      addrData.forEach((a: any) => {
        if (a && a.id) {
          addressMap.set(String(a.id), a);
        }
      });
    }
  } catch (addrErr) {
    console.warn("[Bookings] Could not pre-fetch customer addresses:", addrErr);
  }

  function enrichBookingItemWithAddress(item: any) {
    if (!item) return item;
    const addrId = String(item.service_address_id || item.serviceAddressId || item.address_id || "");
    if (addrId && addressMap.has(addrId)) {
      const saved = addressMap.get(addrId);
      if (!item.service_address || typeof item.service_address !== "object") {
        item.service_address = saved;
      }
      if (!item.house && saved.house) item.house = saved.house;
      if (!item.floor && saved.floor) item.floor = saved.floor;
      if (!item.postcode && (saved.zip_code || saved.postcode)) item.postcode = saved.zip_code || saved.postcode;
    }
    return item;
  }

  // Strategy 1: Single call with booking_status=all (most efficient, avoids 429)
  let gotResults = false;
  try {
    const res = await apiClient.get("/customer/booking", {
      params: { ...baseParams, booking_status: "all" },
    });
    const content = res.data?.content;
    const items = extractBookingsFromContent(content);
    console.log(`[Bookings] booking_status=all: found ${items.length} items`);
    items.forEach((item) => addToMap(enrichBookingItemWithAddress(item)));
    if (items.length > 0) gotResults = true;
  } catch (err: any) {
    console.warn("[Bookings] booking_status=all failed:", err?.response?.status || err?.message);
  }

  // Strategy 2: If "all" returned nothing, try individual statuses as fallback
  if (!gotResults) {
    const statuses = ["accepted", "pending", "ongoing", "completed", "canceled"];
    for (const status of statuses) {
      try {
        const res = await apiClient.get("/customer/booking", {
          params: { ...baseParams, booking_status: status },
        });
        const content = res.data?.content;
        const items = extractBookingsFromContent(content);
        console.log(`[Bookings] status=${status}: found ${items.length} items`);
        items.forEach((item) => addToMap(enrichBookingItemWithAddress(item)));
      } catch (err: any) {
        console.warn(`[Bookings] status=${status} fetch failed:`, err?.response?.status || err?.message);
        if (err?.response?.status === 429) {
          console.warn("[Bookings] Rate limited, stopping individual status fetches");
          break;
        }
      }
    }
  }

  // Also try car bookings (chauffeur) if supported
  try {
    const resCar = await apiClient
      .get("/customer/booking", {
        params: { limit: baseParams.limit || 50, offset: baseParams.offset || 1, booking_type: "car" },
      })
      .catch(() => null);
    if (resCar?.data?.content) {
      const carItems = extractBookingsFromContent(resCar.data.content);
      console.log(`[Bookings] car bookings: found ${carItems.length} items`);
      carItems.forEach((item) => addToMap(enrichBookingItemWithAddress(item), "chauffeur"));
    }
  } catch {}

  // Query single booking details (/customer/booking/{id}) for any items missing service address
  const itemsNeedingDetails = Array.from(unifiedMap.values()).filter(
    (b) =>
      b.id &&
      isUuidStr(b.id) &&
      (!b.serviceAddress ||
        isGenericPlaceholderAddress(b.serviceAddress) ||
        !b.raw?.service_address ||
        typeof b.raw?.service_address !== "object")
  );

  if (itemsNeedingDetails.length > 0) {
    const slice = itemsNeedingDetails.slice(0, 10);
    await Promise.allSettled(
      slice.map(async (b) => {
        try {
          const detailRes = await apiClient.get(`/customer/booking/${b.id}`);
          const detailedContent = detailRes.data?.content;
          if (detailedContent && typeof detailedContent === "object") {
            enrichBookingItemWithAddress(detailedContent);
            addToMap(detailedContent, b.serviceType);
            if (detailedContent.service_address) {
              const extAddr = extractReadableAddress(detailedContent.service_address);
              saveBookingMeta(b.id, {
                serviceAddress: extAddr,
                locationAddress: extAddr,
                house: detailedContent.service_address.house,
                floor: detailedContent.service_address.floor,
                postcode: detailedContent.service_address.zip_code,
              });
            }
          }
        } catch (detailErr) {
          console.warn(`[Bookings] Fetch detail for ${b.id} failed:`, detailErr);
        }
      })
    );
  }

  // Read locally saved bookings to merge or backfill any missing items
  if (typeof window !== "undefined") {
    const findMatchingReal = (item: any): UnifiedBookingItem | undefined => {
      const itemAmount = Number(
        item.totalAmount || item.total_amount || item.price || item.raw?.total_booking_amount || 0
      );
      const itemType = item.serviceType || detectServiceType(item);

      return Array.from(unifiedMap.values()).find((real) => {
        if (isFakeDummyId(real.id)) return false;
        if (real.id.toLowerCase() === String(item.id || "").toLowerCase()) return true;
        if (real.rawId && String(real.rawId).toLowerCase() === String(item.rawId || "").toLowerCase()) return true;
        if (real.readableId && String(real.readableId).toLowerCase() === String(item.readableId || item.readable_id || "").toLowerCase()) return true;
        // Price match (within £2) and matching service type or category
        const realAmount = real.totalAmount;
        const priceMatches = itemAmount > 0 && Math.abs(realAmount - itemAmount) < 2;
        const typeMatches = itemType === "all" || real.serviceType === itemType || real.serviceType === "emergency";
        return priceMatches && typeMatches;
      });
    };

    const mergeLocalIntoReal = (real: UnifiedBookingItem, local: any) => {
      const localTitle = local.serviceTitle || local.service_name || local.name;
      if (
        localTitle &&
        localTitle !== "Specialist Vehicle Service" &&
        localTitle !== "Emergency Roadside"
      ) {
        real.serviceTitle = localTitle;
      }
      const localProvider = local.providerName || local.provider?.company_name;
      if (localProvider && !real.providerName) {
        real.providerName = localProvider;
      }
      const localPhone = local.providerPhone || local.provider?.company_phone;
      if (localPhone && !real.providerPhone) {
        real.providerPhone = localPhone;
      }
      const localReg = local.vehicleReg || local.car_registration_number;
      if (localReg && !real.vehicleReg) {
        real.vehicleReg = localReg;
      }
      const localModel = local.vehicleModel || local.car_model;
      if (localModel && !real.vehicleModel) {
        real.vehicleModel = localModel;
      }
      if (local.paidAmount && local.paidAmount > 0) {
        real.paidAmount = Math.max(real.paidAmount || 0, local.paidAmount);
      }
      if (local.dueAmount && local.dueAmount > 0) {
        real.dueAmount = real.dueAmount > 0 ? real.dueAmount : local.dueAmount;
      }
      if (local.isPartiallyPaid) {
        real.isPartiallyPaid = true;
      }

      const localAddress = local.serviceAddress || local.locationAddress || local.pickupLocation;
      const isRealAddressWeak =
        !real.serviceAddress ||
        isGenericPlaceholderAddress(real.serviceAddress) ||
        !extractReadableAddress(real.serviceAddress);

      if (localAddress && isRealAddressWeak) {
        real.serviceAddress = extractReadableAddress(localAddress) || localAddress;
      }
      if (local.locationAddress && (!real.locationAddress || isGenericPlaceholderAddress(real.locationAddress))) {
        real.locationAddress = extractReadableAddress(local.locationAddress) || local.locationAddress;
      }
      if (local.pickupLocation && (!real.pickupLocation || isGenericPlaceholderAddress(real.pickupLocation))) {
        real.pickupLocation = extractReadableAddress(local.pickupLocation) || local.pickupLocation;
      }
      if (local.house && !real.house) {
        real.house = local.house;
      }
      if (local.floor && !real.floor) {
        real.floor = local.floor;
      }
      if (local.postcode && !real.postcode) {
        real.postcode = local.postcode;
      }
      if (!real.locationAddress && (real.serviceAddress || real.pickupLocation)) {
        real.locationAddress = real.serviceAddress || real.pickupLocation || "";
      }

      saveBookingMeta(real.id, {
        serviceTitle: real.serviceTitle,
        providerName: real.providerName,
        providerPhone: real.providerPhone,
        vehicleReg: real.vehicleReg,
        vehicleModel: real.vehicleModel,
        paidAmount: real.paidAmount,
        dueAmount: real.dueAmount,
        isPartiallyPaid: real.isPartiallyPaid,
        serviceAddress: real.serviceAddress,
        pickupLocation: real.pickupLocation,
        locationAddress: real.locationAddress,
        postcode: real.postcode,
        house: real.house,
        floor: real.floor,
      });
    };

    try {
      const localRaw = localStorage.getItem("mmc_confirmed_bookings");
      if (localRaw) {
        const localList: any[] = JSON.parse(localRaw);
        const cleanedLocalList: any[] = [];

        localList.forEach((b: any) => {
          const bId = String(b.id || b.rawId || "").trim();
          if (!bId) return;

          const matchingReal = findMatchingReal(b);
          if (matchingReal) {
            mergeLocalIntoReal(matchingReal, b);
            return; // Merged into existing real server booking, skip adding duplicate
          }

          if (isFakeDummyId(bId) || isFakeDummyId(b.readableId)) {
            // Drop client-generated temporary dummy IDs so they never duplicate
            return;
          }

          addToMap({ ...b, ...(b.raw || {}) });
          cleanedLocalList.push({
            ...b,
            readableId: formatToNumericBookingId(b.readableId || b.id),
          });
        });

        localStorage.setItem("mmc_confirmed_bookings", JSON.stringify(cleanedLocalList));
      }
    } catch (e) {
      console.warn("[Bookings] Could not read local bookings:", e);
    }

    try {
      const tyreRaw = localStorage.getItem("mmc_tyre_assistance_bookings");
      if (tyreRaw) {
        const tyreList: any[] = JSON.parse(tyreRaw);
        tyreList.forEach((t: any) => {
          const tId = String(t.id || t.referenceNumber || "").trim();
          if (!tId) return;
          const matchingReal = findMatchingReal(t);
          if (matchingReal) {
            mergeLocalIntoReal(matchingReal, {
              serviceTitle: t.categoryLabel || "Tyre Assistance",
              serviceSubtitle: t.assistanceLabel || t.quote?.tyreDescription,
              serviceAddress: t.serviceAddress || t.locationAddress,
              pickupLocation: t.locationAddress || t.serviceAddress,
              locationAddress: t.locationAddress || t.serviceAddress,
              house: t.house,
              floor: t.floor,
              postcode: t.locationPostcode,
              providerName: t.provider?.name || t.provider?.companyName,
              providerPhone: t.provider?.phone,
              vehicleReg: t.vehicleRegistration,
              vehicleModel: t.vehicleMakeModel,
              paidAmount: t.quote?.fareAmount ? (t.isPartiallyPaid ? Math.round(t.quote.fareAmount * 0.25) : t.quote.fareAmount) : undefined,
              dueAmount: t.quote?.fareAmount && t.isPartiallyPaid ? Math.round(t.quote.fareAmount * 0.75) : 0,
            });
          }
        });
      }
    } catch (e) {
      console.warn("[Bookings] Could not read tyre assistance bookings:", e);
    }

    try {
      const pendingRaw = sessionStorage.getItem("mmc_pending_booking");
      if (pendingRaw) {
        const pending = JSON.parse(pendingRaw);
        const pId = String(pending.booking_id || pending.readable_id || "").trim();
        if (pId) {
          const matchingReal = findMatchingReal(pending);
          if (matchingReal) {
            mergeLocalIntoReal(matchingReal, pending);
          } else if (!isFakeDummyId(pId) && !isFakeDummyId(pending.readable_id)) {
            addToMap(pending);
          }
        }
      }
    } catch { }
  }

  // Sort: newest bookings strictly at the top
  const allList = Array.from(unifiedMap.values());
  allList.forEach((b) => {
    b.readableId = formatToNumericBookingId(b.readableId || b.id);
  });
  allList.sort((a, b) => {
    const timeA = parseBookingTimestamp(a);
    const timeB = parseBookingTimestamp(b);
    if (timeB !== timeA) return timeB - timeA;
    // Secondary tie-breaker: sort numeric/alphanumeric ID descending
    return String(b.id || "").localeCompare(String(a.id || ""), undefined, { numeric: true });
  });

  console.log("[Bookings] Total unique bookings:", allList.length, allList.map(b => `${b.id}(${b.status}, £${b.totalAmount})`));
  return allList;
}

/**
 * Switch / Initiate payment for a booking
 * POST /customer/booking/switch-payment-method
 * Body: { booking_id: string, payment_method: string, callback?: string }
 */
export async function switchBookingPaymentMethod(
  bookingId: string,
  paymentMethod: string = "stripe",
  callback?: string,
  isPartial: number = 0,
  paymentPlatform: string = "web"
): Promise<{ success: boolean; redirect_url?: string; message?: string; data?: any }> {
  const cleanId = String(bookingId || "").trim();
  const liveApiBase = (getApiBaseUrl() || "https://mmcclub.co.uk/backend/api/v1").replace(/\/+$/, "");
  const frontendOrigin =
    typeof window !== "undefined" && window.location.origin
      ? window.location.origin
      : "https://mmcclub.co.uk";
  const callbackUrl =
    callback ||
    `${frontendOrigin}/booking-success`;






  const response = await apiClient.post("/customer/booking/switch-payment-method", {
    booking_id: cleanId,
    payment_method: paymentMethod || "stripe",

    is_partial: isPartial,
    payment_platform: paymentPlatform || "web",



    callback: callbackUrl,
  });

  const data = response.data;
  const content = data?.content;
  const sRaw = typeof content === "object" && content !== null ? content : data || {};

  const redirectUrl =
    (typeof content === "string" && content.startsWith("http") ? content : null) ||
    sRaw?.redirect_url ||
    sRaw?.redirect_link ||
    sRaw?.payment_url ||
    sRaw?.url ||
    sRaw?.stripe_url ||
    sRaw?.link ||
    data?.redirect_url ||
    data?.url ||
    (sRaw?.payment_id || sRaw?.id || sRaw?.booking_id
      ? `${getBackendRootUrl()}/payment/stripe/pay?payment_id=${encodeURIComponent(
        String(sRaw?.payment_id || sRaw?.id || sRaw?.booking_id)
      )}&is_partial=${isPartial}&callback=${encodeURIComponent(callbackUrl)}`
      : undefined);











  return {
    success: true,
    message: data?.message || "Payment initiated successfully",
    redirect_url: (() => {
      if (!redirectUrl) return undefined;
      let u = redirectUrl
        .replace(/^https?:\/\/localhost(?::\d+)?\/mmc/i, "https://mmcclub.co.uk/backend")
        .replace(/^https?:\/\/localhost:8000/i, "https://mmcclub.co.uk/backend")
        .replace(/^https?:\/\/127\.0\.0\.1(?::\d+)?\/mmc/i, "https://mmcclub.co.uk/backend");
      if (u.startsWith("/")) {
        u = `${getBackendRootUrl() || "https://mmcclub.co.uk/backend"}${u}`;
      }
      return u;
    })(),
    data: data?.content || data,
  };
}

/**
 * Fetch complete single booking details by ID directly from /customer/booking/{id}
 */
export async function fetchBookingDetails(bookingId: string | number): Promise<UnifiedBookingItem | null> {
  let cleanId = String(bookingId || "").trim();
  if (!cleanId) return null;

  // If cleanId is not a UUID, check local metadata/confirmed bookings for the mapped backend UUID
  if (!isUuidStr(cleanId) && typeof window !== "undefined") {
    const meta = getBookingMeta(cleanId);
    if (meta?.rawId && isUuidStr(meta.rawId)) {
      cleanId = String(meta.rawId);
    } else if (meta?.id && isUuidStr(meta.id)) {
      cleanId = String(meta.id);
    }
  }

  try {
    const res = await apiClient.get(`/customer/booking/${cleanId}`);
    const content = res.data?.content || res.data;
    if (content && typeof content === "object") {
      // If service_address is missing but service_address_id is present, attempt to fetch saved address
      if (!content.service_address && content.service_address_id) {
        try {
          const addrRes = await apiClient.get("/customer/address", {
            params: { limit: 50, offset: 1 },
          });
          const addrList = addrRes.data?.content?.data || addrRes.data?.content || addrRes.data || [];
          if (Array.isArray(addrList)) {
            const found = addrList.find((a: any) => String(a?.id) === String(content.service_address_id));
            if (found) {
              content.service_address = found;
            }
          }
        } catch { }
      }

      const normalized = normalizeBooking(content);
      if (content.service_address) {
        const extAddr = extractReadableAddress(content.service_address);
        const metaPayload = {
          serviceAddress: extAddr,
          locationAddress: extAddr,
          house: content.service_address.house,
          floor: content.service_address.floor,
          street: content.service_address.street || normalized.street,
          city: content.service_address.city || normalized.city,
          postcode: content.service_address.zip_code || content.service_address.postcode,
        };
        saveBookingMeta(cleanId, metaPayload);
        if (content.id) saveBookingMeta(content.id, metaPayload);
        if (content.readable_id) saveBookingMeta(content.readable_id, metaPayload);
        if (bookingId && String(bookingId) !== cleanId) saveBookingMeta(bookingId, metaPayload);
      }
      return normalized;
    }
    return null;
  } catch (err) {
    console.warn(`[fetchBookingDetails] Failed to fetch booking #${cleanId}:`, err);
    return null;
  }
}