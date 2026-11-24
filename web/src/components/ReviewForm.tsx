import { useState, type FormEvent } from "react";
import type { ReviewInput } from "../types/review";
import styles from "./ReviewForm.module.css";

interface ReviewFormProps {
  initialRating?: number;
  initialComment?: string | null;
  submitLabel: string;
  pending: boolean;
  onSubmit: (input: ReviewInput) => void;
  onCancel?: () => void;
}

export function ReviewForm({ initialRating = 5, initialComment = "", submitLabel, pending, onSubmit, onCancel }: ReviewFormProps) {
  const [rating, setRating] = useState(initialRating);
  const [comment, setComment] = useState(initialComment ?? "");

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmed = comment.trim();
    onSubmit({ rating, comment: trimmed || null });
  }

  return (
    <form className={styles.form} onSubmit={submit}>
      <fieldset disabled={pending}>
        <legend>Your rating</legend>
        <div className={styles.stars}>
          {[1, 2, 3, 4, 5].map((value) => (
            <label key={value}>
              <input type="radio" name="rating" value={value} checked={rating === value} onChange={() => setRating(value)} />
              <span aria-hidden="true">★</span><span className={styles.srOnly}>{value} star{value === 1 ? "" : "s"}</span>
            </label>
          ))}
        </div>
      </fieldset>
      <label className={styles.comment}>
        <span>Share a few details <small>(optional)</small></span>
        <textarea value={comment} maxLength={2000} rows={4} onChange={(event) => setComment(event.target.value)} placeholder="What made this stay memorable?" />
      </label>
      <div className={styles.actions}>
        <button type="submit" disabled={pending}>{pending ? "Saving…" : submitLabel}</button>
        {onCancel && <button className={styles.secondary} type="button" disabled={pending} onClick={onCancel}>Cancel</button>}
      </div>
    </form>
  );
}
