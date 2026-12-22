interface MestaSendIconProps {
  className?: string;
}

/**
 * MestaChat send mark: a forward arrow with the brand notch cut into its tail.
 * Inherits `currentColor` so it follows the button's foreground token in both themes.
 */
export function MestaSendIcon({ className }: MestaSendIconProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <path
        d="M3.4 11.2 19.1 4.1c.9-.4 1.8.5 1.4 1.4l-7.1 15.7c-.4.9-1.7.8-2-.2l-1.6-5.2a1 1 0 0 0-.7-.7l-5.2-1.6c-1-.3-1.1-1.6-.2-2Z"
        fill="currentColor"
      />
      <path
        d="M10.4 13.6 20.5 5.5"
        stroke="var(--primary-foreground)"
        strokeWidth="1.6"
        strokeLinecap="round"
        opacity="0.55"
      />
    </svg>
  );
}
