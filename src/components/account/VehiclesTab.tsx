"use client";

import React, { useState, useEffect, useCallback } from "react";
import { Car, Plus, Pencil, Trash2, X, Loader2, Upload } from "lucide-react";
import { getCustomerProfile } from "@/app/services/api/profile.api";
import {
  createCustomerCar,
  updateCustomerCar,
  deleteCustomerCar,
} from "@/lib/service/customer-vehicle-document.api";
import { useToast } from "@/components/ToastProvider";

export interface UserVehicle {
  id: string;
  car_brand: string;
  car_model: string;
  manufacture_year?: string;
  registration_number: string;
  car_image?: string | null;
  tag?: string;
}

const STORAGE_KEY = "mmc_user_vehicles";

export const VehiclesTab: React.FC = () => {
  const { showToast } = useToast();
  const [vehicles, setVehicles] = useState<UserVehicle[]>([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [editingVehicle, setEditingVehicle] = useState<UserVehicle | null>(null);
  const [saving, setSaving] = useState(false);
  const [carImageFile, setCarImageFile] = useState<File | null>(null);
  const [carImagePreview, setCarImagePreview] = useState<string | null>(null);

  const [form, setForm] = useState({
    car_brand: "",
    car_model: "",
    manufacture_year: "",
    registration_number: "",
  });

  const persistVehicles = (list: UserVehicle[]) => {
    setVehicles(list);
    if (typeof window !== "undefined") {
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(list));
      } catch {}
    }
  };

  const loadVehicles = useCallback(async (forceRefresh = false) => {
    let cached: UserVehicle[] = [];
    if (typeof window !== "undefined") {
      try {
        const raw = localStorage.getItem(STORAGE_KEY);
        if (raw) {
          const parsed = JSON.parse(raw);
          if (Array.isArray(parsed)) cached = parsed;
        }
      } catch {}
    }

    if (cached.length > 0) {
      setVehicles(cached);
      setLoading(false);
    }

    const mapCars = (rawList: any[]): UserVehicle[] => {
      const mapped: UserVehicle[] = [];
      const seenIds = new Set<string>();
      rawList.forEach((v: any, idx: number) => {
        const reg = String(v?.registration_number || v?.reg_no || v?.reg || "").trim().toUpperCase();
        const idStr = String(v?.id || `car-${idx}`);
        if (!reg || seenIds.has(idStr)) return;
        seenIds.add(idStr);
        const img =
          v?.car_image_full_path ||
          (Array.isArray(v?.car_images_full_path) && v.car_images_full_path[0]) ||
          v?.image_full_path ||
          null;
        mapped.push({
          id: idStr,
          car_brand: v?.brand || v?.car_brand || "",
          car_model: v?.model || v?.car_model || "",
          manufacture_year: v?.manufacture_year || v?.year ? String(v.manufacture_year || v.year) : "",
          registration_number: reg,
          car_image: img,
          tag: "My daily driver",
        });
      });
      return mapped;
    };

    try {
      const res = await getCustomerProfile(forceRefresh);
      const data = res?.content || res?.data || res;
      if (data) {
        const raw: any[] = [];
        if (Array.isArray(data.cars)) raw.push(...data.cars);
        if (data.car && typeof data.car === "object") raw.push(data.car);
        if (data.registration_number) raw.push(data);
        if (Array.isArray(data.vehicles)) raw.push(...data.vehicles);

        const fromProfile = mapCars(raw);
        persistVehicles(fromProfile);
      }
    } catch {
      // Keep cached vehicles on network/API failure
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadVehicles();
  }, [loadVehicles]);

  const openAddModal = () => {
    setEditingVehicle(null);
    setForm({ car_brand: "", car_model: "", manufacture_year: "", registration_number: "" });
    setCarImageFile(null);
    setCarImagePreview(null);
    setShowModal(true);
  };

  const openEditModal = (v: UserVehicle) => {
    setEditingVehicle(v);
    setForm({
      car_brand: v.car_brand,
      car_model: v.car_model,
      manufacture_year: v.manufacture_year || "",
      registration_number: v.registration_number,
    });
    setCarImageFile(null);
    setCarImagePreview(v.car_image || null);
    setShowModal(true);
  };

  const handleImageChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const allowedTypes = ["image/jpeg", "image/jpg", "image/png", "image/gif"];
    const setFromFile = (targetFile: File) => {
      setCarImageFile(targetFile);
      const reader = new FileReader();
      reader.onloadend = () => {
        if (typeof reader.result === "string") {
          setCarImagePreview(reader.result);
        }
      };
      reader.readAsDataURL(targetFile);
    };

    if (
      allowedTypes.includes(file.type.toLowerCase()) &&
      /\.(jpe?g|png|gif)$/i.test(file.name)
    ) {
      setFromFile(file);
      return;
    }

    // Convert unsupported formats (e.g. WebP/AVIF) to PNG so backend accepts it
    const img = new Image();
    const objUrl = URL.createObjectURL(file);
    img.onload = () => {
      const canvas = document.createElement("canvas");
      canvas.width = img.width;
      canvas.height = img.height;
      const ctx = canvas.getContext("2d");
      if (ctx) {
        ctx.drawImage(img, 0, 0);
        canvas.toBlob(
          (blob) => {
            URL.revokeObjectURL(objUrl);
            if (blob) {
              const baseName = file.name.replace(/\.[^.]+$/, "") || "vehicle";
              setFromFile(new File([blob], `${baseName}.png`, { type: "image/png" }));
            } else {
              showToast("Only JPEG, JPG, PNG, and GIF formats are allowed.", "error");
            }
          },
          "image/png",
          0.92
        );
      } else {
        URL.revokeObjectURL(objUrl);
        showToast("Only JPEG, JPG, PNG, and GIF formats are allowed.", "error");
      }
    };
    img.onerror = () => {
      URL.revokeObjectURL(objUrl);
      showToast("Only JPEG, JPG, PNG, and GIF formats are allowed.", "error");
    };
    img.src = objUrl;
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.registration_number.trim() || !form.car_brand.trim()) {
      showToast("Please enter car brand and registration number.", "error");
      return;
    }

    setSaving(true);
    try {
      const reg = form.registration_number.trim().toUpperCase();

      const payload = {
        car_brand: form.car_brand.trim(),
        car_model: form.car_model.trim() || form.car_brand.trim(),
        manufacture_year: form.manufacture_year.trim() || String(new Date().getFullYear()),
        registration_number: reg,
        car_images: carImageFile ? [carImageFile] : undefined,
      };

      if (editingVehicle) {
        await updateCustomerCar(editingVehicle.id, payload);
      } else {
        await createCustomerCar(payload);
      }

      await loadVehicles(true);

      showToast(
        editingVehicle ? "Vehicle updated successfully!" : "Vehicle added successfully!",
        "success"
      );
      setShowModal(false);
    } catch (err: any) {
      const errMsg =
        err?.response?.data?.errors?.[0]?.message ||
        err?.response?.data?.message ||
        err?.message ||
        "Failed to save vehicle.";
      showToast(errMsg, "error");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await deleteCustomerCar(id);
      const nextList = vehicles.filter((v) => v.id !== id);
      persistVehicles(nextList);
      showToast("Vehicle deleted successfully!", "success");
    } catch (err: any) {
      const errMsg =
        err?.response?.data?.errors?.[0]?.message ||
        err?.response?.data?.message ||
        err?.message ||
        "Failed to delete vehicle.";
      showToast(errMsg, "error");
    }
  };

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="rounded-2xl border border-[#33271d] bg-[#14100c] px-5 py-4 flex items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-[#FAD293]/10 border border-[#FAD293]/25 flex items-center justify-center text-[#FAD293] shrink-0">
            <Car size={18} />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h3 className="text-sm sm:text-base font-bold text-white">Your Vehicles</h3>
              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#FAD293]/15 text-[#FAD293] border border-[#FAD293]/30">
                {vehicles.length} Vehicle{vehicles.length !== 1 ? "s" : ""}
              </span>
            </div>
            <p className="text-[11px] text-white/45 mt-0.5">
              Manage your registered cars, photos, and maintenance records
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={openAddModal}
          className="px-3.5 py-2 rounded-xl bg-gradient-to-r from-[#FAD293] to-[#CEA46B] text-black font-bold text-xs flex items-center gap-1.5 hover:brightness-110 transition cursor-pointer shrink-0"
        >
          <Plus size={14} />
          <span>Add Vehicle</span>
        </button>
      </div>

      {/* Content */}
      {loading ? (
        <div className="rounded-2xl border border-[#33271d] bg-[#14100c] p-12 text-center">
          <Loader2 className="w-7 h-7 animate-spin text-[#FAD293] mx-auto mb-2" />
          <p className="text-xs text-white/50">Loading your vehicles...</p>
        </div>
      ) : vehicles.length === 0 ? (
        <div className="rounded-2xl border border-[#33271d] bg-[#14100c] p-12 text-center space-y-4">
          <div className="w-12 h-12 rounded-2xl bg-white/5 border border-white/10 flex items-center justify-center text-white/50 mx-auto">
            <Car size={22} />
          </div>
          <div>
            <h4 className="text-sm font-bold text-white">No vehicles added yet</h4>
            <p className="text-xs text-white/45 mt-1 max-w-sm mx-auto">
              Add your car to receive instant maintenance quotes, MOT due reminders, and fast booking without re-entering vehicle details.
            </p>
          </div>
          <button
            type="button"
            onClick={openAddModal}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-gradient-to-r from-[#FAD293] to-[#CEA46B] text-black font-bold text-xs hover:brightness-110 transition cursor-pointer"
          >
            <Plus size={14} />
            <span>Add Your First Vehicle</span>
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {vehicles.map((v) => (
            <div
              key={v.id}
              className="rounded-2xl border border-[#33271d] bg-[#14100c] overflow-hidden shadow-lg flex flex-col justify-between"
            >
              <div className="relative h-36 bg-[#0c0a08] overflow-hidden border-b border-white/5">
                {v.car_image ? (
                  /* eslint-disable-next-line @next/next/no-img-element */
                  <img
                    src={v.car_image}
                    alt={`${v.car_brand} ${v.car_model}`}
                    className="w-full h-full object-cover"
                    onError={(e) => {
                      e.currentTarget.style.display = "none";
                    }}
                  />
                ) : (
                  <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-[#1b1510] to-[#0c0a08] text-[#FAD293]/30">
                    <Car size={36} />
                  </div>
                )}
                <span className="absolute top-2.5 left-2.5 inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-semibold bg-black/70 backdrop-blur-sm text-emerald-400 border border-emerald-500/25">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
                  {v.tag || "My daily driver"}
                </span>
              </div>

              <div className="p-4 space-y-2">
                <div>
                  <span className="inline-block bg-[#F8D053] text-black font-black font-mono tracking-wider text-xs px-2.5 py-1 rounded shadow-sm mb-2">
                    {v.registration_number}
                  </span>
                  <div className="flex items-baseline justify-between gap-2">
                    <h4 className="text-base font-bold text-white truncate">
                      {[v.car_brand, v.car_model].filter(Boolean).join(" ") || "Saved Vehicle"}
                    </h4>
                    {v.manufacture_year && (
                      <span className="text-xs text-white/50 shrink-0">{v.manufacture_year}</span>
                    )}
                  </div>
                  <p className="text-[11px] text-white/45 mt-0.5">Registered in your MMC Garage</p>
                </div>
              </div>

              <div className="px-4 py-3 border-t border-white/5 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => openEditModal(v)}
                  className="w-8 h-8 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 flex items-center justify-center text-white/70 hover:text-white transition cursor-pointer"
                  title="Edit Vehicle"
                >
                  <Pencil size={13} />
                </button>
                <button
                  type="button"
                  onClick={() => handleDelete(v.id)}
                  className="w-8 h-8 rounded-lg bg-white/5 hover:bg-red-500/15 border border-white/10 hover:border-red-500/30 flex items-center justify-center text-white/70 hover:text-red-400 transition cursor-pointer"
                  title="Delete Vehicle"
                >
                  <Trash2 size={13} />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Add / Edit Modal */}
      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4">
          <div className="w-full max-w-md rounded-2xl border border-[#33271d] bg-[#14100c] p-5 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-white">
                {editingVehicle ? "Edit Vehicle" : "Add Vehicle"}
              </h3>
              <button
                type="button"
                onClick={() => setShowModal(false)}
                className="w-8 h-8 rounded-lg bg-white/5 flex items-center justify-center text-white/60 hover:text-white cursor-pointer"
              >
                <X size={15} />
              </button>
            </div>

            <form onSubmit={handleSave} className="space-y-3">
              <div>
                <label className="text-[11px] font-semibold text-white/60 uppercase block mb-1">
                  Registration Number
                </label>
                <input
                  required
                  type="text"
                  value={form.registration_number}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, registration_number: e.target.value.toUpperCase() }))
                  }
                  placeholder="e.g. WA74 VDD"
                  className="w-full h-10 rounded-xl border border-[#33271d] bg-[#0c0a08] px-3 text-xs text-white uppercase font-mono outline-none focus:border-[#FAD293]"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-[11px] font-semibold text-white/60 uppercase block mb-1">
                    Car Brand
                  </label>
                  <input
                    required
                    type="text"
                    value={form.car_brand}
                    onChange={(e) => setForm((p) => ({ ...p, car_brand: e.target.value }))}
                    placeholder="e.g. BMW"
                    className="w-full h-10 rounded-xl border border-[#33271d] bg-[#0c0a08] px-3 text-xs text-white outline-none focus:border-[#FAD293]"
                  />
                </div>
                <div>
                  <label className="text-[11px] font-semibold text-white/60 uppercase block mb-1">
                    Model
                  </label>
                  <input
                    type="text"
                    value={form.car_model}
                    onChange={(e) => setForm((p) => ({ ...p, car_model: e.target.value }))}
                    placeholder="e.g. X1"
                    className="w-full h-10 rounded-xl border border-[#33271d] bg-[#0c0a08] px-3 text-xs text-white outline-none focus:border-[#FAD293]"
                  />
                </div>
              </div>

              <div>
                <label className="text-[11px] font-semibold text-white/60 uppercase block mb-1">
                  Year (Optional)
                </label>
                <input
                  type="text"
                  value={form.manufacture_year}
                  onChange={(e) => setForm((p) => ({ ...p, manufacture_year: e.target.value }))}
                  placeholder="e.g. 2024"
                  className="w-full h-10 rounded-xl border border-[#33271d] bg-[#0c0a08] px-3 text-xs text-white outline-none focus:border-[#FAD293]"
                />
              </div>

              <div>
                <label className="text-[11px] font-semibold text-white/60 uppercase block mb-1">
                  Vehicle Photo (Optional)
                </label>
                <label className="relative flex flex-col items-center justify-center w-full h-28 rounded-xl border border-dashed border-[#33271d] hover:border-[#FAD293]/50 bg-[#0c0a08] cursor-pointer overflow-hidden transition">
                  {carImagePreview ? (
                    <>
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={carImagePreview}
                        alt="Vehicle preview"
                        className="w-full h-full object-cover"
                      />
                      <span className="absolute bottom-2 right-2 px-2 py-1 rounded-lg bg-black/75 text-[10px] font-semibold text-[#FAD293] border border-[#FAD293]/30">
                        Change Photo
                      </span>
                    </>
                  ) : (
                    <div className="flex flex-col items-center gap-1.5 text-white/50">
                      <Upload size={18} className="text-[#FAD293]" />
                      <span className="text-xs font-medium">Upload Car Photo</span>
                      <span className="text-[10px] text-white/35">JPG, JPEG, PNG, GIF</span>
                    </div>
                  )}
                  <input
                    type="file"
                    accept=".jpg,.jpeg,.png,.gif,image/jpeg,image/png,image/gif"
                    onChange={handleImageChange}
                    className="hidden"
                  />
                </label>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  className="px-4 py-2 rounded-xl border border-white/10 text-xs text-white/70 hover:text-white cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-5 py-2 rounded-xl bg-gradient-to-r from-[#FAD293] to-[#CEA46B] text-black font-bold text-xs cursor-pointer disabled:opacity-60"
                >
                  {saving ? "Saving..." : "Save Vehicle"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
