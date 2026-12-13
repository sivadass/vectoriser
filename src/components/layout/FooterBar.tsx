import { Button, Container, Footer, Typography } from "cleanplate";

export function FooterBar({ onLicenses }: { onLicenses: () => void }) {
  return (
    <Footer brandName="Browser Image Tracer">
      <Container display="flex" align="center" justify="center" gap="4" padding="0">
        <Button variant="ghost" size="small" onClick={onLicenses} data-testid="licenses-link">Open source licenses</Button>
        <Typography variant="small" margin="0">Version {__APP_VERSION__}</Typography>
      </Container>
    </Footer>
  );
}
