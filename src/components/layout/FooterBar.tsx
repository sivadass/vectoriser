import styles from "./layout.module.css";

export function FooterBar({ onLicenses }: { onLicenses: () => void }) {
  return (
    <footer className={styles.footer}>
      <span>Browser Image Tracer · Version {__APP_VERSION__}</span>
      <button type="button" onClick={onLicenses} data-testid="licenses-link">Open source licenses</button>
    </footer>
  );
}
