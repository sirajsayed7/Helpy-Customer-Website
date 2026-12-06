import { useEffect, useRef, useState } from "react";
import { ArrowRight, Check, CreditCard, LoaderCircle, MapPin, PackageCheck, ShieldCheck, Star, X } from "lucide-react";
import type { Screen } from "../context/NavContext";
import { helpyApi, hasHelpyUserSession, type HelpyAvailabilitySlot } from "./client";
import { mapService, useHelpyData, type LiveAddress, type LiveBusiness, type LiveService } from "./data";
import { DesktopServiceGallery } from "../desktop/DesktopServiceMedia";
type Navigate = (screen: Screen, params?: any) => void;
type BookingDraft = {
  service: LiveService;
  date: string;
  slot: string;
  address?: LiveAddress;
};

const initials = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .map((word) => word[0])
    .join("")
    .slice(0, 2)
    .toUpperCase() || "H";
const money = (value: number) => `QAR ${value.toFixed(2)}`;
const readableDate = (value: string) => {
  if (!value) return "Not selected";
  const parsed = new Date(
    /^\d{4}-\d{2}-\d{2}$/.test(value) ? `${value}T12:00:00` : value,
  );
  return Number.isNaN(parsed.getTime())
    ? value
    : new Intl.DateTimeFormat("en-QA", {
        weekday: "short",
        day: "numeric",
        month: "short",
      }).format(parsed);
};
const nextDates = Array.from({ length: 7 }, (_, index) => {
  const date = new Date();
  date.setDate(date.getDate() + index);
  return date.toISOString().slice(0, 10);
});

function Heading({
  title,
}: {
  eyebrow?: string;
  title: string;
  copy?: string;
}) {
  return (
    <h1 className="text-3xl font-black tracking-[-.045em] text-[#102044] sm:text-4xl">
      {title}
    </h1>
  );
}

function State({
  loading,
  error,
  empty,
  retry,
}: {
  loading?: boolean;
  error?: string;
  empty?: string;
  retry?: () => void;
}) {
  return (
    <div className="rounded-[24px] border border-blue-100 bg-white px-6 py-14 text-center">
      <div className="mx-auto grid h-12 w-12 place-items-center rounded-2xl bg-blue-50 text-[#0967ff]">
        {loading ? <LoaderCircle className="animate-spin" /> : <PackageCheck />}
      </div>
      <p className="mt-4 font-black">
        {loading ? "Loading from Helpy…" : error || empty}
      </p>
      {error && retry && (
        <button
          onClick={retry}
          className="mt-4 rounded-xl bg-[#0967ff] px-5 py-2.5 text-sm font-black text-white"
        >
          Try again
        </button>
      )}
    </div>
  );
}

