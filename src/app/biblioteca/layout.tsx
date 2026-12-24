import { ScreenTransition } from "@/components/layout/ScreenTransition";
import { SectionTabs } from "@/components/layout/SectionTabs";
import { LIBRARY_TABS } from "@/lib/navigation";

// Carries the transition itself, for the same reason as the Fitness layout.
export default function BibliotecaLayout({ children }: LayoutProps<"/biblioteca">) {
  return (
    <ScreenTransition>
      <div className="flex flex-1 flex-col">
        <SectionTabs label="Biblioteca" tabs={LIBRARY_TABS} />
        {children}
      </div>
    </ScreenTransition>
  );
}
