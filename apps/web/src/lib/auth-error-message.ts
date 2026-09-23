type AuthErrorLike = {
  code?: unknown;
  message?: unknown;
  msg?: unknown;
};

const messagesByCode: Record<string, string> = {
  email_address_invalid: "Informe um endereço de e-mail válido.",
  email_not_confirmed: "Confirme seu e-mail antes de entrar.",
  invalid_credentials: "E-mail ou senha incorretos.",
  over_email_send_rate_limit: "Muitas tentativas. Aguarde um pouco e tente novamente.",
  signup_disabled: "O cadastro está temporariamente desativado.",
  user_already_exists: "Já existe uma conta com este e-mail.",
  weak_password: "Escolha uma senha mais forte.",
};

export function getAuthErrorMessage(error: unknown, isSignUp: boolean): string {
  const authError = error as AuthErrorLike | null;
  const code = typeof authError?.code === "string" ? authError.code.toLowerCase() : "";
  const message =
    typeof authError?.message === "string"
      ? authError.message.toLowerCase().trim()
      : typeof authError?.msg === "string"
        ? authError.msg.toLowerCase().trim()
        : "";

  if (messagesByCode[code]) return messagesByCode[code];
  if (message === "invalid login credentials") return messagesByCode.invalid_credentials;

  return isSignUp
    ? "Não foi possível criar sua conta. Verifique os dados e tente novamente."
    : "Não foi possível entrar. Verifique seus dados e tente novamente.";
}
