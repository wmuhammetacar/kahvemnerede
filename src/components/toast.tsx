"use client";

interface ToastProps {
  message: string;
  exiting?: boolean;
  onDismiss?: () => void;
}

export function Toast({ message, exiting, onDismiss }: ToastProps) {
  return (
    <div
      className="fixed bottom-6 left-1/2 z-50 pointer-events-auto"
      role="status"
      aria-live="polite"
    >
      <div
        className={`ritual-toast ${
          exiting ? "animate-toast-out" : "animate-toast-in"
        }`}
        onClick={onDismiss}
      >
        {message}
      </div>
    </div>
  );
}
