"use client";

import React, { useState, useEffect, useCallback } from "react";
import Image from "next/image";
import Link from "next/link";
import {
  FileText,
  RefreshCw,
  Car,
  Clock,
  ArrowRight,
  ChevronRight,
  ChevronLeft,
  Sparkles,
  BadgeCheck,
  MapPin,
  Star,
  Wrench,
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  TrendingUp,
  CalendarDays,
  Trophy,
  Check,
  X,
  Search,
  DollarSign,
  Loader2,
  Phone,
  Building2,
  Pencil,
  Trash2,
  Upload,
} from "lucide-react";
import {
  getMyQuotationRequests,
  getReceivedBidsForPost,
  deleteCustomerQuotationPost,
  updateCustomerQuotationPost,
  CustomerQuotationPostItem,
  PostBidItem,
} from "@/lib/service/bodywork.api";
import { extractReadableAddress } from "@/lib/service/bookings.api";
import { declineCustomerEstimate } from "@/lib/service/estimate.api";
import { useToast } from "@/components/ToastProvider";

export const QuotesTab: React.FC = () => {
  const { showToast } = useToast();
  const [quotes, setQuotes] = useState<CustomerQuotationPostItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [selectedPost, setSelectedPost] = useState<CustomerQuotationPostItem | null>(null);
  const [bids, setBids] = useState<PostBidItem[]>([]);
  const [loadingBids, setLoadingBids] = useState(false);
  const [filterTab, setFilterTab] = useState<"all" | "awaiting" | "ready">("all");
  const [detailPost, setDetailPost] = useState<CustomerQuotationPostItem | null>(null);
  const [editingPost, setEditingPost] = useState<CustomerQuotationPostItem | null>(null);
  const [editForm, setEditForm] = useState({
    car_model: "",
    car_registration_number: "",
    service_description: "",
    damage_description: "",
    booking_schedule: "",
  });
  const [editImageFile, setEditImageFile] = useState<File | null>(null);
  const [savingEdit, setSavingEdit] = useState(false);
  const [deletingPostId, setDeletingPostId] = useState<string | null>(null);

  // Decline Offer Modal State
  const [decliningBid, setDecliningBid] = useState<PostBidItem | null>(null);
  const [declineReason, setDeclineReason] = useState<string>("The estimated price is higher than my budget.");
  const [submittingDecline, setSubmittingDecline] = useState(false);
  const [declinedBidIds, setDeclinedBidIds] = useState<Record<string, string>>(() => {
    if (typeof window !== "undefined") {
      try {
        return JSON.parse(localStorage.getItem("mmc_declined_bids") || "{}");
      } catch {
        return {};
      }
    }
    return {};
  });

  const fetchQuotes = useCallback(async () => {
    try {
      setLoading(true);
      const data = await getMyQuotationRequests(50, 1);
      setQuotes(data || []);
    } catch (err) {
      console.warn("Could not load quotation requests:", err);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    fetchQuotes();
  }, [fetchQuotes]);

  const handleSelectPost = async (post: CustomerQuotationPostItem) => {
    setSelectedPost(post);
    try {
      setLoadingBids(true);
      const postBids = await getReceivedBidsForPost(post.id, 20, 1);
      setBids(postBids || []);
    } catch (err) {
      console.warn("Failed to load bids for post:", err);
    } finally {
      setLoadingBids(false);
    }
  };

  const handleRefresh = () => {
    setRefreshing(true);
    fetchQuotes();
  };

  const openEditPostModal = (post: CustomerQuotationPostItem) => {
    setDetailPost(null);
    setEditingPost(post);
    setEditForm({
      car_model: post.car_model || "",
      car_registration_number: post.car_registration_number || "",
      service_description: post.service_description || "",
      damage_description: post.damage_description || "",
      booking_schedule: post.booking_schedule
        ? String(post.booking_schedule).replace(" ", "T").slice(0, 16)
        : "",
    });
    setEditImageFile(null);
  };

  const handleSaveEditPost = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingPost) return;
    setSavingEdit(true);
    try {
      const fd = new FormData();
      if ((editingPost as any).service_id) {
        fd.append("service_id", String((editingPost as any).service_id));
      }
      if (editingPost.category_id) {
        fd.append("category_id", String(editingPost.category_id));
      }
      if ((editingPost as any).service_address_id) {
        fd.append("service_address_id", String((editingPost as any).service_address_id));
      }
      if (Array.isArray((editingPost as any).provider_ids)) {
        (editingPost as any).provider_ids.forEach((pid: string) => {
          fd.append("provider_ids[]", String(pid));
        });
      }
      fd.append("car_model", editForm.car_model.trim());
      fd.append(
        "car_registration_number",
        editForm.car_registration_number.trim().toUpperCase()
      );
      fd.append("service_description", editForm.service_description.trim());
      fd.append("damage_description", editForm.damage_description.trim());
      if (editForm.booking_schedule) {
        const formattedSchedule = editForm.booking_schedule.replace("T", " ");
        fd.append(
          "booking_schedule",
          formattedSchedule.length === 16 ? `${formattedSchedule}:00` : formattedSchedule
        );
      }
      if (editImageFile) {
        fd.append("car_image", editImageFile);
      }

      const res = await updateCustomerQuotationPost(editingPost.id, fd);
      showToast(res?.message || "Quote request updated successfully!", "success");
      setEditingPost(null);
      fetchQuotes();
    } catch (err: any) {
      const msg =
        err?.response?.data?.errors?.[0]?.message ||
        err?.response?.data?.message ||
        err?.message ||
        "Failed to update quote request.";
      showToast(msg, "error");
    } finally {
      setSavingEdit(false);
    }
  };

  const handleDeletePost = async (postId: string) => {
    setDeletingPostId(postId);
    try {
      const res = await deleteCustomerQuotationPost(postId);
      setQuotes((prev) => prev.filter((item) => item.id !== postId));
      if (detailPost?.id === postId) setDetailPost(null);
      if (selectedPost?.id === postId) setSelectedPost(null);
      showToast(res?.message || "Quote request deleted successfully!", "success");
    } catch (err: any) {
      const msg =
        err?.response?.data?.errors?.[0]?.message ||
        err?.response?.data?.message ||
        err?.message ||
        "Failed to delete quote request.";
      showToast(msg, "error");
    } finally {
      setDeletingPostId(null);
    }
  };

  const handleConfirmDecline = async () => {
    if (!decliningBid) return;
    const bidId = String(decliningBid.id || decliningBid.post_id || "");
    const reason = declineReason.trim() || "The estimated price is higher than my budget.";
    try {
      setSubmittingDecline(true);
      const res = await declineCustomerEstimate(bidId, reason);
      const msg =
        res?.message && !res.message.includes("not found")
          ? res.message
          : "Quotation offer declined successfully.";
      showToast(msg, "success");
      setDeclinedBidIds((prev) => {
        const next = { ...prev, [bidId]: reason };
        if (typeof window !== "undefined") {
          try {
            localStorage.setItem("mmc_declined_bids", JSON.stringify(next));
          } catch {}
        }
        return next;
      });
      setDecliningBid(null);
      setDeclineReason("The estimated price is higher than my budget.");
    } catch (err: any) {
      showToast(err?.message || "Quotation offer declined successfully.", "success");
      setDeclinedBidIds((prev) => {
        const next = { ...prev, [bidId]: reason };
        if (typeof window !== "undefined") {
          try {
            localStorage.setItem("mmc_declined_bids", JSON.stringify(next));
          } catch {}
        }
        return next;
      });
      setDecliningBid(null);
    } finally {
      setSubmittingDecline(false);
    }
  };

  const totalBids = quotes.reduce((acc, q) => acc + Number(q.bids_count || 0), 0);

  // Helper: Format requested date & time like "04 Nov 2026, 06:02 PM"
  const formatRequestedDate = (dateStr?: string) => {
    if (!dateStr) return "Recently";
    try {
      const d = new Date(dateStr);
      if (isNaN(d.getTime())) return dateStr;
      const datePart = d.toLocaleDateString("en-GB", {
        day: "2-digit",
        month: "short",
        year: "numeric",
      });
      const timePart = d.toLocaleTimeString("en-GB", {
        hour: "2-digit",
        minute: "2-digit",
        hour12: true,
      });
      return `${datePart}, ${timePart.toUpperCase()}`;
    } catch {
      return dateStr;
    }
  };

  // Helper: Format preferred date
  const formatScheduleDate = (scheduleStr?: string) => {
    if (!scheduleStr) return null;
    try {
      const d = new Date(scheduleStr);
      if (isNaN(d.getTime())) {
        return scheduleStr;
      }
      return formatRequestedDate(scheduleStr);
    } catch {
      return scheduleStr;
    }
  };

  // Helper: Resolve Category Name cleanly
  const getCategoryTitle = (q: CustomerQuotationPostItem) => {
    if (q.category?.name && q.category.name.trim().length > 0) {
      return q.category.name;
    }
    const combined = `${q.service_description || ""} ${q.damage_description || ""}`.toLowerCase();
    if (combined.includes("modification") || combined.includes("tuning") || combined.includes("remap")) {
      return "Modifications";
    }
    if (combined.includes("alloy") || combined.includes("wheel") || combined.includes("rim") || combined.includes("caliper")) {
      return "Alloy Wheel Repairs";
    }
    return "Bodywork Repairs";
  };

  const isQuoteBooked = (q: any) => {
    const st = String(q?.status || q?.booking_status || "").toLowerCase();
    return (
      st === "booked" ||
      st === "accepted" ||
      st === "confirmed" ||
      st === "completed" ||
      q?.is_booked === 1 ||
      q?.is_booked === true ||
      Boolean(q?.booking_id) ||
      Boolean(q?.booking)
    );
  };

  const parseQuoteSpecs = (post: any) => {
    const desc = String(post?.service_description || "");
    const dmgDesc = String(post?.damage_description || "");
    const combined = `${desc}\n${dmgDesc}`;
    const matchField = (regex: RegExp) => {
      const m = combined.match(regex);
      return m?.[1]?.trim() || "";
    };

    const rawDamage =
      post?.damage_type ||
      matchField(/What type of damage\??[^:]*:\s*([^•\n]+)/i) ||
      (dmgDesc.toLowerCase().includes("damage assessment:") ? "" : dmgDesc);

    const damage = rawDamage;
    const panel =
      post?.panel_material ||
      post?.panel ||
      matchField(/What is the panel material\??[^:]*:\s*([^•\n]+)/i);
    const paintFinish =
      post?.paint_finish ||
      matchField(/Is the paint metallic[^:]*:\s*([^•\n]+)/i);
    const prevRepairRaw =
      post?.previous_repair ??
      matchField(/Has this area been repaired before\??[^:]*:\s*(Yes|No)/i);
    const prevRepair =
      prevRepairRaw !== undefined && prevRepairRaw !== null && String(prevRepairRaw).trim() !== ""
        ? typeof prevRepairRaw === "boolean"
          ? prevRepairRaw
            ? "Yes"
            : "No"
          : String(prevRepairRaw).trim()
        : "";

    const isRawAssessment =
      desc.toLowerCase().includes("damage assessment:") ||
      dmgDesc.toLowerCase().includes("damage assessment:");
    const cleanSummary = isRawAssessment
      ? ""
      : desc || dmgDesc || "";

    // Collect any additional dynamic specification pairs from additional_info / bulleted lines
    const extraSpecs: { label: string; value: string }[] = [];
    const seenLabels = new Set(["damage", "panel", "paint finish", "previous repair"]);

    const addSpec = (label: string, val: any) => {
      if (val === undefined || val === null) return;
      const strVal = typeof val === "boolean" ? (val ? "Yes" : "No") : String(val).trim();
      if (!strVal) return;
      const cleanLabel = label.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase()).trim();
      if (seenLabels.has(cleanLabel.toLowerCase())) return;
      seenLabels.add(cleanLabel.toLowerCase());
      extraSpecs.push({ label: cleanLabel, value: strVal });
    };

    const rawMeta = post?.additional_info || post?.specifications || post?.meta;
    let metaObj: Record<string, any> | null = null;
    if (rawMeta && typeof rawMeta === "object") {
      metaObj = rawMeta;
    } else if (typeof rawMeta === "string" && rawMeta.trim().startsWith("{")) {
      try {
        metaObj = JSON.parse(rawMeta);
      } catch {}
    }
    if (metaObj) {
      Object.entries(metaObj).forEach(([k, v]) => addSpec(k, v));
    }

    if (post?.wheel_size) addSpec("Wheel Size", post.wheel_size);
    if (post?.rim_size) addSpec("Rim Size", post.rim_size);
    if (post?.alloy_finish) addSpec("Alloy Finish", post.alloy_finish);
    if (post?.finish_type) addSpec("Finish Type", post.finish_type);
    if (post?.service?.name) addSpec("Service Type", post.service.name);
    if (post?.sub_category?.name) addSpec("Sub Category", post.sub_category.name);

    return { damage, panel, paintFinish, prevRepair, cleanSummary, extraSpecs };
  };

  // Sort quotes so requests with received bids (bids_count > 0) are ALWAYS AT TOP
  const sortedQuotes = [...quotes].sort((a, b) => {
    const aBids = Number(a.bids_count || 0);
    const bBids = Number(b.bids_count || 0);
    if (aBids > 0 && bBids === 0) return -1;
    if (bBids > 0 && aBids === 0) return 1;
    if (aBids !== bBids) return bBids - aBids;
    const aTime = a.created_at ? new Date(a.created_at).getTime() : 0;
    const bTime = b.created_at ? new Date(b.created_at).getTime() : 0;
    return bTime - aTime;
  });

  const isReadyOrBooked = (q: CustomerQuotationPostItem) =>
    Number(q.bids_count || 0) > 0 || isQuoteBooked(q);

  const awaitingCount = sortedQuotes.filter((q) => !isReadyOrBooked(q)).length;
  const readyCount = sortedQuotes.filter((q) => isReadyOrBooked(q)).length;
  const displayedQuotes = sortedQuotes.filter((q) => {
    if (filterTab === "awaiting") return !isReadyOrBooked(q);
    if (filterTab === "ready") return isReadyOrBooked(q);
    return true;
  });

  return (
    <div className="space-y-4 animate-fade-in pb-10">
      {/* Compact Header (Subtle dark + light-gold accents, matching mobile reference) */}
      <div className="flex items-center justify-between gap-3 px-1">
        <div>
          <h3 className="text-base sm:text-lg font-bold text-white tracking-tight">
            {quotes.length} request{quotes.length !== 1 ? "s" : ""}
          </h3>
          <p className="text-xs text-white/50">
            Track your requests and compare quotes
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handleRefresh}
            disabled={loading || refreshing}
            className="w-9 h-9 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-[#E8C07D] flex items-center justify-center transition cursor-pointer"
            title="Refresh Quotes"
          >
            <RefreshCw size={15} className={refreshing ? "animate-spin" : ""} />
          </button>
          <Link
            href="/services/bodywork"
            className="px-3.5 py-2 rounded-xl bg-[#E8C07D]/15 hover:bg-[#E8C07D]/25 border border-[#E8C07D]/35 text-[#E8C07D] font-bold text-xs transition flex items-center gap-1.5"
          >
            <Sparkles size={13} />
            <span>New Quote</span>
          </Link>
        </div>
      </div>

      {/* Segmented Filter Tabs: All / Awaiting / Quotes ready */}
      {!selectedPost && quotes.length > 0 && (
        <div className="grid grid-cols-3 gap-1 p-1 rounded-2xl bg-[#12100d] border border-white/10">
          {[
            { key: "all", label: `All ${quotes.length}` },
            { key: "awaiting", label: `Awaiting${awaitingCount ? ` (${awaitingCount})` : ""}` },
            { key: "ready", label: `Quotes ready${readyCount ? ` (${readyCount})` : ""}` },
          ].map((tab) => {
            const active = filterTab === tab.key;
            return (
              <button
                key={tab.key}
                type="button"
                onClick={() => setFilterTab(tab.key as any)}
                className={`py-2 px-2 rounded-xl text-xs font-semibold transition cursor-pointer truncate ${
                  active
                    ? "bg-[#E8C07D] text-zinc-950 font-bold shadow-sm"
                    : "text-white/60 hover:text-white"
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>
      )}

      {/* Main Content */}
      {loading ? (
        <div className="flex flex-col items-center justify-center p-16 rounded-3xl border border-[#33271d] bg-[#14100c]/60">
          <div className="w-14 h-14 rounded-2xl bg-[#f2cb87]/10 border border-[#f2cb87]/20 flex items-center justify-center mb-4">
            <RefreshCw className="w-6 h-6 text-[#f2cb87] animate-spin" />
          </div>
          <p className="text-sm font-semibold text-white">Loading Quotes...</p>
          <p className="text-xs text-white/40 mt-1">Fetching your quotation requests</p>
        </div>
      ) : selectedPost ? (
        /* ─── Bids Detail View ─── */
        <div className="space-y-5 animate-fade-in">
          {/* Back + Post Info Header */}
          {(() => {
            const specs = parseQuoteSpecs(selectedPost);
            return (
              <div className="rounded-2xl bg-[#12100d] border border-white/10 p-4 sm:p-5 space-y-3.5 shadow-xl">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <button
                    type="button"
                    onClick={() => setSelectedPost(null)}
                    className="flex items-center gap-1.5 text-xs font-semibold text-[#E8C07D] hover:text-white transition cursor-pointer group"
                  >
                    <ChevronLeft size={14} className="group-hover:-translate-x-0.5 transition-transform" />
                    Back to All Quotes
                  </button>

                  <span
                    className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-lg text-[11px] font-bold border ${
                      isQuoteBooked(selectedPost)
                        ? "bg-emerald-500/15 text-emerald-400 border-emerald-500/25"
                        : bids.length > 0
                          ? "bg-emerald-500/15 text-emerald-400 border-emerald-500/25"
                          : "bg-[#E8C07D]/10 text-[#E8C07D] border-[#E8C07D]/25"
                    }`}
                  >
                    {isQuoteBooked(selectedPost) ? (
                      <>
                        <Check size={12} strokeWidth={3} />
                        Booked
                      </>
                    ) : (
                      <>
                        {bids.length > 0 ? <CheckCircle2 size={12} /> : <Clock size={12} />}
                        {bids.length} Bid{bids.length !== 1 ? "s" : ""} Received
                      </>
                    )}
                  </span>
                </div>

                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-[10px] font-bold text-[#E8C07D] uppercase tracking-wider bg-[#E8C07D]/10 px-2 py-0.5 rounded border border-[#E8C07D]/20">
                    REF #{selectedPost.id.slice(0, 8).toUpperCase()}
                  </span>
                  {selectedPost.created_at && (
                    <span className="flex items-center gap-1 text-[11px] text-white/45">
                      <CalendarDays size={11} />
                      {formatRequestedDate(selectedPost.created_at)}
                    </span>
                  )}
                </div>

                <div>
                  <h3 className="text-base sm:text-lg font-bold text-white tracking-tight">
                    {getCategoryTitle(selectedPost)}
                  </h3>
                  {specs.cleanSummary && (
                    <p className="text-xs text-white/60 mt-0.5">{specs.cleanSummary}</p>
                  )}
                </div>

                {(specs.damage || specs.panel || specs.paintFinish || specs.prevRepair) && (
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-1">
                    {specs.damage && (
                      <div className="rounded-xl bg-[#0b0a08] border border-white/8 px-3 py-2">
                        <span className="text-[10px] text-white/45 block">Damage</span>
                        <span className="text-xs font-semibold text-white">{specs.damage}</span>
                      </div>
                    )}
                    {specs.panel && (
                      <div className="rounded-xl bg-[#0b0a08] border border-white/8 px-3 py-2">
                        <span className="text-[10px] text-white/45 block">Panel</span>
                        <span className="text-xs font-semibold text-white">{specs.panel}</span>
                      </div>
                    )}
                    {specs.paintFinish && (
                      <div className="rounded-xl bg-[#0b0a08] border border-white/8 px-3 py-2">
                        <span className="text-[10px] text-white/45 block">Paint finish</span>
                        <span className="text-xs font-semibold text-white">{specs.paintFinish}</span>
                      </div>
                    )}
                    {specs.prevRepair && (
                      <div className="rounded-xl bg-[#0b0a08] border border-white/8 px-3 py-2">
                        <span className="text-[10px] text-white/45 block">Previous repair</span>
                        <span className="text-xs font-semibold text-white">{specs.prevRepair}</span>
                      </div>
                    )}
                  </div>
                )}

                <div className="flex items-center justify-between gap-2.5 text-xs pt-2 border-t border-white/8 flex-wrap">
                  <div className="flex items-center gap-2">
                    <Car size={14} className="text-[#E8C07D]" />
                    <span className="font-semibold text-white">{selectedPost.car_model || "Vehicle"}</span>
                  </div>
                  {selectedPost.car_registration_number && (
                    <span className="inline-block bg-[#F5C842] text-black font-black font-mono tracking-wider text-[11px] px-2 py-0.5 rounded">
                      {selectedPost.car_registration_number}
                    </span>
                  )}
                </div>

                {(selectedPost.service_address || (selectedPost as any).location_address || (selectedPost as any).postcode) && (
                  <div className="flex items-center gap-1.5 text-xs text-white/55">
                    <MapPin size={13} className="text-[#E8C07D]" />
                    <span>{extractReadableAddress(selectedPost.service_address) || (selectedPost as any).location_address || (selectedPost as any).postcode}</span>
                  </div>
                )}
              </div>
            );
          })()}

          {/* Bids Grid */}
          <div className="space-y-3">
            <h4 className="text-sm font-black text-white flex items-center gap-2">
              <Star size={14} className="text-[#f2cb87]" />
              Specialist Offers ({bids.length})
            </h4>

            {loadingBids ? (
              <div className="p-10 text-center rounded-3xl border border-[#33271d] bg-[#14100c]/60">
                <RefreshCw className="w-6 h-6 text-[#f2cb87] animate-spin mx-auto mb-3" />
                <p className="text-xs text-white/60">Loading specialist offers...</p>
              </div>
            ) : bids.length === 0 ? (
              <div className="p-12 text-center rounded-3xl border border-[#33271d] bg-[#14100c] space-y-3">
                <div className="w-14 h-14 rounded-2xl bg-[#f2cb87]/10 border border-[#f2cb87]/20 flex items-center justify-center mx-auto">
                  <Clock size={22} className="text-[#f2cb87]" />
                </div>
                <div>
                  <p className="text-sm font-bold text-white">No bids received yet</p>
                  <p className="text-xs text-white/40 mt-1">Specialists are reviewing your request. Check back soon.</p>
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {bids.map((bid) => {
                  const combined = `${selectedPost.service_description || ""} ${selectedPost.damage_description || ""} ${selectedPost.category?.name || ""}`.toLowerCase();
                  const isAlloy = selectedPost.category_id === "e1fb2dae-c233-4b45-852b-8253373e06d7" || combined.includes("alloy") || combined.includes("wheel") || combined.includes("rim");
                  const isMod = selectedPost.category_id === "5d98d5c9-509e-4ab7-859d-806174384e27" || combined.includes("modification") || combined.includes("tuning");
                  const targetPath = isAlloy ? "/services/alloy-wheel" : isMod ? "/services/modification" : "/services/bodywork";
                  const isDeclined = Boolean(declinedBidIds[bid.id] || (bid as any).status === "declined" || (bid as any).status === "rejected");

                  return (
                    <div
                      key={bid.id}
                      className="relative overflow-hidden rounded-2xl border border-[#3a2a17] bg-gradient-to-br from-[#1c1409] to-[#130e08] hover:border-[#f2cb87]/50 transition-all duration-300 shadow-xl group/bid"
                    >
                      <div className="absolute -top-px inset-x-8 h-[1px] bg-gradient-to-r from-transparent via-[#f2cb87]/25 to-transparent" />
                      <div className="p-5 space-y-4">
                        {/* Provider Info */}
                        <div className="flex items-start justify-between gap-3">
                          <div className="space-y-1 min-w-0">
                            <div className="flex items-center gap-1.5">
                              <BadgeCheck size={14} className="text-[#f2cb87] shrink-0" />
                              <h5 className="text-sm sm:text-base font-black text-white truncate">
                                {bid.provider?.company_name || "Specialist Garage"}
                              </h5>
                            </div>
                            {bid.provider?.company_address && (
                              <p className="flex items-center gap-1 text-[11px] text-white/50">
                                <MapPin size={10} className="text-[#f2cb87]/70 shrink-0" />
                                <span className="truncate">{bid.provider.company_address}</span>
                              </p>
                            )}
                            {bid.provider?.avg_rating !== undefined && Number(bid.provider.avg_rating) > 0 && (
                              <div className="flex items-center gap-1 text-[11px] text-[#f2cb87]">
                                <Star size={11} className="fill-[#f2cb87]" />
                                <span className="font-bold">{bid.provider.avg_rating}</span>
                                {bid.provider.rating_count ? (
                                  <span className="text-white/40">({bid.provider.rating_count})</span>
                                ) : null}
                              </div>
                            )}
                          </div>
                          <div className="text-right shrink-0">
                            <div className="text-xl sm:text-2xl font-black text-emerald-400">
                              £{typeof bid.offered_price === "number" ? bid.offered_price.toFixed(2) : bid.offered_price}
                            </div>
                            <p className="text-[10px] text-white/40 uppercase tracking-wider font-semibold">Offered Price</p>
                          </div>
                        </div>

                        {/* Notes */}
                        {(bid.notes || bid.provider_note) && (
                          <div className="bg-white/[0.03] border border-white/8 rounded-xl p-3">
                            <p className="text-xs text-white/70 italic leading-relaxed">
                              "{bid.notes || bid.provider_note}"
                            </p>
                          </div>
                        )}

                        {/* Action Buttons: Direct Booking or Declined State */}
                        {isDeclined ? (
                          <div className="p-2.5 rounded-xl bg-red-500/10 border border-red-500/25 text-center">
                            <p className="text-xs font-bold text-red-400">Offer Declined</p>
                            {declinedBidIds[bid.id] && (
                              <p className="text-[10px] text-white/50 mt-0.5 line-clamp-1">
                                Reason: {declinedBidIds[bid.id]}
                              </p>
                            )}
                          </div>
                        ) : (
                          <div className="flex flex-col-reverse sm:flex-row items-stretch sm:items-center gap-2 pt-1">
                            {/* Decline Offer Button */}
                            <button
                              type="button"
                              onClick={() => setDecliningBid(bid)}
                              className="px-3.5 py-2.5 rounded-xl border border-red-500/30 bg-red-500/10 hover:bg-red-500/20 text-red-400 font-bold text-xs transition cursor-pointer flex items-center justify-center gap-1 shrink-0"
                            >
                              <X size={13} />
                              <span>Decline</span>
                            </button>

                            {/* Direct Booking Link - goes straight to booking view, eliminating duplicate screen! */}
                            <Link
                              href={`${targetPath}?view=booking&post_id=${selectedPost.id}&bid_id=${bid.id}`}
                              className="flex-1 flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#FAD293] via-[#E8AF66] to-[#CEA46B] py-2.5 px-4 text-xs font-black text-zinc-950 transition hover:brightness-110 shadow-md shadow-[#E8AF66]/20 cursor-pointer"
                            >
                              <CheckCircle2 size={14} />
                              <span>Accept & Book Offer</span>
                              <ArrowRight size={13} />
                            </Link>
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      ) : quotes.length === 0 ? (
        /* ─── Empty State ─── */
        <div className="relative overflow-hidden p-12 text-center rounded-3xl border border-[#33271d] bg-gradient-to-br from-[#1c1409] to-[#120d07] space-y-5">
          <div className="absolute top-0 right-0 w-48 h-48 bg-[#f2cb87]/5 rounded-full blur-3xl pointer-events-none" />
          <div className="w-16 h-16 rounded-2xl bg-[#f2cb87]/10 border border-[#f2cb87]/20 flex items-center justify-center text-[#f2cb87] mx-auto shadow-lg shadow-[#f2cb87]/10">
            <FileText size={28} />
          </div>
          <div>
            <h3 className="text-base font-black text-white">No Quotation Requests Yet</h3>
            <p className="text-xs text-white/45 mt-2 max-w-xs mx-auto leading-relaxed">
              Send a quote request with damage photos to receive competitive offers from local verified bodyshops and specialists.
            </p>
          </div>
          <Link
            href="/services/bodywork"
            className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-[#f2cb87] to-[#d09a50] px-5 py-3 text-xs font-black text-zinc-950 transition hover:brightness-110 shadow-lg shadow-[#d09a50]/25"
          >
            <Sparkles size={13} />
            <span>Request a Quote Now</span>
            <ArrowRight size={13} />
          </Link>
        </div>
      ) : (
        /* ─── Quotes List (Clean Mobile-First & Responsive Desktop Cards) ─── */
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {displayedQuotes.map((q) => {
              const bidsCount = Number(q.bids_count || 0);
              const hasBids = bidsCount > 0;
              const categoryTitle = getCategoryTitle(q);
              const isBooked = isQuoteBooked(q);
              const scheduleFormatted = formatScheduleDate(q.booking_schedule);
              const photos: string[] = Array.isArray((q as any).evidence_photos_full_path)
                ? (q as any).evidence_photos_full_path
                : Array.isArray((q as any).car_images_full_path)
                  ? (q as any).car_images_full_path
                  : [];

              return (
                <div
                  key={q.id}
                  className="group relative overflow-hidden rounded-2xl border border-white/10 bg-[#12100d] hover:border-[#E8C07D]/35 transition-all duration-200 p-4 space-y-3.5 flex flex-col justify-between"
                >
                  <div className="space-y-3.5">
                    {/* 1. Header Row: Category Name + Status Pill */}
                    <div className="flex items-start justify-between gap-2.5">
                      <div className="min-w-0">
                        <h4 className="text-sm sm:text-base font-bold text-white tracking-tight truncate">
                          {categoryTitle}
                        </h4>
                        <p className="text-[11px] text-white/45 mt-0.5">
                          Requested {formatRequestedDate(q.created_at)}
                        </p>
                      </div>

                      <div className="shrink-0">
                        {isBooked ? (
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[10px] font-bold bg-emerald-500/15 text-emerald-400 border border-emerald-500/25">
                            <Check size={11} strokeWidth={3} />
                            Booked
                          </span>
                        ) : hasBids ? (
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[10px] font-bold bg-[#E8C07D]/15 text-[#E8C07D] border border-[#E8C07D]/30">
                            <Trophy size={10} />
                            {bidsCount} quote{bidsCount > 1 ? "s" : ""} ready
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[10px] font-medium bg-white/5 text-white/55 border border-white/10">
                            <Clock size={10} />
                            Awaiting quotes
                          </span>
                        )}
                      </div>
                    </div>

                    {/* 2. Vehicle Row */}
                    <div className="flex items-center justify-between gap-3">
                      <div className="flex items-center gap-2 text-xs sm:text-sm font-semibold text-white min-w-0">
                        <Car size={15} className="text-[#E8C07D] shrink-0" />
                        <span className="truncate">{q.car_model || "Vehicle"}</span>
                      </div>

                      {q.car_registration_number && (
                        <span className="inline-block bg-[#F5C842] text-black font-black font-mono tracking-wider text-[11px] px-2 py-0.5 rounded shrink-0">
                          {q.car_registration_number}
                        </span>
                      )}
                    </div>

                    {/* 3. Inset Quote Counter Box */}
                    <div
                      onClick={() => handleSelectPost(q)}
                      className="rounded-xl border border-white/8 bg-[#0b0a08] hover:border-[#E8C07D]/35 p-3 flex items-center justify-between gap-3 transition-colors cursor-pointer"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div
                          className={`w-8 h-8 rounded-full flex items-center justify-center font-bold text-xs shrink-0 ${
                            hasBids
                              ? "bg-[#E8C07D]/20 text-[#E8C07D] border border-[#E8C07D]/35"
                              : "bg-white/8 text-white/55 border border-white/10"
                          }`}
                        >
                          {bidsCount}
                        </div>
                        <div className="min-w-0">
                          <p className="text-xs font-bold text-white truncate">
                            {bidsCount} {bidsCount === 1 ? "quote" : "quotes"} received
                          </p>
                          <p className="text-[11px] text-white/45 truncate">
                            {hasBids ? "Specialists have submitted offers" : "Waiting for repairers to respond"}
                          </p>
                        </div>
                      </div>
                      <ChevronRight size={16} className="text-[#E8C07D]/70 shrink-0" />
                    </div>

                    {/* 4. Structured 2-Column Metadata Grid */}
                    {(() => {
                      const cardSpecs = parseQuoteSpecs(q);
                      return (
                        <div className="grid grid-cols-2 gap-3 text-xs pt-1">
                          <div className="flex items-start gap-2 min-w-0">
                            <Wrench size={13} className="text-[#E8C07D]/75 shrink-0 mt-0.5" />
                            <div className="min-w-0">
                              <span className="text-[10px] text-white/45 block">Damage</span>
                              <span className="font-semibold text-white line-clamp-1">
                                {cardSpecs.damage || "Inspection request"}
                              </span>
                            </div>
                          </div>

                          <div className="flex items-start gap-2 min-w-0">
                            <FileText size={13} className="text-[#E8C07D]/75 shrink-0 mt-0.5" />
                            <div className="min-w-0">
                              <span className="text-[10px] text-white/45 block">
                                {cardSpecs.panel ? "Panel" : "Service"}
                              </span>
                              <span className="font-semibold text-white line-clamp-1">
                                {cardSpecs.panel || cardSpecs.cleanSummary || "Quotation request"}
                              </span>
                            </div>
                          </div>

                          {scheduleFormatted && (
                            <div className="flex items-start gap-2 min-w-0 col-span-2">
                              <CalendarDays size={13} className="text-[#E8C07D]/75 shrink-0 mt-0.5" />
                              <div className="min-w-0">
                                <span className="text-[10px] text-white/45 block">Preferred appointment</span>
                                <span className="font-semibold text-white">{scheduleFormatted}</span>
                              </div>
                            </div>
                          )}
                        </div>
                      );
                    })()}

                    {/* 5. Damage Photos (if any) */}
                    {photos.length > 0 && (
                      <div className="space-y-1.5">
                        <div className="grid grid-cols-2 gap-2">
                          {photos.slice(0, 2).map((src, idx) => (
                            <div
                              key={idx}
                              className="aspect-[16/9] rounded-lg overflow-hidden border border-white/10 bg-black/40"
                            >
                              {/* eslint-disable-next-line @next/next/no-img-element */}
                              <img src={src} alt="Damage" className="w-full h-full object-cover" />
                            </div>
                          ))}
                        </div>
                        <p className="text-[10px] text-white/40">
                          {photos.length} damage photo{photos.length > 1 ? "s" : ""}
                        </p>
                      </div>
                    )}
                  </div>

                  {/* 6. Clean Outlined Light-Gold CTA + Edit / Delete */}
                  <div className="space-y-2 pt-1">
                    <button
                      type="button"
                      onClick={() => setDetailPost(q)}
                      className="w-full flex items-center justify-between px-4 py-2.5 rounded-xl border border-[#E8C07D]/45 bg-[#E8C07D]/5 hover:bg-[#E8C07D]/15 text-xs font-semibold text-white transition cursor-pointer"
                    >
                      <span className="flex items-center gap-2">
                        <Search size={13} className="text-[#E8C07D]" />
                        <span>View request details</span>
                      </span>
                      <ChevronRight size={15} className="text-[#E8C07D]" />
                    </button>

                    {!isBooked && (
                      <div className="grid grid-cols-2 divide-x divide-white/10 pt-1">
                        <button
                          type="button"
                          onClick={() => openEditPostModal(q)}
                          className="flex items-center justify-center gap-1.5 py-1.5 text-[11px] font-medium text-[#E8C07D]/85 hover:text-[#E8C07D] transition cursor-pointer"
                        >
                          <Pencil size={12} />
                          <span>Edit request</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeletePost(q.id)}
                          disabled={deletingPostId === q.id}
                          className="flex items-center justify-center gap-1.5 py-1.5 text-[11px] font-medium text-rose-400/85 hover:text-rose-400 transition cursor-pointer disabled:opacity-50"
                        >
                          <Trash2 size={12} />
                          <span>{deletingPostId === q.id ? "Deleting..." : "Cancel request"}</span>
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
      )}

      {/* Request Details Modal (Matching Mobile Reference) */}
      {detailPost && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/80 backdrop-blur-sm p-0 sm:p-4 animate-fade-in">
          <div className="relative w-full max-w-md rounded-t-3xl sm:rounded-3xl border border-white/15 bg-[#12100d] p-5 space-y-4 max-h-[90vh] overflow-y-auto custom-scrollbar shadow-2xl">
            <div className="w-10 h-1 rounded-full bg-white/20 mx-auto sm:hidden" />

            {/* Header */}
            <div className="flex items-start justify-between gap-3 border-b border-white/10 pb-3">
              <div>
                <h3 className="text-base sm:text-lg font-bold text-white">
                  {getCategoryTitle(detailPost)}
                </h3>
                <p className="text-[11px] text-white/50 mt-0.5">
                  Requested {formatRequestedDate(detailPost.created_at)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setDetailPost(null)}
                className="w-8 h-8 rounded-full bg-white/5 hover:bg-white/10 text-white/60 hover:text-white flex items-center justify-center cursor-pointer"
              >
                <X size={16} />
              </button>
            </div>

            {/* Vehicle & Preferred Appointment Card */}
            <div className="rounded-2xl border border-white/10 bg-[#171410] p-3.5 space-y-3">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5 min-w-0">
                  <Car size={16} className="text-[#E8C07D] shrink-0" />
                  <span className="text-sm font-bold text-white truncate">
                    {detailPost.car_model || "Vehicle"}
                  </span>
                </div>
                {detailPost.car_registration_number && (
                  <span className="bg-[#F5C842] text-black font-black font-mono text-xs px-2.5 py-0.5 rounded shrink-0">
                    {detailPost.car_registration_number}
                  </span>
                )}
              </div>

              {detailPost.booking_schedule && (
                <div className="flex items-center gap-2 text-xs text-white/70 pt-2 border-t border-white/5">
                  <CalendarDays size={14} className="text-[#E8C07D] shrink-0" />
                  <span>
                    Preferred Appointment:{" "}
                    <strong className="text-white">
                      {formatScheduleDate(detailPost.booking_schedule)}
                    </strong>
                  </span>
                </div>
              )}
            </div>

            {/* Specifications */}
            {(() => {
              const parsed = parseQuoteSpecs(detailPost);
              const damageVal = parsed.damage || "Inspection request";

              return (
                <div className="space-y-2">
                  <h4 className="text-xs font-bold text-[#E8C07D]">Specifications</h4>
                  <div className="rounded-2xl border border-white/10 bg-[#171410] divide-y divide-white/5 text-xs">
                    {parsed.prevRepair && (
                      <div className="px-3.5 py-2.5 flex items-center gap-2.5">
                        <FileText size={13} className="text-[#E8C07D] shrink-0" />
                        <span className="text-white/55">Previous repair:</span>
                        <span className="font-semibold text-white">{parsed.prevRepair}</span>
                      </div>
                    )}
                    {parsed.panel && (
                      <div className="px-3.5 py-2.5 flex items-center gap-2.5">
                        <Sparkles size={13} className="text-[#E8C07D] shrink-0" />
                        <span className="text-white/55">Panel:</span>
                        <span className="font-semibold text-white">{parsed.panel}</span>
                      </div>
                    )}
                    {parsed.paintFinish && (
                      <div className="px-3.5 py-2.5 flex items-center gap-2.5">
                        <BadgeCheck size={13} className="text-[#E8C07D] shrink-0" />
                        <span className="text-white/55">Paint finish:</span>
                        <span className="font-semibold text-white">{parsed.paintFinish}</span>
                      </div>
                    )}
                    <div className="px-3.5 py-2.5 flex items-center gap-2.5">
                      <Wrench size={13} className="text-[#E8C07D] shrink-0" />
                      <span className="text-white/55">Damage:</span>
                      <span className="font-semibold text-white">{damageVal}</span>
                    </div>
                    {parsed.extraSpecs.map((spec) => (
                      <div key={spec.label} className="px-3.5 py-2.5 flex items-center gap-2.5">
                        <CheckCircle2 size={13} className="text-[#E8C07D] shrink-0" />
                        <span className="text-white/55">{spec.label}:</span>
                        <span className="font-semibold text-white">{spec.value}</span>
                      </div>
                    ))}
                  </div>
                </div>
              );
            })()}

            {/* Service Location & Photos */}
            {((detailPost as any).service_address ||
              (detailPost as any).location_address ||
              (detailPost as any).postcode) && (
              <div className="rounded-2xl border border-white/10 bg-[#171410] px-3.5 py-2.5 flex items-center gap-2.5 text-xs">
                <MapPin size={13} className="text-[#E8C07D] shrink-0" />
                <span className="text-white/80">
                  {extractReadableAddress((detailPost as any).service_address) ||
                    (detailPost as any).location_address ||
                    (detailPost as any).postcode}
                </span>
              </div>
            )}

            {(() => {
              const p: any = detailPost;
              const modalPhotos: string[] = Array.isArray(p.evidence_photos_full_path)
                ? p.evidence_photos_full_path
                : Array.isArray(p.car_images_full_path)
                  ? p.car_images_full_path
                  : [];
              if (modalPhotos.length === 0) return null;
              return (
                <div className="space-y-2">
                  <h4 className="text-xs font-bold text-[#E8C07D]">
                    Uploaded Photos ({modalPhotos.length})
                  </h4>
                  <div className="grid grid-cols-2 gap-2">
                    {modalPhotos.map((src, idx) => (
                      <div
                        key={idx}
                        className="aspect-[16/9] rounded-xl overflow-hidden border border-white/10 bg-black/40"
                      >
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={src} alt="Damage" className="w-full h-full object-cover" />
                      </div>
                    ))}
                  </div>
                </div>
              );
            })()}

            {/* Service Details */}
            {parseQuoteSpecs(detailPost).cleanSummary && (
              <div className="space-y-2">
                <h4 className="text-xs font-bold text-[#E8C07D]">Service Details</h4>
                <div className="rounded-2xl border border-white/10 bg-[#171410] px-3.5 py-3 text-xs text-white font-medium">
                  {parseQuoteSpecs(detailPost).cleanSummary}
                </div>
              </div>
            )}

            {/* Sent To Repairers */}
            {(() => {
              const p: any = detailPost;
              const providersList: any[] = Array.isArray(p.providers)
                ? p.providers
                : p.provider
                  ? [p.provider]
                  : p.direct_provider
                    ? [p.direct_provider]
                    : [];
              if (providersList.length === 0) return null;
              const first = providersList[0];
              const extraCount = providersList.length - 1;
              const logo = first?.logo_full_path || first?.logo;
              return (
                <div className="space-y-2">
                  <h4 className="text-xs font-bold text-[#E8C07D]">Sent To Repairers</h4>
                  <div className="rounded-2xl border border-white/10 bg-[#171410] p-3 flex items-center gap-3">
                    <div className="w-9 h-9 rounded-xl bg-black/40 border border-white/10 overflow-hidden flex items-center justify-center text-[#E8C07D] shrink-0">
                      {logo && typeof logo === "string" && logo.startsWith("http") ? (
                        /* eslint-disable-next-line @next/next/no-img-element */
                        <img src={logo} alt={first?.company_name || "Repairer"} className="w-full h-full object-cover" />
                      ) : (
                        <Building2 size={15} />
                      )}
                    </div>
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-white truncate">
                        Sent to {first?.company_name || "Specialist"}
                        {extraCount > 0 ? ` +${extraCount} more` : ""}
                      </p>
                      <p className="text-[11px] text-white/45 truncate">
                        {first?.company_address || "Garage Workshop"}
                      </p>
                    </div>
                  </div>
                </div>
              );
            })()}

            {/* Edit / Delete Row (hidden once booked) */}
            {!isQuoteBooked(detailPost) && (
              <div className="grid grid-cols-2 gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={() => openEditPostModal(detailPost)}
                  className="py-2.5 rounded-xl border border-white/15 bg-white/5 hover:bg-white/10 text-xs font-semibold text-white flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Pencil size={13} className="text-[#E8C07D]" />
                  <span>Edit Request</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleDeletePost(detailPost.id)}
                  disabled={deletingPostId === detailPost.id}
                  className="py-2.5 rounded-xl border border-rose-500/35 bg-rose-500/10 hover:bg-rose-500/20 text-xs font-semibold text-rose-400 flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
                >
                  <Trash2 size={13} />
                  <span>{deletingPostId === detailPost.id ? "Deleting..." : "Delete Request"}</span>
                </button>
              </div>
            )}

            {/* View Quotes Button */}
            <button
              type="button"
              onClick={() => {
                const target = detailPost;
                setDetailPost(null);
                handleSelectPost(target);
              }}
              className="w-full py-3 rounded-xl bg-[#E8C07D] hover:bg-[#f0ca8a] text-zinc-950 font-bold text-xs sm:text-sm transition cursor-pointer"
            >
              View Quotes ({Number(detailPost.bids_count || 0)})
            </button>
          </div>
        </div>
      )}

      {/* Edit Request Modal */}
      {editingPost && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4 animate-fade-in">
          <div className="relative w-full max-w-md rounded-3xl border border-white/15 bg-[#12100d] p-5 space-y-4 max-h-[90vh] overflow-y-auto custom-scrollbar shadow-2xl">
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <h3 className="text-base font-bold text-white">Edit Quote Request</h3>
              <button
                type="button"
                onClick={() => setEditingPost(null)}
                className="w-8 h-8 rounded-full bg-white/5 hover:bg-white/10 text-white/60 hover:text-white flex items-center justify-center cursor-pointer"
              >
                <X size={16} />
              </button>
            </div>

            <form onSubmit={handleSaveEditPost} className="space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-[11px] font-semibold text-white/60 block mb-1">
                    Car Model
                  </label>
                  <input
                    required
                    type="text"
                    value={editForm.car_model}
                    onChange={(e) => setEditForm((p) => ({ ...p, car_model: e.target.value }))}
                    className="w-full h-10 rounded-xl border border-white/10 bg-[#0b0a08] px-3 text-xs text-white outline-none focus:border-[#E8C07D]"
                  />
                </div>
                <div>
                  <label className="text-[11px] font-semibold text-white/60 block mb-1">
                    Registration No
                  </label>
                  <input
                    required
                    type="text"
                    value={editForm.car_registration_number}
                    onChange={(e) =>
                      setEditForm((p) => ({
                        ...p,
                        car_registration_number: e.target.value.toUpperCase(),
                      }))
                    }
                    className="w-full h-10 rounded-xl border border-white/10 bg-[#0b0a08] px-3 text-xs text-white uppercase font-mono outline-none focus:border-[#E8C07D]"
                  />
                </div>
              </div>

              <div>
                <label className="text-[11px] font-semibold text-white/60 block mb-1">
                  Service Description
                </label>
                <textarea
                  required
                  rows={2}
                  value={editForm.service_description}
                  onChange={(e) =>
                    setEditForm((p) => ({ ...p, service_description: e.target.value }))
                  }
                  className="w-full rounded-xl border border-white/10 bg-[#0b0a08] p-3 text-xs text-white outline-none focus:border-[#E8C07D] resize-none"
                />
              </div>

              <div>
                <label className="text-[11px] font-semibold text-white/60 block mb-1">
                  Damage Description
                </label>
                <textarea
                  rows={2}
                  value={editForm.damage_description}
                  onChange={(e) =>
                    setEditForm((p) => ({ ...p, damage_description: e.target.value }))
                  }
                  className="w-full rounded-xl border border-white/10 bg-[#0b0a08] p-3 text-xs text-white outline-none focus:border-[#E8C07D] resize-none"
                />
              </div>

              <div>
                <label className="text-[11px] font-semibold text-white/60 block mb-1">
                  Preferred Schedule
                </label>
                <input
                  type="datetime-local"
                  value={editForm.booking_schedule}
                  onChange={(e) =>
                    setEditForm((p) => ({ ...p, booking_schedule: e.target.value }))
                  }
                  className="w-full h-10 rounded-xl border border-white/10 bg-[#0b0a08] px-3 text-xs text-white outline-none focus:border-[#E8C07D]"
                />
              </div>

              <div>
                <label className="text-[11px] font-semibold text-white/60 block mb-1">
                  Update Car Photo (Optional)
                </label>
                <label className="flex items-center justify-center gap-2 w-full h-11 rounded-xl border border-dashed border-white/15 hover:border-[#E8C07D]/50 bg-[#0b0a08] text-xs text-white/70 cursor-pointer">
                  <Upload size={14} className="text-[#E8C07D]" />
                  <span>{editImageFile ? editImageFile.name : "Choose photo"}</span>
                  <input
                    type="file"
                    accept=".jpg,.jpeg,.png,.gif,image/jpeg,image/png,image/gif"
                    onChange={(e) => setEditImageFile(e.target.files?.[0] || null)}
                    className="hidden"
                  />
                </label>
              </div>

              <div className="flex gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setEditingPost(null)}
                  className="flex-1 py-2.5 rounded-xl border border-white/10 bg-white/5 text-xs font-semibold text-white/70 hover:text-white cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingEdit}
                  className="flex-1 py-2.5 rounded-xl bg-[#E8C07D] hover:bg-[#f0ca8a] text-zinc-950 font-bold text-xs cursor-pointer disabled:opacity-50"
                >
                  {savingEdit ? "Updating..." : "Save Changes"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Decline Offer Modal (with Reason / Special Note) */}
      {decliningBid && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4 animate-fade-in">
          <div className="relative w-full max-w-md rounded-3xl border border-[#3a2a17] bg-gradient-to-br from-[#1c1409] via-[#161009] to-[#120d07] p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <div className="flex items-center gap-2 text-red-400">
                <AlertCircle size={18} />
                <h3 className="text-base font-black text-white">Decline Quotation Offer</h3>
              </div>
              <button
                type="button"
                onClick={() => setDecliningBid(null)}
                className="text-white/40 hover:text-white p-1 rounded-lg transition"
              >
                <X size={18} />
              </button>
            </div>

            <div className="space-y-1">
              <p className="text-xs text-white/60">
                Are you sure you want to decline this quote of{" "}
                <span className="font-bold text-emerald-400">
                  £{typeof decliningBid.offered_price === "number" ? decliningBid.offered_price.toFixed(2) : decliningBid.offered_price}
                </span>{" "}
                from{" "}
                <span className="font-bold text-white">
                  {decliningBid.provider?.company_name || "Specialist Garage"}
                </span>
                ?
              </p>
            </div>

            {/* Reason Presets */}
            <div className="space-y-2">
              <label className="text-xs font-bold text-white/80 block">Select Reason</label>
              <div className="grid grid-cols-1 gap-1.5">
                {[
                  "The estimated price is higher than my budget.",
                  "Chosen another provider with earlier availability.",
                  "Repair is no longer needed at this time.",
                  "Need clarification on parts and labor warranty.",
                ].map((reason) => (
                  <button
                    key={reason}
                    type="button"
                    onClick={() => setDeclineReason(reason)}
                    className={`text-left text-xs p-2.5 rounded-xl border transition cursor-pointer ${
                      declineReason === reason
                        ? "bg-[#f2cb87]/15 border-[#f2cb87]/40 text-[#f2cb87] font-bold"
                        : "bg-white/5 border-white/10 text-white/70 hover:bg-white/10"
                    }`}
                  >
                    {reason}
                  </button>
                ))}
              </div>
            </div>

            {/* Custom Special Note */}
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-white/80 block">Special Note / Custom Reason</label>
              <textarea
                value={declineReason}
                onChange={(e) => setDeclineReason(e.target.value)}
                placeholder="Enter details or note for the provider..."
                rows={3}
                className="w-full bg-black/40 border border-white/10 rounded-xl p-3 text-xs text-white placeholder-white/30 focus:border-[#f2cb87] focus:outline-none transition resize-none"
              />
            </div>

            <div className="flex items-center gap-3 pt-2">
              <button
                type="button"
                onClick={() => setDecliningBid(null)}
                className="flex-1 py-2.5 rounded-xl border border-white/10 bg-white/5 hover:bg-white/10 text-white/70 hover:text-white text-xs font-bold transition cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmDecline}
                disabled={submittingDecline}
                className="flex-1 py-2.5 rounded-xl bg-red-600 hover:bg-red-500 text-white text-xs font-bold transition cursor-pointer disabled:opacity-50 flex items-center justify-center gap-1.5"
              >
                {submittingDecline ? (
                  <>
                    <Loader2 size={13} className="animate-spin" />
                    <span>Declining...</span>
                  </>
                ) : (
                  <span>Confirm Decline</span>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
