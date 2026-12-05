
import apiClient from "@/lib/http/apiClient";

let inFlightProfilePromise: Promise<any> | null = null;
let cachedProfileRes: any = null;
let lastProfileFetchTime = 0;

export const getCustomerProfile = async (forceRefresh = false) => {
  const now = Date.now();
  if (!forceRefresh && cachedProfileRes && now - lastProfileFetchTime < 15000) {
    return cachedProfileRes;
  }
  if (inFlightProfilePromise) {
    return inFlightProfilePromise;
  }

  inFlightProfilePromise = (async () => {
    try {
      const response = await apiClient.get("/customer/info");

      if (response?.data?.content && typeof window !== "undefined") {
        try {
          localStorage.setItem("user", JSON.stringify(response.data.content));
        } catch {}
      }
      cachedProfileRes = response.data;
      lastProfileFetchTime = Date.now();
      return response.data;
    } catch {
      if (typeof window !== "undefined") {
        const stored = localStorage.getItem("user");
        if (stored) {
          try {
            return { content: JSON.parse(stored) };
          } catch {}
        }
      }
      return null;
    } finally {
      inFlightProfilePromise = null;
    }
  })();

  return inFlightProfilePromise;
};

export const updateCustomerProfile = async (
  data: FormData
) => {
  if (!data.has("_method")) {
    data.append("_method", "PUT");
  }
  const response = await apiClient.post(
    "/customer/update/profile",
    data,
    {
      headers: {
        "Content-Type": "multipart/form-data",
      },
    }
  );

  return response.data;
};

export interface CustomerAddressPayload {
  lat: string | number;
  lon: string | number;
  address: string;
  city?: string;
  street?: string;
  zip_code?: string;
  country?: string;
  address_type?: string;
  contact_person_name?: string;
  contact_person_number?: string;
  address_label?: string;
  house?: string;
  floor?: string;
}

export const saveCustomerAddress = async (
  data: CustomerAddressPayload
) => {
  let fullAddress = (data.address || "").trim();
  if (!fullAddress) {
    fullAddress = [
      data.house ? `House/Flat ${data.house}` : "",
      data.floor ? `Floor ${data.floor}` : "",
      data.street,
      data.city,
      data.zip_code,
      data.country,
    ]
      .filter(Boolean)
      .join(", ");
  }
  if (!fullAddress) {
    fullAddress = "Service Address";
  }

  const effectiveLat = String(
    data.lat ||
      (typeof window !== "undefined" ? localStorage.getItem("user_lat") : null) ||
      "22.7082"
  );
  const effectiveLon = String(
    data.lon ||
      (typeof window !== "undefined" ? localStorage.getItem("user_lon") : null) ||
      "75.9878"
  );

  const zoneId =
    (typeof window !== "undefined" ? localStorage.getItem("zone_id") : null) ||
    "b9122278-7c74-4f50-ae1b-b3a67d9f2ab2";

  const guestId =
    (typeof window !== "undefined" ? localStorage.getItem("guest_id") : null) ||
    "550e8400-e29b-41d4-a716-446655440000";

  const payload = {
    lat: effectiveLat,
    lon: effectiveLon,
    address: fullAddress,
    city: data.city || "",
    street: data.street || "",
    zip_code: data.zip_code || "",
    country: data.country || "India",
    address_type: data.address_type || "service",
    contact_person_name: data.contact_person_name || "Customer",
    contact_person_number: data.contact_person_number || "",
    address_label: data.address_label || "Home",
    house: data.house || "",
    floor: data.floor || "",
    zone_id: zoneId,
    guest_id: guestId,
  };

  const response = await apiClient.post(
    "/customer/address",
    payload,
    {
      headers: {
        zoneid: zoneId,
        "zone-id": zoneId,
      },
    }
  );

  if (typeof window !== "undefined") {
    localStorage.setItem("user_lat", effectiveLat);
    localStorage.setItem("user_lon", effectiveLon);
    localStorage.setItem("user_address", fullAddress);
    if (data.city) localStorage.setItem("user_city", data.city);
    if (data.street) localStorage.setItem("user_street", data.street);
    if (data.zip_code) localStorage.setItem("user_postcode", data.zip_code);
    if (data.house) localStorage.setItem("user_house", data.house);
    if (data.floor) localStorage.setItem("user_floor", data.floor);
    if (data.country) localStorage.setItem("user_country", data.country);
    if (data.address_label) localStorage.setItem("user_address_label", data.address_label);
    if (data.address_type) localStorage.setItem("user_address_type", data.address_type);
    if (data.contact_person_name) localStorage.setItem("user_contact_person_name", data.contact_person_name);
    if (data.contact_person_number) localStorage.setItem("user_contact_person_number", data.contact_person_number);

    const savedId = response.data?.content?.id || response.data?.id;
    if (savedId) {
      localStorage.setItem("service_address_id", String(savedId));
    }
    try {
      localStorage.setItem("service_address", JSON.stringify(payload));
    } catch {}
  }

  return response.data;
};

export const getSavedCustomerAddresses = async () => {
  try {
    const response = await apiClient.get("/customer/address", {
      params: { limit: 10, offset: 1 },
    });
    const content = response.data?.content;
    if (Array.isArray(content)) return content;
    if (content?.data && Array.isArray(content.data)) return content.data;
    return [];
  } catch (err) {
    console.warn("getSavedCustomerAddresses: could not load addresses:", err);
    return [];
  }
};

export const getAddressFromCoordinates = async (
  latitude: number,
  longitude: number
) => {
  try {
    const geocodeUrl = new URL(
      process.env.NEXT_PUBLIC_REVERSE_GEOCODE_URL ||
        "https://api.bigdatacloud.net/data/reverse-geocode-client"
    );

    geocodeUrl.searchParams.set("latitude", String(latitude));
    geocodeUrl.searchParams.set("longitude", String(longitude));
    geocodeUrl.searchParams.set("localityLanguage", "en");

    const response = await fetch(geocodeUrl.toString());
    const text = await response.text();
    if (!text || !text.trim()) {
      return { address: "London, UK", results: [] };
    }
    const data = JSON.parse(text);

    const address = [
      data.locality,
      data.city,
      data.principalSubdivision,
      data.countryName,
    ]
      .filter(Boolean)
      .join(", ");

    return { address: address || "London, UK", results: [data] };
  } catch {
    return { address: "London, UK", results: [] };
  }
};