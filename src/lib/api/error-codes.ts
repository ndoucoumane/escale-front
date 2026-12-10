/**
 * Codes d'erreur stables renvoyés par le backend (`errorCode`), regroupés par origine.
 * Le frontend réagit sur ces codes, jamais sur le texte du message.
 */
export const ErrorCodes = {
  // Commun
  VALIDATION_FAILED: 'VALIDATION_FAILED',
  MALFORMED_REQUEST: 'MALFORMED_REQUEST',
  UNAUTHORIZED: 'UNAUTHORIZED',
  FORBIDDEN: 'FORBIDDEN',
  INSUFFICIENT_PRIVILEGES: 'INSUFFICIENT_PRIVILEGES',
  RESOURCE_NOT_FOUND: 'RESOURCE_NOT_FOUND',
  DUPLICATE_RESOURCE: 'DUPLICATE_RESOURCE',
  CONCURRENT_MODIFICATION: 'CONCURRENT_MODIFICATION',
  DATA_INTEGRITY_VIOLATION: 'DATA_INTEGRITY_VIOLATION',
  BUSINESS_RULE_VIOLATION: 'BUSINESS_RULE_VIOLATION',
  PAYLOAD_TOO_LARGE: 'PAYLOAD_TOO_LARGE',
  INTERNAL_ERROR: 'INTERNAL_ERROR',
  // Sécurité / session
  TOKEN_EXPIRED: 'TOKEN_EXPIRED',
  INVALID_TOKEN: 'INVALID_TOKEN',
  SESSION_REVOKED: 'SESSION_REVOKED',
  // Authentification
  INVALID_CREDENTIALS: 'INVALID_CREDENTIALS',
  ACCOUNT_LOCKED: 'ACCOUNT_LOCKED',
  INVALID_REFRESH_TOKEN: 'INVALID_REFRESH_TOKEN',
  INVALID_CURRENT_PASSWORD: 'INVALID_CURRENT_PASSWORD',
  // Utilisateurs et rôles
  SELF_MODIFICATION_FORBIDDEN: 'SELF_MODIFICATION_FORBIDDEN',
  LAST_ACTIVE_ADMIN: 'LAST_ACTIVE_ADMIN',
  SYSTEM_ROLE_PROTECTED: 'SYSTEM_ROLE_PROTECTED',
  ROLE_IN_USE: 'ROLE_IN_USE',
  // Transit
  INVALID_STATUS_TRANSITION: 'INVALID_STATUS_TRANSITION',
  DOSSIER_NOT_EDITABLE: 'DOSSIER_NOT_EDITABLE',
  DOSSIER_NOT_ARCHIVABLE: 'DOSSIER_NOT_ARCHIVABLE',
  CLIENT_INACTIVE: 'CLIENT_INACTIVE',
  DECLARATION_NOT_DELETABLE: 'DECLARATION_NOT_DELETABLE',
  FEE_NOT_DELETABLE: 'FEE_NOT_DELETABLE',
  ATTACHMENT_LIMIT_REACHED: 'ATTACHMENT_LIMIT_REACHED',
  CONTAINER_IN_USE: 'CONTAINER_IN_USE',
  CONTAINER_MISMATCH: 'CONTAINER_MISMATCH',
  // Côté client (aucune réponse HTTP exploitable)
  NETWORK_ERROR: 'NETWORK_ERROR',
  TIMEOUT: 'TIMEOUT',
  UNKNOWN: 'UNKNOWN',
} as const;

export type ErrorCode = (typeof ErrorCodes)[keyof typeof ErrorCodes];

/** Codes 401 qui imposent une reconnexion (le rafraîchissement n'est pas possible). */
export const SESSION_ENDING_CODES: ReadonlySet<string> = new Set([
  ErrorCodes.SESSION_REVOKED,
  ErrorCodes.INVALID_TOKEN,
  ErrorCodes.INVALID_REFRESH_TOKEN,
  ErrorCodes.UNAUTHORIZED,
]);

/**
 * Messages de repli, utilisés uniquement quand la réponse ne porte pas de `detail`
 * (ou pour les erreurs purement client : réseau, délai dépassé).
 */
export const FALLBACK_MESSAGES: Partial<Record<string, string>> = {
  VALIDATION_FAILED: 'Certaines informations sont invalides. Vérifiez les champs signalés.',
  MALFORMED_REQUEST: 'La requête envoyée est invalide.',
  UNAUTHORIZED: 'Votre session a expiré. Veuillez vous reconnecter.',
  FORBIDDEN: "Vous n'avez pas les droits nécessaires pour effectuer cette action.",
  INSUFFICIENT_PRIVILEGES: 'Vous ne pouvez pas accorder ou administrer des droits que vous ne détenez pas.',
  RESOURCE_NOT_FOUND: "L'élément demandé est introuvable ou a été supprimé.",
  DUPLICATE_RESOURCE: 'Un enregistrement identique existe déjà.',
  CONCURRENT_MODIFICATION:
    "Cet élément a été modifié par un autre utilisateur entre-temps. Rechargez-le avant d'enregistrer.",
  DATA_INTEGRITY_VIOLATION: "L'opération entre en conflit avec des données existantes.",
  INTERNAL_ERROR: 'Une erreur inattendue est survenue. Réessayez dans quelques instants.',
  TOKEN_EXPIRED: 'Votre session a expiré. Veuillez vous reconnecter.',
  INVALID_TOKEN: 'Votre session est invalide. Veuillez vous reconnecter.',
  SESSION_REVOKED: 'Votre session a été fermée. Veuillez vous reconnecter.',
  INVALID_CREDENTIALS: 'Adresse e-mail ou mot de passe incorrect.',
  ACCOUNT_LOCKED: 'Trop de tentatives infructueuses. Votre compte est temporairement verrouillé.',
  INVALID_REFRESH_TOKEN: 'Votre session a expiré. Veuillez vous reconnecter.',
  NETWORK_ERROR: 'Impossible de joindre le serveur ESCALE. Vérifiez votre connexion internet.',
  TIMEOUT: 'Le serveur met trop de temps à répondre. Réessayez dans quelques instants.',
  UNKNOWN: 'Une erreur inattendue est survenue.',
};
