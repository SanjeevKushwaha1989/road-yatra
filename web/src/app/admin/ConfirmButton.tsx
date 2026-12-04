"use client";

/** A form's submit button that asks first: for actions that cancel bookings or delete records. */
export default function ConfirmButton({ message, className, title, children }: { message: string; className: string; title?: string; children: React.ReactNode }) {
  return (
    <button className={className} title={title} onClick={(e) => !window.confirm(message) && e.preventDefault()}>
      {children}
    </button>
  );
}
