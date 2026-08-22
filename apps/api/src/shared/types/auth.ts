export interface AuthContext {
  accountId: string;
  personId: string;
  sessionId: string;
  securityVersion: number;
}

export interface AccessTokenPayload {
  sub: string;
  sid: string;
  sv: number;
}

declare module "fastify" {
  interface FastifyRequest {
    auth: AuthContext | null;
  }
}

declare module "@fastify/jwt" {
  interface FastifyJWT {
    payload: AccessTokenPayload;
    user: AccessTokenPayload;
  }
}
