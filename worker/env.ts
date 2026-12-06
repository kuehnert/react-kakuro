import type { User } from '../shared/api';

export interface Bindings {
  DB: D1Database;
  /** "false" schaltet die Registrierung neuer Benutzer ab */
  ALLOW_SIGNUP?: string;
}

export interface AppEnv {
  Bindings: Bindings;
  Variables: { user: User | null };
}
