"use client";

import {
  addMonths,
  eachDayOfInterval,
  endOfMonth,
  format,
  isBefore,
  startOfDay,
  startOfMonth,
} from "date-fns";
import type { Availability } from "@/types";

type Props = {
  month: Date;
  ranges: Availability["booked_ranges"];
  start: string;
  end: string;
  loading: boolean;
  error: string;
  selecting: boolean;
  onMonthChange: (month: Date) => void;
  onSelectDate: (date: string) => void;
};

export default function AvailabilityCalendar({
  month,
  ranges,
  start,
  end,
  loading,
  error,
  selecting,
  onMonthChange,
  onSelectDate,
}: Props) {
  const firstDay = startOfMonth(month);
  const days = eachDayOfInterval({ start: firstDay, end: endOfMonth(month) });
  const booked = (date: Date) => {
    const value = format(date, "yyyy-MM-dd");
    return ranges.some(
      (range) => value >= range.start_date && value <= range.end_date,
    );
  };
  const unknown = loading || Boolean(error);

  return (
    <section className="panel" aria-labelledby="availability-heading">
      <div className="section-heading">
        <div>
          <p className="eyebrow">Plan your rental</p>
          <h2 id="availability-heading">Availability</h2>
        </div>
        <div className="calendar-nav">
          <button
            type="button"
            className="icon-button"
            onClick={() => onMonthChange(addMonths(month, -1))}
            aria-label="Previous month"
          >
            ←
          </button>
          <strong aria-live="polite">{format(month, "MMMM yyyy")}</strong>
          <button
            type="button"
            className="icon-button"
            onClick={() => onMonthChange(addMonths(month, 1))}
            aria-label="Next month"
          >
            →
          </button>
        </div>
      </div>

      {loading && (
        <p className="notice notice--info" role="status">
          Loading availability…
        </p>
      )}
      {error && (
        <p className="notice notice--error" role="alert">
          Availability could not be loaded: {error}
        </p>
      )}

      <div className="calendar-grid" role="grid" aria-label="Equipment availability">
        {["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"].map((weekday) => (
          <span className="calendar-weekday" role="columnheader" key={weekday}>
            {weekday}
          </span>
        ))}
        {Array.from({ length: firstDay.getDay() }, (_, index) => (
          <span className="calendar-blank" aria-hidden="true" key={`blank-${index}`} />
        ))}
        {days.map((day) => {
          const value = format(day, "yyyy-MM-dd");
          const isBooked = booked(day);
          const isPast = isBefore(day, startOfDay(new Date()));
          const selected = value === start || value === end;
          const unavailable = unknown || isBooked || isPast;
          return (
            <button
              type="button"
              role="gridcell"
              key={value}
              className={[
                "calendar-day",
                unknown
                  ? "calendar-day--unknown"
                  : isBooked || isPast
                    ? "calendar-day--unavailable"
                    : "calendar-day--available",
                selected ? "calendar-day--selected" : "",
              ].join(" ")}
              title={
                unknown
                  ? "Availability unknown"
                  : isBooked
                    ? "Booked"
                    : isPast
                      ? "Past date"
                      : "Available"
              }
              aria-label={`${format(day, "MMMM d, yyyy")}: ${
                unknown
                  ? "availability unknown"
                  : isBooked
                    ? "booked"
                    : isPast
                      ? "past"
                      : "available"
              }`}
              aria-pressed={selected}
              disabled={unavailable || selecting}
              onClick={() => onSelectDate(value)}
            >
              {format(day, "d")}
            </button>
          );
        })}
      </div>
      {!loading && !error && ranges.length === 0 && (
        <p className="muted mt-3">No bookings this month. Select an available date.</p>
      )}
      <div className="calendar-legend" aria-label="Calendar legend">
        <span><i className="legend-dot legend-dot--available" /> Available</span>
        <span><i className="legend-dot legend-dot--unavailable" /> Booked</span>
      </div>
      {selecting && (
        <p className="notice notice--info mt-3" role="status">
          Checking the selected date range…
        </p>
      )}
    </section>
  );
}
