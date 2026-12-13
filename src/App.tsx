import { useEffect, useState } from "react";
import { Drawer } from "cleanplate";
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
    <div className={styles.shell}>
      <HeaderBar onShortcuts={() => setShortcuts(true)} showSidebarToggle={mobile} onToggleSidebar={() => dispatch(viewActions.sidebarOpenSet(true))} />
      <div className={styles.body}>
        {!mobile && <aside className={styles.sidebar} aria-label="Tracing settings"><SidebarPanel /></aside>}
        <main className={styles.content} id="main">
          {hasImage ? (
            <>
              <PreviewPane />
              <div className={styles.actionBar}>
                <StatsBar />
                <ExportMenu />
              </div>
            </>
          ) : (
            <DropZone />
          )}
        </main>
      </div>
      <FooterBar onLicenses={() => setLicenses(true)} />
      {mobile && (
        <Drawer isOpen={sidebarOpen} onClose={() => dispatch(viewActions.sidebarOpenSet(false))} title="Settings" placement="left" size="large" dataTestId="settings-drawer">
          <SidebarPanel />
        </Drawer>
      )}
      <ShortcutsModal isOpen={shortcuts} onClose={() => setShortcuts(false)} />
      <LicensesModal isOpen={licenses} onClose={() => setLicenses(false)} />
      <ToastHost />
    </div>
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
