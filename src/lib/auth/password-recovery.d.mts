type PasswordRecoveryAuth = {
  resetPasswordForEmail(email: string, options: { redirectTo: string }): Promise<{ data?: unknown; error: { message?: string } | null }>;
};
export function passwordRecoveryRedirect(origin: string): string;
export function requestPasswordRecovery(auth: PasswordRecoveryAuth, email: string, origin: string): Promise<{ data?: unknown; error: { message?: string } | null }>;
