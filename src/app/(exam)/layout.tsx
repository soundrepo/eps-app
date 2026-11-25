/**
 * Focused layout for a running exam: no app navigation, like the real UBT tablet screen.
 * The root layout still provides the theme, fonts and language.
 */
export default function ExamLayout({ children }: { children: React.ReactNode }) {
  return <div className="min-h-dvh bg-canvas">{children}</div>;
}
