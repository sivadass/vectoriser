import { Container, Modal, Typography } from "cleanplate";

const ROWS: [string, string][] = [
  ["Ctrl/Cmd + Z", "Undo"],
  ["Ctrl/Cmd + Shift + Z, Ctrl + Y", "Redo"],
  ["Ctrl/Cmd + V", "Paste an image from the clipboard"],
  ["?", "Show this list"],
  ["+ / − / 0", "Zoom in / out / fit (preview focused)"],
  ["Space + drag", "Pan the preview"],
  ["← / →", "Move the comparison divider (when focused)"],
];

export function ShortcutsModal({ isOpen, onClose }: { isOpen: boolean; onClose: () => void }) {
  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Keyboard shortcuts" size="medium" dataTestId="shortcuts-modal">
      <Container padding="0" gap="2">
        {ROWS.map(([keys, what]) => (
          <Container key={keys} display="flex" justify="space-between" gap="4" padding={["1", "y-1"]}>
            <Typography variant="span" isBold margin="0">{keys}</Typography>
            <Typography variant="span" margin="0">{what}</Typography>
          </Container>
        ))}
      </Container>
    </Modal>
  );
}
