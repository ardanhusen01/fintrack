import { Button, Card } from '@heroui/react';

export default function App() {
  return (
    <main className="min-h-screen flex items-center justify-center p-6">
      <Card className="w-full max-w-md border border-border">
        <Card.Header>
          <Card.Title>FinTrack Siap Dibangun</Card.Title>
          <Card.Description>
            Kerangka Vite + React + Tailwind CSS v4 + HeroUI v3 berhasil aktif.
          </Card.Description>
        </Card.Header>
        <Card.Footer className="flex justify-end">
          <Button variant="primary">Mulai Setup Design System</Button>
        </Card.Footer>
      </Card>
    </main>
  );
}
