export function passwordRecoveryRedirect(origin) {
  const base = new URL(origin).origin;
  return `${base}/auth/callback?next=password-reset`;
}

export async function requestPasswordRecovery(auth, email, origin) {
  return auth.resetPasswordForEmail(String(email ?? "").trim(), {
    redirectTo: passwordRecoveryRedirect(origin),
  });
}
