interface IndicadorConexaoProps {
  conectado: boolean;
}

/**
 * Sempre visível. Um painel congelado com dado velho é pior que apagado:
 * o barbeiro chama a pessoa errada. Desconectado → tarja vermelha cobrindo
 * a fila (o App também esconde o QR nesse estado).
 */
export function IndicadorConexao({ conectado }: IndicadorConexaoProps) {
  return (
    <>
      <span
        className={`indicador-conexao ${conectado ? 'indicador-conexao--ok' : 'indicador-conexao--ruim'}`}
        data-testid="indicador-conexao"
      >
        {conectado ? 'AO VIVO' : 'SEM CONEXÃO'}
      </span>
      {!conectado && (
        <div className="tarja-sem-conexao" data-testid="tarja-sem-conexao">
          <span>SEM CONEXÃO</span>
        </div>
      )}
    </>
  );
}
