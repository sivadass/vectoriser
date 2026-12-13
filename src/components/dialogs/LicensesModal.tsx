import { Alert, Container, Modal, Typography } from "cleanplate";
import licenses from "../../generated/licenses.json";

type Entry = { name: string; version: string; license: string; homepage?: string };

export function LicensesModal({ isOpen, onClose }: { isOpen: boolean; onClose: () => void }) {
  const list = licenses as Entry[];
  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Open source licenses" size="large" dataTestId="licenses-modal">
      <Container padding="0" gap="3">
        <Alert variant="warning" message="Tracing uses Potrace (GPL-2.0). Distributing this app's client bundle may carry GPL obligations." />
        {list.map((l) => (
          <Container key={l.name} display="flex" justify="space-between" gap="4" padding={["1", "y-1"]}>
            <Typography variant="span" isBold margin="0">{l.name} {l.version}</Typography>
            <Typography variant="span" margin="0">{l.license}</Typography>
          </Container>
        ))}
      </Container>
    </Modal>
  );
}
