"use client";

import { useEffect } from "react";
import { fetchZoneIdFromCoordinates } from "@/lib/service/zone.service";

export default function LocationPermission() {
  useEffect(() => {
    if (typeof window === "undefined") return;

    // 1. Clean up duplicate bad zone keys from localStorage
    const junkKeys = ["zoneid", "zoneId", "zone-id"];
    junkKeys.forEach((key) => {
      if (localStorage.getItem(key) !== null) {
        localStorage.removeItem(key);
      }
    });

    // 2. Function to fetch and set zone from coordinates
    const updateZone = async (lat: number, lng: number) => {
      try {
        const zoneId = await fetchZoneIdFromCoordinates(lat, lng);
        if (zoneId) {
          localStorage.setItem("zone_id", zoneId);
          localStorage.setItem("user_lat", String(lat));
          localStorage.setItem("user_lon", String(lng));
          window.dispatchEvent(
            new CustomEvent("location-updated", { detail: { lat, lng, zoneId } })
          );
        }
      } catch (e) {
        console.warn("[LocationPermission] Failed to fetch zone:", e);
      }
    };

    // 3. Request current browser position when location permission is granted / requested
    if ("geolocation" in navigator) {
      navigator.geolocation.getCurrentPosition(
        (position) => {
          const { latitude, longitude } = position.coords;
          updateZone(latitude, longitude);
        },
        () => {
          // Fallback to stored or default coordinates
          const storedLat = Number(localStorage.getItem("user_lat")) || 22.7082;
          const storedLng = Number(localStorage.getItem("user_lon")) || 75.9878;
          updateZone(storedLat, storedLng);
        },
        { enableHighAccuracy: true, timeout: 10000, maximumAge: 60000 }
      );
    } else {
      const storedLat = Number(localStorage.getItem("user_lat")) || 22.7082;
      const storedLng = Number(localStorage.getItem("user_lon")) || 75.9878;
      updateZone(storedLat, storedLng);
    }
  }, []);

  return null;
}
