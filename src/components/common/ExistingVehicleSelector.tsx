"use client";

import React, { useEffect, useRef, useState } from "react";
import { Car, Check, ChevronDown } from "lucide-react";
import { getCustomerProfile } from "@/app/services/api/profile.api";
import { fetchCustomerCars } from "@/lib/service/customer-vehicle-document.api";

export interface SavedVehicleOption {
  reg: string;
  brand: string;
  model: string;
  label: string;
  image?: string | null;
}

interface ExistingVehicleSelectorProps {
  currentReg?: string;
  onSelectVehicle: (vehicle: SavedVehicleOption) => void;
  className?: string;
}

export const ExistingVehicleSelector: React.FC<ExistingVehicleSelectorProps> = ({
  currentReg = "",
  onSelectVehicle,
  className = "",
}) => {
  const [vehicles, setVehicles] = useState<SavedVehicleOption[]>([]);
  const [open, setOpen] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", handleOutside);
    return () => document.removeEventListener("mousedown", handleOutside);
  }, []);

  useEffect(() => {
    let cancelled = false;

    const extractVehicles = (data: any): SavedVehicleOption[] => {
      if (!data) return [];
      const list: SavedVehicleOption[] = [];
      const seen = new Set<string>();

      const pushVehicle = (
        reg?: string,
        brand?: string,
        model?: string,
        image?: string | null
      ) => {
        const cleanReg = String(reg || "").trim().toUpperCase();
        if (!cleanReg || seen.has(cleanReg)) return;
        seen.add(cleanReg);
        const cleanBrand = String(brand || "").trim();
        const cleanModel = String(model || "").trim();
        const label =
          [cleanBrand, cleanModel].filter(Boolean).join(" ") || "Saved Vehicle";
        list.push({
          reg: cleanReg,
          brand: cleanBrand,
          model: cleanModel,
          label,
          image: image || null,
        });
      };

      const getImg = (v: any) =>
        v?.car_image_full_path ||
        (Array.isArray(v?.car_images_full_path) && v.car_images_full_path[0]) ||
        v?.car_image ||
        null;

      if (Array.isArray(data)) {
        data.forEach((v: any) =>
          pushVehicle(
            v?.registration_number || v?.reg,
            v?.brand || v?.car_brand,
            v?.model || v?.car_model,
            getImg(v)
          )
        );
        return list;
      }

      if (Array.isArray(data.cars)) {
        data.cars.forEach((v: any) =>
          pushVehicle(
            v?.registration_number || v?.reg,
            v?.brand || v?.car_brand,
            v?.model || v?.car_model,
            getImg(v)
          )
        );
      }
      if (data.car && typeof data.car === "object") {
        pushVehicle(
          data.car.registration_number || data.car.reg,
          data.car.brand || data.car.car_brand,
          data.car.model || data.car.car_model,
          getImg(data.car)
        );
      }
      if (data.registration_number) {
        pushVehicle(
          data.registration_number,
          data.brand || data.car_brand,
          data.model || data.car_model,
          getImg(data)
        );
      }
      if (Array.isArray(data.vehicles)) {
        data.vehicles.forEach((v: any) =>
          pushVehicle(
            v?.registration_number || v?.reg,
            v?.brand || v?.car_brand,
            v?.model || v?.car_model,
            getImg(v)
          )
        );
      }
      return list;
    };

    const mergeVehicles = (incoming: SavedVehicleOption[]) => {
      setVehicles((prev) => {
        const map = new Map<string, SavedVehicleOption>();
        [...prev, ...incoming].forEach((v) => map.set(v.reg, v));
        return Array.from(map.values());
      });
    };

    const load = async () => {
      if (typeof window === "undefined") return;
      const token = localStorage.getItem("token");
      if (!token) {
        setLoaded(true);
        return;
      }

      try {
        const cachedVehicles = localStorage.getItem("mmc_user_vehicles");
        if (cachedVehicles) {
          const parsed = JSON.parse(cachedVehicles);
          const list = extractVehicles(parsed);
          if (!cancelled && list.length > 0) mergeVehicles(list);
        }
      } catch {}

      try {
        const stored = localStorage.getItem("user");
        if (stored) {
          const parsed = JSON.parse(stored);
          const localList = extractVehicles(parsed);
          if (!cancelled && localList.length > 0) mergeVehicles(localList);
        }
      } catch {}

      try {
        const carsList = await fetchCustomerCars();
        const carsMapped = extractVehicles(carsList);
        if (!cancelled && carsMapped.length > 0) {
          mergeVehicles(carsMapped);
        }
      } catch {}

      try {
        const res = await getCustomerProfile();
        const data = res?.content || res?.data || res;
        const freshList = extractVehicles(data);
        if (!cancelled && freshList.length > 0) mergeVehicles(freshList);
      } catch {} finally {
        if (!cancelled) setLoaded(true);
      }
    };

    load();
    return () => {
      cancelled = true;
    };
  }, []);

  const selectedVehicle = vehicles.find(
    (v) => v.reg.trim().toUpperCase() === currentReg.trim().toUpperCase()
  );

  return (
    <div ref={containerRef} className={`relative shrink-0 ${className}`}>
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-[#FAD293]/15 hover:bg-[#FAD293]/25 border border-[#FAD293]/40 text-[#FAD293] text-[11px] font-bold transition cursor-pointer whitespace-nowrap"
      >
        <Car size={13} className="shrink-0" />
        <span>
          {selectedVehicle ? selectedVehicle.reg : "Add Existing Vehicle"}
        </span>
        <ChevronDown
          size={12}
          className={`transition-transform ${open ? "rotate-180" : ""}`}
        />
      </button>

      {open && (
        <div className="absolute right-0 top-full mt-1.5 z-50 w-64 sm:w-72 rounded-xl border border-[#FAD293]/30 bg-[#14100c] shadow-2xl p-1.5 space-y-1">
          {vehicles.length === 0 ? (
            <p className="px-3 py-2 text-xs text-white/60 text-center">
              {loaded ? "No saved vehicle found" : "Loading vehicles..."}
            </p>
          ) : (
            vehicles.map((v) => {
              const isSelected =
                currentReg.trim().toUpperCase() === v.reg.trim().toUpperCase();
              return (
                <button
                  key={v.reg}
                  type="button"
                  onClick={() => {
                    onSelectVehicle(v);
                    setOpen(false);
                  }}
                  className={`w-full flex items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-left transition cursor-pointer ${
                    isSelected
                      ? "bg-[#FAD293]/15 text-[#FAD293]"
                      : "hover:bg-white/5 text-white/90"
                  }`}
                >
                  <div className="flex items-center gap-2 min-w-0">
                    {v.image ? (
                      /* eslint-disable-next-line @next/next/no-img-element */
                      <img
                        src={v.image}
                        alt={v.label}
                        className="w-8 h-6 rounded object-cover border border-white/10 shrink-0"
                        onError={(e) => {
                          e.currentTarget.style.display = "none";
                        }}
                      />
                    ) : (
                      <div className="w-8 h-6 rounded bg-[#FAD293]/10 border border-[#FAD293]/20 flex items-center justify-center shrink-0">
                        <Car size={12} className="text-[#FAD293]" />
                      </div>
                    )}
                    <span className="text-xs font-semibold truncate">
                      {v.label}
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <span className="px-2 py-0.5 rounded bg-[#2a2118] border border-[#FAD293]/30 text-[10px] font-mono font-bold text-[#FAD293]">
                      {v.reg}
                    </span>
                    {isSelected && (
                      <Check size={12} className="text-emerald-400 shrink-0" />
                    )}
                  </div>
                </button>
              );
            })
          )}
        </div>
      )}
    </div>
  );
};
