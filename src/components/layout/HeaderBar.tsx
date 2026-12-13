import { Badge, Button, Container, Header, Icon, Typography } from "cleanplate";
import { UndoRedoButtons } from "../history/UndoRedoButtons";
import { HistoryMenu } from "../history/HistoryMenu";

type Props = { onShortcuts: () => void; onToggleSidebar: () => void; showSidebarToggle: boolean };

export function HeaderBar({ onShortcuts, onToggleSidebar, showSidebarToggle }: Props) {
  return (
    <Header
      menuItems={[]}
      showCenterMenu={false}
      headerLeft={
        <Container display="flex" align="center" gap="2" padding="0">
          {showSidebarToggle ? (
            <Button variant="ghost" size="small" prefixIcon="tune" onClick={onToggleSidebar} aria-label="Open settings" data-testid="open-settings">
              Settings
            </Button>
          ) : null}
          <Icon name="draw" />
          <Typography variant="h5" margin="0">Browser Image Tracer</Typography>
        </Container>
      }
      headerRight={
        <Container display="flex" align="center" gap="2" padding="0">
          <UndoRedoButtons />
          <HistoryMenu />
          <Badge label="Your image never leaves your device" variant="success" prefixIcon="lock" appearance="outline" />
          <Button variant="ghost" size="small" prefixIcon="keyboard" onClick={onShortcuts} aria-label="Keyboard shortcuts (?)" title="Keyboard shortcuts (?)" data-testid="shortcuts-button" />
        </Container>
      }
    />
  );
}
