import {
  CanActivate,
  ExecutionContext,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { timingSafeEqual } from 'crypto';

// Protege a rota de gravação: só o worker, que conhece a chave INGEST_API_KEY,
// pode enviar leituras de clima. Usuários do painel não precisam dessa chave.
@Injectable()
export class IngestKeyGuard implements CanActivate {
  constructor(private readonly config: ConfigService) {}

  canActivate(context: ExecutionContext): boolean {
    const expected = this.config.get<string>('INGEST_API_KEY');
    if (!expected) {
      throw new UnauthorizedException('INGEST_API_KEY não configurada na API');
    }

    const received = context.switchToHttp().getRequest().headers[
      'x-ingest-key'
    ];
    if (typeof received !== 'string' || !this.sameValue(received, expected)) {
      throw new UnauthorizedException('Chave de ingestão inválida');
    }
    return true;
  }

  // Comparação em tempo constante, para não vazar a chave por diferença de tempo.
  private sameValue(a: string, b: string): boolean {
    const bufA = Buffer.from(a);
    const bufB = Buffer.from(b);
    return bufA.length === bufB.length && timingSafeEqual(bufA, bufB);
  }
}
