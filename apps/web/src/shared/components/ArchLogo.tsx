/** The gold arch + green "M" mark (placeholder until the Owner approves the final logo). */
export function ArchLogo({ size = 32, className = '' }: { size?: number; className?: string }) {
  return (
    <svg aria-hidden="true" width={size} height={size * 1.1} viewBox="0 0 120 132" fill="none" className={className}>
      <path d="M14 128V60a46 46 0 0 1 92 0v68" stroke="#c9a961" strokeWidth="6" />
      <path d="M28 128V64a32 32 0 0 1 64 0v64" stroke="#e8d6a8" strokeWidth="3" />
      <path d="M42 128V82l18 22 18-22v46" stroke="#0f5a43" strokeWidth="9" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}
