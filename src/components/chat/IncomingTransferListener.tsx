import { useEffect, useState } from 'react';
import { db } from '@/services/db';
import { fetchIncomingTransfers } from '@/services/api';
import type { FileTransfer } from '@/services/api';
import DirectTransferDialog from '@/components/chat/DirectTransferDialog';

interface Props {
  conversationId: string;
  userId: string;
}

/**
 * Watches for direct-transfer offers addressed to this user and surfaces the
 * consent dialog. Nothing is written to storage on either side.
 */
export default function IncomingTransferListener({ conversationId, userId }: Props) {
  const [incoming, setIncoming] = useState<FileTransfer | null>(null);

  useEffect(() => {
    let active = true;

    const consider = (row: FileTransfer) => {
      if (!active) return;
      if (row.conversation_id !== conversationId) return;
      if (row.status !== 'pending') return;
      setIncoming((current) => current ?? row);
    };

    void fetchIncomingTransfers(userId).then((rows) => {
      rows.forEach(consider);
    });

    const channel = db
      .channel(`incoming-transfers:${userId}`)
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'file_transfers',
          filter: `recipient_id=eq.${userId}`,
        },
        (payload) => consider(payload.new as FileTransfer),
      )
      .subscribe();

    return () => {
      active = false;
      void db.removeChannel(channel);
    };
  }, [conversationId, userId]);

  if (!incoming) return null;

  return (
    <DirectTransferDialog
      open
      onOpenChange={(next) => {
        if (!next) setIncoming(null);
      }}
      role="receiver"
      conversationId={conversationId}
      userId={userId}
      peerId={incoming.sender_id}
      transfer={incoming}
      onFinished={() => setIncoming(null)}
    />
  );
}
