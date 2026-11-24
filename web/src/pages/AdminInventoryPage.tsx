import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState, type FormEvent } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import { useToast } from "../components/ToastProvider";
import { useUnsavedChanges } from "../components/UnsavedChangesGuard";
import { getRoomTypeInventory, setBlockedInventory } from "../lib/adminInventory";
import { ApiError } from "../lib/api";
import { getHotelDetails, getRoomType } from "../lib/hotels";
import type { BlockedInventoryInput, InventoryDay } from "../types/admin";
import styles from "./AdminInventoryPage.module.css";

function isoDate(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function addDays(value: string, amount: number): string {
  const date = new Date(`${value}T00:00:00`);
  date.setDate(date.getDate() + amount);
  return isoDate(date);
}

function validDate(value: string | null): value is string {
  return Boolean(value && /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(Date.parse(`${value}T00:00:00`)));
}

function displayDate(value: string): string {
  return new Intl.DateTimeFormat(undefined, { weekday: "short", month: "short", day: "numeric" }).format(new Date(`${value}T00:00:00`));
}

export function AdminInventoryPage() {
  const route = useParams();
  const hotelID = Number(route.hotelID);
  const roomTypeID = Number(route.roomTypeID);
  const validIDs = Number.isSafeInteger(hotelID) && hotelID > 0 && Number.isSafeInteger(roomTypeID) && roomTypeID > 0;
  const [params, setParams] = useSearchParams();
  const today = isoDate(new Date());
  const rawFrom = params.get("from");
  const rawTo = params.get("to");
  const viewFrom = validDate(rawFrom) ? rawFrom : today;
  const viewTo = validDate(rawTo) && rawTo > viewFrom ? rawTo : addDays(viewFrom, 14);
  const [filterFrom, setFilterFrom] = useState(viewFrom);
  const [filterTo, setFilterTo] = useState(viewTo);
  const [blockFrom, setBlockFrom] = useState(viewFrom);
  const [blockTo, setBlockTo] = useState(viewTo);
  const [roomsBlocked, setRoomsBlocked] = useState("0");
  const [reason, setReason] = useState("");
  const [blockBaseline, setBlockBaseline] = useState({ from: viewFrom, to: viewTo, rooms: "0", reason: "" });
  const [formError, setFormError] = useState<string | null>(null);
  const queryClient = useQueryClient();
  const { notify } = useToast();
  const unsavedChanges = useUnsavedChanges(
    blockFrom !== blockBaseline.from
      || blockTo !== blockBaseline.to
      || roomsBlocked !== blockBaseline.rooms
      || reason !== blockBaseline.reason,
  );
  const hotel = useQuery({ queryKey: ["hotel", hotelID], queryFn: () => getHotelDetails(hotelID), enabled: validIDs });
  const roomType = useQuery({ queryKey: ["room-type", roomTypeID], queryFn: () => getRoomType(roomTypeID), enabled: validIDs });
  const inventory = useQuery({ queryKey: ["admin", "room-types", roomTypeID, "inventory", viewFrom, viewTo], queryFn: () => getRoomTypeInventory(roomTypeID, viewFrom, viewTo), enabled: validIDs });
  const updateInventory = useMutation({
    mutationFn: (input: BlockedInventoryInput) => setBlockedInventory(roomTypeID, input),
    onSuccess: async () => {
      setFormError(null);
      await queryClient.invalidateQueries({ queryKey: ["admin", "room-types", roomTypeID, "inventory"] });
      setBlockBaseline({ from: blockFrom, to: blockTo, rooms: roomsBlocked, reason });
      notify({
        title: Number(roomsBlocked) === 0 ? "Inventory hold cleared" : "Inventory updated",
        message: `${blockFrom} to ${blockTo}`,
        tone: "success",
      });
    },
    onError: (cause) => setFormError(cause instanceof ApiError && cause.status === 409 ? "Those blocked rooms would exceed inventory after existing bookings. Reduce the blocked count or choose different dates." : cause instanceof ApiError ? cause.message : "We couldn't update blocked inventory."),
  });

  function applyRange(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!validDate(filterFrom) || !validDate(filterTo) || filterTo <= filterFrom) { setFormError("The end date must be after the start date."); return; }
    setFormError(null);
    setParams({ from: filterFrom, to: filterTo });
  }

  function submitBlocks(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setFormError(null);
    const count = Number(roomsBlocked);
    if (!validDate(blockFrom) || !validDate(blockTo) || blockTo <= blockFrom) { setFormError("The block end date must be after its start date."); return; }
    if (!Number.isSafeInteger(count) || count < 0) { setFormError("Blocked rooms must be a whole number of zero or more."); return; }
    if (count > 0 && !reason.trim()) { setFormError("A reason is required when blocking rooms."); return; }
    updateInventory.mutate({ date_from: blockFrom, date_to: blockTo, rooms_blocked: count, block_reason: count === 0 ? "" : reason.trim() });
  }

  function adjustDay(day: InventoryDay) {
    setBlockFrom(day.date); setBlockTo(addDays(day.date, 1)); setRoomsBlocked(String(day.rooms_blocked)); setReason(day.block_reason ?? ""); setFormError(null);
    setBlockBaseline({ from: day.date, to: addDays(day.date, 1), rooms: String(day.rooms_blocked), reason: day.block_reason ?? "" });
    document.getElementById("inventory-adjustment")?.scrollIntoView?.({ behavior: "smooth", block: "start" });
  }

  const invalidAssociation = roomType.data && roomType.data.hotel_id !== hotelID;
  if (!validIDs) return <main className={styles.state}><h1>Invalid inventory address.</h1><Link to="/admin/hotels">Return to hotels</Link></main>;
  if (hotel.isPending || roomType.isPending || inventory.isPending) return <main className={styles.state} role="status">Opening inventory calendar…</main>;
  if (hotel.isError || roomType.isError || inventory.isError || invalidAssociation) return <main className={styles.state}><h1>Inventory unavailable.</h1><Link to={`/admin/hotels/${hotelID}/room-types`}>Return to room types</Link></main>;

  const days = inventory.data.inventory;
  const lowestAvailable = days.length ? Math.min(...days.map((day) => day.rooms_available)) : roomType.data.total_rooms;
  const blockedDays = days.filter((day) => day.rooms_blocked > 0).length;
  return <main className={styles.page}>
    <Link className={styles.back} to={`/admin/hotels/${hotelID}/room-types`}>← {hotel.data.name} room types</Link>
    <header className={styles.heading}><div><p>{hotel.data.name} · Room type #{roomTypeID}</p><h1>{roomType.data.name} inventory.</h1><span>Bookings are read-only here. Block rooms for maintenance or operational holds.</span></div></header>
    <section className={styles.summary} aria-label="Inventory summary"><div><span>Days shown</span><strong>{days.length}</strong></div><div><span>Lowest availability</span><strong>{lowestAvailable}</strong></div><div><span>Days with blocks</span><strong>{blockedDays}</strong></div><div><span>Total rooms</span><strong>{roomType.data.total_rooms}</strong></div></section>
    <form className={styles.range} onSubmit={applyRange}><label><span>View from</span><input type="date" value={filterFrom} onChange={(event) => setFilterFrom(event.target.value)} /></label><label><span>View to <small>exclusive</small></span><input type="date" min={filterFrom ? addDays(filterFrom, 1) : undefined} value={filterTo} onChange={(event) => setFilterTo(event.target.value)} /></label><button type="submit">Update calendar</button></form>
    {formError && <div className={styles.error} role="alert">{formError}</div>}
    <div className={styles.tableWrap} role="region" aria-label="Room inventory calendar" tabIndex={0}><table><caption className={styles.tableCaption}>Daily room inventory for the selected date range</caption><thead><tr><th scope="col">Date</th><th scope="col">Booked</th><th scope="col">Blocked</th><th scope="col">Available</th><th scope="col">Reason</th><th scope="col">Action</th></tr></thead><tbody>{days.map((day) => {
      const usedPercent = day.total_rooms ? ((day.rooms_booked + day.rooms_blocked) / day.total_rooms) * 100 : 0;
      return <tr key={day.date}><td><strong>{displayDate(day.date)}</strong><span>{day.date}</span></td><td>{day.rooms_booked}</td><td>{day.rooms_blocked}</td><td><strong>{day.rooms_available}</strong><div className={styles.meter} aria-label={`${day.rooms_available} of ${day.total_rooms} rooms available`}><i style={{ width: `${Math.min(100, usedPercent)}%` }} /></div></td><td>{day.block_reason || "—"}</td><td><button type="button" onClick={() => adjustDay(day)}>Adjust</button></td></tr>;
    })}</tbody></table></div>
    {days.length === 0 && <section className={styles.empty}>No inventory dates in this range.</section>}
    <section className={styles.adjustment} id="inventory-adjustment"><div><p>Inventory adjustment</p><h2>Set blocked rooms.</h2><span>Use zero blocked rooms to clear an operational hold. The end date is not included.</span></div><form onSubmit={submitBlocks}><div className={styles.formGrid}><label><span>Start date</span><input type="date" min={today} value={blockFrom} onChange={(event) => setBlockFrom(event.target.value)} /></label><label><span>End date <small>exclusive</small></span><input type="date" min={blockFrom ? addDays(blockFrom, 1) : today} value={blockTo} onChange={(event) => setBlockTo(event.target.value)} /></label><label><span>Rooms blocked</span><input type="number" min="0" max={roomType.data.total_rooms} value={roomsBlocked} onChange={(event) => setRoomsBlocked(event.target.value)} /></label></div><label><span>Operational reason {Number(roomsBlocked) === 0 && <small>not needed when clearing</small>}</span><textarea rows={3} maxLength={500} value={reason} onChange={(event) => setReason(event.target.value)} placeholder="Maintenance, private event, renovation…" /></label><button type="submit" disabled={updateInventory.isPending}>{updateInventory.isPending ? "Updating…" : Number(roomsBlocked) === 0 ? "Clear blocked rooms" : "Set blocked rooms"}</button></form></section>
    {unsavedChanges.guard}
  </main>;
}
