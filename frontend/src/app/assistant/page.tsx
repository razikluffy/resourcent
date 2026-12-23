'use client';

import React from 'react';
import { AppShell } from '@/components/layout/AppShell';
import { Card } from '@/components/ui/primitives';
import { AiAssistantPanel } from '@/components/ai/AiAssistantPanel';

export default function AssistantPage() {
  return (
    <AppShell>
      <Card className="overflow-hidden p-0">
        <AiAssistantPanel fullPage />
      </Card>
    </AppShell>
  );
}
