import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState, type FormEvent } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { useToast } from "../components/ToastProvider";
import { deactivateHotel, listAdminHotels } from "../lib/adminHotels";
import { ApiError } from "../lib/api";
import styles from "./AdminHotelsPage.module.css";

function positive(value: string | null): number | undefined {
  const parsed = Number(value);
  return Number.isSafeInteger(parsed) && parsed > 0 ? parsed : undefined;
}

function createdDate(value: string): string {
  return new Intl.DateTimeFormat(undefined, { dateStyle: "medium" }).format(new Date(value));
}

export function AdminHotelsPage() {
  const [params, setParams] = useSearchParams();
  const page = positive(params.get("page")) ?? 1;
  const search = params.get("q") ?? "";
  const [draftSearch, setDraftSearch] = useState(search);
  const [confirmID, setConfirmID] = useState<number | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const queryClient = useQueryClient();
  const { notify } = useToast();
  const hotels = useQuery({
    queryKey: ["admin", "hotels", { search, page }],
    queryFn: () => listAdminHotels({ search, page }),
  });
  const deactivation = useMutation({
    mutationFn: deactivateHotel,
    onSuccess: async () => {
      setConfirmID(null);
      setActionError(null);
      await queryClient.invalidateQueries({ queryKey: ["admin", "hotels"] });
      notify({ title: "Hotel deactivated", message: "It will no longer appear in public search.", tone: "success" });
    },
    onError: (cause) => setActionError(
      cause instanceof ApiError ? cause.message : "We couldn't deactivate this hotel.",
    ),
  });

  function applySearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const next = new URLSearchParams();
    if (draftSearch.trim()) next.set("q", draftSearch.trim());
    setParams(next);
  }

  function clearSearch() {
    setDraftSearch("");
    setParams({});
  }

  function changePage(nextPage: number) {
    const next = new URLSearchParams(params);
    if (nextPage === 1) next.delete("page"); else next.set("page", String(nextPage));
    setParams(next);
  }

  return <main className={styles.page}>
    <header className={styles.heading}>
      <div><p>Property catalog</p><h1>Hotels, thoughtfully managed.</h1></div>
      <Link className={styles.create} to="/admin/hotels/new">Add hotel</Link>
    </header>

    <form className={styles.search} onSubmit={applySearch}>
      <label><span>Search properties</span><input value={draftSearch} onChange={(event) => setDraftSearch(event.target.value)} placeholder="Name, city, or address" /></label>
      <button type="submit">Search</button>
      {search && <button type="button" onClick={clearSearch}>Clear</button>}
    </form>

    {actionError && <div className={styles.error} role="alert">{actionError}</div>}
    {hotels.isPending ? <section className={styles.state} role="status">Loading hotel catalog…</section> : hotels.isError ? (
      <section className={styles.state} role="alert"><strong>Hotels unavailable.</strong><span>{hotels.error instanceof ApiError ? hotels.error.message : "Try again shortly."}</span><button type="button" onClick={() => void hotels.refetch()}>Retry</button></section>
    ) : hotels.data.hotels.length === 0 ? (
      <section className={styles.state}><strong>No hotels found.</strong><span>{search ? "Try a broader search." : "Create the first property in your catalog."}</span></section>
    ) : <div className={styles.tableWrap} role="region" aria-label="Hotel catalog" tabIndex={0}><table><caption className={styles.tableCaption}>Hotels matching the current search</caption><thead><tr><th scope="col">Hotel</th><th scope="col">Location</th><th scope="col">Created</th><th scope="col">Actions</th></tr></thead><tbody>
      {hotels.data.hotels.map((hotel) => <tr key={hotel.id}>
        <td><strong>{hotel.name}</strong><span>Property #{hotel.id}</span></td>
        <td><strong>{hotel.city}</strong><span>{hotel.address}</span></td>
        <td>{createdDate(hotel.created_at)}</td>
        <td>{confirmID === hotel.id ? <div className={styles.confirm}><span>Deactivate this hotel?</span><button type="button" disabled={deactivation.isPending} onClick={() => deactivation.mutate(hotel.id)}>{deactivation.isPending ? "Deactivating…" : "Confirm"}</button><button type="button" disabled={deactivation.isPending} onClick={() => setConfirmID(null)}>Keep</button></div> : <div className={styles.actions}><Link to={`/admin/hotels/${hotel.id}/content`}>Content</Link><Link to={`/admin/hotels/${hotel.id}/room-types`}>Rooms</Link><Link to={`/admin/hotels/${hotel.id}/edit`}>Edit</Link><button type="button" onClick={() => { setConfirmID(hotel.id); setActionError(null); }}>Deactivate</button></div>}</td>
      </tr>)}
    </tbody></table></div>}

    {hotels.data && hotels.data.hotels.length > 0 && <nav className={styles.pagination} aria-label="Admin hotel pages"><button type="button" disabled={page === 1} onClick={() => changePage(page - 1)}>← Previous</button><span>Page {page}</span><button type="button" disabled={!hotels.data.pagination.has_more} onClick={() => changePage(page + 1)}>Next →</button></nav>}
  </main>;
}
