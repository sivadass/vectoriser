import { useEffect, useState } from "react";
import { AppShell, Container, Drawer } from "cleanplate";
import { HeaderBar } from "./components/layout/HeaderBar";
import { FooterBar } from "./components/layout/FooterBar";
import { SidebarPanel } from "./components/layout/SidebarPanel";
import { PreviewPane } from "./components/preview/PreviewPane";
import { StatsBar } from "./components/stats/StatsBar";
import { ExportMenu } from "./components/export/ExportMenu";
import { DropZone } from "./components/input/DropZone";
import { ShortcutsModal } from "./components/dialogs/ShortcutsModal";
import { LicensesModal } from "./components/dialogs/LicensesModal";
import { ToastHost } from "./components/ui/ToastHost";
import { AppProvider } from "./components/AppContext";
import { useImageInput } from "./components/input/useImageInput";
import { useHistoryDeps } from "./components/history/UndoRedoButtons";
import { useHistoryShortcuts } from "./state/history";
import { useAppDispatch, useAppSelector } from "./state/hooks";
import { viewActions } from "./state/slices/viewSlice";
import { useMediaQuery } from "./utils/useMediaQuery";
import styles from "./components/layout/layout.module.css";

function Workspace() {
  const hasImage = useAppSelector((s) => s.image.imageId !== null);
  const dispatch = useAppDispatch();
  const sidebarOpen = useAppSelector((s) => s.view.sidebarOpen);
  const mobile = useMediaQuery("(max-width: 767px)");
  const [shortcuts, setShortcuts] = useState(false);
  const [licenses, setLicenses] = useState(false);
  const deps = useHistoryDeps();
  useHistoryShortcuts(deps);
  useImageInput();

  // "?" opens the shortcuts dialog (when not typing).
  useKey("?", () => setShortcuts(true));

  return (
    <AppShell
      header={<HeaderBar onShortcuts={() => setShortcuts(true)} showSidebarToggle={mobile} onToggleSidebar={() => dispatch(viewActions.sidebarOpenSet(true))} />}
      footer={<FooterBar onLicenses={() => setLicenses(true)} />}
    >
      <div className={styles.root}>
        {!mobile && <aside className={styles.sidebar} aria-label="Tracing settings"><SidebarPanel /></aside>}
        <main className={styles.content} id="main">
          {hasImage ? (
            <>
              <PreviewPane />
              <Container padding="0" display="flex" justify="space-between" align="center" gap="4">
                <StatsBar />
                <ExportMenu />
              </Container>
            </>
          ) : (
            <DropZone />
          )}
        </main>
      </div>
      {mobile && (
        <Drawer isOpen={sidebarOpen} onClose={() => dispatch(viewActions.sidebarOpenSet(false))} title="Settings" placement="left" size="large" dataTestId="settings-drawer">
          <SidebarPanel />
        </Drawer>
      )}
      <ShortcutsModal isOpen={shortcuts} onClose={() => setShortcuts(false)} />
      <LicensesModal isOpen={licenses} onClose={() => setLicenses(false)} />
      <ToastHost />
    </AppShell>
  );
}

function useKey(key: string, fn: () => void) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      if (t && (t.tagName === "INPUT" && (t as HTMLInputElement).type !== "range" && (t as HTMLInputElement).type !== "checkbox" || t.tagName === "TEXTAREA" || t.isContentEditable)) return;
      if (e.key === key) { e.preventDefault(); fn(); }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [key, fn]);
}

export default function App() {
  return (
    <AppProvider>
      <Workspace />
    </AppProvider>
  );
}
