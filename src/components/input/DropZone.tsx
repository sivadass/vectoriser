import { useRef, useState } from "react";
import { Alert, Container, FeedbackState, Typography } from "cleanplate";
import { useApp } from "../AppContext";
import { SampleImages } from "./SampleImages";
import styles from "../preview/preview.module.css";

/** Empty state that doubles as the drop zone; the whole area is also a button that opens the file picker (NFR-21). */
export function DropZone() {
  const { requestOpen, inputError, dismissError } = useApp();
  const input = useRef<HTMLInputElement>(null);
  const [over, setOver] = useState(false);
  return (
    <Container padding="0" gap="4" data-testid="drop-zone">
      {inputError ? <Alert variant="error" message={inputError} canDismiss onDismiss={dismissError} margin="b-3" /> : null}
      <div
        className={`${styles.drop} ${over ? styles.dropActive : ""}`}
        onDragEnter={() => setOver(true)}
        onDragLeave={() => setOver(false)}
        onDrop={() => setOver(false)}
      >
        <button type="button" className={styles.dropButton} onClick={() => input.current?.click()} aria-label="Open an image" data-testid="drop-button">
          <FeedbackState
            variant="empty"
            icon="upload_file"
            title="Drop an image here, or click to open"
            description="PNG, JPEG, WebP, GIF or BMP up to 25 MB. You can also paste from the clipboard. Your image never leaves your device."
          />
        </button>
        <input
          ref={input}
          className={styles.hiddenInput}
          type="file"
          accept="image/png,image/jpeg,image/webp,image/gif,image/bmp,.svg"
          data-testid="file-input"
          tabIndex={-1}
          aria-hidden="true"
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) requestOpen(f);
            e.target.value = "";
          }}
        />
        <Typography variant="small" margin={["4", "b-2"]}>No image handy? Try a sample:</Typography>
        <Container display="flex" justify="center" padding="0"><SampleImages /></Container>
      </div>
    </Container>
  );
}
