"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { differenceInCalendarDays, format, parseISO, startOfMonth, endOfMonth } from "date-fns";
import { useCallback, useEffect, useMemo, useState } from "react";
import AvailabilityCalendar from "@/components/AvailabilityCalendar";
import { useAuth } from "@/components/AuthProvider";
import { api, ApiError } from "@/lib/api";
import type { Availability, Equipment, Rental } from "@/types";

export default function EquipmentDetail() {
  const params = useParams<{ id: string }>();
  const equipmentId = params.id;
  const validId = /^\d+$/.test(equipmentId);
  const { profile } = useAuth();
  const [item, setItem] = useState<Equipment | null>(null);
  const [detailLoading, setDetailLoading] = useState(true);
  const [detailError, setDetailError] = useState("");
  const [month, setMonth] = useState(startOfMonth(new Date()));
  const [ranges, setRanges] = useState<Availability["booked_ranges"]>([]);
  const [availabilityLoading, setAvailabilityLoading] = useState(true);
  const [availabilityError, setAvailabilityError] = useState("");
  const [availabilityAttempt, setAvailabilityAttempt] = useState(0);
  const [start, setStart] = useState("");
  const [end, setEnd] = useState("");
  const [selectionBusy, setSelectionBusy] = useState(false);
  const [bookingBusy, setBookingBusy] = useState(false);
  const [bookingError, setBookingError] = useState("");
  const [bookingSuccess, setBookingSuccess] = useState("");

  useEffect(() => {
    if (!validId) {
      setDetailError("Invalid equipment ID.");
      setDetailLoading(false);
      return;
    }
    let active = true;
    api<Equipment>(`/equipment/${equipmentId}/`)
      .then((equipment) => {
        if (active) setItem(equipment);
      })
      .catch((cause: unknown) => {
        if (active) setDetailError(cause instanceof Error ? cause.message : "Could not load equipment.");
      })
      .finally(() => {
        if (active) setDetailLoading(false);
      });
    return () => {
      active = false;
    };
  }, [equipmentId, validId]);

  useEffect(() => {
    if (!validId) return;
    let active = true;
    const from = format(startOfMonth(month), "yyyy-MM-dd");
    const to = format(endOfMonth(month), "yyyy-MM-dd");
    setAvailabilityLoading(true);
    setAvailabilityError("");
    setRanges([]);
    api<Availability>(
      `/equipment/${equipmentId}/availability/?start=${from}&end=${to}`,
    )
      .then((response) => {
        if (active) setRanges(response.booked_ranges);
      })
      .catch((cause: unknown) => {
        if (active) setAvailabilityError(cause instanceof Error ? cause.message : "Could not load availability.");
      })
      .finally(() => {
        if (active) setAvailabilityLoading(false);
      });
    return () => {
      active = false;
    };
  }, [equipmentId, month, validId, availabilityAttempt]);

  const isBooked = useCallback((value: string) => {
    return ranges.some(
      (range) => value >= range.start_date && value <= range.end_date,
    );
  }, [ranges]);

  async function selectDate(value: string) {
    if (availabilityLoading || availabilityError || selectionBusy || isBooked(value)) return;
    setBookingError("");
    setBookingSuccess("");

    if (!start || end) {
      setStart(value);
      setEnd("");
      return;
    }
    if (value <= start) {
      setStart(value);
      setEnd("");
      return;
    }

    setSelectionBusy(true);
    try {
      const response = await api<Availability>(
        `/equipment/${equipmentId}/availability/?start=${start}&end=${value}`,
      );
      if (response.booked_ranges.length > 0) {
        setBookingError("That date range includes booked days. Choose another end date.");
      } else {
        setEnd(value);
      }
    } catch (cause) {
      setBookingError(
        `Could not verify the selected dates: ${
          cause instanceof Error ? cause.message : "availability check failed"
        }`,
      );
    } finally {
      setSelectionBusy(false);
    }
  }

  const rentalDays = useMemo(() => {
    if (!start || !end) return 0;
    return differenceInCalendarDays(parseISO(end), parseISO(start)) + 1;
  }, [start, end]);
  const estimatedTotal = item && rentalDays > 0
    ? Number(item.daily_rate) * rentalDays
    : 0;
  const canEdit = Boolean(
    item &&
    profile &&
    (profile.role === "admin" ||
      (profile.role === "owner" && profile.id === item.owner)),
  );

  async function book() {
    setBookingError("");
    setBookingSuccess("");
    if (!start || !end || end <= start) {
      setBookingError("Choose an end date after the start date.");
      return;
    }
    if (profile?.role !== "renter") {
      setBookingError("Sign in with a renter account to book equipment.");
      return;
    }

    setBookingBusy(true);
    try {
      const check = await api<Availability>(
        `/equipment/${equipmentId}/availability/?start=${start}&end=${end}`,
      );
      if (check.booked_ranges.length > 0) {
        setBookingError("Those dates were just booked. Select another date range.");
        setAvailabilityAttempt((attempt) => attempt + 1);
        return;
      }
      const rental = await api<Rental>("/rentals/", {
        method: "POST",
        body: JSON.stringify({
          equipment: Number(equipmentId),
          start_date: start,
          end_date: end,
        }),
      });
      setBookingSuccess(
        `Booking created with status: ${rental.status}. Estimated total: $${estimatedTotal.toFixed(2)}.`,
      );
      setAvailabilityAttempt((attempt) => attempt + 1);
    } catch (cause) {
      setBookingError(
        cause instanceof ApiError && cause.status === 400
          ? cause.message
          : cause instanceof Error
            ? cause.message
            : "Booking failed. Please try again.",
      );
    } finally {
      setBookingBusy(false);
    }
  }

  if (detailLoading) {
    return <main className="page-main"><p className="notice notice--info" role="status">Loading equipment…</p></main>;
  }
  if (detailError || !item) {
    return <main className="page-main"><p className="notice notice--error" role="alert">{detailError || "Equipment not found."}</p></main>;
  }

  return (
    <main className="page-main">
      <div className="mb-6">
        <Link href="/equipment" className="text-link">← Browse equipment</Link>
        {canEdit && (
          <Link href={`/equipment/${item.id}/edit`} className="button button--outline ml-4">
            Manage listing
          </Link>
        )}
      </div>
      <div className="grid gap-6 lg:grid-cols-[1.05fr_.95fr]">
        <section className="panel">
          <div className="flex min-h-64 items-center justify-center overflow-hidden rounded-2xl bg-green-50">
            {item.image_url ? (
              <img src={item.image_url} alt={item.name} className="max-h-[28rem] w-full object-cover" />
            ) : (
              <span className="text-8xl" aria-hidden="true">🚜</span>
            )}
          </div>
          <p className="eyebrow mt-6">{item.category || "Farm equipment"}</p>
          <h1 className="mt-2 text-3xl font-bold sm:text-4xl">{item.name}</h1>
          <p className="muted mt-3">{item.location || "Location not provided"}</p>
          <p className="mt-5 whitespace-pre-line leading-7">
            {item.description || "Reliable agricultural equipment available for rental."}
          </p>
          <div className="mt-6 border-t pt-5">
            <p className="text-2xl font-bold">${item.daily_rate}<span className="muted text-base font-normal"> / day</span></p>
            <p className="muted mt-3 text-sm">
              Listed by <strong className="text-slate-800">{item.owner_email || "FarmRent owner"}</strong>
            </p>
          </div>
        </section>

        <div className="space-y-6">
          <AvailabilityCalendar
            month={month}
            ranges={ranges}
            start={start}
            end={end}
            loading={availabilityLoading}
            error={availabilityError}
            selecting={selectionBusy}
            onMonthChange={setMonth}
            onSelectDate={selectDate}
          />
          {availabilityError && (
            <button
              type="button"
              className="button button--outline"
              onClick={() => setAvailabilityAttempt((attempt) => attempt + 1)}
            >
              Retry availability
            </button>
          )}

          <section className="panel" aria-labelledby="booking-heading">
            <p className="eyebrow">Reserve this equipment</p>
            <h2 id="booking-heading" className="mt-1 text-xl font-bold">Choose your dates</h2>
            <p className="muted mt-2 text-sm">Select a start date and then an end date from the calendar.</p>
            <div className="mt-4 grid grid-cols-2 gap-3">
              <div className="rounded-xl bg-slate-50 p-3">
                <p className="muted text-xs">Start date</p>
                <p className="mt-1 font-semibold">{start || "Not selected"}</p>
              </div>
              <div className="rounded-xl bg-slate-50 p-3">
                <p className="muted text-xs">End date (inclusive)</p>
                <p className="mt-1 font-semibold">{end || "Not selected"}</p>
              </div>
            </div>
            {rentalDays > 0 && (
              <div className="mt-4 flex justify-between border-t pt-4">
                <span>{rentalDays} day{rentalDays === 1 ? "" : "s"} × ${item.daily_rate}</span>
                <strong>Estimated ${estimatedTotal.toFixed(2)}</strong>
              </div>
            )}
            {profile?.role !== "renter" && (
              <p className="notice notice--info mt-4">
                {profile
                  ? "Only renter accounts can create bookings."
                  : <>Sign in as a renter to book. <Link className="text-link" href="/login">Sign in</Link></>}
              </p>
            )}
            {bookingError && <p className="notice notice--error mt-4" role="alert">{bookingError}</p>}
            {bookingSuccess && <p className="notice notice--success mt-4" role="status">{bookingSuccess}</p>}
            <button
              type="button"
              className="button mt-5 w-full"
              disabled={
                bookingBusy ||
                selectionBusy ||
                availabilityLoading ||
                Boolean(availabilityError) ||
                profile?.role !== "renter" ||
                !start ||
                !end ||
                end <= start
              }
              onClick={book}
            >
              {bookingBusy ? "Checking and booking…" : "Request booking"}
            </button>
            <p className="muted mt-3 text-xs">
              This estimate is not a payment quote. The server verifies availability when you book.
            </p>
          </section>
        </div>
      </div>
    </main>
  );
}
