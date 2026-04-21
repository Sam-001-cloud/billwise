export type StoredUser = {
  userId: string;
  email: string;
  name: string;
  passwordSaltB64: string;
  passwordHashB64: string;
  createdAt: string;
};

export type StoredSession = {
  sessionId: string;
  tokenHashHex: string;
  userId: string;
  createdAt: string;
  expiresAt: string;
};