export function LiveDesktopService({
  params,
  navigate,
}: {
  params: any;
  navigate: Navigate;
}) {
  const data = useHelpyData();
  const initialBusiness = params?.business as LiveBusiness | undefined;
  const initial =
    (params?.service as LiveService | undefined) ||
    initialBusiness?.services[0];
  const [service, setService] = useState<LiveService | undefined>(initial);
  const [preview, setPreview] = useState<LiveService | null>(null);
  const [date, setDate] = useState(nextDates[0]);
  const [slots, setSlots] = useState<HelpyAvailabilitySlot[]>([]);
  const [slot, setSlot] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    setService(initial);
    setSlot("");
    setPreview(null);
  }, [initial?.id, initialBusiness?.id]);
  useEffect(() => {
    if (service || !params?.serviceVendorMapId) return;
    let current = true;
    void helpyApi
      .getVendorDetails(Number(params.serviceVendorMapId))
      .then((row) => {
        if (current) setService(mapService(row, data.categories));
      })
      .catch((cause) => {
        if (current) setError(cause.message);
      });
    return () => {
      current = false;
    };
  }, [service, params?.serviceVendorMapId, data.categories]);
  useEffect(() => {
    if (!service) return;
    let current = true;
    const vendorId = service.vendorId || Number(service.raw.created_by);
    setSlot("");
    setSlots([]);
    setError("");
    if (!vendorId) {
      setLoading(false);
      setError("Booking is unavailable for this service.");
      return;
    }
    setLoading(true);
    void data
      .getAvailability(vendorId, date)
      .then((values) => {
        if (current) setSlots(values);
      })
      .catch((cause) => {
        if (current) setError(cause.message);
      })
      .finally(() => {
        if (current) setLoading(false);
      });
    return () => {
      current = false;
    };
  }, [service, date, data.getAvailability]);
  if (!service) return <State loading={!error} error={error} />;
  const business = initialBusiness ||
    data.businesses.find((item) => item.id === service.vendorId) || {
      id: service.vendorId,
      name: service.provider,
      image: "",
      rating: service.rating,
      about: "",
      services: [service],
      raw: {},
    };
  const available = slots.filter((value) => Boolean(value.isAvailable));
  const cover =
    business.services.find((item) => item.image)?.image || business.image;
  const category = Array.from(
    new Set(business.services.map((item) => item.category).filter(Boolean)),
  ).join(" · ");
  const chooseService = (item: LiveService) => {
    setSlot("");
    setService(item);
  };

  return (
    <div
      data-service-detail
      className="grid min-w-0 items-start gap-6 lg:grid-cols-[minmax(0,1fr)_320px] xl:grid-cols-[minmax(0,1fr)_360px]"
    >
      <div className="min-w-0 space-y-6">
        <section
          aria-label={business.name}
          className="relative overflow-hidden rounded-[28px] bg-[#102044]"
        >
          {cover && (
            <img
              src={cover}
              alt=""
              className="absolute inset-0 h-full w-full bg-white object-contain"
            />
          )}
          <div className="absolute inset-0 bg-gradient-to-r from-[#071b52]/95 via-[#071b52]/70 to-[#071b52]/15" />
          <div className="relative flex min-h-[260px] flex-col justify-end p-7 text-white xl:min-h-[300px] xl:p-8">
            {category && (
              <span className="w-fit max-w-full rounded-full bg-white/15 px-3 py-1.5 text-xs font-bold [overflow-wrap:anywhere]">
                {category}
              </span>
            )}
            <div className="mt-4 flex min-w-0 items-center gap-4">
              {business.image && (
                <img
                  src={business.image}
                  alt=""
                  className="h-16 w-16 shrink-0 rounded-full border-4 border-white bg-white object-contain"
                />
              )}
              <h1 className="min-w-0 text-[32px] font-black leading-tight tracking-[-.04em] [overflow-wrap:anywhere] xl:text-4xl">
                {business.name}
              </h1>
            </div>
            {business.about && (
              <p className="mt-4 max-w-2xl text-sm font-medium leading-6 text-blue-50">
                {business.about}
              </p>
            )}
            {business.rating > 0 && (
              <p className="mt-4 flex items-center gap-1.5 text-sm font-bold">
                <Star size={16} className="fill-amber-400 text-amber-400" />
                {business.rating}
              </p>
            )}
          </div>
        </section>

        <section
          aria-labelledby="service-options-title"
          className="rounded-[24px] border border-blue-100 bg-white p-5 shadow-sm xl:p-6"
        >
          <h2
            id="service-options-title"
            className="text-xl font-black text-[#102044]"
          >
            Select a service
          </h2>
          <div className="mt-5 grid grid-cols-[repeat(auto-fit,minmax(min(100%,260px),1fr))] gap-3">
            {business.services.map((item) => {
              const selected = service.id === item.id;
              return (
                <article
                  key={item.id}
                  className={`min-w-0 overflow-hidden rounded-2xl border ${selected ? "border-[#0967ff] bg-blue-50/60" : "border-[#e5edf7] bg-white"}`}
                >
                  <button
                    onClick={() => chooseService(item)}
                    aria-label={`Select ${item.name}`}
                    aria-pressed={selected}
                    className="w-full p-4 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#0967ff]"
                  >
                    <div className="flex items-center gap-3">
                      {item.image && (
                        <img
                          src={item.image}
                          alt=""
                          className="h-14 w-14 shrink-0 rounded-xl bg-white object-contain"
                        />
                      )}
                      <h3 className="min-w-0 flex-1 text-sm font-black leading-5 text-[#102044] [overflow-wrap:anywhere]">
                        {item.name}
                      </h3>
                      <span
                        aria-hidden="true"
                        className={`grid h-5 w-5 shrink-0 place-items-center rounded-full border ${selected ? "border-[#0967ff] bg-[#0967ff] text-white" : "border-slate-300 bg-white"}`}
                      >
                        {selected && <Check size={13} />}
                      </span>
                    </div>
                    {item.description && (
                      <p className="mt-3 line-clamp-2 min-h-10 text-xs font-medium leading-5 text-[#73819a]">
                        {item.description}
                      </p>
                    )}
                    <p className="mt-3 text-sm font-black text-[#0967ff]">
                      {money(item.price)}
                    </p>
                  </button>
                  {item.description && (
                    <button
                      onClick={() => setPreview(item)}
                      aria-label={`View details for ${item.name}`}
                      className="w-full border-t border-blue-100/60 px-4 py-2.5 text-left text-xs font-bold text-[#0967ff]"
                    >
                      View details{" "}
                      <ArrowRight size={12} className="ml-1 inline" />
                    </button>
                  )}
                </article>
              );
            })}
          </div>
        </section>
      </div>

      <aside
        aria-label="Booking options"
        className="min-w-0 rounded-[24px] border border-blue-100 bg-white p-5 shadow-sm lg:sticky lg:top-28 xl:p-6"
      >
        <h2 className="text-xl font-black text-[#102044]">Book a time</h2>
        <div
          className="mt-4 flex min-w-0 items-start justify-between gap-3 border-b border-blue-50 pb-5"
          aria-live="polite"
        >
          <p className="min-w-0 text-sm font-bold text-[#64738e] [overflow-wrap:anywhere]">
            {service.name}
          </p>
          <p className="shrink-0 text-sm font-black text-[#0967ff]">
            {money(service.price)}
          </p>
        </div>
        <h3 className="mt-5 text-sm font-bold">Day</h3>
        <div className="mt-3 grid grid-cols-4 gap-2">
          {nextDates.map((value) => {
            const parsed = new Date(`${value}T12:00:00`);
            return (
              <button
                key={value}
                aria-label={readableDate(value)}
                aria-pressed={date === value}
                onClick={() => {
                  setSlot("");
                  setDate(value);
                }}
                className={`min-w-0 rounded-xl px-1 py-3 text-center ${date === value ? "bg-[#0967ff] text-white" : "bg-[#f4f8fe] text-[#60708c]"}`}
              >
                <span className="block text-[11px] font-semibold">
                  {new Intl.DateTimeFormat("en-QA", {
                    weekday: "short",
                  }).format(parsed)}
                </span>
                <span className="mt-1 block text-xs font-black">
                  {new Intl.DateTimeFormat("en-QA", {
                    day: "numeric",
                    month: "short",
                  }).format(parsed)}
                </span>
              </button>
            );
          })}
        </div>
        <h3 className="mt-5 text-sm font-bold">Available times</h3>
        {loading ? (
          <p
            role="status"
            className="py-6 text-center text-sm font-medium text-[#73819a]"
          >
            Loading times…
          </p>
        ) : (
          <div className="mt-3 grid grid-cols-2 gap-2">
            {available.map((value) => (
              <button
                key={`${value.date}-${value.slot}`}
                aria-pressed={slot === value.slot}
                onClick={() => setSlot(value.slot)}
                className={`min-w-0 rounded-xl border px-2 py-3 text-xs font-bold [overflow-wrap:anywhere] ${slot === value.slot ? "border-[#0967ff] bg-blue-50 text-[#0967ff]" : "border-[#e2eaf5] text-[#60708c]"}`}
              >
                {value.slot}
              </button>
            ))}
          </div>
        )}
        {!loading && !error && !available.length && (
          <p className="mt-3 rounded-xl bg-[#f4f8fe] p-3 text-sm font-medium leading-5 text-[#73819a]">
            No times available on this date. Try another day.
          </p>
        )}
        {error && (
          <p
            role="alert"
            className="mt-3 rounded-xl bg-red-50 p-3 text-sm font-bold text-red-600"
          >
            {error}
          </p>
        )}
        <button
          disabled={!slot || loading}
          onClick={() =>
            navigate("payment", {
              booking: {
                service,
                date:
                  available.find((value) => value.slot === slot)?.date || date,
                slot,
              } satisfies BookingDraft,
            })
          }
          className="mt-6 w-full rounded-xl bg-[#0967ff] px-3 py-3.5 text-sm font-bold text-white disabled:cursor-not-allowed disabled:opacity-40"
        >
          Continue to booking <ArrowRight size={15} className="ml-1 inline" />
        </button>
      </aside>
      {preview && (
        <ServiceDetailsDialog
          service={preview}
          onClose={() => setPreview(null)}
          onSelect={() => {
            chooseService(preview);
            setPreview(null);
          }}
        />
      )}
    </div>
  );
}

