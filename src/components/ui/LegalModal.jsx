import { Button, Modal } from '@heroui/react';
import { FileText, ShieldCheck } from 'lucide-react';
import { LEGAL_DOCUMENTS } from '../../constants/legalContent';

/**
 * Pop-up ringkas untuk menampilkan Syarat & Ketentuan Layanan atau Kebijakan Privasi.
 */
export default function LegalModal({ docType, onClose, onAgree }) {
  const doc = docType ? LEGAL_DOCUMENTS[docType] : null;
  const Icon = docType === 'privacy' ? ShieldCheck : FileText;
  const hasAgreeAction = typeof onAgree === 'function';

  return (
    <Modal.Backdrop
      isOpen={Boolean(doc)}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <Modal.Container scroll="inside">
        <Modal.Dialog className="sm:max-w-lg">
          <Modal.CloseTrigger />

          <Modal.Header>
            <Modal.Icon className="bg-info-soft text-accent">
              <Icon size={20} />
            </Modal.Icon>
            <div className="space-y-1">
              <Modal.Heading>{doc?.title}</Modal.Heading>
              <p className="text-xs text-muted">{doc?.subtitle}</p>
            </div>
          </Modal.Header>

          <Modal.Body>
            <ol className="space-y-3 text-sm leading-relaxed text-foreground">
              {doc?.items.map((item, index) => (
                <li key={item} className="flex items-start gap-2.5">
                  <span className="mt-0.5 inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-surface-secondary text-xs font-semibold text-foreground">
                    {index + 1}
                  </span>
                  <span>{item}</span>
                </li>
              ))}
            </ol>
          </Modal.Body>

          <Modal.Footer>
            {hasAgreeAction ? (
              <div className="flex w-full gap-2.5">
                <Button
                  variant="secondary"
                  className="flex-1 rounded-xl font-medium"
                  slot="close"
                >
                  Batal
                </Button>
                <Button
                  variant="primary"
                  className="flex-1 rounded-xl font-semibold"
                  onPress={() => {
                    onAgree();
                    onClose();
                  }}
                >
                  Saya Mengerti &amp; Setuju
                </Button>
              </div>
            ) : (
              <Button
                variant="primary"
                className="w-full rounded-xl font-semibold"
                slot="close"
              >
                Saya Mengerti
              </Button>
            )}
          </Modal.Footer>
        </Modal.Dialog>
      </Modal.Container>
    </Modal.Backdrop>
  );
}
