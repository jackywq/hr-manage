export default function BrandMark({ className }: { className?: string }) {
  return (
    <span className={className} aria-hidden="true">
      <svg viewBox="0 0 48 48" role="presentation">
        <rect width="48" height="48" rx="14" fill="#F5EFE2" />
        <path d="M24 36V20" stroke="#1F5C47" strokeWidth="3" strokeLinecap="round" />
        <path d="M24 25C24 17 18 12.5 10 12.5C10 20 15.5 25 24 25Z" fill="#1F5C47" />
        <path d="M24 21.5C24 14 30 9.5 38 9.5C38 16.5 32.5 21.5 24 21.5Z" fill="#E0784B" />
        <path d="M24 35C18 35 13 32 11 27" stroke="#E0784B" strokeWidth="2.4" strokeLinecap="round" fill="none" />
      </svg>
    </span>
  );
}