function ServiceDetailsDialog({
  service,
  onClose,
  onSelect,
}: {
  service: LiveService;
  onClose: () => void;
  onSelect: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const element = dialog.current;
    element?.showModal();
    return () => element?.close();
  }, []);
  return (
    <dialog
      ref={dialog}
      aria-labelledby="service-preview-title"
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
      className="fixed max-h-[85dvh] w-[calc(100%-48px)] max-w-[600px] overflow-y-auto rounded-[24px] border-0 bg-white p-6 text-[#102044] shadow-2xl backdrop:bg-[#071b52]/45"
    >
      <div className="flex items-start justify-between gap-4">
        <h2
          id="service-preview-title"
          className="min-w-0 text-2xl font-black [overflow-wrap:anywhere]"
        >
          {service.name}
        </h2>
        <button
          autoFocus
          onClick={onClose}
          aria-label="Close service details"
          className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-[#f4f8fe] text-[#64738e]"
        >
          <X size={19} />
        </button>
      </div>
        <div className="mt-5"><DesktopServiceGallery service={service} /></div>
      <p className="mt-5 whitespace-pre-line text-sm font-medium leading-7 text-[#64738e] [overflow-wrap:anywhere]">
        {service.description}
      </p>
      <div className="mt-6 flex flex-wrap items-center justify-between gap-4 border-t border-blue-100 pt-5">
        <p className="text-xl font-black text-[#0967ff]">
          {money(service.price)}
        </p>
        <button
          onClick={onSelect}
          className="rounded-xl bg-[#0967ff] px-5 py-3 text-sm font-bold text-white"
        >
          Select service
        </button>
      </div>
    </dialog>
  );
}

