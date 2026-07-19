import { useEffect, useRef } from 'react';
import QRCode from 'qrcode';
import type { Checkin } from '../tipos/contrato';

interface QrCheckInProps {
  checkin: Checkin;
  barbeariaId: string;
}

/**
 * QR rotativo de check-in. O código (TOTP, passo 30s) vem pronto no
 * snapshot — este componente só desenha, não gera nada e não guarda
 * segredo. Quem esconde o QR na queda de conexão é o App (junto com a
 * tarja "SEM CONEXÃO"), porque um QR velho falha silenciosamente no
 * celular do cliente.
 */
export function QrCheckIn({ checkin, barbeariaId }: QrCheckInProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const conteudo = JSON.stringify({ barbeariaId, codigo: checkin.codigo });
    QRCode.toCanvas(canvas, conteudo, { margin: 1, width: 220 }).catch(() => {
      // TV sem interação: falha de desenho não tem para quem reportar além do log.
      console.error('Falha ao desenhar QR de check-in');
    });
  }, [barbeariaId, checkin.codigo]);

  return (
    <div className="qr-checkin" data-testid="qr-checkin">
      <canvas ref={canvasRef} width={220} height={220} />
      <p className="qr-checkin__legenda">Escaneie para confirmar presença</p>
    </div>
  );
}