export function LiveDesktopCheckout({
  params,
  navigate,
}: {
  params: any;
  navigate: Navigate;
}) {
  const data = useHelpyData();
  const draft = (params?.booking || params) as BookingDraft;
  const [selected, setSelected] = useState<LiveAddress | undefined>(
    params?.address ||
      draft?.address ||
      data.addresses.find((item) => Boolean(item.raw.is_default)) ||
      data.addresses[0],
  );
  const [notes, setNotes] = useState("");
  const [quotedPrice, setQuotedPrice] = useState<number | null>(null);
  const [quoteLoading, setQuoteLoading] = useState(false);
  const [processing, setProcessing] = useState(false);
  const [phase, setPhase] = useState("");
  const [error, setError] = useState("");
  const [createdBookingId, setCreatedBookingId] = useState<
    string | number | null
  >(null);
  const [tapUrl, setTapUrl] = useState("");
  useEffect(() => {
    if (!selected && data.addresses.length) setSelected(data.addresses[0]);
  }, [data.addresses, selected]);
  useEffect(() => {
    if (!draft?.service?.serviceVendorMapId || !hasHelpyUserSession()) return;
    let current = true;
    setQuoteLoading(true);
    setError("");
    void helpyApi
      .bookingPreflight(draft.service.serviceVendorMapId, "online")
      .then((quote) => {
        if (current) setQuotedPrice(Number(quote.final_price));
      })
      .catch((cause) => {
        if (current)
          setError(
            cause instanceof Error
              ? cause.message
              : "Unable to verify the booking price.",
          );
      })
      .finally(() => {
        if (current) setQuoteLoading(false);
      });
    return () => {
      current = false;
    };
  }, [draft?.service?.serviceVendorMapId]);
  if (!draft?.service)
    return (
      <State empty="The booking draft is missing. Return to services and choose an available slot." />
    );
  if (!hasHelpyUserSession())
    return (
      <div>
        <Heading
          eyebrow="SIGN IN REQUIRED"
          title="Keep your booking details safe"
          copy="Sign in to load your saved addresses and continue to the final review."
        />
        <button
          onClick={() => navigate("login")}
          className="mt-7 rounded-xl bg-[#0967ff] px-6 py-4 text-sm font-black text-white"
        >
          Sign in to continue
        </button>
      </div>
    );

  const amount = quotedPrice ?? draft.service.price;
  const startTapPayment = async () => {
    if (processing || quoteLoading) return;
    const service = draft.service;
    const profile = data.profile;
    if (!selected) {
      setError("Choose a service address before paying.");
      return;
    }
    if (!profile) {
      setError("Your profile is still loading. Please try again.");
      return;
    }
    if (!service.serviceVendorMapId || !service.vendorId) {
      setError(
        "This service is missing the booking details required by the backend.",
      );
      return;
    }

    const raw = service.raw;
    const objectValue = (value: unknown) =>
      value && typeof value === "object"
        ? (value as Record<string, unknown>)
        : {};
    const serviceRecord = objectValue(raw.service);
    const bookingTypeRecord = objectValue(raw.booking_type);
    // Older published services can have a null booking_type_id. The mobile
    // booking flow treats those legacy records as the default On-Premise type.
    const bookingType =
      Number(raw.booking_type_id || bookingTypeRecord.booking_type_id) || 1;
    const userId = Number(profile.raw.id || profile.raw.user_id);
    if (!userId) {
      setError(
        "Your profile is missing its account ID. Sign out, sign in again, and retry.",
      );
      return;
    }

    const [startValue, endValue] = draft.slot
      .split("-")
      .map((value) => value.trim());
    const timeWithSeconds = (value: string) =>
      /^\d{2}:\d{2}$/.test(value) ? `${value}:00` : value;
    if (!startValue || !endValue) {
      setError(
        "The selected time slot is not valid. Please choose another time.",
      );
      return;
    }
    const startDate = new Date(`${draft.date}T${timeWithSeconds(startValue)}`);
    const endDate = new Date(`${draft.date}T${timeWithSeconds(endValue)}`);
    if (Number.isNaN(startDate.getTime()) || Number.isNaN(endDate.getTime())) {
      setError(
        "The selected time slot is not valid. Please choose another time.",
      );
      return;
    }
    if (endDate <= startDate) endDate.setDate(endDate.getDate() + 1);
    const localDateTime = (value: Date) =>
      `${value.getFullYear()}-${String(value.getMonth() + 1).padStart(2, "0")}-${String(value.getDate()).padStart(2, "0")} ${String(value.getHours()).padStart(2, "0")}:${String(value.getMinutes()).padStart(2, "0")}:00`;

    setProcessing(true);
    setError("");
    setPhase(
      createdBookingId ? "Reopening Tap checkout…" : "Creating your booking…",
    );
    let bookingId = createdBookingId;
    try {
      if (!bookingId) {
        const price = amount.toFixed(2);
        const booking = await helpyApi.createBooking({
          service_vendor_mapp_id: service.serviceVendorMapId,
          user_id: userId,
          provider_id: service.vendorId,
          booking_type: bookingType,
          booking_date_time: localDateTime(startDate),
          booking_end_datetime: localDateTime(endDate),
          total_price: price,
          payment_type: "online",
          discount_amount: "0.00",
          wallet_balance: Number(profile.wallet || 0).toFixed(2),
          wallet_amount: "0.00",
          payment_gateway_amount: price,
          final_price: price,
          location: selected.address,
          requirements: notes.trim(),
          booking_address: selected.address,
          booking_address_id: selected.id,
          payment_status: "1",
          services: [
            {
              user_id: userId,
              service_id: service.serviceId,
              provider_id: service.vendorId,
              service_type_id: bookingType,
              category_id: service.categoryId,
              service_vendor_mapp_id: service.serviceVendorMapId,
              category_name: service.category,
              name: String(
                serviceRecord.name_english ||
                  serviceRecord.name ||
                  service.name,
              ),
              user_name: profile.name,
              service_name: service.name,
              service_type_name: String(
                bookingTypeRecord.name_english ||
                  bookingTypeRecord.name ||
                  "On-Premise",
              ),
              provider_name: service.provider,
              total_price: price,
              discount_price: "0.00",
              final_price: price,
            },
          ],
        });
        bookingId = String(booking.booking_id || booking.id || "");
        if (!bookingId)
          throw new Error(
            "The booking was created without a booking reference.",
          );
        setCreatedBookingId(bookingId);
      }

      setPhase("Opening Tap secure checkout…");
      const nameParts = profile.name.trim().split(/\s+/);
      const tap = await helpyApi.createTapPayment({
        bookingId,
        firstName: nameParts[0] || "Helpy",
        lastName: nameParts.slice(1).join(" ") || "User",
        email: profile.email,
        phone: profile.phone,
      });
      const payUrl = tap.resultObj?.payUrl?.trim();
      if (
        tap.returnCode !== "200" ||
        tap.gateway.toLowerCase() !== "tap" ||
        !payUrl
      )
        throw new Error("Tap did not return a payment URL.");
      const paymentUrl = new URL(payUrl);
      if (paymentUrl.protocol !== "https:")
        throw new Error("Tap returned an invalid payment URL.");
      setTapUrl(paymentUrl.href);
      setPhase(
        "Complete the payment in the secure Tap window below. We’ll verify it here automatically.",
      );

      for (let attempt = 0; attempt < 120; attempt += 1) {
        await new Promise((resolve) => window.setTimeout(resolve, 1000));
        const rows = await helpyApi
          .getBookingDetails(bookingId)
          .catch(() => []);
        const row = rows[0] || {};
        const payment = objectValue(row.payment);
        const bookingStatus = Number(row.booking_status);
        const paymentStatus = String(
          row.payment_status || payment.payment_status || "",
        ).toLowerCase();
        if (
          [0, 1, 2].includes(bookingStatus) ||
          ["success", "paid", "captured"].includes(paymentStatus)
        ) {
          setTapUrl("");
          await data.refreshAccount();
          navigate("booking-success", {
            bookingId,
            service: service.name,
            provider: service.provider,
            amount,
            paymentMethod: "Tap",
            tapMode: tap.mode,
          });
          return;
        }
        if (
          [3, 4].includes(bookingStatus) ||
          ["failed", "declined", "cancelled", "canceled"].includes(
            paymentStatus,
          )
        ) {
          setTapUrl("");
          setCreatedBookingId(null);
          throw new Error(
            "Tap could not complete this payment. Please try again.",
          );
        }
      }
      setTapUrl("");
      setError(
        `Payment is still being confirmed. Your booking reference is ${bookingId}; check My bookings shortly.`,
      );
    } catch (cause) {
      setTapUrl("");
      setError(
        cause instanceof Error
          ? cause.message
          : "Unable to start Tap payment. Please try again.",
      );
    } finally {
      setProcessing(false);
      setPhase("");
    }
  };

  return (
    <div>
      <Heading
        eyebrow="BOOKING REVIEW"
        title="Review every detail"
        copy="Your booking is created only when you continue to Tap's secure checkout."
      />
      <div className="mt-8 grid gap-7 xl:grid-cols-[1fr_420px]">
        <section className="space-y-6">
          <div className="rounded-[26px] bg-white p-6 ring-1 ring-blue-100">
            <h2 className="text-lg font-black">Service and availability</h2>
            <div className="mt-5 grid gap-3 sm:grid-cols-3">
              <Review label="Service" value={draft.service.name} />
              <Review label="Date" value={readableDate(draft.date)} />
              <Review label="Time" value={draft.slot} />
            </div>
          </div>
          <div className="rounded-[26px] bg-white p-6 ring-1 ring-blue-100">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-black">Service address</h2>
              <button
                onClick={() => navigate("addresses")}
                className="text-sm font-black text-[#0967ff]"
              >
                Manage addresses
              </button>
            </div>
            {data.accountLoading ? (
              <p className="mt-4">Loading addresses…</p>
            ) : data.addresses.length ? (
              <div className="mt-4 grid gap-3">
                {data.addresses.map((address) => (
                  <button
                    key={address.id}
                    disabled={processing}
                    onClick={() => setSelected(address)}
                    className={`flex items-center gap-3 rounded-2xl border p-4 text-left disabled:opacity-60 ${selected?.id === address.id ? "border-[#0967ff] bg-blue-50" : "border-[#e4ebf5]"}`}
                  >
                    <MapPin className="text-[#0967ff]" />
                    <span className="flex-1">
                      <span className="block text-sm font-black">
                        {address.title}
                      </span>
                      <span className="mt-1 block text-xs font-semibold text-[#73819a]">
                        {address.address}
                      </span>
                    </span>
                    {selected?.id === address.id && (
                      <Check size={18} className="text-[#0967ff]" />
                    )}
                  </button>
                ))}
              </div>
            ) : (
              <div className="mt-4 rounded-xl bg-amber-50 p-4 text-sm font-bold text-amber-700">
                No saved address was returned by the backend. Add one in Saved
                locations before continuing.
              </div>
            )}
            <label className="mt-5 block text-sm font-black">
              Notes for the provider
              <textarea
                value={notes}
                disabled={processing}
                onChange={(event) => setNotes(event.target.value)}
                className="mt-2 h-24 w-full resize-none rounded-xl bg-[#f5f8fd] p-4 text-sm font-semibold outline-none disabled:opacity-60"
                placeholder="Optional access or arrival instructions"
              />
            </label>
          </div>
          <div className="flex items-center gap-3 rounded-[22px] border border-blue-100 bg-white p-5">
            <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-blue-50 text-[#0967ff]">
              <ShieldCheck size={23} />
            </span>
            <div>
              <h2 className="text-sm font-black">Secure payment by Tap</h2>
              <p className="mt-1 text-xs font-semibold leading-5 text-[#73819a]">
                Card details are entered on Tap’s hosted checkout and are never
                handled by Helpy.
              </p>
            </div>
          </div>
        </section>
        <aside className="h-fit rounded-[28px] bg-[#071b52] p-7 text-white">
          <p className="text-xs font-black uppercase tracking-[.15em] text-blue-200">
            Final summary
          </p>
          <h2 className="mt-3 text-2xl font-black">{draft.service.name}</h2>
          <p className="mt-1 text-sm font-bold text-blue-100">
            {draft.service.provider}
          </p>
          <div className="my-6 border-t border-white/15" />
          <div className="space-y-3 text-sm">
            <div className="flex justify-between">
              <span className="text-blue-100">Service price</span>
              <strong>{quoteLoading ? "Checking…" : money(amount)}</strong>
            </div>
            <div className="flex justify-between">
              <span className="text-blue-100">Date</span>
              <strong>{readableDate(draft.date)}</strong>
            </div>
            <div className="flex justify-between">
              <span className="text-blue-100">Time</span>
              <strong>{draft.slot}</strong>
            </div>
            <div className="flex justify-between">
              <span className="text-blue-100">Address</span>
              <strong className="max-w-[210px] text-right">
                {selected?.title || "Required"}
              </strong>
            </div>
          </div>
          {error && (
            <div
              role="alert"
              className="mt-6 rounded-2xl bg-red-400/15 p-4 text-sm font-bold leading-6 text-red-100"
            >
              {error}
            </div>
          )}
          {phase && (
            <div
              role="status"
              className="mt-6 rounded-2xl bg-white/10 p-4 text-sm font-bold leading-6 text-blue-100"
            >
              {phase}
            </div>
          )}
          <button
            onClick={startTapPayment}
            disabled={
              processing ||
              quoteLoading ||
              !selected ||
              !data.profile ||
              Boolean(error && quotedPrice === null)
            }
            className="mt-6 flex w-full items-center justify-center gap-2 rounded-xl bg-white py-4 text-sm font-black text-[#0967ff] transition hover:bg-blue-50 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {processing ? (
              <>
                <LoaderCircle size={17} className="animate-spin" /> Verifying
                payment…
              </>
            ) : (
              <>
                <CreditCard size={17} /> Pay {money(amount)} with Tap
              </>
            )}
          </button>
          <p className="mt-3 text-center text-[11px] font-bold text-blue-200">
            The booking is confirmed only after Tap verifies the charge.
          </p>
        </aside>
      </div>
      {tapUrl && (
        <div
          className="fixed inset-0 z-[100] grid place-items-center bg-slate-100/85 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-label="Tap secure payment"
        >
          <div className="flex h-[min(760px,calc(100dvh-32px))] w-full max-w-[560px] flex-col overflow-hidden rounded-[24px] border border-slate-200 bg-white text-[#102044] shadow-[0_24px_80px_rgba(15,35,70,.18)] [color-scheme:light]">
            <div className="flex items-center justify-between border-b border-slate-200 bg-white px-5 py-4">
              <div>
                <p className="text-sm font-black text-[#102044]">
                  Secure payment
                </p>
                <p className="mt-0.5 text-[11px] font-semibold text-slate-500">
                  Complete your payment with Tap
                </p>
              </div>
              <button
                type="button"
                onClick={() => setTapUrl("")}
                className="rounded-xl bg-slate-100 px-3 py-2 text-sm font-bold text-slate-600 transition hover:bg-slate-200"
              >
                Close
              </button>
            </div>
            <iframe
              title="TAP secure payment"
              src={tapUrl}
              className="min-h-0 flex-1 border-0 bg-white"
              allow="payment *"
            />
          </div>
        </div>
      )}
    </div>
  );
}

function Review({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl bg-[#f5f8fd] p-4">
      <p className="text-[10px] font-black uppercase tracking-wide text-[#8a97ab]">
        {label}
      </p>
      <p className="mt-2 text-sm font-black">{value}</p>
    </div>
  );
}
